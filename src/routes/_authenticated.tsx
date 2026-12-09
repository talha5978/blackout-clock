import { createFileRoute, Outlet, redirect, useRouter, Link } from "@tanstack/react-router";
import { getCurrentUserFn, logoutFn } from "~/server/auth.functions";
import { toast } from "sonner";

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
			<header className="border-b sticky top-0 z-40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 print:hidden">
				<div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
					<div className="flex items-center gap-6 min-w-0">
						<Link
							to="/dashboard"
							className="font-semibold tracking-tight whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
						>
							Blackout Clock
						</Link>
						<nav
							aria-label="Primary"
							className="flex items-center gap-4 text-sm text-muted-foreground overflow-x-auto"
						>
							<Link
								to="/dashboard"
								activeProps={{ className: "text-foreground font-medium" }}
								className="hover:text-foreground transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-1 py-0.5"
							>
								My homes
							</Link>
							<Link
								to="/simulate"
								activeProps={{ className: "text-foreground font-medium" }}
								className="hover:text-foreground transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-1 py-0.5 hidden sm:inline"
							>
								Quick simulator
							</Link>
							<Link
								to="/responders"
								activeProps={{ className: "text-foreground font-medium" }}
								className="hover:text-foreground transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-1 py-0.5"
							>
								Responders
							</Link>
						</nav>
					</div>

					<div className="flex items-center gap-3 shrink-0">
						<span className="text-sm text-muted-foreground hidden md:inline truncate max-w-[14rem]">
							{profile?.full_name || user.email}
						</span>
						<button
							type="button"
							onClick={handleLogout}
							className="h-8 px-2.5 rounded-md border text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						>
							Log out
						</button>
					</div>
				</div>
			</header>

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
