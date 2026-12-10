// The mailbox opened last, so the mailboxes page's sidebar shows it (as
// OpenSEO's remembers the last project). Per browser; never required.
const KEY = "openmail:last-mailbox";

export function rememberMailbox(email: string) {
	try {
		localStorage.setItem(KEY, email);
	} catch {
		// Private mode or blocked storage: nothing to remember.
	}
}

export function lastMailbox(): string | null {
	try {
		return localStorage.getItem(KEY);
	} catch {
		return null;
	}
}
