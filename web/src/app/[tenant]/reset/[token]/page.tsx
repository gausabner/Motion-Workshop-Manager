import Link from "next/link";
import { LinkIcon } from "lucide-react";
import { AuthHeading, AuthShell } from "@/components/public/AuthShell";
import { findPasswordReset } from "@/lib/team/recovery";
import { SetPasswordForm } from "@/components/settings/SetPasswordForm";

export const metadata = { title: "Set a password | MOTION Workshop Manager" };

/**
 * Where a reset link lands.
 *
 * Signed out by definition, so it lives outside the dashboard entirely — and a
 * dead link says so plainly rather than showing a form that will fail. Somebody
 * arriving here has already had one thing go wrong today.
 */
export default async function ResetPage({ params }: { params: Promise<{ tenant: string; token: string }> }) {
    const { tenant: slug, token } = await params;
    const reset = await findPasswordReset(token);

    if (!reset) {
        return (
            <AuthShell back={null}>
                <div>
                    <LinkIcon className="mb-4 h-6 w-6 text-slate-500" aria-hidden />
                    <AuthHeading title="This link has expired" sub="Reset links work once and last a day. Ask whoever sent it for another — it takes them a moment." />
                    <Link href={`/${slug}/dashboard`} className="mt-6 inline-flex min-h-11 items-center text-[15px] font-medium text-teal-700 hover:underline">
                        Go to sign in
                    </Link>
                </div>
            </AuthShell>
        );
    }

    return (
        <AuthShell back={null}>
            <AuthHeading
                title="Set a new password"
                sub={
                    <>
                        {reset.user.firstName}, this is for <strong className="font-medium text-slate-900">{reset.user.email}</strong> at {reset.tenant.name}. Choose
                        something only you know.
                    </>
                }
            />
            <SetPasswordForm token={token} slug={slug} />
        </AuthShell>
    );
}
