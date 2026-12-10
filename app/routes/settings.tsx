// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { Btn, ConfirmAction, GhostRows, Note, PageFrame, PageHead, Row, Section, Switch } from "~/components/optic";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import { useDocumentTitle } from "~/hooks/useDocumentTitle";
import { mailboxDisplayName, senderName } from "~/lib/utils";
import { queryKeys } from "~/queries/keys";
import { useDeleteMailbox, useMailbox, useUpdateMailbox } from "~/queries/mailboxes";
import api, { meQuery } from "~/services/api";
import type { Mailbox } from "~/types";
// Gmail (docs/GMAIL.md): the Google account and Reconnect.
import GmailOnly from "~/components/gmail/GmailOnly";
import GmailSettings from "~/components/gmail/GmailSettings";

// An example shown in the empty textarea. The default instructions live in
// workers/agent/index.ts (DEFAULT_SYSTEM_PROMPT).
const PROMPT_PLACEHOLDER = "Reply as the Acme support team. Keep it to three sentences. Never quote prices.";

/** What the page edits; everything else in the mailbox's settings is kept as it is. */
interface Form {
	fromName: string;
	signatureEnabled: boolean;
	signatureText: string;
	agentPrompt: string;
	autoDraft: boolean;
}

function formOf(mailbox: Mailbox): Form {
	return {
		fromName: senderName(mailbox) ?? "",
		signatureEnabled: mailbox.settings?.signature?.enabled ?? false,
		signatureText: mailbox.settings?.signature?.text ?? "",
		agentPrompt: mailbox.settings?.agentSystemPrompt || "",
		autoDraft: mailbox.settings?.autoDraft === true,
	};
}

function sameForm(a: Form, b: Form) {
	return (
		a.fromName === b.fromName &&
		a.signatureEnabled === b.signatureEnabled &&
		a.signatureText === b.signatureText &&
		a.agentPrompt === b.agentPrompt &&
		a.autoDraft === b.autoDraft
	);
}

export default function SettingsRoute() {
	const { mailboxId } = useParams<{ mailboxId: string }>();
	const navigate = useNavigate();
	const { data: mailbox } = useMailbox(mailboxId);
	const updateMailbox = useUpdateMailbox();
	const deleteMailbox = useDeleteMailbox();

	// Only owners and admins may change a mailbox; the Worker enforces it
	// (workers/everyapp/identity.ts). The page hides what it would refuse,
	// as the home page does, once the role is known.
	const { data: me } = useQuery(meQuery);
	const isAdmin = me?.role === "owner" || me?.role === "admin";
	// Gmail (docs/GMAIL.md): an inbox's owner changes their own inbox too.
	const ownerId = (mailbox?.settings as { ownerId?: string } | undefined)?.ownerId;
	const readOnly = me !== undefined && !isAdmin && !(ownerId && ownerId === me.id);
	useDocumentTitle("Settings", mailboxDisplayName(mailbox, mailboxId));

	// Mailboxes listed in the config are the gateway's to keep: as on the
	// home page, they can't be deleted from here.
	const { data: config } = useQuery({
		queryKey: queryKeys.config,
		queryFn: () => api.getConfig(),
		staleTime: Infinity,
	});
	const canDelete = isAdmin && !!config && config.emailAddresses.length === 0;

	// The saved values come from the mailbox; `draft` holds the edits until
	// they are saved or discarded, so a refetch never overwrites typing.
	const [draft, setDraft] = useState<Form | null>(null);
	const [saveError, setSaveError] = useState<string | null>(null);
	const [isDeleteOpen, setIsDeleteOpen] = useState(false);

	if (!mailbox || !mailboxId) return <SettingsSkeleton />;

	const saved = formOf(mailbox);
	const form = draft ?? saved;
	const isDirty = draft !== null && !sameForm(draft, saved);
	const update = (patch: Partial<Form>) => {
		setSaveError(null);
		setDraft({ ...form, ...patch });
	};

	const handleSave = async () => {
		setSaveError(null);
		if (!form.fromName.trim()) {
			setSaveError("Enter a sender name. Mail from this mailbox isn't sent without one.");
			return;
		}
		const previous = mailbox.settings?.signature;
		const settings = {
			...mailbox.settings,
			fromName: form.fromName.trim(),
			signature: {
				...previous,
				enabled: form.signatureEnabled,
				text: form.signatureText,
				// An HTML signature (set over the API) wins over the text in
				// compose; editing the text here replaces it.
				html: form.signatureText === (previous?.text ?? "") ? previous?.html : undefined,
			},
			agentSystemPrompt: form.agentPrompt.trim() || undefined,
			autoDraft: form.autoDraft,
		};
		try {
			await updateMailbox.mutateAsync({ mailboxId, settings });
			setDraft(null);
			toast.success("Settings saved");
		} catch (err: unknown) {
			setSaveError((err instanceof Error ? err.message : null) || "Failed to save settings");
		}
	};

	const handleDelete = async () => {
		try {
			await deleteMailbox.mutateAsync(mailboxId);
			toast.success("Mailbox deleted");
			navigate("/");
		} catch {
			toast.error("Failed to delete mailbox");
		}
	};

	const isCustomPrompt = form.agentPrompt.trim().length > 0;
	const showBar = !readOnly && (isDirty || saveError !== null);

	return (
		<SettingsFrame
			description={mailbox.email}
			dock={
				// The unsaved-changes bar: OpenSEO's selection dock, opening under
				// the page while there is something to save, so it covers nothing.
				<div className="o-dock" data-selecting={showBar ? "" : undefined}>
					<div
						className="o-selbar o-lens o-set-bar"
						data-off={showBar ? undefined : ""}
						role="region"
						aria-label="Unsaved changes"
						aria-hidden={showBar ? undefined : true}
					>
						<p role={saveError ? "alert" : undefined} className={saveError ? "o-set-bar-msg o-set-bar-error" : "o-set-bar-msg"}>
							{saveError ?? "Unsaved changes"}
						</p>
						<Btn
							variant="quiet"
							onClick={() => {
								setDraft(null);
								setSaveError(null);
							}}
							disabled={updateMailbox.isPending}
						>
							Discard
						</Btn>
						<Btn variant="primary" onClick={handleSave} pending={updateMailbox.isPending} disabled={!isDirty}>
							Save changes
						</Btn>
					</div>
				</div>
			}
		>
			{readOnly && (
				<Note tone="info">
					This mailbox is shared with your organization. Only owners and admins can change its settings.
				</Note>
			)}

			<Section title="Sending" description="How mail from this mailbox is signed.">
				<Row
					label="Sender name"
					description={
						saved.fromName
							? "The name people see on mail from this mailbox."
							: "Required: mail from this mailbox isn't sent until it has one."
					}
					htmlFor="sender-name"
					field
				>
					<Input
						id="sender-name"
						value={form.fromName}
						onChange={(e) => update({ fromName: e.target.value })}
						disabled={readOnly}
					/>
				</Row>
				<Row label="Address" description="Fixed when the mailbox was created.">
					<span className="o-set-value">{mailbox.email}</span>
				</Row>
				<div className="o-ws-row o-set-row-full">
					<div className="o-ws-row-text">
						<label className="o-ws-row-label" htmlFor="signature-enabled">
							Signature
						</label>
						<div className="o-ws-row-desc">Added under new messages, replies and forwards.</div>
					</div>
					<div className="o-ws-row-ctl">
						<Switch
							id="signature-enabled"
							checked={form.signatureEnabled}
							onCheckedChange={(checked) => update({ signatureEnabled: checked })}
							disabled={readOnly}
						/>
					</div>
					{form.signatureEnabled && (
						<Textarea
							aria-label="Signature text"
							className="o-set-full"
							value={form.signatureText}
							onChange={(e) => update({ signatureText: e.target.value })}
							placeholder={"Ada Lovelace\nAcme support"}
							rows={4}
							disabled={readOnly}
						/>
					)}
				</div>
			</Section>

			<Section
				title="Agent"
				description="What the agent does in this mailbox by itself, and how it writes."
				actions={
					isCustomPrompt && !readOnly ? (
						<Btn
							variant="quiet"
							size="sm"
							icon={<ArrowCounterClockwiseIcon aria-hidden />}
							onClick={() => update({ agentPrompt: "" })}
						>
							Reset to default
						</Btn>
					) : undefined
				}
			>
				<Row
					label="Draft replies automatically"
					description="Writes a draft for each new email as it arrives. Off, the agent drafts only when you ask it to."
					htmlFor="auto-draft"
				>
					<Switch
						id="auto-draft"
						checked={form.autoDraft}
						onCheckedChange={(checked) => update({ autoDraft: checked })}
						disabled={readOnly}
					/>
				</Row>
				<div className="o-ws-row o-set-row-full">
					<div className="o-ws-row-text">
						<label className="o-ws-row-label" htmlFor="agent-prompt">
							Instructions
						</label>
						<div className="o-ws-row-desc">Tone, length and rules for what it writes. Empty uses the default.</div>
					</div>
					<Textarea
						id="agent-prompt"
						className="o-set-full o-set-prompt"
						value={form.agentPrompt}
						onChange={(e) => update({ agentPrompt: e.target.value })}
						placeholder={PROMPT_PLACEHOLDER}
						rows={8}
						disabled={readOnly}
					/>
				</div>
			</Section>

			<GmailOnly>
				<GmailSettings mailbox={mailbox} />
			</GmailOnly>

			{canDelete && (
				<Section title="Delete">
					<Row
						label="Delete this mailbox"
						description={`Deletes the mailbox and all its mail${ownerId ? "" : ", for everyone in your organization"}. This can't be undone.`}
					>
						<Btn variant="danger" onClick={() => setIsDeleteOpen(true)}>
							Delete mailbox…
						</Btn>
					</Row>
				</Section>
			)}

			{isDeleteOpen ? (
				<ConfirmAction
					title={`Delete ${mailbox.email}?`}
					confirmLabel="Delete mailbox"
					pending={deleteMailbox.isPending}
					onClose={() => setIsDeleteOpen(false)}
					onConfirm={() => void handleDelete()}
				>
					It is deleted with its mail and settings{ownerId ? "" : ", for everyone in your organization"}, and mail sent to
					it stops arriving here. This can't be undone.
				</ConfirmAction>
			) : null}
		</SettingsFrame>
	);
}

/** The settings page's frame: Optic's workspace column, title and the dock under it. */
function SettingsFrame({
	description,
	dock,
	children,
}: {
	description: ReactNode;
	dock?: ReactNode;
	children: ReactNode;
}) {
	return (
		<div className="o-area-workspace">
			<PageFrame
				head={
					<div className="o-ws-top">
						<PageHead title="Settings" description={description} />
					</div>
				}
				dock={dock}
			>
				{children}
			</PageFrame>
		</div>
	);
}

/** The page while the mailbox loads: its sections, their rows ghosted. */
function SettingsSkeleton() {
	return (
		<SettingsFrame description={<span className="o-ghost" style={{ width: 180 }} />}>
			<Section title="Sending" description="How mail from this mailbox is signed.">
				<GhostRows rows={3} label="Loading settings" />
			</Section>
			<Section title="Agent" description="What the agent does in this mailbox by itself, and how it writes.">
				<GhostRows rows={2} label="Loading settings" />
			</Section>
		</SettingsFrame>
	);
}
