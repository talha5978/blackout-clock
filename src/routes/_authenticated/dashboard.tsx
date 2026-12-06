import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/dashboard")({
	component: DashboardPage,
});

function DashboardPage() {
	const { user, profile } = Route.useRouteContext();

	return (
		<div className="space-y-6">
			<div>
				<h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
				<p className="text-muted-foreground text-sm mt-1">
					Overview for {profile?.full_name || user.email}
				</p>
			</div>

			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				{[
					{ label: "Blood group", value: profile?.blood_group ?? "—" },
					{ label: "Phone", value: profile?.phone ?? "—" },
					{ label: "Status", value: profile?.status ?? "active" },
				].map((item) => (
					<div key={item.label} className="rounded-lg border p-4">
						<p className="text-xs text-muted-foreground uppercase tracking-wider">{item.label}</p>
						<p className="mt-1 text-lg font-medium">{item.value}</p>
					</div>
				))}
			</div>
		</div>
	);
}
