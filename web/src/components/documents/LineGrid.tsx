"use client";

import { Plus, Trash2, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Choice } from "@/components/ui/choice";
import { Tip } from "@/components/ui/tip";
import { LINE_TYPE_LABELS, PRODUCT_TO_LINE_TYPE } from "@/lib/documents/types";
import { calculateLine, round2 } from "@/lib/documents/totals";
import { expandBundle } from "@/lib/products/bundles";
import { money } from "@/lib/format";
import type { EditorOptions } from "@/lib/documents/queries";
import type { LineType } from "@prisma/client";

export type EditorLine = {
    key: string;
    id?: string;
    /** Lines expanded from one bundle share this; the parent carries the price. */
    bundleGroup?: string | null;
    bundleRole?: "PARENT" | "COMPONENT" | null;
    productId: string | null;
    lineType: LineType;
    description: string;
    quantity: number;
    /** Labour hours worked on this line; null when not tracked. */
    hours: number | null;
    unitPrice: number;
    unitCost: number;
    vatRate: number;
    discountPercent: number;
    serialNumbers: string | null;
    isCustomerSupplied: boolean;
};

type Props = {
    lines: EditorLine[];
    /** The state setter itself, so rapid edits queue instead of overwriting each other. */
    onChange: React.Dispatch<React.SetStateAction<EditorLine[]>>;
    products: EditorOptions["products"];
    pricesIncludeTax: boolean;
    /** The document's snapshotted rate, applied to standard-rated lines. */
    taxRate: number;
    showCost: boolean;
    readOnly: boolean;
};

const cell = "h-8 w-full rounded-sm border border-slate-200 bg-white px-2 text-sm placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-teal-700 disabled:bg-slate-50 disabled:text-slate-600";
const num = `${cell} text-right tabular-nums`;

/** Keys for expanded bundle lines. Module-level, so nothing random is read while rendering. */
let bundleSeq = 0;
function nextBundleKeys(): { group: string; key: () => string } {
    const group = `b${Date.now().toString(36)}${(bundleSeq += 1)}`;
    let n = 0;
    return { group, key: () => `${group}-${(n += 1)}` };
}

export function newLine(vatRate: number): EditorLine {
    return {
        key: `new-${Math.random().toString(36).slice(2)}`,
        productId: null,
        lineType: "STOCK",
        description: "",
        quantity: 1,
        hours: null,
        unitPrice: 0,
        unitCost: 0,
        vatRate,
        discountPercent: 0,
        serialNumbers: null,
        isCustomerSupplied: false,
    };
}

export function LineGrid({ lines, onChange, products, pricesIncludeTax, taxRate, showCost, readOnly }: Props) {
    function update(index: number, patch: Partial<EditorLine>) {
        onChange((prev) => prev.map((l, i) => (i === index ? { ...l, ...patch } : l)));
    }

    /** Picking a product fills description, price, cost, VAT and line type in one go. */
    function pickProduct(index: number, itemCode: string) {
        const p = products.find((x) => x.itemCode.toLowerCase() === itemCode.trim().toLowerCase());
        if (!p) {
            update(index, { productId: null });
            return;
        }
        // A bundle becomes the lines it is made of, so stock moves and the job costs what it cost.
        if (p.isBundle && p.bundleItems.length > 0) {
            const { group, key } = nextBundleKeys();
            const expanded = expandBundle(
                {
                    productId: p.id, description: p.description, lineType: PRODUCT_TO_LINE_TYPE[p.type], pricing: p.bundlePricing,
                    price: p.retailPrice, vatRate: p.vatExempt ? 0 : taxRate,
                    components: p.bundleItems.map((c) => ({
                        productId: c.productId, description: c.description, lineType: PRODUCT_TO_LINE_TYPE[c.type],
                        quantity: c.quantity, unitPrice: c.retailPrice, unitCost: c.costExTax, vatRate: c.vatExempt ? 0 : taxRate,
                    })),
                },
                lines[index]?.quantity || 1,
                group,
            );
            onChange((prev) => [
                ...prev.slice(0, index),
                ...expanded.map((line) => ({
                    ...newLine(taxRate),
                    key: key(),
                    bundleGroup: line.bundleGroup,
                    bundleRole: line.bundleRole,
                    productId: line.productId,
                    lineType: line.lineType,
                    description: line.description,
                    quantity: line.quantity,
                    unitPrice: line.unitPrice,
                    unitCost: line.unitCost,
                    vatRate: line.vatRate,
                })),
                ...prev.slice(index + 1),
            ]);
            return;
        }
        onChange((prev) =>
            prev.map((l, i) =>
                i === index
                    ? {
                          ...l,
                          productId: p.id,
                          description: p.description,
                          unitPrice: p.retailPrice,
                          unitCost: p.costExTax,
                          vatRate: p.vatExempt ? 0 : taxRate,
                          lineType: PRODUCT_TO_LINE_TYPE[p.type],
                          quantity: p.type === "LABOUR" && p.defaultLabourQty ? p.defaultLabourQty : l.quantity || 1,
                      }
                    : l,
            ),
        );
    }

    const codeOf = (productId: string | null) => products.find((p) => p.id === productId)?.itemCode ?? "";

    return (
        <div className="border border-slate-200 rounded-sm bg-white">
            <div className="flex items-center justify-between px-4 py-2 border-b bg-slate-50">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Items</h2>
                {!readOnly && (
                    <Button type="button" size="sm" variant="outline" className="h-7" onClick={() => onChange((prev) => [...prev, newLine(taxRate)])}>
                        <Plus className="w-3.5 h-3.5 mr-1" />Add line
                    </Button>
                )}
            </div>

            {/* On a tablet or wider it scrolls on its own, focusable so a keyboard can scroll it too; on a phone each line is a card. */}
            <div className="md:overflow-x-auto" tabIndex={0} role="region" aria-label="Items">
                <table data-mobile="lines" className="w-full text-sm md:min-w-[900px]">
                    <thead>
                        <tr className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                            <th className="w-6"></th>
                            <th className="text-left font-semibold px-2 py-1.5 w-28">Code</th>
                            <th className="text-left font-semibold px-2 py-1.5">Description</th>
                            <th className="text-left font-semibold px-2 py-1.5 w-28">Type</th>
                            <th className="text-right font-semibold px-2 py-1.5 w-20">Qty</th>
                            <th className="text-right font-semibold px-2 py-1.5 w-16">Hours</th>
                            <th className="text-right font-semibold px-2 py-1.5 w-28">Unit price</th>
                            {showCost && <th className="text-right font-semibold px-2 py-1.5 w-28">Unit cost</th>}
                            <th className="text-right font-semibold px-2 py-1.5 w-16">Disc %</th>
                            <th className="text-right font-semibold px-2 py-1.5 w-16">VAT %</th>
                            <th className="text-right font-semibold px-2 py-1.5 w-28">Line total</th>
                            {!readOnly && <th className="w-8"></th>}
                        </tr>
                    </thead>
                    <tbody>
                        {lines.length === 0 && (
                            <tr data-empty><td colSpan={showCost ? 12 : 11} className="px-4 py-8 text-center text-sm text-slate-500">
                                No lines yet. {readOnly ? "" : "Add a line, or type a product code to use its price."}
                            </td></tr>
                        )}
                        {lines.map((line, i) => {
                            const t = calculateLine(line, pricesIncludeTax);
                            const margin = t.lineSubtotal > 0 ? round2(((t.lineSubtotal - t.cost) / t.lineSubtotal) * 100) : 0;
                            return (
                                <tr key={line.key} className={line.bundleRole === "COMPONENT" ? "border-b border-slate-100 last:border-0 bg-slate-50/70 hover:bg-slate-50" : "border-b border-slate-100 last:border-0 hover:bg-slate-50/60"}>
                                    <td data-cell="grip" className="text-center text-slate-300">
                                        {/* What is inside a bundle sits under it, so the grid reads the way the document prints. */}
                                        {line.bundleRole === "COMPONENT" ? <span className="text-slate-500" title="Part of the bundle above">└</span> : <GripVertical className="w-3.5 h-3.5 inline" />}
                                    </td>
                                    <td data-cell="code" data-label="Code" className="px-1 py-1">
                                        <input
                                            className={cell}
                                            list="product-codes"
                                            defaultValue={codeOf(line.productId)}
                                            disabled={readOnly}
                                            placeholder="—"
                                            onChange={(e) => pickProduct(i, e.target.value)}
                                            aria-label={`Product code, line ${i + 1}`}
                                        />
                                    </td>
                                    <td data-cell="desc" data-label="Description" className="px-1 py-1">
                                        <input className={cell} value={line.description} disabled={readOnly} onChange={(e) => update(i, { description: e.target.value })} placeholder="What was done or supplied" aria-label={`Description, line ${i + 1}`} />
                                    </td>
                                    <td data-cell="type" data-label="Type" className="px-1 py-1">
                                        <Choice
                                            value={line.lineType}
                                            disabled={readOnly}
                                            onValueChange={(lineType) => update(i, { lineType: lineType as LineType })}
                                            options={Object.entries(LINE_TYPE_LABELS).filter(([k]) => k !== "FREIGHT").map(([value, label]) => ({ value, label }))}
                                            aria-label={`Type, line ${i + 1}`}
                                        />
                                    </td>
                                    <td data-cell="qty" data-label="Qty" className="px-1 py-1"><input type="number" step="0.01" className={num} value={line.quantity} disabled={readOnly} onChange={(e) => update(i, { quantity: Number(e.target.value) })} aria-label={`Quantity, line ${i + 1}`} /></td>
                                    <td data-cell="hours" data-label="Hours" className="px-1 py-1"><input type="number" step="0.25" min="0" className={num} value={line.hours ?? ""} placeholder="—" disabled={readOnly} onChange={(e) => update(i, { hours: e.target.value === "" ? null : Number(e.target.value) })} aria-label={`Hours, line ${i + 1}`} /></td>
                                    <td data-cell="price" data-label="Unit price" className="px-1 py-1"><input type="number" step="0.01" min="0" className={num} value={line.unitPrice} disabled={readOnly} onChange={(e) => update(i, { unitPrice: Number(e.target.value) })} aria-label={`Unit price, line ${i + 1}`} /></td>
                                    {showCost && (
                                        <td data-cell="cost" data-label="Unit cost" className="px-1 py-1">
                                            <input type="number" step="0.01" min="0" className={num} value={line.unitCost} disabled={readOnly} onChange={(e) => update(i, { unitCost: Number(e.target.value) })} aria-label={`Unit cost, line ${i + 1}`} />
                                            {t.cost > 0 && <span className={`block text-xs tabular-nums text-right pr-1 ${margin < 0 ? "text-red-700" : "text-slate-600"}`}>{margin}% margin</span>}
                                        </td>
                                    )}
                                    <td data-cell="disc" data-label="Disc %" className="px-1 py-1"><input type="number" step="0.01" min="0" max="100" className={num} value={line.discountPercent} disabled={readOnly} onChange={(e) => update(i, { discountPercent: Number(e.target.value) })} aria-label={`Discount percent, line ${i + 1}`} /></td>
                                    <td data-cell="vat" data-label="VAT %" className="px-1 py-1"><input type="number" step="0.01" min="0" max="100" className={num} value={line.vatRate} disabled={readOnly} onChange={(e) => update(i, { vatRate: Number(e.target.value) })} aria-label={`VAT percent, line ${i + 1}`} /></td>
                                    <td data-cell="total" data-label="Line total" className="px-2 py-1 text-right tabular-nums font-medium text-slate-700">{money(t.lineTotal)}</td>
                                    {!readOnly && (
                                        <td data-cell="remove" className="px-1 py-1 text-center">
                                            <Tip text="Remove line">
                                                <button type="button" onClick={() => onChange((prev) => prev.filter((_, j) => j !== i))} className="relative hit-area text-slate-600 hover:text-red-700" aria-label={`Remove line ${i + 1}`}>
                                                    <Trash2 className="w-4 h-4" aria-hidden />
                                                </button>
                                            </Tip>
                                        </td>
                                    )}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            <datalist id="product-codes">
                {products.map((p) => <option key={p.id} value={p.itemCode}>{p.description}</option>)}
            </datalist>
        </div>
    );
}
