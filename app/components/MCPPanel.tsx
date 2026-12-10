// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { useQuery } from "@tanstack/react-query";
import { CaretRightIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { CopyButton } from "~/components/optic";
import { meQuery } from "~/services/api";

/**
 * The tools MCP clients see: a static copy of the names in the app's tool
 * catalog (workers/everyapp/tools.ts). test/tools.test.ts keeps this
 * list in step with the catalog. `risk` is the catalog's.
 */
export const MCP_TOOLS = [
	{ name: "list_mailboxes", desc: "List mailboxes", risk: "read" },
	{ name: "list_emails", desc: "List emails in a folder", risk: "read" },
	{ name: "get_email", desc: "Read a full email with body", risk: "read" },
	{ name: "get_thread", desc: "Load a conversation thread", risk: "read" },
	{ name: "search_emails", desc: "Search emails by query", risk: "read" },
	{ name: "draft_reply", desc: "Draft a reply to an email", risk: "write" },
	{ name: "create_draft", desc: "Create a new draft", risk: "write" },
	{ name: "update_draft", desc: "Edit a draft", risk: "write" },
	{ name: "send_reply", desc: "Send a reply", risk: "write" },
	{ name: "send_email", desc: "Send a new email", risk: "write" },
	{ name: "mark_email_read", desc: "Mark email as read/unread", risk: "write" },
	{ name: "move_email", desc: "Move email to a folder", risk: "write" },
	{ name: "delete_email", desc: "Permanently delete an email", risk: "write" },
	{ name: "list_labels", desc: "List labels", risk: "read" },
	{ name: "create_label", desc: "Create a label", risk: "write" },
	{ name: "label_conversation", desc: "Add or remove a conversation's labels", risk: "write" },
	// Gmail (docs/GMAIL.md): the port's Gmail tools.
	{ name: "archive_email", desc: "Archive an email", risk: "write" },
	{ name: "sync_mailbox", desc: "Sync a Gmail mailbox now", risk: "write", gmail: true },
] as const;

/** A value to paste, in a well, with its copy button. */
function CopyValue({ value, label }: { value: string; label: string }) {
	return (
		<div className="o-mcp-value">
			<code>{value}</code>
			<CopyButton value={value} successMessage="Copied to clipboard" label={label} iconOnly variant="quiet" />
		</div>
	);
}

/** A titled value to paste, and notes under it. */
function CopyBlock({ title, value, children }: { title: string; value: string; children?: ReactNode }) {
	return (
		<section className="o-mcp-block">
			<h4 className="o-mcp-label">{title}</h4>
			<CopyValue value={value} label={`Copy ${title}`} />
			{children ? <div className="o-mcp-notes">{children}</div> : null}
		</section>
	);
}

/**
 * How to reach this inbox's tools over MCP on Every App. The gateway serves
 * them twice: its own /mcp, one connector for every app the person uses
 * (OAuth sign-in from the client, or a personal access token), and this
 * app's host /mcp, for this app alone (a personal access token). The
 * connector comes first, with the Claude Code command to paste
 * (landing-page/content/agent/mcp.md's form); the token path is behind a
 * disclosure. The gateway's origin comes from /api/v1/me; until that
 * answers, only the app host's URL shows.
 */
export default function MCPPanel() {
	const { data: me } = useQuery({ ...meQuery, retry: false });
	const appOrigin = typeof window !== "undefined" ? window.location.origin : "https://openmail.your-gateway.example";
	const gatewayOrigin = me?.gatewayUrl?.replace(/\/+$/, "");
	const gatewayMcpUrl = gatewayOrigin ? `${gatewayOrigin}/mcp` : null;
	const appMcpUrl = `${appOrigin}/mcp`;
	// The Gmail tool stays in the catalog but refuses while the experimental integration is off: not listed then.
	const shownTools = MCP_TOOLS.filter((tool) => !("gmail" in tool) || me?.gmail === true);

	return (
		<div className="o-mcp">
			<header className="o-mcp-head">
				<h3>Connect an AI client</h3>
				<p>A connected assistant can read, search, draft and send from this organization's mailboxes, as you.</p>
			</header>

			{gatewayMcpUrl && (
				<CopyBlock title="Every App connector" value={gatewayMcpUrl}>
					<p>One address for all your apps.</p>
				</CopyBlock>
			)}
			{gatewayMcpUrl && (
				<CopyBlock title="Claude Code" value={`claude mcp add --transport http everyapp ${gatewayMcpUrl}`}>
					<p>Then in Claude Code: /mcp → everyapp → Authenticate.</p>
					<p>
						claude.ai, ChatGPT and Cursor: add the connector URL as a custom connector or MCP server and sign in when
						asked.
					</p>
				</CopyBlock>
			)}

			<details className="o-mcp-more">
				<summary>
					<CaretRightIcon aria-hidden />
					Using a personal access token instead
				</summary>
				<div className="o-mcp-block">
					<CopyValue value={appMcpUrl} label="Copy this app's MCP URL" />
					<div className="o-mcp-notes">
						<p>
							This app only. Connect with a personal access token from the gateway, sent as{" "}
							<code className="o-code">Authorization: Bearer epat_…</code>.
							{gatewayOrigin ? (
								<>
									{" "}
									Create one on the gateway under{" "}
									<a href={`${gatewayOrigin}/admin/tokens`} target="_blank" rel="noopener noreferrer">
										Tokens
									</a>
									.
								</>
							) : (
								" Create one on your gateway under Tokens."
							)}
						</p>
					</div>
				</div>
			</details>

			<section className="o-mcp-block">
				<h4 className="o-mcp-label">Available tools</h4>
				<ul className="o-mcp-tools">
					{shownTools.map((tool) => (
						<li key={tool.name}>
							<span className="o-mcp-tool">
								<code>{tool.name}</code>
								<span>{tool.desc}</span>
							</span>
							{tool.risk === "write" ? <span className="o-ws-tag">Write</span> : null}
						</li>
					))}
				</ul>
				<div className="o-mcp-notes">
					<p>
						Tools marked Write change mail. Draft tools never send. Send tools send at once, as you. delete_email
						deletes an email for good.
					</p>
				</div>
			</section>
		</div>
	);
}
