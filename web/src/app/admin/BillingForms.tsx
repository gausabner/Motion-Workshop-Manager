"use client";

import { useActionState, useState } from "react";
import { Field as UiField, FieldLabel } from "@ui-sdk/react/field";
import type { AdminActionState } from "@/app/admin/actions";
import { Choice } from "@/components/ui/choice";
import { DatePick } from "@/components/ui/date-pick";

/**
 * The two billing forms on /admin, each folded behind a button until needed.
 *
 * Folded because they are rare — setting up billing happens once per workshop
 * that predates plans, and correcting a date should be rarer still — and a row
 * of open date pickers on every workshop would make the common action, a
 * payment received, harder to find.
 */

type Action = (prev: AdminActionState, formData: FormData) => Promise<AdminActionState>;

const input =
    "h-9 rounded-md border border-slate-300 bg-white px-2.5 text-[13px] text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20";
const label = "flex flex-col gap-1 text-[12px] font-medium text-slate-600";
const choice = "h-9 text-[13px] md:text-[13px]";

/** Closes the form when the action succeeds — the row redrawing with the new date is the confirmation. */
function useClosesOnSuccess(state: AdminActionState, setOpen: (v: boolean) => void) {
    const [seen, setSeen] = useState(state);
    if (state !== seen) {
        setSeen(state);
        if (state.ok) setOpen(false);
    }
}

/** `about` names, for a screen reader only, what the button acts on: rows repeat the same label. */
const Which = ({ about }: { about?: string }) => (about ? <span className="sr-only"> {about}</span> : null);

function Folded({ open, label: buttonLabel, onOpen, about }: { open: boolean; label: string; onOpen: () => void; about?: string }) {
    if (open) return null;
    return (
        <button
            type="button"
            onClick={onOpen}
            className="inline-flex min-h-9 items-center rounded-md border border-slate-300 bg-white px-3 text-[13px] font-medium text-slate-900 hover:border-slate-400"
        >
            {buttonLabel}
            <Which about={about} />
        </button>
    );
}

function Footer({ pending, submit, onCancel, state, about }: { pending: boolean; submit: string; onCancel: () => void; state: AdminActionState; about?: string }) {
    return (
        <>
            <div className="flex justify-end gap-2">
                <button
                    type="button"
                    onClick={onCancel}
                    disabled={pending}
                    className="inline-flex min-h-9 items-center rounded-md border border-slate-300 bg-white px-3 text-[13px] text-slate-700"
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={pending}
                    data-agent-confirm={about ? `${submit} for ${about}` : submit}
                    className="inline-flex min-h-9 items-center rounded-md border border-teal-700 bg-teal-700 px-3 text-[13px] font-medium text-white hover:bg-teal-800 disabled:opacity-70"
                >
                    {pending ? "Working…" : submit}
                    <Which about={about} />
                </button>
            </div>
            {state.message && !state.ok && (
                <p role="alert" className="text-right text-[12px] text-red-600">
                    {state.message}
                </p>
            )}
        </>
    );
}

export function SetUpBilling({
    action,
    tenantId,
    plans,
    about,
}: {
    action: Action;
    tenantId: string;
    plans: { id: string; name: string; price: number | null }[];
    about?: string;
}) {
    const [state, formAction, pending] = useActionState(action, { ok: false, message: "" });
    const [open, setOpen] = useState(false);
    const [planId, setPlanId] = useState(plans[0]?.id ?? "");
    const [amount, setAmount] = useState(String(plans[0]?.price ?? ""));
    useClosesOnSuccess(state, setOpen);

    if (!open) return <Folded open={open} label="Set up billing" onOpen={() => setOpen(true)} about={about} />;
    return (
        <form action={formAction} className="flex w-full max-w-sm flex-col gap-3 rounded-md border border-slate-200 bg-slate-50 p-3">
            <input type="hidden" name="tenantId" value={tenantId} />
            <p className="text-[13px] leading-snug text-slate-900">
                Put this workshop on a plan. No payment is recorded — give the date it is already paid up to, and renewals run from there. The
                reminder goes out a week before that date, or the next morning if it is less than a week away.
            </p>
            <div className="grid grid-cols-2 gap-2">
                <UiField className={label}>
                    <FieldLabel>Plan</FieldLabel>
                    <Choice
                        name="planId"
                        value={planId}
                        onValueChange={(id) => {
                            setPlanId(id);
                            const price = plans.find((p) => p.id === id)?.price;
                            if (price) setAmount(String(price));
                        }}
                        options={plans.map((p) => ({ value: p.id, label: p.name }))}
                        className={choice}
                    />
                </UiField>
                <label className={label}>
                    Amount excl. VAT (N$)
                    <input name="amount" inputMode="decimal" required value={amount} onChange={(e) => setAmount(e.target.value)} className={input} />
                </label>
                <UiField className={label}>
                    <FieldLabel>Renews</FieldLabel>
                    <Choice
                        name="period"
                        defaultValue="MONTHLY"
                        options={[{ value: "MONTHLY", label: "Monthly" }, { value: "QUARTERLY", label: "Quarterly" }, { value: "ANNUAL", label: "Annually" }]}
                        className={choice}
                    />
                </UiField>
                <UiField className={label}>
                    <FieldLabel>Paid up to — its next payment is due on this day</FieldLabel>
                    {/* Deliberately empty. It used to start at today, which
                        quietly made a workshop due today: the reminder went out
                        within the hour and read-only followed a week later. */}
                    <DatePick name="paidUntil" required inputClassName="text-[13px] md:text-[13px]" />
                </UiField>
            </div>
            <Footer pending={pending} submit="Set up billing" onCancel={() => setOpen(false)} state={state} about={about} />
        </form>
    );
}

export function ChangePaidUntil({ action, tenantId, current, about }: { action: Action; tenantId: string; current: string; about?: string }) {
    const [state, formAction, pending] = useActionState(action, { ok: false, message: "" });
    const [open, setOpen] = useState(false);
    useClosesOnSuccess(state, setOpen);

    if (!open) return <Folded open={open} label="Change date" onOpen={() => setOpen(true)} about={about} />;
    return (
        <form action={formAction} className="flex w-full max-w-xs flex-col gap-3 rounded-md border border-slate-200 bg-slate-50 p-3">
            <input type="hidden" name="tenantId" value={tenantId} />
            <p className="text-[13px] leading-snug text-slate-900">
                For corrections — a payment arranged another way, a month given free. To record money received, use Payment received instead.
            </p>
            <UiField className={label}>
                <FieldLabel>Paid up to</FieldLabel>
                <DatePick name="paidUntil" required defaultValue={current} inputClassName="text-[13px] md:text-[13px]" />
            </UiField>
            <Footer pending={pending} submit="Save date" onCancel={() => setOpen(false)} state={state} about={about} />
        </form>
    );
}

/**
 * Reversing a payment recorded in error. Folded, red, and asking for a reason
 * in words — the reason is printed on the credit note the owner receives, so
 * "mistake" is not enough and "Recorded three times by mistake" is.
 */
export function ReversePayment({
    action,
    tenantId,
    paymentId,
    invoiceNumber,
    restoresTo,
    about,
}: {
    action: Action;
    tenantId: string;
    paymentId: string;
    invoiceNumber: string | null;
    restoresTo: string;
    about?: string;
}) {
    const [state, formAction, pending] = useActionState(action, { ok: false, message: "" });
    const [open, setOpen] = useState(false);
    const [seen, setSeen] = useState(state);
    const [done, setDone] = useState<string | null>(null);
    if (state !== seen) {
        setSeen(state);
        if (state.ok) {
            setOpen(false);
            setDone(state.message);
        }
    }

    if (done) return <p role="status" className="max-w-xs text-right text-[13px] font-medium leading-snug text-teal-800">{done}</p>;
    if (!open) {
        return (
            <button
                type="button"
                onClick={() => setOpen(true)}
                className="inline-flex min-h-9 items-center rounded-md border border-slate-300 bg-white px-3 text-[13px] font-medium text-red-700 hover:border-red-300"
            >
                Reverse
                <Which about={about} />
            </button>
        );
    }
    return (
        <form action={formAction} className="flex w-full max-w-sm flex-col gap-3 rounded-md border border-red-200 bg-white p-3 text-left">
            <input type="hidden" name="tenantId" value={tenantId} />
            <input type="hidden" name="paymentId" value={paymentId} />
            <p className="text-[13px] leading-snug text-slate-900">
                For a payment recorded by mistake.{" "}
                {invoiceNumber ? `Tax invoice ${invoiceNumber} is cancelled by a credit note emailed to the owner, and the` : "The"}{" "}
                paid-up-to date goes back to {restoresTo}. The payment stays on the record, marked reversed.
            </p>
            <label className={label}>
                Reason, printed on the credit note
                <textarea
                    name="reason"
                    required
                    minLength={5}
                    maxLength={300}
                    rows={2}
                    placeholder="Recorded twice by mistake — only one payment was received."
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-2 text-[13px] text-slate-900 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                />
            </label>
            <div className="flex justify-end gap-2">
                <button
                    type="button"
                    onClick={() => setOpen(false)}
                    disabled={pending}
                    className="inline-flex min-h-9 items-center rounded-md border border-slate-300 bg-white px-3 text-[13px] text-slate-700"
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={pending}
                    data-agent-confirm={invoiceNumber ? `Reverses the payment and sends a credit note against ${invoiceNumber}` : "Reverses the payment"}
                    className="inline-flex min-h-9 items-center rounded-md border border-red-600 bg-red-600 px-3 text-[13px] font-medium text-white hover:bg-red-700 disabled:opacity-70"
                >
                    {pending ? "Working…" : invoiceNumber ? "Reverse and send credit note" : "Reverse"}
                    <Which about={about} />
                </button>
            </div>
            {state.message && !state.ok && (
                <p role="alert" className="text-right text-[12px] text-red-600">
                    {state.message}
                </p>
            )}
        </form>
    );
}

/** Moving a workshop to another plan: what it can use changes now, the price from its next renewal. */
export function ChangePlan({
    action,
    tenantId,
    plans,
    currentPlanId,
    currentAmount,
}: {
    action: Action;
    tenantId: string;
    plans: { id: string; name: string; price: number | null }[];
    currentPlanId: string;
    currentAmount: number;
}) {
    const [state, formAction, pending] = useActionState(action, { ok: false, message: "" });
    const [open, setOpen] = useState(false);
    const [planId, setPlanId] = useState(currentPlanId);
    const [amount, setAmount] = useState(String(currentAmount));
    const [seen, setSeen] = useState(state);
    const [done, setDone] = useState<string | null>(null);
    if (state !== seen) {
        setSeen(state);
        if (state.ok) {
            setOpen(false);
            setDone(state.message);
        }
    }

    if (done) return <p role="status" className="max-w-sm text-[13px] font-medium leading-snug text-teal-800">{done}</p>;
    if (!open) return <Folded open={open} label="Change plan" onOpen={() => setOpen(true)} />;
    return (
        <form action={formAction} className="flex w-full max-w-sm flex-col gap-3 rounded-md border border-slate-200 bg-white p-3">
            <input type="hidden" name="tenantId" value={tenantId} />
            <p className="text-[13px] leading-snug text-slate-900">
                What the workshop can use changes as soon as you save. The new amount is what its next renewal is invoiced at; nothing already paid is re-priced.
            </p>
            <div className="grid grid-cols-2 gap-2">
                <UiField className={label}>
                    <FieldLabel>Plan</FieldLabel>
                    <Choice
                        name="planId"
                        value={planId}
                        onValueChange={(id) => {
                            setPlanId(id);
                            const price = plans.find((p) => p.id === id)?.price;
                            if (price) setAmount(String(price));
                        }}
                        options={plans.map((p) => ({ value: p.id, label: p.name }))}
                        className={choice}
                    />
                </UiField>
                <label className={label}>
                    Amount excl. VAT (N$)
                    <input name="amount" inputMode="decimal" required value={amount} onChange={(e) => setAmount(e.target.value)} className={input} />
                </label>
            </div>
            <Footer pending={pending} submit="Change plan" onCancel={() => setOpen(false)} state={state} />
        </form>
    );
}

/**
 * Turning down a plan change. Folded behind a button like the reversal, and
 * asking for the reason in words, because the owner is sent it.
 */
export function DeclinePlanChange({ action, tenantId, requestId, about }: { action: Action; tenantId: string; requestId: string; about?: string }) {
    const [state, formAction, pending] = useActionState(action, { ok: false, message: "" });
    const [open, setOpen] = useState(false);
    const [seen, setSeen] = useState(state);
    const [done, setDone] = useState<string | null>(null);
    if (state !== seen) {
        setSeen(state);
        if (state.ok) {
            setOpen(false);
            setDone(state.message);
        }
    }

    if (done) return <p role="status" className="max-w-xs text-[13px] font-medium leading-snug text-teal-800">{done}</p>;
    if (!open) {
        return (
            <button
                type="button"
                onClick={() => setOpen(true)}
                className="inline-flex min-h-9 items-center rounded-md border border-slate-300 bg-white px-3 text-[13px] font-medium text-slate-700 hover:border-slate-400"
            >
                Decline
                <Which about={about} />
            </button>
        );
    }
    return (
        <form action={formAction} className="flex w-full max-w-sm flex-col gap-3 rounded-md border border-slate-200 bg-white p-3 text-left">
            <input type="hidden" name="tenantId" value={tenantId} />
            <input type="hidden" name="requestId" value={requestId} />
            <label className={label}>
                Reason, sent to the owner
                <textarea
                    name="reason"
                    required
                    minLength={5}
                    maxLength={300}
                    rows={2}
                    placeholder="No payment has arrived under the reference after 14 days."
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-2 text-[13px] text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
            </label>
            <Footer pending={pending} submit="Decline and tell the owner" onCancel={() => setOpen(false)} state={state} about={about} />
        </form>
    );
}
