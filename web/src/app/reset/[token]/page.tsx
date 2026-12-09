import Link from "next/link";
import { LinkIcon } from "lucide-react";
import { AuthHeading, AuthShell } from "@/components/public/AuthShell";
import { ResetProgress } from "@/components/auth/ResetProgress";
import { SetPasswordForm } from "@/components/settings/SetPasswordForm";
import { findPasswordReset } from "@/lib/team/recovery";

export const metadata = { title: "Set a new password | MOTION Workshop Manager" };

/**
 * Where a self-service link lands.
 *
 * Deliberately not under `/[tenant]`. The existing admin-issued route is, which
 * is right for a link handed over in person by somebody who knows the
 * workshop — but a person who has forgotten their password does not reliably
 * know their workshop's slug, and asking them to supply it to reach a password
 * form would be absurd. The token already names exactly one workshop, so it
 * resolves itself.
 */
export default async function SelfResetPage({ params }: { params: Promise<{ token: string }> }) {
    const { token } = await params;
    const reset = await findPasswordReset(token);

    return (
        <AuthShell back={{ href: "/login", label: "Sign in" }}>
            {reset ? (
                <>
                    <ResetProgress current="set" />
                    <AuthHeading title="Set a new password" sub={`For ${reset.user.firstName} at ${reset.tenant.name}.`} />
                    <SetPasswordForm token={token} slug={reset.tenant.slug} />
                </>
            ) : (
                // A dead link says so rather than showing a form that will
                // fail on submit. Somebody arriving here has already had one
                // thing go wrong today.
                <div>
                    <LinkIcon className="mb-4 h-6 w-6 text-slate-500" aria-hidden />
                    <AuthHeading
                        title="This link has expired"
                        sub="A reset link works once and lasts an hour. Ask for another and use the newest email — an older link stops working the moment a new one is sent."
                    />
                    <Link href="/forgot" className="mt-6 inline-flex min-h-11 items-center text-[15px] font-medium text-teal-700 hover:underline">
                        Send a new link
                    </Link>
                </div>
            )}
        </AuthShell>
    );
}
