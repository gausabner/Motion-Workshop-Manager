"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createParts } from "@ui-sdk/react/primitive";
import type { TransferMessage } from "@ui-sdk/core";
import type { DiarySettings } from "@/lib/diary/capacity";
import { minuteLabel } from "@/lib/diary/time";
import { moveBookingAction } from "@/lib/diary/actions";
import type { DiaryBooking, DiaryDay, DiaryMechanic } from "@/lib/diary/queries";
import { diaryWeek } from "@/components/diary/week-lists";
import { blockStatus, blockTone, dayHeading, loadTone } from "@/components/diary/shared";

const { Root: WeekRoot, Day: WeekDay, Booking: WeekBooking } = createParts(diaryWeek, { root: "div", day: "ul", booking: "a" });

type Props = {
    tenant: string;
    days: DiaryDay[];
    mechanics: DiaryMechanic[];
    settings: DiarySettings;
    today: string;
    hrefForDay: (day: string) => string;
    canEdit: boolean;
};

/**
 * The week at a glance: how full each day is, and what is in it. A booking
 * moved to another day keeps its time and its mechanic — the usual reason to
 * move a job across days is that the car did not arrive.
 */
export function WeekView({ tenant, days, mechanics, settings, today, hrefForDay, canEdit }: Props) {
    const router = useRouter();
    const [bookings, setBookings] = useState<DiaryBooking[]>(() => days.flatMap((d) => d.bookings));
    const [error, setError] = useState<string>();
    const [, start] = useTransition();
    const pressedAt = useRef<{ x: number; y: number } | null>(null);
    const byId = new Map(bookings.map((b) => [b.id, b]));
    const initials = new Map(mechanics.map((m) => [m.id, m.initials]));
    const names = new Map(mechanics.map((m) => [m.id, m.name]));
    const order = days.map((d) => d.day);

    const lists = useMemo(
        () => Object.fromEntries(days.map((d) => [d.day, bookings.filter((b) => b.day === d.day).sort((a, b) => a.start - b.start).map((b) => b.id)])),
        [days, bookings],
    );

    const labelOf = (b: DiaryBooking) => [b.jobNumber ?? b.number ?? "Booking", b.plate, b.customer].filter(Boolean).join(", ");
    const dayLabel = (day: string) => dayHeading(day);

    function message(m: TransferMessage): string {
        const b = byId.get(m.key);
        const kept = b ? `, still ${minuteLabel(b.start)}${b.mechanicId && names.has(b.mechanicId) ? ` with ${names.get(b.mechanicId)}` : ""}` : "";
        switch (m.type) {
            case "grab": return `${m.label} picked up from ${m.list}. Left and Right change the day, Space puts it down, Escape puts it back.`;
            case "move": return `${m.list}.`;
            case "drop": return `${m.label} put down on ${m.list}${kept}.`;
            case "cancel": return `${m.label} put back on ${m.list}.`;
        }
    }

    function moveTo(b: DiaryBooking, day: string) {
        const before = bookings;
        setBookings(before.map((x) => (x.id === b.id ? { ...x, day } : x)));
        setError(undefined);
        start(async () => {
            const result = await moveBookingAction(tenant, { documentId: b.id, day, minute: b.start, mechanicId: b.mechanicId });
            if (!result.ok) {
                setBookings(before);
                setError(result.message);
            } else router.refresh();
        });
    }

    return (
        <div className="space-y-2">
            {error && <p className="rounded-sm border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{error} — it has been put back.</p>}
            {canEdit && <p id="week-how" className="sr-only">Space picks a booking up. Left and Right change the day, Space puts it down, Escape puts it back. Enter opens it.</p>}
            <WeekRoot
                lists={lists}
                onListsChange={(_, details) => {
                    const b = details.key ? byId.get(details.key) : undefined;
                    if (b && details.to && details.to !== b.day) moveTo(b, details.to);
                }}
                order={() => order}
                editable={canEdit}
                itemLabel={(id) => { const b = byId.get(id); return b ? labelOf(b) : undefined; }}
                listLabel={dayLabel}
                message={message}
                className="grid grid-cols-1 gap-2 md:grid-cols-7"
            >
                {({ lists: shown }) => days.map((d) => {
                    const tone = loadTone(d.load, settings.fullAtPercent);
                    const mine = (shown[d.day] ?? []).map((id) => byId.get(id)).filter((b): b is DiaryBooking => Boolean(b));
                    return (
                        <section
                            key={d.day}
                            aria-labelledby={`week-${d.day}`}
                            className={`min-h-[220px] rounded-sm border bg-white ${d.day === today ? "border-teal-700" : "border-slate-200"} ${!d.open ? "bg-slate-50" : ""} has-[[data-target]]:ring-2 has-[[data-target]]:ring-teal-700`}
                        >
                            <Link href={hrefForDay(d.day)} className="block border-b border-slate-100 px-2 py-1.5 hover:bg-slate-50">
                                <p id={`week-${d.day}`} className={`text-xs font-semibold ${d.day === today ? "text-teal-700" : "text-slate-700"}`}>{dayHeading(d.day, "short")}</p>
                                <span className="mt-1 flex items-center gap-1.5">
                                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                                        <span className={`block h-full ${tone.bar}`} style={{ width: `${Math.min(d.load.percent, 100)}%` }} />
                                    </span>
                                    <span className={`text-[10px] tabular-nums ${tone.text}`}>{d.open ? `${d.load.percent}%` : "Closed"}</span>
                                </span>
                            </Link>
                            <WeekDay value={d.day} aria-labelledby={`week-${d.day}`} className="min-h-[160px] space-y-1 p-1.5">
                                {mine.map((b) => {
                                    const status = blockStatus(b.jobStatus);
                                    return (
                                        <li key={b.id}>
                                            <WeekBooking
                                                value={b.id}
                                                render={<Link href={`/${tenant}/dashboard/documents/${b.id}`} draggable={false} />}
                                                aria-label={`${labelOf(b)}, ${minuteLabel(b.start)}${b.mechanicId && names.has(b.mechanicId) ? ` with ${names.get(b.mechanicId)}` : ""}, ${status.label}`}
                                                aria-describedby={canEdit ? "week-how" : undefined}
                                                onPointerDown={(e) => { pressedAt.current = { x: e.clientX, y: e.clientY }; }}
                                                onClick={(e) => {
                                                    // A drag ends in a click on the booking; only a press that stayed put opens it.
                                                    const p = pressedAt.current;
                                                    pressedAt.current = null;
                                                    if (p && Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y) > 5) e.preventDefault();
                                                }}
                                                className={`block w-full select-none rounded-sm border px-1.5 py-1 text-left text-[11px] leading-tight outline-none focus-visible:ring-2 focus-visible:ring-teal-700 data-moving:ring-2 data-moving:ring-teal-700 data-dragging:border-dashed data-dragging:opacity-60 ${blockTone(b.jobStatus, false)} ${canEdit ? "cursor-grab md:touch-none" : "cursor-pointer"}`}
                                            >
                                                <span className="flex items-center justify-between gap-1 font-semibold tabular-nums">
                                                    <span className="flex items-center gap-1">
                                                        <status.Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                                                        {minuteLabel(b.start)}
                                                    </span>
                                                    <span className="text-[10px] font-normal text-slate-600">
                                                        {b.mechanicId ? initials.get(b.mechanicId) : "—"}
                                                    </span>
                                                </span>
                                                {b.plate && <span className="block truncate font-medium">{b.plate}</span>}
                                                <span className="block truncate">{b.customer ?? "No customer"}</span>
                                                <span className="block truncate text-slate-600">{status.label}</span>
                                            </WeekBooking>
                                        </li>
                                    );
                                })}
                                {mine.length === 0 && d.open && <li className="px-1 py-2 text-xs text-slate-500">Nothing booked</li>}
                            </WeekDay>
                        </section>
                    );
                })}
            </WeekRoot>
        </div>
    );
}
