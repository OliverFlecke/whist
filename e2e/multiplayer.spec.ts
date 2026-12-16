import { expect, type Locator, type Page, test } from "@playwright/test";

// Every enabled card button is a legal play for the seat that holds it. Buttons are disabled on every other turn.
const LEGAL_CARD = 'button:enabled:has([role="img"])';

// The room code is the last path segment of /games/CODE.
const roomCode = (page: Page): string => {
	const code = new URL(page.url()).pathname.split("/").at(-1);
	if (!code) throw new Error(`no room code in ${page.url()}`);
	return code;
};

// Joins the lobby as `name`. The seat list shows the name once the server has seated the player.
async function join(page: Page, name: string): Promise<void> {
	await page.getByLabel("Your name").fill(name);
	await page.getByRole("button", { name: "Join" }).click();
	await expect(page.getByText(`${name} (you)`)).toBeVisible();
}

// Resolves with the first page that has a legal card to play.
async function firstWithLegalCard(pages: readonly Page[]): Promise<Page> {
	return Promise.race(
		pages.map(async (page) => {
			await page.locator(LEGAL_CARD).first().waitFor({ timeout: 30_000 });
			return page;
		}),
	);
}

const handCards = (page: Page): Locator =>
	page.locator('div[data-position="bottom"] button');

test("two players join, the host starts with bots, and a card is played", async ({
	browser,
}) => {
	test.setTimeout(90_000);

	// Separate contexts, so each player has its own sessionStorage token and seat.
	const hostContext = await browser.newContext();
	const guestContext = await browser.newContext();
	try {
		const host = await hostContext.newPage();
		const guest = await guestContext.newPage();

		await host.goto("/games/new");
		await host.getByRole("radio", { name: "Modern short whist" }).check();
		await host.getByRole("button", { name: "Start" }).click();
		await expect(host).toHaveURL(/\/games\/[A-Z0-9]{4}$/);
		const code = roomCode(host);

		await join(host, "Ada");

		await guest.goto(`/games/${code}`);
		await join(guest, "Ben");
		await expect(host.getByText("Ben")).toBeVisible();

		await host.getByRole("button", { name: "Start" }).click();
		await expect(handCards(host).first()).toBeVisible();
		await expect(handCards(guest).first()).toBeVisible();

		const mover = await firstWithLegalCard([host, guest]);
		const before = await handCards(mover).count();
		await mover.locator(LEGAL_CARD).first().click();
		await expect(handCards(mover)).toHaveCount(before - 1);
	} finally {
		await hostContext.close();
		await guestContext.close();
	}
});
