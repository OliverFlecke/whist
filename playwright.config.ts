import { defineConfig, devices } from "@playwright/test";

// The e2e suite runs against the production build served by `vite preview` (workerd), so Durable Objects behave as they do when deployed.
const PORT = 4173;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
	testDir: "e2e",
	retries: process.env.CI ? 2 : 0,
	use: {
		baseURL,
		trace: "on-first-retry",
	},
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
	webServer: {
		command: `pnpm build && pnpm start --port ${PORT} --strictPort`,
		url: baseURL,
		reuseExistingServer: !process.env.CI,
		timeout: 180_000,
	},
});
