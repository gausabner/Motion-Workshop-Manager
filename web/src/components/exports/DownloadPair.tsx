import { Download, FileText, Lock } from "lucide-react";
import { Tip } from "@/components/ui/tip";

/**
 * The two download buttons, wherever a screen can be taken away as a file.
 *
 * CSV first and PDF second, which is the opposite of the audit screen. The
 * order is the recommendation: an owner looking at a report on screen wants to
 * sort it, and the person who wants it on paper knows to look for the second
 * button. On the audit page the filed document is the point, so it leads.
 */
export function DownloadPair({ tenant, report, params = {}, from = "business", locked }: {
    tenant: string;
    report: string;
    params?: Record<string, string | undefined>;
    /** Which download route the report lives on — the owner's or the auditor's. */
    from?: "business" | "audit";
    /**
     * When the workshop's plan does not include these files: the feature and
     * the plan that does. Without it the two buttons looked like downloads and
     * landed on the billing page with no word of why — which is exactly how a
     * demonstration goes wrong.
     */
    locked?: { feature: string; plan: string };
}) {
    if (locked) {
        return (
            <a
                href={`/${tenant}/dashboard/settings/billing?feature=${locked.feature}`}
                title={`Included in the ${locked.plan} plan`}
                className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-slate-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
            >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                CSV and PDF
                <span className="sr-only">, included in the {locked.plan} plan</span>
            </a>
        );
    }
    const search = new URLSearchParams({ report, ...Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined) as [string, string][]) });
    const href = (format: "csv" | "pdf") => `/${tenant}/dashboard/reports/${from}/download?${search.toString()}&format=${format}`;
    const style = "inline-flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50";
    return (
        <span className="flex gap-2">
            <a href={href("csv")} className={style}><Download className="h-4 w-4" />CSV</a>
            <a href={href("pdf")} className={style}><FileText className="h-4 w-4" />PDF</a>
        </span>
    );
}

/**
 * One icon, for a screen with no room for two buttons.
 *
 * The customer and vehicle lists have a header that already clips on a phone,
 * and a listing is wanted as a spreadsheet rather than as a filed page, so
 * these get the CSV alone. The PDF is still there on the reports screen for
 * anyone who wants it.
 */
export function DownloadIcon({ tenant, report, params = {}, title }: { tenant: string; report: string; params?: Record<string, string | undefined>; title: string }) {
    const search = new URLSearchParams({ report, ...Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined) as [string, string][]) });
    return (
        <Tip text={title}>
            <a
                href={`/${tenant}/dashboard/reports/business/download?${search.toString()}&format=csv`}
                aria-label={title}
                className="relative hit-area flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-[var(--motion-field-edge)] bg-white text-slate-700 hover:bg-slate-50"
            >
                <Download className="h-4 w-4" aria-hidden />
            </a>
        </Tip>
    );
}
