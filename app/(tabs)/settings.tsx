import { Ionicons } from "@expo/vector-icons";
import { Alert, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Palette } from "@/constants/colors";
import { DEV_MODE } from "@/constants/dev";
import { useCategories } from "@/contexts/categories-context";
import { useGoals } from "@/contexts/goals-context";
import { useOnboarding } from "@/contexts/onboarding-context";
import { usePasscode } from "@/contexts/passcode-context";
import { isSyncConfigured } from "@/lib/supabase";
import { usePreferences } from "@/contexts/preferences-context";
import { useAppTheme } from "@/contexts/theme-context";
import { useTransactions } from "@/contexts/transactions-context";
import { styles } from "@/styles/settings.styles";
import { CategoryColorPalette } from "@/constants/colors";
import {
	createSampleSeedContext,
	generateSampleGoalHistory,
	generateSampleTransactions,
	sampleGoalCreatedAt,
	SAMPLE_CATEGORY_BUDGETS,
	SAMPLE_EXTRA_CATEGORIES,
	SAMPLE_GOALS,
} from "@/utils/sample-transactions";
import { DEFAULT_CATEGORIES } from "@/components/add-transaction-card.presenter";

export default function SettingsScreen() {
	const { scheme: current, schemes, setSchemeId } = useAppTheme();
	const { lock } = usePasscode();
	const { preferences, setRequireNamedTransactions } = usePreferences();
	const { transactions, addTransactions, clearAll } = useTransactions();
	const { categories, addCategory, setCategoryBudget, replaceAll: replaceAllCategories } = useCategories();
	const { clearAll: clearAllGoals, addGoal, updateGoalCreatedAt } = useGoals();
	const { resetWelcome } = useOnboarding();

	const onLoadSample = () => {
		const existingByName = new Map(categories.map((c) => [c.name.toLowerCase(), c]));
		for (const extra of SAMPLE_EXTRA_CATEGORIES) {
			if (!existingByName.has(extra.name.toLowerCase())) {
				addCategory(extra.name, extra.color, false, extra.icon);
			}
		}

		for (const b of SAMPLE_CATEGORY_BUDGETS) {
			setCategoryBudget(b.categoryId, b.weeklyCents, b.monthlyOverrideCents);
		}

		const categoryIdByName: Record<string, string | null> = {
			food: "food",
			gas: "gas",
			fun: "fun",
			bills: "bills",
		};
		addTransactions(generateSampleTransactions(categoryIdByName));

		const { rand, now } = createSampleSeedContext();
		const goalTxs = [];
		for (const def of SAMPLE_GOALS) {
			const created = addGoal({
				name: def.name,
				color: CategoryColorPalette[def.colorIndex],
				icon: def.icon,
				targetCents: def.targetCents,
				mode: "fromWeeks",
				weeklyContributionCents: def.weeklyContributionCents,
				weeksTarget: def.weeksTarget,
			});
			if (!created) continue;
			updateGoalCreatedAt(created.id, sampleGoalCreatedAt(rand, def, now));
			goalTxs.push(
				...generateSampleGoalHistory(rand, { id: created.id, name: created.name, categoryId: created.categoryId }, def, now),
			);
		}
		if (goalTxs.length > 0) addTransactions(goalTxs);
	};

	const onClearAll = () => {
		if (transactions.length === 0) return;
		Alert.alert("Clear all transactions?", "This removes every transaction in the app.", [
			{ text: "Cancel", style: "cancel" },
			{ text: "Clear all", style: "destructive", onPress: () => clearAll() },
		]);
	};

	const onResetBudget = () => {
		Alert.alert(
			"Reset budget?",
			"This clears every transaction and brings you back to the welcome screen so you can pick a new starting balance.",
			[
				{ text: "Cancel", style: "cancel" },
				{
					text: "Reset",
					style: "destructive",
					onPress: async () => {
						clearAllGoals();
						clearAll();
						replaceAllCategories(DEFAULT_CATEGORIES);
						await resetWelcome();
					},
				},
			],
		);
	};

	return (
		<SafeAreaView style={[styles.safe, { backgroundColor: current.background }]} edges={["top"]}>
			<ScrollView
				contentContainerStyle={styles.scroll}
				showsVerticalScrollIndicator={false}
				keyboardShouldPersistTaps="handled"
			>
				<View style={styles.header}>
					<Text style={[styles.title, { color: current.text }]}>Settings</Text>
				</View>

				<View style={[styles.section, { backgroundColor: current.cardBackground }]}>
					<Text style={[styles.sectionTitle, { color: current.text }]}>Color scheme</Text>
					{schemes.map((scheme, i) => {
						const active = current.id === scheme.id;
						const isLast = i === schemes.length - 1;
						return (
							<Pressable
								key={scheme.id}
								onPress={() => setSchemeId(scheme.id)}
								style={[styles.schemeRow, isLast && styles.schemeRowLast]}
							>
								<View style={styles.schemeLeft}>
									<View style={styles.swatchGroup}>
										<View style={[styles.swatch, { backgroundColor: scheme.background }]} />
										<View style={[styles.swatch, { backgroundColor: scheme.text }]} />
										<View style={[styles.swatch, { backgroundColor: scheme.lineChart }]} />
									</View>
									<Text style={[styles.schemeName, { color: current.text }]}>{scheme.name}</Text>
								</View>
								{active && <Ionicons name="checkmark-circle" size={22} color={Palette.brand} />}
							</Pressable>
						);
					})}
				</View>

				{DEV_MODE && (
					<View style={[styles.section, { backgroundColor: current.cardBackground }]}>
						<Text style={[styles.sectionTitle, { color: current.text }]}>Test data</Text>
						<Text style={[styles.sectionSubtitle, { color: current.textMuted }]}>
							Drop in a varied set of past + future transactions so you don&apos;t have to retype them
							every reload.
						</Text>
						<Pressable onPress={onLoadSample} style={styles.actionRow}>
							<Ionicons name="sparkles-outline" size={20} color={Palette.brand} />
							<Text style={[styles.actionText, { color: current.text }]}>Load sample data</Text>
						</Pressable>
						<Pressable
							onPress={onClearAll}
							style={[styles.actionRow, styles.actionRowLast]}
							disabled={transactions.length === 0}
						>
							<Ionicons name="trash-outline" size={20} color={Palette.spent} />
							<Text style={[styles.actionText, { color: Palette.spent }]}>Clear all transactions</Text>
							<Text style={[styles.actionMeta, { color: current.textMuted }]}>
								{transactions.length} stored
							</Text>
						</Pressable>
					</View>
				)}

				<View style={[styles.section, { backgroundColor: current.cardBackground }]}>
					<Text style={[styles.sectionTitle, { color: current.text }]}>Preferences</Text>
					<View style={[styles.actionRow, styles.actionRowLast]}>
						<View style={{ flex: 1 }}>
							<Text style={[styles.actionText, { color: current.text }]}>Require named transactions</Text>
							<Text style={[styles.actionMeta, { color: current.textMuted }]}>
								Warn when submitting a transaction without a name
							</Text>
						</View>
						<Switch
							value={preferences.requireNamedTransactions}
							onValueChange={setRequireNamedTransactions}
							trackColor={{ false: Palette.switchTrackOff, true: Palette.brand }}
							ios_backgroundColor={Palette.switchTrackOff}
						/>
					</View>
				</View>

				{isSyncConfigured && (
					<View style={[styles.section, { backgroundColor: current.cardBackground }]}>
						<Text style={[styles.sectionTitle, { color: current.text }]}>Sync</Text>
						<Text style={[styles.sectionSubtitle, { color: current.textMuted }]}>
							Changes save on this device and sync automatically whenever you&apos;re online.
						</Text>
						<Pressable onPress={lock} style={[styles.actionRow, styles.actionRowLast]}>
							<Ionicons name="lock-closed-outline" size={20} color={current.text} />
							<Text style={[styles.actionText, { color: current.text }]}>Forget passcode on this device</Text>
						</Pressable>
					</View>
				)}

				<View style={[styles.section, { backgroundColor: current.cardBackground }]}>
					<Text style={[styles.sectionTitle, { color: current.text }]}>Start fresh</Text>
					<Text style={[styles.sectionSubtitle, { color: current.textMuted }]}>
						Reset everything and pick a new starting balance from the welcome screen.
					</Text>
					<Pressable onPress={onResetBudget} style={[styles.actionRow, styles.actionRowLast]}>
						<Ionicons name="refresh-outline" size={20} color={Palette.spent} />
						<Text style={[styles.actionText, { color: Palette.spent }]}>Reset budget</Text>
					</Pressable>
				</View>
			</ScrollView>
		</SafeAreaView>
	);
}
