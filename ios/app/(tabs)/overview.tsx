import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, TextInput, useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { ScrollView } from "react-native-gesture-handler";
import { SafeAreaView } from "react-native-safe-area-context";

import { Category, formatCentsDisplay, Transaction } from "@/components/add-transaction-card.presenter";
import { BudgetCard } from "@/components/budget-card";
import { FundsCard } from "@/components/funds-card";
import { KeyboardDoneBar } from "@/components/keyboard-done-bar";
import { chartStyles } from "@/components/charts/charts.styles";
import { LineChart, LinePoint } from "@/components/charts/line-chart";
import { PieChart, PieSlice } from "@/components/charts/pie-chart";
import { Palette } from "@/constants/colors";
import { useCategories } from "@/contexts/categories-context";
import { useGoals } from "@/contexts/goals-context";
import { useAppTheme } from "@/contexts/theme-context";
import { useTransactions } from "@/contexts/transactions-context";
import { useBalanceOffset } from "@/hooks/use-balance-offset";
import { useBudgetCardView } from "@/hooks/use-budget-card-view";
import { styles } from "@/styles/overview.styles";

const UNCATEGORIZED_KEY = "__uncategorized__";

type PieFilter =
	| { kind: "week" }
	| { kind: "days30" }
	| { kind: "all" }
	| { kind: "month"; year: number; month: number };

export default function OverviewScreen() {
	const { transactions } = useTransactions();
	const { categories } = useCategories();
	const { getRetiredGoalCategoryMeta } = useGoals();
	const { scheme } = useAppTheme();
	const { width } = useWindowDimensions();

	const chartWidth = width - 40 - 32;
	const lineHeight = Math.round(chartWidth / 2.2);
	const pieSize = Math.min(220, chartWidth);

	const [pieFilter, setPieFilter] = useState<PieFilter>({ kind: "days30" });
	const [filterOpen, setFilterOpen] = useState(false);
	const [rangeFilter, setRangeFilter] = useState<RangeFilter>({ kind: "days", days: 30 });
	const [rangeOpen, setRangeOpen] = useState(false);
	const router = useRouter();
	const [budgetCardView] = useBudgetCardView();
	const [balanceOffset, setBalanceOffset] = useBalanceOffset();
	const [editingBalance, setEditingBalance] = useState(false);
	const [balanceDraft, setBalanceDraft] = useState("");

	// Tab screens stay mounted (lazy: false, detachInactiveScreens: false in the tabs layout),
	// so Skia's <Canvas> in PieChart never unmounts on tab switch — but its native GPU surface
	// can still go invalid while the view is hidden, leaving the canvas blank when we come back.
	// Bumping this key on every focus forces PieChart to remount and reacquire a fresh surface.
	const [pieChartKey, setPieChartKey] = useState(0);
	useFocusEffect(
		useCallback(() => {
			// Remount on blur (not focus): the fresh canvas is built while the tab is hidden.
			return () => setPieChartKey((k) => k + 1);
		}, []),
	);

	const balanceCents = useMemo(() => {
		let total = 0;
		const todayEnd = new Date();
		todayEnd.setHours(23, 59, 59, 999);
		for (const tx of transactions) {
			if (new Date(tx.date).getTime() > todayEnd.getTime()) continue;
			total += tx.mode === "earned" ? tx.amountCents : -tx.amountCents;
		}
		return total;
	}, [transactions]);

	// A fund is just a category with a fixed amount to spend: it never changes the balance by itself.
	// Spending logged under a fund comes off both the fund and the balance like any other transaction.
	const displayBalanceCents = balanceCents + balanceOffset;

	const startEditingBalance = () => {
		setBalanceDraft((displayBalanceCents / 100).toFixed(2));
		setEditingBalance(true);
	};

	const commitBalance = () => {
		setEditingBalance(false);
		const typed = parseFloat(balanceDraft.replace(/[^0-9.\-]/g, ""));
		if (!Number.isFinite(typed)) return;
		// Store the difference from what the transactions add up to, so later transactions still
		// move the balance as usual.
		setBalanceOffset(Math.round(typed * 100) - balanceCents);
	};

	const fullLineData = useMemo(() => buildFutureCashflow(transactions, displayBalanceCents), [transactions, displayBalanceCents]);
	const lineData = useMemo(() => {
		if (rangeFilter.kind === "all") return fullLineData;
		const cutoff = fullLineData.xMin + rangeFilter.days * 24 * 60 * 60 * 1000; // xMin is the start of today
		const points = fullLineData.points.filter((p) => p.x <= cutoff);
		if (points.length === 0) return { ...fullLineData, points };
		const yMin = Math.min(...points.map((p) => p.y));
		const yMax = Math.max(...points.map((p) => p.y));
		return { points, xMin: fullLineData.xMin, xMax: Math.min(fullLineData.xMax, cutoff), yMin, yMax };
	}, [fullLineData, rangeFilter]);
	const pieData = useMemo(
		() => buildCategoryDistribution(transactions, categories, pieFilter, getRetiredGoalCategoryMeta),
		[transactions, categories, pieFilter, getRetiredGoalCategoryMeta],
	);
	const availableMonths = useMemo(() => listSpentMonths(transactions), [transactions]);

	const totalSpent = pieData.reduce((acc, s) => acc + s.value, 0);

	const filterOptions = buildFilterOptions(availableMonths);

	return (
		<SafeAreaView style={[styles.safe, { backgroundColor: scheme.background }]} edges={["top"]}>
			<ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
				<View style={styles.header}>
					<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
						<View style={{ flex: 1 }}>
							<Text style={[styles.title, { color: scheme.text }]}>Home</Text>
							<Text style={[styles.subtitle, { color: scheme.textMuted }]}>
								Where your money goes — past and projected.
							</Text>
						</View>
					</View>
				</View>

				<View
					style={[styles.balanceCard, { backgroundColor: scheme.cardBackground }]}
				>
					<View style={styles.balanceHeaderRow}>
						<Text style={[styles.balanceLabel, { color: scheme.textMuted }]}>Current balance</Text>
					</View>
					{editingBalance ? (
						<TextInput
							value={balanceDraft}
							onChangeText={setBalanceDraft}
							onBlur={commitBalance}
							onSubmitEditing={commitBalance}
							keyboardType="numbers-and-punctuation"
							returnKeyType="done"
							autoFocus
							selectTextOnFocus
							style={[styles.balanceAmount, { color: scheme.text, padding: 0 }]}
						/>
					) : (
						<Pressable onPress={startEditingBalance} hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
							<Text
								style={[
									styles.balanceAmount,
									{ color: scheme.text },
									displayBalanceCents < 0 && styles.balanceAmountNeg,
								]}
							>
								{displayBalanceCents < 0
									? `-${formatCentsDisplay(Math.abs(displayBalanceCents))}`
									: formatCentsDisplay(displayBalanceCents)}
							</Text>
							<Ionicons name="pencil" size={16} color={scheme.textMuted} />
						</Pressable>
					)}
				</View>

				<View>
					<BudgetCard onOpenEditor={() => router.push("/budgets" as never)} view={budgetCardView} />
				</View>

				<FundsCard />

				<View
					collapsable={false}
					style={[chartStyles.container, { backgroundColor: scheme.cardBackground }]}
				>
					{rangeOpen && (
						<Pressable
							style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 10 }}
							onPress={() => setRangeOpen(false)}
						/>
					)}
					<View style={[chartStyles.headerRow, { zIndex: 20 }]}>
						<View style={chartStyles.headerLeft}>
							<Text style={[chartStyles.title, { color: scheme.text }]}>Projected balance</Text>
							<Text style={[chartStyles.subtitle, { color: scheme.textMuted }]}>
								Your balance plus scheduled earnings and expenses.
							</Text>
						</View>
						<FilterDropdown
							label={RANGE_OPTIONS.find((o) => o.id === rangeFilterId(rangeFilter))?.label ?? ""}
							open={rangeOpen}
							onToggle={() => setRangeOpen((o) => !o)}
							options={RANGE_OPTIONS}
							currentId={rangeFilterId(rangeFilter)}
							onSelect={(f) => {
								setRangeFilter(f);
								setRangeOpen(false);
							}}
						/>
					</View>
					{lineData.points.length > 1 ? (
						<LineChart
							data={lineData.points}
							width={chartWidth}
							height={lineHeight}
							xMin={lineData.xMin}
							xMax={lineData.xMax}
							yMin={lineData.yMin}
							yMax={lineData.yMax}
							formatYAxis={(cents) => formatCompactCents(cents)}
							formatYTooltip={(cents) => formatSignedCents(cents)}
							formatX={(ts) => formatDateShort(ts)}
							lineColor={scheme.lineChart}
						/>
					) : (
						<View style={chartStyles.empty}>
							<Ionicons name="trending-up-outline" size={28} color={scheme.textMuted} />
							<Text style={[chartStyles.emptyText, { color: scheme.textMuted }]}>
								{rangeFilter.kind === "all"
									? "Schedule future transactions to see a projection."
									: "Nothing scheduled in this range."}
							</Text>
						</View>
					)}
				</View>

				<View
					collapsable={false}
					style={[chartStyles.container, { backgroundColor: scheme.cardBackground }]}
				>
					{filterOpen && (
						<Pressable
							style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 10 }}
							onPress={() => setFilterOpen(false)}
						/>
					)}
					<View style={[chartStyles.headerRow, { zIndex: 20 }]}>
						<View style={chartStyles.headerLeft}>
							<Text style={[chartStyles.title, { color: scheme.text }]}>Spending by category</Text>
							<Text style={[chartStyles.subtitle, { color: scheme.textMuted }]}>
								Past expenses, grouped.
							</Text>
						</View>
						<FilterDropdown
							label={filterLabel(pieFilter)}
							open={filterOpen}
							onToggle={() => setFilterOpen((o) => !o)}
							options={filterOptions}
							currentId={filterId(pieFilter)}
							onSelect={(f) => {
								setPieFilter(f);
								setFilterOpen(false);
							}}
						/>
					</View>

					{pieData.length > 0 ? (
						<>
							<View style={styles.pieRow}>
								<PieChart
									key={pieChartKey}
									data={pieData}
									size={pieSize}
									innerRatio={0.55}
									formatValue={(v) => formatCentsDisplay(v)}
									innerColor={scheme.cardBackground}
									labelColor={scheme.text}
									labelMutedColor={scheme.textMuted}
								/>
								<Text style={[styles.totalLabel, { color: scheme.textMuted }]}>Total</Text>
								<Text style={[styles.totalAmount, { color: scheme.text }]}>
									{formatCentsDisplay(totalSpent)}
								</Text>
							</View>
							<View style={chartStyles.legend}>
								{pieData.map((slice) => (
									<View key={slice.key} style={chartStyles.legendRow}>
										<View style={chartStyles.legendLeft}>
											<View style={[chartStyles.legendDot, { backgroundColor: slice.color }]} />
											<Text style={[chartStyles.legendName, { color: scheme.text }]}>
												{slice.label}
											</Text>
										</View>
										<Text style={[chartStyles.legendValue, { color: scheme.text }]}>
											{formatCentsDisplay(slice.value)}
										</Text>
										<Text style={[chartStyles.legendPercent, { color: scheme.textMuted }]}>
											{((slice.value / totalSpent) * 100).toFixed(0)}%
										</Text>
									</View>
								))}
							</View>
						</>
					) : (
						<View style={chartStyles.empty}>
							<Ionicons name="pie-chart-outline" size={28} color={scheme.textMuted} />
							<Text style={[chartStyles.emptyText, { color: scheme.textMuted }]}>
								No expenses {filterEmptyHint(pieFilter)}.
							</Text>
						</View>
					)}
				</View>
			</ScrollView>

		<KeyboardDoneBar />
		</SafeAreaView>
	);
}

type RangeFilter = { kind: "days"; days: number } | { kind: "all" };

const RANGE_OPTIONS: { id: string; label: string; filter: RangeFilter }[] = [
	{ id: "days14", label: "Next 2 weeks", filter: { kind: "days", days: 14 } },
	{ id: "days30", label: "Next 30 days", filter: { kind: "days", days: 30 } },
	{ id: "days90", label: "Next 3 months", filter: { kind: "days", days: 90 } },
	{ id: "all", label: "All upcoming", filter: { kind: "all" } },
];

function rangeFilterId(f: RangeFilter): string {
	return f.kind === "all" ? "all" : `days${f.days}`;
}

type FilterDropdownProps<T> = {
	label: string;
	open: boolean;
	onToggle: () => void;
	options: { id: string; label: string; filter: T }[];
	currentId: string;
	onSelect: (f: T) => void;
};

const DROPDOWN_ROW_HEIGHT = 36;
const DROPDOWN_MAX_HEIGHT = 144;

/** A range button with a list that grows out of it (and shrinks back) instead of a centered popup. */
function FilterDropdown<T>({ label, open, onToggle, options, currentId, onSelect }: FilterDropdownProps<T>) {
	const { scheme } = useAppTheme();
	const listHeight = Math.min(options.length * DROPDOWN_ROW_HEIGHT, DROPDOWN_MAX_HEIGHT);
	const progress = useSharedValue(0);

	useEffect(() => {
		progress.value = withTiming(open ? 1 : 0, { duration: 180 });
	}, [open, progress]);

	const panelStyle = useAnimatedStyle(() => ({
		height: progress.value * listHeight,
		opacity: progress.value,
	}));
	const chevronStyle = useAnimatedStyle(() => ({
		transform: [{ rotate: `${progress.value * 180}deg` }],
	}));

	return (
		<View style={{ zIndex: 20 }}>
			<Pressable
				onPress={onToggle}
				style={[chartStyles.filterButton, { backgroundColor: scheme.surface, borderColor: scheme.border }]}
			>
				<Text style={[chartStyles.filterText, { color: scheme.textMuted }]}>{label}</Text>
				<Animated.View style={chevronStyle}>
					<Ionicons name="chevron-down" size={14} color={scheme.textMuted} />
				</Animated.View>
			</Pressable>
			<Animated.View
				pointerEvents={open ? "auto" : "none"}
				style={[
					{
						position: "absolute",
						top: 34,
						right: 0,
						minWidth: 160,
						overflow: "hidden",
						borderRadius: 12,
						borderWidth: 1,
						borderColor: scheme.border,
						backgroundColor: scheme.surface,
						shadowColor: "#000",
						shadowOpacity: 0.15,
						shadowRadius: 8,
						shadowOffset: { width: 0, height: 3 },
						elevation: 6,
					},
					panelStyle,
				]}
			>
				<ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
					{options.map((opt) => {
						const active = opt.id === currentId;
						return (
							<Pressable
								key={opt.id}
								onPress={() => onSelect(opt.filter)}
								style={{
									height: DROPDOWN_ROW_HEIGHT,
									paddingHorizontal: 12,
									flexDirection: "row",
									alignItems: "center",
									justifyContent: "space-between",
									gap: 8,
								}}
							>
								<Text style={{ color: scheme.text, fontSize: 14 }}>{opt.label}</Text>
								{active && <Ionicons name="checkmark" size={16} color={scheme.lineChart} />}
							</Pressable>
						);
					})}
				</ScrollView>
			</Animated.View>
		</View>
	);
}

function filterId(f: PieFilter): string {
	if (f.kind === "month") return `month-${f.year}-${f.month}`;
	return f.kind;
}

function filterLabel(f: PieFilter): string {
	if (f.kind === "week") return "Past week";
	if (f.kind === "days30") return "Past 30 days";
	if (f.kind === "all") return "All time";
	return new Date(f.year, f.month, 1).toLocaleDateString(undefined, {
		month: "long",
		year: "numeric",
	});
}

function filterEmptyHint(f: PieFilter): string {
	if (f.kind === "week") return "in the past week";
	if (f.kind === "days30") return "in the past 30 days";
	if (f.kind === "month")
		return `in ${new Date(f.year, f.month, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" })}`;
	return "recorded yet";
}

function buildFilterOptions(months: { year: number; month: number }[]) {
	const base: { id: string; label: string; filter: PieFilter }[] = [
		{ id: "week", label: "Past week", filter: { kind: "week" } },
		{ id: "days30", label: "Past 30 days", filter: { kind: "days30" } },
		{ id: "all", label: "All time", filter: { kind: "all" } },
	];
	for (const m of months) {
		base.push({
			id: `month-${m.year}-${m.month}`,
			label: new Date(m.year, m.month, 1).toLocaleDateString(undefined, {
				month: "long",
				year: "numeric",
			}),
			filter: { kind: "month", year: m.year, month: m.month },
		});
	}
	return base;
}

type LineData = {
	points: LinePoint[];
	xMin: number;
	xMax: number;
	yMin: number;
	yMax: number;
};

function startOfDay(date: Date): Date {
	const d = new Date(date);
	d.setHours(0, 0, 0, 0);
	return d;
}

function buildFutureCashflow(transactions: Transaction[], startCents: number): LineData {
	const today = startOfDay(new Date());
	const todayMs = today.getTime();

	const future = transactions
		.filter((t) => new Date(t.date).getTime() > todayMs)
		.map((t) => ({
			date: new Date(t.date),
			cents: t.amountCents,
			mode: t.mode,
			id: t.id,
		}))
		.sort((a, b) => {
			const dt = a.date.getTime() - b.date.getTime();
			if (dt !== 0) return dt;
			if (a.mode !== b.mode) return a.mode === "earned" ? -1 : 1;
			return a.id.localeCompare(b.id);
		});

	if (future.length === 0) {
		return { points: [], xMin: todayMs, xMax: todayMs, yMin: 0, yMax: 0 };
	}

	const points: LinePoint[] = [{ x: todayMs, y: startCents }];
	let running = startCents;
	let yMin = startCents;
	let yMax = startCents;

	for (const tx of future) {
		running += tx.mode === "earned" ? tx.cents : -tx.cents;
		points.push({ x: tx.date.getTime(), y: running });
		if (running < yMin) yMin = running;
		if (running > yMax) yMax = running;
	}

	return {
		points,
		xMin: todayMs,
		xMax: future[future.length - 1].date.getTime(),
		yMin,
		yMax,
	};
}

function formatSignedCents(cents: number): string {
	const sign = cents < 0 ? "-" : "";
	return `${sign}${formatCentsDisplay(Math.abs(cents))}`;
}

function formatCompactCents(cents: number): string {
	const sign = cents < 0 ? "-" : "";
	const dollars = Math.abs(cents) / 100;
	if (dollars >= 1_000_000) {
		const v = dollars / 1_000_000;
		const text = v >= 10 ? Math.round(v).toString() : v.toFixed(1).replace(/\.0$/, "");
		return `${sign}$${text}m`;
	}
	if (dollars >= 1_000) {
		const v = dollars / 1_000;
		const text = v >= 10 ? Math.round(v).toString() : v.toFixed(1).replace(/\.0$/, "");
		return `${sign}$${text}k`;
	}
	return `${sign}$${Math.round(dollars)}`;
}

function formatDateShort(timestamp: number): string {
	const date = new Date(timestamp);
	const today = startOfDay(new Date());
	if (date.getTime() === today.getTime()) return "Today";
	return date.toLocaleDateString(undefined, {
		month: "short",
		day: "numeric",
		year: date.getFullYear() === today.getFullYear() ? undefined : "numeric",
	});
}

function listSpentMonths(transactions: Transaction[]): { year: number; month: number }[] {
	const today = startOfDay(new Date());
	const seen = new Set<string>();
	for (const tx of transactions) {
		if (tx.mode !== "spent") continue;
		const d = new Date(tx.date);
		if (d.getTime() > today.getTime()) continue;
		seen.add(`${d.getFullYear()}-${d.getMonth()}`);
	}
	return Array.from(seen)
		.map((k) => {
			const [y, m] = k.split("-").map(Number);
			return { year: y, month: m };
		})
		.sort((a, b) => b.year - a.year || b.month - a.month);
}

type PieEntry = PieSlice;

function buildCategoryDistribution(
	transactions: Transaction[],
	categories: Category[],
	filter: PieFilter,
	getRetiredMeta: (id: string | null | undefined) => { name: string; color: string } | null,
): PieEntry[] {
	const today = startOfDay(new Date());
	const todayEnd = new Date(today);
	todayEnd.setHours(23, 59, 59, 999);
	const cutoff = todayEnd.getTime();

	const buckets = new Map<string, number>();
	for (const tx of transactions) {
		if (tx.mode !== "spent") continue;
		const d = new Date(tx.date);
		const ms = d.getTime();
		if (ms > cutoff) continue;
		if (!matchesFilter(d, filter, today)) continue;
		const key = tx.categoryId ?? UNCATEGORIZED_KEY;
		buckets.set(key, (buckets.get(key) ?? 0) + tx.amountCents);
	}

	const entries: PieEntry[] = [];
	for (const [key, value] of buckets) {
		if (value <= 0) continue;
		if (key === UNCATEGORIZED_KEY) {
			entries.push({ key, value, color: Palette.uncategorized, label: "Uncategorized" });
		} else {
			const cat = categories.find((c) => c.id === key);
			if (!cat) {
				const retired = getRetiredMeta(key);
				entries.push({
					key,
					value,
					color: retired?.color ?? Palette.uncategorized,
					label: retired?.name ?? "Removed category",
				});
			} else {
				entries.push({ key, value, color: cat.color, label: cat.name });
			}
		}
	}
	entries.sort((a, b) => b.value - a.value);
	return entries;
}

function matchesFilter(date: Date, filter: PieFilter, today: Date): boolean {
	if (filter.kind === "all") return true;
	if (filter.kind === "week") {
		const cutoff = new Date(today);
		cutoff.setDate(cutoff.getDate() - 7);
		return date.getTime() >= cutoff.getTime();
	}
	if (filter.kind === "days30") {
		const cutoff = new Date(today);
		cutoff.setDate(cutoff.getDate() - 30);
		return date.getTime() >= cutoff.getTime();
	}
	return date.getFullYear() === filter.year && date.getMonth() === filter.month;
}
