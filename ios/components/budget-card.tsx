import { FontAwesome5, Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import Svg, { Line, Path, Rect } from "react-native-svg";

import { effectiveBudgetCents, formatCentsDisplay } from "@/components/add-transaction-card.presenter";
import { budgetCardStyles as styles } from "@/components/budget-card.styles";
import { BudgetProgressBar } from "@/components/budget-progress-bar";
import { Palette, paleColor } from "@/constants/colors";
import { useCategories } from "@/contexts/categories-context";
import { useAppTheme } from "@/contexts/theme-context";
import { useTransactions } from "@/contexts/transactions-context";
import { BudgetCardView } from "@/hooks/use-budget-card-view";
import { BudgetWindow, computeRolloverCarryCents, computeUsage } from "@/utils/budget-calc";

type BudgetCardProps = {
	onOpenEditor: () => void;
	view: BudgetCardView;
};

const TOGGLE_LABELS: Record<BudgetWindow, string> = {
	week: "Week",
	month: "Month",
};

export function BudgetCard({ onOpenEditor, view }: BudgetCardProps) {
	const { categories } = useCategories();
	const { transactions } = useTransactions();
	const { scheme } = useAppTheme();
	const [window, setWindow] = useState<BudgetWindow>("week");

	// Closest-to-full first, so the budgets that need attention are at the top.
	const items = useMemo(() => {
		return categories
			.filter((c) => !c.isGoal && !c.isFund)
			.map((cat) => {
				const carryCents = computeRolloverCarryCents(transactions, cat, window);
				const budget = effectiveBudgetCents(cat, window) + carryCents;
				if (budget <= 0) return null;
				const usage = computeUsage(transactions, cat.id, window);
				return { cat, budget, carryCents, ...usage, fraction: usage.actualCents / budget };
			})
			.filter((x): x is NonNullable<typeof x> => x !== null)
			.sort((a, b) => b.fraction - a.fraction || a.cat.name.localeCompare(b.cat.name));
	}, [categories, transactions, window]);

	return (
		<View style={[styles.container, { backgroundColor: scheme.cardBackground }]}>
			<View style={styles.header}>
				<View style={styles.headerLeft}>
					<Text style={[styles.title, { color: scheme.text }]}>Budget</Text>
				</View>

				<View style={[styles.toggle, { backgroundColor: scheme.toggleTrack }]}>
					{(Object.keys(TOGGLE_LABELS) as BudgetWindow[]).map((w) => {
						const active = window === w;
						return (
							<Pressable
								key={w}
								onPress={() => setWindow(w)}
								style={[
									styles.toggleBtn,
									active && [styles.toggleBtnActive, { backgroundColor: scheme.cardBackground }],
								]}
							>
								<Text
									style={[
										styles.toggleText,
										{ color: scheme.textMuted },
										active && [styles.toggleTextActive, { color: scheme.text }],
									]}
								>
									{TOGGLE_LABELS[w]}
								</Text>
							</Pressable>
						);
					})}
				</View>

				<View style={{ flex: 1, alignItems: "flex-end" }}>
					<Pressable onPress={onOpenEditor} hitSlop={8}>
						<Text style={{ color: scheme.lineChart, fontSize: 15, fontWeight: "600" }}>Edit</Text>
					</Pressable>
				</View>
			</View>

			{items.length === 0 ? (
				<View style={styles.empty}>
					<Ionicons name="wallet-outline" size={26} color={scheme.textMuted} />
					<Text style={[styles.emptyText, { color: scheme.textMuted }]}>
						Tap Edit to choose how much you want to spend per category
					</Text>
				</View>
			) : (
				<View style={styles.list}>
					{view === "bar" ? (
						items.map((item) => <BudgetRow key={item.cat.id} {...item} />)
					) : (
						<BudgetBottleGrid items={items} />
					)}
					<View style={styles.legend}>
						<View style={styles.legendItem}>
							<View style={[styles.legendSwatch, { backgroundColor: scheme.text }]} />
							<Text style={[styles.legendText, { color: scheme.textMuted }]}>Spent</Text>
						</View>
						<View style={styles.legendItem}>
							<StripesSwatch />
							<Text style={[styles.legendText, { color: scheme.textMuted }]}>Planned</Text>
						</View>
					</View>
				</View>
			)}
		</View>
	);
}

function BudgetRow({
	cat,
	budget,
	carryCents = 0,
	actualCents,
	plannedCents,
}: {
	cat: { id: string; name: string; color: string; icon: string };
	budget: number;
	carryCents?: number;
	actualCents: number;
	plannedCents: number;
}) {
	const { scheme } = useAppTheme();
	const actualFraction = budget > 0 ? actualCents / budget : 0;
	const plannedFraction = budget > 0 ? plannedCents / budget : 0;
	const projectedTotal = actualCents + plannedCents;
	const overBudget = actualCents > budget;
	const projectedOver = projectedTotal > budget && !overBudget;

	let metaText = "";
	if (overBudget) {
		metaText = `Over by ${formatCentsDisplay(actualCents - budget)}`;
	} else if (plannedCents > 0) {
		if (projectedOver) {
			metaText = `${formatCentsDisplay(plannedCents)} planned — projected ${formatCentsDisplay(actualCents - budget + plannedCents)} over`;
		} else {
			metaText = `${formatCentsDisplay(plannedCents)} planned`;
		}
	} else {
		metaText = `${formatCentsDisplay(Math.max(0, budget - actualCents))} left`;
	}
	if (carryCents > 0) metaText += ` · includes ${formatCentsDisplay(carryCents)} rolled over`;

	return (
		<View style={styles.row}>
			<View style={styles.rowHeader}>
				<View style={styles.rowLeft}>
					<View
						style={[
							styles.dot,
							{ backgroundColor: cat.color + "22", alignItems: "center", justifyContent: "center" },
						]}
					>
						<FontAwesome5 name={cat.icon as any} size={12} color={cat.color} solid />
					</View>
					<Text style={[styles.rowName, { color: scheme.text }]}>{cat.name}</Text>
				</View>
				<Text style={[styles.rowAmounts, { color: scheme.text }, overBudget && styles.rowAmountsOver]}>
					{formatCentsDisplay(actualCents)} / {formatCentsDisplay(budget)}
				</Text>
			</View>
			<BudgetProgressBar
				color={cat.color}
				backgroundColor={paleColor(cat.color)}
				actualFraction={actualFraction}
				plannedFraction={plannedFraction}
				patternKey={cat.id}
			/>
			<Text style={[styles.rowMeta, { color: scheme.textMuted }]}>{metaText}</Text>
		</View>
	);
}

const BOTTLE_COLUMNS = 3;
const BOTTLE_GRID_GAP = 16;
const BOTTLE_WIDTH = 56;
const BOTTLE_HEIGHT = 140;

// Overview scroll padding (20 each side) + budget card padding (16 each side) — used only
// as an initial width estimate so bottles render at ~correct size on the very first frame,
// before onLayout has a chance to measure the real value (which then just quietly refines it).
const ESTIMATED_HORIZONTAL_CHROME = 72;

function BudgetBottleGrid({
	items,
}: {
	items: { cat: { id: string; name: string; color: string; icon: string }; budget: number; actualCents: number; plannedCents: number }[];
}) {
	const { width: windowWidth } = useWindowDimensions();
	const [measuredWidth, setMeasuredWidth] = useState(0);
	const width = measuredWidth > 0 ? measuredWidth : Math.max(0, windowWidth - ESTIMATED_HORIZONTAL_CHROME);
	const columnWidth = width > 0 ? (width - BOTTLE_GRID_GAP * (BOTTLE_COLUMNS - 1)) / BOTTLE_COLUMNS : 0;

	return (
		<View onLayout={(e) => setMeasuredWidth(e.nativeEvent.layout.width)}>
			<ScrollView
				horizontal
				showsHorizontalScrollIndicator={false}
				contentContainerStyle={styles.bottleGrid}
				snapToInterval={columnWidth > 0 ? columnWidth + BOTTLE_GRID_GAP : undefined}
				decelerationRate="fast"
			>
				{items.map((item) => (
					<BudgetBottle key={item.cat.id} {...item} columnWidth={columnWidth} />
				))}
			</ScrollView>
		</View>
	);
}

function BudgetBottle({
	cat,
	budget,
	actualCents,
	plannedCents,
	columnWidth,
}: {
	cat: { id: string; name: string; color: string; icon: string };
	budget: number;
	actualCents: number;
	plannedCents: number;
	columnWidth: number;
}) {
	const { scheme } = useAppTheme();
	const actualFraction = budget > 0 ? Math.min(1, actualCents / budget) : 0;
	const remaining = Math.max(0, 1 - actualFraction);
	const plannedFraction = budget > 0 ? Math.min(remaining, plannedCents / budget) : 0;
	const projectedTotal = actualCents + plannedCents;
	const overBudget = actualCents > budget;
	const projectedOver = projectedTotal > budget && !overBudget;

	let metaText = "";
	if (overBudget) {
		metaText = `Over by ${formatCentsDisplay(actualCents - budget)}`;
	} else if (plannedCents > 0) {
		metaText = projectedOver
			? `Projected ${formatCentsDisplay(actualCents - budget + plannedCents)} over`
			: `${formatCentsDisplay(plannedCents)} planned`;
	} else {
		metaText = `${formatCentsDisplay(Math.max(0, budget - actualCents))} left`;
	}

	return (
		<View style={[styles.bottleColumn, columnWidth > 0 && { width: columnWidth }]}>
			<View
				style={[
					styles.bottle,
					{ backgroundColor: scheme.surface },
					overBudget
						? styles.bottleOver
						: projectedOver
							? styles.bottleProjectedOver
							: { borderColor: scheme.border },
				]}
			>
				{plannedFraction > 0 && (
					<View
						style={[
							styles.bottleFill,
							{
								height: Math.ceil(BOTTLE_HEIGHT * plannedFraction),
								bottom: Math.floor(BOTTLE_HEIGHT * actualFraction),
								overflow: "hidden",
							},
						]}
					>
						<PlannedFillStripes width={BOTTLE_WIDTH + 2} height={Math.ceil(BOTTLE_HEIGHT * plannedFraction) + 1} color={cat.color} />
					</View>
				)}
				<View style={[styles.bottleFill, { height: Math.ceil(BOTTLE_HEIGHT * actualFraction), backgroundColor: cat.color }]} />
				{projectedOver && <HazardBorder width={BOTTLE_WIDTH} height={BOTTLE_HEIGHT} radius={16} />}
			</View>
			<View style={[styles.bottleIconBadge, { backgroundColor: cat.color + "22" }]}>
				<FontAwesome5 name={cat.icon as any} size={11} color={cat.color} solid />
			</View>
			<Text style={[styles.bottleName, { color: scheme.text }]} numberOfLines={1}>
				{cat.name}
			</Text>
			<Text style={[styles.bottleMeta, { color: overBudget ? Palette.spent : scheme.textMuted }]} numberOfLines={1}>
				{metaText}
			</Text>
		</View>
	);
}

// Dashed ring around the pill's rounded outline, used for "projected to go over budget" —
// an SVG stroke with strokeDasharray follows the actual rounded-rect path, so dashes stay
// even width and wrap the corners cleanly. React Native's native `borderStyle: "dashed"`
// draws each side as a separate native border segment, which is why it looked broken at
// the corners; a single vector stroke around one path doesn't have that seam.
function HazardBorder({ width, height, radius }: { width: number; height: number; radius: number }) {
	const strokeW = 2.5;
	const inset = strokeW / 2;
	return (
		<Svg width={width} height={height} style={{ position: "absolute", top: 0, left: 0 }} pointerEvents="none">
			<Path
				d={roundedRectPath(inset, inset, width - inset * 2, height - inset * 2, Math.max(0, radius - inset))}
				fill="none"
				stroke={Palette.spent}
				strokeWidth={strokeW}
				strokeDasharray="5,4"
				strokeLinecap="round"
			/>
		</Svg>
	);
}

function roundedRectPath(x: number, y: number, w: number, h: number, r: number): string {
	const rr = Math.max(0, Math.min(r, w / 2, h / 2));
	return `M ${x + rr} ${y} H ${x + w - rr} A ${rr} ${rr} 0 0 1 ${x + w} ${y + rr} V ${y + h - rr} A ${rr} ${rr} 0 0 1 ${x + w - rr} ${y + h} H ${x + rr} A ${rr} ${rr} 0 0 1 ${x} ${y + h - rr} V ${y + rr} A ${rr} ${rr} 0 0 1 ${x + rr} ${y} Z`;
}

// Diagonal-stripe fill for the "planned" band of the budget bottle, matching the striped
// legend swatch below — a pale flat fill alone read as "empty/unspent," not "planned," so
// this draws the same hatch pattern used in the legend, tinted with the category's color.
function PlannedFillStripes({ width, height, color }: { width: number; height: number; color: string }) {
	if (width <= 0 || height <= 0) return null;
	const spacing = 7;
	const diag = width + height;
	const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
	for (let x = -height; x < diag; x += spacing) {
		lines.push({ x1: x, y1: height, x2: x + height, y2: 0 });
	}
	return (
		<Svg width={width} height={height} style={{ position: "absolute", bottom: 0, left: 0 }}>
			<Rect x={0} y={0} width={width} height={height} fill={paleColor(color)} />
			{lines.map((l, i) => (
				<Line key={i} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={color} strokeWidth={2} strokeOpacity={0.55} />
			))}
		</Svg>
	);
}

function StripesSwatch() {
	const w = 14;
	const h = 8;
	const spacing = 5;
	const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
	const count = Math.ceil((w + h) / spacing) + 1;
	for (let i = 0; i < count; i++) {
		const x = -h + i * spacing;
		lines.push({ x1: x, y1: h, x2: x + h, y2: 0 });
	}
	return (
		<View style={{ width: w, height: h, borderRadius: 2, overflow: "hidden" }}>
			<Svg width={w} height={h}>
				<Rect x={0} y={0} width={w} height={h} fill={Palette.surface} />
				{lines.map((s, i) => (
					<Line key={i} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={Palette.text} strokeWidth={2} />
				))}
			</Svg>
		</View>
	);
}
