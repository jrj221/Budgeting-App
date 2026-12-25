import { FontAwesome5, Ionicons } from "@expo/vector-icons";
import { memo, useCallback, useMemo, useRef, useState } from "react";
import { useRouter } from "expo-router";
import { Pressable, SectionList, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { formatCentsDisplay, Transaction } from "@/components/add-transaction-card.presenter";
import { Palette } from "@/constants/colors";
import { useCategories } from "@/contexts/categories-context";
import { useGoals } from "@/contexts/goals-context";
import { SortMode, useHistoryView } from "@/contexts/history-view-context";
import { useAppTheme } from "@/contexts/theme-context";
import { useTransactions } from "@/contexts/transactions-context";
import { styles } from "@/styles/history.styles";
import { generateSampleTransactions } from "@/utils/sample-transactions";


type TabKey = "upcoming" | "completed";
const TAB_LABELS: Record<TabKey, string> = {
	upcoming: "Upcoming",
	completed: "Completed",
};

export default function HistoryScreen() {
	const { transactions } = useTransactions();
	const { getCategory } = useCategories();
	const { getRetiredGoalCategoryMeta } = useGoals();
	const { scheme } = useAppTheme();
	const [tab, setTab] = useState<TabKey>("upcoming");
	const router = useRouter();
	const { sortMode, searchQuery, selectedCategoryIds, dateStart, dateEnd } = useHistoryView();
	const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

	const sectionListRef = useRef<SectionList<Transaction, { key: string; label: string; count: number }>>(null);
	const toggleGroup = useCallback((key: string) => {
		setCollapsedGroups((prev) => {
			const next = new Set(prev);
			if (next.has(key)) next.delete(key);
			else next.add(key);
			return next;
		});
	}, []);


	const filtered = useMemo(() => {
		return transactions.filter((tx) => {
			if (searchQuery.trim() && !tx.title.toLowerCase().includes(searchQuery.trim().toLowerCase())) return false;
			if (selectedCategoryIds && selectedCategoryIds.size > 0) {
				if (!tx.categoryId || !selectedCategoryIds.has(tx.categoryId)) return false;
			}
			const txDate = new Date(tx.date);
			if (dateStart && txDate < startOfDay(dateStart)) return false;
			if (dateEnd && txDate > endOfDay(dateEnd)) return false;
			return true;
		});
	}, [transactions, searchQuery, selectedCategoryIds, dateStart, dateEnd]);

	const { upcoming, completed } = useMemo(() => splitByDate(filtered), [filtered]);
	const visible = tab === "upcoming" ? upcoming : completed;

	const hasActiveFilters =
		searchQuery.trim().length > 0 || !!(selectedCategoryIds && selectedCategoryIds.size > 0) || !!dateStart || !!dateEnd;
	const activeFilterCount =
		(searchQuery.trim() ? 1 : 0) +
		(selectedCategoryIds ? selectedCategoryIds.size : 0) +
		(dateStart || dateEnd ? 1 : 0);

	// Direct state updates — no spinner/deferral. The list is virtualized (SectionList only
	// ever mounts the ~15-20 rows on screen), so recomputing groups and swapping tab/sort is
	// cheap enough not to need one; a rAF-deferred spinner here would only add guaranteed
	// multi-frame latency to what's otherwise an instant update, which is exactly backwards.
	const handleSelectTab = (key: TabKey) => {
		setTab(key);
	};

	// Raw (uncollapsed) groups for the active sort mode — "time" groups by month (respecting
	// the upcoming/completed tab), everything else groups by category/cost/name over the
	// filtered set. Built once here so both the SectionList and the tab/group-count labels
	// share the same computation instead of each re-deriving it.
	const rawGroups = useMemo(() => {
		if (sortMode === "time") return groupByMonth(visible, tab === "completed");
		return groupBySortMode(filtered, sortMode, getCategory, getRetiredGoalCategoryMeta);
	}, [sortMode, visible, tab, filtered, getCategory, getRetiredGoalCategoryMeta]);

	// A collapsed section's `data` becomes empty — SectionList still renders its header (so
	// the row stays tappable to re-expand) but mounts none of its rows, which is what makes
	// collapsing actually cheap instead of just visually hidden.
	const sections = useMemo(
		() =>
			rawGroups.map((g) => ({
				key: g.key,
				label: g.label,
				count: g.items.length,
				data: collapsedGroups.has(g.key) ? [] : g.items,
			})),
		[rawGroups, collapsedGroups],
	);

	return (
		<SafeAreaView style={[styles.safe, { backgroundColor: scheme.background }]} edges={["top"]}>
			{/* Static header — a sibling of the list, not a ListHeaderComponent, so it never
			    remounts when the list below re-renders for a new tab/sort/filter. */}
			<View style={styles.scroll}>
				<View style={styles.header}>
					<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
						<View style={{ flex: 1 }}>
							<Text style={[styles.title, { color: scheme.text }]}>History</Text>
							<Text style={[styles.subtitle, { color: scheme.textMuted }]}>
								Past activity and what's planned next.
							</Text>
						</View>
					</View>
				</View>

				<View style={styles.toolbarRow}>
					<Pressable
						onPress={() => router.push("/history-sort" as never)}
						style={[styles.toolbarBtn, { borderColor: scheme.border, backgroundColor: scheme.cardBackground }]}
					>
						<Ionicons name="swap-vertical" size={16} color={scheme.text} />
						<Text style={[styles.toolbarBtnText, { color: scheme.text }]}>Sort</Text>
						<Ionicons name="chevron-down" size={14} color={scheme.textMuted} />
					</Pressable>

					<Pressable
						onPress={() => router.push("/history-filter" as never)}
						style={[
							styles.toolbarBtn,
							{ borderColor: scheme.border, backgroundColor: scheme.cardBackground },
							hasActiveFilters && [styles.toolbarBtnActive, { borderColor: Palette.brand, backgroundColor: Palette.brand }],
						]}
					>
						<Ionicons name="filter" size={16} color={hasActiveFilters ? "#fff" : scheme.text} />
						<Text style={[styles.toolbarBtnText, { color: hasActiveFilters ? "#fff" : scheme.text }]}>Filter</Text>
						{hasActiveFilters && (
							<View style={styles.toolbarBadge}>
								<Text style={styles.toolbarBadgeText}>{activeFilterCount}</Text>
							</View>
						)}
					</Pressable>
				</View>

				{sortMode === "time" && (
					<View style={[styles.tabBar, { backgroundColor: scheme.toggleTrack }]}>
						{(Object.keys(TAB_LABELS) as TabKey[]).map((key) => {
							const active = tab === key;
							const count = key === "upcoming" ? upcoming.length : completed.length;
							return (
								<Pressable
									key={key}
									onPress={() => handleSelectTab(key)}
									style={[
										styles.tabBtn,
										active && [styles.tabBtnActive, { backgroundColor: scheme.cardBackground }],
									]}
								>
									<Text
										style={[
											styles.tabText,
											{ color: scheme.textMuted },
											active && [styles.tabTextActive, { color: scheme.text }],
										]}
									>
										{TAB_LABELS[key]} {count > 0 ? `(${count})` : ""}
									</Text>
								</Pressable>
							);
						})}
					</View>
				)}
			</View>

			<View style={{ flex: 1 }}>
				<SectionList
					ref={sectionListRef}
					sections={sections}
					keyExtractor={(item) => item.id}
					ListEmptyComponent={<EmptyState tab={tab} hasActiveFilters={hasActiveFilters} />}
					contentContainerStyle={styles.sectionListContent}
					stickySectionHeadersEnabled={false}
					showsVerticalScrollIndicator={false}
					// A fresh dataset (switching tabs) otherwise renders its first ~10 rows, then
					// fills in the rest across several batched frames — visible as a pop-in stall
					// even though the underlying data is ready immediately. Front-loading a bigger
					// initial batch trades a touch more work on that first frame for no visible gap.
					initialNumToRender={24}
					maxToRenderPerBatch={24}
					windowSize={9}
					updateCellsBatchingPeriod={16}
					renderSectionHeader={({ section }) => (
						<CollapsibleGroupHeader
							label={section.label}
							count={section.count}
							collapsed={collapsedGroups.has(section.key)}
							onToggle={() => toggleGroup(section.key)}
						/>
					)}
					renderItem={({ item, index, section }) => (
						<TransactionRow
							tx={item}
							isLast={index === section.data.length - 1}
							onSelect={(id) => router.push(`/edit-transaction?id=${id}` as never)}
							isFirstInSection={index === 0}
						/>
					)}
				/>
			</View>

				</SafeAreaView>
	);
}

function EmptyState({ tab, hasActiveFilters }: { tab: TabKey; hasActiveFilters?: boolean }) {
	const { scheme } = useAppTheme();
	return (
		<View style={[styles.list, styles.empty, { backgroundColor: scheme.cardBackground, marginHorizontal: 20 }]}>
			<Ionicons
				name={hasActiveFilters ? "search-outline" : tab === "upcoming" ? "calendar-outline" : "time-outline"}
				size={28}
				color={scheme.textMuted}
			/>
			<Text style={[styles.emptyTitle, { color: scheme.text }]}>
				{hasActiveFilters
					? "No matching transactions"
					: tab === "upcoming"
						? "No upcoming transactions"
						: "No completed transactions"}
			</Text>
			<Text style={[styles.emptySubtitle, { color: scheme.textMuted }]}>
				{hasActiveFilters
					? "Try adjusting or clearing your filters."
					: tab === "upcoming"
						? "Schedule a recurring transaction to see future entries here."
						: "Add your first transaction to start building history."}
			</Text>
		</View>
	);
}

function CollapsibleGroupHeader({
	label,
	count,
	collapsed,
	onToggle,
}: {
	label: string;
	count: number;
	collapsed: boolean;
	onToggle: () => void;
}) {
	const { scheme } = useAppTheme();
	return (
		<Pressable
			onPress={onToggle}
			style={[styles.groupHeaderRow, { backgroundColor: scheme.background }]}
		>
			<Text style={[styles.groupHeader, { color: scheme.textMuted }]}>
				{label} {count > 0 ? `(${count})` : ""}
			</Text>
			<Ionicons name={collapsed ? "chevron-forward" : "chevron-down"} size={14} color={scheme.textMuted} />
		</Pressable>
	);
}

/** Groups a flat transaction list for every sort mode except "time" (which uses groupByMonth). */
function groupBySortMode(
	transactions: Transaction[],
	sortMode: SortMode,
	getCategory: ReturnType<typeof useCategories>["getCategory"],
	getRetiredGoalMeta: (categoryId: string | null | undefined) => { name: string; color: string } | null,
): DayGroup[] {
	if (sortMode === "costLowHigh") {
		const sorted = transactions.slice().sort((a, b) => a.amountCents - b.amountCents);
		return [{ key: "all-by-cost-asc", label: "All transactions, lowest first", items: sorted }];
	}
	if (sortMode === "costHighLow") {
		const sorted = transactions.slice().sort((a, b) => b.amountCents - a.amountCents);
		return [{ key: "all-by-cost-desc", label: "All transactions, highest first", items: sorted }];
	}
	if (sortMode === "name") {
		const sorted = transactions.slice().sort((a, b) => a.title.localeCompare(b.title));
		return [{ key: "all-by-name", label: "All transactions, A to Z", items: sorted }];
	}
	// category
	const map = new Map<string, Transaction[]>();
	// A category id that resolves to nothing (and isn't a finished goal) is folded into one
	// "Uncategorized" group instead of getting a group per id.
	const keyFor = (categoryId: string | null) =>
		categoryId && (getCategory(categoryId) || getRetiredGoalMeta(categoryId)) ? categoryId : "uncategorized";
	for (const tx of transactions) {
		const key = keyFor(tx.categoryId);
		const list = map.get(key);
		if (list) list.push(tx);
		else map.set(key, [tx]);
	}
	const entries = Array.from(map.entries()).map(([key, items]) => {
		const cat = key === "uncategorized" ? null : getCategory(key);
		const retired = key === "uncategorized" ? null : getRetiredGoalMeta(key);
		const name = cat?.name ?? retired?.name;
		return {
			key,
			label: name ? (cat?.isGoal || retired ? `${name} (Goal)` : name) : "Uncategorized",
			items: items.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)),
		};
	});
	entries.sort((a, b) => a.label.localeCompare(b.label));
	return entries;
}

const TransactionRow = memo(function TransactionRow({
	tx,
	isLast,
	isFirstInSection = false,
	onSelect,
	rowRef,
}: {
	tx: Transaction;
	isLast: boolean;
	isFirstInSection?: boolean;
	onSelect: (id: string) => void;
	rowRef?: React.RefObject<View | null>;
}) {
	const { getCategory } = useCategories();
	const { isRetiredGoalCategory, getRetiredGoalCategoryMeta } = useGoals();
	const { scheme } = useAppTheme();
	const category = getCategory(tx.categoryId);
	const retiredMeta = getRetiredGoalCategoryMeta(tx.categoryId);
	const categoryName = category?.name ?? retiredMeta?.name ?? null;
	const sign = tx.mode === "spent" ? "-" : "+";
	const isRetired = isRetiredGoalCategory(tx.categoryId);
	const isGoalReturn = !tx.categoryId && tx.mode === "earned" && tx.title.startsWith("Returned from ");
	const isGoalTx = !!category?.isGoal || isRetired;
	const goalColor = category?.color ?? retiredMeta?.color;
	const isLocked = isRetired || isGoalReturn;
	const showGoalBadge = (isGoalTx && !!goalColor) || isGoalReturn;
	const badgeColor = goalColor ?? Palette.uncategorized;
	const badgeLabel = isGoalReturn ? "Goal deleted" : tx.mode === "spent" ? "Contribution" : "Withdrawal";
	const dayLabelText = longDayLabel(new Date(tx.date));

	return (
		<View
			style={[
				isFirstInSection && styles.rowFirstInSection,
				isLast && styles.rowLastInSection,
				{ backgroundColor: scheme.cardBackground, overflow: "hidden" },
			]}
		>
		<Pressable
			ref={rowRef}
			onPress={isLocked ? undefined : () => onSelect(tx.id)}
			style={[
				styles.row,
				{ backgroundColor: scheme.cardBackground, borderBottomColor: scheme.textMuted + "40" },
				isFirstInSection && { borderTopWidth: 1, borderTopColor: scheme.textMuted + "40" },
				showGoalBadge ? { borderLeftWidth: 4, borderLeftColor: badgeColor, paddingLeft: 12 } : null,
				isLocked && { opacity: 0.45 },
			]}
		>
			<View style={styles.rowMain}>
				<View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
					{showGoalBadge && <Ionicons name="flag" size={14} color={badgeColor} />}
					<Text style={[styles.rowTitle, { color: scheme.text, flexShrink: 1 }]} numberOfLines={1}>
						{tx.title}
					</Text>
				</View>
				<Text style={[styles.rowDay, { color: scheme.textMuted }]}>{dayLabelText}</Text>
				<View style={styles.seriesBadge}>
					{showGoalBadge && (
						<>
							<View
								style={{
									flexDirection: "row",
									alignItems: "center",
									gap: 3,
									paddingHorizontal: 6,
									paddingVertical: 2,
									borderRadius: 999,
									backgroundColor: badgeColor,
								}}
							>
								<Ionicons
									name={tx.mode === "spent" ? "arrow-up" : "arrow-down"}
									size={9}
									color="#fff"
								/>
								<Text style={{ color: "#fff", fontSize: 10, fontWeight: "700" }}>{badgeLabel}</Text>
							</View>
							{(categoryName || tx.seriesId) && (
								<Text style={[styles.rowMeta, { color: scheme.textMuted }]}>·</Text>
							)}
						</>
					)}
					{category ? (
						<View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
							<FontAwesome5 name={category.icon as any} size={11} color={category.color} solid />
							<Text style={[styles.rowMeta, { color: scheme.textMuted }]}>{categoryName}</Text>
						</View>
					) : retiredMeta ? (
						<Text style={[styles.rowMeta, { color: scheme.textMuted }]}>{retiredMeta.name}</Text>
					) : null}
					{tx.seriesId && (
						<>
							{categoryName && <Text style={[styles.rowMeta, { color: scheme.textMuted }]}>·</Text>}
							<Ionicons name="repeat" size={12} color={scheme.textMuted} />
							<Text style={[styles.seriesBadgeText, { color: scheme.textMuted }]}>Recurring</Text>
						</>
					)}
				</View>
			</View>
			<Text style={[styles.rowAmount, tx.mode === "spent" ? styles.amountSpent : styles.amountEarned]}>
				{sign}
				{formatCentsDisplay(tx.amountCents)}
			</Text>
			<Ionicons name={isLocked ? "lock-closed-outline" : "chevron-forward"} size={16} color={scheme.textMuted} />
		</Pressable>
		</View>
	);
});

function startOfDay(date: Date): Date {
	const d = new Date(date);
	d.setHours(0, 0, 0, 0);
	return d;
}

function endOfDay(date: Date): Date {
	const d = new Date(date);
	d.setHours(23, 59, 59, 999);
	return d;
}

function splitByDate(transactions: Transaction[]) {
	const today = startOfDay(new Date()).getTime();
	const upcoming: Transaction[] = [];
	const completed: Transaction[] = [];
	for (const tx of transactions) {
		const day = startOfDay(new Date(tx.date)).getTime();
		if (day > today) upcoming.push(tx);
		else completed.push(tx);
	}
	return { upcoming, completed };
}

type DayGroup = { key: string; label: string; items: Transaction[] };

function groupByMonth(transactions: Transaction[], reverse: boolean): DayGroup[] {
	const map = new Map<string, Transaction[]>();
	for (const tx of transactions) {
		const d = new Date(tx.date);
		const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
		const list = map.get(key);
		if (list) list.push(tx);
		else map.set(key, [tx]);
	}

	const today = startOfDay(new Date());
	const sortedKeys = Array.from(map.keys()).sort();
	const ordered = reverse ? sortedKeys.reverse() : sortedKeys;

	return ordered.map((key) => {
		const [y, m] = key.split("-").map(Number);
		const date = new Date(y, m - 1, 1);
		return {
			key,
			label: monthLabel(date, today),
			items: map
				.get(key)!
				.slice()
				.sort((a, b) => (a.date < b.date ? -1 : 1) * (reverse ? -1 : 1)),
		};
	});
}

function monthLabel(date: Date, today: Date): string {
	return date.toLocaleDateString(undefined, {
		month: "long",
		year: date.getFullYear() === today.getFullYear() ? undefined : "numeric",
	});
}

function longDayLabel(date: Date): string {
	const sameYear = date.getFullYear() === new Date().getFullYear();
	return date.toLocaleDateString(undefined, {
		weekday: "long",
		month: "short",
		day: "numeric",
		year: sameYear ? undefined : "numeric",
	});
}
