import { Folders } from "shared/folders";
import type { Email } from "~/types";

/** A list row's conversation: unread when any message in it is. */
export function isUnread(email: Email): boolean {
	if (email.thread_unread_count !== undefined) return email.thread_unread_count > 0;
	return !email.read;
}

/** One person in a row: the mailbox itself, or someone with a display name or only an address. */
interface Who {
	address: string;
	self: boolean;
	/** The display name from their mail ("Hannah Okafor"), when the row carries one. */
	name?: string;
}

function people(addresses: string, email: Email, selfAddress: string): Who[] {
	const seen = new Set<string>();
	return addresses
		.split(",")
		.map((p) => (p.match(/<([^>]+)>/)?.[1] ?? p).trim().toLowerCase())
		.filter((address) => address && !seen.has(address) && seen.add(address))
		.map((address) => ({ address, self: address === selfAddress, name: email.names?.[address] }));
}

/**
 * How Gmail names people in a row: someone alone by their full name, several
 * by first names; the mailbox's own address is "me"; an address without a
 * name by its local part.
 */
function label(list: Who[]): string {
	const alone = list.length === 1;
	const names = list
		.map((who) => {
			if (who.self) return "me";
			if (!who.name) return who.address.split("@")[0]!;
			return alone ? who.name : who.name.split(/\s+/)[0]!;
		})
		.filter((name, i, all) => all.indexOf(name) === i);
	return names.length <= 3 ? names.join(", ") : `${names.slice(0, 2).join(", ")} +${names.length - 2}`;
}

/** Sent and Drafts rows name the recipients, as Gmail does: there the sender is always the mailbox. */
export function namesRecipients(email: Email): boolean {
	return email.folder_id === Folders.SENT || email.folder_id === Folders.DRAFT;
}

/** The people the row is about: the recipients in Sent and Drafts, else everyone who wrote in the conversation. */
function rowPeople(email: Email, selfAddress: string): { to: boolean; list: Who[] } {
	const self = selfAddress.toLowerCase();
	if (namesRecipients(email)) {
		const to = people(email.recipient || "", email, self);
		if (to.length > 0) return { to: true, list: to };
	}
	return { to: false, list: people(email.participants || email.sender || "", email, self) };
}

/**
 * The row's first column: who the conversation is with. "me" stands for the
 * mailbox's own address; Sent and Drafts show "To: …".
 */
export function participantsLabel(email: Email, selfAddress: string): string {
	const { to, list } = rowPeople(email, selfAddress);
	// A draft nobody is addressed to yet: say so, not "me" (its sender).
	if (!to && email.folder_id === Folders.DRAFT) return "No recipient yet";
	if (list.length === 0) return "(unknown sender)";
	return to ? `To: ${label(list)}` : label(list);
}

/** The addresses behind a row's names, for the hover on them. */
export function rowAddresses(email: Email, selfAddress: string): string[] {
	return rowPeople(email, selfAddress).list.map((who) => who.address);
}

/**
 * Whose avatar the mobile row shows: the first person who isn't the mailbox,
 * as `Name <address>` for SenderAvatar; the mailbox itself when it is alone.
 */
export function avatarPerson(email: Email, selfAddress: string): { sender: string; name?: string; self: boolean } {
	const { list } = rowPeople(email, selfAddress);
	const who = list.find((w) => !w.self) ?? list[0];
	if (!who) return { sender: "?", self: false };
	return { sender: who.address, name: who.name, self: who.self };
}
