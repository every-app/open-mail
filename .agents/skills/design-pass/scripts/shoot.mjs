#!/usr/bin/env node
// Screenshot a set of app states at several widths and both themes.
//
//   node .agents/skills/design-pass/scripts/shoot.mjs --set .agents/skills/design-pass/scripts/sets/onboarding.mjs \
//     --base http://openmail.localhost:3331 --out ~/.cache/open-mail-design/r1 \
//     [--only name,name] [--widths 1280,390] [--themes dark,light] [--scale 2]
//     [--mailbox address] [--prefix empty-] [--storage state.json]
//
// A set is a module whose default export is an array of shots:
//   { name, path, wait?: selector | ms, run?: async (page) => void,
//     full?: boolean, widths?: number[], themes?: string[] }
// `{mailbox}` in a path is replaced by --mailbox, or the dev user's first mailbox.
import { BASE, fill, launch, resolveMailbox } from "./lib/browser.mjs";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith("--"))
      acc.push([
        a.slice(2),
        all[i + 1]?.startsWith("--") ? "1" : (all[i + 1] ?? "1"),
      ]);
    return acc;
  }, []),
);
const base = args.base ?? BASE;
const out = path.resolve(args.out ?? "shots");
const widths = (args.widths ?? "1280,390").split(",").map(Number);
const themes = (args.themes ?? "dark,light").split(",");
const scale = Number(args.scale ?? 1);
const only = args.only ? new Set(args.only.split(",")) : null;
const storage =
  args.storage && fs.existsSync(args.storage) ? args.storage : undefined;

const set = (await import(pathToFileURL(path.resolve(args.set)).href)).default;
// Shot names and --prefix become file names in --out: letters, digits, dots,
// dashes and underscores only, so a set can't write outside it.
const names = set.map((shot) => shot.name);
if (args.prefix) names.push(args.prefix);
const unsafe = names.find(
  (name) =>
    typeof name !== "string" || !/^[\w.-]+$/.test(name) || name.includes(".."),
);
if (unsafe !== undefined) {
  console.error(`Unsafe shot name or --prefix: ${JSON.stringify(unsafe)}`);
  process.exit(1);
}
// Every page stays on --base: a shot path must start with "/" and resolve to
// the same origin, and the page must still be there after redirects and the
// shot's own steps, so a set can't point the browser (and --storage's
// session) at another site.
const origin = new URL(base).origin;
function pageUrl(shotPath, mailbox) {
  const url =
    typeof shotPath === "string" && shotPath.startsWith("/")
      ? new URL(base + fill(shotPath, mailbox))
      : null;
  if (url?.origin !== origin)
    throw new Error(`Shot path leaves ${origin}: ${JSON.stringify(shotPath)}`);
  return url.href;
}
const onBase = (page) => new URL(page.url()).origin === origin;
function assertOnBase(page) {
  if (!onBase(page)) throw new Error(`Left ${origin} for ${page.url()}`);
}
try {
  for (const shot of set) pageUrl(shot.path, "mailbox");
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
fs.mkdirSync(out, { recursive: true });

const failures = [];
const browser = await launch();
try {
  let mailbox = args.mailbox;

  for (const theme of themes) {
    const ctx = await browser.newContext({
      colorScheme: theme,
      deviceScaleFactor: scale,
      viewport: { width: 1280, height: 860 },
      storageState: storage,
      reducedMotion: "reduce",
    });
    // Phone widths render as a phone: touch, coarse pointer, mobile viewport,
    // so touch-only rules (16px inputs, larger hit areas) show in the shots.
    const phone = await browser.newContext({
      colorScheme: theme,
      deviceScaleFactor: scale,
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      storageState: storage,
      reducedMotion: "reduce",
    });
    mailbox = await resolveMailbox(ctx, base, mailbox);
    // No mailbox means the dev user has none: every mailbox page would shoot
    // a not-found screen.
    if (!mailbox && set.some((shot) => shot.path.includes("{mailbox}")))
      throw new Error(
        "No mailbox: the dev user has none. Seed one (seed.mjs) or pass --mailbox <address>.",
      );
    for (const shot of set) {
      if (only && !only.has(shot.name)) continue;
      if (shot.themes && !shot.themes.includes(theme)) continue;
      for (const width of shot.widths ?? widths) {
        const page = await (width < 600 ? phone : ctx).newPage();
        await page.setViewportSize({
          width,
          height: width < 600 ? 844 : (shot.height ?? 860),
        });
        const file = path.join(
          out,
          `${args.prefix ?? ""}${shot.name}-${width}-${theme}.png`,
        );
        try {
          await page.goto(pageUrl(shot.path, mailbox), {
            waitUntil: "networkidle",
            timeout: 45000,
          });
          assertOnBase(page);
          if (typeof shot.wait === "string")
            await page.waitForSelector(shot.wait, { timeout: 15000 });
          else await page.waitForTimeout(shot.wait ?? 600);
          // Let first loads settle: wait (up to 12s) until no skeleton is showing.
          await page
            .waitForFunction(
              () =>
                !document.querySelector(
                  ".o-skeleton, .o-skel, .o-ghost, .animate-pulse, [data-slot=skeleton], [aria-busy=true]",
                ),
              null,
              { timeout: 12000 },
            )
            .catch(() => {});
          if (shot.run) await shot.run(page, { width, theme, mailbox });
          assertOnBase(page);
          await page.waitForTimeout(250);
          await page.screenshot({ path: file, fullPage: shot.full ?? false });
          process.stdout.write(`ok   ${path.basename(file)}\n`);
        } catch (err) {
          failures.push(
            `${shot.name}-${width}-${theme}: ${err.message.split("\n")[0]}`,
          );
          if (onBase(page))
            await page.screenshot({ path: file }).catch(() => {});
          process.stdout.write(
            `FAIL ${path.basename(file)} ${err.message.split("\n")[0]}\n`,
          );
        }
        await page.close();
      }
    }
    await ctx.close();
    await phone.close();
  }
} finally {
  await browser.close();
}
if (failures.length) {
  console.log(`\n${failures.length} failed:\n` + failures.join("\n"));
  process.exitCode = 1;
}
