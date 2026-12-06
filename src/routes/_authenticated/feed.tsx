import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/feed")({
	component: FeedPage,
});

function FeedPage() {
	const { profile } = Route.useRouteContext();

	return (
		<div className="space-y-6">
			<div>
				<h1 className="text-2xl font-bold tracking-tight">Feed</h1>
				<p className="text-muted-foreground text-sm mt-1">
					Welcome back{profile?.full_name ? `, ${profile.full_name}` : ""}.
				</p>
			</div>

			<div className="rounded-lg border border-dashed p-12 text-center">
				<p className="text-muted-foreground text-sm">
					This is your main authenticated feed route.
					<br />
					Replace this with your domain-specific list / wave-sorted feed / dashboard widgets.
				</p>
			</div>
		</div>
	);
}
