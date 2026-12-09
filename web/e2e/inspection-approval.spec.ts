import { test, expect, signIn } from "./workshop";

/**
 * The customer's side of an inspection: the link they get on WhatsApp opens,
 * and the work they say yes to reaches the workshop.
 *
 * Opening the link marked the inspection "viewed" through the unscoped client.
 * Inspection is under row-level security, so that update matched no row and
 * threw: every approval link answered with a server error from the day RLS was
 * switched on. Nothing covered the page a customer actually sees.
 */
test("a customer opens their inspection link and approves the work", async ({ page, browser, workshop }) => {
    // The WhatsApp hand-off would leave the machine: stop it, and read the link the dialog keeps.
    await page.context().route(/wa\.me|whatsapp\.com/, (route) => route.abort());
    await signIn(page, workshop);

    await page.goto(`/${workshop.slug}/dashboard/transactions`);
    await page.getByRole("button", { name: "New job card" }).click();
    await page.waitForURL("**/documents/**");
    // Tap first, as a person would: WebKit's fill focuses a field without scrolling the page to it.
    const customer = page.getByPlaceholder("Name, mobile, email or plate…");
    await customer.click();
    await customer.fill("Anna");
    await page.getByRole("option", { name: /Shilongo, Anna/ }).first().click();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("button", { name: "Start inspection" })).toBeEnabled();

    await page.getByRole("button", { name: "Start inspection" }).click();
    await page.waitForURL("**/inspections/**");
    await page.getByRole("radiogroup", { name: "Front brake pads condition" }).getByRole("radio", { name: "Urgent" }).check();
    await page.getByRole("textbox", { name: "What you found — the customer reads this" }).first().fill("Pads at 2 mm");
    await page.getByRole("textbox", { name: "Cost to fix" }).first().fill("1450");
    await page.getByRole("button", { name: "Ready for the customer" }).click();
    await page.getByRole("button", { name: "Send anyway" }).click();
    await expect(page.getByRole("button", { name: "Finalise" })).toBeVisible();

    await page.getByRole("button", { name: /^Send/ }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: /^Send|^Open/ }).last().click();
    const handoff = await dialog.locator('a[href*="wa.me"]').first().getAttribute("href");
    const message = new URL(handoff ?? "").searchParams.get("text") ?? "";
    const link = message.match(/https?:\/\/\S*\/approve\/\S+/)?.[0];
    expect(link, `the message carries the approval link: ${message}`).toBeTruthy();

    // The customer, on their phone, signed in to nothing.
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const response = await phone.goto(new URL(link!).pathname);
    expect(response?.status(), "the approval page opens").toBe(200);
    await expect(phone.getByText("Pads at 2 mm")).toBeVisible();
    await phone.getByRole("button", { name: /^Do it/ }).first().click();
    // The tap shows at once; the line that follows is the workshop's confirmation that it was booked.
    await expect(phone.getByText("Approved — booked into the work")).toBeVisible();
    await phone.close();

    // Approved while the job card is still a draft, it goes straight onto it.
    await page.reload();
    await expect(page.getByText("On the job card").first()).toBeVisible();
});
