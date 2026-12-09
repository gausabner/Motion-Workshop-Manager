"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { createParts } from "@ui-sdk/react/primitive";
import { clashes, lanesWithin, type DiarySettings } from "@/lib/diary/capacity";
import { minuteLabel } from "@/lib/diary/time";
import { bookSlotAction, moveBookingAction } from "@/lib/diary/actions";
import type { DiaryBooking, DiaryDay, DiaryMechanic } from "@/lib/diary/queries";
import { PX_PER_MINUTE, blockStatus, blockTone, loadTone } from "@/components/diary/shared";
import { diaryDay, type DiarySpan, type DiarySpanChange } from "@/components/diary/day-spans";

type Props = {
    tenant: string;
    day: DiaryDay;
    mechanics: DiaryMechanic[];
    settings: DiarySettings;
    /** Minute of "now" when this day is today, for the red line. */
    nowMinute: number | null;
    canEdit: boolean;
};

const UNASSIGNED = "__unassigned";

const { Root: DayRoot, Track: DayTrack, Span: DaySpan } = createParts(diaryDay, { root: "div", track: "div", span: "button" });

/** Keys move a booking a slot at a time; the server hears where it ends up once they stop. */
const KEY_SETTLE_MS = 700;

/**
 * One column per mechanic (R4), the benchmark's day view — with the parts it
 * leaves out: an Unassigned lane so nothing booked is invisible, clashes drawn
 * in red rather than prevented, time off shaded with its reason, and moves by
 * pointer, touch or keyboard on ui-sdk's spans, each one read out.
 */
export function DayView({ tenant, day, mechanics, settings, nowMinute, canEdit }: Props) {
    const router = useRouter();
    const [bookings, setBookings] = useState<DiaryBooking[]>(day.bookings);
    const [slot, setSlot] = useState<{ lane: string; minute: number } | null>(null);
    const [error, setError] = useState<string>();
    const [notice, setNotice] = useState<string>();
    const [pending, start] = useTransition();
    const latest = useRef(bookings);
    const keyed = useRef(new Map<string, { timer: ReturnType<typeof setTimeout>; before: DiaryBooking; resized: boolean }>());
    const lastDrag = useRef(0);

    useEffect(() => {
        latest.current = bookings;
    }, [bookings]);

    // The visible span is the shop's hours, stretched to fit anything booked outside them.
    const range = useMemo(() => {
        const starts = bookings.map((b) => b.start);
        const ends = bookings.map((b) => b.start + b.minutes);
        const slotSize = settings.slotMinutes;
        const from = Math.floor(Math.min(settings.opensAt, ...starts) / slotSize) * slotSize;
        const to = Math.ceil(Math.max(settings.closesAt, ...ends) / slotSize) * slotSize;
        return { start: Math.max(0, from), end: Math.min(1440, to) };
    }, [bookings, settings]);
    const height = (range.end - range.start) * PX_PER_MINUTE;
    const y = (minute: number) => (minute - range.start) * PX_PER_MINUTE;

    const lanes = [
        { id: UNASSIGNED, name: "Unassigned", initials: "—" },
        ...mechanics,
    ];
    const laneOf = (b: { mechanicId: string | null }) => b.mechanicId ?? UNASSIGNED;
    const laneName = (id: string) => lanes.find((l) => l.id === id)?.name ?? "Unassigned";
    const byId = new Map(bookings.map((b) => [b.id, b]));
    const spans: DiarySpan[] = bookings.map((b) => ({ id: b.id, track: laneOf(b), start: b.start, end: b.start + b.minutes }));
    const spanLabel = (s: DiarySpan) => {
        const b = byId.get(s.id);
        return [b?.jobNumber ?? b?.number, b?.plate, b?.customer].filter(Boolean).join(", ") || "Booking";
    };
    const where = (s: DiarySpan) => `${minuteLabel(s.start)} to ${minuteLabel(s.end)}, ${s.track === UNASSIGNED ? "unassigned" : `with ${laneName(s.track)}`}`;

    function save(id: string, before: DiaryBooking, resized: boolean) {
        const next = latest.current.find((b) => b.id === id);
        if (!next) return;
        start(async () => {
            const result = await moveBookingAction(tenant, {
                documentId: id,
                day: day.day,
                minute: next.start,
                mechanicId: next.mechanicId,
                ...(resized ? { minutes: next.minutes } : {}),
            });
            if (!result.ok) {
                // Put back where the server last agreed; the block slides home (200ms) so the eye follows it.
                setBookings((all) => all.map((b) => (b.id === id ? before : b)));
                setError(result.message);
            } else {
                router.refresh();
            }
        });
    }

    function settleKeys(id: string) {
        const waiting = keyed.current.get(id);
        if (!waiting) return;
        clearTimeout(waiting.timer);
        keyed.current.delete(id);
        save(id, waiting.before, waiting.resized);
    }

    useEffect(() => {
        const waiting = keyed.current;
        return () => {
            for (const id of [...waiting.keys()]) settleKeys(id);
        };
        // Runs on leaving the page only: whatever the keys moved is saved, not dropped.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    function onSpansChange(next: DiarySpan[], details: DiarySpanChange) {
        const span = next.find((s) => s.id === details.id);
        const current = latest.current.find((b) => b.id === details.id);
        if (!span || !current) return;
        const moved: DiaryBooking = { ...current, start: span.start, minutes: span.end - span.start, mechanicId: span.track === UNASSIGNED ? null : span.track };
        if (moved.start === current.start && moved.minutes === current.minutes && moved.mechanicId === current.mechanicId) return;
        latest.current = latest.current.map((b) => (b.id === details.id ? moved : b));
        setBookings(latest.current);
        setError(undefined);
        const resized = details.action === "resize";
        if (details.reason !== "move-key") {
            lastDrag.current = Date.now();
            save(details.id, current, resized);
            return;
        }
        const waiting = keyed.current.get(details.id);
        if (waiting) clearTimeout(waiting.timer);
        keyed.current.set(details.id, {
            before: waiting?.before ?? current,
            resized: resized || !!waiting?.resized,
            timer: setTimeout(() => settleKeys(details.id), KEY_SETTLE_MS),
        });
    }

    /** A click on bare lane offers a booking in the slot under it — floored, so it lands in the slot clicked. */
    function onLaneClick(e: React.MouseEvent, lane: string) {
        if (!canEdit || e.target !== e.currentTarget) return;
        const raw = range.start + (e.clientY - e.currentTarget.getBoundingClientRect().top) / PX_PER_MINUTE;
        setSlot({ lane, minute: Math.floor(raw / settings.slotMinutes) * settings.slotMinutes });
    }

    /**
     * The keyboard's way into an empty slot: the first one in this lane that is
     * inside the mechanic's hours, not taken, not time off and not already past.
     */
    function bookFirstFree(lane: string) {
        const info = day.lanes.find((l) => l.mechanicId === lane);
        const name = lanes.find((l) => l.id === lane)?.name ?? "This mechanic";
        if (info && !info.working) {
            setSlot(null);
            setNotice(`${name} is not working on this day. Choose another mechanic or another day.`);
            return;
        }
        const step = settings.slotMinutes;
        const from = Math.max(range.start, info?.working?.start ?? range.start, nowMinute === null ? range.start : Math.ceil(nowMinute / step) * step);
        const until = info?.working?.end ?? range.end;
        const taken = (m: number) =>
            bookings.some((b) => laneOf(b) === lane && b.start < m + step && m < b.start + b.minutes) ||
            !!info?.off.some((o) => o.start < m + step && m < o.end);
        for (let m = from; m + step <= until; m += step) {
            if (!taken(m)) {
                setNotice(undefined);
                setSlot({ lane, minute: m });
                return;
            }
        }
        setSlot(null);
        setNotice(`No free slot left on this day${lane === UNASSIGNED ? "" : ` for ${name}`}. Choose another day, or set Scheduled for on the job card.`);
    }

    const slots: number[] = [];
    for (let m = range.start; m < range.end; m += settings.slotMinutes) slots.push(m);

    return (
        <div className="space-y-2">
            {error && <p className="rounded-sm border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{error} — it has been put back.</p>}
            <p role="status" className={notice ? "text-sm text-slate-700" : "sr-only"}>{notice}</p>
            <p id="diary-how" className="sr-only">
                {canEdit
                    ? "Up and Down move a booking a slot, Left and Right move it to the next mechanic, Shift with Up or Down changes how long it takes. Enter opens the job card."
                    : "Enter opens the job card."}
            </p>
            <DayRoot
                spans={spans}
                onSpansChange={onSpansChange}
                min={range.start}
                max={range.end}
                step={settings.slotMinutes}
                editable={canEdit}
                tracks={() => lanes.map((l) => l.id)}
                spanLabel={spanLabel}
                message={(m) =>
                    m.type === "cancel" ? `${m.label} put back.` : m.type === "resize" ? `${m.label} now ${where(m.span)}.` : `${m.label} moved to ${where(m.span)}.`
                }
                className="overflow-x-auto border border-slate-200 bg-white"
            >
                {({ spans: shown }) => (
                <div className="grid min-w-[640px]" style={{ gridTemplateColumns: `56px repeat(${lanes.length}, minmax(150px, 1fr))` }}>
                    {/* Lane headers */}
                    <div className="sticky top-0 z-20 border-b border-slate-200 bg-slate-50" />
                    {lanes.map((lane) => {
                        const info = day.lanes.find((l) => l.mechanicId === lane.id);
                        const tone = info ? loadTone(info.load, settings.fullAtPercent) : null;
                        const count = bookings.filter((b) => laneOf(b) === lane.id).length;
                        return (
                            <div key={lane.id} className="sticky top-0 z-20 border-b border-l border-slate-200 bg-slate-50 px-2 py-1.5">
                                <div className="flex items-center justify-between gap-1">
                                    <p className="truncate text-xs font-semibold text-slate-700">{lane.name}</p>
                                    {canEdit && (
                                        <button
                                            type="button"
                                            onClick={() => bookFirstFree(lane.id)}
                                            className="relative hit-area -my-0.5 inline-flex shrink-0 items-center gap-0.5 rounded-sm px-1 py-0.5 text-[11px] font-medium text-teal-700 transition-colors duration-150 hover:bg-white"
                                        >
                                            <Plus className="h-3 w-3" aria-hidden="true" />Book<span className="sr-only">{lane.id === UNASSIGNED ? " unassigned" : ` with ${lane.name}`}</span>
                                        </button>
                                    )}
                                </div>
                                {info ? (
                                    <div className="mt-1 flex items-center gap-1.5">
                                        <div className="h-1.5 flex-1 rounded-full bg-slate-200 overflow-hidden">
                                            <div className={`h-full ${tone!.bar}`} style={{ width: `${Math.min(info.load.percent, 100)}%` }} />
                                        </div>
                                        <span className={`text-[10px] tabular-nums ${tone!.text}`}>{info.working ? `${info.load.percent}%` : "Off"}</span>
                                    </div>
                                ) : (
                                    <p className="mt-0.5 text-[10px] text-slate-500">{count ? `${count} to place` : "Nothing waiting"}</p>
                                )}
                            </div>
                        );
                    })}

                    {/* Time gutter */}
                    <div className="relative border-r border-slate-200" style={{ height }}>
                        {slots.map((m) => (
                            <span key={m} className="absolute right-1.5 -translate-y-1/2 text-[10px] tabular-nums text-slate-500" style={{ top: y(m) }}>
                                {m % 60 === 0 ? minuteLabel(m) : ""}
                            </span>
                        ))}
                    </div>

                    {/* Lanes */}
                    {lanes.map((lane) => {
                        const info = day.lanes.find((l) => l.mechanicId === lane.id);
                        // As they show now: a drag in progress moves its booking here before it is let go.
                        const mine = shown
                            .filter((sp) => sp.track === lane.id)
                            .flatMap((sp) => {
                                const b = byId.get(sp.id);
                                return b ? [{ ...b, start: sp.start, minutes: sp.end - sp.start, mechanicId: sp.track === UNASSIGNED ? null : sp.track }] : [];
                            });
                        const clashing = lane.id === UNASSIGNED ? new Set<string>() : clashes(mine.map((b) => ({ id: b.id, mechanicId: b.mechanicId, start: b.start, minutes: b.minutes })));
                        const layout = lanesWithin(mine.map((b) => ({ id: b.id, mechanicId: b.mechanicId, start: b.start, minutes: b.minutes })));
                        return (
                            <DayTrack
                                key={lane.id}
                                value={lane.id}
                                onClick={(e: React.MouseEvent<HTMLDivElement>) => onLaneClick(e, lane.id)}
                                className={`relative touch-none border-l border-slate-200 ${lane.id === UNASSIGNED ? "bg-slate-50/60" : ""} ${canEdit ? "cursor-cell" : ""}`}
                                style={{ height }}
                                data-lane={lane.id}
                            >
                                {/* Slot lines */}
                                {slots.map((m) => (
                                    <div key={m} className={`pointer-events-none absolute inset-x-0 border-t ${m % 60 === 0 ? "border-slate-200" : "border-slate-100"}`} style={{ top: y(m) }} />
                                ))}
                                {/* Outside this mechanic's hours */}
                                {info && (!info.working ? (
                                    <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(135deg,#f1f5f9,#f1f5f9_6px,#e2e8f0_6px,#e2e8f0_12px)]" />
                                ) : (
                                    <>
                                        {info.working.start > range.start && <div className="pointer-events-none absolute inset-x-0 top-0 bg-slate-100/80" style={{ height: y(info.working.start) }} />}
                                        {info.working.end < range.end && <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-slate-100/80" style={{ top: y(info.working.end) }} />}
                                    </>
                                ))}
                                {/* Time off */}
                                {info?.off.map((o, i) => (
                                    <div
                                        key={i}
                                        className="pointer-events-none absolute inset-x-0 border-y border-dashed border-slate-400 bg-[repeating-linear-gradient(135deg,#f8fafc,#f8fafc_6px,#e2e8f0_6px,#e2e8f0_12px)] px-2 py-1"
                                        style={{ top: y(Math.max(o.start, range.start)), height: (Math.min(o.end, range.end) - Math.max(o.start, range.start)) * PX_PER_MINUTE }}
                                    >
                                        <span className="text-[10px] font-medium text-slate-500">{o.reason ?? "Away"}</span>
                                    </div>
                                ))}
                                {/* Now */}
                                {nowMinute !== null && nowMinute >= range.start && nowMinute <= range.end && (
                                    <div className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-teal-700" style={{ top: y(nowMinute) }} />
                                )}
                                {/* A clicked empty slot offers a booking there */}
                                {slot?.lane === lane.id && (
                                    <button
                                        type="button" disabled={pending} autoFocus
                                        onClick={() => start(() => bookSlotAction(tenant, { day: day.day, minute: slot.minute, mechanicId: lane.id === UNASSIGNED ? null : lane.id }))}
                                        onKeyDown={(e) => { if (e.key === "Escape") setSlot(null); }}
                                        className="absolute inset-x-1 z-20 flex items-center gap-1 rounded-sm border border-teal-700 bg-white px-2 text-xs font-medium text-teal-700 shadow-[0_4px_6px_-4px_rgb(15_23_42/0.10)] hover:bg-slate-50"
                                        style={{ top: y(slot.minute), height: settings.slotMinutes * PX_PER_MINUTE }}
                                    >
                                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />Book {minuteLabel(slot.minute)}{lane.id === UNASSIGNED ? "" : ` with ${lane.name.split(" ")[0]}`}
                                    </button>
                                )}
                                {/* Bookings */}
                                {mine.map((b) => {
                                    const place = layout[b.id] ?? { column: 0, columns: 1 };
                                    const minutes = b.minutes;
                                    const width = 100 / place.columns;
                                    const status = blockStatus(b.jobStatus);
                                    const clash = clashing.has(b.id);
                                    return (
                                        <DaySpan
                                            type="button"
                                            key={b.id}
                                            value={b.id}
                                            aria-describedby="diary-how"
                                            onClick={() => {
                                                // A pointer let go after a move is not a click on the job.
                                                if (Date.now() - lastDrag.current < 400) return;
                                                router.push(`/${tenant}/dashboard/documents/${b.id}`);
                                            }}
                                            onBlur={() => settleKeys(b.id)}
                                            title={`${minuteLabel(b.start)}–${minuteLabel(b.start + minutes)} · ${b.plate ?? ""} ${b.customer ?? ""} · ${status.label}${clash ? " · clashes with another booking" : ""}`}
                                            className={`absolute z-10 block select-none overflow-hidden rounded-sm border px-1.5 py-0.5 text-left text-[11px] leading-tight touch-none outline-none focus-visible:shadow-[0_0_0_2px_var(--color-teal-700)] motion-safe:transition-[top,height,left] motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)] data-dragging:z-30 data-dragging:shadow-[0_0_0_2px_var(--color-teal-700)] data-dragging:transition-none data-resizing:transition-none ${blockTone(b.jobStatus, clash)} ${canEdit ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"}`}
                                            style={{ top: y(b.start) + 1, height: Math.max(minutes * PX_PER_MINUTE - 2, 18), left: `calc(${place.column * width}% + 2px)`, width: `calc(${width}% - 4px)` }}
                                        >
                                            <span className="flex items-center gap-1 font-semibold tabular-nums">
                                                <status.Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                                                {minuteLabel(b.start)}{b.plate && <span className="rounded-sm bg-yellow-100 px-1 text-yellow-900">{b.plate}</span>}
                                                {clash && <span aria-hidden="true" className="ml-auto text-[10px] font-semibold text-red-700">Clash</span>}
                                            </span>
                                            <span className="block truncate">{b.customer ?? "No customer"}</span>
                                            {minutes >= 45 && <span className="block truncate text-slate-600"><span className="sr-only">, </span>{status.label}</span>}
                                            {minutes >= 75 && <span className="block truncate text-slate-600">{b.description ?? b.vehicle ?? ""}</span>}
                                            {b.orphaned && <span className="block truncate text-red-700">Mechanic no longer on diary</span>}
                                            <span className="sr-only">, until {minuteLabel(b.start + minutes)}{minutes < 45 ? `, ${status.label}` : ""}{clash ? ", clashes with another booking" : ""}</span>
                                            {canEdit && <span aria-hidden="true" data-span-edge="end" className="absolute inset-x-0 bottom-0 block h-2 cursor-ns-resize" />}
                                        </DaySpan>
                                    );
                                })}
                            </DayTrack>
                        );
                    })}
                </div>
                )}
            </DayRoot>
            <p className="text-xs text-slate-600">
                Drag a booking to move it, or its bottom edge to change how long it takes; with the keyboard, the arrow keys move a booking and Shift with Up or Down changes its length. Click an empty slot to book it. Red outlines are clashes — allowed, just visible.
            </p>
        </div>
    );
}
