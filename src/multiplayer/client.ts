// One WebSocket to a GameRoom. Joins on every open, forwards parsed server frames to dispatch, and reconnects with backoff until close().
import type { ClientMessage } from "../worker/protocol.js";
import {
	type MultiplayerAction,
	nextDelay,
	parseServerFrame,
} from "./reducer.js";

export type RoomConnection = {
	send(message: ClientMessage): void;
	close(): void;
};

export function connectRoom({
	code,
	name,
	token,
	dispatch,
}: {
	code: string;
	name: string;
	token: string;
	dispatch: (action: MultiplayerAction) => void;
}): RoomConnection {
	let socket: WebSocket | null = null;
	let attempt = 0;
	let stopped = false;
	let timer: ReturnType<typeof setTimeout> | undefined;

	const open = () => {
		const ws = new WebSocket(socketUrl(code));
		socket = ws;
		ws.onopen = () => {
			attempt = 0;
			dispatch({ type: "opened" });
			const join: ClientMessage = { type: "join", name, token };
			ws.send(JSON.stringify(join));
		};
		ws.onmessage = (event) => {
			const message = parseServerFrame(event.data);
			if (message) dispatch({ type: "message", message });
		};
		ws.onclose = () => {
			dispatch({ type: "closed" });
			if (stopped) return;
			timer = setTimeout(open, nextDelay(attempt));
			attempt += 1;
		};
	};
	open();

	return {
		send(message) {
			const ws = socket;
			if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message));
		},
		close() {
			stopped = true;
			clearTimeout(timer);
			socket?.close();
		},
	};
}

function socketUrl(code: string): string {
	const { protocol, host } = window.location;
	return `${protocol === "https:" ? "wss" : "ws"}://${host}/api/games/${code}/ws`;
}
