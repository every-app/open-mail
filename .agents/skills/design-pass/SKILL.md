---
name: design-pass
description: Iterate on the design of one OpenMail page, one workflow (first run, compose and send, a conversation) or the whole app with screenshots, measurements and an independent critic, until it looks professionally designed and matches Optic, OpenSEO's design system. Use when asked to improve how a page looks or feels, polish a flow, do a design pass or design review, fix "lazy" empty states, or check a UI change against Optic.
metadata:
  internal: true
---

# Design pass

Adapted from OpenSEO's design-pass skill (every-app/private-open-seo at
bc69d61b17e9894445cfccedd7fc14d402431b32); keep the two in step.

The loop is: shoot every state, look, measure, fix at the system level, shoot again, get an
independent critique, log it. Optic (`app/components/optic/README.md`) is the design language
here: its rules, its parts and their states. Read it before the first round.

Most rules are already in the components (`SectionMessage size="page"`, `StartSteps`, `Panel`,
`GlassDialog`, `ConfirmAction`, the workspace layout) and the measurable ones are checked by a
script. For one new or changed screen, build it from those parts and run the check (step 3); that
is usually enough. Run the whole loop for an audit of a page, a workflow or the app.

A pass has a **scope**: a page (`/mailbox/{mailbox}/emails/inbox`), a workflow (first run →
create a mailbox → first mail) or the app. Name it, and name the one job a person comes to it
for. Everything below is per scope.

## 0. Run the app with made-up mail

- `pnpm everyapp dev --port 3331` (AGENTS.md). It prints the gateway port and an "App port"
  (Vite's, which takes inbound mail). Senders must be allowed in `.dev.vars`:
  `EVERYAPP_EMAIL_SENDERS=*@northwind.example` and `EMAIL_FROM=hello@northwind.example`.
- `node .agents/skills/design-pass/scripts/seed.mjs <gateway port> <app port>` fills three
  mailboxes with invented Northwind mail: `hello@` (full: threads, drafts, labels, a folder,
  attachments, a long subject), `support@` (a long name), `billing@` (empty: first run).
  `rm -rf .cloudflare/state` resets it.
- Never screenshot real mail. Every person and address in the seed is made up (`.example`).

## 1. List the states, then write a shot set

Draw the state matrix for the scope: first visit, no domain allowed, sending off, loading,
partial, error, populated (typical, long text, one row, hundreds), filtered to nothing, open
menus and dialogs, a draft in a thread, an HTML newsletter and a plain-text message. Then put
them in `.agents/skills/design-pass/scripts/sets/<scope>.mjs`:

```js
export default [
  { name: "inbox", path: "/mailbox/{mailbox}/emails/inbox",
    run: async (page) => { /* type, click, open the menu: get the state on screen */ } },
];
```

Existing sets: `survey` (every page and its main states once). Extend a set rather than shooting
by hand, so the next round repeats it.

## 2. Shoot, sheet, look

```bash
node .agents/skills/design-pass/scripts/shoot.mjs --set .agents/skills/design-pass/scripts/sets/<scope>.mjs \
  --mailbox hello@northwind.example --out ~/.cache/open-mail-design/<round>   # 1280 and 390, dark and light
node .agents/skills/design-pass/scripts/sheet.mjs --dir ~/.cache/open-mail-design/<round> --match "-1280-dark" --cols 3 --out sheet.png
node .agents/skills/design-pass/scripts/sheet.mjs --before r0/x.png --after r3/x.png --out pair.png
```

Phone widths shoot as a touch phone (coarse pointer), so touch-only rules show. Shots wait for
skeletons to clear; a shot that still shows a skeleton is a loading state, not the design. Look
at the sheet for consistency between pages, then open single shots at full size for detail.
For Safari on iPhone, shoot the phone pages once more under Playwright's WebKit with
`devices["iPhone 14"]`: safe areas, the bottom bar and `100dvh` differ from Chromium.

## 3. Critique in Optic's words

One finding per problem: the files, what is wrong **measured** (px, contrast, count), the
rule it breaks, and the fix. "The stepper has a gulf of evaluation: four bars, no labels" beats
"progress is unclear". Run the check first; it measures the rules a screenshot can't prove
(sideways scroll, overflow past a panel, more than one primary, text off the shared edge, layout
shift while loading, Tab stops without a ring) and exits non-zero on a failure:

```bash
node .agents/skills/design-pass/scripts/check.mjs --set .agents/skills/design-pass/scripts/sets/<scope>.mjs \
  --mailbox hello@northwind.example --focus [--widths 390,640,1280,1920] [--only name]
```

Then measure what it doesn't cover instead of eyeballing:

```bash
node .agents/skills/design-pass/scripts/probe.mjs --url <url> --width 390 --overflow          # anything past its panel
node .agents/skills/design-pass/scripts/probe.mjs --url <url> --eval "<js returning JSON>"      # x offsets, sizes, styles
node .agents/skills/design-pass/scripts/zoom.mjs --url <url> --selector ".o-panel" --out z.png  # 3x crop for 1–2px detail
node .agents/skills/design-pass/scripts/zoom.mjs ... --css ".x{gap:8px}" --out b.png            # quick A/B before editing
node .agents/skills/design-pass/scripts/film.mjs --url <url> --every 100 --for 3000 --out film   # frames while it loads
```

Check every round, both themes:

- **The page is named** in every state, and the way back leads its title row.
- **One primary action** per view. Squint: the single solid accent button is the next step.
- **One text edge per panel.** Rows with a leading icon use `--o-lead-ic` + `--o-lead-gap`, so
  titles, messages and steps start at pad + 32. Measure it with probe.
- **States are designed.** First-run pages use `SectionMessage size="page"` in a `Panel`;
  sections use the compact message. Never the centred icon tile + bold line + grey line + button,
  never ghost rows or a faint card standing in for an empty list.
- **Salience is earned.** Accent, green and red mark only something to act on or a real change.
  Chart series keep distinct high-contrast hues, never a one-hue ramp, even for ordered data; check
  contrast with the `dataviz` skill's validator.
  A normal state (a folder, "Inbox", "sent") gets no pill or badge.
- **Destructive actions** sit behind a ⋯ menu and a confirmation that names the thing.
- **Mail stays mail.** An HTML email renders in its sandboxed frame on the white it was designed
  for, in both themes; Optic's font, ink and resets never reach it. Plain text reads in Optic's
  ink.
- **Phones**: nothing past its panel (`--overflow`), nothing floating over the list, long names
  and subjects truncate.
- **Nothing moves when data lands.** `check.mjs` reports layout shift with what moved and by how
  much; `film.mjs` shows how. A list's skeleton is the list's own rows, ghosted.
- **Keyboard**: the shortcuts (`c`, `g i`, `/`, `j`/`k`, `e`, `#`, `r`, `?`) still work, and
  the shortcuts dialog opens from the account menu.
- **Copy**: information scent (labels say where they go), no text that refers to something not on
  screen, nothing that claims the app does what it doesn't, orphans fixed with
  `text-wrap: pretty`.

## 4. Fix at the lowest level that fixes every instance

Order: a token (`app/styles/optic.css` `:root`), then a shared Optic component (`SectionMessage`,
`StartSteps`, `Panel`, `btnClass`), then OpenMail's own stylesheet (`app/styles/mail.css`), then
the page. Optic is a copy of OpenSEO's: a fix to a copied file belongs in OpenSEO too, so prefer
`mail.css` for OpenMail's own needs and note any change to a copied file. Typecheck while editing
(`pnpm types:check`).

Gotchas met before:

- `light-dark()` takes colours only. For a shadow or layout difference per theme, select on
  `[data-theme="light"]` / `[data-theme="dark"]` on `<html>`, or put `light-dark()` on the colour
  inside the shadow.
- A flex child that should shrink needs `min-width: 0` on every level, down to the text that
  truncates.
- Before "fixing" odd data, check whether the seed caused it. Note it instead.
- Copy changes are product decisions: make them, and list them for the owner to approve.
- A shot set's `run` is called with more than the page; wrap helpers (`(page) => fn(page)`) so an
  extra argument doesn't land in a parameter with a default.
- An absolutely positioned pseudo-element (a stretched link, a 44px touch area) still counts as
  scrollable overflow. `findOverflow` misses pseudo-elements; the page-scroll line in `check.mjs`
  catches it.
- On phones the sidebar is a drawer: open it (`Toggle sidebar`) before shooting its menus.
- After adding a dependency, Vite's SSR may load two Reacts ("Invalid hook call"): restart
  `everyapp dev`.

## 5. Reshoot, compare, repeat

Shoot the same set into the next round's folder, build before/after pairs, and look again. A
round ends when the shots show nothing a careful designer would flag at 1280 and 390 in both
themes.

## 6. Get an independent critic

After a round that changed a lot, start a fresh agent (not one that saw your reasoning) with only:
Optic's README, the round's shot folder, the previous critique, and the log's last round. Ask for
a table of the previous findings (fixed / partly / not fixed with evidence), at most 15 new
ranked findings with measurements and fixes, and up to five things to keep. It writes
`critique/r<N>.md` and edits no code. Act on it, then verify each fix in the next shots. Disagree
in the log when a finding is wrong (seed artefact, a rule that doesn't apply).

## 7. Log every round

Append to the pass's log (`~/.cache/open-mail-design/LOG.md` or next to the shots): per round,
what changed, the rule behind it, and the commit. Commit once per round with a message that names
the changes.

## 8. Hand over

- A draft PR, never merged without the design owner's sign-off. The body lists, per page, what
  changed for users, and the copy changes to approve.
- A review page: before beside after at 1280 dark (and 390 where the phone changed), at most three
  bullets each, then what was not checked.
- `pnpm types:check`, `pnpm build`, `pnpm check:deploy`, and one scoped test run for files with
  tests (`pnpm exec vitest run <files>`), never the whole suite.
