import { ArchiveIcon, CheckIcon, EnvelopeOpenIcon, EnvelopeSimpleIcon, StarIcon, TrashIcon } from "@phosphor-icons/react";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { formatListDate } from "shared/dates";
import { Folders, getFolderDisplayName } from "shared/folders";
import { SenderAvatar } from "~/components/conversation/SenderAvatar";
import { LabelChip } from "~/components/labels/LabelChip";
import { Checkbox } from "~/components/optic";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/components/ui/tooltip";
import { cn } from "~/lib/cn";
import { getSnippetText } from "~/lib/utils";
import type { Email } from "~/types";
import { avatarPerson, isUnread, participantsLabel, rowAddresses } from "./participants";
// Gmail (docs/GMAIL.md): "Drafting reply… 0:42" on a conversation's row.
import { DraftingRowStatus } from "~/components/gmail/DraftingStatus";
import GmailOnly from "~/components/gmail/GmailOnly";

/** Label chips shown before the subject; the rest fold into a "+N" chip. */
const MAX_CHIPS = 2;

export interface RowActions {
	/** Absent where Archive doesn't apply (in Archive). */
	onArchive?: () => void;
	onDelete: () => void;
	/** "Delete forever" (Trash, Spam) instead of "Delete". */
	deleteForever: boolean;
	onToggleRead: () => void;
}

function RowAction({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<button
						type="button"
						className="o-btn o-btn-quiet o-sm o-icon-btn"
						aria-label={label}
						onClick={(e) => {
							e.stopPropagation();
							onClick();
						}}
					/>
				}
			>
				{children}
			</TooltipTrigger>
			<TooltipContent>{label}</TooltipContent>
		</Tooltip>
	);
}

/**
 * One conversation in the list, as an Optic row: who, the subject and its
 * first words, the date. Wide lists read on one line, with a checkbox and a
 * star in front; hovering swaps the date for Archive, Delete and Mark read.
 * Narrow lists (phones) take three lines under an avatar, and the avatar
 * selects the row. The people's addresses are a hover away on their names.
 */
export function MailRow({
	email,
	selfAddress,
	selected,
	focused,
	tabbable,
	hideLabelId,
	showFolder,
	highlight = (text) => text,
	actions,
	onOpen,
	onToggleSelect,
	onToggleStar,
	onFocus,
}: {
	email: Email;
	selfAddress: string;
	/** Checked for bulk actions. */
	selected: boolean;
	/** The keyboard focus (j/k). */
	focused: boolean;
	/** The row Tab lands on (the focused one, else the first). */
	tabbable: boolean;
	/** The label being viewed: its chip is left out. */
	hideLabelId?: string;
	/** Search results name the folder each conversation is in. */
	showFolder?: boolean;
	highlight?: (text: string) => ReactNode;
	actions: RowActions;
	onOpen: (event: MouseEvent | KeyboardEvent) => void;
	onToggleSelect: () => void;
	onToggleStar: () => void;
	onFocus: () => void;
}) {
	const unread = isUnread(email);
	const who = participantsLabel(email, selfAddress);
	const addresses = rowAddresses(email, selfAddress);
	const avatar = avatarPerson(email, selfAddress);
	const count = email.thread_count ?? 1;
	const subject = email.subject?.trim() || "(no subject)";
	const snippet = getSnippetText(email.snippet, 160);
	const date = formatListDate(email.date);
	const labels = (email.labels ?? []).filter((l) => l.id !== hideLabelId);
	const folder = showFolder ? ((email as Email & { folder_name?: string }).folder_name ?? email.folder_id) : null;
	const readLabel = unread ? "Mark as read" : "Mark as unread";
	const rest = labels.slice(MAX_CHIPS);

	return (
		<div
			data-row-id={email.id}
			role="listitem"
			aria-label={`${who}, ${subject}${unread ? ", unread" : ""}${email.starred ? ", starred" : ""}`}
			aria-current={focused || undefined}
			data-checked={selected ? "" : undefined}
			data-unread={unread ? "" : undefined}
			tabIndex={tabbable ? 0 : -1}
			onClick={(e) => onOpen(e)}
			onFocus={(e) => {
				if (e.target === e.currentTarget) onFocus();
			}}
			onKeyDown={(e) => {
				if (e.target === e.currentTarget && e.key === "Enter") {
					e.preventDefault();
					onOpen(e);
				}
			}}
			className="o-row o-mail-row"
		>
			<span className="o-row-lens" aria-hidden />

			<span className="o-cell o-cb o-mail-cb">
				<Checkbox checked={selected} onChange={onToggleSelect} label={`Select "${subject}"`} />
			</span>

			{/* Narrow lists: the avatar selects the row. */}
			<button
				type="button"
				className="o-mail-pick"
				aria-label={`Select "${subject}"`}
				aria-pressed={selected}
				onClick={(e) => {
					e.stopPropagation();
					onToggleSelect();
				}}
			>
				{selected ? (
					<span className="o-avatar o-mail-picked" aria-hidden>
						<CheckIcon weight="bold" />
					</span>
				) : (
					<SenderAvatar sender={avatar.sender} name={avatar.name} self={avatar.self} />
				)}
			</button>

			<button
				type="button"
				className="o-mail-star"
				aria-label={email.starred ? "Unstar" : "Star"}
				aria-pressed={email.starred}
				data-on={email.starred ? "" : undefined}
				onClick={(e) => {
					e.stopPropagation();
					onToggleStar();
				}}
			>
				<StarIcon weight={email.starred ? "fill" : "regular"} aria-hidden />
			</button>

			<span className="o-cell o-mail-who" title={addresses.join(", ")}>
				<span className="o-mail-name">{highlight(who)}</span>
				{count > 1 ? <span className="o-mail-count">{count}</span> : null}
				{/* In Drafts every row is one: only the exception gets a mark. */}
				{email.has_draft && email.folder_id !== Folders.DRAFT ? <span className="o-mail-draft">Draft</span> : null}
			</span>

			<span className="o-cell o-mail-main">
				<GmailOnly>
					<DraftingRowStatus email={email} />
				</GmailOnly>
				{folder ? <span className="o-mail-where">{getFolderDisplayName(folder)}</span> : null}
				{labels.slice(0, MAX_CHIPS).map((label) => (
					<LabelChip key={label.id} label={label} />
				))}
				{rest.length > 0 ? (
					<Tooltip>
						<TooltipTrigger
							render={
								<span
									className="o-tag-chip o-tag-more"
									aria-label={`${rest.length} more ${rest.length === 1 ? "label" : "labels"}: ${rest.map((l) => l.name).join(", ")}`}
								/>
							}
						>
							+{rest.length}
						</TooltipTrigger>
						<TooltipContent>{rest.map((l) => l.name).join(", ")}</TooltipContent>
					</Tooltip>
				) : null}
				<span className="o-mail-subject">{highlight(subject)}</span>
				{snippet ? <span className="o-mail-snippet">{highlight(snippet)}</span> : null}
			</span>

			<span className={cn("o-cell o-mail-when")}>
				<span className="o-mail-date">{date}</span>
				<span className="o-mail-acts">
					{actions.onArchive ? (
						<RowAction label="Archive" onClick={actions.onArchive}>
							<ArchiveIcon aria-hidden />
						</RowAction>
					) : null}
					<RowAction label={actions.deleteForever ? "Delete forever" : "Delete"} onClick={actions.onDelete}>
						<TrashIcon aria-hidden />
					</RowAction>
					<RowAction label={readLabel} onClick={actions.onToggleRead}>
						{unread ? <EnvelopeOpenIcon aria-hidden /> : <EnvelopeSimpleIcon aria-hidden />}
					</RowAction>
				</span>
			</span>
		</div>
	);
}

/** The list while it loads: the same rows, ghosted (Optic rule 11). */
export function MailRowGhost({ index }: { index: number }) {
	return (
		<div className="o-row o-mail-row o-mail-ghost" aria-hidden>
			<span className="o-cell o-cb o-mail-cb">
				<span className="o-ghost" style={{ width: 16, height: 16 }} />
			</span>
			<span className="o-mail-pick">
				<span className="o-avatar o-ghost" />
			</span>
			<span className="o-mail-star">
				<span className="o-ghost" style={{ width: 14, height: 14, borderRadius: 7 }} />
			</span>
			<span className="o-cell o-mail-who">
				<span className="o-ghost" style={{ width: `${48 + ((index * 23) % 36)}%` }} />
			</span>
			<span className="o-cell o-mail-main">
				<span className="o-ghost" style={{ width: `${44 + ((index * 17) % 40)}%` }} />
			</span>
			<span className="o-cell o-mail-when">
				<span className="o-ghost" style={{ width: 40, marginLeft: "auto" }} />
			</span>
		</div>
	);
}
