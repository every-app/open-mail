// What a conversation shows: the sender's display name from the stored From
// header, and a quoted reply that reads as text (entities decoded once).
import { describe, expect, it } from "vitest";
import { senderPerson } from "../app/components/conversation/people";
import { buildQuotedReplyBlock } from "../app/lib/utils";

const headers = (from: string) => JSON.stringify([{ key: "from", value: from }, { key: "to", value: "box@example.org" }]);

describe("senderPerson", () => {
	it("takes the display name from the From header when sender is a bare address", () => {
		expect(senderPerson({ sender: "tom@filtercoffee.example", raw_headers: headers("Tom Becker <tom@filtercoffee.example>") })).toEqual({
			name: "Tom Becker",
			address: "tom@filtercoffee.example",
			hasName: true,
		});
	});

	it("keeps the bare address when the header names someone else, has no name, or is missing", () => {
		const bare = { name: "tom@filtercoffee.example", address: "tom@filtercoffee.example", hasName: false };
		expect(senderPerson({ sender: "tom@filtercoffee.example", raw_headers: headers("Mallory <mallory@example.net>") })).toEqual(bare);
		expect(senderPerson({ sender: "tom@filtercoffee.example", raw_headers: headers("tom@filtercoffee.example") })).toEqual(bare);
		expect(senderPerson({ sender: "tom@filtercoffee.example", raw_headers: null })).toEqual(bare);
		expect(senderPerson({ sender: "tom@filtercoffee.example", raw_headers: "not json" })).toEqual(bare);
	});

	it("decodes an RFC 2047 encoded display name", () => {
		expect(senderPerson({ sender: "marcos@example.com", raw_headers: headers("=?UTF-8?Q?Marcos_Vin=C3=ADcius_Lino?= <marcos@example.com>") })).toEqual({
			name: "Marcos Vinícius Lino",
			address: "marcos@example.com",
			hasName: true,
		});
		expect(senderPerson({ sender: "jose@example.com", raw_headers: headers("=?utf-8?B?Sm9zw6kgQ29uY2Vpw6fDo28=?= <jose@example.com>") }).name).toBe("José Conceição");
		expect(senderPerson({ sender: "ana@example.com", raw_headers: headers("=?UTF-8?Q?Ana_Mar=C3=AD?= =?UTF-8?Q?a_Souza?= <ana@example.com>") }).name).toBe("Ana María Souza");
		expect(senderPerson({ sender: "x@example.com", raw_headers: headers("=?ISO-8859-1?Q?Jo=E3o?= <x@example.com>") }).name).toBe("João");
	});

	it("leaves a malformed encoded-word as it came", () => {
		expect(senderPerson({ sender: "x@example.com", raw_headers: headers("=?no-such-charset?Q?abc?= <x@example.com>") }).name).toBe("=?no-such-charset?Q?abc?=");
	});

	it("leaves a sender that already carries a name alone", () => {
		expect(senderPerson({ sender: "Priya Raman <priya@example.org>" }).name).toBe("Priya Raman");
	});
});

describe("buildQuotedReplyBlock", () => {
	it("decodes entities before escaping, so an apostrophe isn't shown as &#39;", () => {
		const block = buildQuotedReplyBlock("2026-10-31T03:11:00Z", "a@example.org", "<p>Filter Coffee Review&#39;s guides &amp; more</p>");
		expect(block).toContain("Filter Coffee Review&#39;s guides &amp; more");
		expect(block).not.toContain("&amp;#39;");
	});

	it("keeps paragraph breaks and still escapes markup", () => {
		const block = buildQuotedReplyBlock(undefined, "a@example.org", "<p>One</p><p>Two &lt;script&gt;</p>");
		expect(block).toContain("One<br><br>Two &lt;script&gt;");
		expect(block).not.toContain("<script>");
	});
});
