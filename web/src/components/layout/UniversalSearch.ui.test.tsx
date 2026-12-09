import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { settle } from "@ui-sdk/core/testing";
import { createAgent } from "@ui-sdk/react/agent";
import { afterEach, expect, test, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));
vi.mock("@/lib/documents/actions", () => ({ createDocument: vi.fn(async () => {}) }));
vi.mock("@/lib/search/actions", () => ({
    searchEverything: vi.fn(async () => ({
        customers: [{ id: "c1", label: "Farrell, Courtney", sublabel: "+264 81 744 4912" }],
        vehicles: [],
        documents: [
            { id: "d1", type: "JOB_CARD", state: "VOID", number: "JC-1001", date: "2026-11-02", total: 950, customer: "Farrell, Courtney", plate: "N 123 W" },
            { id: "d2", type: "JOB_CARD", state: "DRAFT", number: "JC-1001", date: "2026-11-20", total: 1200, customer: "Shilongo, Anna", plate: null },
        ],
    })),
}));

const { UniversalSearch } = await import("@/components/layout/UniversalSearch");
const { createDocument } = await import("@/lib/documents/actions");

afterEach(() => { cleanup(); push.mockClear(); });
const agent = createAgent();

test("“/” opens the search from the page, and two documents with one number are told apart", async () => {
    const user = userEvent.setup();
    render(<UniversalSearch tenant="t" access={{ write: true, reports: true }} />);
    await user.keyboard("/");
    const input = await screen.findByRole("combobox", { name: "Search customers, vehicles and documents" });
    await act(() => settle());
    expect(document.activeElement).toBe(input);
    await user.type(input, "1001");
    const voided = await screen.findByRole("option", { name: /Job card JC-1001.*Void/ });
    expect(voided.textContent).toContain("Farrell, Courtney");
    expect(screen.getByRole("option", { name: /Job card JC-1001.*Draft/ }).textContent).toContain("Shilongo, Anna");
    // By keyboard: ui-sdk 0.1.0-beta.13's strict mode rejects the pointermove a click makes over a command item in jsdom.
    await user.keyboard("{ArrowDown}{Enter}");
    expect(push).toHaveBeenCalledWith("/t/dashboard/documents/d2");
});

test("with nothing typed it offers the everyday actions, and a new job card starts from Enter", async () => {
    const user = userEvent.setup();
    render(<UniversalSearch tenant="t" access={{ write: true, reports: false }} />);
    await user.click(screen.getByRole("button", { name: /Search customers, vehicles, documents/ }));
    await screen.findByRole("option", { name: "New job card" });
    expect(screen.queryByRole("option", { name: "Go to reports" })).toBeNull();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(vi.mocked(createDocument)).toHaveBeenCalledWith("t", "JOB_CARD"));
});

test("someone without write access is not offered new documents", async () => {
    const user = userEvent.setup();
    render(<UniversalSearch tenant="t" access={{ write: false, reports: false }} />);
    await user.click(screen.getByRole("button", { name: /Search customers, vehicles, documents/ }));
    await screen.findByRole("option", { name: "Go to job cards" });
    expect(screen.queryByRole("option", { name: "New job card" })).toBeNull();
});

test("an agent finds the search by name", () => {
    render(<UniversalSearch tenant="t" access={{ write: true, reports: true }} />);
    const entries = agent.snapshot().filter((e) => !e.offPage && e.component !== "more");
    for (const e of entries) expect(e.label, `${e.component} ${e.ref} has no name`).toBeTruthy();
    expect(entries.some((e) => /Search customers, vehicles, documents/.test(e.label ?? ""))).toBe(true);
});

test("an organisation searches by fleet number, not by customer", async () => {
    const user = userEvent.setup();
    render(<UniversalSearch tenant="t" access={{ write: true, reports: true }} fleet />);
    await user.click(screen.getByRole("button", { name: /Search vehicles, fleet numbers, job cards/ }));
    expect(await screen.findByRole("combobox", { name: "Search vehicles, fleet numbers and job cards" })).toBeTruthy();
});
