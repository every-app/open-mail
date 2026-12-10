// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import {
	ArchiveIcon,
	CaretLeftIcon,
	CaretRightIcon,
	CodeIcon,
	DotsThreeIcon,
	EnvelopeSimpleIcon,
	FolderSimpleIcon,
	ProhibitIcon,
	ShieldCheckIcon,
	StarIcon,
	TagIcon,
	TrashIcon,
	TrayIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Folders } from "shared/folders";
import { IconTooltip } from "~/components/conversation/IconTooltip";
import { LabelPicker, type LabelTarget } from "~/components/labels/LabelPicker";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/components/ui/tooltip";
import type { Folder } from "~/types";

/** "3 of 25" and the newer/older arrows, from the list the conversation was opened from. */
export interface ListPosition {
	position: number;
	total: number;
	onNewer?: () => void;
	onOlder?: () => void;
}

interface EmailPanelToolbarProps {
	mailboxId: string;
	/** The folder the conversation is in (the route's, else its message's). */
	folderId: string;
	moveToFolders: Folder[];
	labelTarget: LabelTarget;
	labelPickerOpen: boolean;
	onLabelPickerOpenChange: (open: boolean) => void;
	listPosition: ListPosition | null;
	starred: boolean;
	onToggleStar: () => void;
	onArchive: () => void;
	onMoveToInbox: () => void;
	onSpam: () => void;
	onNotSpam: () => void;
	onTrash: () => void;
	onDeleteForever: () => void;
	onMarkUnread: () => void;
	onMove: (folder: Folder) => void;
	onShowOriginal: () => void;
}

const ICON_BTN = "o-btn o-btn-quiet o-icon-btn";

/** A quiet icon button with its name (and shortcut) in a tooltip. */
function Action({
	label,
	tip,
	onClick,
	disabled,
	pressed,
	children,
}: {
	label: string;
	tip?: string;
	onClick?: () => void;
	disabled?: boolean;
	pressed?: boolean;
	children: ReactNode;
}) {
	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<button
						type="button"
						className={ICON_BTN}
						aria-label={label}
						aria-pressed={pressed}
						disabled={disabled}
						onClick={onClick}
					/>
				}
			>
				{children}
			</TooltipTrigger>
			<TooltipContent side="bottom">{tip ?? label}</TooltipContent>
		</Tooltip>
	);
}

/**
 * The conversation's actions, on the right of its title row (Optic rule 10:
 * the way back leads the row, the actions act on the object): star, archive
 * or move to Inbox, spam, delete, mark unread, move, label, more; then where
 * it sits in the list it was opened from, with newer and older.
 */
export default function EmailPanelToolbar({
	mailboxId,
	folderId,
	moveToFolders,
	labelTarget,
	labelPickerOpen,
	onLabelPickerOpenChange,
	listPosition,
	starred,
	onToggleStar,
	onArchive,
	onMoveToInbox,
	onSpam,
	onNotSpam,
	onTrash,
	onDeleteForever,
	onMarkUnread,
	onMove,
	onShowOriginal,
}: EmailPanelToolbarProps) {
	const inTrash = folderId === Folders.TRASH;
	const inSpam = folderId === Folders.SPAM;
	const inArchive = folderId === Folders.ARCHIVE;
	// Sent copies and drafts aren't archived or reported (Gmail offers neither there).
	const ownMail = folderId === Folders.SENT || folderId === Folders.DRAFT;

	return (
		<div className="o-conv-actions" role="toolbar" aria-label="Conversation">
			<Action
				label={starred ? "Unstar conversation" : "Star conversation"}
				tip={starred ? "Starred (s)" : "Star (s)"}
				pressed={starred}
				onClick={onToggleStar}
			>
				<StarIcon weight={starred ? "fill" : "regular"} className={starred ? "o-conv-star-on" : undefined} aria-hidden />
			</Action>

			{inArchive || inTrash ? (
				<Action label="Move to Inbox" tip="Move to Inbox (e)" onClick={onMoveToInbox}>
					<TrayIcon aria-hidden />
				</Action>
			) : !inSpam && !ownMail ? (
				<Action label="Archive" tip="Archive (e)" onClick={onArchive}>
					<ArchiveIcon aria-hidden />
				</Action>
			) : null}

			{inSpam ? (
				<button type="button" className="o-btn o-btn-quiet" onClick={onNotSpam}>
					<ShieldCheckIcon aria-hidden />
					Not spam
				</button>
			) : !inTrash && !ownMail ? (
				<Action label="Report spam" tip="Report spam (!)" onClick={onSpam}>
					<ProhibitIcon aria-hidden />
				</Action>
			) : null}

			{inTrash || inSpam ? (
				<button type="button" className="o-btn o-btn-quiet o-btn-danger" onClick={onDeleteForever}>
					<TrashIcon aria-hidden />
					Delete forever
				</button>
			) : (
				<Action label="Delete" tip="Delete (#)" onClick={onTrash}>
					<TrashIcon aria-hidden />
				</Action>
			)}

			<Action label="Mark as unread" tip="Mark as unread (Shift+U)" onClick={onMarkUnread}>
				<EnvelopeSimpleIcon aria-hidden />
			</Action>

			<DropdownMenu>
				<IconTooltip label="Move to" side="bottom">
					<DropdownMenuTrigger render={<button type="button" className={ICON_BTN} aria-label="Move to" />}>
						<FolderSimpleIcon aria-hidden />
					</DropdownMenuTrigger>
				</IconTooltip>
				<DropdownMenuContent align="end" className="w-48">
					<DropdownMenuGroup>
						<DropdownMenuLabel>Move to</DropdownMenuLabel>
						{moveToFolders.map((f) => (
							<DropdownMenuItem key={f.id} onClick={() => onMove(f)}>
								{f.name}
							</DropdownMenuItem>
						))}
					</DropdownMenuGroup>
				</DropdownMenuContent>
			</DropdownMenu>

			<Tooltip>
				<LabelPicker
					mailboxId={mailboxId}
					targets={[labelTarget]}
					open={labelPickerOpen}
					onOpenChange={onLabelPickerOpenChange}
					align="end"
					trigger={
						<TooltipTrigger render={<button type="button" className={ICON_BTN} aria-label="Label as" />}>
							<TagIcon aria-hidden />
						</TooltipTrigger>
					}
				/>
				<TooltipContent side="bottom">Label as (l)</TooltipContent>
			</Tooltip>

			<DropdownMenu>
				<IconTooltip label="More" side="bottom">
					<DropdownMenuTrigger render={<button type="button" className={ICON_BTN} aria-label="More actions" />}>
						<DotsThreeIcon weight="bold" aria-hidden />
					</DropdownMenuTrigger>
				</IconTooltip>
				<DropdownMenuContent align="end" className="w-48">
					<DropdownMenuItem onClick={onShowOriginal}>
						<CodeIcon />
						Show original
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>

			{listPosition && (
				<>
					<span className="o-conv-sep" aria-hidden />
					<span className="o-conv-pos">
						{listPosition.position} of {listPosition.total}
					</span>
					<Action label="Newer" tip="Newer (k)" onClick={listPosition.onNewer} disabled={!listPosition.onNewer}>
						<CaretLeftIcon aria-hidden />
					</Action>
					<Action label="Older" tip="Older (j)" onClick={listPosition.onOlder} disabled={!listPosition.onOlder}>
						<CaretRightIcon aria-hidden />
					</Action>
				</>
			)}
		</div>
	);
}
