"use client";

import Link from "next/link";
import { Building2, Check, ChevronsUpDown, Plus } from "lucide-react";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@ui-sdk/react/menu";
import { menuContentClass, menuItemClass } from "@/components/ui/more-menu";
import { cn } from "@/lib/utils";

/**
 * Moving between sites.
 *
 * Each site is a separate business, so this is not a filter — it is leaving one
 * set of books and opening another. The name of the one you are in stays on
 * screen at all times, because the expensive mistake here is invoicing the
 * right job to the wrong company.
 *
 * With only one site there is nothing to switch to, and the name simply sits
 * there as it always did.
 */
export function SiteSwitcher({ current, sites }: { current: string; sites: { slug: string; name: string }[] }) {
    const here = sites.find((s) => s.slug === current);
    const name = here?.name ?? current;

    if (sites.length <= 1) {
        return (
            <div className="border-b px-4 py-2">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">Workshop</p>
                <p className="truncate text-xs font-semibold text-slate-700">{name}</p>
            </div>
        );
    }

    return (
        <div className="border-b px-2 py-2">
            <Menu>
                <MenuTrigger className="flex w-full items-center gap-2 px-2 py-1 text-left hover:bg-slate-100 data-open:bg-slate-100">
                    <Building2 className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                        <span className="block text-[10px] uppercase tracking-wider text-slate-500">Workshop</span>
                        <span className="block truncate text-xs font-semibold text-slate-700">{name}</span>
                    </span>
                    <span className="sr-only">, switch workshop</span>
                    <ChevronsUpDown className="h-3 w-3 shrink-0 text-slate-500" aria-hidden="true" />
                </MenuTrigger>
                <MenuContent align="start" sideOffset={4} className={cn(menuContentClass, "w-[var(--anchor-width)]")}>
                    {sites.map((site) => (
                        <MenuItem
                            key={site.slug}
                            render={<Link href={`/${site.slug}/dashboard`} aria-current={site.slug === current ? "page" : undefined} />}
                            className={cn(menuItemClass, "text-xs", site.slug === current && "font-semibold")}
                        >
                            {site.slug === current ? <Check className="text-teal-700" aria-hidden="true" /> : <span className="w-4 shrink-0" aria-hidden="true" />}
                            <span className="truncate">{site.name}</span>
                        </MenuItem>
                    ))}
                    <MenuSeparator className="my-1 h-px bg-slate-200" />
                    <MenuItem render={<Link href="/register" />} className={cn(menuItemClass, "text-xs text-slate-700")}>
                        <Plus aria-hidden="true" />Add a workshop
                    </MenuItem>
                </MenuContent>
            </Menu>
        </div>
    );
}
