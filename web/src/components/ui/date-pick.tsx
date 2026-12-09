"use client";

import * as React from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import {
    CalendarDay,
    CalendarGrid,
    CalendarHeading,
    CalendarNext,
    CalendarPrevious,
    CalendarWeekday,
    CalendarWeekdays,
    CalendarWeeks,
    DatePicker,
    DatePickerContent,
    DatePickerInput,
    DatePickerTrigger,
} from "@ui-sdk/react/date-picker";
import { fieldClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type DatePickProps = {
    name?: string;
    /** An ISO date, or "" for none. */
    value?: string | null;
    defaultValue?: string | null;
    onValueChange?: (iso: string) => void;
    min?: string;
    max?: string;
    required?: boolean;
    disabled?: boolean;
    form?: string;
    id?: string;
    /** On the wrapper: width and layout. */
    className?: string;
    /** On the text box: height and text size. */
    inputClassName?: string;
    "aria-label"?: string;
    "aria-labelledby"?: string;
    "aria-describedby"?: string;
};

// Day first, the way Namibia writes a date, whatever language the browser is in.
const LOCALE = "en-GB";

const nav = "grid size-8 place-items-center text-slate-700 hover:bg-slate-100 hover:text-slate-900 data-disabled:pointer-events-none data-disabled:text-slate-300";

/**
 * A date, typed day first or picked from a calendar. It submits an ISO date
 * under `name`, as the native date input did, so the server reads it
 * unchanged.
 */
export function DatePick({
    name, value, defaultValue, onValueChange, min, max, required, disabled, form, id, className, inputClassName,
    "aria-label": ariaLabel, "aria-labelledby": labelledBy, "aria-describedby": describedBy,
}: DatePickProps) {
    const controlled = value !== undefined;
    const wrapper = React.useRef<HTMLDivElement>(null);
    return (
        <DatePicker
            locale={LOCALE}
            name={name}
            min={min || undefined}
            max={max || undefined}
            required={required}
            disabled={disabled}
            form={form}
            {...(controlled ? { value: value || null } : { defaultValue: defaultValue || null })}
            onValueChange={(next, details) => {
                onValueChange?.(typeof next === "string" ? next : "");
                // A day picked from the calendar types nothing; tell the form, as the native date input did, so unsaved-change tracking sees it.
                if (details.reason !== "reset") queueMicrotask(() => wrapper.current?.dispatchEvent(new Event("input", { bubbles: true })));
            }}
        >
            <div ref={wrapper} className={cn("relative flex min-w-0", className)}>
                <DatePickerInput
                    id={id}
                    aria-label={ariaLabel}
                    aria-labelledby={labelledBy}
                    aria-describedby={describedBy}
                    placeholder="dd/mm/yyyy"
                    autoComplete="off"
                    className={cn(fieldClass, "h-9 pl-2 pr-9 tabular-nums data-invalid:border-red-700", inputClassName)}
                />
                <DatePickerTrigger
                    aria-label="Choose from a calendar"
                    className="absolute inset-y-0 right-0 grid w-9 place-items-center text-slate-600 outline-none hover:text-slate-900 focus-visible:text-teal-700 focus-visible:shadow-[inset_0_0_0_2px_var(--color-teal-700)] data-disabled:pointer-events-none data-disabled:text-slate-400"
                >
                    <CalendarDays className="size-4" aria-hidden />
                </DatePickerTrigger>
            </div>
            <DatePickerContent
                sideOffset={2}
                className="z-40 m-0 w-72 origin-(--transform-origin) border border-slate-300 bg-white p-2 text-sm text-slate-900 shadow-[0_10px_15px_-3px_rgb(15_23_42/0.08),0_4px_6px_-4px_rgb(15_23_42/0.06)] outline-none motion-safe:transition-[opacity,scale] motion-safe:duration-[120ms] motion-safe:ease-out data-starting-style:opacity-0 data-ending-style:opacity-0 motion-safe:data-starting-style:scale-[0.98]"
            >
                <div className="mb-1 flex items-center justify-between gap-2">
                    <CalendarPrevious aria-label="Previous month" className={nav}>
                        <ChevronLeft className="size-4" aria-hidden />
                    </CalendarPrevious>
                    <CalendarHeading className="text-sm font-semibold text-slate-900" />
                    <CalendarNext aria-label="Next month" className={nav}>
                        <ChevronRight className="size-4" aria-hidden />
                    </CalendarNext>
                </div>
                <CalendarGrid className="w-full border-collapse">
                    <CalendarWeekdays>
                        {(index) => <CalendarWeekday index={index} className="pb-1 text-center text-[10px] font-semibold uppercase tracking-wider text-slate-600" />}
                    </CalendarWeekdays>
                    <CalendarWeeks>
                        {(cell) => (
                            // CalendarDay is the table cell: a display on it breaks the table, so the look goes on the span inside.
                            <CalendarDay value={cell.date} className="group p-0 text-center outline-none data-disabled:pointer-events-none">
                                {(state) => (
                                    <span className="mx-auto grid size-9 place-items-center text-sm tabular-nums text-slate-800 group-hover:bg-slate-100 group-focus-visible:shadow-[inset_0_0_0_2px_var(--color-teal-700)] group-data-[outside]:text-slate-500 group-data-[today]:font-semibold group-data-[today]:underline group-data-[today]:underline-offset-4 group-data-[selected]:bg-teal-700 group-data-[selected]:text-white group-data-[selected]:group-hover:bg-teal-800 group-data-[disabled]:text-slate-300 group-data-[disabled]:line-through">
                                        {state.label}
                                    </span>
                                )}
                            </CalendarDay>
                        )}
                    </CalendarWeeks>
                </CalendarGrid>
            </DatePickerContent>
        </DatePicker>
    );
}
