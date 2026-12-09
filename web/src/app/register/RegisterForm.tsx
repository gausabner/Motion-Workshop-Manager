"use client";

import type * as React from "react";
import { useActionState, useState } from "react";
import Link from "next/link";
import { registerAction } from "@/lib/auth/actions";
import { slugify } from "@/lib/slug";
import { COUNTRY_DEFAULTS } from "@/lib/tenant/country";
import { initialActionState } from "@/lib/forms";
import { Button } from "@/components/ui/button";
import { Input as BaseInput } from "@/components/ui/input";
import { Choice } from "@/components/ui/choice";
import { PLANS, VAT_RATE, withVat } from "@/lib/pricing/plans";
import { money } from "@/lib/format";
import { Label } from "@/components/ui/label";
import { authButton, authField } from "@/components/public/auth-controls";
import { cn } from "@/lib/utils";

// The sign-in page's fields: every way in looks like one room.
function Input({ className, ...props }: React.ComponentProps<typeof BaseInput>) {
    return <BaseInput className={cn(authField, className)} {...props} />;
}

function Field({ label, name, error, children }: { label: string; name: string; error?: string[]; children: React.ReactNode }) {
    return (
        <div className="space-y-1.5">
            <Label htmlFor={name}>{label}</Label>
            {children}
            {error && <p className="text-xs text-red-600">{error[0]}</p>}
        </div>
    );
}

export function RegisterForm({ host, initialPlan }: { host: string; initialPlan?: string }) {
    const [state, action, pending] = useActionState(registerAction, initialActionState);
    const [slug, setSlug] = useState("");
    const [slugTouched, setSlugTouched] = useState(false);
    const [country, setCountry] = useState("NA");
    const local = COUNTRY_DEFAULTS[country];
    return (
        <form action={action} className="space-y-4">
            {/* The tier, in the form rather than on a screen afterwards.
                A workshop used to be created first and asked to choose later,
                and a real registration walked into the gap: a workshop with no
                plan, no amount and no reference — nothing anybody could act
                on. Chosen here, it is written in the same transaction as the
                workshop, so that state cannot exist. */}
            <fieldset className="space-y-2">
                <legend className="text-sm font-medium text-slate-900">Plan</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                    {PLANS.filter((p): p is typeof p & { price: number } => p.price !== null).map((plan) => (
                        <label
                            key={plan.id}
                            className="flex cursor-pointer gap-3 rounded-lg border border-slate-200 p-3 has-[:checked]:border-teal-600 has-[:checked]:bg-teal-50/40"
                        >
                            <input type="radio" name="planId" value={plan.id} required defaultChecked={plan.id === initialPlan} className="mt-1 accent-teal-600" />
                            <span className="min-w-0">
                                <span className="block text-sm font-medium text-slate-900">{plan.name}</span>
                                <span className="block text-[13px] tabular-nums text-slate-900">
                                    {money(plan.price)} <span className="text-slate-500">per month, excluding VAT</span>
                                </span>
                                {/* The figure that leaves the bank, derived
                                    rather than typed beside it. */}
                                <span className="block text-[12px] text-slate-500">
                                    {money(withVat(plan.price))} including VAT at {VAT_RATE}%
                                </span>
                                <span className="mt-1 block text-[12px] text-slate-500">{plan.who}</span>
                            </span>
                        </label>
                    ))}
                </div>
                {state.errors?.planId && <p className="text-xs text-red-600">{state.errors.planId[0]}</p>}
                <p className="text-[12px] text-slate-500">
                    More than one workshop, or a fleet of your own? Those are quoted per site:{" "}
                    <Link href="/support" className="font-medium text-teal-700 hover:underline">request a quote</Link>.
                </p>
            </fieldset>

            <Field label="Workshop name" name="workshopName" error={state.errors?.workshopName}>
                <Input id="workshopName" name="workshopName" required autoFocus onChange={(e) => { if (!slugTouched) setSlug(slugify(e.target.value)); }} />
            </Field>
            {/* "Address" read as a street address, and the domain shown was not
                MOTION's. This is the web address the team signs in at. */}
            {/* The full address as a live line under the field rather than a
                prefix inside it: "motionworkshopmanager.com/" beside an input
                on a phone leaves the input a sliver. */}
            <Field label="Web address" name="slug" error={state.errors?.slug}>
                <Input id="slug" name="slug" value={slug} aria-describedby="slug-hint" onChange={(e) => { setSlugTouched(true); setSlug(e.target.value.toLowerCase()); }} required autoCapitalize="none" spellCheck={false} />
                <p id="slug-hint" className="text-xs text-slate-500">
                    Your team will sign in at <span className="font-medium text-slate-700 [overflow-wrap:anywhere]">{host}/{slug || "your-workshop"}</span>. Lower-case
                    letters, numbers and dashes only.
                </p>
            </Field>
            <Field label="Country" name="country" error={state.errors?.country}>
                <Choice
                    id="country"
                    name="country"
                    value={country}
                    onValueChange={setCountry}
                    options={Object.entries(COUNTRY_DEFAULTS).map(([code, c]) => ({ value: code, label: c.name }))}
                    className="h-9 px-3"
                />
                <p className="text-xs text-slate-500">Sets {local.currency}, {local.taxName} at {local.taxRate}% and {local.timezone.split("/")[1]} time. You can change any of it later.</p>
            </Field>
            <div className="grid grid-cols-2 gap-3">
                <Field label="First name" name="firstName" error={state.errors?.firstName}><Input id="firstName" name="firstName" required autoComplete="given-name" /></Field>
                <Field label="Last name" name="lastName" error={state.errors?.lastName}><Input id="lastName" name="lastName" required autoComplete="family-name" /></Field>
            </div>
            <Field label="Email" name="email" error={state.errors?.email}><Input id="email" name="email" type="email" required autoComplete="email" /></Field>
            <Field label="Mobile (WhatsApp)" name="mobile" error={state.errors?.mobile}><Input id="mobile" name="mobile" type="tel" placeholder={`${local.dialPrefix} …`} autoComplete="tel" /></Field>
            <Field label="Password" name="password" error={state.errors?.password}><Input id="password" name="password" type="password" required autoComplete="new-password" minLength={8} /></Field>
            {/* Said before the button, not after it: the workshop is used only
                once a bank payment has been confirmed by a person, and finding
                that out on the next screen felt like a trick. */}
            <div className="rounded-md border border-slate-200 px-4 py-3">
                <p className="text-sm font-medium text-slate-900">What happens next</p>
                <ol className="mt-2 space-y-1.5 text-[13px] text-slate-600">
                    {[
                        "We email you a payment reference.",
                        "You pay by EFT or bank deposit, using that reference.",
                        "We activate your workshop once the payment is confirmed, usually on the same working day.",
                    ].map((step, i) => (
                        <li key={step} className="grid grid-cols-[1rem_1fr] gap-2">
                            <span className="text-right font-medium tabular-nums text-teal-700">{i + 1}</span>
                            <span>{step}</span>
                        </li>
                    ))}
                </ol>
            </div>
            {state.message && !state.ok && <p className="text-sm text-red-600" role="alert">{state.message}</p>}
            <Button type="submit" className={authButton} disabled={pending}>
                {pending ? "Registering…" : "Register workshop"}
            </Button>
            <p className="text-center text-sm text-slate-500">
                Already registered? <Link href="/login" className="text-teal-700 font-medium hover:underline">Sign in</Link>
            </p>
        </form>
    );
}
