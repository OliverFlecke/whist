// The per-room token that keys a seat. It lives in sessionStorage: a refresh in the same tab keeps it, and a new tab gets its own seat.
export function getOrCreateToken(code: string): string {
	const key = `whist:token:${code}`;
	const stored = sessionStorage.getItem(key);
	if (stored) return stored;
	const token = crypto.randomUUID();
	sessionStorage.setItem(key, token);
	return token;
}
