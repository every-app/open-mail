// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { ArrowsInSimpleIcon, ArrowsOutSimpleIcon, MinusIcon, WarningCircleIcon, XIcon } from "@phosphor-icons/react";
import { type ComponentType, type ReactNode, useEffect, useState } from "react";
import { useParams } from "react-router";
import { SectionMessage, Spinner } from "~/components/optic";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/components/ui/tooltip";
import { useMediaQuery } from "~/hooks/use-media-query";
import { useUIStore } from "~/hooks/useUIStore";
import { cn } from "~/lib/cn";
import MCPPanel from "./MCPPanel";

/** What the chat renders into: the header's action slot (Clear chat lives there). */
export type AgentPanelProps = { headerSlot: HTMLElement | null };

/** The open window's width; the compose window docks left of it (app/components/ComposeWindow.tsx). */
export const AGENT_WINDOW_WIDTH = 720;

function LazyAgentPanel(props: AgentPanelProps) {
	const [AgentChat, setAgentChat] = useState<ComponentType<AgentPanelProps> | null>(null);
	const [loadError, setLoadError] = useState<string | null>(null);

	useEffect(() => {
		import("~/components/AgentPanel")
			.then((mod) => {
				setAgentChat(() => mod.default);
			})
			.catch((err) => {
				console.error("Failed to load AgentPanel:", err);
				setLoadError("Failed to load agent panel");
			});
	}, []);

	if (loadError) {
		return (
			<SectionMessage icon={WarningCircleIcon} tone="bad" title="Couldn't load the agent">
				Reload the page to try again.
			</SectionMessage>
		);
	}
	if (!AgentChat) {
		return (
			<div className="grid h-full place-items-center">
				<Spinner label="Loading the agent" />
			</div>
		);
	}
	return <AgentChat {...props} />;
}

function HeaderButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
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
			<TooltipContent side="bottom">{label}</TooltipContent>
		</Tooltip>
	);
}

/**
 * The mailbox's agent as a floating glass window (docs/UI.md "Agent"),
 * docked bottom-right like the compose window but larger: tabs for the chat
 * and for connecting AI clients over MCP, the chat's actions, minimize,
 * expand and close. Minimized, it is hidden (the sidebar's Agent row brings
 * it back), so nothing covers the mail at rest; the chat stays mounted. Full
 * screen on phones. Driven by `useUIStore().agent`.
 */
export default function AgentWindow() {
	const { mailboxId } = useParams<{ mailboxId: string }>();
	const agent = useUIStore((s) => s.agent);
	const setAgentMinimized = useUIStore((s) => s.setAgentMinimized);
	const setAgentMaximized = useUIStore((s) => s.setAgentMaximized);
	const closeAgent = useUIStore((s) => s.closeAgent);
	const isMobile = useMediaQuery("(max-width: 767px)") === true;
	const [activeTab, setActiveTab] = useState<"agent" | "mcp">("agent");
	const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);

	if (!agent.open || !mailboxId) return null;

	const isMinimized = agent.minimized;
	const isMaximized = agent.maximized && !isMobile;

	return (
		<>
			{isMaximized && (
				<div
					aria-hidden
					className="fixed inset-0 z-30 bg-black/40 supports-backdrop-filter:backdrop-blur-xs"
					onClick={() => setAgentMaximized(false)}
				/>
			)}
			<section
				role="dialog"
				aria-label="Agent"
				hidden={isMinimized}
				aria-modal={isMaximized || isMobile ? true : undefined}
				onKeyDown={(e) => {
					if (e.key === "Escape" && isMaximized) {
						e.stopPropagation();
						setAgentMaximized(false);
					}
				}}
				className={cn(
					"o-window fixed z-30 flex flex-col",
					isMinimized && "hidden",
					isMobile && "o-window-full inset-0 z-50",
					!isMobile && isMaximized && "top-1/2 left-1/2 h-[85vh] w-[min(1100px,85vw)] -translate-x-1/2 -translate-y-1/2",
					!isMobile && !isMaximized && "o-window-docked right-6 bottom-0 h-[min(860px,calc(100dvh-4.5rem))] w-[720px] max-w-[calc(100vw-2rem)]",
				)}
			>
				<Tabs
					value={activeTab}
					onValueChange={(value) => setActiveTab(value as "agent" | "mcp")}
					className="flex min-h-0 flex-1 flex-col gap-0"
				>
					<div className="o-window-head">
						<TabsList aria-label="Agent window">
							<TabsTrigger value="agent">Agent</TabsTrigger>
							<TabsTrigger value="mcp">AI clients</TabsTrigger>
						</TabsList>
						<div
							ref={setHeaderSlot}
							className={activeTab === "agent" ? "ml-auto flex items-center gap-0.5" : "hidden"}
						/>
						<div className={cn("flex items-center gap-0.5", activeTab !== "agent" && "ml-auto")}>
							<HeaderButton label="Minimize" onClick={() => setAgentMinimized(true)}>
								<MinusIcon aria-hidden />
							</HeaderButton>
							{!isMobile && (
								<HeaderButton
									label={isMaximized ? "Exit full screen" : "Full screen"}
									onClick={() => setAgentMaximized(!agent.maximized)}
								>
									{isMaximized ? <ArrowsInSimpleIcon aria-hidden /> : <ArrowsOutSimpleIcon aria-hidden />}
								</HeaderButton>
							)}
							<HeaderButton label="Close agent" onClick={closeAgent}>
								<XIcon aria-hidden />
							</HeaderButton>
						</div>
					</div>

					{/* The chat stays mounted while minimized and on the other tab, so nothing is lost. */}
					<TabsContent value="agent" keepMounted className="min-h-0">
						<LazyAgentPanel headerSlot={headerSlot} />
					</TabsContent>
					<TabsContent value="mcp" className="min-h-0 overflow-y-auto">
						<MCPPanel />
					</TabsContent>
				</Tabs>
			</section>
		</>
	);
}
