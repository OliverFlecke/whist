"use client";

import { useRouter } from "next/navigation";
import { useEffect, useReducer, useState } from "react";
import { connectRoom, type RoomConnection } from "../multiplayer/client.js";
import {
	initialMultiplayerState,
	multiplayerReducer,
	waitingFor,
} from "../multiplayer/reducer.js";
import { getOrCreateToken } from "../multiplayer/token.js";
import type { Seat } from "../types.js";
import type { LobbySeat } from "../worker/protocol.js";
import { Bidding } from "./Bidding.js";
import { Button } from "./Button.js";
import { HandEnd } from "./HandEnd.js";
import { LiveRegion } from "./LiveRegion.js";
import { Table } from "./Table.js";
import { useAnnouncements } from "./useAnnouncements.js";

const SEATS: readonly Seat[] = [0, 1, 2, 3];

const seatLabel = (seat: LobbySeat | null): string =>
	seat === null ? "Empty" : seat.isBot ? "Bot" : seat.name;

// The room page. Asks for a name, joins over the socket, lists the seats until the host starts, then shows the table.
export function GameLobby({ code }: { code: string }) {
	const router = useRouter();
	const [state, dispatch] = useReducer(
		multiplayerReducer,
		undefined,
		initialMultiplayerState,
	);
	const [name, setName] = useState("");
	const [connection, setConnection] = useState<RoomConnection | null>(null);
	const messages = useAnnouncements(state.view);

	useEffect(() => () => connection?.close(), [connection]);

	if (connection === null) {
		return (
			<main>
				<form
					onSubmit={(event) => {
						event.preventDefault();
						setConnection(
							connectRoom({
								code,
								name: name.trim(),
								token: getOrCreateToken(code),
								dispatch,
							}),
						);
					}}
				>
					<label>
						Your name
						<input
							value={name}
							maxLength={20}
							onChange={(event) => setName(event.target.value)}
						/>
					</label>
					<Button type="submit" disabled={name.trim() === ""}>
						Join
					</Button>
				</form>
			</main>
		);
	}

	const { lobby, view, seat, error } = state;
	const alert = error === null ? null : <p role="alert">{error}</p>;

	if (lobby?.started && view) {
		const waiting = waitingFor(lobby, view.turn);
		return (
			<>
				{waiting !== null && <p role="status">Waiting for {waiting}</p>}
				<Table
					view={view}
					onPlay={(card) => connection.send({ type: "play", card })}
				/>
				<Bidding
					view={view}
					onBid={(tricks) => connection.send({ type: "bid", tricks })}
					onPass={() => connection.send({ type: "pass" })}
					onTrump={(suit) => connection.send({ type: "chooseTrump", suit })}
				/>
				<HandEnd
					view={view}
					onNextHand={() => connection.send({ type: "next" })}
					onNewGame={() => router.push("/games/new")}
					onEndGame={
						lobby.endable
							? () => connection.send({ type: "endGame" })
							: undefined
					}
				/>
				<LiveRegion messages={messages} />
				{alert}
			</>
		);
	}

	return (
		<main>
			<p>Room code: {code}</p>
			<p>Share this link: {window.location.href}</p>
			{lobby === null ? (
				<p>Connecting…</p>
			) : (
				<ol>
					{SEATS.map((s) => (
						<li key={s}>
							{seatLabel(lobby.seats[s])}
							{s === seat ? " (you)" : ""}
						</li>
					))}
				</ol>
			)}
			{seat !== null && lobby?.host === seat && (
				<Button onClick={() => connection.send({ type: "start" })}>
					Start
				</Button>
			)}
			{alert}
		</main>
	);
}
