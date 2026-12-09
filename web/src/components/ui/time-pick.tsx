"use client";

import * as React from "react";
import { TimeInput } from "@ui-sdk/react/time-input";
import { DatePick } from "@/components/ui/date-pick";
import { cn } from "@/lib/utils";

type TimePickProps = {
    name?: string;
    /** "HH:mm", or "" for none. */
    value?: string | null;
    defaultValue?: string | null;
    onValueChange?: (time: string) => void;
    required?: boolean;
    disabled?: boolean;
    className?: string;
    "aria-label"?: string;
    "aria-labelledby"?: string;
    "aria-describedby"?: string;
};

const box =
    "flex h-9 min-w-0 items-center border border-[var(--motion-field-edge)] bg-white px-2 text-sm tabular-nums text-slate-900 transition-colors duration-150 focus-within:border-teal-700 data-invalid:border-red-700 data-disabled:cursor-not-allowed data-disabled:border-slate-200 data-disabled:bg-slate-50 data-disabled:text-slate-600 [&_[data-slot=time-input-segment]]:px-px [&_[data-slot=time-input-segment]]:outline-none [&_[data-slot=time-input-segment]:focus]:bg-teal-700 [&_[data-slot=time-input-segment]:focus]:text-white [&_[data-slot=time-input-segment][data-empty]:not(:focus)]:text-slate-500 [&_[data-type=literal]]:text-slate-500";

/** A time of day on the 24-hour clock, typed a part at a time. It submits "HH:mm" under `name`. */
export function TimePick({
    name, value, defaultValue, onValueChange, required, disabled, className,
    "aria-label": ariaLabel, "aria-labelledby": labelledBy, "aria-describedby": describedBy,
}: TimePickProps) {
    const controlled = value !== undefined;
    return (
        <TimeInput
            name={name}
            hourCycle={24}
            required={required}
            disabled={disabled}
            aria-label={ariaLabel}
            aria-labelledby={labelledBy}
            aria-describedby={describedBy}
            {...(controlled ? { value: value || null } : { defaultValue: defaultValue || null })}
            onValueChange={(next) => onValueChange?.(next ? next.slice(0, 5) : "")}
            className={cn(box, className)}
        />
    );
}

type DateTimePickProps = {
    name: string;
    /** "YYYY-MM-DDTHH:mm", as the native datetime-local input took it, or "" for none. */
    defaultValue?: string | null;
    required?: boolean;
    disabled?: boolean;
    /** The words both halves are named after: "Started" gives "Started, date" and "Started, time". */
    label: string;
    "aria-describedby"?: string;
    className?: string;
};

/**
 * A day and a time, as two fields side by side: the date typed day first or
 * picked from a calendar, the time on the 24-hour clock. It submits
 * "YYYY-MM-DDTHH:mm" under `name`, as the native input did.
 */
export function DateTimePick({ name, defaultValue, required, disabled, label, className, "aria-describedby": describedBy }: DateTimePickProps) {
    const [day, setDay] = React.useState(() => defaultValue?.slice(0, 10) ?? "");
    const [time, setTime] = React.useState(() => defaultValue?.slice(11, 16) ?? "");
    return (
        <div className={cn("flex min-w-0 gap-2", className)}>
            <DatePick value={day} onValueChange={setDay} required={required} disabled={disabled} aria-label={`${label}, date`} aria-describedby={describedBy} className="min-w-0 flex-1" inputClassName="h-8 text-sm" />
            <TimePick value={time} onValueChange={setTime} required={required} disabled={disabled} aria-label={`${label}, time`} aria-describedby={describedBy} className="h-8 w-[4.5rem] shrink-0" />
            <input type="hidden" name={name} value={day && time ? `${day}T${time}` : ""} />
        </div>
    );
}
