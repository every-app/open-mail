/**
 * The mailbox settings page's Gmail section (docs/GMAIL.md): the Google
 * account the inbox mirrors, and Reconnect. Nothing for a native inbox, or
 * for someone else's view of it.
 */
import { Row, Section, btnClass } from "~/components/optic";
import { isGmailMailbox } from "~/lib/gmail";
import { useGmailStatus } from "~/queries/gmail";
import type { PortMailbox } from "~/services/gmail-api";

export default function GmailSettings({ mailbox }: { mailbox: PortMailbox }) {
	const { data: status } = useGmailStatus();
	if (!isGmailMailbox(mailbox) || !status?.connection) return null;

	return (
		<Section
			title="Gmail"
			description={`Connected as ${status.connection.label}. OpenMail keeps this inbox in sync and drafts replies in Gmail, also while it's closed. Send in OpenMail sends through your Gmail; AI clients only save drafts.`}
		>
			<Row label="Google connection" description="Reconnect if Google stops letting OpenMail reach your Gmail.">
				{/* A Gateway page: a full-page navigation, which comes back to OpenMail. */}
				{status.connectUrl && (
					<a className={btnClass("secondary", "sm")} href={status.connectUrl}>
						Reconnect
					</a>
				)}
			</Row>
		</Section>
	);
}
