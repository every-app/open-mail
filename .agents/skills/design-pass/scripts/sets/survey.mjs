// Every OpenMail page and state once, on the seeded data (scripts/seed.mjs).
// Run with `--mailbox hello@northwind.example` so `{mailbox}` is the full one.
//
//   node .agents/skills/design-pass/scripts/shoot.mjs \
//     --set .agents/skills/design-pass/scripts/sets/survey.mjs \
//     --mailbox hello@northwind.example --out ~/.cache/open-mail-design/r1
const EMPTY = "billing%40northwind.example";
const settle = (ms = 500) => (page) => page.waitForTimeout(ms);
const open = (subject) => async (page) => {
  await page.getByText(subject).filter({ visible: true }).first().click({ timeout: 15000 });
  // The conversation, not its skeleton: a message (open or folded) is drawn.
  await page.locator(".o-conv .o-conv-msg, .o-conv .o-conv-row").first().waitFor({ timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(900);
};
const click = (name, role = "button") => async (page) => {
  await page.getByRole(role, { name }).filter({ visible: true }).first().click();
  await page.waitForTimeout(500);
};
// On a phone the sidebar is a drawer: open it first.
const sidebar = async (page, { width }) => {
  if (width < 768) {
    await page.getByRole("button", { name: /main menu|toggle sidebar/i }).filter({ visible: true }).first().click();
    await page.waitForTimeout(500);
  }
};

export default [
  // The mailbox picker
  { name: "home", path: "/", wait: 1200 },
  {
    name: "home-new-mailbox",
    path: "/",
    wait: 1200,
    run: click(/new mailbox/i),
  },
  {
    name: "home-card-menu",
    path: "/",
    wait: 1200,
    run: async (page) => {
      await page.getByRole("button", { name: /more for/i }).filter({ visible: true }).first().click();
      await page.waitForTimeout(400);
    },
  },
  {
    name: "account-menu",
    path: "/",
    wait: 1200,
    run: async (page, ctx) => {
      await sidebar(page, ctx);
      await click(/^account/i)(page);
    },
  },

  // A mailbox: the list
  { name: "inbox", path: "/mailbox/{mailbox}/emails/inbox", wait: 1200, widths: [1800, 1280, 390] },
  {
    name: "inbox-selected",
    path: "/mailbox/{mailbox}/emails/inbox",
    wait: 1200,
    run: async (page) => {
      // Phones have no row checkboxes: a long press selects, as in Gmail.
      const boxes = page.getByRole("checkbox", { name: /^select "/i }).filter({ visible: true });
      // Phones: the avatar selects the row.
      const picks = (await boxes.count()) ? boxes : page.locator(".o-mail-pick").filter({ visible: true });
      await picks.nth(0).click();
      await picks.nth(2).click();
      await page.waitForTimeout(300);
    },
  },
  {
    name: "inbox-mailbox-switcher",
    path: "/mailbox/{mailbox}/emails/inbox",
    wait: 1200,
    run: async (page, ctx) => {
      await sidebar(page, ctx);
      await click(/switch mailbox/i, "combobox")(page);
    },
  },
  { name: "sidebar", path: "/mailbox/{mailbox}/emails/inbox", wait: 1200, widths: [390], run: sidebar },
  { name: "starred", path: "/mailbox/{mailbox}/search?q=is%3Astarred", wait: 1200 },
  { name: "sent", path: "/mailbox/{mailbox}/emails/sent", wait: 1200 },
  { name: "drafts", path: "/mailbox/{mailbox}/emails/draft", wait: 1200 },
  { name: "archive", path: "/mailbox/{mailbox}/emails/archive", wait: 1200 },
  { name: "spam-empty", path: "/mailbox/{mailbox}/emails/spam", wait: 1200 },
  { name: "trash", path: "/mailbox/{mailbox}/emails/trash", wait: 1200 },
  { name: "inbox-empty", path: `/mailbox/${EMPTY}/emails/inbox`, wait: 1200 },
  {
    name: "label",
    path: "/mailbox/{mailbox}/emails/inbox",
    wait: 1200,
    run: async (page, ctx) => {
      await sidebar(page, ctx);
      await page.getByRole("link", { name: /^customers/i }).filter({ visible: true }).first().click();
      await page.waitForTimeout(900);
    },
  },
  {
    name: "folder-empty",
    path: "/mailbox/{mailbox}/emails/inbox",
    wait: 1200,
    run: async (page, ctx) => {
      await sidebar(page, ctx);
      await page.getByRole("link", { name: /^receipts/i }).filter({ visible: true }).first().click();
      await page.waitForTimeout(900);
    },
  },

  // A conversation
  { name: "thread", path: "/mailbox/{mailbox}/emails/inbox", wait: 1200, widths: [1800, 1280, 390], run: open("Launch checklist") },
  { name: "thread-draft", path: "/mailbox/{mailbox}/emails/inbox", wait: 1200, run: open("Contract renewal") },
  { name: "message-attachment", path: "/mailbox/{mailbox}/emails/inbox", wait: 1200, run: open("Mockups for the new onboarding") },
  // Mail bodies: a designed HTML newsletter (made for white) and plain text, both themes.
  { name: "message-newsletter", path: "/mailbox/{mailbox}/emails/inbox", wait: 1200, run: open("Fieldnotes Weekly") },
  { name: "message-plain", path: "/mailbox/{mailbox}/emails/inbox", wait: 1200, run: open("Partnership idea") },
  { name: "message-long-subject", path: "/mailbox/{mailbox}/emails/inbox", wait: 1200, run: open("A very long subject") },
  {
    name: "reply-inline",
    path: "/mailbox/{mailbox}/emails/inbox",
    wait: 1200,
    run: async (page) => {
      await open("Partnership idea")(page);
      await page.keyboard.press("r");
      await page.waitForTimeout(800);
    },
  },
  {
    name: "label-picker",
    path: "/mailbox/{mailbox}/emails/inbox",
    wait: 1200,
    run: async (page) => {
      await open("Partnership idea")(page);
      await page.getByRole("button", { name: /^label as/i }).filter({ visible: true }).first().click();
      await page.waitForTimeout(500);
    },
  },
  {
    name: "conversation-missing",
    path: "/mailbox/{mailbox}/emails/inbox/nothing-here",
    wait: 1500,
  },

  // Compose
  {
    name: "compose",
    path: "/mailbox/{mailbox}/emails/inbox",
    wait: 1200,
    run: async (page) => {
      await page.keyboard.press("c");
      await page.waitForTimeout(800);
    },
  },

  // Search
  { name: "search", path: "/mailbox/{mailbox}/search?q=invoice", wait: 1500 },
  { name: "search-none", path: "/mailbox/{mailbox}/search?q=zebra%20crossing", wait: 1500 },

  // Settings
  { name: "settings", path: "/mailbox/{mailbox}/settings", wait: "#sender-name", full: true },
  {
    name: "settings-unsaved",
    path: "/mailbox/{mailbox}/settings",
    wait: "#sender-name",
    run: async (page) => {
      await page.locator("#sender-name").fill("Northwind team");
      await page.waitForTimeout(500);
    },
  },

  // The agent
  {
    name: "agent",
    path: "/mailbox/{mailbox}/emails/inbox",
    wait: 1200,
    run: async (page, ctx) => {
      await sidebar(page, ctx);
      await page.getByRole("button", { name: /^agent$/i }).filter({ visible: true }).first().click();
      await page.waitForTimeout(900);
    },
  },
  {
    name: "agent-ai-clients",
    path: "/mailbox/{mailbox}/emails/inbox",
    wait: 1200,
    widths: [1280],
    run: async (page, ctx) => {
      await sidebar(page, ctx);
      await page.getByRole("button", { name: /^agent$/i }).filter({ visible: true }).first().click();
      await page.waitForTimeout(600);
      await page.getByRole("tab", { name: /ai clients/i }).first().click();
      await page.waitForTimeout(600);
    },
  },

  // Dialogs and menus
  {
    name: "shortcuts",
    path: "/mailbox/{mailbox}/emails/inbox",
    wait: 1200,
    widths: [1280],
    run: async (page) => {
      await page.keyboard.press("Shift+?");
      await page.waitForTimeout(600);
    },
  },
  {
    name: "new-label",
    path: "/mailbox/{mailbox}/emails/inbox",
    wait: 1200,
    widths: [1280],
    run: click(/^new label/i),
  },

  // Setup states, with the gateway's answers stubbed: no mailbox yet, no mail
  // domain allowed, no sender (mail arrives, sends are refused).
  {
    name: "home-first-run",
    path: "/",
    wait: 800,
    run: async (page) => {
      await page.route("**/api/v1/mailboxes", (r) => r.fulfill({ json: [] }));
      await page.reload();
      await page.waitForTimeout(2000);
    },
  },
  {
    name: "home-no-domain",
    path: "/",
    wait: 800,
    run: async (page) => {
      await page.route("**/api/v1/mailboxes", (r) => r.fulfill({ json: [] }));
      await page.route("**/api/v1/config", (r) => r.fulfill({ json: { domains: [], emailAddresses: [], ready: false } }));
      await page.reload();
      await page.waitForTimeout(2000);
    },
  },
  {
    name: "home-sending-off",
    path: "/",
    wait: 800,
    run: async (page) => {
      await page.route("**/api/v1/config", (r) =>
        r.fulfill({ json: { domains: ["northwind.example"], emailAddresses: [], ready: false } }),
      );
      await page.reload();
      await page.waitForTimeout(2000);
    },
  },
  {
    name: "compose-sending-off",
    path: "/mailbox/{mailbox}/emails/inbox",
    wait: 800,
    run: async (page) => {
      await page.route("**/api/v1/config", (r) =>
        r.fulfill({ json: { domains: ["northwind.example"], emailAddresses: [], ready: false } }),
      );
      await page.reload();
      await page.locator(".o-mail-row").first().waitFor({ timeout: 15000 });
      await page.locator("body").click({ position: { x: 5, y: 5 } }).catch(() => {});
      await page.keyboard.press("c");
      await page.waitForTimeout(900);
    },
  },
  {
    name: "settings-signature",
    path: "/mailbox/{mailbox}/settings",
    wait: 800,
    run: async (page) => {
      await page.locator("#sender-name").waitFor({ timeout: 15000 });
      await page.getByRole("switch", { name: "Signature" }).click();
      await page.waitForTimeout(500);
    },
  },

  // Not found and errors
  { name: "not-found", path: "/nothing/here", wait: 1200 },
  { name: "mailbox-missing", path: "/mailbox/nobody%40northwind.example/emails/inbox", wait: 1500 },
  {
    name: "list-error",
    path: "/",
    wait: 800,
    run: async (page) => {
      await page.route("**/api/v1/mailboxes/*/emails?*", (route) =>
        route.fulfill({ status: 500, contentType: "application/json", body: '{"error":"Internal error"}' }),
      );
      await page.goto(page.url().replace(/\/$/, "") + "/mailbox/hello%40northwind.example/emails/inbox");
      await page.waitForTimeout(4500);
    },
  },
  {
    name: "list-loading",
    path: "/",
    wait: 800,
    run: async (page) => {
      await page.route("**/api/v1/mailboxes/*/emails?*", () => {});
      await page.goto(page.url().replace(/\/$/, "") + "/mailbox/hello%40northwind.example/emails/inbox", { waitUntil: "commit" });
      await page.waitForTimeout(2000);
    },
  },
];

export { settle };
