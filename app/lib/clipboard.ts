// copyText, copied from OpenSEO (every-app/private-open-seo) at
// bc69d61b17e9894445cfccedd7fc14d402431b32, src/client/lib/clipboard.ts, for
// Optic's CopyButton; keep in step with it.

/**
 * Copies plain text. The Clipboard API exists only on HTTPS and localhost, so
 * a self-hosted app on plain HTTP copies through the browser's copy command.
 */
export async function copyText(text: string): Promise<void> {
  if (navigator.clipboard) return navigator.clipboard.writeText(text);
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  const copied = document.execCommand("copy");
  area.remove();
  if (!copied) throw new Error("Couldn't copy to the clipboard.");
}
