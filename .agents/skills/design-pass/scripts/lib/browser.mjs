// What every design script shares: the dev server's address, a browser that
// reaches it, and the mailbox a shot set's `{mailbox}` stands for.
import { chromium } from "@playwright/test";

/** `pnpm everyapp dev --port 3331` serves the app here (AGENTS.md). */
export const BASE = "http://openmail.localhost:3331";

/** Chromium, with *.localhost pinned to 127.0.0.1 (it may resolve to ::1). */
export function launch() {
  return chromium.launch({
    args: ["--host-resolver-rules=MAP *.localhost 127.0.0.1"],
  });
}

/**
 * `{mailbox}` in a shot's path: `--mailbox <address>`, else the first
 * mailbox the dev user can open (GET /api/v1/mailboxes); null when it has none.
 */
export async function resolveMailbox(context, base, given) {
  if (given) return given;
  const res = await context.request.get(base + "/api/v1/mailboxes");
  const list = res.ok() ? await res.json() : [];
  return list[0]?.id ?? list[0]?.email ?? null;
}

/** A shot's path with `{mailbox}` filled in (URL-encoded, as the app does). */
export function fill(p, mailbox) {
  return p.replaceAll("{mailbox}", encodeURIComponent(mailbox ?? "none"));
}
