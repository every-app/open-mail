import { MagnifyingGlassIcon, PencilSimpleIcon, SidebarSimpleIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Link, useLocation, useParams } from "react-router";
import { btnClass } from "~/components/optic";
import { MailSidebar } from "~/components/shell/MailSidebar";
import { SidebarInset, SidebarProvider, useSidebar } from "~/components/ui/sidebar";
import { useUIStore } from "~/hooks/useUIStore";
import { cn } from "~/lib/cn";
import { searchPath } from "~/lib/mail-paths";

/**
 * The frame every OpenMail page sits in, as OpenSEO's: the sidebar on the
 * left (a drawer on phones, opened from the bar above the page), the page on
 * the glass ground. `mailboxId` is the mailbox the sidebar shows; null on
 * the mailboxes page before there is one.
 */
export function AppShell({
	mailboxId,
	banner,
	children,
}: {
	mailboxId: string | null;
	/** A strip above the page, under the phone bar (Gmail's sync status). */
	banner?: ReactNode;
	children: ReactNode;
}) {
	return (
		<SidebarProvider className="h-dvh min-h-0 overflow-hidden">
			<MailSidebar mailboxId={mailboxId} />
			<SidebarInset className="o-canvas min-h-0 overflow-hidden">
				<MobileTopBar />
				{banner}
				<div className="min-h-0 flex-1 overflow-auto">{children}</div>
			</SidebarInset>
		</SidebarProvider>
	);
}

function MobileTopBar() {
	const { toggleSidebar } = useSidebar();
	// In a mailbox, search and compose are one tap away, as the list's search
	// field and the sidebar's Compose are on a wide screen. A list page shows
	// its own search field, so the bar doesn't offer search twice there.
	const mailboxId = useParams().mailboxId;
	const { pathname } = useLocation();
	const onList = /^\/mailbox\/[^/]+\/(emails\/[^/]+|labels\/[^/]+|search)\/?$/.test(pathname);
	const startCompose = useUIStore((s) => s.startCompose);
	return (
		// The installed iOS app draws under the status bar, so the bar pads itself below it.
		<div className="o-mobile-bar">
			<button
				type="button"
				aria-label="Toggle sidebar"
				className={cn(btnClass("quiet", "sm"), "o-icon-btn")}
				onClick={toggleSidebar}
			>
				<SidebarSimpleIcon aria-hidden />
			</button>
			<Link to="/" className="o-mail-brand">
				<img src="/favicon.svg" alt="" width={18} height={18} aria-hidden />
				OpenMail
			</Link>
			{mailboxId ? (
				<span className="o-mobile-bar-end">
					{onList ? null : (
						<Link
							to={searchPath(mailboxId, "")}
							aria-label="Search mail"
							className={cn(btnClass("quiet", "sm"), "o-icon-btn")}
						>
							<MagnifyingGlassIcon aria-hidden />
						</Link>
					)}
					<button
						type="button"
						aria-label="Compose"
						className={cn(btnClass("quiet", "sm"), "o-icon-btn")}
						onClick={() => startCompose()}
					>
						<PencilSimpleIcon aria-hidden />
					</button>
				</span>
			) : null}
		</div>
	);
}
