"use client";

import { useState, useTransition } from "react";
import { Copy, FileMinus, Ban, ArrowRight, CheckCircle2, MessageCircle, Printer, Scissors, Trash2, Undo2, Wallet } from "lucide-react";
import { Toolbar, ToolbarButton, ToolbarLink } from "@ui-sdk/react/toolbar";
import { MoreMenu, MoreMenuItem, MoreMenuSeparator } from "@/components/ui/more-menu";
import { ReasonDialog } from "@/components/ui/reason-dialog";
import { creditNoteError, isPosted } from "@/lib/documents/settlement";
import { Button, buttonVariants } from "@/components/ui/button";
import { convertDocument, copyDocument, createCreditNote, deleteDocumentAction, markContacted, voidDocument } from "@/lib/documents/actions";
import { ProcessDialog } from "@/components/documents/ProcessDialog";
import { createPayment, createRefund } from "@/lib/payments/actions";
import { SendDialog } from "@/components/messaging/SendDialog";
import { DOCUMENT_TYPE_LABELS } from "@/lib/documents/types";
import { SplitDialog } from "@/components/documents/SplitDialog";
import { reworkDocumentAction } from "@/lib/documents/split-actions";
import { reworkError } from "@/lib/documents/split";
import type { DocumentRecord } from "@/lib/documents/queries";
import { useUnsaved } from "@/lib/documents/unsaved";
import { TERM } from "@/lib/copy/terms";
import { greetingName } from "@/lib/format";

type Props = {
    tenant: string;
    doc: DocumentRecord;
    currency: string;
    canProcess: boolean;
    canVoid: boolean;
    canTakePayment: boolean;
    canSend: boolean;
    /**
     * A council job on its route. The route and its signatures are the work
     * there; invoicing and processing are the exception, so they wait under
     * More rather than leading the card.
     */
    fleet?: boolean;
};

/**
 * Lifecycle actions, on ui-sdk's Toolbar: one tab stop, arrow keys between
 * them, and the rarer actions in a More menu. They sit outside the editor's
 * form because each runs its own server action, and forms cannot nest.
 */
export function DocumentToolbar({ tenant, doc, currency, canProcess, canVoid, canTakePayment, canSend, fleet = false }: Props) {
    const [dialog, setDialog] = useState<null | "process" | "split" | "void" | "delete" | "rework">(null);
    const [running, start] = useTransition();
    const canRework = reworkError(doc.state, doc.type) === null;
    const isDraft = doc.state === "DRAFT";
    const isProcessed = doc.state === "PROCESSED";
    // On the books, paid or not: "sent" and a credit note still apply once an invoice is settled.
    const posted = isPosted(doc.state);
    const canInvoice = doc.type === "JOB_CARD" || doc.type === "QUOTE";
    const canStartJob = doc.type === "BOOKING" || doc.type === "QUOTE";
    // Only an invoice with money still on it, and only for someone with an account to put it against.
    const owing = isProcessed && (doc.type === "INVOICE" || doc.type === "CASH_SALE") && doc.amountDue > 0 && !!doc.customer;
    // A credit note that has not been used up can be handed back in cash or by EFT.
    const refundable = isProcessed && doc.type === "CREDIT" && doc.amountDue < 0 && !!doc.customer;
    // These act on the saved record, so they wait while the editor holds changes; its status line says why.
    const unsaved = useUnsaved(doc.id);
    const busy = unsaved || running;

    const typeLabel = DOCUMENT_TYPE_LABELS[doc.type];
    const number = doc.number ?? doc.jobNumber ?? null;
    const named = number ? `${typeLabel} ${number}` : `this ${typeLabel.toLowerCase()}`;
    const short = number ?? `this ${typeLabel.toLowerCase()}`;
    // The same name at the start of a sentence.
    const Named = named.charAt(0).toUpperCase() + named.slice(1);
    const run = (action: () => Promise<unknown>) => start(async () => { await action(); });
    const control = (which: typeof dialog) => ({
        open: dialog === which,
        onOpenChange: (open: boolean) => setDialog(open ? which : null),
        finalFocus: `[data-more-for="${doc.id}"]`,
    });

    // Everyday actions stay in sight; the rest wait under More, as SAP keeps a
    // page's rarer actions. Process lives in the footer bar with Save, except on
    // a council route, where invoicing and processing are the exception.
    return (
        <>
            <Toolbar aria-label={`Actions for ${named}`} className="flex flex-wrap items-center gap-2">
                <ToolbarLink href={`/${tenant}/dashboard/documents/${doc.id}/pdf`} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "sm", variant: "outline" })}>
                    <Printer className="w-4 h-4 mr-1" aria-hidden="true" />Print<span className="sr-only"> (opens in a new tab)</span>
                </ToolbarLink>
                {canSend && doc.customer && doc.state !== "VOID" && (
                    <SendDialog tenant={tenant} target={{ kind: "DOCUMENT", id: doc.id }} label={`${typeLabel.toLowerCase()} ${number ?? ""}`.trim()} disabled={unsaved} inToolbar />
                )}
                {owing && canTakePayment && (
                    <ToolbarButton disabled={running} render={<Button type="button" size="sm" />} onClick={() => run(() => createPayment(tenant, { documentId: doc.id }))}>
                        <Wallet className="w-4 h-4 mr-1" aria-hidden="true" />Take payment
                    </ToolbarButton>
                )}
                {refundable && canTakePayment && (
                    <ToolbarButton disabled={running} render={<Button type="button" size="sm" variant="outline" />} onClick={() => run(() => createRefund(tenant, { documentId: doc.id }))}>
                        <Undo2 className="w-4 h-4 mr-1" aria-hidden="true" />Refund
                    </ToolbarButton>
                )}
                {isDraft && canStartJob && (
                    <ToolbarButton disabled={busy} render={<Button type="button" size="sm" variant="outline" />} onClick={() => run(() => convertDocument(tenant, doc.id, "JOB_CARD"))}>
                        <ArrowRight className="w-4 h-4 mr-1" aria-hidden="true" />Start job
                    </ToolbarButton>
                )}
                {!fleet && isDraft && canInvoice && (
                    <ToolbarButton disabled={busy} render={<Button type="button" size="sm" variant="outline" />} onClick={() => run(() => convertDocument(tenant, doc.id, "INVOICE"))}>
                        <ArrowRight className="w-4 h-4 mr-1" aria-hidden="true" />Convert to invoice
                    </ToolbarButton>
                )}

                <MoreMenu inToolbar about={named} marker={doc.id}>
                    {fleet && isDraft && canInvoice && (
                        <MoreMenuItem disabled={busy} onSelect={() => run(() => convertDocument(tenant, doc.id, "INVOICE"))}><ArrowRight aria-hidden="true" />Convert to invoice</MoreMenuItem>
                    )}
                    {fleet && isDraft && canProcess && (
                        <MoreMenuItem disabled={busy} onSelect={() => setDialog("process")}><CheckCircle2 aria-hidden="true" />Process…</MoreMenuItem>
                    )}
                    {posted && (
                        <MoreMenuItem disabled={running} onSelect={() => run(() => markContacted(tenant, doc.id))}>
                            <MessageCircle aria-hidden="true" />{doc.contactedAt ? "Mark as sent again" : "Mark as sent"}
                        </MoreMenuItem>
                    )}
                    <MoreMenuItem disabled={busy} onSelect={() => run(() => copyDocument(tenant, doc.id))}><Copy aria-hidden="true" />Copy</MoreMenuItem>
                    {creditNoteError(doc.state, doc.type) === null && (
                        <MoreMenuItem disabled={running} onSelect={() => run(() => createCreditNote(tenant, doc.id))}><FileMinus aria-hidden="true" />Credit note</MoreMenuItem>
                    )}
                    {isDraft && doc.type !== "CREDIT" && doc.lines.length > 0 && (
                        <MoreMenuItem disabled={busy} onSelect={() => setDialog("split")}><Scissors aria-hidden="true" />Split…</MoreMenuItem>
                    )}
                    {canRework && (
                        <MoreMenuItem disabled={running} onSelect={() => setDialog("rework")}><Undo2 aria-hidden="true" />{TERM.rework}…</MoreMenuItem>
                    )}
                    {((doc.state !== "VOID" && canVoid) || ((doc.state === "VOID" || doc.state === "DRAFT") && canVoid)) && <MoreMenuSeparator />}
                    {doc.state !== "VOID" && canVoid && (
                        <MoreMenuItem destructive disabled={running} onSelect={() => setDialog("void")}><Ban aria-hidden="true" />Void…</MoreMenuItem>
                    )}
                    {/* Deleting is only ever for a document that should not exist — a
                        second job card from a double-tapped Convert, a draft nobody
                        meant to start. Anything real is voided, which keeps it. */}
                    {(doc.state === "VOID" || doc.state === "DRAFT") && canVoid && (
                        <MoreMenuItem destructive disabled={running} onSelect={() => setDialog("delete")}><Trash2 aria-hidden="true" />Delete…</MoreMenuItem>
                    )}
                </MoreMenu>
            </Toolbar>

            {fleet && isDraft && canProcess && <ProcessDialog tenant={tenant} doc={doc} disabled={unsaved} control={control("process")} />}
            {isDraft && doc.type !== "CREDIT" && doc.lines.length > 0 && (
                <SplitDialog
                    tenant={tenant} documentId={doc.id} currency={currency} total={Number(doc.total)}
                    lines={doc.lines.map((l) => ({ id: l.id, description: l.description, lineTotal: Number(l.lineTotal) }))}
                    disabled={unsaved}
                    control={control("split")}
                />
            )}
            {canRework && (
                <ReasonDialog
                    {...control("rework")}
                    title={`Open a rework job card for ${short}?`}
                    consequence={<>A new job card opens, linked to {named}. It is marked internal, so it stays out of the sales figures and rework can be measured.</>}
                    label="Reason for the rework"
                    name="reason"
                    placeholder="e.g. oil leak came back after the service"
                    minLength={1}
                    confirm="Open rework job card"
                    agent={`Opens a rework job card for ${named}`}
                    destructive={false}
                    onConfirm={async (form) => {
                        const result = await reworkDocumentAction(tenant, doc.id, String(form.get("reason")));
                        return result && !result.ok ? result.message : undefined;
                    }}
                />
            )}
            {doc.state !== "VOID" && canVoid && (
                <ReasonDialog
                    {...control("void")}
                    title={`Void ${short}?`}
                    consequence={
                        posted
                            ? <>{Named} stays on record, marked void. It no longer counts on {doc.customer ? `${greetingName(doc.customer)}'s account` : "the account"} or in the reports, anything it settled is open again, and any stock it took goes back on the shelf. This cannot be undone.</>
                            : <>{Named} stays on record, marked void, and any stock it took goes back on the shelf. This cannot be undone.</>
                    }
                    label="Reason for voiding"
                    name="voidReason"
                    hint="Kept in the audit log with your name."
                    minLength={1}
                    confirm={`Void ${short}`}
                    agent={`Voids ${named}${doc.customer ? ` for ${greetingName(doc.customer)}` : ""}`}
                    onConfirm={async (form) => {
                        const result = await voidDocument(tenant, doc.id, form);
                        return result && !result.ok ? result.message : undefined;
                    }}
                />
            )}
            {(doc.state === "VOID" || doc.state === "DRAFT") && canVoid && (
                <ReasonDialog
                    {...control("delete")}
                    title={`Delete ${short} for good?`}
                    consequence={<>{Named} is removed. The audit log keeps everything that was on it, with your reason. Use this only for a document that should never have existed; anything real is voided instead.</>}
                    label="Why it is being deleted"
                    name="reason"
                    placeholder="e.g. duplicate of JC-1043"
                    confirm="Delete for good"
                    agent={`Deletes ${named} permanently`}
                    onConfirm={async (form) => { await deleteDocumentAction(tenant, doc.id, form); }}
                />
            )}
        </>
    );
}
