import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { GoalCard } from "@/components/goal-card";
import { Palette } from "@/constants/colors";
import { useCategories } from "@/contexts/categories-context";
import { useGoals } from "@/contexts/goals-context";
import { useAppTheme } from "@/contexts/theme-context";
import { useTransactions } from "@/contexts/transactions-context";
import { styles } from "@/styles/goals.styles";

export default function GoalsScreen() {
	const { scheme } = useAppTheme();
	const { goals } = useGoals();
	const { getCategory } = useCategories();
	const router = useRouter();

	const openEditor = (goalId?: string) => {
		router.push((goalId ? `/goal-editor?id=${goalId}` : "/goal-editor") as never);
	};

	return (
		<SafeAreaView style={[styles.safe, { backgroundColor: scheme.background }]} edges={["top"]}>
			<ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
				<View style={styles.header}>
					<View style={styles.headerLeft}>
						<Text style={[styles.title, { color: scheme.text }]}>Goals</Text>
						<Text style={[styles.subtitle, { color: scheme.textMuted }]}>
							Save toward something specific.
						</Text>
					</View>
					<View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
						<Pressable style={[styles.addBtn, { backgroundColor: scheme.lineChart }]} onPress={() => openEditor()} hitSlop={6}>
							<Ionicons name="add" size={26} color="#fff" />
						</Pressable>
					</View>
				</View>

				{goals.length === 0 ? (
					<View
						collapsable={false}
						style={[styles.empty, { backgroundColor: scheme.cardBackground }]}
					>
						<Ionicons name="flag-outline" size={28} color={Palette.iconMuted} />
						<Text style={[styles.emptyTitle, { color: scheme.text }]}>No goals yet</Text>
						<Text style={[styles.emptyBody, { color: scheme.textMuted }]}>
							Set a target amount and either a deadline or a weekly contribution. Each goal creates its
							own category so any transaction you log against it counts.
						</Text>
						<Pressable style={[styles.emptyCta, { backgroundColor: scheme.lineChart }]} onPress={() => openEditor()}>
							<Text style={styles.emptyCtaText}>Create a goal</Text>
						</Pressable>
					</View>
				) : (
					<View style={styles.list}>
						{goals.map((goal, i) => {
							const cat = getCategory(goal.categoryId);
							const color = cat?.color ?? Palette.brand;
							return (
								<View key={goal.id}>
									<GoalCard
										goal={goal}
										color={color}
										icon={cat?.icon}
										onEdit={() => openEditor(goal.id)}
									/>
								</View>
							);
						})}
					</View>
				)}
			</ScrollView>
		</SafeAreaView>
	);
}
