import { AuthShell } from "@/components/public/AuthShell";
import { ForgotForm } from "@/app/forgot/ForgotForm";

export const metadata = {
    title: "Forgot your password | MOTION Workshop Manager",
    description: "Send yourself a link to set a new MOTION password.",
};

/**
 * Starting the way back in.
 *
 * Same room as the sign-in page, deliberately: somebody arriving here has just
 * failed to sign in, and dropping them onto a differently-dressed page would
 * read as having been sent somewhere else.
 */
export default function ForgotPage() {
    return (
        <AuthShell back={{ href: "/login", label: "Sign in" }}>
            <ForgotForm />
        </AuthShell>
    );
}
