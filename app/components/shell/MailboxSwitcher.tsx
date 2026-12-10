import { CaretUpDownIcon, FoldersIcon, GearSixIcon, PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Btn, btnClass } from "~/components/optic";
import {
	Combobox,
	ComboboxContent,
	ComboboxEmpty,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
	ComboboxSeparator,
	ComboboxTrigger,
} from "~/components/ui/combobox";
import { cn } from "~/lib/cn";
import { folderPath } from "~/lib/mail-paths";
import { mailboxDisplayName } from "~/lib/utils";
import { useMailbox, useMailboxes } from "~/queries/mailboxes";
import type { Mailbox } from "~/types";

const SEARCH_THRESHOLD = 8;

function matches(mailbox: Mailbox, query: string) {
	const needle = query.trim().toLowerCase();
	return mailboxDisplayName(mailbox).toLowerCase().includes(needle) || mailbox.email.toLowerCase().includes(needle);
}

/**
 * A mailbox's name as its card and Settings show it: the sender name when it
 * has one. The list carries no settings, so each name comes from the
 * mailbox's own query (cached, and shared with the mailboxes page).
 */
function MailboxName({ mailbox }: { mailbox: Mailbox }) {
	const { data } = useMailbox(mailbox.id);
	return <>{mailboxDisplayName(data ?? mailbox)}</>;
}

/**
 * The switcher's tile: the first letter of the mailbox's name in a plain ink
 * tile, OpenSEO's mark for a project without a domain. Every mailbox shares
 * the organization's mail domain, so a favicon would look the same on each.
 */
function MailboxMark({ mailbox }: { mailbox: Mailbox }) {
	const { data } = useMailbox(mailbox.id);
	const letter = Array.from(mailboxDisplayName(data ?? mailbox).trim())[0] ?? "";
	return (
		<span className="o-switcher-mark" aria-hidden>
			{letter}
		</span>
	);
}

/**
 * The mailbox box at the top of the sidebar, as OpenSEO's project switcher:
 * the one place the page names its mailbox, so the name gets the whole row
 * and wraps (up to three lines) rather than being cut, with the address under
 * it. Its list ends in Mailbox settings, New mailbox and All mailboxes.
 */
export function MailboxSwitcher({
	mailboxId,
	onNavigate,
}: {
	mailboxId: string | null;
	onNavigate?: () => void;
}) {
	const navigate = useNavigate();
	const [open, setOpen] = useState(false);
	const mailboxesQuery = useMailboxes();
	const mailboxes = mailboxesQuery.data ?? [];
	const active = mailboxes.find((m) => m.email === mailboxId || m.id === mailboxId) ?? null;

	if (mailboxesQuery.isPending) {
		// The loaded box: the tile, a name line and an address line, so nothing
		// moves when the mailboxes arrive.
		return (
			<div className="o-switcher" aria-busy>
				<span className="o-ghost o-switcher-mark" />
				<span className="o-switcher-text">
					<span className="flex h-5 items-center">
						<span className="o-ghost" style={{ width: 112, height: 10 }} />
					</span>
					<span className="flex h-4 items-center">
						<span className="o-ghost" style={{ width: 80, height: 8 }} />
					</span>
				</span>
			</div>
		);
	}

	const go = (to: string) => {
		setOpen(false);
		onNavigate?.();
		navigate(to);
	};

	return (
		<Combobox
			items={mailboxes}
			value={active}
			itemToStringLabel={(m: Mailbox) => mailboxDisplayName(m)}
			isItemEqualToValue={(m: Mailbox, value: Mailbox) => m.id === value.id}
			filter={mailboxes.length >= SEARCH_THRESHOLD ? matches : null}
			autoHighlight
			open={open}
			onOpenChange={setOpen}
			onValueChange={(m: Mailbox | null) => {
				if (m) go(folderPath(m.email, "inbox"));
			}}
		>
			<ComboboxTrigger aria-label="Switch mailbox" className="o-switcher" caret={CaretUpDownIcon}>
				{active ? <MailboxMark mailbox={active} key={active.id} /> : null}
				<span className="o-switcher-text">
					<span className="o-switcher-name">
						{active ? <MailboxName mailbox={active} /> : mailboxes.length ? "Choose a mailbox" : "No mailbox yet"}
					</span>
					{active ? <span className="o-switcher-domain">{active.email}</span> : null}
				</span>
			</ComboboxTrigger>
			<ComboboxContent className="w-(--anchor-width)">
				{mailboxes.length >= SEARCH_THRESHOLD ? (
					<ComboboxInput className="w-auto" placeholder="Find mailbox…" aria-label="Filter mailboxes" showTrigger={false} />
				) : null}
				{mailboxes.length > 0 ? <ComboboxEmpty>No mailboxes match.</ComboboxEmpty> : null}
				<ComboboxList className="max-h-[min(60vh,21rem)]">
					{(m: Mailbox) => (
						<ComboboxItem key={m.id} value={m}>
							<span className="flex min-w-0 flex-col">
								<span className="truncate">
									<MailboxName mailbox={m} />
								</span>
								<span className="truncate text-xs text-muted-foreground">{m.email}</span>
							</span>
						</ComboboxItem>
					)}
				</ComboboxList>
				<ComboboxSeparator className="mx-0 my-0" />
				<div className="grid gap-0.5 p-1">
					{active ? (
						<Link
							to={`/mailbox/${encodeURIComponent(active.email)}/settings`}
							className={cn(btnClass("quiet"), "o-switcher-action")}
							onClick={() => {
								setOpen(false);
								onNavigate?.();
							}}
						>
							<GearSixIcon aria-hidden />
							Mailbox settings
						</Link>
					) : null}
					<Btn variant="quiet" className="o-switcher-action" icon={<PlusIcon aria-hidden />} onClick={() => go("/?new=1")}>
						New mailbox
					</Btn>
					<Link
						to="/"
						className={cn(btnClass("quiet"), "o-switcher-action")}
						onClick={() => {
							setOpen(false);
							onNavigate?.();
						}}
					>
						<FoldersIcon aria-hidden />
						All mailboxes
					</Link>
				</div>
			</ComboboxContent>
		</Combobox>
	);
}
