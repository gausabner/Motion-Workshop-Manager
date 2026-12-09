import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock, Wrench } from "lucide-react";
import { prisma } from "@/lib/db";
import { forTenant } from "@/lib/tenant-db";
import { bookableDays } from "@/lib/bookings/availability";
import { onlineBookingSettings } from "@/lib/settings/schema";
import { minuteLabel, parseMinute } from "@/lib/diary/time";
import { dayHeading } from "@/components/diary/shared";
import { PublicBookingForm } from "@/components/booking/PublicBookingForm";
import { StepProgress } from "@/components/auth/StepProgress";
import { AuthHeading } from "@/components/public/AuthShell";

/**
 * Online booking (R4). Four short steps — service, day, time, details — each
 * a plain link, so it works on any phone on any connection and the browser's
 * back button always does what the customer expects.
 *
 * It shows times, never who is booked in them.
 *
 * The four steps are now also *visible*. They had been named in these comments
 * and nowhere on the screen, which is the one place in the product where that
 * costs money: this is the only funnel containing a stranger rather than a
 * customer or an employee, it is reached on a phone over mobile data, and
 * somebody who gives up half way is a job the workshop never hears about. Four
 * screens with no sense of how many remain is the shape people abandon.
 */

/** Short enough to survive four abreast at 375px, which is where this is read. */
const BOOK_STEPS = [
    { id: "service", label: "Service" },
    { id: "day", label: "Day" },
    { id: "time", label: "Time" },
    { id: "details", label: "You" },
] as const;

type BookStep = (typeof BOOK_STEPS)[number]["id"];

export async function generateMetadata({ params }: { params: Promise<{ tenant: string }> }) {
    const { tenant: slug } = await params;
    const tenant = await prisma.tenant.findUnique({ where: { slug }, select: { name: true } });
    return { title: tenant ? `Book a service | ${tenant.name}` : "Book a service", robots: { index: false } };
}

const hoursLabel = (minutes: number) => {
    const h = minutes / 60;
    return h < 1 ? `${minutes} min` : `${Number.isInteger(h) ? h : h.toFixed(1)} hour${h === 1 ? "" : "s"}`;
};

export default async function BookPage({ params, searchParams }: { params: Promise<{ tenant: string }>; searchParams: Promise<{ type?: string; day?: string; time?: string }> }) {
    const [{ tenant: slug }, sp] = await Promise.all([params, searchParams]);
    const tenant = await prisma.tenant.findUnique({ where: { slug } });
    if (!tenant?.isActive) notFound();
    const online = onlineBookingSettings(tenant.settings);
    const db = forTenant(tenant.id);
    const base = `/${slug}/book`;

    // The same room as the sign-in page, in the workshop's name rather than MOTION's: it is their page, for their customers.
    const shell = (children: React.ReactNode, step?: BookStep, back?: string) => (
        <div className="min-h-svh bg-white">
            <div className="mx-auto grid min-h-svh w-full max-w-lg grid-rows-[auto_1fr_auto] px-6 pt-6 sm:px-10">
                <header className="flex min-h-11 items-center justify-between gap-4">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-600">Book a service</p>
                    {back && (
                        <Link href={back} className="group inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-slate-900 hover:text-teal-700">
                            <ArrowLeft className="h-4 w-4" aria-hidden />
                            Back
                        </Link>
                    )}
                </header>
                <main className="flex flex-col gap-6 py-10">
                    <AuthHeading title={tenant.name} sub={tenant.city ?? undefined} />
                    {/* Omitted on the screens that are not part of the journey —
                        a closed workshop or a service with nothing bookable is
                        a dead end, and a progress bar on a dead end is a lie. */}
                    {step && <StepProgress steps={BOOK_STEPS} current={step} />}
                    {children}
                </main>
                <footer className="flex flex-wrap items-center justify-between gap-x-6 border-t border-slate-200 py-3 text-[13px] text-slate-600">
                    <span>{tenant.name}</span>
                    {tenant.phone && (
                        <a href={`tel:${tenant.phone}`} className="inline-flex min-h-11 items-center tabular-nums hover:text-slate-900">
                            {tenant.phone}
                        </a>
                    )}
                </footer>
            </div>
        </div>
    );

    if (!online.enabled) {
        return shell(
            <p className="text-center text-slate-600">
                Online booking is not open at the moment.{tenant.phone ? <> Phone us on <a href={`tel:${tenant.phone}`} className="font-semibold text-teal-700">{tenant.phone}</a>.</> : null}
            </p>,
        );
    }

    const types = await db.appointmentType.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, select: { id: true, description: true, estimatedHours: true } });
    const type = types.find((t) => t.id === sp.type);

    // Step 1 — what needs doing.
    if (!type) {
        return shell(
            <div className="space-y-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900"><Wrench className="w-5 h-5 text-teal-700" />What does the car need?</h2>
                <ul className="space-y-2">
                    {types.map((t) => (
                        <li key={t.id}>
                            <Link href={`${base}?type=${t.id}`} className="flex items-center justify-between rounded-xl border border-slate-300 px-4 py-3 transition-colors duration-150 hover:border-teal-700">
                                <span className="font-medium text-slate-800">{t.description}</span>
                                <span className="text-sm text-slate-600">about {hoursLabel(Math.round(t.estimatedHours.toNumber() * 60))}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
                {types.length === 0 && <p className="text-slate-600">No services are open for online booking yet.</p>}
            </div>,
            "service",
        );
    }

    const minutes = Math.max(15, Math.round(type.estimatedHours.toNumber() * 60));
    const days = await bookableDays(db, tenant, minutes);
    const day = days.find((d) => d.day === sp.day && d.slots.length > 0);

    // Step 2 — which day.
    if (!day) {
        const open = days.filter((d) => d.open);
        return shell(
            <div className="space-y-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900"><CalendarDays className="w-5 h-5 text-teal-700" />{type.description} — which day?</h2>
                <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {open.map((d) =>
                        d.slots.length ? (
                            <li key={d.day}>
                                <Link href={`${base}?type=${type.id}&day=${d.day}`} className="block rounded-xl border border-slate-300 px-3 py-2.5 text-center transition-colors duration-150 hover:border-teal-700">
                                    <span className="block text-sm font-semibold text-slate-800">{dayHeading(d.day, "short")}</span>
                                    <span className="block text-xs text-teal-700">{d.slots.length} time{d.slots.length === 1 ? "" : "s"}</span>
                                </Link>
                            </li>
                        ) : (
                            <li key={d.day} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-center">
                                <span className="block text-sm text-slate-600">{dayHeading(d.day, "short")}</span>
                                <span className="block text-xs text-slate-600">{d.full ? "Full" : "No time left"}</span>
                            </li>
                        ),
                    )}
                </ul>
                {open.every((d) => d.slots.length === 0) && <p className="text-slate-600">Nothing is free in the next {online.horizonDays} days for this job. {tenant.phone && <>Phone us on <a href={`tel:${tenant.phone}`} className="font-semibold text-teal-700">{tenant.phone}</a>.</>}</p>}
            </div>,
            "day",
            base,
        );
    }

    const minute = parseMinute(sp.time ?? "");
    // Step 3 — what time.
    if (minute === null || !day.slots.includes(minute)) {
        return shell(
            <div className="space-y-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900"><Clock className="w-5 h-5 text-teal-700" />{dayHeading(day.day)} — what time?</h2>
                <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {day.slots.map((s) => (
                        <li key={s}>
                            <Link href={`${base}?type=${type.id}&day=${day.day}&time=${minuteLabel(s)}`} className="block rounded-xl border border-slate-300 py-2.5 text-center font-medium tabular-nums text-slate-800 transition-colors duration-150 hover:border-teal-700">
                                {minuteLabel(s)}
                            </Link>
                        </li>
                    ))}
                </ul>
                <p className="text-[13px] text-slate-600">Bring the car in at this time. The job takes about {hoursLabel(minutes)}.</p>
            </div>,
            "time",
            `${base}?type=${type.id}`,
        );
    }

    // Step 4 — who you are.
    return shell(
        <div className="space-y-4">
            <div className="border-l-2 border-teal-700 bg-white py-1 pl-4 text-sm text-slate-900">
                <p className="font-semibold">{type.description}</p>
                <p>{dayHeading(day.day)} at {minuteLabel(minute)}</p>
            </div>
            <PublicBookingForm slug={slug} type={type.id} day={day.day} time={minuteLabel(minute)} />
        </div>,
        "details",
        `${base}?type=${type.id}&day=${day.day}`,
    );
}
