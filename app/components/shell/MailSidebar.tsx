import {
	ArchiveIcon,
	CaretLeftIcon,
	FileIcon,
	FolderIcon,
	PaperPlaneTiltIcon,
	PencilSimpleIcon,
	PlusIcon,
	ProhibitIcon,
	StarIcon,
	TrashIcon,
	TrayIcon,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { type ComponentType, useMemo, useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router";
import { Folders, SYSTEM_FOLDER_IDS } from "shared/folders";
import { Btn } from "~/components/optic";
import { AccountFooter } from "~/components/shell/AccountFooter";
import { CreateFolderDialog } from "~/components/shell/CreateFolderDialog";
import { MailboxSwitcher } from "~/components/shell/MailboxSwitcher";
import { NavGroup } from "~/components/shell/NavGroup";
import SidebarLabels from "~/components/SidebarLabels";
import {
	Sidebar as UiSidebar,
	SidebarContent,
	SidebarGroup,
	SidebarGroupContent,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuBadge,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from "~/components/ui/sidebar";
import { useUIStore } from "~/hooks/useUIStore";
import { cn } from "~/lib/cn";
import { folderPath, mailboxPath } from "~/lib/mail-paths";
import { useEmails } from "~/queries/emails";
import { useFolders } from "~/queries/folders";
import { meQuery } from "~/services/api";

type Icon = ComponentType<{ className?: string; weight?: "regular" | "fill" }>;

const STARRED_QUERY = "is:starred";

const SYSTEM_ITEMS: { id: string; label: string; icon: Icon }[] = [
	{ id: Folders.INBOX, label: "Inbox", icon: TrayIcon },
	{ id: "starred", label: "Starred", icon: StarIcon },
	{ id: Folders.SENT, label: "Sent", icon: PaperPlaneTiltIcon },
	{ id: Folders.DRAFT, label: "Drafts", icon: FileIcon },
	{ id: Folders.ARCHIVE, label: "Archive", icon: ArchiveIcon },
	{ id: Folders.SPAM, label: "Spam", icon: ProhibitIcon },
	{ id: Folders.TRASH, label: "Trash", icon: TrashIcon },
];

/**
 * One row of the sidebar's navigation, as OpenSEO's: an icon, the label and
 * a count on the right. The current page is a glass lozenge.
 */
function decodedPath(pathname: string): string {
	try {
		return decodeURIComponent(pathname);
	} catch {
		return pathname;
	}
}

export function SidebarNavLink({
	to,
	icon: Icon,
	label,
	count,
	emphasize = true,
	active,
}: {
	to: string;
	icon: Icon;
	label: string;
	count?: number;
	/** Unread counts are bold, as in every mail app; Drafts' total isn't. */
	emphasize?: boolean;
	/** Overrides the path match (Starred is a search). */
	active?: boolean;
}) {
	const { setOpenMobile } = useSidebar();
	const { pathname } = useLocation();
	const hasCount = count != null && count > 0;
	// Matched on the decoded path: a link from outside the app may spell the
	// address with %40, which a plain path match would miss.
	const base = to.split("?")[0];
	const here = decodedPath(pathname);
	const current = active ?? (here === base || here.startsWith(`${base}/`));
	return (
		<SidebarMenuItem>
			<Link to={to} onClick={() => setOpenMobile(false)} aria-current={current ? "page" : undefined}>
				<SidebarMenuButton
					render={<span />}
					isActive={current}
					className={cn("o-nav-row", hasCount && emphasize && "o-nav-unread")}
				>
					<Icon className="size-4" />
					<span className="truncate">{label}</span>
				</SidebarMenuButton>
			</Link>
			{hasCount ? (
				<SidebarMenuBadge className={cn("top-1.5 o-nav-count", emphasize && "o-nav-count-unread")}>
					{count}
					<span className="o-sr">{emphasize ? " unread" : ""}</span>
				</SidebarMenuBadge>
			) : null}
		</SidebarMenuItem>
	);
}

/**
 * The way back up, first in the sidebar as in every Every App app. The row
 * keeps its height while the gateway's URL loads so the header doesn't jump.
 */
function EveryAppLink() {
	const { data: me, isPending } = useQuery({ ...meQuery, retry: false });
	if (!isPending && !me?.gatewayUrl) return null;
	return (
		<a
			href={me?.gatewayUrl ?? undefined}
			aria-label="Back to Every App"
			className={cn(
				"mb-1 inline-flex h-7 w-fit items-center gap-0.5 rounded-md pr-2 pl-0.5 text-sm text-sidebar-foreground/60 transition-colors hover:text-sidebar-foreground",
				isPending && "invisible",
			)}
		>
			<CaretLeftIcon className="size-4" aria-hidden />
			<span>Every App</span>
		</a>
	);
}

/** OpenMail's mark and name, linking to the mailboxes. */
function Brand({ onNavigate }: { onNavigate?: () => void }) {
	return (
		<Link to="/" onClick={onNavigate} className="o-brand o-mail-brand px-2 pt-0.5 pb-3">
			<img src="/favicon.svg" alt="" width={18} height={18} aria-hidden />
			OpenMail
		</Link>
	);
}

/** The mailbox's folders, its own folders and its labels. */
function MailboxNav({ mailboxId }: { mailboxId: string }) {
	const { data: folders = [] } = useFolders(mailboxId);
	// Drafts shows its total, which the folder list doesn't carry.
	const { data: drafts } = useEmails(mailboxId, { folder: Folders.DRAFT, page: "1", limit: "1" });
	const location = useLocation();
	const [searchParams] = useSearchParams();
	const [creatingFolder, setCreatingFolder] = useState(false);

	const isStarredView =
		/\/search(\/|$)/.test(location.pathname) && searchParams.get("q")?.trim() === STARRED_QUERY;
	const customFolders = useMemo(
		// Upstream's SYSTEM_FOLDER_IDS leaves Spam out; it's a system folder here.
		() => folders.filter((f) => f.id !== Folders.SPAM && !(SYSTEM_FOLDER_IDS as readonly string[]).includes(f.id)),
		[folders],
	);
	const unread = (id: string) => folders.find((f) => f.id === id)?.unreadCount ?? 0;

	return (
		<nav aria-label="Mail">
			<SidebarGroup className="py-1">
				<SidebarGroupContent>
					<SidebarMenu>
						{SYSTEM_ITEMS.map((item) =>
							item.id === "starred" ? (
								<SidebarNavLink
									key={item.id}
									to={`${mailboxPath(mailboxId)}/search?q=${encodeURIComponent(STARRED_QUERY)}`}
									icon={item.icon}
									label={item.label}
									active={isStarredView}
								/>
							) : (
								<SidebarNavLink
									key={item.id}
									to={folderPath(mailboxId, item.id)}
									icon={item.icon}
									label={item.label}
									count={item.id === Folders.DRAFT ? drafts?.totalCount : unread(item.id)}
									emphasize={item.id !== Folders.DRAFT}
								/>
							),
						)}
					</SidebarMenu>
				</SidebarGroupContent>
			</SidebarGroup>

			<NavGroup label="Folders" addLabel="New folder" onAdd={() => setCreatingFolder(true)}>
				{customFolders.length > 0 ? (
					<SidebarGroupContent>
						<SidebarMenu>
							{customFolders.map((folder) => (
								<SidebarNavLink
									key={folder.id}
									to={folderPath(mailboxId, folder.id)}
									icon={FolderIcon}
									label={folder.name}
									count={folder.unreadCount}
								/>
							))}
						</SidebarMenu>
					</SidebarGroupContent>
				) : null}
			</NavGroup>

			<SidebarLabels mailboxId={mailboxId} />

			<CreateFolderDialog mailboxId={mailboxId} open={creatingFolder} onOpenChange={setCreatingFolder} />
		</nav>
	);
}

/**
 * OpenMail's sidebar, built as OpenSEO's: the way back to Every App, the
 * mark, the mailbox box (switch mailboxes, its settings behind the gear),
 * Compose, then the mailbox's folders and labels, and at the foot the agent
 * and the person's menu. On phones it is a drawer.
 */
export function MailSidebar({ mailboxId }: { mailboxId: string | null }) {
	const { setOpenMobile } = useSidebar();
	const startCompose = useUIStore((s) => s.startCompose);
	const close = () => setOpenMobile(false);
	// Compose and the agent open over a mailbox's pages; on the mailboxes
	// page the sidebar only shows the last mailbox's folders.
	const inMailbox = useParams().mailboxId !== undefined;

	return (
		<UiSidebar variant="inset" collapsible="offcanvas" className="md:!p-0">
			<SidebarHeader className="gap-0 px-2 pt-2 pb-1">
				<EveryAppLink />
				<Brand onNavigate={close} />
				<MailboxSwitcher mailboxId={mailboxId} onNavigate={close} />
				{mailboxId && inMailbox ? (
					<Btn
						className="o-compose-btn"
						icon={<PencilSimpleIcon aria-hidden />}
						onClick={() => {
							startCompose();
							close();
						}}
						aria-keyshortcuts="c"
					>
						Compose
					</Btn>
				) : null}
			</SidebarHeader>

			<SidebarContent>{mailboxId ? <MailboxNav mailboxId={mailboxId} /> : null}</SidebarContent>

			<AccountFooter mailboxId={inMailbox ? mailboxId : null} />
		</UiSidebar>
	);
}
