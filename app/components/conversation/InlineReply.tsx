import { WarningCircleIcon as CircleAlert, DotsThreeIcon as Ellipsis, ArrowBendUpRightIcon as Forward, ArrowsOutSimpleIcon as Maximize2, ArrowBendUpLeftIcon as Reply, ArrowBendDoubleUpLeftIcon as ReplyAll, PaperPlaneTiltIcon as Send, TrashIcon as Trash2 } from "@phosphor-icons/react";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import RichTextEditor from "~/components/RichTextEditor";
import SendingOffBanner from "~/components/SendingOffBanner";
import { Btn, ConfirmAction } from "~/components/optic";
import { useComposeForm } from "~/hooks/useComposeForm";
import { type ComposeOptions, useUIStore } from "~/hooks/useUIStore";
import { mailboxDisplayName } from "~/lib/utils";
import { useMailbox } from "~/queries/mailboxes";
import type { Email } from "~/types";
import { IconTooltip } from "./IconTooltip";
import { SenderAvatar } from "./SenderAvatar";

const MODE_ICON = { reply: Reply, "reply-all": ReplyAll, forward: Forward, new: Reply } as const;
const MODE_LABEL = { reply: "Reply", "reply-all": "Reply all", forward: "Forward", new: "Reply" } as const;

function AddressRow({
	label,
	value,
	onChange,
	inputRef,
	children,
}: {
	label: string;
	value: string;
	onChange: (value: string) => void;
	inputRef?: React.Ref<HTMLInputElement>;
	children?: React.ReactNode;
}) {
	const id = `inline-reply-${label.toLowerCase()}`;
	return (
		<div className="o-compose-row o-reply-row">
			<label htmlFor={id}>{label}</label>
			<input
				id={id}
				ref={inputRef}
				type="text"
				value={value}
				onChange={(e) => onChange(e.target.value)}
				placeholder={label === "To" ? "Recipients" : undefined}
				className="o-compose-input"
				autoComplete="off"
			/>
			{children}
		</div>
	);
}

/**
 * Gmail's inline reply: opens in place at the bottom of the conversation.
 * Recipients prefilled for the mode, the editor with the quoted message
 * folded behind "…", Send, discard, and pop out to the compose window. Drafts
 * autosave through useComposeForm, which also sends.
 */
export function InlineReply({
	mailboxId,
	options,
	onClose,
	onDraftIdChange,
}: {
	mailboxId: string;
	/** Memoized: a new object re-initializes the fields. */
	options: ComposeOptions;
	onClose: () => void;
	/** The draft this reply saves to, so the conversation can hide its card. */
	onDraftIdChange?: (draftId: string | null) => void;
}) {
	const form = useComposeForm(mailboxId, undefined, { options, autosaveMs: 2000 });
	const { data: mailbox } = useMailbox(mailboxId);
	const selfAddress = mailbox?.email ?? mailboxId;
	const selfName = mailboxDisplayName(mailbox, mailboxId);
	const { to, setTo, cc, setCc, bcc, setBcc, showCcBcc, setShowCcBcc, subject, body, setBody, error, isSending, isDirty, saveStatus, draftId } = form;
	const rootRef = useRef<HTMLFormElement>(null);
	const toRef = useRef<HTMLInputElement>(null);
	// The quoted message, kept out of the editor until "…" is clicked; null until the fields load.
	const [quote, setQuote] = useState<string | null>(null);
	const [confirmDiscard, setConfirmDiscard] = useState(false);
	const Icon = MODE_ICON[options.mode];

	useEffect(() => {
		if (quote !== null || !body) return;
		const at = options.mode === "forward" ? -1 : body.search(/<blockquote/i);
		setQuote(at >= 0 ? body.slice(at) : "");
	}, [body, quote, options.mode]);

	useEffect(() => {
		onDraftIdChange?.(draftId ?? null);
	}, [draftId, onDraftIdChange]);

	// Bring the whole composer into view once the editor is in.
	const ready = quote !== null;
	useEffect(() => {
		if (!ready) return;
		// After the editor's own focus, which scrolls to the caret.
		const timer = setTimeout(() => rootRef.current?.scrollIntoView({ block: "end", behavior: "smooth" }), 120);
		return () => clearTimeout(timer);
	}, [ready]);

	useEffect(() => {
		// The editor focuses itself when its content loads; a forward starts at To.
		if (options.mode === "forward") {
			const timer = setTimeout(() => toRef.current?.focus(), 80);
			return () => clearTimeout(timer);
		}
	}, [options.mode]);

	const head = quote && body.endsWith(quote) ? body.slice(0, body.length - quote.length) : body;

	const popOut = async () => {
		const original = options.originalEmail ?? undefined;
		// Save first and hand the window the draft's id, so the two never save two drafts.
		let handedId: string | null;
		try {
			handedId = await form.handOffDraft();
		} catch (err) {
			form.setError((err instanceof Error ? err.message : null) || "Couldn't save the draft.");
			return;
		}
		const draftEmail: Email | undefined = handedId || options.draftEmail
			? {
				...(options.draftEmail ?? ({} as Email)),
				id: handedId ?? "",
				recipient: to,
				cc,
				bcc,
				subject,
				body,
				sender: options.draftEmail?.sender ?? "",
				date: options.draftEmail?.date ?? new Date().toISOString(),
				read: true,
				starred: false,
				in_reply_to: original?.id ?? options.draftEmail?.in_reply_to ?? null,
				thread_id: original?.thread_id ?? options.draftEmail?.thread_id ?? null,
			}
			: undefined;
		useUIStore.getState().openCompose({ mode: options.mode, originalEmail: original, draftEmail });
		onClose();
	};

	const onKeyDown = (e: KeyboardEvent<HTMLFormElement>) => {
		if (e.key === "Escape" && !isDirty && !isSending) {
			e.preventDefault();
			e.stopPropagation();
			// Nothing typed: closes without a draft (and drops one the autosave made before the text was erased).
			void form.closeWithDraft(onClose);
		}
	};

	return (
		<div className="o-conv-msg o-conv-compose">
			<div className="o-conv-msg-row">
			<SenderAvatar sender={selfAddress} name={selfName} self className="o-conv-avatar" />
		<form
			ref={rootRef}
			onSubmit={(e) => form.handleSend(e, onClose)}
			onKeyDown={onKeyDown}
			className="o-reply-box"
			aria-label={MODE_LABEL[options.mode]}
		>
			<SendingOffBanner className="o-reply-note" />
			{error && (
				<div className="o-error-strip o-reply-note" role="alert">
					<CircleAlert aria-hidden />
					<span className="[overflow-wrap:anywhere]">{error}</span>
				</div>
			)}

			<div className="o-reply-to">
				<Icon className="o-reply-mode" aria-label={MODE_LABEL[options.mode]} />
				<div className="min-w-0 flex-1">
					<AddressRow label="To" value={to} onChange={setTo} inputRef={toRef}>
						{!showCcBcc && (
							<button type="button" onClick={() => setShowCcBcc(true)} className="o-btn o-btn-quiet o-sm">
								Cc Bcc
							</button>
						)}
					</AddressRow>
				</div>
			</div>
			{showCcBcc && (
				<>
					<AddressRow label="Cc" value={cc} onChange={setCc} />
					<AddressRow label="Bcc" value={bcc} onChange={setBcc} />
				</>
			)}

			<div className="o-reply-editor">
				{quote !== null && (
					<RichTextEditor
						value={head}
						onChange={(html) => setBody(html + (quote ?? ""))}
						bordered={false}
						toolbarPosition="bottom"
						className="o-reply-prose"
					/>
				)}
				{quote && (
					<IconTooltip label="Show trimmed content" side="right">
						<button
							type="button"
							onClick={() => setQuote("")}
							className="o-reply-trimmed"
							aria-label="Show trimmed content"
						>
							<Ellipsis className="size-4" />
						</button>
					</IconTooltip>
				)}
			</div>

			<div className="o-compose-foot">
				<Btn type="submit" variant="primary" pending={isSending} icon={<Send aria-hidden />}>
					{isSending ? "Sending…" : "Send"}
				</Btn>
				<span className={saveStatus === "error" ? "o-compose-status o-bad" : "o-compose-status"} aria-live="polite">
					{saveStatus === "saving" ? "Saving…" : saveStatus === "saved" ? "Draft saved" : saveStatus === "error" ? "Couldn't save draft" : ""}
				</span>
				<div className="ml-auto flex items-center gap-0.5">
					<IconTooltip label="Pop out reply">
						<button
							type="button"
							className="o-btn o-btn-quiet o-icon-btn"
							onClick={() => void popOut()}
							disabled={isSending}
							aria-label="Pop out reply"
						>
							<Maximize2 aria-hidden />
						</button>
					</IconTooltip>
					<IconTooltip label="Discard draft">
						<button
							type="button"
							className="o-btn o-btn-quiet o-icon-btn"
							onClick={() => (isDirty || draftId ? setConfirmDiscard(true) : void form.discardDraft(onClose))}
							disabled={isSending}
							aria-label="Discard draft"
						>
							<Trash2 aria-hidden />
						</button>
					</IconTooltip>
				</div>
			</div>
		</form>
			</div>
			{confirmDiscard ? (
				<ConfirmAction
					title={`Discard this ${MODE_LABEL[options.mode].toLowerCase()}?`}
					confirmLabel="Discard draft"
					onClose={() => setConfirmDiscard(false)}
					onConfirm={() => {
						setConfirmDiscard(false);
						void form.discardDraft(onClose);
					}}
				>
					What you wrote is deleted, with its draft in Drafts. This can't be undone.
				</ConfirmAction>
			) : null}
		</div>
	);
}
