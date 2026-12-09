"use client";

import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from "@ui-sdk/react/segmented-control";
import { cn } from "@/lib/utils";

type Option<T extends string> = { value: T; label: React.ReactNode };

/**
 * One of a few choices, all in sight, on ui-sdk's Segmented Control: a radio
 * group, so the choice is announced and arrow keys move it. The checked item
 * reads by its fill, not by a tint, and the fill slides to a new choice
 * (`.segmented` in globals.css).
 */
export function Segmented<T extends string>({
    label, value, onValueChange, options, name, disabled, className, itemClassName,
}: {
    /** Names the group for a screen reader and an agent: "How to split". */
    label: string;
    value: T;
    onValueChange: (value: T) => void;
    options: readonly Option<T>[];
    name?: string;
    disabled?: boolean;
    className?: string;
    itemClassName?: string;
}) {
    return (
        <SegmentedControl
            aria-label={label}
            value={value}
            onValueChange={(next) => next && onValueChange(next as T)}
            name={name}
            disabled={disabled}
            className={cn("segmented relative isolate inline-flex border border-[var(--motion-field-edge)] bg-white text-sm", className)}
        >
            <SegmentedControlIndicator />
            {options.map((o) => (
                <SegmentedControlItem
                    key={o.value}
                    value={o.value}
                    className={cn(
                        "flex-1 whitespace-nowrap border-r border-[var(--motion-field-edge)] px-3 py-1.5 font-medium text-slate-700 transition-colors duration-150 last:border-r-0 data-unchecked:hover:bg-slate-50 pointer-coarse:min-h-11 data-checked:text-white data-disabled:cursor-not-allowed data-disabled:text-slate-500",
                        itemClassName,
                    )}
                >
                    {o.label}
                </SegmentedControlItem>
            ))}
        </SegmentedControl>
    );
}
