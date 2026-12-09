import { createFileRoute, Link, useNavigate, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { AppHeader } from "~/components/app-header";
import { signupSchema, type SignupInput } from "~/schemas/auth";
import { signupWithPasswordFn, getCurrentUserFn, updateMyRoleFn } from "~/server/auth.functions";
import type { UserRole } from "~/schemas/household";

export const Route = createFileRoute("/signup")({
	beforeLoad: async () => {
		const { user, profile } = await getCurrentUserFn();
		if (user) {
			throw redirect({ to: profile?.role === "responder" ? "/responders" : "/dashboard" });
		}
	},
	component: SignupPage,
});

function SignupPage() {
	const navigate = useNavigate();
	const [role, setRole] = useState<UserRole>("household");

	const {
		register,
		handleSubmit,
		formState: { errors, isSubmitting },
	} = useForm<SignupInput>({
		resolver: zodResolver(signupSchema),
	});

	async function onSubmit(values: SignupInput) {
		try {
			const res = await signupWithPasswordFn({ data: values });
			if (res?.user && role !== "household") {
				try {
					await updateMyRoleFn({ data: { role } });
				} catch {
					// If email confirmation is required before session is active, user can finish in complete-profile
				}
			}
			toast.success("Account created — check your email to verify if prompted");
			navigate({ to: role === "responder" ? "/responders" : "/dashboard" });
		} catch (err: any) {
			toast.error(err?.message || "Unable to create account. Check your details and try again.");
		}
	}

	return (
		<div className="min-h-screen flex flex-col bg-background">
			<AppHeader maxWidth="6xl" />

			<main className="flex-1 flex items-center justify-center px-4 py-10">
				<div className="w-full max-w-sm rounded-xl border bg-card p-6 sm:p-7 space-y-6">
					<div className="space-y-1.5">
						<h1 className="text-2xl font-bold tracking-tight">Create account</h1>
						<p className="text-sm text-muted-foreground">
							Already have an account?{" "}
							<Link to="/login" className="underline underline-offset-4 hover:text-foreground">
								Sign in
							</Link>
						</p>
					</div>

					<form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
						<div className="space-y-1.5">
							<label htmlFor="full_name" className="block text-sm font-medium">
								Full name
							</label>
							<input
								id="full_name"
								type="text"
								autoComplete="name"
								className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
								placeholder="Jane Doe"
								{...register("full_name")}
							/>
						</div>

						<div className="space-y-1.5">
							<label htmlFor="email" className="block text-sm font-medium">
								Email
							</label>
							<input
								id="email"
								type="email"
								autoComplete="email"
								aria-invalid={errors.email ? "true" : undefined}
								className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
								placeholder="you@example.com"
								{...register("email")}
							/>
							{errors.email && (
								<p className="text-xs text-destructive" role="alert">
									{errors.email.message}
								</p>
							)}
						</div>

						<div className="space-y-1.5">
							<label htmlFor="password" className="block text-sm font-medium">
								Password
							</label>
							<input
								id="password"
								type="password"
								autoComplete="new-password"
								aria-invalid={errors.password ? "true" : undefined}
								className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
								{...register("password")}
							/>
							{errors.password && (
								<p className="text-xs text-destructive" role="alert">
									{errors.password.message}
								</p>
							)}
						</div>

						<div className="space-y-1.5">
							<label htmlFor="signup-role" className="block text-sm font-medium">
								I am joining as
							</label>
							<select
								id="signup-role"
								value={role}
								onChange={(e) => setRole(e.target.value as UserRole)}
								className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								<option value="household">Household — protect my home</option>
								<option value="responder">Responder — triage community homes</option>
								<option value="both">Both — protect my home &amp; help community</option>
							</select>
						</div>

						<button
							type="submit"
							disabled={isSubmitting}
							className="w-full h-10 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
						>
							{isSubmitting ? "Creating account…" : "Create account"}
						</button>
					</form>
				</div>
			</main>
		</div>
	);
}
