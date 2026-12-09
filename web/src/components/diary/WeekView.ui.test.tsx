import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import type { DiaryDay, DiaryMechanic } from "@/lib/diary/queries";
import type { DiarySettings } from "@/lib/diary/capacity";

const refresh = vi.fn();
const moveBookingAction = vi.fn(async (..._args: unknown[]) => ({ ok: true }) as { ok: boolean; message?: string });
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh }) }));
vi.mock("@/lib/diary/actions", () => ({ moveBookingAction: (...args: unknown[]) => moveBookingAction(...args) }));

const { WeekView } = await import("@/components/diary/WeekView");

const settings: DiarySettings = { opensAt: 480, closesAt: 1020, slotMinutes: 30, workingDays: [1, 2, 3, 4, 5], fullAtPercent: 90, lanesPerPage: 6, defaultBookingMinutes: 60 };
const mechanics: DiaryMechanic[] = [{ id: "m1", name: "Mike Hamutenya", initials: "MH" }];
const load = { available: 540, booked: 60, percent: 11 };
const dayOf = (day: string, weekday: number, bookings: DiaryDay["bookings"] = []): DiaryDay => ({ day, weekday, open: true, load, lanes: [], bookings });
const days: DiaryDay[] = [
    dayOf("2026-09-14", 1, [
        { id: "b1", type: "JOB_CARD", number: null, jobNumber: "JC-1", jobStatus: null, description: "Clutch", day: "2026-09-14", start: 540, minutes: 60, mechanicId: "m1", orphaned: false, customer: "Courtney Farrell", plate: "N 12345 W", vehicle: "Hilux" },
    ]),
    dayOf("2026-09-15", 2),
    dayOf("2026-09-16", 3),
];

const view = (canEdit = true) => render(<WeekView tenant="t" days={days} mechanics={mechanics} settings={settings} today="2026-09-14" hrefForDay={(d) => `/t/dashboard/diary?day=${d}`} canEdit={canEdit} />);
const booking = () => screen.getByRole("link", { name: /^JC-1, N 12345 W, Courtney Farrell/ });

beforeEach(() => {
    moveBookingAction.mockClear();
    moveBookingAction.mockImplementation(async () => ({ ok: true }));
});

test("a booking is a link to its job card, named by its number, plate and customer", () => {
    view();
    expect(booking().getAttribute("href")).toBe("/t/dashboard/documents/b1");
    expect(booking().textContent).toMatch(/09:00/);
});

test("Space picks a booking up, Right takes it to Tuesday, Space puts it down: it keeps its time and mechanic, and is read out", async () => {
    const user = userEvent.setup();
    view();
    booking().focus();
    await user.keyboard(" ");
    expect(booking().hasAttribute("data-moving")).toBe(true);
    await user.keyboard("{ArrowRight} ");
    await act(async () => {});
    expect(moveBookingAction).toHaveBeenCalledExactlyOnceWith("t", { documentId: "b1", day: "2026-09-15", minute: 540, mechanicId: "m1" });
    expect(within(screen.getByRole("list", { name: /Tue 15 Sep/ })).getByRole("link", { name: /^JC-1/ })).toBeTruthy();
    await vi.waitFor(() => expect(document.documentElement.textContent).toMatch(/put down on Tuesday 15 September, still 09:00 with Mike Hamutenya/));
    expect(refresh).toHaveBeenCalled();
});

test("a refused move goes back to its day and says why", async () => {
    moveBookingAction.mockImplementation(async () => ({ ok: false, message: "Mike is off on Tuesday" }));
    const user = userEvent.setup();
    view();
    booking().focus();
    await user.keyboard(" {ArrowRight} ");
    await act(async () => {});
    expect(screen.getByText("Mike is off on Tuesday — it has been put back.").getAttribute("role")).toBe("alert");
    expect(within(screen.getByRole("list", { name: /Mon 14 Sep/ })).getByRole("link", { name: /^JC-1/ })).toBeTruthy();
});

test("Escape puts a picked-up booking back and nothing is saved", async () => {
    const user = userEvent.setup();
    view();
    booking().focus();
    await user.keyboard(" {ArrowRight}{Escape}");
    expect(moveBookingAction).not.toHaveBeenCalled();
    expect(within(screen.getByRole("list", { name: /Mon 14 Sep/ })).getByRole("link", { name: /^JC-1/ })).toBeTruthy();
});

test("someone who cannot edit the diary cannot pick a booking up", async () => {
    const user = userEvent.setup();
    view(false);
    booking().focus();
    await user.keyboard(" {ArrowRight} ");
    expect(booking().hasAttribute("data-moving")).toBe(false);
    expect(moveBookingAction).not.toHaveBeenCalled();
});
