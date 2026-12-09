import Link from "next/link";
import { notFound } from "next/navigation";
import { Car, Archive, ArchiveRestore } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VehicleForm } from "@/components/vehicles/VehicleForm";
import { requireTenant } from "@/lib/auth/session";
import { getVehicle, vehicleHistory } from "@/lib/vehicles/queries";
import { customerHit } from "@/lib/search/hits";
import { setVehicleArchived } from "@/lib/vehicles/actions";
import { dateShort, money } from "@/lib/format";
import type { Metadata } from "next";
import { tabTitle } from "@/lib/copy/terms";
import { SaveStatus } from "@/components/ui/save-status";

export async function generateMetadata({ params }: { params: Promise<{ tenant: string; id: string }> }): Promise<Metadata> {
    const { tenant: slug, id } = await params;
    const { db } = await requireTenant(slug);
    const v = await db.vehicle.findUnique({ where: { id }, select: { plate: true, make: true, model: true } });
    return { title: tabTitle(v?.plate ?? "Vehicle", v ? [v.make, v.model].filter(Boolean).join(" ") : null) };
}

export default async function VehiclePage({ params, searchParams }: { params: Promise<{ tenant: string; id: string }>; searchParams: Promise<{ saved?: string }> }) {
    const [{ tenant: slug, id }, { saved }] = await Promise.all([params, searchParams]);
    const { db, tenant } = await requireTenant(slug);
    const vehicle = await getVehicle(db, id);
    if (!vehicle) notFound();
    const history = await vehicleHistory(db, id);
    const archive = setVehicleArchived.bind(null, slug, vehicle.id, !vehicle.archivedAt);
    return (
        <div className="max-w-7xl mx-auto space-y-6">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <Car className="w-6 h-6 text-slate-400" />
                    <div>
                        <h1 className="text-xl font-bold text-slate-800 leading-tight flex items-center gap-3">
                            <span className="inline-block bg-yellow-100 border border-yellow-400 text-yellow-800 text-sm font-bold px-2 py-0.5 rounded">{vehicle.plate}</span>
                            {vehicle.year ? `${vehicle.year} ` : ""}{vehicle.make} {vehicle.model}
                        </h1>
                        <p className="text-xs text-slate-500">
                            {vehicle.archivedAt ? <span className="text-amber-700 font-medium">Archived {dateShort(vehicle.archivedAt)} · </span> : null}
                            {vehicle.customer ? <>Owner: <Link href={`/${slug}/dashboard/customers/${vehicle.customer.id}`} className="text-teal-700 hover:underline">{vehicle.customer.firstName} {vehicle.customer.lastName}</Link></> : "No owner on record"}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <SaveStatus status={saved ? { ok: true, text: "Saved" } : null} />
                    <form action={archive}>
                        <Button type="submit" variant="outline" size="sm" className={vehicle.archivedAt ? "text-teal-700" : "text-slate-600"}>
                            {vehicle.archivedAt ? <><ArchiveRestore className="w-4 h-4 mr-1" />Restore</> : <><Archive className="w-4 h-4 mr-1" />Archive</>}
                        </Button>
                    </form>
                </div>
            </div>
            <VehicleForm tenant={slug} vehicle={vehicle} initialOwner={vehicle.customer ? customerHit(vehicle.customer) : null} />

            <section className="rounded-sm border border-slate-200 bg-white">
                <h2 className="border-b bg-slate-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Service history</h2>
                {history.length === 0 ? (
                    <p className="px-4 py-3 text-sm text-slate-500">No service history yet. Work on this vehicle appears here once it is processed. Records from your previous system can be imported under Settings &rarr; Import.</p>
                ) : (
                    <ul className="divide-y divide-slate-100 text-sm">
                        {history.map((visit) => (
                            <li key={visit.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2">
                                <span className="w-24 shrink-0 tabular-nums text-slate-500">{dateShort(visit.date)}</span>
                                <span className="min-w-0 flex-1">
                                    <Link href={`/${slug}/dashboard/documents/${visit.id}`} className="text-slate-800 hover:text-teal-700">{visit.description ?? "Service"}</Link>
                                    <span className="block text-xs text-slate-500">
                                        {visit.number ?? visit.reference ?? ""}
                                        {visit.odometer ? ` · ${visit.odometer.toLocaleString("en-NA")} km` : ""}
                                        {visit.imported ? " · from your previous system" : ""}
                                    </span>
                                </span>
                                {visit.total > 0 && <span className="tabular-nums text-slate-600">{money(visit.total, tenant.currency)}</span>}
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    );
}
