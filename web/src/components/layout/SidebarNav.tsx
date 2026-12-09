"use client";

import { useId } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    Bell, Building2, Car, CarFront, CalendarDays, ClipboardList, FileBarChart, LayoutDashboard,
    ListChecks, Megaphone, Package, Receipt, Settings, Timer, TrendingUp, Truck,
    Users, Wallet, Wrench, Lock, MapPin, PackageCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { FEATURES, PLAN_NAMES, type Feature } from "@/lib/plans/features";
import { TERM } from "@/lib/copy/terms";

/**
 * The sidebar, in five groups rather than twenty flat links.
 *
 * The old list ran Dashboard → Team in one column with no grouping and no
 * indication of where you were standing. Both matter more here than in most
 * products: a service advisor is interrupted constantly — a customer at the
 * counter, a phone in the other hand — and loses their place a dozen times a
 * day. Grouping gives them somewhere to look; the active marker tells them
 * where they already are.
 *
 * The groups follow the working day rather than the data model: what is
 * happening today, the work itself, the money, the parts, and the things you
 * set up once. "Transactions" sits under Work rather than Money because a
 * service advisor reaches for it to find a job, not to count takings.
 */

/**
 * `show` is about the person: a role that may not see costs never sees the
 * parts screens. `feature` is about the workshop's plan, and a screen outside
 * it is shown locked rather than hidden, so an owner can see what the next plan
 * adds and find out how to move up. Council-only features stay hidden: they
 * are for a different kind of buyer, and listing them to a two-bay workshop
 * would be noise.
 */
type Item = { href: string; label: string; icon: LucideIcon; show?: boolean; feature?: Feature; exact?: boolean; also?: string[] };
type Group = { label: string; items: Item[] };

export function SidebarNav({
    base,
    reports,
    cost,
    manages,
    messages = true,
    settings = true,
    receipts = true,
    parts = true,
    write = true,
    features,
}: {
    base: string;
    reports: boolean;
    cost: boolean;
    manages: boolean;
    /**
     * Whether this person may open Messages, any settings page, and the
     * receipts list. Each mirrors the check the page itself makes, so the menu
     * never offers a screen that answers "This needs permission" — a mechanic
     * was offered Settings, Messages and Reports, and every one was a wall.
     */
    messages?: boolean;
    settings?: boolean;
    receipts?: boolean;
    /** Whether this person maintains products and suppliers: purchasing and suppliers need it, not merely seeing costs. */
    parts?: boolean;
    /** Whether this person creates or edits job cards: lending a courtesy car needs it. */
    write?: boolean;
    /** What the workshop's plan includes. A screen outside it is not offered at all. */
    features: Feature[];
}) {
    const pathname = usePathname();
    const id = useId();
    const has = (f: Feature) => features.includes(f);
    const fleet = has("jobFlow");

    const groups: Group[] = [
        {
            label: "Today",
            items: [
                { href: `${base}/dashboard`, label: "Dashboard", icon: LayoutDashboard, exact: true },
                // An organisation's day starts from where each vehicle is.
                { href: `${base}/dashboard/flow`, label: "On site", icon: MapPin, feature: "jobFlow", show: fleet },
                { href: `${base}/dashboard/schedule`, label: "Booking diary", icon: CalendarDays },
                { href: `${base}/dashboard/reminders`, label: "Reminders", icon: Bell, feature: "reminders" },
                { href: `${base}/dashboard/messages`, label: "Messages", icon: Megaphone, show: messages },
            ],
        },
        {
            label: "Work",
            items: [
                { href: `${base}/dashboard/jobs`, label: "Job cards", icon: ClipboardList, also: [`${base}/dashboard/inspections`] },
                { href: `${base}/dashboard/transactions`, label: TERM.transactions, icon: ListChecks, also: [`${base}/dashboard/documents`, `${base}/dashboard/invoices`] },
                { href: `${base}/dashboard/customers`, label: "Customers", icon: Users },
                { href: `${base}/dashboard/vehicles`, label: "Vehicles", icon: Car },
                { href: `${base}/dashboard/loan-cars`, label: "Courtesy cars", icon: CarFront, show: write, feature: "loanCars" },
            ],
        },
        {
            // An organisation takes no money from customers: no receipts, debtors or profit, only its reports.
            label: fleet ? "Reports" : "Money",
            items: [
                { href: `${base}/dashboard/payments`, label: "Receipts", icon: Wallet, show: receipts && !fleet },
                { href: `${base}/dashboard/reports/receivables`, label: TERM.debtors, icon: Receipt, show: reports && !fleet },
                { href: `${base}/dashboard/reports/margin`, label: "Profit", icon: TrendingUp, show: reports && cost && !fleet },
                { href: `${base}/dashboard/reports/labour`, label: "Mechanic time", icon: Timer, show: reports },
                { href: `${base}/dashboard/reports`, label: "All reports", icon: FileBarChart, show: reports },
            ],
        },
        {
            label: "Parts and purchasing",
            items: [
                { href: `${base}/dashboard/products`, label: "Products", icon: Package, show: cost, feature: "stock" },
                { href: `${base}/dashboard/requisitions`, label: "Requisitions", icon: PackageCheck, feature: "requisitions" },
                { href: `${base}/dashboard/purchasing`, label: TERM.purchasing, icon: Truck, show: cost && parts, feature: "purchasing" },
                { href: `${base}/dashboard/suppliers`, label: "Suppliers", icon: Building2, show: cost && parts, feature: "purchasing" },
            ],
        },
        {
            label: "Setup",
            items: [
                { href: `${base}/dashboard/settings`, label: "Settings", icon: Settings, show: settings },
                { href: `${base}/dashboard/settings/users`, label: "Team", icon: Wrench, show: manages },
            ],
        },
    ];

    const locked = (i: Item) => !!i.feature && !has(i.feature);
    const visible = groups
        .map((g) => ({
            ...g,
            items: g.items.filter((i) => i.show !== false && !(locked(i) && FEATURES[i.feature!].plan === "council")),
        }))
        .filter((g) => g.items.length > 0);

    // Longest matching href wins, so /settings/users marks Team rather than
    // Settings. Dashboard matches only itself, since every screen sits under it;
    // a job card or invoice belongs to the list it was opened from.
    const under = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
    const active = visible
        .flatMap((g) => g.items)
        .filter((i) => !locked(i))
        .map((i) => ({ i, at: i.exact ? (pathname === i.href ? i.href.length : -1) : Math.max(under(i.href) ? i.href.length : -1, ...(i.also ?? []).map((a) => (under(a) ? a.length : -1))) }))
        .filter((m) => m.at >= 0)
        .sort((a, b) => b.at - a.at)[0]?.i.href;

    // Dense for a mouse, as a counter screen wants: 11px items in a 180px
    // rail. On a touch screen — the phone drawer reuses this list — each row
    // grows to the 44px a thumb needs and the text to 14px, so the same
    // navigation is usable by hand without a second copy of it.
    return (
        <nav aria-label="Main" className="grid items-start gap-px px-2 text-[11px] font-medium">
            {visible.map((group, g) => (
                <div key={group.label} role="group" aria-labelledby={`${id}-${g}`} className="pb-1">
                    <p id={`${id}-${g}`} className="px-3 pb-1 pt-3 text-[9px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                        {group.label}
                    </p>
                    {group.items.map((item) => {
                        const Icon = item.icon;
                        if (locked(item)) {
                            const plan = PLAN_NAMES[FEATURES[item.feature!].plan];
                            return (
                                <Link
                                    key={item.href}
                                    href={`${base}/dashboard/settings/billing?feature=${item.feature}`}
                                    title={`Included in the ${plan} plan`}
                                    className="flex items-center gap-3 rounded-sm px-3 py-2 text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-700 focus-visible:bg-slate-100 focus-visible:text-slate-700 pointer-coarse:min-h-11 pointer-coarse:text-[14px]"
                                >
                                    <Icon className="h-[12px] w-[12px] shrink-0 pointer-coarse:h-4 pointer-coarse:w-4" aria-hidden="true" />
                                    {item.label}
                                    <Lock className="ml-auto h-[11px] w-[11px] shrink-0" aria-hidden="true" />
                                    <span className="sr-only">, included in the {plan} plan</span>
                                </Link>
                            );
                        }
                        const isActive = item.href === active;
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                aria-current={isActive ? "page" : undefined}
                                className={
                                    isActive
                                        ? "flex items-center gap-3 rounded-sm border-l border-teal-700 py-2 pl-[11px] pr-3 font-semibold text-slate-900 transition-colors duration-150 pointer-coarse:min-h-11 pointer-coarse:text-[14px]"
                                        : "flex items-center gap-3 rounded-sm px-3 py-2 text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:bg-slate-100 focus-visible:text-slate-900 pointer-coarse:min-h-11 pointer-coarse:text-[14px]"
                                }
                            >
                                <Icon className="h-[12px] w-[12px] shrink-0 pointer-coarse:h-4 pointer-coarse:w-4" aria-hidden="true" />
                                {item.label}
                            </Link>
                        );
                    })}
                </div>
            ))}
        </nav>
    );
}
