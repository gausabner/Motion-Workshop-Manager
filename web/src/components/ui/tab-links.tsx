import Link from "next/link";
import { cn } from "@/lib/utils";

export type TabLink = { key: string; href: string; label: string; current: boolean; count?: number };

/** The one look for a row of filters that are pages: an underline under the current one. */
export function TabLinks({ label, items, className }: { label: string; items: TabLink[]; className?: string }) {
    return (
        <nav aria-label={label} className={cn("flex gap-1 overflow-x-auto border-b border-slate-200", className)}>
            {items.map((t) => (
                <Link
                    key={t.key}
                    href={t.href}
                    aria-current={t.current ? "page" : undefined}
                    className={cn(
                        "-mb-px inline-flex shrink-0 items-center whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors duration-150 pointer-coarse:min-h-11",
                        t.current ? "border-teal-700 font-semibold text-teal-700" : "border-transparent text-slate-600 hover:text-slate-900",
                    )}
                >
                    {t.label}
                    {/* A real space, so a screen reader says "Quotations 1", not "Quotations1". */}
                    {t.count !== undefined && <> <span className={cn("ml-1 tabular-nums font-normal", t.current ? "text-teal-700" : "text-slate-600")}>{t.count}</span></>}
                </Link>
            ))}
        </nav>
    );
}
