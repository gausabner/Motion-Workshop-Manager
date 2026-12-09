import { test, expect, signIn } from "./workshop";

/**
 * The calendar behind every date field. jsdom has no layout, so only a real
 * browser sees whether the month is laid out as a month: a style on the day
 * cell once turned the table into one long column of days that ran off the top
 * of the screen, and every unit test still passed.
 */
test("the calendar opens as a month of weeks, on screen, and a day picked lands in the field day first", async ({ page, workshop }) => {
    await signIn(page, workshop);
    await page.goto(`/${workshop.slug}/dashboard/vehicles/new`);

    const field = page.getByLabel("Licence disc expires");
    await page.getByRole("button", { name: "Choose from a calendar" }).first().click();
    const grid = page.getByRole("grid");
    await expect(grid).toBeVisible();

    const days = grid.getByRole("gridcell");
    const first = await days.nth(0).boundingBox();
    const seventh = await days.nth(6).boundingBox();
    const eighth = await days.nth(7).boundingBox();
    expect(first && seventh && eighth).toBeTruthy();
    // A week is one row, and the next week starts below it.
    expect(Math.abs(seventh!.y - first!.y)).toBeLessThan(2);
    expect(seventh!.x).toBeGreaterThan(first!.x);
    expect(eighth!.y).toBeGreaterThan(first!.y + 10);

    const box = await grid.boundingBox();
    const viewport = page.viewportSize()!;
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);

    await days.filter({ hasText: /^15$/ }).first().click();
    await expect(grid).toBeHidden();
    await expect(field).toHaveValue(/^15\/\d{2}\/\d{4}$/);
});
