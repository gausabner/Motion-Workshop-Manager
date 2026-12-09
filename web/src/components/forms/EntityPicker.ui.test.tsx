import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { settle } from "@ui-sdk/core/testing";
import { createAgent } from "@ui-sdk/react/agent";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { EntityPicker } from "@/components/forms/EntityPicker";
import type { PickerHit } from "@/lib/search/types";

afterEach(cleanup);
const agent = createAgent();

const people: PickerHit[] = [
    { id: "c1", label: "Shilongo, Anna", sublabel: "+264 81 555 0101" },
    { id: "c2", label: "Farrell, Courtney", sublabel: "courtney@example.com" },
];
const search = vi.fn(async (q: string) => people.filter((p) => p.label.toLowerCase().includes(q.toLowerCase())));

function Form({ onSubmit = () => {}, initial = null }: { onSubmit?: (data: FormData) => void; initial?: PickerHit | null }) {
    const [value, setValue] = useState<PickerHit | null>(initial);
    return (
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)); }}>
            <EntityPicker
                label="Customer"
                name="customerId"
                value={value}
                onChange={setValue}
                search={search}
                placeholder="Name, mobile, email or plate…"
                createLabel="New customer"
                renderCreate={({ query, done, cancel }) => (
                    <div>
                        <p>Creating {query}</p>
                        <button type="button" onClick={() => done({ id: "c3", label: query })}>Create and select</button>
                        <button type="button" onClick={cancel}>Cancel</button>
                    </div>
                )}
            />
            <p data-testid="chosen">{value?.label ?? "none"}</p>
            <button type="submit">Save</button>
        </form>
    );
}

const input = () => screen.getByRole("combobox", { name: "Customer" });

test("a click lists the records, and choosing one posts its id", async () => {
    const user = userEvent.setup();
    const submitted = vi.fn();
    render(<Form onSubmit={submitted} />);
    await user.click(input());
    const list = await screen.findByRole("listbox", { name: "Customer" });
    await waitFor(() => expect(screen.getAllByRole("option").length).toBe(2));
    expect(list).toBeTruthy();
    await user.click(screen.getByRole("option", { name: /Shilongo, Anna/ }));
    await act(() => settle());
    expect(screen.getByTestId("chosen").textContent).toBe("Shilongo, Anna");
    expect((input() as HTMLInputElement).value).toBe("Shilongo, Anna");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(submitted.mock.calls[0][0].get("customerId")).toBe("c1");
});

test("typing searches, and Enter chooses the first hit without submitting the form", async () => {
    const user = userEvent.setup();
    const submitted = vi.fn();
    render(<Form onSubmit={submitted} />);
    await user.type(input(), "Court");
    await waitFor(() => expect(search).toHaveBeenLastCalledWith("Court"));
    await screen.findByRole("option", { name: /Farrell, Courtney/ });
    await user.keyboard("{Enter}");
    await act(() => settle());
    expect(screen.getByTestId("chosen").textContent).toBe("Farrell, Courtney");
    expect(submitted).not.toHaveBeenCalled();
});

test("the create option opens the inline form with what was typed, and selects what it made", async () => {
    const user = userEvent.setup();
    render(<Form />);
    await user.type(input(), "Flow Test");
    await user.click(await screen.findByRole("option", { name: /New customer “Flow Test”/ }));
    expect(screen.getByText("Creating Flow Test")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Create and select" }));
    await act(() => settle());
    expect(screen.getByTestId("chosen").textContent).toBe("Flow Test");
    expect(screen.queryByText("Creating Flow Test")).toBeNull();
});

test("clear empties the choice", async () => {
    const user = userEvent.setup();
    render(<Form initial={people[1]} />);
    expect((input() as HTMLInputElement).value).toBe("Farrell, Courtney");
    await user.click(screen.getByRole("button", { name: "Clear customer" }));
    await act(() => settle());
    expect(screen.getByTestId("chosen").textContent).toBe("none");
});

test("an agent finds the picker by its label", async () => {
    render(<Form />);
    const entries = agent.snapshot().filter((e) => !e.offPage && e.component !== "more");
    for (const e of entries) expect(e.label, `${e.component} ${e.ref} has no name`).toBeTruthy();
    expect(entries.map((e) => e.label)).toContain("Customer");
});
