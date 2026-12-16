// Avatar text for a player name, e.g. "Ada Lovelace" -> "AL", "bot" -> "B". Pure, no React.

export function initials(name: string): string {
	return name
		.split(/\s+/)
		.filter((word) => word !== "")
		.slice(0, 2)
		.map((word) => word.charAt(0).toUpperCase())
		.join("");
}
