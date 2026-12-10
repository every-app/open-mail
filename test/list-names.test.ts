// Who a list row says a conversation is with: display names from the
// people's own mail (the listing's `names`), Gmail's way of shortening them,
// and the From-header parsing behind `names`.
import { describe, expect, it } from "vitest";
import { avatarPerson, participantsLabel } from "../app/components/list/participants";
import type { Email } from "../app/types";
import { displayNameOf, rowAddresses } from "../workers/everyapp/sender-names";

const SELF = "hello@example.com";
const row = (over: Partial<Email>): Email =>
	({ id: "1", subject: "s", sender: "hannah@brightside.example", recipient: SELF, date: "", read: true, starred: false, folder_id: "inbox", ...over }) as Email;
const names = { "hannah@brightside.example": "Hannah Okafor", "casey@agency.example": "Casey Brooks" };

describe("participantsLabel", () => {
	it("names one person in full, several by first name, and the mailbox as me", () => {
		expect(participantsLabel(row({ names }), SELF)).toBe("Hannah Okafor");
		expect(participantsLabel(row({ names, participants: `hannah@brightside.example,${SELF}` }), SELF)).toBe("Hannah, me");
		expect(participantsLabel(row({ names, participants: "casey@agency.example,hannah@brightside.example" }), SELF)).toBe("Casey, Hannah");
	});

	it("falls back to the local part when the row carries no name", () => {
		expect(participantsLabel(row({}), SELF)).toBe("hannah");
		expect(participantsLabel(row({ names, participants: "hannah@brightside.example,noreply@codehost.example" }), SELF)).toBe("Hannah, noreply");
	});

	it("names the recipients in Sent and Drafts", () => {
		expect(participantsLabel(row({ names, folder_id: "sent", sender: SELF, recipient: "hannah@brightside.example" }), SELF)).toBe("To: Hannah Okafor");
		expect(participantsLabel(row({ folder_id: "draft", sender: SELF, recipient: "" }), SELF)).toBe("No recipient yet");
	});

	it("picks the other person for the avatar, the mailbox only when it is alone", () => {
		expect(avatarPerson(row({ names, participants: `${SELF},hannah@brightside.example` }), SELF)).toEqual({
			sender: "hannah@brightside.example",
			name: "Hannah Okafor",
			self: false,
		});
		expect(avatarPerson(row({ folder_id: "draft", sender: SELF, recipient: "" }), SELF).self).toBe(true);
	});
});

describe("sender names", () => {
	const headers = (from: string) => JSON.stringify([{ key: "From", value: from }]);

	it("reads the display name from a From header for that address only", () => {
		expect(displayNameOf(headers('"Hannah Okafor" <Hannah@Brightside.example>'), "hannah@brightside.example")).toBe("Hannah Okafor");
		expect(displayNameOf(headers("Mallory <mallory@example.net>"), "hannah@brightside.example")).toBeNull();
		expect(displayNameOf(headers("hannah@brightside.example"), "hannah@brightside.example")).toBeNull();
		expect(displayNameOf(headers("<hannah@brightside.example>"), "hannah@brightside.example")).toBeNull();
		expect(displayNameOf("not json", "hannah@brightside.example")).toBeNull();
		expect(displayNameOf(null, "hannah@brightside.example")).toBeNull();
	});

	it("collects a row's addresses from sender, recipients and participants", () => {
		expect(
			rowAddresses({ sender: "A@x.example", recipient: "B <b@x.example>, c@x.example", cc: null, participants: "a@x.example,d@x.example" }),
		).toEqual(["a@x.example", "b@x.example", "c@x.example", "a@x.example", "d@x.example"]);
	});
});
