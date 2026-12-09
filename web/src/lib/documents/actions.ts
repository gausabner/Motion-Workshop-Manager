"use server";

import { redirect } from "next/navigation";
import { creditNoteError } from "@/lib/documents/settlement";
import { routeLead } from "@/lib/fleet/crew";
import { revalidatePath } from "next/cache";
import type { DocumentType, JobStatus } from "@prisma/client";
import { requireTenant, type TenantContext } from "@/lib/auth/session";
import { assertCan } from "@/lib/auth/permissions";
import { type ActionState, fromZod, str } from "@/lib/forms";
import { saveDocumentSchema } from "@/lib/documents/schema";
import { allocateNumber } from "@/lib/documents/numbering";
import { existingConversion, jobCarried } from "@/lib/documents/convert";
import { deleteDocument, NotDeletable } from "@/lib/documents/remove";
import { businessToday } from "@/lib/tenant/today";
import { parseLocalDateTime } from "@/lib/diary/time";
import { promptErrors, promptFor, type PromptInput } from "@/lib/documents/process-prompt";
import { postDocument } from "@/lib/documents/processing";
import { reverseDocumentStock } from "@/lib/stock/ledger";
import { reverseDocumentSerials } from "@/lib/products/serial-service";
import { parseSerials, serialCountError } from "@/lib/products/serials";
import { recalculate } from "@/lib/documents/recalculate";

/** Types that run on the workshop floor and therefore carry a job status. */
const JOB_LIKE = new Set<DocumentType>(["BOOKING", "JOB_CARD"]);

function editorPath(slug: string, id: string) {
    return `/${slug}/dashboard/documents/${id}`;
}

/** The tenant's tax settings as they stand now, to stamp onto a new document. */
function tenantTaxSnapshot(tenant: TenantContext["tenant"]) {
    return { taxName: tenant.taxName, taxRate: tenant.salesTaxRate, pricesIncludeTax: tenant.pricesIncludeTax };
}

async function loadEditable(ctx: TenantContext, id: string) {
    const doc = await ctx.db.document.findUnique({ where: { id }, select: { id: true, type: true, state: true, jobStatus: true, vehicleId: true, customerId: true, number: true, jobNumber: true } });
    return doc;
}

// ───────────────────────── create ─────────────────────────


/** A save refused for a reason the person at the screen can act on. */
class Refusal extends Error {}

export async function createDocument(
    slug: string,
    type: DocumentType,
    seed?: { customerId?: string; vehicleId?: string; scheduledAt?: string; mechanicId?: string; estimatedHours?: number },
): Promise<void> {
    const ctx = await requireTenant(slug);
    assertCan(ctx.membership, "documents:write");
    const { db, tenant, membership, user } = ctx;

    const created = await db.$transaction(async (tx) => {
        const jobNumber = JOB_LIKE.has(type) ? await allocateNumber(tx, tenant.id, "JOB") : null;
        const doc = await tx.document.create({
            data: {
                tenantId: tenant.id,
                type,
                state: "DRAFT",
                jobStatus: JOB_LIKE.has(type) ? "BOOKED_IN" : null,
                jobNumber,
                customerId: seed?.customerId || null,
                vehicleId: seed?.vehicleId || null,
                postDate: businessToday(tenant.timezone),
                // Seeds arrive as wall-clock text from the diary, read in the workshop's zone.
                scheduledAt: seed?.scheduledAt ? parseLocalDateTime(seed.scheduledAt, tenant.timezone) : null,
                mechanicId: seed?.mechanicId || null,
                estimatedHours: seed?.estimatedHours ?? null,
                isCashSale: type === "CASH_SALE",
                serviceAdvisorId: membership.isServiceAdvisor ? membership.id : null,
                createdById: membership.id,
                paymentTermsDays: tenant.defaultPaymentTermsDays,
                ...tenantTaxSnapshot(tenant),
            },
            select: { id: true },
        });
        await tx.auditEvent.create({ data: { tenantId: tenant.id, actorUserId: user.id, entityType: "Document", entityId: doc.id, action: "CREATED", diff: { type } } });
        return doc;
    });

    revalidatePath(`/${slug}/dashboard/transactions`);
    redirect(editorPath(slug, created.id));
}

// ───────────────────────── save ─────────────────────────

export async function saveDocument(slug: string, id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
    const ctx = await requireTenant(slug);
    assertCan(ctx.membership, "documents:write");
    const { db, tenant, membership, user } = ctx;

    const existing = await loadEditable(ctx, id);
    if (!existing) return { ok: false, message: "This document no longer exists. Refresh the page." };
    if (existing.state !== "DRAFT") return { ok: false, message: "This document has been processed and can no longer be edited." };

    let linesRaw: unknown = [];
    try {
        linesRaw = JSON.parse((formData.get("lines") as string) || "[]");
    } catch {
        return { ok: false, message: "The line items could not be read. Reload the page and try again." };
    }

    const parsed = saveDocumentSchema.safeParse({
        customerId: str(formData, "customerId"),
        isCashSale: formData.get("isCashSale") === "on",
        vehicleId: str(formData, "vehicleId"),
        serviceAdvisorId: str(formData, "serviceAdvisorId"),
        mechanicId: str(formData, "mechanicId"),
        reference: str(formData, "reference"),
        customerOrderNumber: str(formData, "customerOrderNumber"),
        postDate: str(formData, "postDate"),
        dueDate: str(formData, "dueDate"),
        followUpDate: str(formData, "followUpDate"),
        scheduledAt: str(formData, "scheduledAt"),
        estimatedHours: str(formData, "estimatedHours"),
        odometer: str(formData, "odometer"),
        nextServiceKm: str(formData, "nextServiceKm"),
        nextServiceDate: str(formData, "nextServiceDate"),
        jobStatus: str(formData, "jobStatus"),
        statusComment: str(formData, "statusComment"),
        isInternal: formData.get("isInternal") === "on",
        paymentTermsDays: str(formData, "paymentTermsDays"),
        discountPercent: str(formData, "discountPercent"),
        discountAmount: str(formData, "discountAmount"),
        freight: str(formData, "freight"),
        eventNotes: str(formData, "eventNotes"),
        jobCardNotes: str(formData, "jobCardNotes"),
        invoiceNotes: str(formData, "invoiceNotes"),
        description: str(formData, "description"),
        lines: linesRaw,
    });
    if (!parsed.success) return fromZod(parsed.error);
    const d = parsed.data;

    if (!d.isCashSale && existing.type !== "CASH_SALE" && !d.customerId) {
        return { ok: false, errors: { customerId: ["Choose a customer, or mark this as a cash sale"] } };
    }
    if (d.customerId) {
        const c = await db.customer.findUnique({ where: { id: d.customerId }, select: { id: true } });
        if (!c) return { ok: false, errors: { customerId: ["Customer not found"] } };
    }
    if (d.vehicleId) {
        const v = await db.vehicle.findUnique({ where: { id: d.vehicleId }, select: { id: true } });
        if (!v) return { ok: false, errors: { vehicleId: ["Vehicle not found"] } };
    }

    const statusChanged = d.jobStatus && d.jobStatus !== existing.jobStatus;

    try {
        await db.$transaction(async (tx) => {
            await tx.document.update({
                where: { id },
                data: {
                    customerId: d.customerId || null,
                    isCashSale: d.isCashSale,
                    vehicleId: d.vehicleId || null,
                    serviceAdvisorId: d.serviceAdvisorId || null,
                    // On a job its route has assigned people to, the route's lead is the Mechanic, whatever the form still holds.
                    mechanicId: await routeLead(tx, id).then((lead) => (lead === undefined ? d.mechanicId || null : lead)),
                    reference: d.reference ?? null,
                    customerOrderNumber: d.customerOrderNumber ?? null,
                    postDate: d.postDate ?? undefined,
                    dueDate: d.dueDate ?? null,
                    followUpDate: d.followUpDate ?? null,
                    scheduledAt: d.scheduledAt ? parseLocalDateTime(d.scheduledAt, tenant.timezone) : null,
                    estimatedHours: d.estimatedHours ?? null,
                    odometer: d.odometer ?? null,
                    nextServiceKm: d.nextServiceKm ?? null,
                    nextServiceDate: d.nextServiceDate ?? null,
                    jobStatus: d.jobStatus ?? existing.jobStatus,
                    statusComment: d.statusComment ?? null,
                    isInternal: d.isInternal,
                    paymentTermsDays: d.paymentTermsDays ?? null,
                    discountPercent: d.discountPercent ?? null,
                    discountAmount: d.discountAmount ?? 0,
                    freight: d.freight ?? 0,
                    eventNotes: d.eventNotes ?? null,
                    jobCardNotes: d.jobCardNotes ?? null,
                    invoiceNotes: d.invoiceNotes ?? null,
                    ...(d.description ? { description: d.description } : {}),
                },
            });

            // Replace the line set: delete what the editor dropped, update the rest, insert new rows.
            const keptIds = d.lines.map((l) => l.id).filter((v): v is string => !!v);
            // Parts issued from stores stay as issued: the stock has left the shelf against a signed requisition.
            const issued = await tx.documentLine.findMany({ where: { documentId: id, requisitionLineId: { not: null } }, select: { id: true, productId: true, quantity: true, description: true } });
            const droppedIssued = issued.find((l) => !keptIds.includes(l.id));
            if (droppedIssued) throw new Refusal(`“${droppedIssued.description}” was issued from stores against a requisition, so it stays on the job card. Return it to stores to take it off.`);
            const issuedById = new Map(issued.map((l) => [l.id, l]));
            await tx.documentLine.deleteMany({ where: { documentId: id, ...(keptIds.length ? { id: { notIn: keptIds } } : {}) } });
            for (const [index, line] of d.lines.entries()) {
                const data = {
                    sortOrder: index,
                    productId: line.productId || null,
                    lineType: line.lineType,
                    description: line.description,
                    quantity: line.quantity,
                    hours: line.hours ?? null,
                    unitPrice: line.unitPrice,
                    unitCost: line.unitCost,
                    vatRate: line.vatRate,
                    discountPercent: line.discountPercent,
                    serialNumbers: line.serialNumbers || null,
                    isCustomerSupplied: line.isCustomerSupplied,
                    bundleGroup: line.bundleGroup || null,
                    bundleRole: line.bundleRole || null,
                };
                const wasIssued = line.id ? issuedById.get(line.id) : undefined;
                // An issued part keeps the item and quantity stores handed over; its price and text may still be edited.
                if (wasIssued) Object.assign(data, { productId: wasIssued.productId, quantity: wasIssued.quantity });
                if (line.id) {
                    await tx.documentLine.update({ where: { id: line.id }, data });
                } else {
                    await tx.documentLine.create({ data: { ...data, tenantId: tenant.id, documentId: id } });
                }
            }

            if (statusChanged && d.jobStatus) {
                await tx.documentStatusEvent.create({
                    data: { tenantId: tenant.id, documentId: id, fromStatus: existing.jobStatus, toStatus: d.jobStatus, comment: d.statusComment ?? null, byId: membership.id },
                });
            }
            await recalculate(tx, id);
            await tx.auditEvent.create({ data: { tenantId: tenant.id, actorUserId: user.id, entityType: "Document", entityId: id, action: "UPDATED" } });
        });
    } catch (error) {
        // A refusal written for the person at the screen (an issued part removed, say) is shown; anything else is a fault.
        if (error instanceof Refusal) return { ok: false, message: error.message };
        throw error;
    }

    revalidatePath(editorPath(slug, id));
    revalidatePath(`/${slug}/dashboard/transactions`);
    revalidatePath(`/${slug}/dashboard/jobs`);
    return { ok: true, message: "Saved" };
}

// ───────────────────────── lifecycle ─────────────────────────

/**
 * Post the document: assign its number, lock the lines, and — depending on
 * what it is — move the vehicle's record on (R4).
 *
 * The questions asked depend on the document (see process-prompt.ts): an
 * invoice moves the service record on, a job card records the reading on
 * arrival, a quote or credit note asks nothing because the car did not come
 * in. The answers are checked here as well as in the dialog, and a reading
 * lower than the vehicle's last is refused unless someone says why — the old
 * code would quietly wind a car's odometer back.
 */
export async function processDocument(slug: string, id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
    const ctx = await requireTenant(slug);
    assertCan(ctx.membership, "documents:process");
    const { db, tenant, membership, user } = ctx;

    const doc = await db.document.findUnique({
        where: { id },
        select: {
            id: true, type: true, state: true, customerId: true, isCashSale: true, vehicleId: true, odometer: true, nextServiceKm: true, nextServiceDate: true,
            postDate: true, dueDate: true, paymentTermsDays: true, _count: { select: { lines: true } },
            vehicle: { select: { odometer: true } },
        },
    });
    if (!doc) return { ok: false, message: "This document no longer exists. Refresh the page." };
    if (doc.state !== "DRAFT") return { ok: false, message: "Only a draft can be processed." };
    if (doc._count.lines === 0) return { ok: false, message: "Add at least one line before processing." };
    if (!doc.customerId && !doc.isCashSale) return { ok: false, message: "Choose a customer, or mark this as a cash sale." };

    // A serialised product must say which units are going out, before anything is posted.
    if (doc.type === "INVOICE" || doc.type === "CASH_SALE" || doc.type === "CREDIT") {
        const serialLines = await db.documentLine.findMany({
            where: { documentId: id, product: { requiresSerial: true } },
            select: { quantity: true, serialNumbers: true, product: { select: { itemCode: true } } },
        });
        for (const line of serialLines) {
            const problem = serialCountError(true, line.quantity.toNumber(), parseSerials(line.serialNumbers));
            if (problem) return { ok: false, message: `${line.product?.itemCode ?? "A line"}: ${problem}` };
        }
    }

    const kind = promptFor(doc.type, !!doc.vehicleId);
    const int = (name: string) => {
        const raw = str(formData, name)?.replace(/[\s,]/g, "");
        return raw ? Number(raw) : null;
    };
    const day = (name: string) => {
        const raw = str(formData, name);
        return raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
    };
    const answers: PromptInput = {
        odometer: int("odometer"),
        nextServiceKm: int("nextServiceKm"),
        nextServiceDate: day("nextServiceDate"),
        licenceExpiry: day("licenceExpiry"),
        roadworthyExpiry: day("roadworthyExpiry"),
        odometerCorrected: formData.get("odometerCorrected") === "on",
    };
    const postDate = doc.postDate.toISOString().slice(0, 10);
    const problems = promptErrors(answers, { kind, lastOdometer: doc.vehicle?.odometer ?? null, postDate });
    if (Object.keys(problems).length) {
        return { ok: false, message: "Correct the highlighted fields.", errors: Object.fromEntries(Object.entries(problems).map(([k, v]) => [k, [v]])) };
    }
    const posted = await db.$transaction((tx) => postDocument(tx, tenant, { membershipId: membership.id, userId: user.id }, doc, kind, answers));

    revalidatePath(editorPath(slug, id));
    revalidatePath(`/${slug}/dashboard/transactions`);
    if (doc.vehicleId) revalidatePath(`/${slug}/dashboard/vehicles/${doc.vehicleId}`);
    // Anything now showing negative is carried to the document so the person who posted it sees it.
    const short = posted.stockWarnings.slice(0, 4).map((w) => w.itemCode).join(",");
    const serials = posted.serialProblems.slice(0, 2).map((p) => `${p.itemCode}: ${p.message}`).join(" ");
    redirect(`${editorPath(slug, id)}?processed=1${short ? `&short=${encodeURIComponent(short)}` : ""}${serials ? `&serials=${encodeURIComponent(serials)}` : ""}`);
}

/** Reverse a processed document. The number is kept so the sequence stays auditable. */
export async function voidDocument(slug: string, id: string, formData: FormData): Promise<{ ok: false; message: string } | void> {
    const ctx = await requireTenant(slug);
    assertCan(ctx.membership, "documents:void");
    const { db, tenant, user } = ctx;
    const reason = (formData.get("voidReason") as string | null)?.trim();
    if (!reason) return { ok: false, message: "Enter a reason for voiding this document." };

    const doc = await db.document.findUnique({ where: { id }, select: { state: true } });
    if (!doc) return { ok: false, message: "This document no longer exists. Refresh the page." };
    if (doc.state === "VOID") return { ok: false, message: "This has already been voided." };
    // Derived, not stored: any posted payment allocated here blocks the void.
    const allocated = await db.paymentAllocation.aggregate({ where: { documentId: id, payment: { state: "PROCESSED" } }, _sum: { amount: true } });
    if ((allocated._sum.amount?.toNumber() ?? 0) !== 0) return { ok: false, message: "Payments are allocated to this document. Refund or reallocate them first." };

    await db.$transaction(async (tx) => {
        await tx.document.update({ where: { id }, data: { state: "VOID", voidedAt: new Date(), voidReason: reason, jobStatus: null } });
        // Whatever this document moved on the shelf goes back, as new rows: the original movements stay as history.
        const reversed = await reverseDocumentStock(tx, tenant.id, id, ctx.membership.id);
        await reverseDocumentSerials(tx, id);
        await tx.auditEvent.create({ data: { tenantId: tenant.id, actorUserId: user.id, entityType: "Document", entityId: id, action: "VOIDED", diff: { reason, stockReversed: reversed } } });
    });

    revalidatePath(editorPath(slug, id));
    revalidatePath(`/${slug}/dashboard/transactions`);
    redirect(editorPath(slug, id));
}

/** Copy a document's header and lines into a new draft of `toType`. */
async function cloneInto(ctx: TenantContext, sourceId: string, toType: DocumentType, opts: { link: boolean; negate?: boolean }): Promise<string> {
    const { db, tenant, membership, user } = ctx;
    const source = await db.document.findUnique({ where: { id: sourceId }, include: { lines: { orderBy: { sortOrder: "asc" } } } });
    if (!source) throw new Error("This document no longer exists. Refresh the page.");

    const created = await db.$transaction(async (tx) => {
        // A conversion links back to its source; a copy deliberately does not,
        // so only the linked case is guarded — copying twice on purpose is a
        // thing people do.
        if (opts.link) {
            const already = await existingConversion(tx, source.id, toType);
            // Not an error. Whoever asked for a job card gets the job card;
            // they simply get the one that already exists rather than a second
            // one wearing the same number.
            if (already) return { id: already };
        }
        const job = jobCarried(source, toType, opts.link);
        const jobNumber = job.allocate ? await allocateNumber(tx, tenant.id, "JOB") : job.jobNumber;
        const doc = await tx.document.create({
            data: {
                tenantId: tenant.id,
                type: toType,
                state: "DRAFT",
                jobStatus: job.jobStatus,
                jobNumber,
                customerId: source.customerId,
                isCashSale: source.isCashSale,
                vehicleId: source.vehicleId,
                serviceAdvisorId: source.serviceAdvisorId ?? (membership.isServiceAdvisor ? membership.id : null),
                mechanicId: source.mechanicId,
                reference: source.reference,
                customerOrderNumber: source.customerOrderNumber,
                postDate: businessToday(tenant.timezone),
                scheduledAt: source.scheduledAt,
                estimatedHours: source.estimatedHours,
                odometer: source.odometer,
                nextServiceKm: source.nextServiceKm,
                nextServiceDate: source.nextServiceDate,
                isInternal: source.isInternal,
                paymentTermsDays: source.paymentTermsDays,
                // A credit note must reverse the tax that was charged; a conversion or copy is a new transaction at today's rate.
                ...(opts.negate ? { taxName: source.taxName, taxRate: source.taxRate, pricesIncludeTax: source.pricesIncludeTax } : tenantTaxSnapshot(tenant)),
                discountPercent: source.discountPercent,
                discountAmount: source.discountAmount,
                freight: source.freight,
                eventNotes: source.eventNotes,
                jobCardNotes: source.jobCardNotes,
                invoiceNotes: source.invoiceNotes,
                createdById: membership.id,
                sourceDocumentId: opts.link ? source.id : null,
            },
            select: { id: true },
        });
        for (const [index, l] of source.lines.entries()) {
            await tx.documentLine.create({
                data: {
                    tenantId: tenant.id,
                    documentId: doc.id,
                    sortOrder: index,
                    productId: l.productId,
                    lineType: l.lineType,
                    description: l.description,
                    quantity: opts.negate ? l.quantity.toNumber() * -1 : l.quantity,
                    unitPrice: l.unitPrice,
                    unitCost: l.unitCost,
                    hours: l.hours,
                    // Standard-rated lines follow the new document's rate; exempt and special-rate lines keep theirs.
                    vatRate: !opts.negate && l.vatRate.equals(source.taxRate) ? tenant.salesTaxRate : l.vatRate,
                    discountPercent: l.discountPercent,
                    serialNumbers: l.serialNumbers,
                    bundleGroup: l.bundleGroup,
                    bundleRole: l.bundleRole,
                    isCustomerSupplied: l.isCustomerSupplied,
                    // A job card becoming its invoice keeps the mark on parts issued from stores, so the
                    // invoice does not take them off the shelf again. A copy is a new job, with nothing issued.
                    requisitionLineId: opts.link && !opts.negate ? l.requisitionLineId : null,
                },
            });
        }
        await recalculate(tx, doc.id);
        await tx.auditEvent.create({ data: { tenantId: tenant.id, actorUserId: user.id, entityType: "Document", entityId: doc.id, action: "CREATED", diff: { from: source.id, toType } } });
        return doc;
    });
    return created.id;
}

/** Booking → job card, quote → job card, job card → invoice (PRD DOC-04). */
export async function convertDocument(slug: string, id: string, toType: DocumentType): Promise<void> {
    const ctx = await requireTenant(slug);
    assertCan(ctx.membership, "documents:write");
    const newId = await cloneInto(ctx, id, toType, { link: true });
    revalidatePath(`/${slug}/dashboard/transactions`);
    revalidatePath(`/${slug}/dashboard/jobs`);
    redirect(editorPath(slug, newId));
}

export async function copyDocument(slug: string, id: string): Promise<void> {
    const ctx = await requireTenant(slug);
    assertCan(ctx.membership, "documents:write");
    const source = await ctx.db.document.findUnique({ where: { id }, select: { type: true } });
    if (!source) throw new Error("This document no longer exists. Refresh the page.");
    const newId = await cloneInto(ctx, id, source.type, { link: false });
    redirect(editorPath(slug, newId));
}

/** A credit note mirroring a processed invoice, with the quantities negated. */
export async function createCreditNote(slug: string, id: string): Promise<void> {
    const ctx = await requireTenant(slug);
    assertCan(ctx.membership, "documents:write");
    const source = await ctx.db.document.findUnique({ where: { id }, select: { state: true, type: true } });
    if (!source) throw new Error("This document no longer exists. Refresh the page.");
    const refused = creditNoteError(source.state, source.type);
    if (refused) throw new Error(refused);
    const newId = await cloneInto(ctx, id, "CREDIT", { link: true, negate: true });
    redirect(editorPath(slug, newId));
}

/** Move a job between board columns (PRD DOC-03), recording who moved it. */
export async function setJobStatus(slug: string, id: string, status: JobStatus, comment?: string): Promise<void> {
    const ctx = await requireTenant(slug);
    assertCan(ctx.membership, "documents:write");
    const { db, tenant, membership, user } = ctx;

    const doc = await db.document.findUnique({ where: { id }, select: { jobStatus: true, state: true } });
    if (!doc) throw new Error("This document no longer exists. Refresh the page.");
    if (doc.state !== "DRAFT") throw new Error("This document is no longer open.");
    if (doc.jobStatus === status) return;

    await db.$transaction(async (tx) => {
        await tx.document.update({ where: { id }, data: { jobStatus: status, statusComment: comment ?? undefined } });
        await tx.documentStatusEvent.create({ data: { tenantId: tenant.id, documentId: id, fromStatus: doc.jobStatus, toStatus: status, comment: comment ?? null, byId: membership.id } });
        await tx.auditEvent.create({ data: { tenantId: tenant.id, actorUserId: user.id, entityType: "Document", entityId: id, action: "STATUS_CHANGED", diff: { from: doc.jobStatus, to: status } } });
    });

    revalidatePath(`/${slug}/dashboard/jobs`);
    revalidatePath(editorPath(slug, id));
}

/** Record that the customer was contacted about this document (PRD TXN-02). */
export async function markContacted(slug: string, id: string): Promise<void> {
    const ctx = await requireTenant(slug);
    assertCan(ctx.membership, "documents:write");
    await ctx.db.document.update({ where: { id }, data: { contactedAt: new Date() } });
    revalidatePath(`/${slug}/dashboard/transactions`);
    revalidatePath(editorPath(slug, id));
}

/**
 * Delete a document that should never have existed, keeping what it said.
 *
 * Owners and admins only — the same people who may void, because this is the
 * stronger version of the same act. A reason is required: "duplicate of
 * JC-1043" is what makes the audit entry worth having a year later.
 */
export async function deleteDocumentAction(slug: string, id: string, formData: FormData): Promise<void> {
    const ctx = await requireTenant(slug);
    assertCan(ctx.membership, "documents:void");
    const { db, tenant, user } = ctx;

    const reason = String(formData.get("reason") ?? "").trim();
    if (reason.length < 3) redirect(`${editorPath(slug, id)}?problem=${encodeURIComponent("Say why it is being deleted.")}`);

    try {
        await db.$transaction(async (tx) => {
            const { snapshot, number } = await deleteDocument(tx, id, reason);
            // Written after the delete, in the same transaction: if the delete
            // fails there is no record of something that still exists, and if
            // the record fails the delete is rolled back with it.
            await tx.auditEvent.create({
                data: {
                    tenantId: tenant.id,
                    actorUserId: user.id,
                    entityType: "Document",
                    entityId: id,
                    action: "DELETED",
                    diff: { reason, number, document: snapshot as never },
                },
            });
        });
    } catch (error) {
        const message = error instanceof NotDeletable ? error.message : "That document was not deleted.";
        redirect(`${editorPath(slug, id)}?problem=${encodeURIComponent(message)}`);
    }

    revalidatePath(`/${slug}/dashboard/transactions`);
    revalidatePath(`/${slug}/dashboard/jobs`);
    redirect(`/${slug}/dashboard/transactions?deleted=1`);
}
