import { PencilLineIcon as PenLine, PaperPlaneTiltIcon as Send } from "@phosphor-icons/react";
import { type ReactNode, useState } from "react";
import { Btn, ConfirmAction } from "~/components/optic";
import { formatListDate, htmlToPlainText } from "~/lib/utils";
import type { Email } from "~/types";
import { shortRecipients } from "./people";
import { SenderAvatar } from "./SenderAvatar";

/** The text a draft would send, without the quoted message under it. */
function draftText(body: string | null | undefined): string {
	const html = body || "";
	const quote = html.search(/<blockquote/i);
	return htmlToPlainText(quote >= 0 ? html.slice(0, quote) : html).trim();
}

/**
 * A draft in the conversation (usually the agent's reply), waiting for a
 * person: an entry in the thread like a message, written as the mailbox
 * would send it (avatar, name, who it goes to, the text in reading type),
 * marked "Draft · needs review" in the accent's text (work to review, not an
 * error; words, not a pill), on a faint accent wash, with Send, Edit and
 * Discard under it. Discarding asks first, naming who the draft was for.
 */
export function DraftCard({
	draft,
	selfAddress,
	selfName,
	isSending,
	onEdit,
	onSend,
	onDiscard,
	extraActions,
}: {
	draft: Email;
	selfAddress?: string;
	/** What the mailbox is called, the draft's sender. */
	selfName?: string;
	isSending: boolean;
	onEdit: () => void;
	onSend: () => void;
	onDiscard: () => void;
	/** More buttons after Edit (Gmail's "Open in Gmail", docs/GMAIL.md). */
	extraActions?: ReactNode;
}) {
	const text = draftText(draft.body);
	const recipients = shortRecipients(draft.recipient, draft.cc, selfAddress);
	const [confirming, setConfirming] = useState(false);
	return (
		<article className="o-conv-msg o-conv-draft" aria-label="Draft reply">
			<div className="o-conv-msg-row">
				<SenderAvatar sender={draft.sender || selfAddress || ""} name={selfName} self className="o-conv-avatar" />
				<div className="min-w-0 flex-1">
					<div className="flex min-w-0 items-center gap-2 pt-px">
						<span className="o-conv-name o-conv-name-lg">{selfName || "Draft"}</span>
						<span className="o-conv-draft-mark">
							<PenLine aria-hidden />
							Draft · needs review
						</span>
						<span className="o-conv-date ml-auto">{formatListDate(draft.date)}</span>
					</div>
					{recipients && <div className="o-conv-to o-conv-to-static">{recipients}</div>}
					<button type="button" onClick={onEdit} className="o-conv-draft-text" aria-label="Edit draft">
						{text ? (
							<span className="line-clamp-[16] block">
								{text.split(/\n\s*\n+/).map((paragraph, i) => (
									<span key={i} className="mb-[10px] block whitespace-pre-line last:mb-0">
										{paragraph.trim()}
									</span>
								))}
							</span>
						) : (
							<span className="o-conv-empty">(empty draft)</span>
						)}
					</button>
					<div className="o-conv-draft-acts">
						<Btn variant="primary" onClick={onSend} pending={isSending} icon={<Send aria-hidden />}>
							{isSending ? "Sending…" : "Send"}
						</Btn>
						<Btn onClick={onEdit} disabled={isSending} icon={<PenLine aria-hidden />}>
							Edit
						</Btn>
						{extraActions}
						{/* Labelled, not a bare can: the title row's trash moves the
						    conversation; this one deletes the draft (and asks). */}
						<Btn variant="quiet" onClick={() => setConfirming(true)} disabled={isSending}>
							Discard
						</Btn>
					</div>
				</div>
			</div>
			{confirming ? (
				<ConfirmAction
					title={recipients ? `Discard the draft ${recipients}?` : "Discard this draft?"}
					confirmLabel="Discard draft"
					onClose={() => setConfirming(false)}
					onConfirm={() => {
						setConfirming(false);
						onDiscard();
					}}
				>
					It is deleted from Drafts and won't be sent. This can't be undone.
				</ConfirmAction>
			) : null}
		</article>
	);
}
