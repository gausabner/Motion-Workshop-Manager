"use client";

import * as React from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@ui-sdk/react/tooltip";

export const tipClass =
    "z-50 m-0 max-w-64 origin-(--transform-origin) bg-slate-900 px-2 py-1 text-xs font-medium leading-snug text-white shadow-[0_4px_12px_rgb(15_23_42/0.15)] motion-safe:transition-[opacity,scale] motion-safe:duration-[120ms] motion-safe:ease-out data-starting-style:opacity-0 data-ending-style:opacity-0 motion-safe:data-starting-style:scale-95 data-instant:transition-none";

/**
 * The words for a control that shows only an icon, on hover and on keyboard
 * focus. It names the control when the control has no name of its own, and
 * describes it otherwise. Never the only place something important is said:
 * a touch screen has no hover.
 */
export function Tip({ text, children, side = "top" }: { text: string; children: React.ReactElement; side?: "top" | "bottom" | "left" | "right" }) {
    return (
        <Tooltip>
            <TooltipTrigger render={children} />
            <TooltipContent side={side} sideOffset={6} className={tipClass}>
                {text}
            </TooltipContent>
        </Tooltip>
    );
}
