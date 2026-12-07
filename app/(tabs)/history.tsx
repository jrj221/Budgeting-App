import { FontAwesome5, Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { memo, useCallback, useMemo, useRef, useState } from "react";
import {
	KeyboardAvoidingView,
	Modal,
	Platform,
	Pressable,
	ScrollView,
	SectionList,
	Text,
	TextInput,
	View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { formatCentsDisplay, Transaction } from "@/components/add-transaction-card.presenter";
import { EditTransactionSheet } from "@/components/edit-transaction-sheet";
import { HelpButton } from "@/components/help-button";
import { isColorSchemeDark, Palette } from "@/constants/colors";
import { useCategories } from "@/contexts/categories-context";
import { useGoals } from "@/contexts/goals-context";
import { useAppTheme } from "@/contexts/theme-context";
import { useTransactions } from "@/contexts/transactions-context";
import { styles } from "@/styles/history.styles";
import { generateSampleTransactions } from "@/utils/sample-transactions";


type TabKey = "upcoming" | "completed";
type SortMode = "time" | "category" | "costLowHigh" | "costHighLow" | "name";

const TAB_LABELS: Record<TabKey, string> = {
	upcoming: "Upcoming",
	completed: "Completed",
};

const SORT_LABELS: Record<SortMode, string> = {
	time: "Time",
	category: "Category",
	costLowHigh: "Cost (low to high)",
	costHighLow: "Cost (high to low)",
	name: "Name",
};
const SORT_ORDER: SortMode[] = ["time", "category", "costLowHigh", "costHighLow", "name"];

const HISTORY_HELP_STEPS = [
	{ title: "Upcoming / Completed", body: "Upcoming shows future-dated transactions; Completed shows everything dated today or earlier." },
	{ title: "Transaction rows", body: "Tap any row to edit the amount, title, date, or category — or delete it from the editor. Changes take effect immediately." },
	{ title: "Repeat icon", body: "The loop icon on a transaction means it's part of a recurring series. Editing asks whether to change just this one or the whole series." },
];

export default function HistoryScreen() {
	const { transactions, addTransactions, replaceAll: replaceAllTx } = useTransactions();
	const { categories, getCategory } = useCategories();
	const { scheme } = useAppTheme();
	const [tab, setTab] = useState<TabKey>("upcoming");
	const [editingId, setEditingId] = useState<string | null>(null);
	const [sortMode, setSortMode] = useState<SortMode>("time");
	const [sortSheetOpen, setSortSheetOpen] = useState(false);
	const [filterSheetOpen, setFilterSheetOpen] = useState(false);

	const [searchQuery, setSearchQuery] = useState("");
	const [selectedCategoryIds, setSelectedCategoryIds] = useState<Set<string> | null>(null);
	const [dateStart, setDateStart] = useState<Date | null>(null);
	const [dateEnd, setDateEnd] = useState<Date | null>(null);
	const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

	const sectionListRef = useRef<SectionList<Transaction, { key: string; label: string; count: number }>>(null);
	const listWrapRef = useRef<View>(null);
	const tabBarRef = useRef<View>(null);
	const repeatRef = useRef<View>(null);
	// step 0: tab bar, step 1: list, step 2: first recurring row
	const stepTargets = [tabBarRef, listWrapRef, repeatRef];

	const toggleGroup = useCallback((key: string) => {
		setCollapsedGroups((prev) => {
			const next = new Set(prev);
			if (next.has(key)) next.delete(key);
			else next.add(key);
			return next;
		});
	}, []);

	const tourSnapshotRef = useRef<typeof transactions | null>(null);
	const needsSampleData = transactions.length === 0;

	const onTourStart = useCallback(() => {
		if (!needsSampleData) return;
		tourSnapshotRef.current = [...transactions];
		addTransactions(generateSampleTransactions({ food: "food", gas: "gas", fun: "fun", bills: "bills" }));
	}, [needsSampleData, transactions, addTransactions]);

	const onTourDismiss = useCallback(() => {
		if (!tourSnapshotRef.current) return;
		replaceAllTx(tourSnapshotRef.current);
		tourSnapshotRef.current = null;
	}, [replaceAllTx]);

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
	const editing = editingId ? (transactions.find((t) => t.id === editingId) ?? null) : null;

	const hasActiveFilters =
		searchQuery.trim().length > 0 || !!(selectedCategoryIds && selectedCategoryIds.size > 0) || !!dateStart || !!dateEnd;
	const activeFilterCount =
		(searchQuery.trim() ? 1 : 0) +
		(selectedCategoryIds && selectedCategoryIds.size > 0 ? 1 : 0) +
		(dateStart || dateEnd ? 1 : 0);

	const clearFilters = () => {
		setSearchQuery("");
		setSelectedCategoryIds(null);
		setDateStart(null);
		setDateEnd(null);
	};

	// Direct state updates — no spinner/deferral. The list is virtualized (SectionList only
	// ever mounts the ~15-20 rows on screen), so recomputing groups and swapping tab/sort is
	// cheap enough not to need one; a rAF-deferred spinner here would only add guaranteed
	// multi-frame latency to what's otherwise an instant update, which is exactly backwards.
	const handleSelectTab = (key: TabKey) => {
		setTab(key);
	};

	const handleSelectSort = (mode: SortMode) => {
		setSortSheetOpen(false);
		setSortMode(mode);
	};

	// Raw (uncollapsed) groups for the active sort mode — "time" groups by month (respecting
	// the upcoming/completed tab), everything else groups by category/cost/name over the
	// filtered set. Built once here so both the SectionList and the tab/group-count labels
	// share the same computation instead of each re-deriving it.
	const rawGroups = useMemo(() => {
		if (sortMode === "time") return groupByMonth(visible, tab === "completed");
		return groupBySortMode(filtered, sortMode, getCategory);
	}, [sortMode, visible, tab, filtered, getCategory]);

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

	// Index of the first recurring transaction across all sections, for the tour's repeatRef.
	const firstRepeatLocation = useMemo(() => {
		for (const g of rawGroups) {
			const idx = g.items.findIndex((t) => t.seriesId);
			if (idx !== -1) return { sectionKey: g.key, itemId: g.items[idx].id };
		}
		return null;
	}, [rawGroups]);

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
						<HelpButton steps={HISTORY_HELP_STEPS} stepTargets={stepTargets} onStart={onTourStart} onDismiss={onTourDismiss} />
					</View>
				</View>

				<View style={styles.toolbarRow}>
					<Pressable
						onPress={() => setSortSheetOpen(true)}
						style={[styles.toolbarBtn, { borderColor: scheme.border, backgroundColor: scheme.cardBackground }]}
					>
						<Ionicons name="swap-vertical" size={16} color={scheme.text} />
						<Text style={[styles.toolbarBtnText, { color: scheme.text }]}>{SORT_LABELS[sortMode]}</Text>
						<Ionicons name="chevron-down" size={14} color={scheme.textMuted} />
					</Pressable>

					<Pressable
						onPress={() => setFilterSheetOpen(true)}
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
					<View ref={tabBarRef} collapsable={false} style={[styles.tabBar, { backgroundColor: scheme.toggleTrack }]}>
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

			<View ref={listWrapRef} collapsable={false} style={{ flex: 1 }}>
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
							onSelect={setEditingId}
							rowRef={firstRepeatLocation?.itemId === item.id ? repeatRef : undefined}
							showDay={sortMode !== "time"}
							isFirstInSection={index === 0}
						/>
					)}
				/>
			</View>

			<EditTransactionSheet visible={editing !== null} transaction={editing} onClose={() => setEditingId(null)} />

			<SortSheet visible={sortSheetOpen} sortMode={sortMode} onSelect={handleSelectSort} onClose={() => setSortSheetOpen(false)} />

			<FilterSheet
				visible={filterSheetOpen}
				onClose={() => setFilterSheetOpen(false)}
				categories={categories}
				searchQuery={searchQuery}
				onSearchQueryChange={setSearchQuery}
				selectedCategoryIds={selectedCategoryIds}
				onSelectedCategoryIdsChange={setSelectedCategoryIds}
				dateStart={dateStart}
				onDateStartChange={setDateStart}
				dateEnd={dateEnd}
				onDateEndChange={setDateEnd}
				hasActiveFilters={hasActiveFilters}
				onClear={clearFilters}
			/>
		</SafeAreaView>
	);
}

function DraggableSheet({
	visible,
	onClose,
	title,
	children,
}: {
	visible: boolean;
	onClose: () => void;
	title: string;
	children: React.ReactNode;
}) {
	const { scheme } = useAppTheme();
	const translateY = useSharedValue(0);
	const baseY = useSharedValue(0);

	const dragGesture = useMemo(
		() =>
			Gesture.Pan()
				.onUpdate((e) => {
					translateY.value = Math.max(0, baseY.value + e.translationY);
				})
				.onEnd((e) => {
					const finalY = Math.max(0, baseY.value + e.translationY);
					if (finalY > 120 || e.velocityY > 800) {
						baseY.value = 0;
						translateY.value = withTiming(0, { duration: 180 });
						runOnJS(onClose)();
					} else {
						baseY.value = 0;
						translateY.value = withTiming(0, { duration: 180 });
					}
				}),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[onClose],
	);

	const sheetAnimatedStyle = useAnimatedStyle(() => ({
		transform: [{ translateY: translateY.value }],
	}));

	return (
		<Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
			<KeyboardAvoidingView style={styles.sheetOverlay} behavior={Platform.OS === "ios" ? "padding" : undefined}>
				<Pressable style={styles.sheetOverlayTap} onPress={onClose} />
				<Animated.View style={[styles.sheetCard, { backgroundColor: scheme.background }, sheetAnimatedStyle]}>
					<GestureDetector gesture={dragGesture}>
						<View>
							<View style={[styles.sheetHandle, { backgroundColor: scheme.border }]} />
							<View style={styles.sheetHeader}>
								<Text style={[styles.sheetTitle, { color: scheme.text }]}>{title}</Text>
								<Pressable onPress={onClose} hitSlop={10}>
									<Text style={[styles.sheetClose, { color: Palette.brand }]}>Done</Text>
								</Pressable>
							</View>
						</View>
					</GestureDetector>
					{children}
				</Animated.View>
			</KeyboardAvoidingView>
		</Modal>
	);
}

function SortSheet({
	visible,
	sortMode,
	onSelect,
	onClose,
}: {
	visible: boolean;
	sortMode: SortMode;
	onSelect: (mode: SortMode) => void;
	onClose: () => void;
}) {
	const { scheme } = useAppTheme();
	return (
		<DraggableSheet visible={visible} onClose={onClose} title="Sort by">
			<View style={{ paddingHorizontal: 20, paddingBottom: 24 }}>
				{SORT_ORDER.map((key) => {
					const active = sortMode === key;
					return (
						<Pressable
							key={key}
							onPress={() => onSelect(key)}
							style={[styles.sortOptionRow, { borderBottomColor: scheme.border }]}
						>
							<Text style={[styles.sortOptionText, { color: scheme.text }, active && [styles.sortOptionTextActive, { color: Palette.brand }]]}>
								{SORT_LABELS[key]}
							</Text>
							{active && <Ionicons name="checkmark" size={18} color={Palette.brand} />}
						</Pressable>
					);
				})}
			</View>
		</DraggableSheet>
	);
}

function FilterSheet({
	visible,
	onClose,
	categories,
	searchQuery,
	onSearchQueryChange,
	selectedCategoryIds,
	onSelectedCategoryIdsChange,
	dateStart,
	onDateStartChange,
	dateEnd,
	onDateEndChange,
	hasActiveFilters,
	onClear,
}: {
	visible: boolean;
	onClose: () => void;
	categories: ReturnType<typeof useCategories>["categories"];
	searchQuery: string;
	onSearchQueryChange: (v: string) => void;
	selectedCategoryIds: Set<string> | null;
	onSelectedCategoryIdsChange: (updater: (prev: Set<string> | null) => Set<string> | null) => void;
	dateStart: Date | null;
	onDateStartChange: (d: Date | null) => void;
	dateEnd: Date | null;
	onDateEndChange: (d: Date | null) => void;
	hasActiveFilters: boolean;
	onClear: () => void;
}) {
	const { scheme } = useAppTheme();
	const isDark = isColorSchemeDark(scheme);
	const [openPicker, setOpenPicker] = useState<"start" | "end" | null>(null);
	const scrollRef = useRef<ScrollView>(null);
	const searchWrapRef = useRef<View>(null);

	const toggleCategory = (id: string) => {
		onSelectedCategoryIdsChange((prev) => {
			const next = new Set(prev ?? []);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	};

	return (
		<DraggableSheet visible={visible} onClose={onClose} title="Filter">
			<ScrollView ref={scrollRef} contentContainerStyle={styles.sheetScroll} keyboardShouldPersistTaps="handled">
				{hasActiveFilters && (
					<Pressable onPress={onClear} style={styles.clearFiltersBtn}>
						<Text style={[styles.clearFiltersText, { color: scheme.textMuted }]}>Clear all filters</Text>
					</Pressable>
				)}

				<View ref={searchWrapRef} collapsable={false}>
					<Text style={[styles.sheetSectionLabel, { color: scheme.text }]}>Search title</Text>
					<TextInput
						value={searchQuery}
						onChangeText={onSearchQueryChange}
						placeholder="e.g. groceries"
						placeholderTextColor={scheme.textMuted}
						style={[styles.searchInput, { borderColor: scheme.border, backgroundColor: scheme.surface, color: scheme.text }]}
						onFocus={() => {
							setTimeout(() => {
								searchWrapRef.current?.measureLayout(
									// @ts-expect-error - ScrollView forwards a scrollable native node
									scrollRef.current,
									(_x: number, y: number) => scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true }),
									() => {},
								);
							}, 100);
						}}
					/>
				</View>

						<View>
							<Text style={[styles.sheetSectionLabel, { color: scheme.text }]}>Date range</Text>
							<View style={styles.dateRow}>
								<DateField
									label="From"
									value={dateStart}
									onPress={() => setOpenPicker("start")}
									onClear={() => onDateStartChange(null)}
									scheme={scheme}
								/>
								<DateField
									label="To"
									value={dateEnd}
									onPress={() => setOpenPicker("end")}
									onClear={() => onDateEndChange(null)}
									scheme={scheme}
								/>
							</View>
							{openPicker && (
								<View style={[styles.calendarWrap, { backgroundColor: scheme.cardBackground, borderColor: scheme.border }]}>
									<DateTimePicker
										value={(openPicker === "start" ? dateStart : dateEnd) ?? new Date()}
										mode="date"
										display={Platform.OS === "ios" ? "inline" : "default"}
										themeVariant={isDark ? "dark" : "light"}
										accentColor={scheme.lineChart}
										onChange={(_, d) => {
											if (Platform.OS !== "ios") setOpenPicker(null);
											if (!d) return;
											if (openPicker === "start") onDateStartChange(d);
											else onDateEndChange(d);
										}}
									/>
								</View>
							)}
							{openPicker === "start" && Platform.OS === "ios" && (
								<Pressable onPress={() => setOpenPicker(null)} style={styles.applyBtn}>
									<Text style={styles.applyBtnText}>Set start date</Text>
								</Pressable>
							)}
							{openPicker === "end" && Platform.OS === "ios" && (
								<Pressable onPress={() => setOpenPicker(null)} style={styles.applyBtn}>
									<Text style={styles.applyBtnText}>Set end date</Text>
								</Pressable>
							)}
						</View>

						<View>
							<Text style={[styles.sheetSectionLabel, { color: scheme.text }]}>Categories</Text>
							<View style={styles.chipRow}>
								{categories.map((cat) => {
									const active = selectedCategoryIds?.has(cat.id) ?? false;
									return (
										<Pressable
											key={cat.id}
											onPress={() => toggleCategory(cat.id)}
											style={[
												styles.filterChip,
												{ borderColor: scheme.border, backgroundColor: scheme.surface },
												active && [styles.filterChipActive, { borderColor: Palette.brand, backgroundColor: Palette.brand }],
											]}
										>
											<FontAwesome5 name={cat.icon as any} size={11} color={active ? "#fff" : cat.color} solid />
											<Text style={[styles.filterChipText, { color: scheme.text }, active && styles.filterChipTextActive]}>
												{cat.name}
											</Text>
										</Pressable>
									);
								})}
							</View>
						</View>
			</ScrollView>
		</DraggableSheet>
	);
}

function DateField({
	label,
	value,
	onPress,
	onClear,
	scheme,
}: {
	label: string;
	value: Date | null;
	onPress: () => void;
	onClear: () => void;
	scheme: { border: string; surface: string; text: string; textMuted: string };
}) {
	return (
		<View style={styles.dateField}>
			<Text style={[styles.dateFieldLabel, { color: scheme.textMuted }]}>{label}</Text>
			<Pressable
				onPress={onPress}
				style={[styles.dateFieldBtn, { borderColor: scheme.border, backgroundColor: scheme.surface }]}
			>
				<Text style={[styles.dateFieldBtnText, { color: value ? scheme.text : scheme.textMuted }]}>
					{value ? value.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "Any"}
				</Text>
				{value ? (
					<Pressable onPress={onClear} hitSlop={8}>
						<Ionicons name="close-circle" size={16} color={scheme.textMuted} />
					</Pressable>
				) : (
					<Ionicons name="chevron-forward" size={14} color={scheme.textMuted} />
				)}
			</Pressable>
		</View>
	);
}

function EmptyState({ tab, hasActiveFilters }: { tab: TabKey; hasActiveFilters?: boolean }) {
	const { scheme } = useAppTheme();
	return (
		<View style={[styles.list, styles.empty, { backgroundColor: scheme.cardBackground }]}>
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
	for (const tx of transactions) {
		const key = tx.categoryId ?? "uncategorized";
		const list = map.get(key);
		if (list) list.push(tx);
		else map.set(key, [tx]);
	}
	const entries = Array.from(map.entries()).map(([key, items]) => {
		const cat = key === "uncategorized" ? null : getCategory(key);
		return {
			key,
			label: cat?.name ?? "Uncategorized",
			items: items.slice().sort((a, b) => (a.date < b.date ? 1 : -1)),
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
	showDay = false,
}: {
	tx: Transaction;
	isLast: boolean;
	isFirstInSection?: boolean;
	onSelect: (id: string) => void;
	rowRef?: React.RefObject<View | null>;
	showDay?: boolean;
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
	const dayLabelText = showDay ? shortDayLabel(new Date(tx.date)) : null;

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
				isLast && styles.rowLast,
				{ backgroundColor: scheme.cardBackground },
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
					{dayLabelText && (
						<Text style={[styles.rowDay, { color: scheme.textMuted, flexShrink: 0 }]}>{dayLabelText}</Text>
					)}
				</View>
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
				.sort((a, b) => (a.date < b.date ? -1 : 1)),
		};
	});
}

function monthLabel(date: Date, today: Date): string {
	return date.toLocaleDateString(undefined, {
		month: "long",
		year: date.getFullYear() === today.getFullYear() ? undefined : "numeric",
	});
}

function shortDayLabel(date: Date): string {
	const today = startOfDay(new Date());
	const d = startOfDay(date);
	const sameDay = d.getTime() === today.getTime();
	if (sameDay) return "Today";
	const yesterday = new Date(today);
	yesterday.setDate(yesterday.getDate() - 1);
	if (d.getTime() === yesterday.getTime()) return "Yesterday";
	const tomorrow = new Date(today);
	tomorrow.setDate(tomorrow.getDate() + 1);
	if (d.getTime() === tomorrow.getTime()) return "Tomorrow";
	return date.toLocaleDateString(undefined, { weekday: "short", day: "numeric" });
}
