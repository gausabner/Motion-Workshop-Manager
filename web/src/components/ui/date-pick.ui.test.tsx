import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { createAgent } from "@ui-sdk/react/agent";
import { DatePick } from "@/components/ui/date-pick";

afterEach(cleanup);
const agent = createAgent();

function Form({ onSubmit, defaultValue }: { onSubmit: (v: FormDataEntryValue | null) => void; defaultValue?: string }) {
    return (
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget).get("due")); }}>
            <DatePick name="due" aria-label="Due date" defaultValue={defaultValue} />
            <button type="submit">Save</button>
        </form>
    );
}

test("it shows a stored date day first and submits it as ISO", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Form onSubmit={onSubmit} defaultValue="2026-12-05" />);
    expect((screen.getByRole("textbox", { name: "Due date" }) as HTMLInputElement).value).toBe("05/12/2026");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledWith("2026-12-05");
});

test("a date typed day first is read day first", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Form onSubmit={onSubmit} />);
    await user.type(screen.getByRole("textbox", { name: "Due date" }), "03/04/2027");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledWith("2027-04-03");
});

test("an ISO date typed in is accepted too, as the old field and the tests write it", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Form onSubmit={onSubmit} />);
    await user.type(screen.getByRole("textbox", { name: "Due date" }), "2027-01-31");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledWith("2027-01-31");
});

test("Enter in the field commits the date before the form submits", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Form onSubmit={onSubmit} />);
    await user.type(screen.getByRole("textbox", { name: "Due date" }), "15/06/2027{Enter}");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenLastCalledWith("2027-06-15");
});

test("the calendar picks a day", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Form onSubmit={onSubmit} defaultValue="2026-12-05" />);
    await user.click(screen.getByRole("button", { name: "Choose from a calendar" }));
    const grid = await screen.findByRole("grid");
    expect(grid).toBeTruthy();
    const day = document.querySelector('[data-slot="calendar-day"][data-value="2026-12-18"]') as HTMLElement;
    await user.click(day);
    await waitFor(() => expect((screen.getByRole("textbox", { name: "Due date" }) as HTMLInputElement).value).toBe("18/12/2026"));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledWith("2026-12-18");
});

test("text that is not a date blocks the save", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Form onSubmit={onSubmit} />);
    await user.type(screen.getByRole("textbox", { name: "Due date" }), "next week");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).not.toHaveBeenCalled();
});

test("an agent sets it by name", async () => {
    const onChange = vi.fn();
    render(<DatePick name="due" aria-label="Due date" onValueChange={onChange} />);
    const result = await agent.act({ steps: [{ ref: "Due date", action: "setValue", args: ["2027-02-01"] }] });
    expect(result.ok).toBe(true);
    expect(onChange).toHaveBeenCalledWith("2027-02-01");
});

test("a day picked from the calendar tells the form it changed", async () => {
    const user = userEvent.setup();
    const onInput = vi.fn();
    render(
        <form onInput={onInput}>
            <DatePick name="due" aria-label="Due date" defaultValue="2026-12-05" />
        </form>,
    );
    await user.click(screen.getByRole("button", { name: "Choose from a calendar" }));
    await screen.findByRole("grid");
    await user.click(document.querySelector('[data-slot="calendar-day"][data-value="2026-12-09"]') as HTMLElement);
    await waitFor(() => expect(onInput).toHaveBeenCalled());
});
