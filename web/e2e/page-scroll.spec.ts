import { test, expect, signIn } from "./workshop";

/**
 * The app scrolls inside its own area; the browser page under it should never
 * scroll. Hidden select fields and sr-only labels are absolutely positioned,
 * and with nothing positioned above them they escaped that area and stretched
 * the page: a new customer on a phone scrolled 1,663px past the end of the app
 * into blank space.
 */
test("the browser page never scrolls past the app, on long forms", async ({ page, workshop }) => {
    await signIn(page, workshop);
    const T = `/${workshop.slug}/dashboard`;
    await page.goto(`${T}/transactions`);
    await page.getByRole("button", { name: "New job card" }).click();
    await page.waitForURL("**/documents/**");
    const jobCard = new URL(page.url()).pathname;

    for (const path of [jobCard, `${T}/customers/new`, `${T}/vehicles/new`, `${T}/settings/users`]) {
        await page.goto(path, { waitUntil: "networkidle" });
        await page.evaluate(() => { const main = document.getElementById("main"); if (main) main.scrollTop = main.scrollHeight; });
        const overflow = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
        expect(overflow, `${path} lets the page scroll ${overflow}px past the app`).toBeLessThanOrEqual(1);
    }
});
