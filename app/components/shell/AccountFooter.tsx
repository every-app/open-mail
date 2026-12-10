import { KeyboardIcon, RobotIcon, SquaresFourIcon, UserIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { ThemePreferenceRadio } from "~/components/ThemePreferenceMenuItems";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import {
	SidebarFooter,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from "~/components/ui/sidebar";
import { useUIStore } from "~/hooks/useUIStore";
import { meQuery } from "~/services/api";

const ROLE_LABEL = { owner: "Owner", admin: "Admin", member: "Member" } as const;

/**
 * The person's menu, the last row of the sidebar as in OpenSEO: who is
 * signed in and their role, the theme, the keyboard shortcuts (in a mailbox)
 * and the way back to Every App.
 *
 * There is no "Sign out". The app has no session of its own: the gateway
 * signs people in and out of every app at once, from its own pages.
 */
function AccountMenu({ inMailbox }: { inMailbox: boolean }) {
	const { data: me, isPending } = useQuery({ ...meQuery, retry: false });
	const setShortcutsOpen = useUIStore((s) => s.setShortcutsOpen);
	const { setOpenMobile } = useSidebar();

	if (isPending) {
		// The row's slot while the person loads.
		return (
			<SidebarMenuItem>
				<div className="flex h-8 items-center gap-2 px-2" aria-hidden>
					<span className="o-ghost" style={{ width: 16, height: 16 }} />
					<span className="o-ghost" style={{ width: "60%", height: 10 }} />
				</div>
			</SidebarMenuItem>
		);
	}

	return (
		<SidebarMenuItem>
			<DropdownMenu>
				<DropdownMenuTrigger
					render={<SidebarMenuButton className="o-nav-row" />}
				>
					{/* The address is the button's text, never an attribute (OpenSEO 8a0ecb3). */}
					<UserIcon className="size-4" aria-hidden />
					<span className="truncate">
						{me ? <span className="sr-only">Account: </span> : null}
						{me?.email ?? "Account"}
					</span>
				</DropdownMenuTrigger>
				<DropdownMenuContent side="top" align="start" className="w-60">
					{me ? (
						<DropdownMenuGroup>
							<DropdownMenuLabel className="flex flex-col gap-0.5 py-1.5">
								<span className="truncate text-sm font-medium text-foreground">{me.email}</span>
								<span className="text-xs">{ROLE_LABEL[me.role]}</span>
							</DropdownMenuLabel>
						</DropdownMenuGroup>
					) : null}
					<DropdownMenuGroup>
						<DropdownMenuLabel>Theme</DropdownMenuLabel>
						<div className="px-1 pb-1">
							<ThemePreferenceRadio />
						</div>
					</DropdownMenuGroup>
					{inMailbox ? (
						<>
							<DropdownMenuSeparator />
							<DropdownMenuItem
								onClick={() => {
									setOpenMobile(false);
									setShortcutsOpen(true);
								}}
							>
								<KeyboardIcon />
								Keyboard shortcuts
							</DropdownMenuItem>
						</>
					) : null}
					{me?.gatewayUrl ? (
						<>
							<DropdownMenuSeparator />
							<DropdownMenuItem render={<a href={me.gatewayUrl} />}>
								<SquaresFourIcon />
								Back to Every App
							</DropdownMenuItem>
						</>
					) : null}
				</DropdownMenuContent>
			</DropdownMenu>
		</SidebarMenuItem>
	);
}

/** The agent's row: opens its window, and is current while the window is open. */
function AgentRow() {
	const agentShown = useUIStore((s) => s.agent.open && !s.agent.minimized);
	const toggleAgent = useUIStore((s) => s.toggleAgent);
	const { setOpenMobile } = useSidebar();
	return (
		<SidebarMenuItem>
			<SidebarMenuButton
				className="o-nav-row"
				isActive={agentShown}
				aria-pressed={agentShown}
				onClick={() => {
					setOpenMobile(false);
					toggleAgent();
				}}
			>
				<RobotIcon className="size-4" />
				<span>Agent</span>
			</SidebarMenuButton>
		</SidebarMenuItem>
	);
}

export function AccountFooter({ mailboxId }: { mailboxId: string | null }) {
	return (
		<SidebarFooter className="gap-0 border-t border-sidebar-border pb-safe">
			<SidebarMenu>
				{mailboxId ? <AgentRow /> : null}
				<AccountMenu inMailbox={mailboxId !== null} />
			</SidebarMenu>
		</SidebarFooter>
	);
}
