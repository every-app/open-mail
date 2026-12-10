import {
	ArchiveIcon,
	ArrowClockwiseIcon,
	CaretDownIcon,
	CaretLeftIcon,
	CaretRightIcon,
	DotsThreeIcon,
	EnvelopeOpenIcon,
	EnvelopeSimpleIcon,
	FolderSimpleIcon,
	ProhibitIcon,
	ShieldCheckIcon,
	TagIcon,
	TrashIcon,
	TrayIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { type LabelTarget, LabelPicker } from "~/components/labels/LabelPicker";
import { Checkbox } from "~/components/optic";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/components/ui/tooltip";
import { cn } from "~/lib/cn";
import type { Folder } from "~/types";

export type SelectFilter = "all" | "none" | "read" | "unread" | "starred" | "unstarred";

const SELECT_ITEMS: { filter: SelectFilter; label: string }[] = [
	{ filter: "all", label: "All" },
	{ filter: "none", label: "None" },
	{ filter: "read", label: "Read" },
	{ filter: "unread", label: "Unread" },
	{ filter: "starred", label: "Starred" },
	{ filter: "unstarred", label: "Unstarred" },
];

const ICON_BTN = "o-btn o-btn-quiet o-sm o-icon-btn";

/** A quiet icon button with its name in a tooltip. */
function HeadButton({
	label,
	onClick,
	disabled,
	children,
}: {
	label: string;
	onClick: () => void;
	disabled?: boolean;
	children: ReactNode;
}) {
	return (
		<Tooltip>
			<TooltipTrigger
				render={<button type="button" className={ICON_BTN} aria-label={label} disabled={disabled} onClick={onClick} />}
			>
				{children}
			</TooltipTrigger>
			<TooltipContent side="bottom">{label}</TooltipContent>
		</Tooltip>
	);
}

/**
 * The list panel's head row: select all (and the select menu), then on the
 * right where this page sits in the list, Refresh, More, and newer/older.
 */
export function MailListHead({
	selectState,
	onSelect,
	onRefresh,
	isRefreshing,
	onMarkAllRead,
	canMarkAllRead,
	page,
	pageSize,
	total,
	onPageChange,
	selectable,
	bare,
}: {
	selectState: "all" | "some" | "none";
	onSelect: (filter: SelectFilter) => void;
	onRefresh: () => void;
	isRefreshing: boolean;
	onMarkAllRead: () => void;
	canMarkAllRead: boolean;
	page: number;
	pageSize: number;
	total: number;
	onPageChange: (page: number) => void;
	/** False while there are no rows to select. */
	selectable: boolean;
	/** The list loaded empty: only Refresh, no controls over nothing. */
	bare?: boolean;
}) {
	if (bare)
		return (
			<header className="o-res-head o-mail-head">
				<span className="o-grow" />
				<HeadButton label={isRefreshing ? "Refreshing…" : "Refresh"} onClick={onRefresh}>
					<ArrowClockwiseIcon aria-hidden className={cn(isRefreshing && "o-mail-spin")} />
				</HeadButton>
			</header>
		);
	const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
	const last = Math.min(page * pageSize, total);
	const hasNewer = page > 1;
	const hasOlder = last < total;

	return (
		<header className="o-res-head o-mail-head">
			<span className="o-mail-selectall">
				{selectable ? (
					<Checkbox
						checked={selectState === "all"}
						indeterminate={selectState === "some"}
						onChange={() => onSelect(selectState === "none" ? "all" : "none")}
						label={selectState === "none" ? "Select all" : "Clear selection"}
					/>
				) : (
					<span className="o-mail-cbx-off" aria-hidden />
				)}
				<DropdownMenu>
					<DropdownMenuTrigger
						disabled={!selectable}
						render={<button type="button" className={cn(ICON_BTN, "o-mail-select-menu")} aria-label="Select by" />}
					>
						<CaretDownIcon aria-hidden />
					</DropdownMenuTrigger>
					<DropdownMenuContent align="start" className="w-36">
						<DropdownMenuGroup>
							<DropdownMenuLabel>Select</DropdownMenuLabel>
							{SELECT_ITEMS.map((item) => (
								<DropdownMenuItem key={item.filter} onClick={() => onSelect(item.filter)}>
									{item.label}
								</DropdownMenuItem>
							))}
						</DropdownMenuGroup>
					</DropdownMenuContent>
				</DropdownMenu>
			</span>
			<span className="o-grow" />
			{total > 0 ? (
				<span className="o-mail-range">
					{first}–{last} of {total}
				</span>
			) : null}
			<HeadButton label={isRefreshing ? "Refreshing…" : "Refresh"} onClick={onRefresh}>
				<ArrowClockwiseIcon aria-hidden className={cn(isRefreshing && "o-mail-spin")} />
			</HeadButton>
			<DropdownMenu>
				<DropdownMenuTrigger render={<button type="button" className={ICON_BTN} aria-label="More" />}>
					<DotsThreeIcon aria-hidden weight="bold" />
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className="w-52">
					<DropdownMenuItem disabled={!canMarkAllRead} onClick={onMarkAllRead}>
						<EnvelopeOpenIcon />
						Mark all as read
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
			<span className="o-pager">
				<HeadButton label="Newer" onClick={() => onPageChange(page - 1)} disabled={!hasNewer}>
					<CaretLeftIcon aria-hidden />
				</HeadButton>
				<HeadButton label="Older" onClick={() => onPageChange(page + 1)} disabled={!hasOlder}>
					<CaretRightIcon aria-hidden />
				</HeadButton>
			</span>
		</header>
	);
}

export interface BulkActions {
	count: number;
	onArchive?: () => void;
	/** "Report spam", or "Not spam" in Spam. */
	spam?: { label: string; onClick: () => void };
	/** Delete (to Trash) or Delete forever (Trash, Spam). */
	onDelete: () => void;
	deleteForever: boolean;
	onMoveToInbox?: () => void;
	/** Mark read when any selected conversation is unread, else mark unread. */
	anyUnread: boolean;
	onMarkRead: () => void;
	onMarkUnread: () => void;
	moveTargets: Folder[];
	onMoveTo: (folder: Folder) => void;
	mailboxId: string;
	labelTargets: LabelTarget[];
	labelPickerOpen: boolean;
	onLabelPickerOpenChange: (open: boolean) => void;
}

/** One action in the selection dock: an icon and a word (the word hides on phones). */
function DockButton({
	label,
	icon,
	onClick,
	danger,
}: {
	label: string;
	icon: ReactNode;
	onClick: () => void;
	danger?: boolean;
}) {
	return (
		<button
			type="button"
			className={cn("o-btn o-btn-quiet", danger && "o-btn-danger")}
			aria-label={label}
			title={label}
			onClick={onClick}
		>
			{icon}
			<span className="o-t">{label}</span>
		</button>
	);
}

/** What the selection dock offers for the selected conversations. */
export function MailBulkActions({ bulk }: { bulk: BulkActions }) {
	return (
		<>
			{bulk.onArchive ? <DockButton label="Archive" icon={<ArchiveIcon aria-hidden />} onClick={bulk.onArchive} /> : null}
			{bulk.onMoveToInbox ? (
				<DockButton label="Move to Inbox" icon={<TrayIcon aria-hidden />} onClick={bulk.onMoveToInbox} />
			) : null}
			{bulk.anyUnread ? (
				<DockButton label="Mark as read" icon={<EnvelopeOpenIcon aria-hidden />} onClick={bulk.onMarkRead} />
			) : (
				<DockButton label="Mark as unread" icon={<EnvelopeSimpleIcon aria-hidden />} onClick={bulk.onMarkUnread} />
			)}
			<LabelPicker
				mailboxId={bulk.mailboxId}
				targets={bulk.labelTargets}
				open={bulk.labelPickerOpen}
				onOpenChange={bulk.onLabelPickerOpenChange}
				trigger={
					<button type="button" className="o-btn o-btn-quiet" aria-label="Label as" title="Label as (l)">
						<TagIcon aria-hidden />
						<span className="o-t">Label as</span>
					</button>
				}
			/>
			<DropdownMenu>
				<DropdownMenuTrigger
					render={<button type="button" className="o-btn o-btn-quiet" aria-label="Move to" title="Move to" />}
				>
					<FolderSimpleIcon aria-hidden />
					<span className="o-t">Move to</span>
				</DropdownMenuTrigger>
				<DropdownMenuContent side="top" className="w-48">
					<DropdownMenuGroup>
						<DropdownMenuLabel>Move to</DropdownMenuLabel>
						{bulk.moveTargets.map((folder) => (
							<DropdownMenuItem key={folder.id} onClick={() => bulk.onMoveTo(folder)}>
								{folder.name}
							</DropdownMenuItem>
						))}
					</DropdownMenuGroup>
				</DropdownMenuContent>
			</DropdownMenu>
			{bulk.spam ? (
				<DockButton
					label={bulk.spam.label}
					icon={bulk.spam.label === "Not spam" ? <ShieldCheckIcon aria-hidden /> : <ProhibitIcon aria-hidden />}
					onClick={bulk.spam.onClick}
				/>
			) : null}
			<DockButton
				label={bulk.deleteForever ? "Delete forever" : "Delete"}
				icon={<TrashIcon aria-hidden />}
				onClick={bulk.onDelete}
				danger={bulk.deleteForever}
			/>
		</>
	);
}
