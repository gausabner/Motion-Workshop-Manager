"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field as UiField, FieldLabel } from "@ui-sdk/react/field";
import { Choice } from "@/components/ui/choice";
import { ReasonDialog } from "@/components/ui/reason-dialog";
import { costTotals, keepMarginPrice, unitCostExTax } from "@/lib/purchasing/rules";
import { processInvoiceAction, saveInvoiceAction, voidInvoiceAction } from "@/lib/purchasing/actions";
import type { SupplierInvoiceRecord } from "@/lib/purchasing/queries";
import { money } from "@/lib/format";
import { DatePick } from "@/components/ui/date-pick";
import { SaveStatus } from "@/components/ui/save-status";

type Options = { suppliers: { id: string; companyName: string }[]; products: { id: string; itemCode: string; description: string; cost: number; price: number; requiresSerial?: boolean }[]; jobs: { id: string; label: string }[] };
type Line = {
    key: string; id?: string; productId: string; description: string; quantity: number; unitCost: number; taxExempt: boolean;
    orderLineId: string | null; documentId: string; newSellPrice: string; currentCost: number | null; currentPrice: number | null;
    serialNumbers: string; requiresSerial: boolean;
};

const cell = "h-8 w-full rounded-sm border border-slate-200 bg-white px-2 text-sm disabled:bg-slate-50 disabled:text-slate-500";
const numCell = `${cell} text-right tabular-nums`;
let seq = 0;
const blank = (): Line => ({ key: `n${++seq}`, productId: "", description: "", quantity: 1, unitCost: 0, taxExempt: false, orderLineId: null, documentId: "", newSellPrice: "", currentCost: null, currentPrice: null, serialNumbers: "", requiresSerial: false });

/**
 * The goods arriving. This is the document that moves stock, so it asks for
 * the supplier's own invoice number, and offers a new sell price worked out
 * from the cost just paid.
 */
export function ReceiptEditor({ tenant, invoice, options, currency }: { tenant: string; invoice: SupplierInvoiceRecord; options: Options; currency: string }) {
    const router = useRouter();
    const editable = invoice.state === "DRAFT";
    const [supplierId, setSupplierId] = useState(invoice.supplier.id);
    const [supplierNumber, setSupplierNumber] = useState(invoice.supplierNumber ?? "");
    const [otherReference, setOtherReference] = useState(invoice.otherReference ?? "");
    const [postDate, setPostDate] = useState(invoice.postDate);
    const [dueDate, setDueDate] = useState(invoice.dueDate ?? "");
    const [taxRate, setTaxRate] = useState(invoice.taxRate);
    const [pricesIncludeTax, setPricesIncludeTax] = useState(invoice.pricesIncludeTax);
    const [freight, setFreight] = useState(invoice.freight);
    const [note, setNote] = useState(invoice.note ?? "");
    const [lines, setLines] = useState<Line[]>(
        invoice.lines.length
            ? invoice.lines.map((l) => ({
                key: l.id, id: l.id, productId: l.productId ?? "", description: l.description, quantity: l.quantity, unitCost: l.unitCost,
                taxExempt: l.taxExempt, orderLineId: l.orderLineId, documentId: l.documentId ?? "",
                newSellPrice: l.newSellPrice === null ? "" : String(l.newSellPrice), currentCost: l.currentCost, currentPrice: l.currentPrice,
                serialNumbers: l.serialNumbers ?? "", requiresSerial: l.requiresSerial,
            }))
            : [blank()],
    );
    const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
    const [busy, start] = useTransition();
    const [voiding, setVoiding] = useState(false);

    const totals = costTotals(lines.map((l) => ({ quantity: l.quantity, unitCost: l.unitCost, taxExempt: l.taxExempt })), { taxRate, pricesIncludeTax, freight });
    const set = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, n) => (n === i ? { ...l, ...patch } : l)));

    function pickProduct(i: number, productId: string) {
        const product = options.products.find((p) => p.id === productId);
        set(i, {
            productId, currentCost: product?.cost ?? null, currentPrice: product?.price ?? null, requiresSerial: product?.requiresSerial ?? false,
            ...(product ? { description: lines[i].description || product.description, unitCost: lines[i].unitCost || product.cost } : {}),
        });
    }

    const payload = () => ({
        supplierId, supplierNumber, otherReference, postDate, dueDate, taxRate, pricesIncludeTax, freight, note,
        lines: lines.map((l) => ({
            id: l.id, productId: l.productId || null, description: l.description, quantity: l.quantity, unitCost: l.unitCost,
            taxExempt: l.taxExempt, orderLineId: l.orderLineId, documentId: l.documentId || null, newSellPrice: l.newSellPrice === "" ? null : Number(l.newSellPrice),
            serialNumbers: l.serialNumbers || null,
        })),
    });

    function save(after?: () => void) {
        setStatus(null);
        start(async () => {
            const result = await saveInvoiceAction(tenant, invoice.id, payload());
            if (!result.ok) {
                setStatus({ ok: false, text: result.message });
                return;
            }
            if (after) after();
            else {
                setStatus({ ok: true, text: "Saved" });
                router.refresh();
            }
        });
    }

    function process() {
        save(() => start(async () => {
            const result = await processInvoiceAction(tenant, invoice.id);
            setStatus({ ok: result.ok, text: result.message });
            router.refresh();
        }));
    }

    return (
        <div className="space-y-4">
            <section className="rounded-sm border border-slate-200 bg-white">
                <div className="grid gap-3 px-4 py-3 sm:grid-cols-2 lg:grid-cols-4">
                    <UiField className="space-y-1 text-sm"><FieldLabel className="text-slate-600">Supplier</FieldLabel>
                        <Choice value={supplierId} onValueChange={setSupplierId} disabled={!editable} options={options.suppliers.map((s) => ({ value: s.id, label: s.companyName }))} className="h-9" />
                    </UiField>
                    <label className="space-y-1 text-sm"><span className="text-slate-600">Their invoice number</span><input value={supplierNumber} onChange={(e) => setSupplierNumber(e.target.value)} disabled={!editable} placeholder="e.g. 4471" className={`${cell} h-9`} /></label>
                    <UiField className="space-y-1 text-sm"><FieldLabel className="block text-slate-600">Invoice date</FieldLabel><DatePick value={postDate} onValueChange={setPostDate} disabled={!editable} /></UiField>
                    <UiField className="space-y-1 text-sm"><FieldLabel className="block text-slate-600">Due</FieldLabel><DatePick value={dueDate} onValueChange={setDueDate} disabled={!editable} /></UiField>
                    <label className="space-y-1 text-sm"><span className="text-slate-600">Other reference</span><input value={otherReference} onChange={(e) => setOtherReference(e.target.value)} disabled={!editable} className={`${cell} h-9`} /></label>
                    <label className="space-y-1 text-sm"><span className="text-slate-600">Tax rate</span><input value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value) || 0)} inputMode="decimal" disabled={!editable} className={`${numCell} h-9`} /></label>
                    <label className="space-y-1 text-sm"><span className="text-slate-600">Freight</span><input value={freight} onChange={(e) => setFreight(Number(e.target.value) || 0)} inputMode="decimal" disabled={!editable} className={`${numCell} h-9`} /></label>
                    <label className="flex items-end gap-2 pb-2 text-sm text-slate-600">
                        <input type="checkbox" checked={pricesIncludeTax} onChange={(e) => setPricesIncludeTax(e.target.checked)} disabled={!editable} className="accent-teal-700" />
                        Their costs include tax
                    </label>
                </div>
            </section>

            <section className="rounded-sm border border-slate-200 bg-white">
                <div className="hidden grid-cols-12 gap-2 border-b bg-slate-50 px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 md:grid">
                    <span className="col-span-3">Product</span><span className="col-span-3">Description</span><span className="col-span-1 text-right">Qty</span>
                    <span className="col-span-1 text-right">Cost</span><span className="col-span-2">New sell price</span><span className="col-span-1 text-right">Total</span>
                </div>
                <ul className="divide-y divide-slate-100">
                    {lines.map((line, i) => {
                        const costExTax = unitCostExTax(line.unitCost, taxRate, pricesIncludeTax, line.taxExempt);
                        const suggestion = line.currentCost !== null && line.currentPrice !== null ? keepMarginPrice(costExTax, line.currentCost, line.currentPrice) : null;
                        const costRose = line.currentCost !== null && costExTax > line.currentCost;
                        return (
                            <li key={line.key} className="grid grid-cols-12 items-center gap-2 px-3 py-2">
                                <Choice
                                    value={line.productId}
                                    onValueChange={(id) => pickProduct(i, id)}
                                    disabled={!editable}
                                    allowEmpty="Not a stocked product"
                                    options={options.products.map((p) => ({ value: p.id, label: `${p.itemCode} · ${p.description}` }))}
                                    className="col-span-12 md:col-span-3"
                                    aria-label={`Product, line ${i + 1}`}
                                />
                                <input value={line.description} onChange={(e) => set(i, { description: e.target.value })} placeholder="What arrived" disabled={!editable} className={`${cell} col-span-12 md:col-span-3`} />
                                <input value={line.quantity} onChange={(e) => set(i, { quantity: Number(e.target.value) || 0 })} inputMode="decimal" disabled={!editable} className={`${numCell} col-span-3 md:col-span-1`} aria-label="Quantity" />
                                <input value={line.unitCost} onChange={(e) => set(i, { unitCost: Number(e.target.value) || 0 })} inputMode="decimal" disabled={!editable} className={`${numCell} col-span-3 md:col-span-1`} aria-label="Unit cost" />
                                <span className="col-span-5 flex items-center gap-1 md:col-span-2">
                                    <input value={line.newSellPrice} onChange={(e) => set(i, { newSellPrice: e.target.value })} inputMode="decimal" placeholder={line.currentPrice !== null ? `now ${line.currentPrice}` : "—"} disabled={!editable || !line.productId} className={`${numCell}`} aria-label="New sell price" />
                                    {editable && suggestion !== null && suggestion !== line.currentPrice && (
                                        <button type="button" onClick={() => set(i, { newSellPrice: String(suggestion) })} className="whitespace-nowrap rounded bg-slate-100 px-1.5 py-1 text-[10px] text-slate-600 hover:bg-slate-200" title="Keep the margin this product sells at today">
                                            {suggestion}
                                        </button>
                                    )}
                                </span>
                                <span className="col-span-6 text-right text-sm tabular-nums text-slate-700 md:col-span-1">
                                    {money(line.quantity * line.unitCost, currency)}
                                    {costRose && <span className="block text-[10px] text-amber-700">cost up</span>}
                                </span>
                                {editable && (
                                    <button type="button" onClick={() => setLines((ls) => (ls.length === 1 ? ls : ls.filter((_, n) => n !== i)))} className="relative hit-area col-span-1 justify-self-end p-1 text-slate-500 hover:text-red-700" aria-label="Remove line">
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                )}
                                {line.requiresSerial && (
                                    <label className="col-span-12 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                        Serial numbers that arrived
                                        <input
                                            value={line.serialNumbers} onChange={(e) => set(i, { serialNumbers: e.target.value })} disabled={!editable}
                                            placeholder="One per unit, separated by commas" className={`${cell} min-w-64 flex-1`} aria-label="Serial numbers"
                                        />
                                        <span className={line.serialNumbers.split(/[\n,;]+/).filter((x) => x.trim()).length === Math.abs(Math.round(line.quantity)) ? "text-teal-700" : "text-amber-700"}>
                                            {line.serialNumbers.split(/[\n,;]+/).filter((x) => x.trim()).length} of {Math.abs(Math.round(line.quantity))}
                                        </span>
                                    </label>
                                )}
                            </li>
                        );
                    })}
                </ul>
                {editable && (
                    <div className="border-t border-slate-100 px-3 py-2">
                        <Button type="button" size="sm" variant="ghost" className="h-7 text-teal-700" onClick={() => setLines((ls) => [...ls, blank()])}><Plus className="mr-1 h-3.5 w-3.5" />Add line</Button>
                    </div>
                )}
                <dl className="flex flex-wrap justify-end gap-x-6 border-t border-slate-100 px-4 py-2 text-sm">
                    <span className="flex gap-2"><dt className="text-slate-500">Subtotal</dt><dd className="tabular-nums text-slate-700">{money(totals.subtotal, currency)}</dd></span>
                    <span className="flex gap-2"><dt className="text-slate-500">Tax at {taxRate}%</dt><dd className="tabular-nums text-slate-700">{money(totals.taxTotal, currency)}</dd></span>
                    <span className="flex gap-2"><dt className="font-medium text-slate-700">Total</dt><dd className="font-semibold tabular-nums text-slate-900">{money(totals.total, currency)}</dd></span>
                </dl>
            </section>

            <label className="block max-w-2xl space-y-1 text-sm"><span className="text-slate-600">Note</span>
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} disabled={!editable} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50" />
            </label>

            <div className="flex flex-wrap items-center gap-2">
                {editable && <Button type="button" variant="outline" disabled={busy} onClick={() => save()}>{busy ? "Saving…" : "Save"}</Button>}
                {editable && <Button type="button" className="bg-teal-700 hover:bg-teal-800" disabled={busy} onClick={process}>Put on the shelf</Button>}
                {invoice.state === "PROCESSED" && (
                    <>
                        <Button type="button" variant="ghost" className="text-slate-700 hover:text-red-700" disabled={busy} onClick={() => setVoiding(true)}>
                            Void<span className="sr-only"> this receipt</span>
                        </Button>
                        <ReasonDialog
                            open={voiding}
                            onOpenChange={setVoiding}
                            title={`Void the receipt from ${invoice.supplier?.companyName ?? "this supplier"}?`}
                            consequence={<>The stock it put on the shelf comes back off, and {money(totals.total, currency)} comes off what you owe {invoice.supplier?.companyName ?? "the supplier"}. The receipt stays on record, marked void. This cannot be undone.</>}
                            label="Reason for voiding"
                            name="reason"
                            hint="Kept in the audit log with your name."
                            minLength={1}
                            confirm="Void the receipt"
                            agent={`Voids the receipt from ${invoice.supplier?.companyName ?? "the supplier"} for ${money(totals.total, currency)}`}
                            onConfirm={async (form) => {
                                const result = await voidInvoiceAction(tenant, invoice.id, String(form.get("reason")));
                                if (!result.ok) return result.message ?? "Not voided";
                                setStatus({ ok: true, text: "Voided; the stock has come back off." });
                                router.refresh();
                            }}
                        />
                    </>
                )}
                <SaveStatus status={status} />
            </div>
        </div>
    );
}
