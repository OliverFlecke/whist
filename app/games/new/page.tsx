"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { BotPlan } from "../../../src/bots.js";
import type { PresetName } from "../../../src/types.js";
import { NewGame } from "../../../src/ui/NewGame.js";

// Creates a room with the chosen preset, then opens its lobby at the code the server returns.
export default function NewGamePage() {
	const router = useRouter();
	const [error, setError] = useState<string | null>(null);

	const create = async (preset: PresetName, bots: BotPlan) => {
		const res = await fetch("/api/games", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ preset, bots }),
		});
		const body: unknown = await res.json().catch(() => null);
		const code =
			typeof body === "object" && body !== null && "code" in body
				? body.code
				: null;
		if (!res.ok || typeof code !== "string") {
			setError("Could not create the room.");
			return;
		}
		router.push(`/games/${code}`);
	};

	return (
		<main>
			<NewGame onStart={(preset, bots) => void create(preset, bots)} />
			{error === null ? null : <p role="alert">{error}</p>}
		</main>
	);
}
