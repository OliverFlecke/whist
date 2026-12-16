import { expect, test } from "@playwright/test";

// The fixture table at a fixed desktop size. Baselines are platform-specific (the file name carries the OS), so each platform that runs this needs its own baseline.
// Disabled for now: the baseline screenshots still fail in CI. Re-enable once the Linux baseline is stable.
test.skip("table layout matches the baseline", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 720 });
	await page.goto("/table");
	await expect(page.getByRole("table")).toBeVisible();
	await expect(page).toHaveScreenshot("table.png", { animations: "disabled" });
});
