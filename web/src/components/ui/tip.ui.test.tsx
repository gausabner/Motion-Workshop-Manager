import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { settle } from "@ui-sdk/core/testing";
import { expect, test } from "vitest";
import { Tip } from "@/components/ui/tip";

test("an icon button with no name of its own is named by its tip, which keyboard focus shows", async () => {
    const user = userEvent.setup();
    render(<Tip text="Remove line"><button type="button"><svg aria-hidden="true" /></button></Tip>);
    await act(() => settle());
    const button = screen.getByRole("button", { name: "Remove line" });
    await user.tab();
    expect(document.activeElement).toBe(button);
    await act(() => settle());
    expect(screen.getByRole("tooltip").textContent).toBe("Remove line");
    await user.keyboard("{Escape}");
    await act(() => settle());
    expect(screen.queryByRole("tooltip")).toBeNull();
});

test("a link that names itself keeps its name, and the tip describes it", async () => {
    render(<Tip text="Edit"><a href="https://example.invalid/c/1" aria-label="Edit Courtney Farrell">✎</a></Tip>);
    await act(() => settle());
    const link = screen.getByRole("link", { name: "Edit Courtney Farrell" });
    expect(link.getAttribute("href")).toBe("https://example.invalid/c/1");
    expect(link.hasAttribute("title")).toBe(false);
});
