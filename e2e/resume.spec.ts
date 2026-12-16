import { expect, test } from "@playwright/test";

test("a refresh resumes the singleplayer game with the same hand", async ({
	page,
}) => {
	await page.goto("/");
	await page.getByRole("button", { name: "Start" }).click();

	const hand = page.locator('div[data-position="bottom"] [role="img"]');
	const handLabels = () =>
		hand.evaluateAll((els) => els.map((el) => el.getAttribute("aria-label")));
	// The spinner and the deal run first; wait for the dealt hand.
	await expect(hand.first()).toBeVisible({ timeout: 15_000 });
	const before = await handLabels();
	expect(before).toHaveLength(13);

	await page.reload();
	await expect(hand.first()).toBeVisible({ timeout: 15_000 });
	expect(await handLabels()).toEqual(before);
	// Restoring skips the starter spinner, so the New game picker never shows.
	await expect(page.getByRole("button", { name: "Start" })).toHaveCount(0);
});
