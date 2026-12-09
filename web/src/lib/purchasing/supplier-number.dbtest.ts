import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Tenant } from "@prisma/client";
import { prisma } from "@/lib/db";
import { forTenant } from "@/lib/tenant-db";
import { receiptFromOrder, saveInvoice, type InvoiceInput } from "@/lib/purchasing/service";

/**
 * A supplier invoice is often started before its paper arrives: "Goods arrived"
 * on an order, or "Enter supplier invoice", both open a draft with no supplier
 * number yet. The number was stored as "", which took part in the rule that a
 * supplier's invoice number is entered once — so the second unnumbered draft for
 * the same supplier failed with a server error. Unknown is null now.
 */

const SLUG = "zztest-supplier-number";
let tenant: Tenant;
let membershipId = "";
let supplierId = "";
let orderId = "";

const db = () => forTenant(tenant.id);
const run = <T,>(fn: (tx: Parameters<Parameters<ReturnType<typeof db>["$transaction"]>[0]>[0]) => Promise<T>) => db().$transaction(fn) as Promise<T>;
const blank = (supplierNumber = ""): InvoiceInput => ({
    supplierId, supplierNumber, postDate: "2026-12-04", taxRate: 15, pricesIncludeTax: false, freight: 0,
    lines: [{ productId: null, description: "Brake pads", quantity: 1, unitCost: 100, taxExempt: false, orderLineId: null, documentId: null, newSellPrice: null, serialNumbers: null }],
});

before(async () => {
    tenant = await prisma.tenant.create({ data: { status: "ACTIVE", slug: SLUG, name: "ZZTEST Supplier Numbers", country: "NA", salesTaxRate: "15.00", purchaseTaxRate: "15.00" } });
    const user = await prisma.user.create({ data: { email: `${SLUG}@example.invalid`, passwordHash: "x", firstName: "Buyer", lastName: "ZZTEST" }, select: { id: true } });
    membershipId = (await prisma.membership.create({ data: { tenantId: tenant.id, userId: user.id, group: "OWNER", status: "ACTIVE" }, select: { id: true } })).id;
    supplierId = (await prisma.supplier.create({ data: { tenantId: tenant.id, companyName: "Windhoek Brake Supplies" }, select: { id: true } })).id;
    orderId = (await prisma.purchaseOrder.create({
        data: { tenantId: tenant.id, supplierId, orderDate: new Date("2026-12-01"), state: "ORDERED", lines: { create: [{ tenantId: tenant.id, description: "Brake pads", quantity: 4, unitCost: 100 }] } },
        select: { id: true },
    })).id;
});

after(async () => {
    const tenantId = tenant.id;
    await prisma.supplierInvoiceLine.deleteMany({ where: { tenantId } });
    await prisma.supplierInvoice.deleteMany({ where: { tenantId } });
    await prisma.purchaseOrderLine.deleteMany({ where: { tenantId } });
    await prisma.purchaseOrder.deleteMany({ where: { tenantId } });
    await prisma.supplier.deleteMany({ where: { tenantId } });
    await prisma.auditEvent.deleteMany({ where: { tenantId } });
    await prisma.membership.deleteMany({ where: { tenantId } });
    await prisma.user.deleteMany({ where: { email: `${SLUG}@example.invalid` } });
    await prisma.tenant.delete({ where: { id: tenantId } });
    await prisma.$disconnect();
});

test("two invoices from one supplier can be started before either number is known", async () => {
    const first = await run((tx) => saveInvoice(tx, tenant, membershipId, null, blank()));
    const second = await run((tx) => saveInvoice(tx, tenant, membershipId, null, blank("   ")));
    assert.notEqual(first, second);
    const numbers = await prisma.supplierInvoice.findMany({ where: { id: { in: [first, second] } }, select: { supplierNumber: true } });
    assert.deepEqual(numbers.map((n) => n.supplierNumber), [null, null], "an unknown number is stored as unknown, not as an empty number");
});

test("goods can arrive twice against one order before anyone types the invoice number", async () => {
    const day = new Date("2026-12-04");
    const first = await run((tx) => receiptFromOrder(tx, tenant, membershipId, orderId, day));
    const second = await run((tx) => receiptFromOrder(tx, tenant, membershipId, orderId, day));
    assert.notEqual(first, second);
});

test("a supplier's real invoice number is still entered only once", async () => {
    await run((tx) => saveInvoice(tx, tenant, membershipId, null, blank("INV-4471")));
    await assert.rejects(
        run((tx) => saveInvoice(tx, tenant, membershipId, null, blank(" INV-4471 "))),
        /INV-4471 is already entered/,
    );
});
