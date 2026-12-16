import { expect, test } from "@playwright/test";

test("leaving a game with New game returns to the picker", async ({ page }) => {
	await page.goto("/");
	await page.getByRole("button", { name: "Start" }).click();
	const hand = page.locator('div[data-position="bottom"] [role="img"]');
	await expect(hand.first()).toBeVisible({ timeout: 15_000 });

	page.once("dialog", (dialog) => void dialog.accept());
	await page.getByRole("button", { name: "New game" }).click();
	await expect(page.getByRole("button", { name: "Start" })).toBeVisible();

	// A reload stays on the picker: the leave cleared the saved game.
	await page.reload();
	await expect(page.getByRole("button", { name: "Start" })).toBeVisible();
});
