import { type FormEvent, useState } from "react";
import { Btn, GlassDialog } from "~/components/optic";
import { Field, FieldError, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { useCreateFolder } from "~/queries/folders";

/** New folder: a name. Rendered only while open. */
export function CreateFolderDialog({
	mailboxId,
	open,
	onOpenChange,
}: {
	mailboxId: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const createFolder = useCreateFolder();
	const [name, setName] = useState("");

	if (!open) return null;

	const close = () => {
		setName("");
		createFolder.reset();
		onOpenChange(false);
	};

	const handleSubmit = async (e: FormEvent) => {
		e.preventDefault();
		const trimmed = name.trim();
		if (!trimmed) return;
		try {
			await createFolder.mutateAsync({ mailboxId, name: trimmed });
			close();
		} catch {
			// The error shows under the field; the dialog stays open to retry.
		}
	};

	return (
		<GlassDialog title="New folder" size="sm" busy={createFolder.isPending} onClose={close}>
			<form onSubmit={handleSubmit}>
				<div className="o-ws-fields">
					<Field data-invalid={createFolder.isError || undefined}>
						<FieldLabel htmlFor="new-folder-name">Name</FieldLabel>
						<Input
							id="new-folder-name"
							placeholder="Projects"
							value={name}
							onChange={(e) => setName(e.target.value)}
							aria-invalid={createFolder.isError || undefined}
							autoFocus
							required
						/>
						{createFolder.isError ? <FieldError>Couldn't create the folder. Try again.</FieldError> : null}
					</Field>
				</div>
				<div className="o-dialog-actions">
					<Btn variant="quiet" onClick={close} disabled={createFolder.isPending}>
						Cancel
					</Btn>
					<Btn type="submit" variant="primary" pending={createFolder.isPending} disabled={!name.trim()}>
						Create folder
					</Btn>
				</div>
			</form>
		</GlassDialog>
	);
}
