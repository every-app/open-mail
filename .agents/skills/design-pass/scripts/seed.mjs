#!/usr/bin/env node
// Made-up mail for design work, under `pnpm everyapp dev`. Never real mail:
// every person, company and address here is invented (.example domains).
//
//   node .agents/skills/design-pass/scripts/seed.mjs <gateway port> <app port> [domain]
//
// <app port> is the "App port" line `everyapp dev` prints (the internal Vite
// port that takes inbound mail). The domain must be in EVERYAPP_EMAIL_SENDERS
// in .dev.vars (`EVERYAPP_EMAIL_SENDERS=*@northwind.example`), or creating
// the mailboxes is refused; add EMAIL_FROM=hello@<domain> for "ready".
//
// It makes three mailboxes:
//   hello@<domain>    the main one: ~25 conversations over three weeks, read
//                     and unread, starred, a three-message thread, an
//                     attachment, a very long subject, sent mail, drafts (a
//                     reply waiting in a thread, one with no recipient),
//                     labels (one nested), a custom folder, archive, trash
//   support@<domain>  a long name and three conversations
//   billing@<domain>  empty: the first-run inbox
// Run it once per fresh dev state (`rm -rf .cloudflare/state` resets it).
import { request } from "node:http";

const [gwPort, appPort, domain = "northwind.example"] = process.argv.slice(2);
if (!gwPort || !appPort) {
  console.error("usage: seed.mjs <gateway port> <app port> [domain]");
  process.exit(1);
}
const HOST = `openmail.localhost:${gwPort}`;
const MAIN = `hello@${domain}`;
const SUPPORT = `support@${domain}`;
const BILLING = `billing@${domain}`;

function http(port, host, method, path, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = request(
      { host: "127.0.0.1", port, method, path, headers: { host, ...headers } },
      (res) => {
        let data = "";
        res.on("data", (c) => (data += c));
        res.on("end", () => resolve({ status: res.statusCode, body: data }));
      },
    );
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

async function api(method, path, body) {
  const res = await http(
    gwPort,
    HOST,
    method,
    `/api/v1${path}`,
    body ? JSON.stringify(body) : undefined,
    { "content-type": "application/json", origin: `http://${HOST}` },
  );
  if (res.status >= 300 && res.status !== 409)
    console.log(`  ${method} ${path}: ${res.status} ${res.body.slice(0, 160)}`);
  try {
    return JSON.parse(res.body);
  } catch {
    return res.body;
  }
}

const now = Date.now();
const min = 60_000;
const hour = 60 * min;
const day = 24 * hour;
let n = 0;

function eml(to, { from, subject, text, html: designed, ago, inReplyTo, references, attachment }) {
  const messageId = `design-${now}-${n++}@mail.example`;
  const head = [
    `From: ${from}`,
    `To: <${to}>`,
    `Subject: ${subject}`,
    `Date: ${new Date(now - ago).toUTCString()}`,
    `Message-ID: <${messageId}>`,
    ...(inReplyTo ? [`In-Reply-To: <${inReplyTo}>`] : []),
    ...(references ? [`References: ${references.map((r) => `<${r}>`).join(" ")}`] : []),
    "MIME-Version: 1.0",
  ];
  const html =
    designed ??
    text
      .split("\n\n")
      .map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`)
      .join("");
  const alt = [
    "Content-Type: multipart/alternative; boundary=alt",
    "",
    "--alt",
    "Content-Type: text/plain; charset=utf-8",
    "",
    text,
    "",
    "--alt",
    "Content-Type: text/html; charset=utf-8",
    "",
    html,
    "",
    "--alt--",
  ];
  const raw = attachment
    ? [
        ...head,
        "Content-Type: multipart/mixed; boundary=mixed",
        "",
        "--mixed",
        ...alt,
        "",
        "--mixed",
        `Content-Type: ${attachment.type}; name="${attachment.name}"`,
        `Content-Disposition: attachment; filename="${attachment.name}"`,
        "Content-Transfer-Encoding: base64",
        "",
        Buffer.from(attachment.content).toString("base64"),
        "--mixed--",
      ]
    : [...head, ...alt];
  return { messageId, raw: raw.join("\r\n") };
}

async function deliver(to, msg) {
  const from = msg.from.match(/<(.+)>/)[1];
  const m = eml(to, msg);
  const res = await http(
    appPort,
    `127.0.0.1:${appPort}`,
    "POST",
    `/cdn-cgi/local/email?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    m.raw,
  );
  if (res.status >= 300) console.log(`  deliver failed ${res.status} ${res.body.slice(0, 160)}`);
  return m.messageId;
}

const NEWSLETTER_TEXT = "The field guide to calm launches.\n\nThree habits of teams that ship on Fridays, a checklist you can steal, and what we read this week.";
const NEWSLETTER_HTML = `<table width="100%" cellpadding="0" cellspacing="0" bgcolor="#f4f1ea" style="background:#f4f1ea;font-family:Georgia,serif;color:#2b2b2b"><tr><td align="center" style="padding:24px 12px">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid #e4ded2">
<tr><td style="background:#1f3a2e;color:#f4f1ea;padding:28px 32px;font-size:26px;font-weight:bold">Fieldnotes Weekly</td></tr>
<tr><td style="padding:8px 32px;background:#e9b44c;color:#1f3a2e;font-size:13px;letter-spacing:1px">ISSUE 48 &middot; THE FIELD GUIDE TO CALM LAUNCHES</td></tr>
<tr><td style="padding:28px 32px 8px;font-size:20px;color:#1f3a2e;font-weight:bold">Three habits of teams that ship on Fridays</td></tr>
<tr><td style="padding:0 32px 16px;font-size:16px;line-height:1.6;color:#3d3d3d">Shipping late in the week sounds reckless. The teams who do it well have one thing in common: nothing about the launch is a surprise. Here is how they get there.</td></tr>
<tr><td style="padding:0 32px 24px"><table width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="33%" style="padding:12px;background:#f4f1ea;font-size:14px;color:#1f3a2e"><b>1. Rehearse</b><br>Run the launch on staging, out loud.</td>
<td width="33%" style="padding:12px;background:#efe7d6;font-size:14px;color:#1f3a2e"><b>2. Write it down</b><br>One page: who does what, when.</td>
<td width="33%" style="padding:12px;background:#f4f1ea;font-size:14px;color:#1f3a2e"><b>3. Plan the undo</b><br>Know how to roll back before you roll out.</td>
</tr></table></td></tr>
<tr><td align="center" style="padding:0 32px 28px"><a href="https://fieldnotes.example/checklist" style="display:inline-block;background:#1f3a2e;color:#ffffff;padding:12px 24px;text-decoration:none;font-family:Arial,sans-serif;font-size:14px;border-radius:4px">Get the launch checklist</a></td></tr>
<tr><td style="padding:16px 32px;background:#faf8f3;border-top:1px solid #e4ded2;font-size:12px;color:#8a8478;font-family:Arial,sans-serif">You get this because you signed up at fieldnotes.example. <a href="https://fieldnotes.example/unsubscribe" style="color:#8a8478">Unsubscribe</a>.</td></tr>
</table></td></tr></table>`;

// -- Mailboxes
for (const [name, email] of [
  ["Northwind", MAIN],
  ["Northwind Customer Support and Partnerships", SUPPORT],
  ["Billing", BILLING],
]) {
  await api("POST", "/mailboxes", { name, email });
}

// -- hello@: single messages
const singles = [
  ["Hannah Okafor <hannah@brightside.example>", "Contract renewal: two questions before we sign", "Hi,\n\nTwo things before we sign the renewal:\n\n1. Can we move to annual billing in March?\n2. Is the SSO add-on included at our tier?\n\nThanks,\nHannah", 35 * min],
  ["Sam Patel <sam@customer.example>", "Can't find my invoice", "Hi there, I need last month's invoice for my accountant. Where can I download it?\n\nSam", 50 * min],
  ["Riley Chen <riley@studio.example>", "Mockups for the new onboarding", "Attached are the latest mockups. Let me know what you think!\n\nRiley", 4 * hour, { name: "onboarding-mockups.pdf", type: "application/pdf", content: "%PDF-1.4 made-up mockups" }],
  ["Tracker <notifications@tracker.example>", "3 issues assigned to you this week", "DEMO-112 Empty state\nDEMO-118 Shortcuts sheet\nDEMO-121 Minimize button", 5 * hour],
  ["Leo Marchetti <leo@fieldnotes.example>", "Intro: Leo and the Fieldnotes team", "Hi both,\n\nConnecting you two as promised. Leo runs partnerships at Fieldnotes.\n\nBest,\nLeo", 7 * hour],
  ["Jordan Reyes <jordan@acme.example>", "Partnership idea", "Hey,\n\nLoved the demo last week. Any chance we could integrate with our support desk? Happy to jump on a call.\n\nJordan", 9 * hour],
  ["Calendar <calendar@meet.example>", "Invitation: Quarterly planning, Tue 10:00", "You have been invited to Quarterly planning.\n\nTuesday 10:00 to 11:30", 11 * hour],
  ["Payments <receipts@payments.example>", "Your receipt from Example Co. #1001-2002", "Amount paid: $49.00\nDate paid: today\n\nThanks for your business.", 20 * hour],
  ["Code Host <noreply@codehost.example>", "[demo-app] Pull request #42 merged: sidebar polish", "Your pull request was merged.\n\nView it online.", 1 * day + 7 * hour],
  ["Avery Stone <avery@northwind-partners.example>", "Moving the roadmap review to Thursday?", "Hi,\n\nThursday at 2pm works better for the design team. Does that work for you?\n\nAvery", 2 * day + 3 * hour],
  ["Morgan Lee-Castellanos <morgan@vendor.example>", "Re: A very long subject line to check how the list truncates text that runs past the end of the row on every width", "Hi,\n\nJust checking in on the two documents from last week. Could you send both by Friday?\n\nMorgan", 3 * day],
  ["Wen Zhao <wen@paperplane.example>", "Feedback on the onboarding emails", "Hey,\n\nRead through all five. The second one is too long, the rest are great.\n\nWen", 4 * day],
  ["Security <security@codehost.example>", "A new sign-in to your account", "We noticed a new sign-in from a new device. If this was you, no action is needed.", 5 * day],
  ["Newsletter <hello@news.example>", "This week on the blog: five things we shipped", "Five things we shipped this week, and what's coming next.", 6 * day],
  ["Omar Haddad <omar@quarry.example>", "Invoice 2291 is overdue", "Hi,\n\nInvoice 2291 was due last Friday. Could you take a look?\n\nOmar", 8 * day],
  ["Isla Fraser <isla@tidewater.example>", "Thanks for the walkthrough", "That was really helpful. I'll share the notes with the team on Monday.\n\nIsla", 9 * day],
  ["Events <events@summit.example>", "Your ticket for Builders Summit", "Your ticket is attached. Doors open at 9:00.", 12 * day],
  ["Promo <deals@shopfront.example>", "48 hours only: 30% off everything", "Sale ends Sunday.", 2 * day],
  ["Nora Lind <nora@kestrel.example>", "Old thread about the offsite", "We settled on the lake house. See you there.\n\nNora", 20 * day],
  ["Jules Petit <jules@atelier.example>", "Signed NDA attached", "Countersigned copy attached for your records.\n\nJules", 15 * day],
];
for (const [from, subject, text, ago, attachment] of singles) {
  await deliver(MAIN, { from, subject, text, ago, attachment });
}

// A designed HTML newsletter, made for a white page: tables, colours, a
// banner. It must stay readable in the dark theme.
await deliver(MAIN, { from: "Fieldnotes Weekly <weekly@fieldnotes.example>", subject: "Fieldnotes Weekly: the field guide to calm launches", text: NEWSLETTER_TEXT, html: NEWSLETTER_HTML, ago: 3 * day + 5 * hour });

// A three-message thread.
const t1 = await deliver(MAIN, { from: "Casey Brooks <casey@agency.example>", subject: "Launch checklist", text: "Hi,\n\nQuick question about the launch checklist. Who owns the final review?\n\nCasey", ago: 2 * day });
const t2 = await deliver(MAIN, { from: "Taylor Kim <taylor@agency.example>", subject: "Re: Launch checklist", text: "Hi Casey, I can take this one. I'll send the list tomorrow.\n\nTaylor", ago: 1 * day + 2 * hour, inReplyTo: t1, references: [t1] });
await deliver(MAIN, { from: "Casey Brooks <casey@agency.example>", subject: "Re: Launch checklist", text: "Thanks Taylor. Please copy me when it's done.\n\nCasey", ago: 2 * hour, inReplyTo: t2, references: [t1, t2] });

// -- support@: a few
for (const [from, subject, text, ago] of [
  ["Priya Nair <priya@harbor.example>", "Refund for order 4417", "Hi,\n\nThe kettle arrived cracked. Could I get a refund or a replacement?\n\nPriya", 3 * hour],
  ["Diego Alvarez <diego@lantern.example>", "Bulk pricing for 40 seats", "Hello,\n\nWe're a team of 40 and would like a quote for annual billing.\n\nDiego", 26 * hour],
  ["Status Page <alerts@status.example>", "Resolved: delayed webhooks", "The incident has been resolved. Webhooks are delivering normally.", 3 * day],
]) {
  await deliver(SUPPORT, { from, subject, text, ago });
}

// -- hello@: read, starred, moved
const M = encodeURIComponent(MAIN);
const list = async (folder) =>
  (await api("GET", `/mailboxes/${M}/emails?folder=${folder}&limit=100`)).emails ?? [];
const inbox = await list("inbox");
const by = (s) => inbox.find((e) => e.subject?.startsWith(s));
const put = (e, body) => e && api("PUT", `/mailboxes/${M}/emails/${e.id}`, body);
for (const s of ["Your receipt", "[demo-app]", "This week on", "Moving the roadmap", "Re: A very long", "A new sign-in", "Invoice 2291", "Thanks for the", "Your ticket", "Feedback on", "3 issues", "Invitation", "Intro:"])
  await put(by(s), { read: true });
for (const s of ["Partnership idea", "Contract renewal"]) await put(by(s), { starred: true });
for (const s of ["Old thread", "Signed NDA"]) {
  const e = by(s);
  if (!e) continue;
  await put(e, { read: true });
  await api("POST", `/mailboxes/${M}/emails/${e.id}/move`, { folderId: "archive" });
}
{
  const e = by("48 hours");
  if (e) await api("POST", `/mailboxes/${M}/emails/${e.id}/move`, { folderId: "trash" });
}

// Sent: printed by the SDK locally, never delivered.
for (const [to, subject, text] of [
  ["avery@northwind-partners.example", "Notes from Tuesday", "Hi Avery,\n\nNotes from Tuesday are below. Shout if I missed anything."],
  ["omar@quarry.example", "Re: Invoice 2291 is overdue", "Hi Omar, paid this morning. Sorry for the delay."],
  ["riley@studio.example", "Kickoff agenda", "Agenda for Monday attached."],
]) {
  await api("POST", `/mailboxes/${M}/emails`, { to, from: MAIN, subject, text, html: `<p>${text.replace(/\n\n/g, "</p><p>")}</p>` });
}

// Drafts: a new message, one with no recipient, two replies waiting in threads.
await api("POST", `/mailboxes/${M}/drafts`, { to: "wen@paperplane.example", subject: "Follow-up on the onboarding emails", body: "<p>Hi Wen,</p><p>Thanks for reading all five. I cut the second one in half; new version below.</p>" });
await api("POST", `/mailboxes/${M}/drafts`, { to: "", subject: "", body: "<p>Ideas for the spring newsletter</p>" });
for (const [s, to, subject, body] of [
  ["Can't find my invoice", "sam@customer.example", "Re: Can't find my invoice", "<p>Hi Sam,</p><p>You can download last month's invoice under Settings, Billing, Invoices. I've also attached a copy here.</p><p>Best,<br>Northwind</p>"],
  ["Contract renewal", "hannah@brightside.example", "Re: Contract renewal: two questions before we sign", "<p>Hi Hannah,</p><p>Yes to both: annual billing can start in March, and SSO is included at your tier.</p>"],
]) {
  const e = by(s);
  if (e) await api("POST", `/mailboxes/${M}/drafts`, { to, subject, body, in_reply_to: e.id, thread_id: e.thread_id });
}

// Labels and a custom folder.
const label = async (name, color) => api("POST", `/mailboxes/${M}/labels`, { name, color });
const customers = await label("Customers", "sky");
const finance = await label("Finance", "amber");
const reports = await label("Work/Reports", "violet");
const tag = async (s, ids) => {
  const e = by(s);
  if (e) await api("POST", `/mailboxes/${M}/threads/${encodeURIComponent(e.thread_id || e.id)}/labels`, { add: ids });
};
await tag("Can't find my invoice", [customers.id]);
await tag("Contract renewal", [customers.id, finance.id]);
await tag("Your receipt", [finance.id]);
await tag("Partnership idea", [customers.id]);
await tag("3 issues", [reports.id]);
await api("POST", `/mailboxes/${M}/folders`, { name: "Receipts" });

console.log(
  `seeded ${MAIN}: inbox ${(await list("inbox")).length}, sent ${(await list("sent")).length}, drafts ${(await list("draft")).length}; ${SUPPORT}; ${BILLING} (empty)`,
);
