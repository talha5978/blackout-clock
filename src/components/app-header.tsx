import { useEffect, useId, useState } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { LogOut, Menu, Shield, UserCheck, X } from "lucide-react";
import { toast } from "sonner";
import { logoutFn } from "~/server/auth.functions";
import { cn } from "~/lib/utils";

interface UserSummary {
	email?: string | null;
}

interface ProfileSummary {
	full_name?: string | null;
	role?: string | null;
}

interface Props {
	user?: UserSummary | null;
	profile?: ProfileSummary | null;
	maxWidth?: "6xl" | "7xl";
}

const ROLE_LABEL: Record<string, string> = {
	household: "Household",
	responder: "Responder",
	both: "Household + Responder",
};

function BrandMark() {
	return (
		<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
			<circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.75" />
			<path
				d="M12 6.5V12L15.75 14.25"
				stroke="var(--color-telemetry)"
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
			<circle cx="12" cy="12" r="1.25" fill="currentColor" />
		</svg>
	);
}

export function AppHeader({ user, profile, maxWidth = "7xl" }: Props) {
	const router = useRouter();
	const mobileMenuId = useId();
	const [mobileOpen, setMobileOpen] = useState(false);
	const [signingOut, setSigningOut] = useState(false);

	const isAuthenticated = Boolean(user);
	const role = profile?.role || "household";
	const isResponder = role === "responder" || role === "both";
	const displayName = profile?.full_name || user?.email || "Account";

	useEffect(() => {
		if (!mobileOpen) return;
		function onKeyDown(e: KeyboardEvent) {
			if (e.key === "Escape") setMobileOpen(false);
		}
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [mobileOpen]);

	async function handleLogout() {
		setSigningOut(true);
		try {
			await logoutFn();
			setMobileOpen(false);
			toast.success("Signed out");
			router.navigate({ to: "/" });
		} catch {
			toast.error("Failed to sign out");
		} finally {
			setSigningOut(false);
		}
	}

	const containerClass = maxWidth === "6xl" ? "max-w-6xl" : "max-w-7xl";
	const homeTarget = isAuthenticated ? (role === "responder" ? "/responders" : "/dashboard") : "/";

	return (
		<header className="border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80 sticky top-0 z-40 print:hidden">
			<div
				className={cn(
					containerClass,
					"mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4",
				)}
			>
				{/* Brand + primary links */}
				<div className="flex items-center gap-6 min-w-0">
					<Link
						to={homeTarget}
						className="inline-flex items-center gap-2.5 font-semibold tracking-tight text-foreground whitespace-nowrap rounded-md px-1 py-1 -ml-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<BrandMark />
						<span>Blackout Clock</span>
					</Link>

					{isAuthenticated ? (
						<nav aria-label="Primary" className="hidden md:flex items-center gap-1 text-sm">
							<Link
								to="/dashboard"
								activeProps={{
									className: "bg-accent text-foreground font-medium",
								}}
								inactiveProps={{
									className:
										"text-muted-foreground hover:text-foreground hover:bg-accent/50",
								}}
								className="rounded-md px-3 py-1.5 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								My homes
							</Link>
							<Link
								to="/simulate"
								activeProps={{
									className: "bg-accent text-foreground font-medium",
								}}
								inactiveProps={{
									className:
										"text-muted-foreground hover:text-foreground hover:bg-accent/50",
								}}
								className="rounded-md px-3 py-1.5 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								Simulator
							</Link>
							<Link
								to="/responders"
								activeProps={{
									className: "bg-accent text-foreground font-medium",
								}}
								inactiveProps={{
									className:
										"text-muted-foreground hover:text-foreground hover:bg-accent/50",
								}}
								className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								<span>Responders</span>
								{isResponder && (
									<span
										className="h-1.5 w-1.5 rounded-full bg-telemetry"
										title="Responder access active"
										aria-hidden="true"
									/>
								)}
							</Link>
						</nav>
					) : (
						<nav aria-label="Primary" className="hidden md:flex items-center gap-1 text-sm">
							<Link
								to="/simulate"
								activeProps={{
									className: "bg-accent text-foreground font-medium",
								}}
								inactiveProps={{
									className:
										"text-muted-foreground hover:text-foreground hover:bg-accent/50",
								}}
								className="rounded-md px-3 py-1.5 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								Live simulator
							</Link>
						</nav>
					)}
				</div>

				{/* Right actions */}
				<div className="hidden md:flex items-center gap-2.5 shrink-0">
					{isAuthenticated ? (
						<>
							<Link
								to="/complete-profile"
								title="Edit profile and role"
								className="inline-flex items-center gap-2 h-8 px-2.5 rounded-md border bg-background text-xs hover:bg-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								{isResponder ? (
									<Shield
										className="h-3.5 w-3.5 text-telemetry shrink-0"
										aria-hidden="true"
									/>
								) : (
									<UserCheck
										className="h-3.5 w-3.5 text-muted-foreground shrink-0"
										aria-hidden="true"
									/>
								)}
								<span className="font-medium text-foreground truncate max-w-[10rem]">
									{displayName}
								</span>
								<span className="text-muted-foreground border-l pl-2">
									{ROLE_LABEL[role] || "Household"}
								</span>
							</Link>

							<button
								type="button"
								onClick={handleLogout}
								disabled={signingOut}
								className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								<LogOut className="h-3.5 w-3.5" aria-hidden="true" />
								<span>{signingOut ? "Signing out…" : "Log out"}</span>
							</button>
						</>
					) : (
						<>
							<Link
								to="/login"
								className="inline-flex items-center h-9 px-3 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								Log in
							</Link>
							<Link
								to="/signup"
								className="inline-flex items-center h-9 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
							>
								Get started
							</Link>
						</>
					)}
				</div>

				{/* Mobile toggle */}
				<button
					type="button"
					onClick={() => setMobileOpen((v) => !v)}
					aria-expanded={mobileOpen}
					aria-controls={mobileMenuId}
					aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
					className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-md border text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					{mobileOpen ? (
						<X className="h-5 w-5" aria-hidden="true" />
					) : (
						<Menu className="h-5 w-5" aria-hidden="true" />
					)}
				</button>
			</div>

			{/* Mobile drawer */}
			{mobileOpen && (
				<div id={mobileMenuId} className="md:hidden border-t bg-card px-4 py-3 space-y-2">
					{isAuthenticated ? (
						<>
							<nav aria-label="Mobile navigation" className="grid gap-1">
								<Link
									to="/dashboard"
									onClick={() => setMobileOpen(false)}
									activeProps={{ className: "bg-accent text-foreground font-medium" }}
									className="flex items-center h-11 px-3 rounded-md text-sm text-muted-foreground hover:bg-accent/60"
								>
									My homes
								</Link>
								<Link
									to="/simulate"
									onClick={() => setMobileOpen(false)}
									activeProps={{ className: "bg-accent text-foreground font-medium" }}
									className="flex items-center h-11 px-3 rounded-md text-sm text-muted-foreground hover:bg-accent/60"
								>
									Simulator
								</Link>
								<Link
									to="/responders"
									onClick={() => setMobileOpen(false)}
									activeProps={{ className: "bg-accent text-foreground font-medium" }}
									className="flex items-center justify-between h-11 px-3 rounded-md text-sm text-muted-foreground hover:bg-accent/60"
								>
									<span>Responders</span>
									{isResponder && (
										<span className="text-xs font-medium text-telemetry">Active</span>
									)}
								</Link>
							</nav>
							<div className="border-t pt-2 grid gap-1">
								<Link
									to="/complete-profile"
									onClick={() => setMobileOpen(false)}
									className="flex items-center justify-between h-11 px-3 rounded-md text-sm hover:bg-accent/60"
								>
									<span className="font-medium truncate">{displayName}</span>
									<span className="text-xs text-muted-foreground">
										{ROLE_LABEL[role] || "Household"} · Edit
									</span>
								</Link>
								<button
									type="button"
									onClick={handleLogout}
									disabled={signingOut}
									className="flex items-center gap-2 h-11 px-3 rounded-md text-sm text-left text-muted-foreground hover:bg-accent/60 hover:text-foreground"
								>
									<LogOut className="h-4 w-4" aria-hidden="true" />
									<span>{signingOut ? "Signing out…" : "Log out"}</span>
								</button>
							</div>
						</>
					) : (
						<nav aria-label="Mobile navigation" className="grid gap-1.5">
							<Link
								to="/simulate"
								onClick={() => setMobileOpen(false)}
								className="flex items-center h-11 px-3 rounded-md text-sm font-medium hover:bg-accent"
							>
								Live simulator
							</Link>
							<Link
								to="/login"
								onClick={() => setMobileOpen(false)}
								className="flex items-center h-11 px-3 rounded-md text-sm font-medium hover:bg-accent"
							>
								Log in
							</Link>
							<Link
								to="/signup"
								onClick={() => setMobileOpen(false)}
								className="flex items-center justify-center h-11 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium"
							>
								Get started
							</Link>
						</nav>
					)}
				</div>
			)}
		</header>
	);
}
