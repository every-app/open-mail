// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { DotsThreeIcon, GearSixIcon, PlusIcon, TrashIcon, TrayIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router";
import { Folders } from "shared/folders";
import { toast } from "sonner";
import { SenderAvatar } from "~/components/conversation/SenderAvatar";
// Gmail (docs/GMAIL.md): the connect card and the rows' Gmail tag.
import ConnectGmailCard, { GmailMailboxBadge } from "~/components/gmail/ConnectGmailCard";
import GmailOnly from "~/components/gmail/GmailOnly";
import {
	Btn,
	ConfirmAction,
	CopyButton,
	GlassDialog,
	Note,
	PageFrame,
	PageHead,
	Panel,
	SectionMessage,
	StartSteps,
} from "~/components/optic";
import { AppShell } from "~/components/shell/AppShell";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { Field, FieldDescription, FieldError, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { useDocumentTitle } from "~/hooks/useDocumentTitle";
import { cn } from "~/lib/cn";
import { lastMailbox } from "~/lib/last-mailbox";
import { formatListDate, mailboxDisplayName } from "~/lib/utils";
import { useEmails } from "~/queries/emails";
import { useFolders } from "~/queries/folders";
import { queryKeys } from "~/queries/keys";
import { useCreateMailbox, useDeleteMailbox, useMailbox, useMailboxes } from "~/queries/mailboxes";
import api, { meQuery } from "~/services/api";

export function meta() {
	return [{ title: "Mailboxes · OpenMail" }];
}

/** A mailbox with no owner (from before ownership, workers/everyapp/identity.ts) is open to every member; one with an owner only to them. */
function isShared(account: object): boolean {
	const settings = (account as { settings?: { ownerId?: string } }).settings;
	return !!settings && !settings.ownerId;
}

export default function HomeRoute() {
	useDocumentTitle("Mailboxes");
	const [searchParams, setSearchParams] = useSearchParams();
	const {
		data: mailboxes = [],
		refetch: refetchMailboxes,
		isFetched: mailboxesFetched,
	} = useMailboxes();
	const createMailbox = useCreateMailbox();
	const deleteMailbox = useDeleteMailbox();

	const { data: configData } = useQuery({
		queryKey: queryKeys.config,
		queryFn: () => api.getConfig(),
		staleTime: Infinity, // config rarely changes
	});

	const domains = configData?.domains ?? [];
	const emailAddresses = configData?.emailAddresses ?? [];

	// Every App: the signed-in person and their role in the organization
	// (GET /api/v1/me). Owners and admins create and delete mailboxes;
	// members use them. The Worker enforces this (workers/everyapp/identity.ts);
	// the page only hides what it would refuse.
	const { data: me } = useQuery(meQuery);
	const isAdmin = me?.role === "owner" || me?.role === "admin";

	const [isCreateOpen, setIsCreateOpen] = useState(false);
	const [newPrefix, setNewPrefix] = useState("");
	const [selectedDomain, setSelectedDomain] = useState("");
	const [newName, setNewName] = useState("");
	const [createError, setCreateError] = useState<string | null>(null);
	const [mailboxToDelete, setMailboxToDelete] = useState<{ id: string; email: string; shared: boolean } | null>(
		null,
	);

	// The sidebar shows the mailbox opened last (as OpenSEO's shows the last
	// project), else the first. Read after the first render, to match the server's.
	const [sidebarMailbox, setSidebarMailbox] = useState<string | null>(null);
	useEffect(() => {
		if (!mailboxesFetched) return;
		const remembered = lastMailbox();
		const pick = mailboxes.find((m) => m.email === remembered) ?? mailboxes[0];
		setSidebarMailbox(pick?.email ?? null);
	}, [mailboxes, mailboxesFetched]);

	// Set default domain when config loads
	useEffect(() => {
		if (domains.length > 0 && !selectedDomain) {
			setSelectedDomain(domains[0]);
		}
	}, [domains, selectedDomain]);

	// Auto-create mailboxes from config (run once when both data sources are ready)
	const autoCreateDone = useRef(false);
	useEffect(() => {
		if (autoCreateDone.current) return;
		if (emailAddresses.length === 0 || !mailboxesFetched) return;
		const existingEmails = new Set(mailboxes.map((m) => m.email.toLowerCase()));
		const toCreate = emailAddresses.filter((addr) => !existingEmails.has(addr.toLowerCase()));
		if (toCreate.length === 0) {
			autoCreateDone.current = true;
			return;
		}
		autoCreateDone.current = true;
		let cancelled = false;
		Promise.all(
			toCreate.map((addr) => {
				// No sender name until someone sets one in Settings: sending waits for it.
				return api.createMailbox(addr, addr, { fromName: "" }).catch(() => {});
			}),
		).then(() => {
			if (!cancelled) refetchMailboxes();
		});
		return () => {
			cancelled = true;
		};
	}, [emailAddresses, mailboxes, refetchMailboxes]);

	const openCreate = () => {
		setCreateError(null);
		setIsCreateOpen(true);
	};
	const closeCreate = () => {
		setIsCreateOpen(false);
		if (searchParams.has("new")) setSearchParams({}, { replace: true });
	};

	const isConfigured = emailAddresses.length > 0;
	const canManage = isAdmin && !isConfigured;
	// Two setup states the page can't get past on its own: the gateway allows
	// no sender for this app yet (`domains` is empty, so there is nothing to
	// create a mailbox on), or it has no sender of its own (`ready` is false:
	// mail arrives and drafts save, sends are refused).
	const noDomain = !!configData && domains.length === 0 && !isConfigured;
	const sendingOff = configData?.ready === false && domains.length > 0;
	const canCreate = canManage && !noDomain;

	// The sidebar's "New mailbox" lands here with ?new=1.
	useEffect(() => {
		if (searchParams.get("new") === "1" && canCreate) openCreate();
	}, [searchParams, canCreate]);

	const handleCreate = async (e: FormEvent) => {
		e.preventDefault();
		setCreateError(null);
		const name = newName.trim();
		if (!newPrefix || !selectedDomain || !name) {
			setCreateError("Fill in the address and the sender name.");
			return;
		}
		const email = `${newPrefix}@${selectedDomain}`;
		try {
			await createMailbox.mutateAsync({ email, name });
			toast.success("Mailbox created");
			closeCreate();
			setNewPrefix("");
			setNewName("");
		} catch (err: unknown) {
			const message = (err instanceof Error ? err.message : null) || "Couldn't create the mailbox. Try again.";
			setCreateError(message);
		}
	};

	const handleDelete = async () => {
		if (!mailboxToDelete) return;
		try {
			await deleteMailbox.mutateAsync(mailboxToDelete.id);
			toast.success("Mailbox deleted");
			setMailboxToDelete(null);
		} catch {
			toast.error("Couldn't delete the mailbox. Try again.");
		}
	};

	const accounts = isConfigured
		? emailAddresses.map((addr) => ({
				id: addr,
				email: addr,
				name: addr.split("@")[0] || addr,
			}))
		: mailboxes;

	const isLoading = !configData || !mailboxesFetched;
	const firstRun = !isLoading && accounts.length === 0;

	return (
		<AppShell mailboxId={sidebarMailbox}>
			<div className="o-area-workspace o-ws-wide">
				<PageFrame
					head={
						<div className="o-ws-top o-mbx-top">
							<PageHead
								title="Mailboxes"
								description={
									firstRun || noDomain
										? "A mailbox opens only for the person who created it."
										: "A mailbox opens only for the person who created it. Pick one to open its inbox."
								}
								actions={
									canCreate && !firstRun ? (
										<Btn variant="primary" icon={<PlusIcon aria-hidden />} onClick={openCreate}>
											New mailbox
										</Btn>
									) : undefined
								}
							/>
						</div>
					}
				>
					{sendingOff ? <SendingOffNote isAdmin={isAdmin} /> : null}
					<GmailOnly>
						<ConnectGmailCard />
					</GmailOnly>

					{isLoading ? (
						<MailboxListSkeleton />
					) : noDomain ? (
						<NoDomainPanel isAdmin={isAdmin} />
					) : accounts.length > 0 ? (
						<ul className="o-mbx-grid">
							{accounts.map((account) => (
								<MailboxCard
									key={account.id}
									id={account.id}
									email={account.email}
									name={account.name}
									shared={isShared(account)}
									badge={
										<GmailOnly>
											<GmailMailboxBadge mailbox={account} />
										</GmailOnly>
									}
									onDelete={
										canManage
											? () =>
													setMailboxToDelete({
														id: account.id,
														email: account.email,
														shared: isShared(account),
													})
											: undefined
									}
								/>
							))}
						</ul>
					) : (
						<Panel>
							<SectionMessage
								size="page"
								icon={TrayIcon}
								title="No mailboxes yet"
								actions={
									canCreate ? (
										<Btn variant="primary" icon={<PlusIcon aria-hidden />} onClick={openCreate}>
											New mailbox
										</Btn>
									) : undefined
								}
							>
								{isConfigured
									? "Your email routing is set, and its mailboxes appear here on their own."
									: isAdmin
										? `Create one to send and receive mail at ${domains[0] ?? "your domain"}. Only you will see it.`
										: "Ask an owner or admin to create a mailbox."}
							</SectionMessage>
						</Panel>
					)}
				</PageFrame>
			</div>

			{isCreateOpen ? (
				<GlassDialog
					title="New mailbox"
					description="Only you will see this mailbox and its mail."
					busy={createMailbox.isPending}
					onClose={closeCreate}
				>
					<form onSubmit={handleCreate}>
						<div className="o-ws-fields">
							<Field>
								<FieldLabel htmlFor="mailbox-prefix">Address</FieldLabel>
								<div className="o-mbx-address">
									<Input
										id="mailbox-prefix"
										aria-label="Address, before the @"
										placeholder="hello"
										autoComplete="off"
										value={newPrefix}
										onChange={(e) => setNewPrefix(e.target.value)}
										required
										autoFocus
									/>
									<span aria-hidden>@</span>
									{domains.length > 1 ? (
										<Select
											value={selectedDomain}
											onValueChange={(value) => {
												if (value) setSelectedDomain(value as string);
											}}
										>
											<SelectTrigger aria-label="Domain">
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												{domains.map((d) => (
													<SelectItem key={d} value={d}>
														{d}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
									) : (
										<span className="o-mbx-domain">{selectedDomain}</span>
									)}
								</div>
							</Field>
							<Field data-invalid={createError ? true : undefined}>
								<FieldLabel htmlFor="mailbox-name">Sender name</FieldLabel>
								<Input
									id="mailbox-name"
									placeholder="Northwind Support"
									value={newName}
									onChange={(e) => setNewName(e.target.value)}
									required
								/>
								{createError ? (
									<FieldError>{createError}</FieldError>
								) : (
									<FieldDescription>Shown as the From name on the mail it sends.</FieldDescription>
								)}
							</Field>
						</div>
						<div className="o-dialog-actions">
							<Btn variant="quiet" onClick={closeCreate} disabled={createMailbox.isPending}>
								Cancel
							</Btn>
							<Btn type="submit" variant="primary" pending={createMailbox.isPending} disabled={!selectedDomain}>
								Create mailbox
							</Btn>
						</div>
					</form>
				</GlassDialog>
			) : null}

			{mailboxToDelete ? (
				<ConfirmAction
					title={`Delete ${mailboxToDelete.email}?`}
					confirmLabel="Delete mailbox"
					pending={deleteMailbox.isPending}
					onClose={() => setMailboxToDelete(null)}
					onConfirm={() => void handleDelete()}
				>
					It is deleted with its mail and settings
					{mailboxToDelete.shared ? ", for everyone in your organization" : ""}, and mail sent to it stops arriving
					here. This can't be undone.
				</ConfirmAction>
			) : null}
		</AppShell>
	);
}

/**
 * One mailbox as a card (#27): its name as the sidebar shows it (the sender
 * name from its settings, else the name it was created with, else a name
 * made from the address), the address, the newest conversation in its Inbox,
 * and what waits in it (unread mail, drafts to review). The whole card opens
 * the mailbox. Settings and Delete, rare and (for Delete) destructive, live
 * in the card's ⋯ menu, the same on every card, never beside the link.
 */
function MailboxCard({
	id,
	email,
	name,
	shared,
	badge,
	onDelete,
}: {
	id: string;
	email: string;
	name: string;
	/** A mailbox from before mailboxes had owners: every member of the organization can open it. */
	shared?: boolean;
	badge?: ReactNode;
	onDelete?: () => void;
}) {
	const { data: folders } = useFolders(id);
	const { data: detail } = useMailbox(id);
	const { data: drafts } = useEmails(id, { folder: Folders.DRAFT, page: "1", limit: "1" });
	const { data: latestPage } = useEmails(id, { folder: Folders.INBOX, page: "1", limit: "1" });
	const latest = latestPage?.emails?.[0];
	const unread = folders?.find((f) => f.id === Folders.INBOX)?.unreadCount ?? 0;
	const draftCount = drafts?.totalCount ?? 0;
	const displayName = mailboxDisplayName(detail ?? { email, name }, id);

	return (
		<li className="o-mbx-card o-panel">
			<div className="o-mbx-head">
				<SenderAvatar sender={email} name={displayName} className="o-mbx-avatar" />
				<div className="o-mbx-names">
					<RouterLink to={`/mailbox/${id}`} className="o-mbx-name">
						{displayName}
					</RouterLink>
					<span className="o-mbx-email">{email}</span>
				</div>
				<DropdownMenu>
					<DropdownMenuTrigger
						render={
							<button
								type="button"
								aria-label={`More for ${displayName}`}
								className="o-btn o-btn-quiet o-sm o-icon-btn o-mbx-more"
							/>
						}
					>
						<DotsThreeIcon aria-hidden weight="bold" />
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end" className="w-48">
						<DropdownMenuItem render={<RouterLink to={`/mailbox/${id}/settings`} />}>
							<GearSixIcon />
							Mailbox settings
						</DropdownMenuItem>
						{onDelete && (
							<>
								<DropdownMenuSeparator />
								<DropdownMenuItem variant="destructive" onClick={onDelete}>
									<TrashIcon />
									Delete mailbox…
								</DropdownMenuItem>
							</>
						)}
					</DropdownMenuContent>
				</DropdownMenu>
			</div>
			<div className="o-mbx-latest">
				{latest ? (
					<>
						<span className={cn("o-mbx-subject", !latest.read && "o-unread")}>{latest.subject || "(no subject)"}</span>
						<span className="o-mbx-date">{formatListDate(latest.date)}</span>
					</>
				) : latestPage ? (
					<span className="o-mbx-subject">No mail yet</span>
				) : (
					<span className="o-ghost" style={{ width: "60%" }} />
				)}
			</div>
			<div className="o-mbx-foot">
				{unread > 0 ? (
					<span className="o-mbx-unread">
						<span className="o-dot" aria-hidden />
						{unread} unread
					</span>
				) : latestPage && !latest ? null : (
					// An empty mailbox already says "No mail yet"; its footer keeps
					// its height and says nothing more.
					<span>All read</span>
				)}
				{draftCount > 0 && (
					<span>
						{draftCount} {draftCount === 1 ? "draft" : "drafts"} to review
					</span>
				)}
				{shared && <span>Shared with your organization</span>}
				{badge}
			</div>
		</li>
	);
}

/** The cards' shape while the mailboxes load. */
function MailboxListSkeleton() {
	return (
		<ul className="o-mbx-grid" aria-busy aria-label="Loading mailboxes">
			{[0, 1].map((i) => (
				<li key={i} className="o-mbx-card o-panel" aria-hidden>
					<div className="o-mbx-head">
						<span className="o-ghost o-mbx-avatar" style={{ borderRadius: "50%" }} />
						<div className="o-mbx-names">
							<span className="o-ghost" style={{ width: 120, height: 12 }} />
							<span className="o-ghost" style={{ width: 170, height: 10 }} />
						</div>
					</div>
					<div className="o-mbx-latest">
						<span className="o-ghost" style={{ width: "60%" }} />
					</div>
					<div className="o-mbx-foot">
						<span className="o-ghost" style={{ width: 64 }} />
					</div>
				</li>
			))}
		</ul>
	);
}

/**
 * No domain yet: the gateway allows no sender for this app, so there is
 * nothing to create a mailbox on. A setup screen, in OpenSEO's first-run
 * shape: what's missing, then the steps. Members are told whom to ask.
 */
function NoDomainPanel({ isAdmin }: { isAdmin: boolean }) {
	return (
		<Panel>
			<SectionMessage size="page" icon={TrayIcon} title="Allow a mail domain first">
				{isAdmin
					? "Mailboxes live on a domain this app may send from, and none is allowed yet. Run these in the app's directory, then reload this page."
					: "Mailboxes live on a domain this app may send from, and none is allowed yet. Ask an owner or admin to finish email setup."}
			</SectionMessage>
			{isAdmin ? (
				<StartSteps
					steps={[
						{
							title: "Allow your domain",
							body: <CommandBlock command="pnpm everyapp email set --sender '*@your-domain.com'" />,
						},
						{
							title: "Set the sender",
							body: <CommandBlock command="pnpm everyapp secret set EMAIL_FROM EMAIL_FROM_NAME" />,
						},
						{ title: "Create a mailbox", body: "New mailbox appears on this page." },
					]}
				/>
			) : null}
		</Panel>
	);
}

/** Sending off: mail arrives and drafts save, but the gateway has no sender of its own. */
function SendingOffNote({ isAdmin }: { isAdmin: boolean }) {
	return (
		<Note tone="warn">
			{isAdmin ? (
				<>
					Sending is off until the gateway's email sender is set. Mail still arrives and drafts save. Set it with{" "}
					<Command>pnpm everyapp secret set EMAIL_FROM EMAIL_FROM_NAME</Command>.
				</>
			) : (
				"Sending is off until an owner or admin finishes email setup. Mail still arrives and drafts save."
			)}
		</Note>
	);
}

/** A command to paste, inline in a sentence; wraps inside a word only when it must. */
function Command({ children }: { children: ReactNode }) {
	return <code className="o-code">{children}</code>;
}

/** A command on its own line, with a copy button, as OpenSEO's setup steps. */
function CommandBlock({ command }: { command: string }) {
	return (
		<div className="o-ws-cmd">
			<pre>
				<code>{command}</code>
			</pre>
			<CopyButton value={command} successMessage="Command copied" label="Copy command" variant="quiet" iconOnly />
		</div>
	);
}
