import Link from "next/link";
import { ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { JobStatusPill, StatePill } from "@/components/documents/StatusPill";
import { DOCUMENT_TYPE_LABELS } from "@/lib/documents/types";
import type { OpenWorkRow } from "@/lib/documents/queries";
import { dateShort, money } from "@/lib/format";

export function OpenWorkPanel({ tenant, customerId, rows }: { tenant: string; customerId: string; rows: OpenWorkRow[] }) {
    const base = `/${tenant}/dashboard`;
    return (
        <section id="documents" aria-labelledby="open-work-title" className="border border-slate-200 rounded-sm bg-white">
            <div className="flex items-center justify-between px-4 py-2 border-b bg-slate-50">
                <h2 id="open-work-title" className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                    <ListChecks className="w-3.5 h-3.5" aria-hidden /> Open work
                </h2>
                <Button asChild size="sm" variant="outline" className="h-7">
                    <Link href={`${base}/transactions?customer=${customerId}`}>All documents</Link>
                </Button>
            </div>
            {rows.length === 0 ? (
                <p className="px-4 py-4 text-sm text-slate-500">No open quotes, bookings or job cards.</p>
            ) : (
                <Table data-mobile="cards">
                    <TableHeader>
                        <TableRow className="text-xs">
                            <TableHead className="pl-4 text-slate-500 font-semibold">Date</TableHead>
                            <TableHead className="text-slate-500 font-semibold">Number</TableHead>
                            <TableHead className="text-slate-500 font-semibold">Type</TableHead>
                            <TableHead className="text-slate-500 font-semibold">Vehicle</TableHead>
                            <TableHead className="text-slate-500 font-semibold">Status</TableHead>
                            <TableHead className="text-right pr-4 text-slate-500 font-semibold">Total</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rows.map((d) => (
                            <TableRow key={d.id} className="text-sm">
                                <TableCell data-label="Date" className="pl-4 py-1.5 tabular-nums text-slate-600 whitespace-nowrap">{dateShort(d.postDate)}</TableCell>
                                <TableCell data-mobile="primary" className="py-1.5 font-medium">
                                    <Link href={`${base}/documents/${d.id}`} className="text-slate-700 hover:text-teal-700">{d.number ?? d.jobNumber ?? "Draft"}</Link>
                                    {d.description && <span className="block max-w-[260px] truncate text-xs font-normal text-slate-500" title={d.description}>{d.description}</span>}
                                </TableCell>
                                <TableCell data-label="Type" className="py-1.5 text-slate-600 whitespace-nowrap">
                                    {DOCUMENT_TYPE_LABELS[d.type]} <StatePill state={d.state} type={d.type} />
                                </TableCell>
                                <TableCell data-label="Vehicle" className="py-1.5 whitespace-nowrap">
                                    {d.vehicle ? (
                                        <Link href={`${base}/vehicles/${d.vehicle.id}`} className="inline-block bg-yellow-100 border border-yellow-400 text-yellow-800 text-[11px] font-bold px-1.5 py-0.5 rounded-xs">{d.vehicle.plate}</Link>
                                    ) : ""}
                                </TableCell>
                                <TableCell data-label="Status" className="py-1.5">{d.jobStatus ? <JobStatusPill status={d.jobStatus} /> : ""}</TableCell>
                                <TableCell data-label="Total" className="py-1.5 pr-4 text-right tabular-nums font-medium text-slate-700">{money(d.total)}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            )}
        </section>
    );
}
