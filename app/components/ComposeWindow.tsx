// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import {
	ArrowsInSimpleIcon,
	ArrowsOutSimpleIcon,
	MinusIcon,
	PaperPlaneTiltIcon,
	TextAaIcon,
	TrashIcon,
	WarningCircleIcon,
	XIcon,
} from "@phosphor-icons/react";
import { type KeyboardEvent, type ReactElement, type ReactNode, type RefObject, useId, useRef, useState } from "react";
import { useParams } from "react-router";
import { AGENT_WINDOW_WIDTH } from "~/components/AgentWindow";
import { Btn, ConfirmAction } from "~/components/optic";
import RichTextEditor from "~/components/RichTextEditor";
import SendingOffBanner from "~/components/SendingOffBanner";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/components/ui/tooltip";
import { useMediaQuery } from "~/hooks/use-media-query";
import { useComposeForm } from "~/hooks/useComposeForm";
import { type ComposeOptions, useUIStore } from "~/hooks/useUIStore";
import { cn } from "~/lib/cn";

/** Gmail saves a draft a couple of seconds after you stop typing. */
const AUTOSAVE_MS = 2000;

function IconTooltip({ label, children, side = "top" }: { label: string; children: ReactElement; side?: "top" | "bottom" }) {
	return (
		<Tooltip>
			<TooltipTrigger render={children} />
			<TooltipContent side={side}>{label}</TooltipContent>
		</Tooltip>
	);
}

function HeaderButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
	return (
		<IconTooltip label={label} side="bottom">
			<button
				type="button"
				className="o-btn o-btn-quiet o-sm o-icon-btn"
				aria-label={label}
				onClick={(e) => {
					e.stopPropagation();
					onClick();
				}}
			>
				{children}
			</button>
		</IconTooltip>
	);
}

/** One line of the header fields (From, To, Cc, Bcc, Subject), ruled like Gmail's. */
function FieldRow({ label, htmlFor, children }: { label?: string; htmlFor?: string; children: ReactNode }) {
	return (
		<div className="o-compose-row">
			{label && <label htmlFor={htmlFor}>{label}</label>}
			{children}
		</div>
	);
}

/** The compose window's width, and the gap between the floating windows and the edge. */
const COMPOSE_WIDTH = 560;
const GAP = 16;
/** The windows' right edge: the page's content edge (its 24px gutter). */
const EDGE = 24;

/**
 * How far from the right the window docks: left of the open agent window
 * when both fit side by side, else at the edge over it. (Minimized, the
 * agent is hidden.)
 */
function useDockRight(): number {
	const agent = useUIStore((s) => s.agent);
	const agentWidth = !agent.open || agent.maximized || agent.minimized ? 0 : AGENT_WINDOW_WIDTH;
	const right = agentWidth ? EDGE + agentWidth + GAP : EDGE;
	const fits = useMediaQuery(`(min-width: ${right + COMPOSE_WIDTH + GAP}px)`) === true;
	return fits ? right : EDGE;
}

const FIELD_INPUT = "o-compose-input";

function optionsKey(options: ComposeOptions) {
	return `${options.mode}:${options.originalEmail?.id ?? ""}:${options.draftEmail?.id ?? ""}`;
}

/**
 * The floating compose window (docs/UI.md "Compose"), Optic's floating glass,
 * docked bottom-right: minimizes to its header bar (an unsent draft stays one
 * click away), expands to a centered dialog, and is a full-screen sheet on
 * mobile. Driven by `useUIStore().compose`.
 */
export default function ComposeWindow() {
	const { mailboxId } = useParams<{ mailboxId: string }>();
	const compose = useUIStore((s) => s.compose);
	if (!compose.open || !mailboxId) return null;
	return (
		<ComposeWindowFrame
			key={optionsKey(compose.options)}
			mailboxId={mailboxId}
			options={compose.options}
			minimized={compose.minimized}
			maximized={compose.maximized}
		/>
	);
}

function ComposeWindowFrame({
	mailboxId,
	options,
	minimized,
	maximized,
}: {
	mailboxId: string;
	options: ComposeOptions;
	minimized: boolean;
	maximized: boolean;
}) {
	const closeComposeWindow = useUIStore((s) => s.closeComposeWindow);
	const setComposeMinimized = useUIStore((s) => s.setComposeMinimized);
	const setComposeMaximized = useUIStore((s) => s.setComposeMaximized);
	const dockRight = useDockRight();
	const isMobile = useMediaQuery("(max-width: 767px)") === true;
	const form = useComposeForm(mailboxId, undefined, { options, autosaveMs: AUTOSAVE_MS });
	const {
		to, setTo, cc, setCc, bcc, setBcc, subject, setSubject, body, setBody,
		error, isSending, isSavingDraft, saveStatus, fromAddress,
	} = form;

	const [showCc, setShowCc] = useState(Boolean(options.draftEmail?.cc));
	const [showBcc, setShowBcc] = useState(Boolean(options.draftEmail?.bcc));
	const [showFormatting, setShowFormatting] = useState(true);
	const [confirmDiscard, setConfirmDiscard] = useState(false);
	const formRef = useRef<HTMLFormElement>(null);
	const ccRef = useRef<HTMLInputElement>(null);
	const bccRef = useRef<HTMLInputElement>(null);
	const ids = useId();
	const isReply = options.mode === "reply" || options.mode === "reply-all";

	// Reply-all fills Cc; show the row whenever it has addresses.
	const ccVisible = showCc || cc !== "";
	const bccVisible = showBcc || bcc !== "";
	const title = subject.trim() || "New message";
	const isMinimized = minimized && !isMobile;
	const isMaximized = maximized && !isMobile;

	// The row appears on the next render; focus it then.
	const reveal = (show: (v: boolean) => void, ref: RefObject<HTMLInputElement | null>) => {
		show(true);
		requestAnimationFrame(() => ref.current?.focus());
	};

	const close = () => void form.closeWithDraft(closeComposeWindow);
	const discard = () => void form.discardDraft(closeComposeWindow);
	// Nothing written yet: nothing to lose, so no question.
	const hasContent = Boolean(to.trim() || cc.trim() || bcc.trim() || subject.trim() || body.replace(/<[^>]*>/g, "").trim() || options.draftEmail);
	const toggleMinimized = () => setComposeMinimized(!minimized);

	const onKeyDownCapture = (e: KeyboardEvent<HTMLFormElement>) => {
		// ⌘/Ctrl+Enter sends; caught before the editor turns it into a line break.
		if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
			e.preventDefault();
			e.stopPropagation();
			formRef.current?.requestSubmit();
		}
	};

	const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
		if (e.key === "Escape" && isMaximized) {
			e.stopPropagation();
			setComposeMaximized(false);
		}
	};

	const statusText = isSavingDraft || saveStatus === "saving"
		? "Saving…"
		: saveStatus === "saved"
			? "Saved"
			: saveStatus === "error"
				? "Couldn't save draft"
				: null;

	return (
		<>
			{isMaximized && (
				<div
					aria-hidden
					className="fixed inset-0 z-40 bg-black/40 supports-backdrop-filter:backdrop-blur-xs"
					onClick={() => setComposeMaximized(false)}
				/>
			)}
			<section
				role="dialog"
				aria-label={title}
				aria-modal={isMaximized || isMobile ? true : undefined}
				onKeyDown={onKeyDown}
				style={!isMobile && !isMaximized ? { right: dockRight } : undefined}
				className={cn(
					"o-window fixed z-40 flex flex-col",
					isMobile && "o-window-full inset-0 z-50",
					!isMobile && isMaximized && "top-1/2 left-1/2 h-[80vh] w-[80vw] -translate-x-1/2 -translate-y-1/2",
					!isMobile && !isMaximized && "o-window-docked bottom-0",
					!isMobile && !isMaximized && !isMinimized && "h-[600px] max-h-[calc(100dvh-4.5rem)] w-[560px] max-w-[calc(100vw-2rem)]",
					isMinimized && "w-[280px]",
				)}
			>
				{/* Header: click to minimize or restore (desktop) */}
				<div
					className={cn("o-window-head", !isMobile && "cursor-pointer select-none", isMinimized && "o-window-head-min")}
					onClick={isMobile ? undefined : toggleMinimized}
				>
					<h2 className="o-window-title">{title}</h2>
					{!isMobile && (
						<>
							<HeaderButton label={isMinimized ? "Restore" : "Minimize"} onClick={toggleMinimized}>
								<MinusIcon aria-hidden />
							</HeaderButton>
							<HeaderButton
								label={isMaximized ? "Exit full screen" : "Full screen"}
								onClick={() => setComposeMaximized(!maximized)}
							>
								{isMaximized ? <ArrowsInSimpleIcon aria-hidden /> : <ArrowsOutSimpleIcon aria-hidden />}
							</HeaderButton>
						</>
					)}
					<HeaderButton label="Save & close" onClick={close}>
						<XIcon aria-hidden />
					</HeaderButton>
				</div>

				<form
					ref={formRef}
					onSubmit={(e) => form.handleSend(e, closeComposeWindow)}
					onKeyDownCapture={onKeyDownCapture}
					className={cn("flex min-h-0 flex-1 flex-col", isMinimized && "hidden")}
				>
					<div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
						{error && (
							<div className="o-error-strip o-compose-note" role="alert">
								<WarningCircleIcon aria-hidden />
								<span>{error}</span>
							</div>
						)}
						<SendingOffBanner className="o-compose-note" />

						<div className="o-compose-fields">
							<FieldRow label="From">
								<span className="o-compose-from">{fromAddress}</span>
							</FieldRow>
							<FieldRow label="To" htmlFor={`${ids}-to`}>
								<input
									id={`${ids}-to`}
									type="text"
									autoComplete="off"
									className={FIELD_INPUT}
									value={to}
									onChange={(e) => setTo(e.target.value)}
									autoFocus={!isReply}
									required
								/>
								<div className="flex shrink-0 items-center">
									{!ccVisible && (
										<button type="button" className="o-btn o-btn-quiet o-sm" onClick={() => reveal(setShowCc, ccRef)}>
											Cc
										</button>
									)}
									{!bccVisible && (
										<button type="button" className="o-btn o-btn-quiet o-sm" onClick={() => reveal(setShowBcc, bccRef)}>
											Bcc
										</button>
									)}
								</div>
							</FieldRow>
							{ccVisible && (
								<FieldRow label="Cc" htmlFor={`${ids}-cc`}>
									<input
										ref={ccRef}
										id={`${ids}-cc`}
										type="text"
										autoComplete="off"
										className={FIELD_INPUT}
										value={cc}
										onChange={(e) => setCc(e.target.value)}
									/>
								</FieldRow>
							)}
							{bccVisible && (
								<FieldRow label="Bcc" htmlFor={`${ids}-bcc`}>
									<input
										ref={bccRef}
										id={`${ids}-bcc`}
										type="text"
										autoComplete="off"
										className={FIELD_INPUT}
										value={bcc}
										onChange={(e) => setBcc(e.target.value)}
									/>
								</FieldRow>
							)}
							<FieldRow>
								<input
									type="text"
									aria-label="Subject"
									placeholder="Subject"
									className={FIELD_INPUT}
									value={subject}
									onChange={(e) => setSubject(e.target.value)}
									required
								/>
							</FieldRow>
						</div>

						<RichTextEditor
							value={body}
							onChange={setBody}
							bordered={false}
							showToolbar={showFormatting}
							toolbarPosition="bottom"
							focusOnReplace={isReply}
							className="o-compose-editor min-h-[200px] flex-1"
						/>
					</div>

					{/* Bottom bar */}
					<div className="o-compose-foot">
						<IconTooltip label="Send (⌘/Ctrl+Enter)">
							<Btn
								type="submit"
								variant="primary"
								pending={isSending}
								icon={<PaperPlaneTiltIcon aria-hidden />}
								aria-keyshortcuts="Meta+Enter Control+Enter"
							>
								{isSending ? "Sending…" : "Send"}
							</Btn>
						</IconTooltip>
						<IconTooltip label={showFormatting ? "Hide formatting options" : "Formatting options"}>
							<button
								type="button"
								aria-label="Formatting options"
								aria-pressed={showFormatting}
								className="o-btn o-btn-quiet o-icon-btn o-compose-toggle"
								onClick={() => setShowFormatting(!showFormatting)}
							>
								<TextAaIcon aria-hidden />
							</button>
						</IconTooltip>
						<span
							aria-live="polite"
							className={cn("o-compose-status", saveStatus === "error" && !isSavingDraft && "o-bad")}
						>
							{statusText}
						</span>
						<div className="flex-1" />
						<IconTooltip label="Discard draft">
							<button
								type="button"
								className="o-btn o-btn-quiet o-icon-btn"
								aria-label="Discard draft"
								onClick={() => (hasContent ? setConfirmDiscard(true) : discard())}
								disabled={isSending}
							>
								<TrashIcon aria-hidden />
							</button>
						</IconTooltip>
					</div>
				</form>
			</section>
			{confirmDiscard ? (
				<ConfirmAction
					title={subject.trim() ? `Discard "${subject.trim()}"?` : "Discard this draft?"}
					confirmLabel="Discard draft"
					onClose={() => setConfirmDiscard(false)}
					onConfirm={() => {
						setConfirmDiscard(false);
						discard();
					}}
				>
					The draft is deleted from Drafts. This can't be undone.
				</ConfirmAction>
			) : null}
		</>
	);
}
