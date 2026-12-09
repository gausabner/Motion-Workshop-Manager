"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Autocomplete, AutocompleteContent, AutocompleteEmpty, AutocompleteInput, AutocompleteItem, AutocompleteList } from "@ui-sdk/react/autocomplete";
import { search } from "@/lib/help";

/**
 * Search, over content that already shipped with the page.
 *
 * No index to host and nothing to call, which is the point: the one moment
 * somebody needs help most is the moment the network is least likely to be
 * there. On a council install there is no internet at all.
 *
 * Results appear under the field as you type and are driven with the
 * keyboard, on ui-sdk's Autocomplete: the first answer is highlighted, so
 * Enter opens it without reaching for the mouse.
 */
export function HelpSearch({ autoFocus = false }: { autoFocus?: boolean }) {
    const [q, setQ] = useState("");
    const router = useRouter();
    const hits = useMemo(() => search(q), [q]);
    const ready = q.trim().length >= 2;

    const go = (text: string) => {
        const hit = hits.find((h) => h.topic.question === text) ?? hits[0];
        if (!hit) return;
        setQ("");
        router.push(`/help/${hit.topic.slug}`);
    };

    return (
        <Autocomplete
            value={q}
            onValueChange={(next) => setQ(next)}
            filter={false}
            autoHighlight
            submitOnSelect
            onSubmit={(text, details) => {
                details.event?.preventDefault();
                go(text);
            }}
            announcement={(change) => (change.type === "results" && ready ? (change.count ? `${change.count} ${change.count === 1 ? "answer" : "answers"}` : "No answers") : null)}
        >
            <div className="flex items-center gap-2 border border-[var(--motion-field-edge)] bg-white px-3 focus-within:border-teal-700">
                <Search aria-hidden strokeWidth={1.75} className="h-4 w-4 shrink-0 text-slate-500" />
                <AutocompleteInput
                    autoFocus={autoFocus}
                    aria-label="Search help"
                    placeholder="Ask it the way you would say it"
                    // 16px on the input itself: anything smaller and iOS Safari
                    // zooms the page the moment it is tapped.
                    className="h-10 w-full bg-transparent text-[16px] text-slate-900 outline-none placeholder:text-slate-500 sm:text-[14px]"
                />
            </div>
            {ready && (
                <AutocompleteContent
                    sideOffset={4}
                    className="m-0 w-[var(--anchor-width)] border border-slate-200 bg-white shadow-[0_10px_15px_-3px_rgb(15_23_42/0.06)] motion-safe:transition-opacity motion-safe:duration-100 data-starting-style:opacity-0 data-ending-style:opacity-0"
                >
                    <AutocompleteEmpty className="px-3 py-3 text-[13px] text-slate-600 empty:hidden">
                        {(state) => (state.empty ? <>Nothing matches that yet. Try the words you would use out loud — &ldquo;deposit&rdquo;, &ldquo;void&rdquo;, &ldquo;who owes&rdquo;.</> : null)}
                    </AutocompleteEmpty>
                    <AutocompleteList aria-label="Help results" className="max-h-[min(24rem,var(--available-height))] divide-y divide-slate-100 overflow-auto">
                        {hits.map((hit) => (
                            <AutocompleteItem
                                key={hit.topic.slug}
                                value={hit.topic.question}
                                className="block cursor-pointer px-3 py-2.5 data-highlighted:bg-slate-100 data-highlighted:shadow-[inset_2px_0_0_var(--color-teal-700)]"
                            >
                                <span className="block text-[13px] font-medium text-slate-900">{hit.topic.question}</span>
                                <span className="mt-0.5 block text-xs leading-snug text-slate-600">{hit.topic.answer}</span>
                            </AutocompleteItem>
                        ))}
                    </AutocompleteList>
                    {hits.length > 0 && (
                        <p className="flex items-center justify-between gap-3 border-t border-slate-100 px-3 py-1.5 text-xs text-slate-600">
                            <span>{hits.length} {hits.length === 1 ? "answer" : "answers"}</span>
                            {/* Words rather than arrow glyphs: this is read by a
                                service advisor, not by somebody who already knows
                                what a caret means. */}
                            <span className="hidden sm:inline">Arrow keys to move, Enter to open</span>
                        </p>
                    )}
                </AutocompleteContent>
            )}
        </Autocomplete>
    );
}
