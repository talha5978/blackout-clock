import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { householdInputSchema, type HouseholdInput, type Insulation } from "~/schemas/household";
import { cn } from "~/lib/utils";

const INSULATION_OPTIONS: { value: Insulation; label: string; hint: string }[] = [
	{ value: "poor", label: "Poor", hint: "Older home, little insulation" },
	{ value: "average", label: "Average", hint: "Typical modern build" },
	{ value: "good", label: "Good", hint: "Upgraded walls / attic" },
	{ value: "excellent", label: "Excellent", hint: "High-performance envelope" },
];

export type HouseholdFormValues = HouseholdInput;

interface Props {
	defaultValues?: Partial<HouseholdFormValues>;
	submitLabel?: string;
	onSubmit: (values: HouseholdFormValues) => void | Promise<void>;
	isSubmitting?: boolean;
	/** Hide share / label fields for the quick public simulator */
	compact?: boolean;
	className?: string;
}

export function HouseholdForm({
	defaultValues,
	submitLabel = "Calculate safe time",
	onSubmit,
	isSubmitting,
	compact = false,
	className,
}: Props) {
	const {
		register,
		handleSubmit,
		watch,
		setValue,
		formState: { errors },
	} = useForm<HouseholdFormValues>({
		resolver: zodResolver(householdInputSchema),
		defaultValues: {
			floorAreaM2: 100,
			insulation: "average",
			floors: 1,
			occupants: 2,
			vulnerableCount: 0,
			shareWithResponders: false,
			...defaultValues,
		},
	});

	const insulation = watch("insulation");

	return (
		<form onSubmit={handleSubmit(onSubmit)} className={cn("space-y-5", className)}>
			{!compact && (
				<div className="space-y-2">
					<label className="text-sm font-medium">Home label (optional)</label>
					<input
						className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						placeholder="e.g. Main house"
						{...register("label")}
					/>
				</div>
			)}

			<div className="space-y-2">
				<label className="text-sm font-medium">Floor area (m²)</label>
				<input
					type="number"
					step="1"
					min={15}
					max={1000}
					className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					{...register("floorAreaM2", { valueAsNumber: true })}
				/>
				{errors.floorAreaM2 && (
					<p className="text-xs text-destructive">{errors.floorAreaM2.message}</p>
				)}
			</div>

			<div className="space-y-2">
				<label className="text-sm font-medium">Insulation quality</label>
				<div className="grid grid-cols-2 gap-2">
					{INSULATION_OPTIONS.map((opt) => (
						<button
							key={opt.value}
							type="button"
							onClick={() => setValue("insulation", opt.value, { shouldValidate: true })}
							className={cn(
								"rounded-lg border px-3 py-2.5 text-left transition",
								insulation === opt.value
									? "border-primary bg-primary/5 ring-1 ring-primary"
									: "hover:bg-accent",
							)}
						>
							<span className="block text-sm font-medium">{opt.label}</span>
							<span className="block text-xs text-muted-foreground mt-0.5">{opt.hint}</span>
						</button>
					))}
				</div>
				<input type="hidden" {...register("insulation")} />
			</div>

			<div className="grid grid-cols-2 gap-3">
				<div className="space-y-2">
					<label className="text-sm font-medium">People in home</label>
					<input
						type="number"
						min={0}
						max={30}
						className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						{...register("occupants", { valueAsNumber: true })}
					/>
					{errors.occupants && (
						<p className="text-xs text-destructive">{errors.occupants.message}</p>
					)}
				</div>
				<div className="space-y-2">
					<label className="text-sm font-medium">Vulnerable people</label>
					<input
						type="number"
						min={0}
						max={20}
						className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						{...register("vulnerableCount", { valueAsNumber: true })}
					/>
					<p className="text-[11px] text-muted-foreground">Infants, elderly, medical</p>
					{errors.vulnerableCount && (
						<p className="text-xs text-destructive">{errors.vulnerableCount.message}</p>
					)}
				</div>
			</div>

			<div className="space-y-2">
				<label className="text-sm font-medium">Floors</label>
				<select
					className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					{...register("floors", { valueAsNumber: true })}
				>
					{[1, 2, 3, 4, 5].map((n) => (
						<option key={n} value={n}>
							{n}
						</option>
					))}
				</select>
			</div>

			{!compact && (
				<label className="flex items-start gap-2.5 cursor-pointer">
					<input
						type="checkbox"
						className="mt-1 h-4 w-4 rounded border-input"
						{...register("shareWithResponders")}
					/>
					<span className="text-sm">
						<span className="font-medium">Share with responders</span>
						<span className="block text-xs text-muted-foreground mt-0.5">
							Show this home on the community urgency map so help can be prioritised.
						</span>
					</span>
				</label>
			)}

			<button
				type="submit"
				disabled={isSubmitting}
				className="w-full h-11 rounded-md bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 disabled:opacity-50 transition"
			>
				{isSubmitting ? "Calculating…" : submitLabel}
			</button>
		</form>
	);
}
