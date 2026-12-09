import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { AuthService } from "~/services/auth.service.server";
import { BaseService } from "~/services/base.server.service";
import { clearCachedProfile } from "~/utils/auth-cache.server";
import { ApiError } from "~/utils/errors/ApiError";

const profileSchema = z.object({
	full_name: z.string().min(2, "Name is required"),
	phone: z.string().max(30).optional(),
	role: z.enum(["household", "responder", "both"]),
});

type ProfileInput = z.infer<typeof profileSchema>;

const updateProfileFn = createServerFn({ method: "POST" })
	.validator((data: unknown) => profileSchema.parse(data))
	.handler(async ({ data }) => {
		const request = getRequest();
		const auth = new AuthService(request);
		const user = await auth.requireUser();

		const service = new BaseService(request);
		const { error } = await service.supabase
			.from("profiles")
			.update({
				full_name: data.full_name,
				phone: data.phone || null,
				role: data.role,
			})
			.eq("id", user.id);

		if (error) {
			throw new ApiError(error.message, 500);
		}

		clearCachedProfile(request.headers.get("cookie"));
		return { success: true };
	});

export const Route = createFileRoute("/_authenticated/complete-profile")({
	component: CompleteProfilePage,
});

function CompleteProfilePage() {
	const { profile } = Route.useRouteContext();
	const navigate = useNavigate();
	const router = useRouter();
	const isEditing = Boolean(profile?.full_name);

	const {
		register,
		handleSubmit,
		formState: { errors, isSubmitting },
	} = useForm<ProfileInput>({
		resolver: zodResolver(profileSchema),
		defaultValues: {
			full_name: profile?.full_name ?? "",
			phone: profile?.phone ?? "",
			role: (profile?.role as ProfileInput["role"]) ?? "household",
		},
	});

	async function onSubmit(values: ProfileInput) {
		try {
			await updateProfileFn({ data: values });
			await router.invalidate();
			toast.success(isEditing ? "Profile updated" : "Profile completed");
			navigate({ to: values.role === "responder" ? "/responders" : "/dashboard" });
		} catch (err: any) {
			toast.error(err?.message || "Failed to update profile");
		}
	}

	return (
		<div className="max-w-md mx-auto rounded-xl border bg-card p-6 sm:p-7 space-y-6">
			<div className="space-y-1.5">
				<h1 className="text-2xl font-bold tracking-tight">
					{isEditing ? "Profile & role settings" : "Complete your profile"}
				</h1>
				<p className="text-sm text-muted-foreground">
					Manage your contact details and whether you use Blackout Clock as a household, responder,
					or both.
				</p>
			</div>

			<form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
				<div className="space-y-1.5">
					<label htmlFor="cp-full-name" className="block text-sm font-medium">
						Full name
					</label>
					<input
						id="cp-full-name"
						type="text"
						autoComplete="name"
						aria-invalid={errors.full_name ? "true" : undefined}
						className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						{...register("full_name")}
					/>
					{errors.full_name && (
						<p className="text-xs text-destructive" role="alert">
							{errors.full_name.message}
						</p>
					)}
				</div>

				<div className="space-y-1.5">
					<label htmlFor="cp-phone" className="block text-sm font-medium">
						Phone <span className="text-muted-foreground font-normal">(optional)</span>
					</label>
					<input
						id="cp-phone"
						type="tel"
						autoComplete="tel"
						className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						placeholder="+1 555 123 4567"
						{...register("phone")}
					/>
					{errors.phone && (
						<p className="text-xs text-destructive" role="alert">
							{errors.phone.message}
						</p>
					)}
				</div>

				<div className="space-y-1.5">
					<label htmlFor="cp-role" className="block text-sm font-medium">
						Role
					</label>
					<select
						id="cp-role"
						className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						{...register("role")}
					>
						<option value="household">Household — protect my home</option>
						<option value="responder">Responder — triage community homes</option>
						<option value="both">Both — protect my home &amp; triage community</option>
					</select>
					{errors.role && (
						<p className="text-xs text-destructive" role="alert">
							{errors.role.message}
						</p>
					)}
				</div>

				<div className="flex items-center gap-2.5 pt-1">
					<button
						type="submit"
						disabled={isSubmitting}
						className="flex-1 h-10 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
					>
						{isSubmitting ? "Saving…" : isEditing ? "Save changes" : "Save & continue"}
					</button>
					{isEditing && (
						<Link
							to={profile?.role === "responder" ? "/responders" : "/dashboard"}
							className="inline-flex items-center h-10 px-4 rounded-md border text-sm font-medium hover:bg-accent transition-colors"
						>
							Cancel
						</Link>
					)}
				</div>
			</form>
		</div>
	);
}
