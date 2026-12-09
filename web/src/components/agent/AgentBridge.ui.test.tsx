import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { Button } from "@/components/ui/button";
import { AgentBridge, agentBridge } from "@/components/agent/AgentBridge";

afterEach(cleanup);

function Page({ onPost, onPrint }: { onPost: () => void; onPrint: () => void }) {
    return (
        <>
            <Button type="button" onClick={onPost} data-agent-confirm="Posts a receipt of N$ 1,200.00 from Courtney Farrell to their account">
                Post receipt
            </Button>
            <Button type="button" onClick={onPrint}>Print</Button>
            <AgentBridge />
        </>
    );
}

test("a marked button tells the agent first that it needs the person", () => {
    render(<Page onPost={() => {}} onPrint={() => {}} />);
    const entry = agentBridge().snapshot().find((c) => c.label === "Post receipt");
    expect(entry?.confirm).toBe("Posts a receipt of N$ 1,200.00 from Courtney Farrell to their account");
});

test("the person says no, and nothing is posted", async () => {
    const user = userEvent.setup();
    const onPost = vi.fn();
    render(<Page onPost={onPost} onPrint={() => {}} />);
    const result = agentBridge().act({ steps: [{ ref: "Post receipt", action: "press" }] });
    const ask = await screen.findByRole("alertdialog", { name: "Allow the assistant to do this?" });
    expect(ask.textContent).toMatch(/Posts a receipt of N\$ 1,200\.00 from Courtney Farrell to their account\./);
    // The question is not the agent's to answer.
    expect(agentBridge().snapshot().some((c) => c.label === "Allow")).toBe(false);
    await user.click(screen.getByRole("button", { name: "Do not allow" }));
    const done = await result;
    expect(done.ok).toBe(false);
    expect(onPost).not.toHaveBeenCalled();
});

test("the person allows it, and only then it runs", async () => {
    const user = userEvent.setup();
    const onPost = vi.fn();
    render(<Page onPost={onPost} onPrint={() => {}} />);
    const result = agentBridge().act({ steps: [{ ref: "Post receipt", action: "press" }] });
    await screen.findByRole("alertdialog", { name: "Allow the assistant to do this?" });
    expect(onPost).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Allow" }));
    expect((await result).ok).toBe(true);
    expect(onPost).toHaveBeenCalledOnce();
});

test("an unmarked button is pressed without asking", async () => {
    const onPrint = vi.fn();
    render(<Page onPost={() => {}} onPrint={onPrint} />);
    const result = await agentBridge().act({ steps: [{ ref: "Print", action: "press" }] });
    expect(result.ok).toBe(true);
    expect(onPrint).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alertdialog")).toBeNull();
});

test("with nobody on the page to ask, a marked step is refused", async () => {
    const onPost = vi.fn();
    render(
        <Button type="button" onClick={onPost} data-agent-confirm="Pays N$ 500.00 back to Courtney Farrell">
            Pay refund
        </Button>,
    );
    const result = await agentBridge().act({ steps: [{ ref: "Pay refund", action: "press" }] });
    expect(result.ok).toBe(false);
    expect(onPost).not.toHaveBeenCalled();
});
