// Same alphabet as balut, without I, L, O, 0, 1 so codes are easy to read out loud.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 4;
const CODE_RE = new RegExp(`^[${ALPHABET}]{${CODE_LENGTH}}$`);
// Largest multiple of the alphabet size that fits in a byte. Bytes at or above it are rejected so every character is equally likely.
const UNBIASED_LIMIT = 256 - (256 % ALPHABET.length);

export function newRoomCode(): string {
	let code = "";
	while (code.length < CODE_LENGTH) {
		for (const byte of crypto.getRandomValues(new Uint8Array(CODE_LENGTH))) {
			if (byte < UNBIASED_LIMIT && code.length < CODE_LENGTH) {
				code += ALPHABET.charAt(byte % ALPHABET.length);
			}
		}
	}
	return code;
}

export function isRoomCode(code: string): boolean {
	return CODE_RE.test(code);
}
