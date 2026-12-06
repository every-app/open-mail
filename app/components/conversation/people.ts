import { splitEmailList } from "~/lib/utils";
import type { LabelColor } from "~/types";

/** A mail address as headers carry it: `Name <addr>` or a bare `addr`. */
export interface Person {
	/** The display name, or the address when there is none. */
	name: string;
	address: string;
	/** Whether `name` is a real display name (not the address again). */
	hasName: boolean;
}

const ENCODED_WORD = /=\?([^?\s]+)\?([bq])\?([^?\s]*)\?=/gi;

/**
 * Decodes RFC 2047 encoded-words (`=?UTF-8?Q?Vin=C3=ADcius?=`), the form
 * clients such as Gmail give a display name with non-ASCII letters. Whitespace
 * between two adjacent encoded-words is dropped, as the RFC says. Anything that
 * doesn't decode is left as it came.
 */
export function decodeMimeWords(value: string): string {
	if (!value.includes("=?")) return value;
	return value
		.replace(/(=\?[^?\s]+\?[bq]\?[^?\s]*\?=)\s+(?==\?[^?\s]+\?[bq]\?[^?\s]*\?=)/gi, "$1")
		.replace(ENCODED_WORD, (word, charset: string, encoding: string, text: string) => {
			try {
				let bytes: Uint8Array;
				if (encoding.toLowerCase() === "b") {
					const binary = atob(text);
					bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
				} else {
					const out: number[] = [];
					for (let i = 0; i < text.length; i++) {
						const ch = text[i];
						if (ch === "_") out.push(0x20);
						else if (ch === "=" && /^[0-9a-f]{2}$/i.test(text.slice(i + 1, i + 3))) {
							out.push(parseInt(text.slice(i + 1, i + 3), 16));
							i += 2;
						} else out.push(ch.charCodeAt(0));
					}
					bytes = Uint8Array.from(out);
				}
				return new TextDecoder(charset.split("*")[0], { fatal: true }).decode(bytes);
			} catch {
				return word;
			}
		});
}

export function parsePerson(raw: string): Person {
	const trimmed = raw.trim();
	const match = trimmed.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
	if (match) {
		const name = decodeMimeWords(match[1].trim()).trim();
		const address = match[2].trim();
		return { name: name || address, address, hasName: Boolean(name) };
	}
	return { name: trimmed, address: trimmed, hasName: false };
}

export function isSelf(raw: string, selfAddress?: string): boolean {
	if (!selfAddress) return false;
	return parsePerson(raw).address.toLowerCase() === selfAddress.toLowerCase();
}

/** "to me", "to me, Sam", "to sam@x.com": Gmail's short recipient line. */
export function shortRecipients(recipient: string | undefined, cc: string | undefined, selfAddress?: string): string {
	const all = [...splitEmailList(recipient), ...splitEmailList(cc)];
	if (all.length === 0) return "";
	const names = all.map((raw) => (isSelf(raw, selfAddress) ? "me" : shortName(raw)));
	// "me" first, like Gmail.
	names.sort((a, b) => (a === "me" ? -1 : b === "me" ? 1 : 0));
	return `to ${names.join(", ")}`;
}

/** A first name for a display name, the local part for a bare address. */
function shortName(raw: string): string {
	const person = parsePerson(raw);
	if (person.hasName) return person.name.split(/\s+/)[0];
	return person.address.split("@")[0] || person.address;
}

const AVATAR_COLORS: LabelColor[] = ["sky", "violet", "emerald", "amber", "rose", "fuchsia", "lime", "slate"];

/** A stable tag-chip tone for an address, so a sender keeps one color across the thread. */
export function avatarColor(address: string): LabelColor {
	let hash = 0;
	for (const ch of address.toLowerCase()) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
	return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function initialOf(person: Person): string {
	const source = person.hasName ? person.name : person.address;
	return (source.match(/[a-z0-9]/i)?.[0] ?? "?").toUpperCase();
}

/** "2 hours ago", "3 days ago": the date tooltip. */
export function relativeTime(dateStr: string, now = Date.now()): string {
	const then = new Date(dateStr).getTime();
	if (Number.isNaN(then)) return "";
	const seconds = Math.round((then - now) / 1000);
	const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
	const units: [Intl.RelativeTimeFormatUnit, number][] = [
		["year", 31_536_000],
		["month", 2_592_000],
		["week", 604_800],
		["day", 86_400],
		["hour", 3_600],
		["minute", 60],
	];
	for (const [unit, size] of units) {
		if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
	}
	return "just now";
}

/**
 * The sender with their display name. Inbound mail stores only the bare
 * address in `sender`; the name ("Tom Becker") is in the stored From header.
 */
export function senderPerson(email: { sender: string; raw_headers?: string | null }): Person {
	const bare = parsePerson(email.sender);
	if (bare.hasName || !email.raw_headers) return bare;
	try {
		const headers = JSON.parse(email.raw_headers) as { key?: string; value?: string }[];
		const from = Array.isArray(headers) ? headers.find((h) => h?.key?.toLowerCase() === "from")?.value : undefined;
		if (!from) return bare;
		const person = parsePerson(from);
		if (person.hasName && person.address.toLowerCase() === bare.address.toLowerCase()) return person;
	} catch {}
	return bare;
}
