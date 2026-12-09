import Link from "next/link";
import { AuthHeading, AuthShell } from "@/components/public/AuthShell";
import { GROUP_LABELS } from "@/lib/auth/permissions";
import { findInvitation } from "@/lib/team/service";
import { JoinForm } from "./JoinForm";

export const metadata = { title: "Join a workshop | MOTION Workshop Manager", robots: { index: false } };

export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
    const { token } = await params;
    const invitation = await findInvitation(token);
    return (
        <AuthShell back={null}>
            {invitation ? (
                <>
                    <AuthHeading
                        title={`Join ${invitation.tenant.name}`}
                        sub={<>As {GROUP_LABELS[invitation.group]}, signing in as <span className="font-medium text-slate-900">{invitation.email}</span>.</>}
                    />
                    <JoinForm token={token} hasAccount={invitation.hasAccount} />
                </>
            ) : (
                <div>
                    <AuthHeading
                        title="This link no longer works"
                        sub="Invitations last 7 days and work once. Ask the workshop to send you a new one — or, if you have already joined, sign in."
                    />
                    <Link href="/login" className="mt-6 inline-flex min-h-11 items-center text-[15px] font-medium text-teal-700 hover:underline">Go to sign in</Link>
                </div>
            )}
        </AuthShell>
    );
}
