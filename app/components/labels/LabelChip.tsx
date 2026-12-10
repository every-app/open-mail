import { XIcon } from "@phosphor-icons/react";
import { cn } from "~/lib/cn";
import type { Label, LabelColor } from "~/types";

export const LABEL_COLORS: LabelColor[] = [
	"slate",
	"rose",
	"amber",
	"lime",
	"emerald",
	"sky",
	"violet",
	"fuchsia",
];

/** The swatch dot for a label color (sidebar, pickers), in OpenSEO's tag palette. */
export function LabelDot({ color, className }: { color: LabelColor; className?: string }) {
	return <span aria-hidden data-tag={color} className={cn("o-tag-dot", className)} />;
}

/**
 * A label as a chip, as OpenSEO's tags: before the subject in the list,
 * under the subject in the conversation. With `onRemove`, an × removes it
 * from the conversation.
 */
export function LabelChip({
	label,
	onRemove,
	className,
}: {
	label: Label;
	onRemove?: () => void;
	className?: string;
}) {
	return (
		<span data-tag={label.color} className={cn("o-tag-chip", className)} title={label.name}>
			<span className="o-tag-dot" aria-hidden />
			<span className="o-tag-name">{label.name}</span>
			{onRemove && (
				<button
					type="button"
					onClick={(e) => {
						e.stopPropagation();
						onRemove();
					}}
					aria-label={`Remove label ${label.name}`}
				>
					<XIcon aria-hidden />
				</button>
			)}
		</span>
	);
}
