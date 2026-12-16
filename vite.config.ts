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
	server: {
		allowedHosts: ["calix.taild9bf49.ts.net"],
	},
	test: {
		exclude: [...configDefaults.exclude, "e2e/**"],
	},
});
