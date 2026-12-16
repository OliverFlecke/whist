import { GameLobby } from "../../../src/ui/GameLobby.js";

export default async function GamePage({
	params,
}: {
	params: Promise<{ code: string }>;
}) {
	const { code } = await params;
	return <GameLobby code={code} />;
}
