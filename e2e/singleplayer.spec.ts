import { expect, test } from "@playwright/test";

// Every enabled card button is a legal play for the viewer. Buttons are disabled on every other turn.
const LEGAL_CARD = 'button:enabled:has([role="img"])';

test("singleplayer plays a full hand and starts the next one", async ({
	page,
}) => {
	test.setTimeout(90_000);

	await page.goto("/");
	await page.getByRole("button", { name: "Start" }).click();

	const handCards = page.locator('div[data-position="bottom"] button');
	// The starter spinner and the deal animation run first, so allow longer than the default 5s.
	await expect(handCards.first()).toBeVisible({ timeout: 15_000 });
	const cardsDealt = await handCards.count();
	expect(cardsDealt).toBeGreaterThan(0);

	const handOver = page.getByRole("heading", { name: "Hand over" });
	const legal = page.locator(LEGAL_CARD);
	for (;;) {
		await expect(legal.first().or(handOver)).toBeVisible({ timeout: 30_000 });
		if (await handOver.isVisible()) break;
		await legal.first().click();
	}

	await page.getByRole("button", { name: "Next hand" }).click();
	await expect(handOver).toBeHidden();
	await expect(handCards).toHaveCount(cardsDealt);
});
