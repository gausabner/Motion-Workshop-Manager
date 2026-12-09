"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from "@ui-sdk/react/drawer";
import { ExternalLink, X } from "lucide-react";
import { topicsForPath, type Topic } from "@/lib/help";
import { Article } from "@/components/help/Article";
import { HelpSearch } from "@/components/help/HelpSearch";

/**
 * Help over the work, already on the right page.
 *
 * This is the whole reason the library exists in this shape. Somebody stuck on
 * the stocktake screen does not want a table of contents; they want the page
 * about counting, and they want it without losing the count they are halfway
 * through. So the drawer opens over the screen with that screen's topic
 * already selected, and closing it returns them to exactly what they were
 * doing.
 *
 * It is a panel rather than a route for the same reason: navigating away from
 * a half-filled job card to read about job cards is how a person loses twenty
 * minutes of work.
 */
export function HelpDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
    const pathname = usePathname();
    const matches = topicsForPath(pathname);
    // The chosen topic remembers which screen it was chosen on. Deriving it
    // during render rather than clearing it from an effect means the panel is
    // never briefly showing help for a page the reader has already left.
    const [chosen, setChosen] = useState<{ path: string; topic: Topic } | null>(null);

    const topic = (chosen?.path === pathname ? chosen.topic : null) ?? matches[0] ?? null;
    const others = matches.filter((m) => m.slug !== topic?.slug);

    return (
        <Drawer open={open} onOpenChange={(next) => { if (!next) onClose(); }} side="right">
            {/* The work stays visible behind it: this is a panel beside the
                task, not a place you have gone to instead. */}
            <DrawerBackdrop className="fixed inset-0 bg-slate-900/20 transition-opacity duration-150 data-starting-style:opacity-0 data-ending-style:opacity-0" />
            {/* Focus lands on the panel, not the search field: on a phone a
                focused field raises the keyboard over the answer. */}
            <DrawerContent
                initialFocus="content"
                className="flex h-dvh w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl shadow-slate-900/10 outline-none"
            >
                <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
                    <DrawerTitle className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">Help</DrawerTitle>
                    <DrawerClose aria-label="Close help" className="relative hit-area -mr-1 flex h-8 w-8 items-center justify-center text-slate-600 hover:text-slate-900">
                        <X aria-hidden strokeWidth={1.75} className="h-4 w-4" />
                    </DrawerClose>
                </div>

                <div className="border-b border-slate-200 px-4 py-3">
                    <HelpSearch />
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
                    {topic ? (
                        <>
                            <Article topic={topic} compact />
                            <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-200 pt-4">
                                <Link
                                    href={`/help/${topic.slug}`}
                                    target="_blank"
                                    className="inline-flex items-center gap-1.5 text-[12px] text-teal-700 underline-offset-4 hover:underline"
                                >
                                    Open in the manual
                                    <ExternalLink aria-hidden strokeWidth={1.75} className="h-3 w-3" />
                                </Link>
                                {others.length > 0 && (
                                    <span className="text-[12px] text-slate-500">
                                        Also on this screen:{" "}
                                        {others.map((o, i) => (
                                            <span key={o.slug}>
                                                {i > 0 && ", "}
                                                <button type="button" onClick={() => setChosen({ path: pathname, topic: o })} className="text-slate-700 underline underline-offset-4 hover:text-slate-900">
                                                    {o.title}
                                                </button>
                                            </span>
                                        ))}
                                    </span>
                                )}
                            </div>
                        </>
                    ) : (
                        <div className="text-[13px] leading-[1.65] text-slate-600">
                            <p>There is no help page for this screen yet.</p>
                            <p className="mt-3">
                                Search above, or{" "}
                                <Link href="/help" target="_blank" className="text-teal-700 underline underline-offset-4">
                                    open the manual
                                </Link>
                                .
                            </p>
                        </div>
                    )}
                </div>
            </DrawerContent>
        </Drawer>
    );
}
