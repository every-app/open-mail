# OpenMail UI

OpenMail's interface behaves like Gmail (flows, keyboard) and looks like OpenSEO: it is built from Optic, OpenSEO's design system (flat panels on a canvas inset from the sidebar, frosted glass only on what floats, page heads flush with the panels, Instrument Sans, one blue accent). Where Gmail's look and Optic pull apart, Optic wins and the Gmail behavior stays.

## Kit

- **Optic** (`app/components/optic/*`, `app/styles/optic.css`, `app/styles/workspace.css`): copied from OpenSEO at a pinned commit; its README (`app/components/optic/README.md`) has the rules, the components and the states every page must cover. Keep it in step with OpenSEO rather than editing it here. OpenMail's own parts on top of it (the mail list, the conversation, the floating windows, Settings) are in `app/styles/mail.css`, in Optic's tokens.
- `app/components/ui/*`: shadcn `base-nova` components on `@base-ui/react` (compose with `render`, not `asChild`). Optic restyles their popovers, menus, dialogs, tooltips, toasts and form fields as glass, so prefer them over custom popups.
- Icons: `@phosphor-icons/react` only, as OpenSEO. Toasts: `toast` from `sonner`.
- Theme: `data-theme="light" | "dark"` on `<html>` (`app/lib/theme.ts`), following the system by default; Light / Dark / System is in the account menu. Use Optic's tokens (`--o-ink`, `--o-ink-2`, `--o-line`, `--o-accent`, ...), never raw colors.
- Before calling a screen done: `node .agents/skills/design-pass/scripts/check.mjs` on it with the dev server up (the design-pass skill, `.agents/skills/design-pass/SKILL.md`).

## Layout

```
┌ sidebar ─────────┬ page ─────────────────────────────────────────────┐
│ ‹ Every App      │ Inbox   [ 🔍 Search mail                      / ] │  title row + search
│ OpenMail         │                                                   │
│ [Hello       ▾]  │ ┌───────────────────────────────────────────────┐ │
│ [✎ Compose]      │ │ ☐▾                  1–25 of 312  ⟳ ⋯  ‹ ›     │ │  list head
│ Inbox  3         │ │ ☐ ☆ Hannah, me 2 Draft  Subject – snippet  9:00│ │
│ Starred …        │ │ …                                              │ │
│ Folders +        │ └───────────────────────────────────────────────┘ │
│ Labels +         │           [ 2 selected │ Archive … Delete │ ✕ ]   │  selection dock
│ 🤖 Agent         │                                                   │
│ (me)             │                     ┌ New message ┐ ┌ Agent ───┐  │  floating frost
└──────────────────┴─────────────────────┴─────────────┘ └──────────┘──┘
```

- **Sidebar** (`app/components/shell/*`): OpenSEO's: the way back to Every App, the app's name, the mailbox switcher (a tile with the mailbox's first letter, its name, up to three lines, and its address; its menu has the mailboxes, Mailbox settings, New mailbox and All mailboxes), Compose, the folders with unread counts (Drafts shows its total), Folders and Labels with `+` (each heading folds its group), and the footer: Agent, and the account menu (Theme, Keyboard shortcuts, Back to Every App). On phones it is a drawer, opened from a slim bar that also has Compose on a mailbox's pages, and Search where the page has no search field (a conversation, Settings).
- **Page**: Optic's frame. The list fills it; opening a conversation replaces the list (Gmail's default). The URL names the conversation (`/mailbox/:mailboxId/emails/:folder/:emailId`), so back, forward and reload work.
- **Agent** (`app/components/AgentWindow.tsx`): a floating frosted window at the bottom right, 720px wide, nearly full height. Its header has the Agent and AI clients tabs, minimize (hides it; the chat stays mounted; the sidebar's Agent brings it back), full screen and close. On phones it is full screen.
- **Compose** (`app/components/ComposeWindow.tsx`): floating frost at the bottom right, left of the agent when both fit. Minimize keeps a header bar (unsent work stays in sight), expand centers it, close saves a draft if anything was typed. Discard asks first. Replies and forwards open inline at the bottom of the conversation instead.

## List (`app/routes/email-list.tsx`, `app/components/list/*`)

- Title row: Optic's page title (the folder's or label's name, as the Mailboxes page's), with the search field on its line filling the rest (under the title on a phone; Enter searches with the syntax in `app/lib/search-parser.ts`, `/` focuses it, Escape clears it).
- The list is one Optic panel. Its head: select all and "Select by" (All, None, Read, Unread, Starred, Unstarred), "1–25 of N", Refresh, More (Mark all as read), Newer and Older. Selecting rows opens Optic's selection dock under the page: Archive or Move to Inbox, Mark read/unread, Label as, Move to, Report spam / Not spam, Delete (Delete forever in Trash and Spam, which asks and names the conversation).
- Rows: checkbox, star, the people in the conversation by name (the address is in the hover), the message count, "Draft" in the accent when it has a draft (not in Drafts, where every row is one), the folder when it isn't the one shown, up to two label chips, the subject (bold when unread) and the snippet, the date; on hover the date gives way to Archive, Delete and Mark read/unread. Phones: three lines, and the avatar selects the row.
- Archive, Delete, Move and Spam act at once, with an Undo toast.
- Empty, loading and error states are Optic section messages inside the panel; the loading rows have the rows' shape. An empty list keeps only Refresh in its head; a list that failed to load has no head (Try again is its one action).

## Conversation (`app/components/EmailPanel.tsx`, `app/components/email-panel/*`, `app/components/conversation/*`)

- Title row: the list it came from leads it (click it or press `u` to go back), then the subject and "N messages", the labels under it (each removable). On the right: Star, Archive (or Move to Inbox), Report spam, Delete (Delete forever in Trash and Spam), Mark unread, Move to, Label as, More (Show original), then "3 of 25" with Newer and Older (on phones "3 of 25" gives way).
- The thread is one panel, oldest first: earlier messages folded to a line each (a long middle collapses to "N older messages"), the newest and unread ones open. Plain mail sits on the panel in the app's ink and body type (Instrument Sans 13/20, passed into the frame as a data: font); designed mail keeps the white page it was made for, framed, in both themes, and is scaled down to fit a narrow screen.
- The agent's draft is an entry in the thread, marked "Draft · needs review" in the accent, with Send, Edit and a labelled Discard (it asks).
- Plain mail keeps a 760px measure on wide screens.
- Under the panel: Reply, Reply all, Forward, which open the inline reply as the thread's last row.

## Keyboard (Gmail's)

`c` compose, `/` search (from any page in a mailbox: the list's bar, or the search page), `j`/`k` next/previous conversation (in the list moves the focus ring, in a conversation opens the next/previous), `o`/Enter open, `u` back to list, `e` archive, `#` delete, `!` spam, `s` star, `x` select, `l` label, `r` reply, `a` reply all, `f` forward, `Shift+i` mark read, `Shift+u` mark unread, `g` then `i`/`s`/`d`/`t`/`a` go to Inbox/Sent/Drafts/Trash/Archive, `?` the shortcut sheet (also in the account menu). Ignored while typing in an input, textarea or the editor. One hook: `app/hooks/useHotkeys.ts`; the shell's are in `app/routes/mailbox.tsx`.

## Labels

Gmail's labels, for real: a conversation can carry several. Folders stay (Inbox, Sent, Drafts, Archive, Spam, Trash and custom folders: where a message *is*); labels are tags on top.

- Storage: two tables in each mailbox's Durable Object, `labels (id, name UNIQUE, color)` and `email_labels (email_id, label_id)`, added by the port's own migrations in a `MailboxDO` subclass (`workers/everyapp/mailbox.ts`), so upstream's `workers/durableObject/*` and `workers/db/*` stay byte-identical. A conversation's labels are the union of its messages' labels; labeling a conversation labels every message in it.
- Names may contain `/` for nesting (`Work/Reports`); the sidebar shows them as a tree, collapsible, and the list shows the full name. Colors come from a fixed palette of eight (slate, rose, amber, lime, emerald, sky, violet, fuchsia).
- API: `GET/POST /api/v1/mailboxes/:id/labels`, `PUT/DELETE .../labels/:labelId`, `POST .../threads/:threadId/labels` (`{ add: string[], remove: string[] }`, label ids), the list and thread responses carry `labels: { id, name, color }[]` per conversation, `GET .../emails?label=<id>` lists a label's conversations. Search understands `label:<name>`.
- MCP: `list_labels`, `create_label`, `label_conversation` (add and remove), risk `write` for the writes.
- UI: chips before the subject in the list and under the subject in the conversation (with an × to remove); "Label as" in the selection dock and the conversation's actions (a checkbox menu with a filter and "Create new"); `l` opens it; the sidebar's "Labels" section with `+` and each label's menu (Edit, Color, Delete); `/mailbox/:mailboxId/labels/:labelId` lists a label's conversations.

## Other pages

- Home (`/`): the mailboxes, as Optic panels, with New mailbox for owners and admins and the sending-off note. A mailbox opens only for the person who created it; one from before ownership is shared with the organization and says so.
- Settings (`/mailbox/:mailboxId/settings`): Optic's workspace page: Sending (sender name, address, signature), Agent (drafting by itself, instructions), Gmail (for a Gmail inbox), Delete. Unsaved changes open a bar under the page with Discard and Save changes.
- Search results reuse the list. Not found, a missing mailbox and a missing conversation are Optic page messages with the way back.
