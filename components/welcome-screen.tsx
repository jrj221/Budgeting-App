import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
	Image,
	InputAccessoryView,
	Keyboard,
	KeyboardAvoidingView,
	Platform,
	Pressable,
	ScrollView,
	Text,
	TextInput,
	View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { formatAmountDisplay, sanitizeAmountDigits, Transaction } from "@/components/add-transaction-card.presenter";
import { BudgetEditorSheet } from "@/components/budget-editor-sheet";
import { styles } from "@/components/welcome-screen.styles";
import { Palette } from "@/constants/colors";
import { useOnboarding } from "@/contexts/onboarding-context";
import { useAppTheme } from "@/contexts/theme-context";
import { useTransactions } from "@/contexts/transactions-context";
import { useBudgetCardView } from "@/hooks/use-budget-card-view";

const ACCESSORY_ID = "welcome-balance-done";

const FEATURES: { icon: keyof typeof Ionicons.glyphMap; title: string }[] = [
	{ icon: "add-circle-outline", title: "Log spending and income in seconds" },
	{ icon: "repeat-outline", title: "Schedule recurring transactions" },
	{ icon: "trending-up-outline", title: "See where your money is going" },
];

export function WelcomeScreen() {
	const { addTransactions } = useTransactions();
	const { markWelcomeSeen } = useOnboarding();
	const { scheme, schemes, setSchemeId } = useAppTheme();

	const [amountDigits, setAmountDigits] = useState("");
	const [budgetEditorOpen, setBudgetEditorOpen] = useState(false);
	const [budgetCardView, setBudgetCardView] = useBudgetCardView();
	const inputRef = useRef<TextInput>(null);
	const scrollRef = useRef<ScrollView>(null);

	const focusBalance = () => {
		inputRef.current?.focus();
	};

	// Scroll the balance field into view once the keyboard has finished animating in — a fixed
	// timeout after focus() fires before the keyboard's final height is known, so scrollToEnd()
	// would run against stale layout and leave the field tucked behind the keyboard.
	useEffect(() => {
		const sub = Keyboard.addListener("keyboardDidShow", () => {
			scrollRef.current?.scrollToEnd({ animated: true });
		});
		return () => sub.remove();
	}, []);

	const startingCents = parseInt(amountDigits || "0", 10);
	const canStart = startingCents > 0;

	const submit = async () => {
		const cents = parseInt(amountDigits || "0", 10);
		if (cents > 0) {
			const yesterday = new Date();
			yesterday.setDate(yesterday.getDate() - 1);
			yesterday.setHours(12, 0, 0, 0);
			const startingTx: Transaction = {
				id: `tx-starting-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
				seriesId: null,
				mode: "earned",
				amountCents: cents,
				title: "Starting balance",
				date: yesterday.toISOString(),
				categoryId: null,
			};
			addTransactions([startingTx]);
		}
		Keyboard.dismiss();
		await markWelcomeSeen();
		router.replace("/overview");
	};

	return (
		<SafeAreaProvider>
			<SafeAreaView style={[styles.safe, { backgroundColor: scheme.background }]} edges={["top", "bottom"]}>
				<KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
					<ScrollView
						ref={scrollRef}
						contentContainerStyle={styles.scroll}
						keyboardShouldPersistTaps="handled"
						showsVerticalScrollIndicator={false}
					>
						<View style={styles.logoBubble}>
							<Image source={require("@/assets/images/app_icon.png")} style={{ width: 40, height: 40 }} />
						</View>

						<View style={{ gap: 6 }}>
							<Text style={[styles.title, { color: scheme.text }]}>Welcome to</Text>
							<Text style={[styles.title, { color: scheme.text }]}>Money & Me</Text>
							<Text style={[styles.subtitle, { color: scheme.textMuted }]}>
								Let's get you set up.
							</Text>
						</View>

						<View style={styles.featureList}>
							{FEATURES.map((f) => (
								<View key={f.title} style={styles.featureRow}>
									<View style={[styles.featureIconWrap, { backgroundColor: scheme.surface }]}>
										<Ionicons name={f.icon} size={20} color={Palette.brand} />
									</View>
									<Text style={[styles.featureTitle, { color: scheme.text }]}>{f.title}</Text>
								</View>
							))}
						</View>

						<View style={[styles.card, { backgroundColor: scheme.cardBackground }]}>
							<Text style={[styles.cardLabel, { color: scheme.textMuted }]}>Pick a color scheme</Text>
							<View style={styles.themeGrid}>
								{schemes.map((s) => {
									const active = scheme.id === s.id;
									return (
										<Pressable
											key={s.id}
											onPress={() => setSchemeId(s.id)}
											style={[
												styles.themeCard,
												{ backgroundColor: s.cardBackground === s.background ? s.surface : s.background, borderColor: s.border },
												active && styles.themeCardActive,
											]}
										>
											<View style={styles.themePreviewRow}>
												<View style={[styles.themePreviewSwatch, { backgroundColor: s.cardBackground === s.background ? s.surface : s.cardBackground }]} />
												<View style={[styles.themePreviewDot, { backgroundColor: s.lineChart }]} />
												<View style={[styles.themePreviewDot, { backgroundColor: s.text }]} />
											</View>
											<Text style={[styles.themeName, { color: s.text }]}>{s.name}</Text>
										</Pressable>
									);
								})}
							</View>
							<Text style={[styles.cardHint, { color: scheme.textMuted }]}>You can change this anytime in Account.</Text>
						</View>

						<View style={[styles.card, { backgroundColor: scheme.cardBackground }]}>
							<Text style={[styles.cardLabel, { color: scheme.textMuted }]}>Set a budget (optional)</Text>
							<Text style={[styles.cardHint, { color: scheme.textMuted }]}>
								Pick how much you want to spend per category each week. You can also do this later from
								Overview.
							</Text>
							<Pressable style={styles.startBtnSecondary} onPress={() => setBudgetEditorOpen(true)}>
								<Ionicons name="wallet-outline" size={18} color={Palette.brand} />
								<Text style={styles.startTextSecondary}>Open budget editor</Text>
							</Pressable>
						</View>

						<View style={[styles.card, { backgroundColor: scheme.cardBackground }]}>
							<Text style={[styles.cardLabel, { color: scheme.textMuted }]}>Starting balance</Text>
							<Pressable style={styles.balanceAmountWrap} onPress={focusBalance}>
								<Text style={[styles.balanceAmount, !amountDigits && styles.balanceAmountMuted]}>
									{formatAmountDisplay(amountDigits)}
								</Text>
								<TextInput
									ref={inputRef}
									value={amountDigits}
									onChangeText={(v) => setAmountDigits(sanitizeAmountDigits(v))}
									keyboardType="number-pad"
									style={styles.hiddenInput}
									caretHidden
									maxLength={9}
									inputAccessoryViewID={ACCESSORY_ID}
								/>
							</Pressable>
							<Text style={[styles.cardHint, { color: scheme.textMuted }]}>
								Tap the amount to enter what you have on hand. We&apos;ll log it as an earned
								transaction so projections start from the right number.
							</Text>
						</View>

						<View style={styles.ctaWrap}>
							<Pressable
								style={[styles.startBtn, !canStart && styles.startBtnDisabled]}
								onPress={() => canStart && submit()}
								disabled={!canStart}
							>
								<Text style={styles.startText}>Get started</Text>
							</Pressable>
							<Pressable style={styles.skipBtn} onPress={() => submit()}>
								<Text style={styles.skipText}>Skip — I&apos;ll set this up later</Text>
							</Pressable>
						</View>
					</ScrollView>
				</KeyboardAvoidingView>

				{Platform.OS === "ios" && (
					<InputAccessoryView nativeID={ACCESSORY_ID}>
						<View style={[styles.kbAccessory, { backgroundColor: scheme.background, borderTopColor: scheme.border }]}>
							<Pressable onPress={() => Keyboard.dismiss()} hitSlop={10} style={styles.kbAccessoryBtn}>
								<Ionicons name="checkmark" size={22} color={Palette.brand} />
								<Text style={styles.kbAccessoryText}>Done</Text>
							</Pressable>
						</View>
					</InputAccessoryView>
				)}

				<BudgetEditorSheet
					visible={budgetEditorOpen}
					onClose={() => setBudgetEditorOpen(false)}
					view={budgetCardView}
					onViewChange={setBudgetCardView}
				/>
			</SafeAreaView>
		</SafeAreaProvider>
	);
}
