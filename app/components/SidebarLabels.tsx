import { CaretRightIcon, DotsThreeIcon, PencilSimpleIcon, PlusIcon, TagIcon, TrashIcon } from "@phosphor-icons/react";
import { type FormEvent, useMemo, useState } from "react";
import { NavLink, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { LABEL_COLORS, LabelDot } from "~/components/labels/LabelChip";
import { Btn, ConfirmAction, GlassDialog } from "~/components/optic";
import { NavGroup } from "~/components/shell/NavGroup";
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
import {
	SidebarGroupContent,
	SidebarMenu,
	SidebarMenuAction,
	SidebarMenuBadge,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from "~/components/ui/sidebar";
import { cn } from "~/lib/cn";
import { folderPath, labelPath } from "~/lib/mail-paths";
import { useCreateLabel, useDeleteLabel, useLabels, useUpdateLabel } from "~/queries/labels";
import { ApiError } from "~/services/api";
import type { LabelColor, LabelWithCount } from "~/types";

/** A label tree node: a label, or a parent that only exists as a prefix (`Work` of `Work/Travel`). */
interface LabelNode {
	path: string;
	segment: string;
	label?: LabelWithCount;
	children: LabelNode[];
}

function buildTree(labels: LabelWithCount[]): LabelNode[] {
	const roots: LabelNode[] = [];
	const sorted = [...labels].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
	for (const label of sorted) {
		let level = roots;
		let path = "";
		for (const segment of label.name.split("/")) {
			path = path ? `${path}/${segment}` : segment;
			let node = level.find((n) => n.path === path);
			if (!node) {
				node = { path, segment, children: [] };
				level.push(node);
			}
			if (path === label.name) node.label = label;
			level = node.children;
		}
	}
	return roots;
}

const COLOR_NAMES: Record<LabelColor, string> = {
	slate: "Slate",
	rose: "Rose",
	amber: "Amber",
	lime: "Lime",
	emerald: "Emerald",
	sky: "Sky",
	violet: "Violet",
	fuchsia: "Fuchsia",
};

function ColorSwatches({ value, onChange }: { value: LabelColor; onChange: (color: LabelColor) => void }) {
	return (
		<div role="radiogroup" aria-label="Color" className="o-swatches">
			{LABEL_COLORS.map((color) => (
				<button
					key={color}
					type="button"
					role="radio"
					data-tag={color}
					aria-checked={value === color}
					aria-label={COLOR_NAMES[color]}
					title={COLOR_NAMES[color]}
					onClick={() => onChange(color)}
					className="o-swatch"
				>
					<LabelDot color={color} />
				</button>
			))}
		</div>
	);
}

const NO_PARENT = "__none__";

function errorText(error: unknown, fallback: string): string {
	if (error instanceof ApiError && error.status === 409) return "A label with that name already exists.";
	if (error instanceof Error && error.message) return error.message;
	return fallback;
}

/** Create (name, optional parent, color) or edit (name, color) a label. Rendered only while open. */
function LabelDialog({
	mailboxId,
	onClose,
	editing,
	parents,
}: {
	mailboxId: string;
	onClose: () => void;
	/** The label being edited; absent to create one. */
	editing?: LabelWithCount;
	/** Paths a new label can nest under. */
	parents: string[];
}) {
	const createLabel = useCreateLabel();
	const updateLabel = useUpdateLabel();
	const [name, setName] = useState(editing?.name ?? "");
	const [parent, setParent] = useState<string>(NO_PARENT);
	const [color, setColor] = useState<LabelColor>(editing?.color ?? "slate");
	const [error, setError] = useState<string | null>(null);
	const pending = createLabel.isPending || updateLabel.isPending;

	const submit = async (e: FormEvent) => {
		e.preventDefault();
		const trimmed = name.trim().replace(/^\/+|\/+$/g, "");
		if (!trimmed) return;
		setError(null);
		try {
			if (editing) {
				await updateLabel.mutateAsync({ mailboxId, labelId: editing.id, name: trimmed, color });
			} else {
				const full = parent === NO_PARENT ? trimmed : `${parent}/${trimmed}`;
				await createLabel.mutateAsync({ mailboxId, name: full, color });
				toast.success(`Label "${full}" created`);
			}
			onClose();
		} catch (err) {
			setError(errorText(err, editing ? "Couldn't save the label. Try again." : "Couldn't create the label. Try again."));
		}
	};

	const parentItems = [{ value: NO_PARENT, label: "None" }, ...parents.map((p) => ({ value: p, label: p }))];

	return (
		<GlassDialog title={editing ? "Edit label" : "New label"} size="sm" busy={pending} onClose={onClose}>
			<form onSubmit={submit}>
				<div className="o-ws-fields">
					<Field data-invalid={error ? true : undefined}>
						<FieldLabel htmlFor="label-name">Name</FieldLabel>
						<Input
							id="label-name"
							placeholder="Customers"
							value={name}
							onChange={(e) => setName(e.target.value)}
							aria-invalid={error ? true : undefined}
							autoFocus
							required
						/>
						{error ? (
							<FieldError>{error}</FieldError>
						) : editing ? (
							<FieldDescription>Use / to nest it, as in Work/Travel.</FieldDescription>
						) : null}
					</Field>
					{!editing && parents.length > 0 && (
						<Field>
							<FieldLabel htmlFor="label-parent">Nest under</FieldLabel>
							<Select items={parentItems} value={parent} onValueChange={(v) => setParent(typeof v === "string" ? v : NO_PARENT)}>
								<SelectTrigger id="label-parent" className="w-full">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{parentItems.map((item) => (
										<SelectItem key={item.value} value={item.value}>
											{item.label}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</Field>
					)}
					<Field>
						<FieldLabel>Color</FieldLabel>
						<ColorSwatches value={color} onChange={setColor} />
					</Field>
				</div>
				<div className="o-dialog-actions">
					<Btn variant="quiet" onClick={onClose} disabled={pending}>
						Cancel
					</Btn>
					<Btn type="submit" variant="primary" pending={pending} disabled={!name.trim()}>
						{editing ? "Save" : "Create label"}
					</Btn>
				</div>
			</form>
		</GlassDialog>
	);
}

/** One label in the tree: a nav row with its dot, unread count and a menu (Edit, Delete). */
function LabelRow({
	node,
	depth,
	mailboxId,
	activeLabelId,
	collapsedPaths,
	onToggle,
	onEdit,
	onDelete,
}: {
	node: LabelNode;
	depth: number;
	mailboxId: string;
	activeLabelId?: string;
	collapsedPaths: Set<string>;
	onToggle: (path: string) => void;
	onEdit: (label: LabelWithCount) => void;
	onDelete: (label: LabelWithCount) => void;
}) {
	const { setOpenMobile } = useSidebar();
	const { label } = node;
	const hasChildren = node.children.length > 0;
	const open = !collapsedPaths.has(node.path);
	const active = !!label && label.id === activeLabelId;
	const unread = label?.unreadCount ?? 0;
	const indent = { paddingLeft: `${8 + depth * 16}px` };

	const content = (
		<>
			{label ? (
				<span className="grid size-4 place-items-center">
					<LabelDot color={label.color} />
				</span>
			) : (
				<TagIcon className="size-4" />
			)}
			<span className="truncate">{node.segment}</span>
		</>
	);

	return (
		<>
			<SidebarMenuItem>
				{hasChildren ? (
					<button
						type="button"
						onClick={() => onToggle(node.path)}
						aria-label={open ? `Collapse ${node.path}` : `Expand ${node.path}`}
						aria-expanded={open}
						className="o-nav-caret"
						style={{ left: `${-8 + depth * 16}px` }}
					>
						<CaretRightIcon aria-hidden />
					</button>
				) : null}
				{label ? (
					<NavLink to={labelPath(mailboxId, label.id)} onClick={() => setOpenMobile(false)}>
						<SidebarMenuButton
							render={<span />}
							isActive={active}
							className={cn("o-nav-row", unread > 0 && "o-nav-unread")}
							style={indent}
						>
							{content}
						</SidebarMenuButton>
					</NavLink>
				) : (
					<SidebarMenuButton className="o-nav-row" style={indent} aria-expanded={open} onClick={() => onToggle(node.path)}>
						{content}
					</SidebarMenuButton>
				)}
				{unread > 0 ? (
					<SidebarMenuBadge className="top-1.5 o-nav-count o-nav-count-unread">
						{unread}
						<span className="o-sr"> unread</span>
					</SidebarMenuBadge>
				) : null}
				{label ? (
					<DropdownMenu>
						<DropdownMenuTrigger
							render={<SidebarMenuAction showOnHover aria-label={`${label.name} options`} />}
						>
							<DotsThreeIcon />
						</DropdownMenuTrigger>
						<DropdownMenuContent align="start" side="right" className="w-40">
							<DropdownMenuItem onClick={() => onEdit(label)}>
								<PencilSimpleIcon />
								Edit
							</DropdownMenuItem>
							<DropdownMenuSeparator />
							<DropdownMenuItem variant="destructive" onClick={() => onDelete(label)}>
								<TrashIcon />
								Delete…
							</DropdownMenuItem>
						</DropdownMenuContent>
					</DropdownMenu>
				) : null}
			</SidebarMenuItem>
			{hasChildren && open
				? node.children.map((child) => (
						<LabelRow
							key={child.path}
							node={child}
							depth={depth + 1}
							mailboxId={mailboxId}
							activeLabelId={activeLabelId}
							collapsedPaths={collapsedPaths}
							onToggle={onToggle}
							onEdit={onEdit}
							onDelete={onDelete}
						/>
					))
				: null}
		</>
	);
}

/**
 * The sidebar's Labels group (docs/UI.md "Labels"), under Folders: `+` to
 * create, the labels as a tree by `/` (collapsible parents), each with its
 * unread count and a menu (Edit, Delete).
 */
export default function SidebarLabels({ mailboxId }: { mailboxId: string }) {
	const { labelId: activeLabelId } = useParams();
	const navigate = useNavigate();
	const { data: labels = [] } = useLabels(mailboxId);
	const deleteLabel = useDeleteLabel();
	const tree = useMemo(() => buildTree(labels), [labels]);
	const [collapsedPaths, setCollapsedPaths] = useState<Set<string>>(() => new Set());
	const [dialog, setDialog] = useState<{ editing?: LabelWithCount; key: number } | null>(null);
	const [deleting, setDeleting] = useState<LabelWithCount | null>(null);

	const parents = useMemo(() => {
		const paths = new Set<string>();
		for (const l of labels) {
			const parts = l.name.split("/");
			for (let i = 1; i <= parts.length; i++) paths.add(parts.slice(0, i).join("/"));
		}
		return [...paths].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
	}, [labels]);

	const toggle = (path: string) =>
		setCollapsedPaths((prev) => {
			const next = new Set(prev);
			if (next.has(path)) next.delete(path);
			else next.add(path);
			return next;
		});

	const confirmDelete = async () => {
		const label = deleting;
		if (!label) return;
		try {
			await deleteLabel.mutateAsync({ mailboxId, labelId: label.id });
			setDeleting(null);
			toast(`Label "${label.name}" deleted.`);
			if (label.id === activeLabelId) navigate(folderPath(mailboxId, "inbox"));
		} catch {
			setDeleting(null);
			toast.error("Couldn't delete the label. Try again.");
		}
	};

	return (
		<>
			<NavGroup label="Labels" addLabel="New label" onAdd={() => setDialog({ key: Date.now() })}>
				{tree.length > 0 ? (
					<SidebarGroupContent>
						<SidebarMenu>
							{tree.map((node) => (
								<LabelRow
									key={node.path}
									node={node}
									depth={0}
									mailboxId={mailboxId}
									activeLabelId={activeLabelId}
									collapsedPaths={collapsedPaths}
									onToggle={toggle}
									onEdit={(label) => setDialog({ editing: label, key: Date.now() })}
									onDelete={setDeleting}
								/>
							))}
						</SidebarMenu>
					</SidebarGroupContent>
				) : null}
			</NavGroup>

			{dialog && (
				<LabelDialog
					key={dialog.key}
					mailboxId={mailboxId}
					onClose={() => setDialog(null)}
					editing={dialog.editing}
					parents={parents}
				/>
			)}

			{deleting ? (
				<ConfirmAction
					title={`Delete the label "${deleting.name}"?`}
					confirmLabel="Delete label"
					pending={deleteLabel.isPending}
					onClose={() => setDeleting(null)}
					onConfirm={() => void confirmDelete()}
				>
					Conversations keep their mail; only the label is removed.
				</ConfirmAction>
			) : null}
		</>
	);
}
