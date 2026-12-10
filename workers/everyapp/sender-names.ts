// Display names for a listing's rows. Mail is stored with bare addresses
// (`sender`, `recipient`, `participants`); the name a person writes under
// ("Hannah Okafor") is only in each message's stored From header. The list
// shows names, as the conversation does (app/lib/utils.ts senderPerson()).

/** Every address in a row's sender, recipients and participants, lowercased. */
export function rowAddresses(row: {
	sender?: string | null;
	recipient?: string | null;
	cc?: string | null;
	participants?: string | null;
}): string[] {
	return [row.sender, row.recipient, row.cc, row.participants]
		.flatMap((list) => (list ?? "").split(","))
		.map((part) => (part.match(/<([^>]+)>/)?.[1] ?? part).trim().toLowerCase())
		.filter(Boolean);
}

/**
 * The display name in a stored From header, when the header is for `address`
 * and carries a name of its own (not the address again).
 */
export function displayNameOf(rawHeaders: string | null | undefined, address: string): string | null {
	if (!rawHeaders) return null;
	try {
		const headers = JSON.parse(rawHeaders) as { key?: string; value?: string }[];
		const from = Array.isArray(headers) ? headers.find((h) => h?.key?.toLowerCase() === "from")?.value : undefined;
		const match = from?.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
		if (!match) return null;
		const name = match[1]!.trim();
		const addr = match[2]!.trim().toLowerCase();
		if (!name || addr !== address.toLowerCase() || name.toLowerCase() === addr) return null;
		return name;
	} catch {
		return null;
	}
}
