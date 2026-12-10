import { MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { folderPath, searchPath } from "~/lib/mail-paths";

/**
 * The list's search: one plain Optic field on the title's line (under the
 * title on a phone), as the Gateway's "Search your apps…". Enter searches
 * (the syntax in app/lib/search-parser.ts), `/` focuses it
 * (routes/mailbox.tsx), Escape clears it. On the search page it shows the
 * query being looked at.
 */
export function MailSearch({ mailboxId, enabled = true }: { mailboxId: string; enabled?: boolean }) {
	const navigate = useNavigate();
	const location = useLocation();
	const [searchParams] = useSearchParams();
	const inputRef = useRef<HTMLInputElement>(null);
	const isSearchPage = /\/search(\/|$)/.test(location.pathname);
	const urlQuery = isSearchPage ? (searchParams.get("q") ?? "") : "";
	// Starred is a search too, but its page names it; the bar stays empty there.
	const shownQuery = urlQuery.trim() === "is:starred" ? "" : urlQuery;
	const [query, setQuery] = useState(shownQuery);

	// The field shows the search being looked at, and empties when leaving it.
	useEffect(() => setQuery(shownQuery), [shownQuery]);

	// Focused on arriving at an empty search (`/` is the shell's: routes/mailbox.tsx).
	useEffect(() => {
		if (enabled && isSearchPage && !urlQuery) inputRef.current?.focus();
	}, [enabled, isSearchPage, urlQuery]);

	const search = () => {
		const q = query.trim();
		if (!q) return;
		navigate(searchPath(mailboxId, q));
		inputRef.current?.blur();
	};
	const clear = () => {
		setQuery("");
		if (isSearchPage) navigate(folderPath(mailboxId, "inbox"));
		else inputRef.current?.focus();
	};
	const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
		if (e.key === "Enter") {
			e.preventDefault();
			search();
		}
		if (e.key === "Escape") {
			if (query) clear();
			else inputRef.current?.blur();
		}
	};

	return (
		<div role="search" className="o-field o-mail-search">
			<MagnifyingGlassIcon aria-hidden />
			<input
				ref={inputRef}
				type="search"
				value={query}
				onChange={(e) => setQuery(e.target.value)}
				onKeyDown={onKeyDown}
				placeholder="Search mail"
				aria-label="Search mail"
				aria-keyshortcuts="/"
				autoComplete="off"
				spellCheck={false}
			/>
			{query ? (
				<button type="button" className="o-btn o-btn-quiet o-sm o-icon-btn" aria-label="Clear search" onClick={clear}>
					<XIcon aria-hidden />
				</button>
			) : (
				<kbd className="o-kbd o-mail-search-key" aria-hidden>
					/
				</kbd>
			)}
		</div>
	);
}
