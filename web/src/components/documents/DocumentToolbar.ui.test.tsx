import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { settle } from "@ui-sdk/core/testing";
import { createAgent } from "@ui-sdk/react/agent";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/documents/actions", () => ({
    convertDocument: vi.fn(async () => {}),
    copyDocument: vi.fn(async () => {}),
    createCreditNote: vi.fn(async () => {}),
    deleteDocumentAction: vi.fn(async () => {}),
    markContacted: vi.fn(async () => {}),
    voidDocument: vi.fn(async () => {}),
    processDocument: vi.fn(async () => ({})),
}));
vi.mock("@/lib/payments/actions", () => ({ createPayment: vi.fn(async () => {}), createRefund: vi.fn(async () => {}) }));
vi.mock("@/lib/documents/split-actions", () => ({ reworkDocumentAction: vi.fn(async () => {}), splitDocumentAction: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/messaging/actions", () => ({ draftMessageAction: vi.fn(async () => null), sendMessageAction: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/search/actions", () => ({ searchCustomers: vi.fn(async () => []), quickCreateCustomer: vi.fn() }));

const { DocumentToolbar } = await import("@/components/documents/DocumentToolbar");
const actions = await import("@/lib/documents/actions");
const { forget } = await import("@/lib/documents/unsaved");

afterEach(cleanup);
beforeEach(() => { forget("d1"); vi.clearAllMocks(); });

let approve = false;
const agent = createAgent({ allow: (step) => !step.confirm || approve });

type Doc = Parameters<typeof DocumentToolbar>[0]["doc"];
const invoice = {
    id: "d1", type: "INVOICE", state: "PROCESSED", number: "INV-1020", jobNumber: null, total: 1820, amountDue: 1820, contactedAt: null,
    customer: { id: "c1", firstName: "Courtney", lastName: "Farrell" }, vehicle: null, lines: [{ id: "l1", description: "Service", lineTotal: 1820 }],
} as unknown as Doc;

const toolbar = (doc: Doc = invoice) =>
    render(<DocumentToolbar tenant="t" doc={doc} currency="NAD" canProcess canVoid canTakePayment canSend={false} />);

test("the actions are one toolbar named for the document, with one tab stop", async () => {
    const user = userEvent.setup();
    toolbar();
    const bar = screen.getByRole("toolbar", { name: "Actions for Invoice INV-1020" });
    await user.tab();
    expect(bar.contains(document.activeElement)).toBe(true);
    expect(document.activeElement?.textContent).toContain("Print");
    await user.keyboard("{ArrowRight}");
    expect(document.activeElement?.textContent).toContain("Take payment");
    await user.tab();
    expect(bar.contains(document.activeElement)).toBe(false);
});

test("More is a menu of the rarer actions, named for the document", async () => {
    const user = userEvent.setup();
    toolbar();
    await user.click(screen.getByRole("button", { name: "More actions for Invoice INV-1020" }));
    const menu = await screen.findByRole("menu");
    const items = Array.from(menu.querySelectorAll('[role="menuitem"]')).map((i) => i.textContent);
    expect(items).toEqual(["Mark as sent", "Copy", "Credit note", "Rework…", "Void…"]);
    await user.click(screen.getByRole("menuitem", { name: "Copy" }));
    await waitFor(() => expect(vi.mocked(actions.copyDocument)).toHaveBeenCalledWith("t", "d1"));
});

test("Void asks for a reason and states the consequence, then runs with it", async () => {
    const user = userEvent.setup();
    toolbar();
    const more = screen.getByRole("button", { name: "More actions for Invoice INV-1020" });
    await user.click(more);
    await user.click(await screen.findByRole("menuitem", { name: "Void…" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Void INV-1020?" });
    expect(dialog.textContent).toContain("It no longer counts on Courtney's account");
    await user.click(screen.getByRole("button", { name: "Void INV-1020" }));
    expect(screen.getByRole("alert").textContent).toBe("Give a reason.");
    expect(vi.mocked(actions.voidDocument)).not.toHaveBeenCalled();

    vi.mocked(actions.voidDocument).mockResolvedValueOnce({ ok: false, message: "Payments are allocated to this document. Refund or reallocate them first." });
    await user.type(screen.getByRole("textbox", { name: "Reason for voiding" }), "Raised twice");
    await user.click(screen.getByRole("button", { name: "Void INV-1020" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/Payments are allocated/));
    const form = vi.mocked(actions.voidDocument).mock.calls[0][2] as FormData;
    expect(form.get("voidReason")).toBe("Raised twice");

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await act(() => settle());
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(document.activeElement).toBe(more);
});

test("a draft offers Delete with its own question, and Split opens its dialog", async () => {
    const user = userEvent.setup();
    toolbar({ ...invoice, state: "DRAFT", number: null } as unknown as Doc);
    await user.click(screen.getByRole("button", { name: /More actions/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Delete…" }));
    expect(await screen.findByRole("alertdialog", { name: "Delete this invoice for good?" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await act(() => settle());
    await user.click(screen.getByRole("button", { name: /More actions/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Split…" }));
    expect(await screen.findByRole("dialog", { name: "Split this job between two payers" })).toBeTruthy();
});

test("an agent cannot void without the person", async () => {
    toolbar();
    const voiding = { steps: [{ ref: "More actions for Invoice INV-1020", action: "press", args: ["Void…"] }, { ref: "Reason for voiding", action: "setValue", args: ["Agent test"] }, { ref: "Void INV-1020?", action: "press", args: ["Void INV-1020"] }] };
    approve = false;
    const refused = await agent.act(voiding);
    expect(refused.ok).toBe(false);
    expect(refused.error?.message).toMatch(/person/i);
    expect(vi.mocked(actions.voidDocument)).not.toHaveBeenCalled();

    approve = true;
    const allowed = await agent.act(voiding);
    expect(allowed.ok, allowed.error?.message).toBe(true);
    await waitFor(() => expect(vi.mocked(actions.voidDocument)).toHaveBeenCalledTimes(1));
    expect((vi.mocked(actions.voidDocument).mock.calls[0][2] as FormData).get("voidReason")).toBe("Agent test");
});
