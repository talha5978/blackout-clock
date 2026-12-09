import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { getCurrentUserFn } from "~/server/auth.functions";
import { AppHeader } from "~/components/app-header";

/**
 * Protected layout route — all child routes under /_authenticated/* require a valid session.
 * Profile completeness is also enforced here.
 */
export const Route = createFileRoute("/_authenticated")({
	beforeLoad: async ({ location }) => {
		const { user, profile } = await getCurrentUserFn();

		if (!user) {
			throw redirect({
				to: "/login",
				search: { redirect: location.href },
			});
		}

		// Minimal completeness: need a display name
		const isProfileIncomplete = !profile?.full_name;

		if (isProfileIncomplete && !location.pathname.startsWith("/complete-profile")) {
			throw redirect({ to: "/complete-profile" });
		}

		return { user, profile };
	},
	component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
	const { user, profile } = Route.useRouteContext();

	return (
		<div className="min-h-screen flex flex-col bg-background text-foreground">
			<AppHeader user={user} profile={profile} maxWidth="7xl" />

			<main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8">
				<Outlet />
			</main>

			<footer className="border-t py-6 print:hidden">
				<div className="max-w-7xl mx-auto px-4 sm:px-6 text-center text-xs text-muted-foreground">
					Blackout Clock · Winter emergency thermal simulation · Live weather via Open-Meteo
				</div>
			</footer>
		</div>
	);
}
