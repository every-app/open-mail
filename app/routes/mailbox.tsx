// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { EnvelopeSimpleIcon } from "@phosphor-icons/react";
import { useEffect, useRef } from "react";
import { Link, Outlet, useNavigate, useParams } from "react-router";
import { Folders } from "shared/folders";
import AgentWindow from "~/components/AgentWindow";
import ComposeWindow from "~/components/ComposeWindow";
import { btnClass, PageFrame, PageHead, Panel, SectionMessage } from "~/components/optic";
import ShortcutsDialog from "~/components/ShortcutsDialog";
import { AppShell } from "~/components/shell/AppShell";
// Gmail (docs/GMAIL.md): the sync poll and its status line (and background drafting), for a Gmail mailbox.
import GmailOnly from "~/components/gmail/GmailOnly";
import GmailSync from "~/components/gmail/GmailSync";
import { useHotkeys } from "~/hooks/useHotkeys";
import { MailRouteSync } from "~/hooks/useMailRoute";
import { useUIStore } from "~/hooks/useUIStore";
import { rememberMailbox } from "~/lib/last-mailbox";
import { folderPath, searchPath } from "~/lib/mail-paths";
import { useMailbox } from "~/queries/mailboxes";
import { ApiError } from "~/services/api";

/**
 * The shell's global shortcuts (docs/UI.md "Keyboard"). `/` focuses the
 * list's search bar, or, where there is none on screen (a conversation,
 * Settings), opens the search page with the bar focused.
 */
function GlobalHotkeys({ mailboxId }: { mailboxId: string }) {
	const navigate = useNavigate();
	const startCompose = useUIStore((s) => s.startCompose);
	const setShortcutsOpen = useUIStore((s) => s.setShortcutsOpen);
	const go = (folder: string) => () => navigate(folderPath(mailboxId, folder));

	useHotkeys({
		c: () => startCompose(),
		"g i": go(Folders.INBOX),
		"g s": go(Folders.SENT),
		"g d": go(Folders.DRAFT),
		"g t": go(Folders.TRASH),
		"g a": go(Folders.ARCHIVE),
		"?": () => setShortcutsOpen(true),
		"/": () => {
			const field = document.querySelector<HTMLInputElement>(".o-mail-search input");
			if (field && field.offsetParent !== null) {
				field.focus();
				field.select();
			} else navigate(searchPath(mailboxId, ""));
		},
	});
	return null;
}

/** A link to a mailbox that isn't there: say so in the page's place, inside the frame. */
function MissingMailbox() {
	return (
		<PageFrame
			head={
				<PageHead
					parent={
						<Link to="/" className="o-crumb-link">
							Mailboxes
						</Link>
					}
					title="Mailbox not found"
				/>
			}
		>
			<Panel>
						<SectionMessage
							size="page"
							icon={EnvelopeSimpleIcon}
							title="This mailbox doesn't exist"
							actions={
								<Link to="/" className={btnClass("primary")}>
									See all mailboxes
								</Link>
							}
						>
							It may have been deleted, or the address in this link is wrong.
						</SectionMessage>
			</Panel>
		</PageFrame>
	);
}

/**
 * A mailbox's frame (docs/UI.md "Layout"): the Optic shell with this
 * mailbox's sidebar, the page in the middle, and the agent and compose
 * windows over it while they are open.
 */
export default function MailboxRoute() {
	const { mailboxId } = useParams<{ mailboxId: string }>();
	// Prefetch mailbox data for child components. A 404 means there is no such
	// mailbox (deleted, or a wrong address in the link): say so instead of
	// rendering an inbox, Compose and an agent for data that isn't there.
	const { data: mailbox, error } = useMailbox(mailboxId);
	const missing = error instanceof ApiError && error.status === 404;
	const prevMailboxIdRef = useRef<string | undefined>(undefined);

	// The agent window preferences live in localStorage; read them after the
	// first render so it matches the server's.
	useEffect(() => {
		useUIStore.persist.rehydrate();
	}, []);

	useEffect(() => {
		if (mailbox) rememberMailbox(mailbox.email);
	}, [mailbox]);

	useEffect(() => {
		if (prevMailboxIdRef.current && mailboxId && prevMailboxIdRef.current !== mailboxId) {
			// The conversation closes with the URL; drop the rest of the old mailbox's state.
			useUIStore.setState({ isComposing: false, _previousEmailId: null });
			useUIStore.getState().closeComposeModal();
			useUIStore.getState().closeComposeWindow();
		}
		prevMailboxIdRef.current = mailboxId;
	}, [mailboxId]);

	if (!mailboxId) return null;
	if (missing) {
		return (
			<AppShell mailboxId={null}>
				<MissingMailbox />
			</AppShell>
		);
	}

	return (
		<AppShell
			mailboxId={mailboxId}
			banner={
				<GmailOnly>
					<GmailSync mailboxId={mailboxId} />
				</GmailOnly>
			}
		>
			<MailRouteSync />
			<GlobalHotkeys mailboxId={mailboxId} />
			<Outlet />

			{/* The agent's window (docs/UI.md "Agent"). */}
			<AgentWindow />

			{/*
			 * COMPOSE HOST: the floating compose window (docs/UI.md "Compose"),
			 * driven by useUIStore().compose / openCompose (startCompose too).
			 */}
			<ComposeWindow />
			<ShortcutsDialog />
		</AppShell>
	);
}
