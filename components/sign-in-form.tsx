import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, Text, TextInput, View } from "react-native";

import { useAuth } from "@/auth/AuthContext";
import { Palette } from "@/constants/colors";
import type { ColorScheme } from "@/constants/colors";
import { useBudgetSession } from "@/contexts/budget-session-context";
import { useAppTheme } from "@/contexts/theme-context";
import { loadStorageData, saveStorageData } from "@/storage";
import { migrateLocalDataToBudget } from "@/storage/migrate-guest-data";
import * as syncApi from "@/sync/api";
import { PasswordInput } from "./password-input";

function hasLocalData(data: { transactions: unknown[]; categories: unknown[]; goals: unknown[] }): boolean {
	return data.transactions.length > 0 || data.categories.length > 0 || data.goals.length > 0;
}

type Mode = "signIn" | "signUp" | "confirm";

const SIGN_UP_BENEFITS = [
	"Sync your budget across every device",
	"Never lose your data if you switch phones or browsers",
	"Share a budget with a partner or family member",
];

export function SignInForm() {
	const { scheme } = useAppTheme();
	const { signIn, signUp, confirmSignUp } = useAuth();
	const { refreshBudgets, createBudget, setActiveBudgetId } = useBudgetSession();
	const [mode, setMode] = useState<Mode>("signIn");
	const [email, setEmail] = useState("");
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");
	const [code, setCode] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	const migrateOrDiscard = async (existingBudgetId: string | null, offerDiscard: boolean): Promise<void> => {
		const localData = await loadStorageData();
		const hasData = hasLocalData(localData);

		if (!hasData) {
			// No local data to migrate — still need an active budget: reuse an existing one for
			// sign-in, or create the first one for a brand-new sign-up account.
			if (existingBudgetId) {
				setActiveBudgetId(existingBudgetId);
			} else {
				const budget = await createBudget("My Budget");
				// Migrate (a no-op here since there's no local data, but this also clears the
				// migrated-flag bookkeeping) and only then flip the active budget, so the UI
				// never renders against a budget whose migration hasn't finished yet.
				await migrateLocalDataToBudget(budget.id);
				setActiveBudgetId(budget.id);
			}
			return;
		}

		if (!offerDiscard) {
			// Sign-up: always migrate straight into a fresh budget, no prompt needed.
			const budget = await createBudget("My Budget");
			await migrateLocalDataToBudget(budget.id);
			setActiveBudgetId(budget.id);
			return;
		}

		// Sign-in to an existing account: this device's local data can't be assumed to belong
		// to any of the account's existing budgets, so offer a new budget or discarding it.
		await new Promise<void>((resolve) => {
			Alert.alert(
				"Local data found on this device",
				"You have budget data saved on this device from before signing in. Would you like to move it into a new budget, or discard it?",
				[
					{
						text: "Discard",
						style: "destructive",
						onPress: async () => {
							await saveStorageData({ transactions: [], categories: [], goals: [] });
							if (existingBudgetId) setActiveBudgetId(existingBudgetId);
							resolve();
						},
					},
					{
						text: "Create new budget",
						onPress: async () => {
							const budget = await createBudget("My Budget");
							await migrateLocalDataToBudget(budget.id);
							setActiveBudgetId(budget.id);
							resolve();
						},
					},
				],
			);
		});
	};

	const handleSubmit = async () => {
		setError(null);
		setBusy(true);
		try {
			if (mode === "signIn") {
				await signIn(email, password);
				// From here on the user is authenticated — a failure below is a setup problem,
				// not a sign-in failure, and shouldn't be shown as one (or block the app: the
				// budget session self-heals by creating a budget if this doesn't complete).
				try {
					const { budgets: existing } = await syncApi.listMyBudgets();
					await refreshBudgets();
					await migrateOrDiscard(existing[0]?.id ?? null, true);
				} catch {
					// Swallow — the user is signed in; budget-session-context's self-heal will
					// assign an active budget shortly if this didn't finish.
				}
			} else if (mode === "signUp") {
				await signUp(email, password, username);
				setMode("confirm");
			} else {
				await confirmSignUp(email, code);
				await signIn(email, password);
				try {
					await migrateOrDiscard(null, false);
				} catch {
					// Swallow — same reasoning as above.
				}
			}
		} catch (err) {
			setError(err instanceof Error ? err.message : "Something went wrong");
		} finally {
			setBusy(false);
		}
	};

	return (
		<View style={{ gap: 10 }}>
			<View style={{ flexDirection: "row", gap: 6 }}>
				<TabButton active={mode === "signIn"} onPress={() => setMode("signIn")} label="Sign in" scheme={scheme} />
				<TabButton
					active={mode === "signUp" || mode === "confirm"}
					onPress={() => setMode("signUp")}
					label="Sign up"
					scheme={scheme}
				/>
			</View>

			{mode === "signUp" && (
				<View
					style={{
						gap: 6,
						padding: 12,
						borderRadius: 10,
						backgroundColor: scheme.surface,
						borderWidth: 1,
						borderColor: scheme.border,
					}}
				>
					<Text style={{ fontSize: 12, fontWeight: "700", color: scheme.text }}>Why create an account?</Text>
					{SIGN_UP_BENEFITS.map((benefit) => (
						<View key={benefit} style={{ flexDirection: "row", alignItems: "flex-start", gap: 6 }}>
							<Text style={{ color: Palette.brand, fontSize: 12 }}>✓</Text>
							<Text style={{ flex: 1, fontSize: 12, color: scheme.textMuted }}>{benefit}</Text>
						</View>
					))}
				</View>
			)}

			<TextInput
				placeholder="Email"
				placeholderTextColor={scheme.textMuted}
				value={email}
				onChangeText={setEmail}
				autoCapitalize="none"
				autoCorrect={false}
				keyboardType="email-address"
				style={{
					padding: 12,
					borderRadius: 10,
					borderWidth: 1,
					borderColor: scheme.border,
					backgroundColor: scheme.surface,
					color: scheme.text,
				}}
			/>

			{mode === "signUp" && (
				<TextInput
					placeholder="Username"
					placeholderTextColor={scheme.textMuted}
					value={username}
					onChangeText={setUsername}
					autoCapitalize="none"
					autoCorrect={false}
					style={{
						padding: 12,
						borderRadius: 10,
						borderWidth: 1,
						borderColor: scheme.border,
						backgroundColor: scheme.surface,
						color: scheme.text,
					}}
				/>
			)}

			{mode !== "confirm" && (
				<PasswordInput value={password} onChange={setPassword} showChecklist={mode === "signUp"} scheme={scheme} />
			)}

			{mode === "confirm" && (
				<>
					<Text style={{ fontSize: 12, color: scheme.textMuted }}>
						Enter the confirmation code we emailed to {email}.
					</Text>
					<TextInput
						placeholder="Confirmation code"
						placeholderTextColor={scheme.textMuted}
						value={code}
						onChangeText={setCode}
						keyboardType="number-pad"
						style={{
							padding: 12,
							borderRadius: 10,
							borderWidth: 1,
							borderColor: scheme.border,
							backgroundColor: scheme.surface,
							color: scheme.text,
						}}
					/>
				</>
			)}

			{error && <Text style={{ color: Palette.spent, fontSize: 12 }}>{error}</Text>}

			<Pressable
				onPress={handleSubmit}
				disabled={busy || (mode === "signUp" && !username.trim())}
				style={{
					padding: 12,
					borderRadius: 10,
					backgroundColor: Palette.brand,
					alignItems: "center",
					flexDirection: "row",
					justifyContent: "center",
					gap: 8,
					opacity: busy || (mode === "signUp" && !username.trim()) ? 0.6 : 1,
				}}
			>
				{busy && <ActivityIndicator size="small" color="#fff" />}
				<Text style={{ color: "#fff", fontWeight: "700" }}>
					{mode === "signIn" ? "Sign in" : mode === "signUp" ? "Create account" : "Confirm"}
				</Text>
			</Pressable>
		</View>
	);
}

function TabButton({
	active,
	onPress,
	label,
	scheme,
}: {
	active: boolean;
	onPress: () => void;
	label: string;
	scheme: ColorScheme;
}) {
	return (
		<Pressable
			onPress={onPress}
			style={{
				flex: 1,
				padding: 8,
				borderRadius: 8,
				backgroundColor: active ? scheme.surface : "transparent",
			}}
		>
			<Text
				style={{
					textAlign: "center",
					color: active ? scheme.text : scheme.textMuted,
					fontWeight: active ? "700" : "500",
					fontSize: 13,
				}}
			>
				{label}
			</Text>
		</Pressable>
	);
}
