// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import {
	isRouteErrorResponse,
	Links,
	Meta,
	Outlet,
	Scripts,
	ScrollRestoration,
} from "react-router";
import { Toaster } from "sonner";
import { btnClass, OpticFinish, Panel, Spinner } from "~/components/optic";
import { TooltipProvider } from "~/components/ui/tooltip";
import { themePreferenceInitScript, useThemePreference } from "~/lib/theme";
import { ApiError } from "~/services/api";
import "./index.css";

function makeQueryClient() {
	return new QueryClient({
		defaultOptions: {
			queries: {
				staleTime: 30_000,
				refetchOnWindowFocus: false,
				retry: (failureCount, error) => {
					// Don't retry 4xx errors (not found, unauthorized, etc.)
					if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
						return false;
					}
					return failureCount < 2;
				},
			},
		},
		mutationCache: new MutationCache({
			onError: (error) => {
				// Global fallback for mutations that don't handle errors themselves.
				// Consumers using mutateAsync + try/catch handle their own errors.
				console.error("Mutation failed:", error);
			},
		}),
	});
}

// Lazy singleton for the browser — avoids module-scope instantiation that
// leaks cache across SSR requests.
let browserQueryClient: QueryClient | undefined;
function getQueryClient() {
	if (typeof window === "undefined") {
		// SSR: always create a fresh client per request to prevent cross-user cache leaks
		return makeQueryClient();
	}
	// Browser: reuse the same client across navigations
	if (!browserQueryClient) browserQueryClient = makeQueryClient();
	return browserQueryClient;
}

export function Layout({ children }: { children: React.ReactNode }) {
	return (
		// data-finish turns Optic on from the first paint; OpticFinish (in App)
		// adds the ground once the page runs.
		<html lang="en" data-finish="optic" suppressHydrationWarning>
			<head>
				<meta charSet="UTF-8" />
				{/* Before any paint: the theme from localStorage or the system (no flash). */}
				<script dangerouslySetInnerHTML={{ __html: themePreferenceInitScript }} />
				<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
				<link
					rel="icon"
					type="image/x-icon"
					href="/favicon.ico"
					sizes="48x48 32x32 16x16"
				/>
				<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
				{/* The app's font, asked for while the HTML parses so text paints in it. */}
				<link
					rel="preload"
					as="font"
					type="font/woff2"
					href="/fonts/instrument-sans-latin.woff2"
					crossOrigin="anonymous"
				/>
				<title>OpenMail</title>
				<Meta />
				<Links />
			</head>
			<body className="bg-background text-foreground antialiased">
				{children}
				<ScrollRestoration />
				<Scripts />
			</body>
		</html>
	);
}

export function HydrateFallback() {
	return (
		<div className="flex h-dvh items-center justify-center">
			<Spinner label="Loading" />
		</div>
	);
}

/**
 * Toasts in the app's theme, bottom-left (Gmail's corner); Optic makes them
 * glass. Sonner's "system"
 * follows prefers-color-scheme exactly as the app's "system" preference does.
 */
function ThemedToaster() {
	const { themePreference } = useThemePreference();
	return (
		<Toaster
			theme={themePreference}
			position="bottom-left"
			mobileOffset={{ bottom: 16 }}
		/>
	);
}

export default function App() {
	// Use useState to ensure each SSR request gets a fresh client while the
	// browser reuses the same singleton across navigations.
	const [queryClient] = useState(getQueryClient);
	return (
		<QueryClientProvider client={queryClient}>
			<TooltipProvider>
				<OpticFinish />
				<Outlet />
				<ThemedToaster />
			</TooltipProvider>
		</QueryClientProvider>
	);
}

/** A crash or a bad link: one card in the page's place, as OpenSEO's StatusCard. */
export function ErrorBoundary({ error }: { error: unknown }) {
	let title = "Something went wrong";
	let description = "Reload the page. If it keeps happening, the details are in the browser's console.";

	if (isRouteErrorResponse(error)) {
		if (error.status === 404) {
			title = "Page not found";
			description = "The page you're looking for doesn't exist or has been moved.";
		} else {
			title = `Error ${error.status}`;
			description = error.statusText || description;
		}
	} else if (error instanceof Error && import.meta.env.DEV) {
		description = error.message;
	}

	return (
		<div className="flex min-h-dvh items-center justify-center p-4">
			<OpticFinish />
			<Panel as="div" className="o-status">
				<h2 className="o-status-title">{title}</h2>
				<div className="o-status-body">{description}</div>
				<div className="o-status-actions">
					<a href="/" className={btnClass("primary")}>
						See all mailboxes
					</a>
				</div>
			</Panel>
		</div>
	);
}
