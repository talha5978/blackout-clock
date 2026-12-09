import { Outlet, createRootRouteWithContext, HeadContent, Scripts, Link } from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import { Toaster } from "sonner";
import appCss from "~/styles.css?url";

export const Route = createRootRouteWithContext<{
	queryClient: QueryClient;
}>()({
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1" },
			{ title: "Blackout Clock — Winter Outage Thermal Countdown" },
			{
				name: "description",
				content:
					"Calculate how many hours your home stays safe during a winter power outage using live outdoor weather and Newton’s cooling model.",
			},
		],
		links: [{ rel: "stylesheet", href: appCss }],
	}),
	component: RootComponent,
	errorComponent: ErrorBoundary,
	notFoundComponent: NotFound,
});

function RootComponent() {
	return (
		<html lang="en" suppressHydrationWarning>
			<head>
				<HeadContent />
			</head>
			<body>
				<Outlet />
				<Toaster position="top-right" richColors closeButton />
				<Scripts />
			</body>
		</html>
	);
}

function ErrorBoundary({ error }: { error: unknown }) {
	const errorMessage = error instanceof Error ? error.message : "An unexpected error occurred.";

	return (
		<html lang="en">
			<head>
				<title>Error</title>
			</head>
			<body className="min-h-screen flex items-center justify-center p-8">
				<div className="max-w-md text-center space-y-4">
					<h1 className="text-2xl font-bold">Something went wrong</h1>
					<p className="text-muted-foreground">{errorMessage}</p>
					<a href="/" className="underline text-sm">
						Go home
					</a>
				</div>
			</body>
		</html>
	);
}

function NotFound() {
	return (
		<main className="min-h-screen flex items-center justify-center p-8">
			<div className="max-w-md text-center space-y-4">
				<h1 className="text-2xl font-bold">Page not found</h1>
				<p className="text-muted-foreground">The page you’re looking for doesn’t exist.</p>
				<Link to="/" className="underline text-sm">
					Go home
				</Link>
			</div>
		</main>
	);
}
