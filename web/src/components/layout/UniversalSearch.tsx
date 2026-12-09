"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Car, ClipboardList, FileText, Plus, Search, User, ArrowRight } from "lucide-react";
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandGroupLabel,
    CommandInput,
    CommandItem,
    CommandList,
} from "@ui-sdk/react/command";
import { Dialog, DialogBackdrop, DialogContent, DialogTitle, DialogTrigger } from "@ui-sdk/react/dialog";
import { searchEverything } from "@/lib/search/actions";
import { createDocument } from "@/lib/documents/actions";
import { DOCUMENT_TYPE_LABELS } from "@/lib/documents/types";
import { dateShort, money } from "@/lib/format";
import type { EverythingHits } from "@/lib/search/types";

type Access = { write: boolean; reports: boolean };
type Shortcut = { value: string; label: string; icon: typeof Plus };

const NONE: EverythingHits = { customers: [], vehicles: [], documents: [] };
const STATE_WORDS: Record<string, string> = { DRAFT: "Draft", PROCESSED: "Processed", CLOSED: "Paid", VOID: "Void" };

const itemClass =
    "flex cursor-pointer items-center gap-3 px-3 py-2 text-sm text-slate-800 data-highlighted:bg-slate-100 data-highlighted:shadow-[inset_2px_0_0_var(--color-teal-700)] data-pending:opacity-60 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-slate-500";
const groupLabelClass = "px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-wider text-slate-600";

/**
 * One search for the whole workshop, from the header: customers, vehicles,
 * documents by number, and the everyday "new" and "go to" actions. "/" opens
 * it from anywhere outside a text field.
 */
export function UniversalSearch({ tenant, access, fleet = false }: { tenant: string; access: Access; fleet?: boolean }) {
    // An organisation finds a vehicle by its fleet number as often as by its plate.
    const what = fleet ? ["vehicles", "fleet numbers", "job cards"] : ["customers", "vehicles", "documents"];
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [hits, setHits] = useState<EverythingHits>(NONE);
    const [loading, setLoading] = useState(false);
    const [, start] = useTransition();
    const request = useRef(0);
    const base = `/${tenant}/dashboard`;

    useEffect(() => {
        if (!open) return;
        const mine = ++request.current;
        if (!query.trim()) {
            const clear = setTimeout(() => { setHits(NONE); setLoading(false); }, 0);
            return () => clearTimeout(clear);
        }
        const timer = setTimeout(async () => {
            setLoading(true);
            try {
                const found = await searchEverything(tenant, query);
                if (mine === request.current) setHits(found);
            } finally {
                if (mine === request.current) setLoading(false);
            }
        }, 200);
        return () => clearTimeout(timer);
    }, [query, open, tenant]);

    const shortcuts: Shortcut[] = [
        ...(access.write
            ? [
                  { value: "new:JOB_CARD", label: "New job card", icon: Plus },
                  { value: "new:INVOICE", label: "New invoice", icon: Plus },
                  { value: "new:QUOTE", label: "New quote", icon: Plus },
              ]
            : []),
        { value: `go:${base}/jobs`, label: "Go to job cards", icon: ArrowRight },
        { value: `go:${base}/schedule`, label: "Go to the booking diary", icon: ArrowRight },
        { value: `go:${base}/transactions`, label: "Go to transactions", icon: ArrowRight },
        ...(access.reports ? [{ value: `go:${base}/reports`, label: "Go to reports", icon: ArrowRight }] : []),
    ];
    const words = query.trim().toLowerCase();
    const matchingShortcuts = words ? shortcuts.filter((s) => s.label.toLowerCase().includes(words)) : shortcuts;

    function run(value: string) {
        const [kind, ...rest] = value.split(":");
        const target = rest.join(":");
        setOpen(false);
        setQuery("");
        if (kind === "new") return start(() => createDocument(tenant, target as Parameters<typeof createDocument>[1]));
        if (kind === "go") return router.push(target);
        if (kind === "customer") return router.push(`${base}/customers/${target}`);
        if (kind === "vehicle") return router.push(`${base}/vehicles/${target}`);
        if (kind === "doc") return router.push(`${base}/documents/${target}`);
        if (kind === "all") return router.push(`${base}/customers?q=${encodeURIComponent(target)}`);
    }

    return (
        <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setQuery(""); }}>
            <DialogTrigger
                shortcut="/"
                className="flex h-9 w-full min-w-0 items-center gap-2 border border-[var(--motion-field-edge)] bg-white px-3 text-left text-sm text-slate-600 transition-colors duration-150 hover:border-slate-500 sm:w-[300px] md:w-[220px] lg:w-[350px]"
            >
                <Search className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">Search {what.join(", ")}…</span>
                <kbd className="hidden border border-slate-300 px-1.5 font-sans text-xs text-slate-600 sm:inline" aria-hidden="true">/</kbd>
            </DialogTrigger>
            <DialogBackdrop className="fixed inset-0 bg-slate-900/20 transition-opacity duration-150 data-starting-style:opacity-0 data-ending-style:opacity-0" />
            <DialogContent className="fixed inset-x-0 top-[10vh] mx-auto flex max-h-[75dvh] w-[min(40rem,calc(100vw-2rem))] flex-col border border-slate-200 bg-white shadow-[0_25px_50px_-12px_rgb(15_23_42/0.15)] outline-none motion-safe:transition-[opacity,translate] motion-safe:duration-150 data-starting-style:opacity-0 data-ending-style:opacity-0 motion-safe:data-starting-style:-translate-y-1">
                <DialogTitle className="sr-only">Search MOTION</DialogTitle>
                <Command filter={false} autoHighlight loop query={query} onQueryChange={(next) => setQuery(next)} onAction={run} status={loading ? "loading" : "idle"} className="flex min-h-0 flex-1 flex-col">
                    <div className="flex items-center gap-2 border-b border-slate-200 px-3">
                        <Search className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                        <CommandInput
                            aria-label={`Search ${what[0]}, ${what[1]} and ${what[2]}`}
                            placeholder={fleet ? "A plate, a fleet number, a job number such as JC-1001…" : "A name, a plate, a number such as JC-1001…"}
                            className="h-12 w-full bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-500"
                        />
                    </div>
                    <CommandEmpty className="px-3 py-6 text-center text-sm text-slate-600 empty:hidden">
                        {(state) => (state.empty && !loading && words ? <>Nothing found for “{query.trim()}”.</> : null)}
                    </CommandEmpty>
                    <CommandList aria-label="Results" className="min-h-0 flex-1 overflow-y-auto pb-2">
                        {hits.documents.length > 0 && (
                            <CommandGroup>
                                <CommandGroupLabel className={groupLabelClass}>Documents</CommandGroupLabel>
                                {hits.documents.map((d) => (
                                    <CommandItem key={d.id} value={`doc:${d.id}`} label={`${DOCUMENT_TYPE_LABELS[d.type]} ${d.number ?? ""}`} className={itemClass}>
                                        <FileText aria-hidden="true" />
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate font-medium">{DOCUMENT_TYPE_LABELS[d.type]} {d.number ?? "(draft)"}</span>
                                            <span className="block truncate text-xs text-slate-600">
                                                {[dateShort(d.date), d.customer, d.plate].filter(Boolean).join(" · ")}
                                            </span>
                                        </span>
                                        <span className="shrink-0 text-right text-xs tabular-nums text-slate-600">
                                            <span className="block">{money(d.total)}</span>
                                            <span className={`block ${d.state === "VOID" ? "font-medium text-red-700" : ""}`}>{STATE_WORDS[d.state] ?? d.state}</span>
                                        </span>
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        )}
                        {hits.customers.length > 0 && (
                            <CommandGroup>
                                <CommandGroupLabel className={groupLabelClass}>Customers</CommandGroupLabel>
                                {hits.customers.map((c) => (
                                    <CommandItem key={c.id} value={`customer:${c.id}`} label={c.label} className={itemClass}>
                                        <User aria-hidden="true" />
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate font-medium">{c.label}</span>
                                            {c.sublabel && <span className="block truncate text-xs text-slate-600">{c.sublabel}</span>}
                                        </span>
                                    </CommandItem>
                                ))}
                                <CommandItem value={`all:${query.trim()}`} label={`All customers matching ${query.trim()}`} className={itemClass}>
                                    <Search aria-hidden="true" />
                                    <span>All customers matching “{query.trim()}”</span>
                                </CommandItem>
                            </CommandGroup>
                        )}
                        {hits.vehicles.length > 0 && (
                            <CommandGroup>
                                <CommandGroupLabel className={groupLabelClass}>Vehicles</CommandGroupLabel>
                                {hits.vehicles.map((v) => (
                                    <CommandItem key={v.id} value={`vehicle:${v.id}`} label={v.label} className={itemClass}>
                                        <Car aria-hidden="true" />
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate font-medium">{v.label}</span>
                                            {v.sublabel && <span className="block truncate text-xs text-slate-600">{v.sublabel}</span>}
                                        </span>
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        )}
                        {matchingShortcuts.length > 0 && (
                            <CommandGroup>
                                <CommandGroupLabel className={groupLabelClass}>{words ? "Actions" : "Start something"}</CommandGroupLabel>
                                {matchingShortcuts.map((s) => (
                                    <CommandItem key={s.value} value={s.value} label={s.label} className={itemClass}>
                                        {s.value.startsWith("new:") ? <Plus aria-hidden="true" /> : <ClipboardList aria-hidden="true" />}
                                        <span>{s.label}</span>
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        )}
                    </CommandList>
                </Command>
                <p className="hidden items-center justify-between border-t border-slate-200 px-3 py-1.5 text-xs text-slate-600 sm:flex">
                    <span>Arrow keys to move, Enter to open, Escape to close</span>
                    {loading && <span>Searching…</span>}
                </p>
            </DialogContent>
        </Dialog>
    );
}
