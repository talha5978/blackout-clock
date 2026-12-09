import { createFileRoute, Link, useNavigate, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { loginSchema, type LoginInput } from "~/schemas/auth";
import { loginWithPasswordFn, getGoogleAuthUrlFn, getCurrentUserFn } from "~/server/auth.functions";

export const Route = createFileRoute("/login")({
	beforeLoad: async () => {
		const { user } = await getCurrentUserFn();
		if (user) throw redirect({ to: "/dashboard" });
	},
	component: LoginPage,
});

function LoginPage() {
	const navigate = useNavigate();
	const [isGoogleLoading, setIsGoogleLoading] = useState(false);

	const {
		register,
		handleSubmit,
		formState: { errors, isSubmitting },
	} = useForm<LoginInput>({
		resolver: zodResolver(loginSchema),
	});

	async function onSubmit(values: LoginInput) {
		try {
			await loginWithPasswordFn({ data: values });
			toast.success("Signed in");
			navigate({ to: "/dashboard" });
		} catch (err: any) {
			toast.error(err?.message || "Unable to sign in. Check your email and password.");
		}
	}

	async function handleGoogle() {
		setIsGoogleLoading(true);
		try {
			const { url } = await getGoogleAuthUrlFn({
				data: { redirectTo: `${window.location.origin}/auth/callback` },
			});
			window.location.href = url;
		} catch (err: any) {
			toast.error(err?.message || "Google sign-in failed");
			setIsGoogleLoading(false);
		}
	}

	return (
		<div className="min-h-screen flex flex-col bg-background">
			<header className="border-b">
				<div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
					<Link to="/" className="font-semibold tracking-tight">
						Blackout Clock
					</Link>
					<Link to="/simulate" className="text-sm text-muted-foreground hover:text-foreground">
						Quick simulator
					</Link>
				</div>
			</header>

			<main className="flex-1 flex items-center justify-center px-4 py-10">
				<div className="w-full max-w-sm rounded-xl border bg-card p-6 sm:p-7 space-y-6">
					<div className="space-y-1.5">
						<h1 className="text-2xl font-bold tracking-tight">Sign in</h1>
						<p className="text-sm text-muted-foreground">
							Don’t have an account?{" "}
							<Link to="/signup" className="underline underline-offset-4 hover:text-foreground">
								Create one
							</Link>
						</p>
					</div>

					<form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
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
								autoComplete="current-password"
								aria-invalid={errors.password ? "true" : undefined}
								className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
								{...register("password")}
							/>
							{errors.password && (
								<p className="text-xs text-destructive" role="alert">
									{errors.password.message}
								</p>
							)}
						</div>

						<button
							type="submit"
							disabled={isSubmitting}
							className="w-full h-10 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
						>
							{isSubmitting ? "Signing in…" : "Sign in"}
						</button>
					</form>

					<div className="relative">
						<div className="absolute inset-0 flex items-center">
							<span className="w-full border-t" />
						</div>
						<div className="relative flex justify-center text-xs uppercase">
							<span className="bg-card px-2 text-muted-foreground">Or continue with</span>
						</div>
					</div>

					<button
						type="button"
						onClick={handleGoogle}
						disabled={isGoogleLoading}
						className="w-full h-10 rounded-md border text-sm font-medium hover:bg-accent disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						{isGoogleLoading ? "Redirecting…" : "Continue with Google"}
					</button>
				</div>
			</main>
		</div>
	);
}
