import { redirect } from "next/navigation";
import { AuthHeading, AuthShell } from "@/components/public/AuthShell";
import { getSessionUser, signedInLanding } from "@/lib/auth/session";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Sign in | MOTION Workshop Manager" };

/**
 * The door a customer opens every morning.
 *
 * Light, and two columns: the form on the left, the isometric object on the
 * right. It was a dark full-bleed card over the hero field, which looked well
 * at eight in the evening and read as a different product from the landing
 * page it was reached from — the landing page is white, and arriving somewhere
 * dark says "you have left".
 *
 * The artwork column disappears below `md`. On a phone the form is the whole
 * screen, which is right: a picture that pushes the password field below the
 * fold is a picture that costs somebody a sign-in.
 */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
    const { next } = await searchParams;
    const user = await getSessionUser();
    if (user) redirect(await signedInLanding(user.id));

    return (
        <AuthShell>
            <AuthHeading title="Sign in" sub="Use the email address you registered or were invited with." />
            <LoginForm next={next} />
        </AuthShell>
    );
}
