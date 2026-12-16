import handler from "vinext/server/fetch-handler";

// The Durable Object class must be exported from the Worker's main module.
export { GameRoom } from "./GameRoom.js";

export default handler;
