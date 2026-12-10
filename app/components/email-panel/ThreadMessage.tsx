// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { CaretDownIcon as ChevronDown, CodeIcon as Code, ArrowBendUpRightIcon as Forward, DotsThreeVerticalIcon as MoreVertical, PaperclipIcon as Paperclip, ArrowBendUpLeftIcon as Reply, ArrowBendDoubleUpLeftIcon as ReplyAll, StarIcon as Star, TrashIcon as Trash2 } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import EmailAttachmentList from "~/components/EmailAttachmentList";
import EmailIframe from "~/components/EmailIframe";
import { IconTooltip } from "~/components/conversation/IconTooltip";
import { isSelf, relativeTime, senderPerson, shortRecipients } from "~/components/conversation/people";
import { SenderAvatar } from "~/components/conversation/SenderAvatar";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/components/ui/tooltip";
import { cn } from "~/lib/cn";
import { formatDetailDate, formatListDate, getNonInlineAttachments, stripHtml, useInlineImages } from "~/lib/utils";
import type { Email } from "~/types";
// Gmail (docs/GMAIL.md): the message's Gmail labels and the drafting status of the reply to it.
import GmailMessageExtras from "~/components/gmail/GmailMessageExtras";
import GmailOnly from "~/components/gmail/GmailOnly";

export interface ThreadMessageActions {
	onReply: () => void;
	onReplyAll: () => void;
	onForward: () => void;
	onShowOriginal: () => void;
	onDelete: () => void;
	onToggleStar: () => void;
	onPreviewImage: (url: string, filename: string) => void;
}

interface ThreadMessageProps extends ThreadMessageActions {
	email: Email;
	mailboxId?: string;
	/** The mailbox's own address, for "me" and "to me". */
	selfAddress?: string;
	/** What the mailbox is called, for the messages it sent. */
	selfName?: string;
	expanded: boolean;
	/** False for a conversation's only message: it stays open. */
	canCollapse: boolean;
	onToggleExpand: () => void;
}

/**
 * Whether a body is plain correspondence (paragraphs, links, quotes) rather
 * than designed HTML (tables, colors, backgrounds, images). Plain mail is set
 * in the app's own type and follows the theme; designed mail keeps the white
 * page it was made for.
 */
function isPlainMail(html: string): boolean {
	return !/<(table|img|font|center|svg|style)\b|\b(bgcolor|background)\s*=|(^|[\s;"'])(color|background(-color)?)\s*:/i.test(html);
}

/**
 * Plain mail, styled inline (the message frame takes no stylesheet of ours):
 * Optic's body type (Instrument Sans, 13/20) in its ink on no background, so
 * it sits on the conversation's glass.
 */
function readableMail(html: string, dark: boolean): string {
	const ink = dark ? "#e9edf1" : "#0e1318";
	const quiet = dark ? "#a9b3be" : "#3d4652";
	const rule = dark ? "rgba(255,255,255,0.16)" : "rgba(20,36,52,0.18)";
	const link = dark ? "#86b4ff" : "#1a5fd8";
	const spaced = html
		.replace(/<p(\s[^>]*)?>/gi, (_m, attrs = "") => `<p${attrs} style="margin:0 0 10px">`)
		.replace(/<a(\s[^>]*)?>/gi, (_m, attrs = "") => `<a${attrs} style="color:${link}">`)
		.replace(/<blockquote(\s[^>]*)?>/gi, (_m, attrs = "") =>
			`<blockquote${attrs} style="margin:10px 0;padding-left:12px;border-left:3px solid ${rule};color:${quiet}">`,
		);
	return `<div style="display:flow-root;font-family:'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif;font-size:13px;line-height:20px;color:${ink}">${spaced}</div>`;
}

/**
 * The app's font for the message frame, which loads nothing from the network:
 * its Latin file as a data URL, fetched once. The full stop gets a face of its
 * own, as in optic.css, so "e." and "o." in addresses don't kern together.
 * Empty if the file can't be read (the frame then uses the system font).
 */
const LATIN =
	"U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD";
let mailFontCss: string | null = null;
let mailFont: Promise<string> | null = null;
function loadMailFont(): Promise<string> {
	mailFont ??= fetch("/fonts/instrument-sans-latin.woff2")
		.then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`font ${res.status}`))))
		.then((buffer) => {
			let binary = "";
			const bytes = new Uint8Array(buffer);
			for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
			const url = `data:font/woff2;base64,${btoa(binary)}`;
			const face = (range: string) =>
				`@font-face{font-family:"Instrument Sans";font-style:normal;font-weight:400 700;src:url("${url}") format("woff2");unicode-range:${range}}`;
			return face(LATIN) + face("U+002E");
		})
		.catch(() => "")
		.then((css) => (mailFontCss = css));
	return mailFont;
}
function useMailFont(): string | null {
	const [css, setCss] = useState(mailFontCss);
	useEffect(() => {
		if (css !== null) return;
		let live = true;
		void loadMailFont().then((loaded) => live && setCss(loaded));
		return () => {
			live = false;
		};
	}, [css]);
	return css;
}

function useIsDark(): boolean {
	const [dark, setDark] = useState(() => typeof document !== "undefined" && document.documentElement.dataset.theme === "dark");
	useEffect(() => {
		const root = document.documentElement;
		const update = () => setDark(root.dataset.theme === "dark");
		update();
		const observer = new MutationObserver(update);
		observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
		return () => observer.disconnect();
	}, []);
	return dark;
}

/** The expanded message body, its inline images fetched by the page (see `useInlineImages`). */
function MessageBody({ email, mailboxId }: { email: Email; mailboxId?: string }) {
	// A plain-text body (no tags) keeps its line breaks.
	const raw = email.body || "";
	const html = /<[a-z!/][^>]*>/i.test(raw) ? raw : raw.replace(/\r?\n/g, "<br>");
	const body = useInlineImages(html, mailboxId, email.id, email.attachments);
	const dark = useIsDark();
	const plain = isPlainMail(html);
	const fontCss = useMailFont();
	// Plain mail sits on the glass in the app's ink and type (once the font is
	// read, so it doesn't redraw); designed mail keeps the white page it was
	// made for, framed, in both themes.
	return plain ? (
		<div className="o-conv-plain">
			{fontCss === null ? null : (
				<EmailIframe body={readableMail(body, dark)} autoSize canvas={dark ? "dark" : "light"} fontCss={fontCss} />
			)}
		</div>
	) : (
		<div className="o-conv-designed">
			<EmailIframe body={body} autoSize />
		</div>
	);
}

function senderLabel(email: Email, selfAddress?: string, selfName?: string) {
	const person = senderPerson(email);
	const self = isSelf(email.sender, selfAddress);
	if (self) return { ...person, name: selfName || person.name, hasName: Boolean(selfName) || person.hasName, self };
	return { ...person, self };
}

function snippetOf(email: Email): string {
	// From the body when there is one: block ends become spaces ("welcome! Riley", not "welcome!Riley").
	const text = email.body ? stripHtml(email.body.replace(/<br\s*\/?>|<\/(p|div|li|h\d)>/gi, " ")) : email.snippet || "";
	return text.replace(/\s+/g, " ").trim();
}

/** A date with its relative time ("3 days ago") in a tooltip. */
function MessageDate({ date, short }: { date: string; short?: boolean }) {
	return (
		<Tooltip>
			<TooltipTrigger
				render={<span className="o-conv-date" />}
			>
				{short ? formatListDate(date) : formatDetailDate(date)}
			</TooltipTrigger>
			<TooltipContent side="bottom">{relativeTime(date)}</TooltipContent>
		</Tooltip>
	);
}

function DetailRow({ label, value }: { label: string; value?: string | null }) {
	if (!value) return null;
	return (
		<>
			<dt>{label}:</dt>
			<dd>{value}</dd>
		</>
	);
}

/**
 * One message of a conversation, Gmail's way: a one-line row when collapsed
 * (avatar, sender, snippet, date), the full header, body and attachments when
 * expanded. Clicking the header toggles it.
 */
export default function ThreadMessage({
	email,
	mailboxId,
	selfAddress,
	selfName,
	expanded,
	canCollapse,
	onToggleExpand,
	onReply,
	onReplyAll,
	onForward,
	onShowOriginal,
	onDelete,
	onToggleStar,
	onPreviewImage,
}: ThreadMessageProps) {
	const [showDetails, setShowDetails] = useState(false);
	const sender = senderLabel(email, selfAddress, selfName);
	const hasAttachments = getNonInlineAttachments(email.attachments).length > 0;

	if (!expanded) {
		return (
			<button
				type="button"
				onClick={onToggleExpand}
				className="o-conv-row"
				data-unread={!email.read ? "" : undefined}
				aria-expanded={false}
				aria-label={`Expand message from ${sender.name}`}
			>
				<SenderAvatar
					sender={email.sender}
					name={sender.hasName ? sender.name : undefined}
					self={sender.self}
					className="o-conv-avatar"
				/>
				{/* One line from sm up; sender over snippet on phones. */}
				<span className="o-conv-row-text">
					<span className="o-conv-name">{sender.name}</span>
					<span className="o-conv-snippet">{snippetOf(email)}</span>
				</span>
				{hasAttachments && <Paperclip className="o-conv-mark" aria-label="Has attachments" />}
				{email.starred && <Star weight="fill" className="o-conv-mark o-conv-star-on" aria-label="Starred" />}
				<MessageDate date={email.date} short />
			</button>
		);
	}

	const recipients = shortRecipients(email.recipient, email.cc, selfAddress);

	return (
		<article className="o-conv-msg" aria-label={`Message from ${sender.name}`}>
			<div className="o-conv-msg-row">
				<SenderAvatar
					sender={email.sender}
					name={sender.hasName ? sender.name : undefined}
					self={sender.self}
					className="o-conv-avatar"
				/>
				<div className="min-w-0 flex-1">
					<div className="flex items-start gap-2">
						{/* The header toggles the message, like Gmail; the buttons on the right don't. */}
						<div
							className={cn("min-w-0 flex-1 pt-px", canCollapse && "cursor-pointer")}
							onClick={canCollapse ? onToggleExpand : undefined}
						>
							<div className="flex min-w-0 items-baseline gap-2">
								<span className="o-conv-name o-conv-name-lg">{sender.name}</span>
								{sender.hasName && <span className="o-conv-addr">{sender.address}</span>}
							</div>
							{recipients && (
								<button
									type="button"
									onClick={(e) => {
										e.stopPropagation();
										setShowDetails((v) => !v);
									}}
									className="o-conv-to"
									aria-expanded={showDetails}
									aria-label={showDetails ? "Hide details" : "Show details"}
								>
									<span className="truncate">{recipients}</span>
									<ChevronDown aria-hidden className={cn("o-conv-to-caret", showDetails && "rotate-180")} />
								</button>
							)}
						</div>
						<div className="o-conv-msg-acts">
							<span className="o-conv-msg-date">
								<MessageDate date={email.date} />
							</span>
							<IconTooltip label={email.starred ? "Starred" : "Not starred"}>
								<button
									type="button"
									className="o-btn o-btn-quiet o-sm o-icon-btn"
									onClick={onToggleStar}
									aria-label={email.starred ? "Unstar message" : "Star message"}
									aria-pressed={email.starred}
								>
									<Star weight={email.starred ? "fill" : "regular"} className={cn(email.starred && "o-conv-star-on")} aria-hidden />
								</button>
							</IconTooltip>
							<IconTooltip label="Reply">
								<button type="button" className="o-btn o-btn-quiet o-sm o-icon-btn" onClick={onReply} aria-label="Reply">
									<Reply aria-hidden />
								</button>
							</IconTooltip>
							<DropdownMenu>
								<IconTooltip label="More">
									<DropdownMenuTrigger
										render={<button type="button" className="o-btn o-btn-quiet o-sm o-icon-btn" aria-label="More message actions" />}
									>
										<MoreVertical aria-hidden weight="bold" />
									</DropdownMenuTrigger>
								</IconTooltip>
								<DropdownMenuContent align="end" className="w-48">
									<DropdownMenuItem onClick={onReply}>
										<Reply />
										Reply
									</DropdownMenuItem>
									<DropdownMenuItem onClick={onReplyAll}>
										<ReplyAll />
										Reply all
									</DropdownMenuItem>
									<DropdownMenuItem onClick={onForward}>
										<Forward />
										Forward
									</DropdownMenuItem>
									<DropdownMenuSeparator />
									<DropdownMenuItem onClick={onShowOriginal}>
										<Code />
										Show original
									</DropdownMenuItem>
									<DropdownMenuItem variant="destructive" onClick={onDelete}>
										<Trash2 />
										Delete this message
									</DropdownMenuItem>
								</DropdownMenuContent>
							</DropdownMenu>
						</div>
					</div>

					{showDetails && (
						<dl className="o-conv-details">
							<DetailRow label="from" value={email.sender} />
							<DetailRow label="to" value={email.recipient} />
							<DetailRow label="cc" value={email.cc} />
							<DetailRow label="bcc" value={email.bcc} />
							<DetailRow label="date" value={formatDetailDate(email.date)} />
							<DetailRow label="subject" value={email.subject} />
						</dl>
					)}

					<div className="o-conv-body">
						<MessageBody email={email} mailboxId={mailboxId} />
					</div>

					<EmailAttachmentList
						mailboxId={mailboxId}
						emailId={email.id}
						attachments={email.attachments}
						onPreviewImage={onPreviewImage}
						className="o-conv-files"
						showHeading
					/>
					<GmailOnly>
						<GmailMessageExtras mailboxId={mailboxId} email={email} showOpenInGmail={false} className="mt-3" />
					</GmailOnly>
				</div>
			</div>
		</article>
	);
}
