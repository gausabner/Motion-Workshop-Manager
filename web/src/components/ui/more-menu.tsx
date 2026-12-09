"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@ui-sdk/react/menu";
import { ToolbarButton } from "@ui-sdk/react/toolbar";
import { cn } from "@/lib/utils";

export const menuContentClass =
    "m-0 min-w-48 origin-(--transform-origin) border border-slate-200 bg-white p-1 text-sm text-slate-900 shadow-[0_10px_15px_-3px_rgb(15_23_42/0.06),0_4px_6px_-4px_rgb(15_23_42/0.06)] outline-none motion-safe:transition-[opacity,scale] motion-safe:duration-[120ms] motion-safe:ease-out data-starting-style:opacity-0 data-ending-style:opacity-0 motion-safe:data-starting-style:scale-[0.97] motion-safe:data-ending-style:scale-[0.97]";

export const menuItemClass =
    "flex w-full cursor-default select-none items-center gap-2 px-2.5 py-1.5 text-left text-sm text-slate-800 outline-none pointer-coarse:min-h-11 data-highlighted:bg-slate-100 data-highlighted:shadow-[inset_2px_0_0_var(--color-teal-700)] data-disabled:cursor-not-allowed data-disabled:text-slate-500 data-destructive:text-red-700 [&_svg]:size-4 [&_svg]:shrink-0";

const triggerClass =
    "group inline-flex h-8 items-center gap-1 rounded-sm border border-[var(--motion-field-edge)] bg-white px-3 text-sm font-medium text-slate-800 transition-colors duration-150 hover:bg-slate-50 data-open:bg-slate-100 pointer-coarse:min-h-11";

/**
 * The overflow at the end of a toolbar, as SAP keeps a page's rarer actions,
 * on ui-sdk's Menu: arrow keys, typeahead, Escape and focus back to "More".
 * `about` names what the actions act on, for a screen reader and an agent.
 */
export function MoreMenu({
    label = "More",
    about,
    inToolbar = false,
    marker,
    children,
}: {
    label?: string;
    about?: string;
    inToolbar?: boolean;
    /** Set as `data-more-for` on the trigger, so a dialog opened from an item can send focus back to it. */
    marker?: string;
    children: React.ReactNode;
}) {
    const inner = (
        <>
            {label}
            <span className="sr-only"> actions{about ? ` for ${about}` : ""}</span>
            <ChevronDown className="h-4 w-4 transition-transform duration-150 group-data-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
        </>
    );
    return (
        <Menu>
            {inToolbar ? (
                <ToolbarButton data-more-for={marker} render={<MenuTrigger />} className={triggerClass}>{inner}</ToolbarButton>
            ) : (
                <MenuTrigger data-more-for={marker} className={triggerClass}>{inner}</MenuTrigger>
            )}
            <MenuContent align="end" sideOffset={4} className={menuContentClass}>
                {children}
            </MenuContent>
        </Menu>
    );
}

export function MoreMenuItem({ className, ...props }: React.ComponentProps<typeof MenuItem>) {
    return <MenuItem className={cn(menuItemClass, className)} {...props} />;
}

export function MoreMenuSeparator() {
    return <MenuSeparator className="my-1 h-px bg-slate-200" />;
}
