"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Loader2, Plus, Search, X } from "lucide-react";
import {
    Combobox,
    ComboboxClear,
    ComboboxContent,
    ComboboxCreate,
    ComboboxEmpty,
    ComboboxInput,
    ComboboxItem,
    ComboboxItemIndicator,
    ComboboxLabel,
    ComboboxList,
} from "@ui-sdk/react/combobox";
import { fieldClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { PickerHit } from "@/lib/search/types";

type Props<T extends PickerHit> = {
    label: string;
    /** Name of the hidden input carrying the chosen id, so the surrounding form still posts it. */
    name: string;
    value: T | null;
    onChange: (hit: T | null) => void;
    search: (query: string) => Promise<T[]>;
    placeholder?: string;
    disabled?: boolean;
    error?: string;
    /** When this changes the results are refetched — e.g. the chosen customer narrows the vehicles. */
    scopeKey?: string | null;
    /** Text for the create row, e.g. "New customer". Omit to hide inline create. */
    createLabel?: string;
    /** Inline create form. Call `done(hit)` to select what was created. */
    renderCreate?: (props: { query: string; done: (hit: T) => void; cancel: () => void }) => React.ReactNode;
    className?: string;
};

const hitId = (hit: PickerHit) => hit.id;
const hitLabel = (hit: PickerHit) => hit.label;
const sameHit = (a: PickerHit, b: PickerHit) => a.id === b.id;

/**
 * A searchable picker with inline create, on ui-sdk's Combobox. The server
 * filters, so the combobox keeps every result it is given; search is debounced
 * and latest-request-wins, so fast typing never shows a stale result.
 */
export function EntityPicker<T extends PickerHit>({
    label, name, value, onChange, search, placeholder, disabled, error, scopeKey, createLabel, renderCreate, className,
}: Props<T>) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [hits, setHits] = useState<T[]>([]);
    const [loading, setLoading] = useState(false);
    const [creating, setCreating] = useState<string | null>(null);
    const requestRef = useRef(0);
    // Kept in a ref so a parent re-render handing us a new function does not refetch.
    const searchRef = useRef(search);
    useEffect(() => {
        searchRef.current = search;
    });

    useEffect(() => {
        if (!open) return;
        const request = ++requestRef.current;
        const timer = setTimeout(async () => {
            setLoading(true);
            try {
                const result = await searchRef.current(query);
                if (request === requestRef.current) setHits(result);
            } finally {
                if (request === requestRef.current) setLoading(false);
            }
        }, query ? 200 : 0);
        return () => clearTimeout(timer);
    }, [query, open, scopeKey]);

    function choose(hit: T) {
        onChange(hit);
        setCreating(null);
    }

    const showCreate = !!createLabel && !!renderCreate;

    return (
        <div
            className={cn("relative space-y-1", className)}
            // Enter chooses inside the list; it must never submit the document form around us.
            onKeyDown={(e) => {
                if (e.key === "Enter" && (e.target as HTMLElement).dataset.slot === "combobox-input") e.preventDefault();
            }}
        >
            <Combobox<T>
                value={value}
                onValueChange={(next) => onChange((next as T | null) ?? null)}
                open={open}
                onOpenChange={(next) => setOpen(next)}
                onQueryChange={(next, details) => {
                    if (details.reason === "input-change") setQuery(next);
                }}
                itemToValue={hitId}
                itemToLabel={hitLabel}
                isItemEqualToValue={sameHit}
                filter={false}
                autoHighlight
                status={loading ? "loading" : "idle"}
                disabled={disabled}
            >
                <ComboboxLabel className="block text-xs text-slate-600">{label}</ComboboxLabel>
                <input type="hidden" name={name} value={value?.id ?? ""} />
                <div className="relative">
                    <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" aria-hidden />
                    <ComboboxInput
                        placeholder={placeholder}
                        aria-invalid={error ? true : undefined}
                        autoComplete="off"
                        onClick={(e) => {
                            if (open) return;
                            // Opened by pointer: list everything, and let typing replace the chosen name.
                            setQuery("");
                            setOpen(true);
                            e.currentTarget.select();
                        }}
                        className={cn(fieldClass, "h-8 pl-7 pr-8 text-sm")}
                    />
                    {loading ? (
                        <Loader2 className="absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 spin-late text-slate-500" aria-hidden />
                    ) : (
                        <ComboboxClear
                            aria-label={`Clear ${label.toLowerCase()}`}
                            className="hit-area absolute right-1 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center text-slate-600 hover:text-slate-900"
                        >
                            <X className="h-3.5 w-3.5" aria-hidden />
                        </ComboboxClear>
                    )}
                </div>
                {!open && value?.sublabel && <p className="truncate text-xs text-slate-600">{value.sublabel}</p>}
                {error && <p className="text-xs text-red-700">{error}</p>}

                <ComboboxContent
                    sideOffset={2}
                    className="z-30 m-0 max-h-[min(18rem,var(--available-height))] w-[var(--anchor-width)] overflow-auto border border-slate-300 bg-white py-1 text-sm shadow-[0_4px_12px_rgb(15_23_42/0.08)] transition-opacity duration-100 data-ending-style:opacity-0 data-starting-style:opacity-0"
                >
                    <ComboboxEmpty className="px-3 py-2 text-slate-600 empty:hidden">
                        {(state) => (state.empty && !loading ? (query ? <>No matches for “{query}”.</> : showCreate ? "No records yet. Type a name to add one." : "No records yet.") : null)}
                    </ComboboxEmpty>
                    <ComboboxList aria-label={label}>
                        {hits.map((hit) => (
                            <ComboboxItem
                                key={hit.id}
                                value={hit}
                                label={hit.label}
                                className="flex cursor-pointer items-center justify-between gap-3 px-3 py-1.5 data-highlighted:bg-slate-100 data-highlighted:shadow-[inset_2px_0_0_var(--color-teal-700)]"
                            >
                                <span className="min-w-0">
                                    <span className="block truncate font-medium text-slate-900">{hit.label}</span>
                                    {hit.sublabel && <span className="block truncate text-xs text-slate-600">{hit.sublabel}</span>}
                                </span>
                                <ComboboxItemIndicator>
                                    <Check className="h-4 w-4 shrink-0 text-teal-700" aria-hidden />
                                </ComboboxItemIndicator>
                            </ComboboxItem>
                        ))}
                        {showCreate && (
                            <ComboboxCreate
                                minLength={0}
                                onCreate={(text) => {
                                    setCreating(text.trim());
                                    setOpen(false);
                                }}
                                className="flex cursor-pointer items-center gap-2 border-t border-slate-200 px-3 py-1.5 text-teal-700 data-highlighted:bg-slate-100 data-highlighted:shadow-[inset_2px_0_0_var(--color-teal-700)]"
                            >
                                {(state) => (
                                    <>
                                        <Plus className="h-3.5 w-3.5" aria-hidden />
                                        {createLabel}
                                        {state.query.trim() ? ` “${state.query.trim()}”` : ""}
                                    </>
                                )}
                            </ComboboxCreate>
                        )}
                    </ComboboxList>
                </ComboboxContent>
            </Combobox>

            {creating !== null && renderCreate && (
                <div className="border border-slate-200 border-l-2 border-l-teal-700 bg-white p-3">
                    {renderCreate({ query: creating, done: choose, cancel: () => setCreating(null) })}
                </div>
            )}
        </div>
    );
}
