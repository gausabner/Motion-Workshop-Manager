import { AuthHeading, AuthShell } from "@/components/public/AuthShell";
import { requestOrigin } from "@/lib/http/origin";
import { RegisterForm } from "./RegisterForm";

export const metadata = { title: "Register your workshop | MOTION Workshop Manager" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
    const { plan } = await searchParams;
    // The address the workshop will actually sign in at — this server's own,
    // so a council's installation shows its host rather than ours.
    const host = new URL(await requestOrigin()).host;
    return (
        <AuthShell width="md">
            <AuthHeading title="Register your workshop" sub="You will be the owner of this workshop's account. You can invite your staff after registering." />
            <RegisterForm host={host} initialPlan={plan} />
        </AuthShell>
    );
}
