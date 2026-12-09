"use client";

import { Check, ChevronDown } from "lucide-react";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectGroupLabel,
    SelectItem,
    SelectItemIndicator,
    SelectTrigger,
    SelectValue,
} from "@ui-sdk/react/select";
import { fieldClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type ChoiceOption = { value: string; label: string; disabled?: boolean };
export type ChoiceGroup = { label: string; options: readonly ChoiceOption[] };

type ChoiceProps = {
    options: readonly ChoiceOption[];
    /** Headed groups after `options`, as an optgroup would show them. */
    groups?: readonly ChoiceGroup[];
    name?: string;
    /** The words for "none": offered as the first item, and submitted as "". */
    allowEmpty?: string;
    /** Shown while nothing is chosen, for a choice that has to be made. */
    placeholder?: string;
    value?: string | null;
    defaultValue?: string | null;
    onValueChange?: (value: string) => void;
    disabled?: boolean;
    required?: boolean;
    form?: string;
    /** On the trigger: width, height, and a touch size where the page needs one. */
    className?: string;
    id?: string;
    "aria-label"?: string;
    "aria-labelledby"?: string;
    "aria-describedby"?: string;
};

export const choiceTriggerClass =
    "flex h-8 items-center justify-between gap-2 px-2 text-left text-sm data-placeholder:text-slate-600 data-open:border-teal-700 data-disabled:cursor-not-allowed data-disabled:border-slate-200 data-disabled:bg-slate-50 data-disabled:text-slate-600";

/**
 * One of a list, on ui-sdk's Select, in the field look. It submits under
 * `name` like a native select, so the server actions read it unchanged, and an
 * agent finds it by its label and can set it.
 */
export function Choice({
    options, groups = [], name, allowEmpty, placeholder, value, defaultValue, onValueChange, disabled, required, form, className, id,
    "aria-label": ariaLabel, "aria-labelledby": labelledBy, "aria-describedby": describedBy,
}: ChoiceProps) {
    const everything = [...options, ...groups.flatMap((g) => g.options)];
    // A native select shows its first option when its value matches none; this keeps that, unless a placeholder is wanted.
    const known = (v: string | null | undefined): string | null => {
        if (allowEmpty !== undefined && !v) return "";
        if (v && everything.some((o) => o.value === v)) return v;
        if (placeholder !== undefined) return null;
        return everything[0]?.value ?? null;
    };
    const controlled = value !== undefined;
    return (
        <Select<string>
            name={name}
            form={form}
            disabled={disabled}
            required={required}
            placeholder={placeholder ?? allowEmpty}
            {...(controlled ? { value: known(value) } : { defaultValue: known(defaultValue) })}
            onValueChange={(next) => onValueChange?.(next ?? "")}
        >
            <SelectTrigger
                id={id}
                aria-label={ariaLabel}
                aria-labelledby={labelledBy}
                aria-describedby={describedBy}
                className={cn(fieldClass, choiceTriggerClass, className)}
            >
                <SelectValue className="min-w-0 flex-1 truncate" />
                <ChevronDown className="size-4 shrink-0 text-slate-600" aria-hidden />
            </SelectTrigger>
            <SelectContent
                sideOffset={2}
                className="z-30 m-0 max-h-[min(20rem,var(--available-height))] min-w-(--anchor-width) origin-(--transform-origin) overflow-y-auto overscroll-contain border border-slate-300 bg-white py-1 text-sm shadow-[0_4px_12px_rgb(15_23_42/0.08)] outline-none motion-safe:transition-[opacity,scale] motion-safe:duration-[120ms] motion-safe:ease-out data-starting-style:opacity-0 data-ending-style:opacity-0 motion-safe:data-starting-style:scale-[0.98]"
            >
                {allowEmpty !== undefined && <ChoiceItem value="" label={allowEmpty} />}
                {options.map((o) => <ChoiceItem key={o.value} value={o.value} label={o.label} disabled={o.disabled} />)}
                {groups.map((g) => (
                    <SelectGroup key={g.label}>
                        <SelectGroupLabel className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-slate-600">{g.label}</SelectGroupLabel>
                        {g.options.map((o) => <ChoiceItem key={o.value} value={o.value} label={o.label} disabled={o.disabled} />)}
                    </SelectGroup>
                ))}
            </SelectContent>
        </Select>
    );
}

function ChoiceItem({ value, label, disabled }: ChoiceOption) {
    return (
        <SelectItem
            value={value}
            label={label}
            disabled={disabled}
            className="flex cursor-default select-none items-center justify-between gap-3 px-2.5 py-1.5 text-slate-800 outline-none pointer-coarse:min-h-11 data-highlighted:bg-slate-100 data-highlighted:shadow-[inset_2px_0_0_var(--color-teal-700)] data-selected:font-medium data-selected:text-slate-900 data-disabled:cursor-not-allowed data-disabled:text-slate-500"
        >
            <span className="min-w-0 truncate">{label}</span>
            <SelectItemIndicator>
                <Check className="size-4 shrink-0 text-teal-700" aria-hidden />
            </SelectItemIndicator>
        </SelectItem>
    );
}
