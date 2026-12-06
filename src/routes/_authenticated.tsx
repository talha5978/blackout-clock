import { createFileRoute, Outlet, redirect, useRouter } from "@tanstack/react-router";
import { getCurrentUserFn, logoutFn } from "~/server/auth.functions";
import { toast } from "sonner";

/**
 * Protected layout route — equivalent to your protected_layout.tsx.
 * All child routes under /_authenticated/* require a valid session.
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

		const isProfileIncomplete = !profile?.blood_group || !profile?.phone || !profile?.geo;

		// Only redirect if we are NOT already on the complete-profile page
		if (isProfileIncomplete && !location.pathname.startsWith("/complete-profile")) {
			throw redirect({ to: "/complete-profile" });
		}

		return { user, profile };
	},
	component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
	const { user, profile } = Route.useRouteContext();
	const router = useRouter();

	async function handleLogout() {
		try {
			await logoutFn();
			toast.success("Signed out");
			router.navigate({ to: "/" });
		} catch {
			toast.error("Failed to sign out");
		}
	}

	return (
		<div className="min-h-screen flex flex-col bg-background text-foreground">
			{/* Header */}
			<header className="border-b sticky top-0 z-40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
				<div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
					<div className="flex items-center gap-6">
						<a href="/feed" className="font-semibold tracking-tight">
							YourApp
						</a>
						<nav className="hidden sm:flex items-center gap-4 text-sm text-muted-foreground">
							<a href="/feed" className="hover:text-foreground transition">
								Feed
							</a>
							<a href="/dashboard" className="hover:text-foreground transition">
								Dashboard
							</a>
						</nav>
					</div>

					<div className="flex items-center gap-3">
						<span className="text-sm text-muted-foreground hidden sm:inline">
							{profile?.full_name || user.email}
						</span>
						<button
							onClick={handleLogout}
							className="text-sm font-medium text-muted-foreground hover:text-foreground transition"
						>
							Log out
						</button>
					</div>
				</div>
			</header>

			{/* Main content */}
			<main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6">
				<Outlet />
			</main>

			{/* Footer */}
			<footer className="border-t py-6">
				<div className="max-w-7xl mx-auto px-4 sm:px-6 text-center text-xs text-muted-foreground">
					Built with TanStack Start · Service layer · Supabase
				</div>
			</footer>
		</div>
	);
}
