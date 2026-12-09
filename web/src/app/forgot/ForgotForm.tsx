"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowLeft, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResetProgress } from "@/components/auth/ResetProgress";
import { AuthHeading } from "@/components/public/AuthShell";
import { requestResetAction, type ForgotState } from "@/app/forgot/actions";
import { authButton, authField } from "@/components/public/auth-controls";

export function ForgotForm() {
    const [state, action, pending] = useActionState<ForgotState, FormData>(requestResetAction, { sent: false, email: "" });

    if (state.sent) {
        return (
            <>
                <ResetProgress current="sent" />
                <div>
                    <MailCheck className="mb-4 h-6 w-6 text-teal-700" aria-hidden />
                    <AuthHeading title="Check your inbox" />
                    {/* Deliberately "if that address is on an account". Saying
                        "we have sent you an email" would confirm the address
                        exists, which is the one thing this form must not do. */}
                    <p className="mt-3 text-[15px] leading-relaxed text-slate-600">
                        If <span className="font-medium text-slate-900">{state.email}</span> is on a MOTION account, a link to set a new
                        password is on its way. It works once and expires in an hour.
                    </p>
                    <p className="mt-4 text-[13px] leading-relaxed text-slate-600">
                        Nothing after a few minutes? Check spam, then ask whoever set up your workshop — an owner can hand you a link
                        directly.
                    </p>
                    <Link
                        href="/login"
                        className="mt-6 inline-flex min-h-11 items-center gap-2 text-[14px] font-medium text-teal-700 hover:underline"
                    >
                        <ArrowLeft className="h-4 w-4" aria-hidden />
                        Back to sign in
                    </Link>
                </div>
            </>
        );
    }

    return (
        <>
            <ResetProgress current="ask" />
            <AuthHeading title="Forgot your password" sub="Your email address, and we will send a link to set a new one." />
            <form action={action} className="space-y-4">
                <div className="space-y-1.5">
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" name="email" type="email" autoComplete="email" required autoFocus className={authField} />
                </div>
                <Button type="submit" className={authButton} disabled={pending}>
                    {pending ? "Sending…" : "Send the link"}
                </Button>
            </form>
            <p className="mt-5 text-center text-[13px] text-slate-500">
                Remembered it?{" "}
                <Link href="/login" className="font-medium text-teal-700 hover:underline">
                    Sign in
                </Link>
            </p>
        </>
    );
}
