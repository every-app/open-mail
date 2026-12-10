// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { Link } from "react-router";
import { btnClass, Panel } from "~/components/optic";

export function meta() {
	return [{ title: "Page not found · OpenMail" }];
}

/** A link to nothing: one card on the ground, as OpenSEO's not-found page. */
export default function NotFoundRoute() {
	return (
		<div className="flex min-h-dvh items-center justify-center p-4">
			<Panel as="div" className="o-status">
				<h2 className="o-status-title">Page not found</h2>
				<div className="o-status-body">The page you're looking for doesn't exist or has been moved.</div>
				<div className="o-status-actions">
					<Link to="/" className={btnClass("primary")}>
						See all mailboxes
					</Link>
				</div>
			</Panel>
		</div>
	);
}
