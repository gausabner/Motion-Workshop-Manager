import Link from "next/link";
import { NavLink } from "@/components/layout/NavLink";
import { requireTenant } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { settingsNeeds, sidebarNavItems } from "@/components/settings/menu";
import { FEATURES, PLAN_NAMES, includes } from "@/lib/plans/features";
import { Lock } from "lucide-react";


export default async function SettingsLayout({
    children,
    params,
}: {
    children: React.ReactNode;
    params: Promise<{ tenant: string }>;
}) {
    const resolvedParams = await params;
    const basePath = `/${resolvedParams.tenant}/dashboard/settings`;
    // Settings for a Full workshop feature the plan does not include are shown
    // locked, leading to Billing, as in the main navigation. Council-only ones
    // are not offered at all.
    const { plan, membership } = await requireTenant(resolvedParams.tenant);
    const isLocked = (item: (typeof sidebarNavItems)[number]) => !!item.feature && !includes(plan, item.feature);
    const items = sidebarNavItems
        .filter((item) => can(membership, settingsNeeds(item.href)))
        .filter((item) => !isLocked(item) || FEATURES[item.feature!].plan !== "council");

    return (
        <div className="flex flex-col space-y-6">
            <div className="flex flex-col space-y-2">
                <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
                <p className="text-muted-foreground text-slate-500">
                    Your workshop&apos;s details, tax, document numbers, messages and team.
                </p>
            </div>
            <div className="flex flex-col space-y-8 lg:flex-row lg:space-x-12 lg:space-y-0">
                {/* Below lg the thirteen items are one row that scrolls on its own,
                    rather than a row that widened the whole page past the screen. */}
                <aside className="-mx-4 min-w-0 sm:-mx-6 lg:mx-0 lg:w-1/5">
                    <nav aria-label="Settings" className="flex gap-1 overflow-x-auto px-4 pb-1 [scrollbar-width:thin] sm:px-6 lg:flex-col lg:gap-0 lg:space-y-1 lg:overflow-visible lg:px-0 lg:pb-0">
                        {items.map((item) =>
                            isLocked(item) ? (
                                <div key={item.href} className="flex shrink-0 flex-col">
                                    <Link
                                        href={`${basePath}/billing?feature=${item.feature}`}
                                        title={`Included in the ${PLAN_NAMES[FEATURES[item.feature!].plan]} plan`}
                                        className="flex items-center whitespace-nowrap rounded-sm px-3 py-2 text-sm font-medium pointer-coarse:min-h-11 text-slate-500 transition-colors hover:bg-slate-100/50 hover:text-slate-700"
                                    >
                                        {item.icon}
                                        {item.title}
                                        <Lock className="ml-2 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                        <span className="sr-only">, included in the {PLAN_NAMES[FEATURES[item.feature!].plan]} plan</span>
                                    </Link>
                                </div>
                            ) : (
                                <div key={item.href} className="flex shrink-0 flex-col">
                                    <NavLink
                                        href={`${basePath}/${item.href}`}
                                        className="flex items-center whitespace-nowrap rounded-sm border-l border-transparent px-3 py-2 text-sm font-medium pointer-coarse:min-h-11 hover:bg-slate-100/50 hover:text-slate-900 text-slate-600 transition-colors"
                                        currentClassName="border-teal-700 font-semibold text-slate-900"
                                    >
                                        {item.icon}
                                        {item.title}
                                    </NavLink>
                                </div>
                            ),
                        )}
                    </nav>
                </aside>
                <div className="flex-1 lg:max-w-4xl">{children}</div>
            </div>
        </div>
    );
}
