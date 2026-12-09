import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { DateTimePick, TimePick } from "@/components/ui/time-pick";

afterEach(cleanup);

test("a time is on the 24-hour clock and submits as HH:mm", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget).get("opens")); }}>
            <TimePick name="opens" aria-label="Opens" defaultValue="07:30" />
            <button type="submit">Save</button>
        </form>,
    );
    const group = screen.getByRole("group", { name: "Opens" });
    expect(within(group).queryByRole("spinbutton", { name: /AM\/PM/ })).toBeNull();
    await user.click(within(group).getAllByRole("spinbutton")[0]);
    await user.keyboard("1745");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledWith("17:45");
});

test("a day and a time submit together, as the native input did", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget).get("startedAt")); }}>
            <DateTimePick name="startedAt" label="Started" />
            <button type="submit">Save</button>
        </form>,
    );
    await user.type(screen.getByRole("textbox", { name: "Started, date" }), "04/12/2026");
    await user.click(within(screen.getByRole("group", { name: "Started, time" })).getAllByRole("spinbutton")[0]);
    await user.keyboard("0800");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledWith("2026-12-04T08:00");
});

test("it starts from a stored value", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget).get("outAt")); }}>
            <DateTimePick name="outAt" label="Out" defaultValue="2026-12-05T08:00" />
            <button type="submit">Save</button>
        </form>,
    );
    expect((screen.getByRole("textbox", { name: "Out, date" }) as HTMLInputElement).value).toBe("05/12/2026");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledWith("2026-12-05T08:00");
});
