"use client";

import { useEffect, useId, useRef } from "react";
import { Check } from "lucide-react";
import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { Field as Base, FieldDescription, FieldError, FieldLabel } from "@ui-sdk/react/field";
import { Choice } from "@/components/ui/choice";
import { NumberInput, NumberInputControl, NumberInputGroup } from "@ui-sdk/react/number-input";
import { Input, fieldClass } from "@/components/ui/input";
import { DatePick } from "@/components/ui/date-pick";
import { DateTimePick, TimePick } from "@/components/ui/time-pick";
import { cn } from "@/lib/utils";

type Errors = Record<string, string[] | undefined> | undefined;

/**
 * When the server refuses a form, the first field it named takes focus, so a
 * keyboard or screen-reader user lands on the problem instead of hunting for
 * it. Each field checks whether it holds the form's first refusal.
 */
function useFocusWhenRefused(root: React.RefObject<HTMLDivElement | null>, err: string | undefined) {
    useEffect(() => {
        if (!err) return;
        const here = root.current;
        const first = (here?.closest("form") ?? document).querySelector<HTMLElement>('[aria-invalid="true"]');
        if (first && here?.contains(first)) first.focus();
    }, [root, err]);
}

/**
 * A labelled control with its hint and the server's error. The child must be
 * a ui-sdk control (`Input`, `Textarea`, `Choice`, `FieldControl`) so the
 * label, hint and error attach to it.
 */
export function Field({ label, name, errors, hint, className, children }: { label: string; name: string; errors?: Errors; hint?: string; className?: string; children: React.ReactNode }) {
    const err = errors?.[name]?.[0];
    const root = useRef<HTMLDivElement>(null);
    useFocusWhenRefused(root, err);
    return (
        <Base ref={root} invalid={err ? true : undefined} className={cn("space-y-1", className)}>
            <FieldLabel className="block text-xs text-slate-600">{label}</FieldLabel>
            {children}
            {hint && <FieldDescription className="text-xs leading-snug text-slate-600">{hint}</FieldDescription>}
            {err && <FieldError match className="text-xs text-red-700">{err}</FieldError>}
        </Base>
    );
}

type TextFieldProps = { label: string; name: string; errors?: Errors; defaultValue?: string | number | null; type?: string; className?: string; hint?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "defaultValue" | "name" | "type" | "className">;

export function TextField({ label, name, errors, defaultValue, type = "text", className, hint, ...rest }: TextFieldProps) {
    // A field the caller drives with `value` must not also carry a defaultValue:
    // React takes both as a contradiction and stops managing the input.
    const controlled = "value" in rest;
    if (type === "number" && !controlled && !rest.onChange) {
        const { min, max, step, disabled, required, placeholder } = rest;
        return (
            <NumberField
                label={label} name={name} errors={errors} className={className} hint={hint}
                defaultValue={defaultValue === null || defaultValue === undefined || defaultValue === "" ? null : Number(defaultValue)}
                min={numberOrUndefined(min)} max={numberOrUndefined(max)} step={numberOrUndefined(step)}
                disabled={disabled} required={required} placeholder={placeholder}
            />
        );
    }
    if (type === "date" && !controlled && !rest.onChange) {
        const { min, max, disabled, required } = rest;
        return (
            // Keyed on the stored date: a date the server fills in on save (a due date from the terms) shows, as it did in the native input.
            <DateField
                key={String(defaultValue ?? "")}
                label={label} name={name} errors={errors} className={className} hint={hint}
                defaultValue={defaultValue === null || defaultValue === undefined ? "" : String(defaultValue)}
                min={min === undefined ? undefined : String(min)} max={max === undefined ? undefined : String(max)}
                disabled={disabled} required={required}
            />
        );
    }
    if ((type === "datetime-local" || type === "time") && !controlled && !rest.onChange) {
        const Picker = type === "time" ? TimeField : DateTimeField;
        return (
            <Picker
                key={String(defaultValue ?? "")}
                label={label} name={name} errors={errors} className={className} hint={hint}
                defaultValue={defaultValue === null || defaultValue === undefined ? "" : String(defaultValue)}
                disabled={rest.disabled} required={rest.required}
            />
        );
    }
    return (
        <Field label={label} name={name} errors={errors} className={className} hint={hint}>
            <Input
                id={name} name={name} type={type} className="h-8 px-2 text-sm"
                {...(controlled ? {} : { defaultValue: String(defaultValue ?? "") })}
                {...(rest as Omit<React.ComponentProps<typeof Input>, "defaultValue">)}
            />
        </Field>
    );
}

const numberOrUndefined = (v: string | number | undefined) => (v === undefined || v === "" ? undefined : Number(v));
const decimalsOf = (step: number | undefined) => (step && !Number.isInteger(step) ? (String(step).split(".")[1]?.length ?? 0) : 0);

type NumberFieldProps = {
    label: string; name: string; errors?: Errors; className?: string; hint?: string;
    min?: number; max?: number; step?: number; disabled?: boolean; required?: boolean; placeholder?: string;
    /** Money: always two decimals, so 650 reads 650.00. */
    money?: boolean;
} & ({ defaultValue?: number | null; value?: never; onValueChange?: (value: number | null) => void } | { value: number | null; onValueChange: (value: number | null) => void; defaultValue?: never });

/**
 * A number, on ui-sdk's Number Input: typed as text, so the wheel never moves
 * it by accident and "e" is not a number; it submits the plain number under
 * `name`, as the server actions read it, and an agent can set it.
 */
export function NumberField({ label, name, errors, className, hint, min, max, step, disabled, required, placeholder, money, value, defaultValue, onValueChange }: NumberFieldProps) {
    const decimals = money ? 2 : decimalsOf(step);
    return (
        <Field label={label} name={name} errors={errors} className={className} hint={hint}>
            <NumberInput
                name={name}
                min={min}
                max={max}
                step={step ?? (money ? 0.01 : 1)}
                disabled={disabled}
                required={required}
                locale="en"
                format={{ useGrouping: Boolean(money), minimumFractionDigits: money ? 2 : 0, maximumFractionDigits: decimals }}
                {...(value !== undefined ? { value } : { defaultValue: defaultValue ?? null })}
                onValueChange={onValueChange ? (next) => onValueChange(next) : undefined}
            >
                <NumberInputGroup>
                    <NumberInputControl placeholder={placeholder} className={cn(fieldClass, "h-8 px-2 text-sm tabular-nums")} />
                </NumberInputGroup>
            </NumberInput>
        </Field>
    );
}

type DateFieldProps = {
    label: string; name: string; errors?: Errors; className?: string; hint?: string;
    min?: string; max?: string; disabled?: boolean; required?: boolean;
} & ({ defaultValue?: string | null; value?: never; onValueChange?: (iso: string) => void } | { value: string; onValueChange: (iso: string) => void; defaultValue?: never });

/** A date inside the field: typed day first or picked from a calendar, submitted as ISO under `name`. */
export function DateField({ label, name, errors, className, hint, min, max, disabled, required, value, defaultValue, onValueChange }: DateFieldProps) {
    return (
        <Field label={label} name={name} errors={errors} className={className} hint={hint}>
            <DatePick
                name={name}
                min={min}
                max={max}
                disabled={disabled}
                required={required}
                inputClassName="h-8 text-sm"
                {...(value !== undefined ? { value } : { defaultValue })}
                onValueChange={onValueChange}
            />
        </Field>
    );
}

type PlainFieldProps = { label: string; name: string; errors?: Errors; className?: string; hint?: string; defaultValue?: string | null; disabled?: boolean; required?: boolean };

/** A time of day on the 24-hour clock, inside the field. */
export function TimeField({ label, name, errors, className, hint, defaultValue, disabled, required }: PlainFieldProps) {
    return (
        <Field label={label} name={name} errors={errors} className={className} hint={hint}>
            <TimePick name={name} defaultValue={defaultValue} disabled={disabled} required={required} className="h-8" />
        </Field>
    );
}

/**
 * A day and a time. Two controls cannot share one label, so the words head a
 * group and each half is named after them ("Started, date", "Started, time").
 */
export function DateTimeField({ label, name, errors, className, hint, defaultValue, disabled, required }: PlainFieldProps) {
    const err = errors?.[name]?.[0];
    const id = useId();
    const root = useRef<HTMLDivElement>(null);
    useFocusWhenRefused(root, err);
    const described = [hint ? `${id}-hint` : null, err ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
    return (
        <div ref={root} role="group" aria-labelledby={`${id}-label`} className={cn("space-y-1", className)}>
            <span id={`${id}-label`} className="block text-xs text-slate-600">{label}</span>
            <DateTimePick name={name} label={label} defaultValue={defaultValue} disabled={disabled} required={required} aria-describedby={described} />
            {hint && <p id={`${id}-hint`} className="text-xs leading-snug text-slate-600">{hint}</p>}
            {err && <p id={`${id}-error`} className="text-xs text-red-700">{err}</p>}
        </div>
    );
}

type SelectFieldProps = {
    label: string; name: string; errors?: Errors; options: { value: string; label: string }[]; allowEmpty?: string; className?: string; disabled?: boolean; hint?: string;
} & ({ defaultValue?: string | null; value?: never; onChange?: never } | { value: string; onChange: (value: string) => void; defaultValue?: never });

/** One of a list, inside the field: its label, hint and error attach to the trigger. */
export function SelectField({ label, name, errors, defaultValue, options, allowEmpty, className, disabled, value, onChange, hint }: SelectFieldProps) {
    return (
        <Field label={label} name={name} errors={errors} className={className} hint={hint}>
            <Choice
                name={name}
                options={options}
                allowEmpty={allowEmpty}
                disabled={disabled}
                {...(value !== undefined ? { value, onValueChange: onChange } : { defaultValue })}
            />
        </Field>
    );
}

export function CheckField({ label, name, defaultChecked, hint, onCheckedChange }: { label: string; name: string; defaultChecked?: boolean; hint?: string; onCheckedChange?: (checked: boolean) => void }) {
    return (
        <Base className="flex items-start gap-2 text-sm text-slate-700">
            <Checkbox
                name={name}
                defaultChecked={defaultChecked}
                onCheckedChange={onCheckedChange ? (checked) => onCheckedChange(checked === true) : undefined}
                className="relative hit-area mt-0.5 grid size-4 shrink-0 place-items-center border border-[var(--motion-field-edge)] bg-white text-white transition-colors duration-150 data-checked:border-teal-700 data-checked:bg-teal-700"
            >
                <CheckboxIndicator>
                    <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                </CheckboxIndicator>
            </Checkbox>
            <span>
                <FieldLabel className="cursor-pointer">{label}</FieldLabel>
                {hint && <FieldDescription className="block text-xs leading-snug text-slate-600">{hint}</FieldDescription>}
            </span>
        </Base>
    );
}

/**
 * A titled group of fields. A group named by its heading, so a screen reader
 * entering "Address 1" hears "Street address" first; the two addresses on a
 * customer use the same field names and only the group tells them apart.
 */
export function Section({ title, children, className, level = 2 }: { title: string; children: React.ReactNode; className?: string; level?: 2 | 3 }) {
    const Heading = level === 2 ? "h2" : "h3";
    const id = useId();
    return (
        <section role="group" aria-labelledby={id} className={cn("border border-slate-200 rounded-sm bg-white", className)}>
            <Heading id={id} className="px-4 py-2 border-b bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{title}</Heading>
            <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-3">{children}</div>
        </section>
    );
}
