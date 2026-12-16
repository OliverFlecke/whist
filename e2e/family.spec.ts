import { expect, test } from "@playwright/test";

test("a family game runs the bidding round and then play", async ({ page }) => {
	test.setTimeout(90_000);
	await page.goto("/");
	await page.getByText("Family rules", { exact: true }).click();
	await page.getByRole("button", { name: "Start" }).click();

	// Pass on our turns and pick a suit when we win the bid, until the trump is set.
	const trump = page.getByText(/^Trump: /);
	const pass = page.getByRole("button", { name: "Pass" });
	const suit = page.getByRole("button", {
		name: /\b(spades|hearts|diamonds|clubs)\b/,
	});
	for (let i = 0; i < 60 && !(await trump.isVisible()); i++) {
		if (await pass.isVisible())
			await pass.click({ timeout: 2_000 }).catch(() => {});
		else if (await suit.first().isVisible())
			await suit
				.first()
				.click({ timeout: 2_000 })
				.catch(() => {});
		await page.waitForTimeout(500);
	}
	await expect(trump).toBeVisible({ timeout: 30_000 });
});
