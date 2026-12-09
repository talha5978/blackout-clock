import { useId } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { insulationSchema, type HouseholdInput, type Insulation } from "~/schemas/household";
import { LocationPicker } from "~/components/location-picker";
import { cn } from "~/lib/utils";

const INSULATION_OPTIONS: { value: Insulation; label: string; hint: string }[] = [
	{ value: "poor", label: "Poor", hint: "Older build, drafty windows" },
	{ value: "average", label: "Average", hint: "Standard modern build" },
	{ value: "good", label: "Good", hint: "Upgraded walls & attic" },
	{ value: "excellent", label: "Excellent", hint: "Triple-pane, tight envelope" },
];

const formSchema = z.object({
	label: z.string().max(80).optional().nullable(),
	floorAreaM2: z
		.number({ invalid_type_error: "Enter a floor area between 15 and 1000 m²" })
		.min(15, "Minimum 15 m²")
		.max(1000, "Maximum 1000 m²"),
	insulation: insulationSchema,
	floors: z.number().int().min(1).max(5),
	occupants: z.number().int().min(0, "Cannot be negative").max(30, "Maximum 30"),
	vulnerableCount: z.number().int().min(0, "Cannot be negative").max(20, "Maximum 20"),
	latitude: z.number().min(-90).max(90).optional().nullable(),
	longitude: z.number().min(-180).max(180).optional().nullable(),
	addressText: z.string().max(200).optional().nullable(),
	shareWithResponders: z.boolean(),
});

export type HouseholdFormValues = HouseholdInput;

interface Props {
	defaultValues?: Partial<HouseholdFormValues>;
	submitLabel?: string;
	onSubmit: (values: HouseholdFormValues) => void | Promise<void>;
	onCancel?: () => void;
	isSubmitting?: boolean;
	/** Hide share / label / saved-location fields for the quick public simulator */
	compact?: boolean;
	className?: string;
}

export function HouseholdForm({
	defaultValues,
	submitLabel = "Calculate safe time",
	onSubmit,
	onCancel,
	isSubmitting,
	compact = false,
	className,
}: Props) {
	const idPrefix = useId();
	const labelId = `${idPrefix}-label`;
	const areaId = `${idPrefix}-area`;
	const occupantsId = `${idPrefix}-occupants`;
	const vulnerableId = `${idPrefix}-vulnerable`;
	const shareId = `${idPrefix}-share`;

	const {
		register,
		handleSubmit,
		watch,
		setValue,
		formState: { errors },
	} = useForm<z.infer<typeof formSchema>>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			label: defaultValues?.label ?? "",
			floorAreaM2: defaultValues?.floorAreaM2 ?? 100,
			insulation: defaultValues?.insulation ?? "average",
			floors: defaultValues?.floors ?? 1,
			occupants: defaultValues?.occupants ?? 2,
			vulnerableCount: defaultValues?.vulnerableCount ?? 0,
			latitude: defaultValues?.latitude ?? null,
			longitude: defaultValues?.longitude ?? null,
			addressText: defaultValues?.addressText ?? null,
			shareWithResponders: defaultValues?.shareWithResponders ?? false,
		},
	});

	const insulation = watch("insulation");
	const floors = watch("floors");
	const latitude = watch("latitude");
	const longitude = watch("longitude");
	const addressText = watch("addressText");

	return (
		<form onSubmit={handleSubmit(onSubmit)} className={cn("space-y-5", className)} noValidate>
			{!compact && (
				<div className="space-y-1.5">
					<label htmlFor={labelId} className="block text-sm font-medium">
						Home name <span className="text-muted-foreground font-normal">(optional)</span>
					</label>
					<input
						id={labelId}
						type="text"
						className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						placeholder="e.g. Main house, Grandma’s apartment"
						{...register("label")}
					/>
				</div>
			)}

			<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
				<div className="space-y-1.5">
					<label htmlFor={areaId} className="block text-sm font-medium">
						Floor area
					</label>
					<div className="relative">
						<input
							id={areaId}
							type="number"
							inputMode="numeric"
							step="1"
							min={15}
							max={1000}
							aria-invalid={errors.floorAreaM2 ? "true" : undefined}
							aria-describedby={errors.floorAreaM2 ? `${areaId}-err` : undefined}
							className="flex h-10 w-full rounded-md border border-input bg-background pl-3 pr-10 py-2 text-base sm:text-sm tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							{...register("floorAreaM2", { valueAsNumber: true })}
						/>
						<span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">
							m²
						</span>
					</div>
					{errors.floorAreaM2 && (
						<p id={`${areaId}-err`} className="text-xs text-destructive" role="alert">
							{errors.floorAreaM2.message}
						</p>
					)}
				</div>

				<div className="space-y-1.5">
					<span className="block text-sm font-medium" id={`${idPrefix}-floors-label`}>
						Floors
					</span>
					<div
						className="grid grid-cols-5 gap-1.5"
						role="group"
						aria-labelledby={`${idPrefix}-floors-label`}
					>
						{[1, 2, 3, 4, 5].map((n) => (
							<button
								key={n}
								type="button"
								aria-pressed={floors === n}
								onClick={() => setValue("floors", n, { shouldValidate: true })}
								className={cn(
									"h-10 rounded-md border text-sm font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
									floors === n
										? "border-primary bg-primary text-primary-foreground"
										: "border-input bg-background hover:bg-accent",
								)}
							>
								{n}
							</button>
						))}
					</div>
					<input type="hidden" {...register("floors", { valueAsNumber: true })} />
				</div>
			</div>

			<div className="space-y-2">
				<span className="block text-sm font-medium" id={`${idPrefix}-insulation-label`}>
					Insulation quality
				</span>
				<div
					className="grid grid-cols-2 gap-2"
					role="group"
					aria-labelledby={`${idPrefix}-insulation-label`}
				>
					{INSULATION_OPTIONS.map((opt) => {
						const active = insulation === opt.value;
						return (
							<button
								key={opt.value}
								type="button"
								aria-pressed={active}
								onClick={() => setValue("insulation", opt.value, { shouldValidate: true })}
								className={cn(
									"rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
									active
										? "border-primary bg-primary/5 ring-1 ring-primary"
										: "border-input hover:bg-accent",
								)}
							>
								<span className="block text-sm font-medium">{opt.label}</span>
								<span className="block text-xs text-muted-foreground mt-0.5">{opt.hint}</span>
							</button>
						);
					})}
				</div>
				<input type="hidden" {...register("insulation")} />
			</div>

			<div className="grid grid-cols-2 gap-3">
				<div className="space-y-1.5">
					<label htmlFor={occupantsId} className="block text-sm font-medium">
						People in home
					</label>
					<input
						id={occupantsId}
						type="number"
						inputMode="numeric"
						min={0}
						max={30}
						aria-invalid={errors.occupants ? "true" : undefined}
						aria-describedby={errors.occupants ? `${occupantsId}-err` : undefined}
						className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						{...register("occupants", { valueAsNumber: true })}
					/>
					{errors.occupants && (
						<p id={`${occupantsId}-err`} className="text-xs text-destructive" role="alert">
							{errors.occupants.message}
						</p>
					)}
				</div>
				<div className="space-y-1.5">
					<label htmlFor={vulnerableId} className="block text-sm font-medium">
						Vulnerable people
					</label>
					<input
						id={vulnerableId}
						type="number"
						inputMode="numeric"
						min={0}
						max={20}
						aria-invalid={errors.vulnerableCount ? "true" : undefined}
						aria-describedby={`${vulnerableId}-hint`}
						className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						{...register("vulnerableCount", { valueAsNumber: true })}
					/>
					<p id={`${vulnerableId}-hint`} className="text-xs text-muted-foreground">
						Infants, elderly, medical needs
					</p>
					{errors.vulnerableCount && (
						<p className="text-xs text-destructive" role="alert">
							{errors.vulnerableCount.message}
						</p>
					)}
				</div>
			</div>

			{!compact && (
				<LocationPicker
					value={{
						label: addressText ?? null,
						latitude: latitude ?? null,
						longitude: longitude ?? null,
					}}
					onChange={(loc) => {
						setValue("addressText", loc.label, { shouldDirty: true });
						setValue("latitude", loc.latitude, { shouldDirty: true });
						setValue("longitude", loc.longitude, { shouldDirty: true });
					}}
				/>
			)}

			{!compact && (
				<label
					htmlFor={shareId}
					className="flex items-start gap-2.5 rounded-lg border bg-muted/25 p-3 cursor-pointer hover:bg-muted/40 transition-colors"
				>
					<input
						id={shareId}
						type="checkbox"
						className="mt-0.5 h-4 w-4 rounded border-input accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
						{...register("shareWithResponders")}
					/>
					<span className="text-sm">
						<span className="font-medium">Share with responders</span>
						<span className="block text-xs text-muted-foreground mt-0.5">
							Include this home in the community urgency triage list so help is prioritised
							first.
						</span>
					</span>
				</label>
			)}

			<div className="flex items-center gap-2.5 pt-1">
				<button
					type="submit"
					disabled={isSubmitting}
					className="flex-1 h-11 rounded-md bg-primary text-primary-foreground px-4 text-sm font-semibold hover:opacity-90 active:scale-[0.99] disabled:opacity-50 disabled:active:scale-100 transition-[opacity,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
				>
					{isSubmitting ? "Calculating…" : submitLabel}
				</button>
				{onCancel && (
					<button
						type="button"
						onClick={onCancel}
						className="h-11 px-4 rounded-md border border-input bg-background text-sm font-medium hover:bg-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						Cancel
					</button>
				)}
			</div>
		</form>
	);
}
