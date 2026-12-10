// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { useQueryClient } from "@tanstack/react-query";
import {
	ArchiveIcon,
	FileIcon,
	FolderDashedIcon,
	FolderSimpleIcon,
	PaperPlaneTiltIcon,
	ProhibitIcon,
	TagIcon,
	TrashIcon,
	TrayIcon,
} from "@phosphor-icons/react";
import { type ComponentType, useMemo } from "react";
import { Link } from "react-router";
import { Folders, getFolderDisplayName, SYSTEM_FOLDER_IDS } from "shared/folders";
import EmailPanel from "~/components/EmailPanel";
import { LabelDot } from "~/components/labels/LabelChip";
import { ListEmpty } from "~/components/list/ListEmpty";
import { MailList } from "~/components/list/MailList";
import { usePageParam } from "~/components/list/usePageParam";
import { btnClass } from "~/components/optic";
import { useDocumentTitle } from "~/hooks/useDocumentTitle";
import { useMailRoute } from "~/hooks/useMailRoute";
import { folderPath } from "~/lib/mail-paths";
import { mailboxDisplayName } from "~/lib/utils";
import { useEmails } from "~/queries/emails";
import { useFolders } from "~/queries/folders";
import { queryKeys } from "~/queries/keys";
import { useLabels } from "~/queries/labels";
import { useMailbox } from "~/queries/mailboxes";
import type { Email } from "~/types";

const PAGE_SIZE = 25;
const NO_EMAILS: Email[] = [];

/** What fills each folder; a description may name the mailbox's address. */
const FOLDER_EMPTY_STATES: Record<
	string,
	{
		icon: ComponentType<{ "aria-hidden"?: boolean }>;
		title: string;
		description: string | ((address: string) => string);
		showCompose?: boolean;
	}
> = {
	[Folders.INBOX]: {
		icon: TrayIcon,
		title: "Inbox is empty",
		description: (address) => `Mail sent to ${address} lands here.`,
		showCompose: true,
	},
	[Folders.SENT]: {
		icon: PaperPlaneTiltIcon,
		title: "No sent emails",
		description: "Emails you send will show up here.",
		showCompose: true,
	},
	[Folders.DRAFT]: {
		icon: FileIcon,
		title: "No drafts yet",
		description:
			"Anything you save from Compose lands here, and so do the replies the agent drafts for you to review and send.",
		showCompose: true,
	},
	[Folders.ARCHIVE]: {
		icon: ArchiveIcon,
		title: "Archive is empty",
		description: "Move emails here to keep your inbox clean without deleting them.",
	},
	[Folders.TRASH]: {
		icon: TrashIcon,
		title: "Trash is empty",
		description: "Move emails here to set them aside. Delete removes them for good.",
	},
	[Folders.SPAM]: {
		icon: ProhibitIcon,
		title: "No spam",
		description: "Mail flagged as spam lands here.",
	},
};

function FolderEmpty({ folder, name, address }: { folder: string; name: string; address: string }) {
	const config = FOLDER_EMPTY_STATES[folder] ?? {
		icon: FolderSimpleIcon,
		title: `Nothing in ${name} yet`,
		description: 'Select conversations in any folder and use "Move to" to file them here.',
	};
	return (
		<ListEmpty
			icon={config.icon}
			title={config.title}
			description={typeof config.description === "function" ? config.description(address) : config.description}
			showCompose={config.showCompose}
		/>
	);
}

/**
 * A folder's or a label's conversations (docs/UI.md "List"), or, with
 * `:emailId` in the URL, that conversation over the whole pane. The list
 * stays mounted (hidden) under an open conversation, so its selection and
 * focus are still there on the way back.
 */
export default function EmailListRoute() {
	const { mailboxId, folder, labelId, emailId } = useMailRoute();
	const [page, setPage] = usePageParam();
	const queryClient = useQueryClient();
	const { data: mailbox } = useMailbox(mailboxId);
	const { data: folders = [], isSuccess: foldersLoaded } = useFolders(mailboxId);
	const { data: labels, isLoading: labelsLoading } = useLabels(labelId ? mailboxId : undefined);

	const params = useMemo(
		() => ({
			...(labelId ? { label: labelId } : { folder: folder || Folders.INBOX }),
			page: String(page),
			limit: String(PAGE_SIZE),
		}),
		[folder, labelId, page],
	);
	const { data, isLoading, error, isFetching, refetch } = useEmails(mailboxId, params, { refetchInterval: 30_000 });

	const label = labelId ? labels?.find((l) => l.id === labelId) : undefined;
	const viewName = labelId
		? (label?.name ?? (labelsLoading ? "" : "Label"))
		: (folders.find((f) => f.id === folder)?.name ?? getFolderDisplayName(folder || Folders.INBOX));
	useDocumentTitle(viewName || undefined, mailboxDisplayName(mailbox, mailboxId));

	if (!mailboxId) return null;
	const address = mailbox?.email ?? mailboxId;

	const refresh = () => {
		void queryClient.invalidateQueries({ queryKey: queryKeys.folders.list(mailboxId) });
		if (labelId) void queryClient.invalidateQueries({ queryKey: queryKeys.labels.list(mailboxId) });
		return refetch();
	};

	const title = label ? (
		<span className="o-mail-title-label">
			<LabelDot color={label.color} />
			<span>{label.name}</span>
		</span>
	) : (
		viewName
	);

	// A folder slug that names no folder (a stale or mistyped link); system folders always exist.
	const unknownFolder =
		!labelId &&
		!!folder &&
		foldersLoaded &&
		!(SYSTEM_FOLDER_IDS as readonly string[]).includes(folder) &&
		!folders.some((f) => f.id === folder);

	const empty = unknownFolder ? (
		<ListEmpty icon={FolderDashedIcon} title="This folder doesn't exist" description="It may have been deleted, or the link is wrong.">
			<Link className={btnClass("secondary")} to={folderPath(mailboxId, Folders.INBOX)}>
				Back to Inbox
			</Link>
		</ListEmpty>
	) : labelId ? (
		label || labelsLoading ? (
			<ListEmpty
				icon={TagIcon}
				title="No conversations with this label"
				description='Select conversations in any folder and use "Label as" (or press l) to add it.'
			/>
		) : (
			<ListEmpty icon={TagIcon} title="This label doesn't exist" description="It may have been renamed or deleted." />
		)
	) : (
		<FolderEmpty folder={folder || Folders.INBOX} name={typeof viewName === "string" ? viewName : "this folder"} address={address} />
	);

	return (
		<>
			<MailList
				mailboxId={mailboxId}
				title={title}
				emails={data?.emails ?? NO_EMAILS}
				total={data?.totalCount ?? 0}
				page={page}
				pageSize={PAGE_SIZE}
				onPageChange={setPage}
				isLoading={isLoading}
				error={error}
				isFetching={isFetching}
				onRefresh={refresh}
				empty={empty}
				folder={labelId ? undefined : folder || Folders.INBOX}
				labelId={labelId}
				selfAddress={address}
				hidden={!!emailId}
			/>
			{emailId && <EmailPanel emailId={emailId} />}
		</>
	);
}
