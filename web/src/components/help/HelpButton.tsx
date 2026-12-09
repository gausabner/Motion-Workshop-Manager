"use client";

import dynamic from "next/dynamic";
import { useCallback, useRef, useState } from "react";
import { HelpCircle } from "lucide-react";
import { Tip } from "@/components/ui/tip";

/**
 * The trigger, and only the trigger.
 *
 * The panel is imported dynamically because it pulls in the whole library —
 * seventeen articles of prose, the renderer and the search index. Bundling
 * that into every signed-in page would make a workshop wait for help it has
 * not asked for on the one screen where speed matters most, the counter.
 *
 * Nothing is fetched until somebody presses the button, and on an installed
 * site that first press pulls a chunk already sitting on their own server.
 */
const HelpDrawer = dynamic(() => import("@/components/help/HelpDrawer").then((m) => m.HelpDrawer));

/** `className` dresses the trigger for a darker header, such as the floor app's. */
export function HelpButton({ className }: { className?: string } = {}) {
    // `mounted` stays true once opened, so closing and reopening does not
    // re-request the chunk.
    const [mounted, setMounted] = useState(false);
    const [open, setOpen] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);

    // Focus goes back to the button here: it is not the drawer's own trigger,
    // and Safari does not focus a button when it is clicked.
    const close = useCallback(() => {
        setOpen(false);
        trigger.current?.focus();
    }, []);

    return (
        <>
            <Tip text="Help for this screen" side="bottom">
                <button
                    ref={trigger}
                    type="button"
                    onClick={() => { setMounted(true); setOpen(true); }}
                    aria-label="Help for this screen"
                    className={className ?? "relative hit-area flex h-8 w-8 items-center justify-center rounded-sm text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"}
                >
                    <HelpCircle aria-hidden strokeWidth={1.75} className="h-[18px] w-[18px]" />
                </button>
            </Tip>
            {mounted && <HelpDrawer open={open} onClose={close} />}
        </>
    );
}
