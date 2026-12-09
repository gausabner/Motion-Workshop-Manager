import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { MotionLockup } from "@/components/brand/MotionLogo";
import { AuthArt } from "@/components/public/AuthArt";
import { cn } from "@/lib/utils";

const WIDTH = { sm: "max-w-sm", md: "max-w-md", "2xl": "max-w-2xl" } as const;

/**
 * The room every way in shares: sign in, register, join, forgot, reset,
 * activate and paused. Light, the form on the left and the isometric object on
 * the right, the same as the landing page it was reached from. These pages
 * were three rooms (a dark card, a grey card, this), and moving between them
 * read as being sent somewhere else.
 *
 * The artwork goes below `md`, and on pages whose content needs the width (a
 * plan chooser, bank details), so a picture never pushes a field below the fold.
 */
export function AuthShell({
    children,
    back = { href: "/", label: "Back" },
    end,
    width = "sm",
    art = true,
}: {
    children: ReactNode;
    /** The way out at the top right; null when the page offers its own. */
    back?: { href: string; label: string } | null;
    /** Replaces the way out: a sign-out form for somebody signed in and stuck. */
    end?: ReactNode;
    width?: keyof typeof WIDTH;
    art?: boolean;
}) {
    return (
        <div className={cn("grid min-h-svh bg-white", art && "md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]")}>
            {/* Its own grid, so the footer sits on the floor whatever the length of the form. */}
            <div className={cn("grid grid-rows-[auto_1fr_auto] px-6 pt-6 sm:px-10", art ? "lg:px-20" : "mx-auto w-full max-w-3xl")}>
                <header className="flex items-center justify-between gap-4">
                    <Link href="/" aria-label="MOTION, home">
                        <MotionLockup className="w-36 text-slate-900" />
                    </Link>
                    {end ??
                        (back && (
                            <Link href={back.href} className="group inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-slate-900 hover:text-teal-700">
                                <ArrowLeft
                                    className="h-4 w-4 motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:-translate-x-0.5"
                                    strokeWidth={2}
                                />
                                {back.label}
                            </Link>
                        ))}
                </header>

                <main className={cn("flex w-full flex-col justify-center gap-6 py-16", WIDTH[width])}>{children}</main>

                <footer className="flex flex-wrap items-center justify-between gap-x-6 border-t border-slate-200 py-2 text-[13px] text-slate-600">
                    <ul className="flex flex-wrap gap-x-5">
                        {[
                            ["/help", "Help"],
                            ["/support", "Support"],
                            ["/terms", "Terms"],
                            ["/privacy", "Privacy"],
                        ].map(([href, label]) => (
                            <li key={href}>
                                <Link href={href} className="inline-flex min-h-11 items-center hover:text-slate-900">
                                    {label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                    <small>
                        © <span className="tabular-nums">{new Date().getFullYear()}</span> MOTION Workshop Manager
                    </small>
                </footer>
            </div>

            {art && <AuthArt />}
        </div>
    );
}

/** The heading every way in opens with. */
export function AuthHeading({ title, sub, className }: { title: string; sub?: ReactNode; className?: string }) {
    return (
        <div className={className}>
            <h1 className="text-balance text-[clamp(2rem,4vw,3rem)] font-semibold leading-[1.05] tracking-[-0.04em] text-slate-900">{title}</h1>
            {sub && <p className="mt-2 text-[18px] text-slate-600">{sub}</p>}
        </div>
    );
}
