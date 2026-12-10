import { cn } from "~/lib/cn";
import { avatarColor, initialOf, parsePerson } from "./people";

/**
 * A sender's initial on a tint of OpenSEO's tag palette, picked from the
 * address. `name` is the display name when the address alone doesn't carry
 * it; `self` (mail the mailbox sent, and its drafts) uses the accent so
 * "you" reads the same everywhere in a thread.
 */
export function SenderAvatar({
	sender,
	name,
	self,
	className,
}: {
	sender: string;
	name?: string;
	self?: boolean;
	className?: string;
}) {
	const parsed = parsePerson(sender);
	const person = name ? { ...parsed, name, hasName: true } : parsed;
	return (
		<span
			aria-hidden
			data-tag={self ? undefined : avatarColor(person.address)}
			data-self={self ? "" : undefined}
			className={cn("o-avatar", className)}
		>
			{initialOf(person)}
		</span>
	);
}
