import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getOrCreateToken } from "../../src/multiplayer/token.js";

const UUID_PATTERN =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Node has no sessionStorage, so back it with a Map for the duration of each test.
let store: Map<string, string>;

beforeEach(() => {
	store = new Map();
	vi.stubGlobal("sessionStorage", {
		getItem: (key: string) => store.get(key) ?? null,
		setItem: (key: string, value: string) => {
			store.set(key, value);
		},
	});
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("getOrCreateToken", () => {
	it("creates a UUID for a room and stores it under the room's key", () => {
		const token = getOrCreateToken("ABCD");
		expect(token).toMatch(UUID_PATTERN);
		expect(store.get("whist:token:ABCD")).toBe(token);
	});

	it("returns the same token on later calls for the same room", () => {
		const first = getOrCreateToken("ABCD");
		expect(getOrCreateToken("ABCD")).toBe(first);
	});

	it("gives each room its own token", () => {
		expect(getOrCreateToken("ABCD")).not.toBe(getOrCreateToken("EFGH"));
	});

	it("returns a token that is already stored without replacing it", () => {
		store.set("whist:token:ABCD", "existing-token");
		expect(getOrCreateToken("ABCD")).toBe("existing-token");
		expect(store.get("whist:token:ABCD")).toBe("existing-token");
	});
});
