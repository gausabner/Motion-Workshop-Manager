import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";

const setJobStatus = vi.fn(async () => undefined);
vi.mock("@/lib/documents/actions", () => ({ setJobStatus: (...args: unknown[]) => setJobStatus(...(args as [])) }));

const { JobBoard } = await import("@/components/jobs/JobBoard");
type Jobs = Parameters<typeof JobBoard>[0]["jobs"];

const jobs = [
    {
        id: "j1", jobNumber: "JC-1001", jobStatus: "BOOKED_IN", total: 1820, statusComment: null, labourHours: 1.5, _count: { lines: 3 },
        customer: { firstName: "Courtney", lastName: "Farrell" }, vehicle: { make: "Toyota", model: "Hilux", plate: "N 12345 W" },
        mechanic: { user: { firstName: "Mike", lastName: "Hamutenya" } },
    },
] as unknown as Jobs;

beforeEach(() => setJobStatus.mockClear());

test("each column names its status in words, with its count", () => {
    render(<JobBoard tenant="t" jobs={jobs} showCost />);
    const booked = screen.getByRole("region", { name: /Booked in/ });
    expect(within(booked).getByRole("heading", { name: "Booked in" })).toBeTruthy();
    expect(booked.textContent).toMatch(/1 job/);
});

test("a card says what its figures are, not only in a tooltip", () => {
    render(<JobBoard tenant="t" jobs={jobs} showCost />);
    const card = screen.getByRole("link", { name: /Courtney Farrell/ });
    expect(card.textContent).toMatch(/1\.5 h labour/);
    expect(card.textContent).toMatch(/3 lines/);
    expect(card.textContent).toMatch(/Mike Hamutenya/);
});

test("choosing a status moves nothing; Move does, and says so", async () => {
    const user = userEvent.setup();
    render(<JobBoard tenant="t" jobs={jobs} showCost />);
    const status = screen.getByRole("combobox", { name: "Status for JC-1001" });
    const moveButton = screen.getByRole("button", { name: "Move JC-1001" });
    expect((moveButton as HTMLButtonElement).disabled).toBe(true);

    await user.click(status);
    await user.click(await screen.findByRole("option", { name: "Waiting for parts" }));
    expect(status.textContent).toBe("Waiting for parts");
    expect(setJobStatus).not.toHaveBeenCalled();

    await user.click(moveButton);
    await act(async () => {});
    expect(setJobStatus).toHaveBeenCalledExactlyOnceWith("t", "j1", "WAITING_FOR_PARTS");
    expect(screen.getByRole("status").textContent).toBe("Moved JC-1001 to Waiting for parts.");
});

test("a card moves by keyboard: Space picks it up, Right takes it to the next column (Work in progress), Space puts it down and the job moves", async () => {
    const user = userEvent.setup();
    render(<JobBoard tenant="t" jobs={jobs} showCost />);
    const card = screen.getByRole("listitem", { name: /JC-1001, Courtney Farrell/ });
    card.focus();
    await user.keyboard(" ");
    expect(card.hasAttribute("data-moving")).toBe(true);
    await user.keyboard("{ArrowRight}");
    await user.keyboard(" ");
    await act(async () => {});
    expect(setJobStatus).toHaveBeenCalledExactlyOnceWith("t", "j1", "WORK_IN_PROGRESS");
    expect(screen.getByRole("status").textContent).toBe("Moved JC-1001 to Work in progress.");
    const inProgress = screen.getByRole("list", { name: "Work in progress" });
    expect(within(inProgress).getByRole("listitem", { name: /JC-1001/ })).toBeTruthy();
    expect(document.activeElement?.getAttribute("aria-label")).toMatch(/^JC-1001/);
});

test("Escape puts a picked-up card back where it was, and nothing is saved", async () => {
    const user = userEvent.setup();
    render(<JobBoard tenant="t" jobs={jobs} showCost />);
    const card = screen.getByRole("listitem", { name: /JC-1001/ });
    card.focus();
    await user.keyboard(" {ArrowRight}{Escape}");
    expect(setJobStatus).not.toHaveBeenCalled();
    expect(within(screen.getByRole("list", { name: "Booked in" })).getByRole("listitem", { name: /JC-1001/ })).toBeTruthy();
});

test("Space on the card's link or its status control is theirs, not a pick-up", async () => {
    const user = userEvent.setup();
    render(<JobBoard tenant="t" jobs={jobs} showCost />);
    screen.getByRole("link", { name: /Courtney Farrell/ }).focus();
    await user.keyboard(" ");
    expect(screen.getByRole("listitem", { name: /JC-1001/ }).hasAttribute("data-moving")).toBe(false);
});

test("an agent moves a card by name, the same way as the keyboard", async () => {
    const { createAgent } = await import("@ui-sdk/react/agent");
    const agent = createAgent();
    render(<JobBoard tenant="t" jobs={jobs} showCost />);
    const board = agent.snapshot().find((c) => c.component === "job-board");
    expect(board?.label).toBe("Job board");
    expect(board?.actions).toContain("moveTo");
    const result = await agent.act({ steps: [{ ref: "Job board", action: "moveTo", args: ["j1", "WORK_IN_PROGRESS"] }] });
    expect(result.ok).toBe(true);
    await act(async () => {});
    expect(setJobStatus).toHaveBeenCalledWith("t", "j1", "WORK_IN_PROGRESS");
    expect(within(screen.getByRole("region", { name: /Work in progress/ })).getByRole("link", { name: /Courtney Farrell/ })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("Moved JC-1001 to Work in progress.");
});
