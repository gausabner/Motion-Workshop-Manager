"use client";

import { useActionState, useRef, useState } from "react";
import { Check } from "lucide-react";
import type { AdminActionState } from "@/app/admin/actions";
import { useConfirm } from "@/components/ui/confirm";

/**
 * A button that asks once before it acts.
 *
 * Every move on this screen changes whether a business can use the product it
 * pays for, so none of them happen on a single click. The question is the
 * app's own confirm dialog, naming what is about to happen and to whom, with
 * the confirming button worded as the act itself.
 */
export function ConfirmAction({
    action,
    tenantId,
    label,
    question,
    confirmLabel,
    tone = "neutral",
    fields,
    about,
}: {
    action: (prev: AdminActionState, formData: FormData) => Promise<AdminActionState>;
    tenantId: string;
    label: string;
    question: string;
    confirmLabel: string;
    tone?: "primary" | "neutral" | "danger";
    /** Extra hidden values the action checks against — the date the screen showed, so a stale click is refused. */
    fields?: Record<string, string>;
    /**
     * What this row's button acts on, for a screen reader only: the list repeats
     * "Payment received" and "Suspend" on every workshop, which said nothing alone.
     */
    about?: string;
}) {
    const which = about ? <span className="sr-only"> {about}</span> : null;
    const [state, formAction, pending] = useActionState(action, { ok: false, message: "" });
    const ask = useConfirm();
    const form = useRef<HTMLFormElement>(null);

    // Once the action has worked, the button is replaced by what happened, and
    // stays replaced until the page is loaded again. A row that does not move
    // (a paid-up workshop stays under Active) otherwise looks exactly as it did
    // before the click; that is how three months were once recorded for one
    // workshop in under a minute. Done while rendering, React's way of
    // adjusting state to a new result without a flash of the old one.
    const [answered, setAnswered] = useState(state);
    const [done, setDone] = useState<string | null>(null);
    if (state !== answered) {
        setAnswered(state);
        if (state.ok) setDone(state.message || "Done.");
    }

    const trigger = {
        primary: "border-teal-700 bg-teal-700 text-white hover:bg-teal-800",
        neutral: "border-slate-300 bg-white text-slate-900 hover:border-slate-400",
        danger: "border-slate-300 bg-white text-red-700 hover:border-red-300",
    }[tone];

    const failure = state.message && !state.ok ? state.message : null;

    if (done) {
        return (
            <p role="status" className="flex max-w-xs items-start justify-end gap-1.5 text-right text-[13px] font-medium leading-snug text-teal-800">
                <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>{done}</span>
            </p>
        );
    }

    async function confirm() {
        const yes = await ask({ title: question, confirm: confirmLabel, agent: question, ...(tone === "danger" ? { tone: "danger" as const } : {}) });
        if (yes) form.current?.requestSubmit();
    }

    return (
        <form ref={form} action={formAction} className="flex flex-col items-end gap-1">
            <input type="hidden" name="tenantId" value={tenantId} />
            {fields && Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
            <button
                type="button"
                onClick={confirm}
                disabled={pending}
                className={`inline-flex min-h-9 items-center rounded-md border px-3 text-[13px] font-medium disabled:opacity-70 ${trigger}`}
            >
                {pending ? "Working…" : label}
                {which}
            </button>
            {failure && <p role="alert" className="max-w-xs text-right text-[12px] text-red-600">{failure}</p>}
        </form>
    );
}
