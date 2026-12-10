import { PencilSimpleIcon } from "@phosphor-icons/react";
import type { ComponentType, ReactNode } from "react";
import { Btn, SectionMessage } from "~/components/optic";
import { useUIStore } from "~/hooks/useUIStore";

/**
 * An empty list, in the list's panel under its head: Optic's section message
 * (the icon on the title's line, a sentence, the action on the text edge),
 * with Compose where writing is the way to fill it.
 */
export function ListEmpty({
	icon,
	title,
	description,
	showCompose = false,
	children,
}: {
	icon: ComponentType<{ "aria-hidden"?: boolean }>;
	title: string;
	description?: ReactNode;
	showCompose?: boolean;
	children?: ReactNode;
}) {
	return (
		<SectionMessage
			icon={icon}
			title={title}
			divider
			actions={
				showCompose || children ? (
					<>
						{children}
						{showCompose ? (
							<Btn
								variant="secondary"
								icon={<PencilSimpleIcon aria-hidden />}
								onClick={() => useUIStore.getState().openCompose()}
							>
								Compose
							</Btn>
						) : null}
					</>
				) : undefined
			}
		>
			{description}
		</SectionMessage>
	);
}
