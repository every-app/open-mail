import { CaretRightIcon, PlusIcon } from "@phosphor-icons/react";
import { type ReactNode, useState } from "react";
import { SidebarGroup, SidebarGroupAction, SidebarGroupLabel } from "~/components/ui/sidebar";

/**
 * A sidebar group with a heading that folds it (Folders, Labels) and a `+`
 * beside the heading. The caret shows on hover, on focus and while folded,
 * so an open group reads as a plain heading, as OpenSEO's.
 */
export function NavGroup({
	label,
	addLabel,
	onAdd,
	children,
}: {
	label: string;
	/** The `+`'s name: "New folder", "New label". */
	addLabel: string;
	onAdd: () => void;
	children?: ReactNode;
}) {
	const [open, setOpen] = useState(true);
	return (
		<SidebarGroup className="py-1">
			<SidebarGroupLabel
				render={<button type="button" />}
				className="o-nav-group-head h-7"
				aria-expanded={open}
				onClick={() => setOpen((o) => !o)}
			>
				{label}
				<CaretRightIcon aria-hidden className="o-nav-group-caret" />
			</SidebarGroupLabel>
			<SidebarGroupAction aria-label={addLabel} title={addLabel} onClick={onAdd} className="top-2">
				<PlusIcon />
			</SidebarGroupAction>
			{open ? children : null}
		</SidebarGroup>
	);
}
