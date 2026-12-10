/**
 * The home page's Gmail card, from `GET /api/v1/gmail/status`: Google not
 * set up on the Gateway (an admin's job), "Connect Gmail" (a full-page trip
 * to Google's consent, which comes back here; the only step), "Reconnect"
 * when Google asks for it, and "Add your Gmail inbox" once connected
 * (`POST /api/v1/gmail/mailboxes`, then the new inbox). Before connecting,
 * it links to Every App's setup page for personal @gmail.com accounts.
 * Nothing on a build without the Gmail routes.
 */
import { EnvelopeSimpleIcon as Mail, PlusIcon as Plus } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Btn, Note, btnClass } from "~/components/optic";
import { isGmailMailbox, needsReconnect, PERSONAL_GMAIL_DOCS } from "~/lib/gmail";
import { useCreateGmailMailbox, useGmailMailboxIds, useGmailStatus } from "~/queries/gmail";
import { useMailbox, useMailboxes } from "~/queries/mailboxes";
import { ApiError } from "~/services/api";

/** A Gateway page: a full-page navigation, which comes back to OpenMail. */
function GatewayLink({ href, children }: { href: string; children: ReactNode }) {
	return (
		<a className={btnClass("secondary", "sm")} href={href}>
			{children}
		</a>
	);
}

export default function ConnectGmailCard() {
	const navigate = useNavigate();
	const { data: status, error } = useGmailStatus();
	const createMailbox = useCreateGmailMailbox();
	// The list holds only the caller's mailboxes and the shared ones, and a Gmail one is never shared.
	const { data: mailboxes = [] } = useMailboxes();
	const hasGmailMailbox = useGmailMailboxIds(mailboxes).size > 0;
	if (!status || error) return null;

	const connection = status.connection;
	const reconnect = needsReconnect(status);
	let description: ReactNode;
	let actions: ReactNode = null;

	const addInbox = () =>
		createMailbox.mutate(undefined, {
			onSuccess: (mailbox) => navigate(`/mailbox/${mailbox.id}`),
			onError: (err) => {
				if (err instanceof ApiError && err.status === 409) toast("Your Gmail inbox is already here.");
				else toast.error((err instanceof Error && err.message) || "Couldn't add your Gmail inbox.");
			},
		});

	const personalGmail = (
		<>
			{" "}
			<a href={PERSONAL_GMAIL_DOCS} target="_blank" rel="noreferrer">
				Using a personal @gmail.com account?
			</a>
		</>
	);

	if (!status.configured) {
		description = (
			<>
				An admin needs to set up Google on the Gateway before you can connect Gmail.
				{personalGmail}
			</>
		);
	} else if (!connection) {
		description = (
			<>
				Connect once, here in OpenMail, to read and answer your Gmail. The agent drafts replies, even while OpenMail
				is closed, and you send them.
				{personalGmail}
			</>
		);
		actions = status.connectUrl && <GatewayLink href={status.connectUrl}>Connect Gmail</GatewayLink>;
	} else if (reconnect) {
		description = "Google needs you to reconnect before OpenMail can reach your Gmail again.";
		actions = status.connectUrl && <GatewayLink href={status.connectUrl}>Reconnect</GatewayLink>;
	} else if (!hasGmailMailbox) {
		description = `Connected as ${connection.label}. Add your Gmail inbox to start.`;
		actions = (
			<Btn variant="secondary" size="sm" pending={createMailbox.isPending} icon={<Plus aria-hidden />} onClick={addInbox}>
				Add your Gmail inbox
			</Btn>
		);
	} else {
		// Connected, with the inbox in the list: nothing to do here.
		return null;
	}

	// An Optic note, as the sending-off note beside it on the Mailboxes page.
	return (
		<Note tone="info" action={actions}>
			<p>
				<b>Gmail.</b> {description}
			</p>
		</Note>
	);
}

/**
 * The "Gmail" tag on a mailbox row: from the row's settings when the list
 * gives them, else from the mailbox's detail (docs/GMAIL.md, "UI needs").
 */
export function GmailMailboxBadge({ mailbox }: { mailbox: { id: string; settings?: unknown } }) {
	const listed = mailbox.settings !== undefined;
	const { data: detail } = useMailbox(listed ? undefined : mailbox.id);
	if (!isGmailMailbox(listed ? mailbox : detail)) return null;
	return (
		<span className="o-ws-tag">
			<Mail aria-hidden />
			Gmail
		</span>
	);
}
