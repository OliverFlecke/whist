import { cloudflare } from "@cloudflare/vite-plugin";
import vinext from "vinext";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
	plugins: [
		vinext(),
		cloudflare({
			viteEnvironment: {
				name: "rsc",
				childEnvironments: ["ssr"],
			},
		}),
	],
	test: {
		exclude: [...configDefaults.exclude, "e2e/**"],
	},
});
