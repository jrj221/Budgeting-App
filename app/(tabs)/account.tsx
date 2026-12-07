import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/auth/AuthContext";
import { SignInForm } from "@/components/sign-in-form";
import { Palette } from "@/constants/colors";
import { DEV_MODE } from "@/constants/dev";
import { useBudgetSession } from "@/contexts/budget-session-context";
import { useCategories } from "@/contexts/categories-context";
import { useGoals } from "@/contexts/goals-context";
import { useOnboarding } from "@/contexts/onboarding-context";
import { usePreferences } from "@/contexts/preferences-context";
import { useAppTheme } from "@/contexts/theme-context";
import { useTransactions } from "@/contexts/transactions-context";
import { styles } from "@/styles/account.styles";
import * as syncApi from "@/sync/api";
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

const ACCOUNT_BENEFITS = [
	{ icon: "sync-outline" as const, title: "Sync everywhere", body: "Your budget stays up to date across every device you sign in on." },
	{ icon: "cloud-upload-outline" as const, title: "Never lose your data", body: "Switching phones or reinstalling the app won't wipe your history." },
	{ icon: "people-outline" as const, title: "Share a budget", body: "Invite a partner or family member to the same budget and track it together." },
];

export default function AccountScreen() {
	const { scheme: current, schemes, setSchemeId } = useAppTheme();
	const { user, authAvailable, initializing, signOut, deleteAccount, changeUsername } = useAuth();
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

	const [deletingAccount, setDeletingAccount] = useState(false);

	const handleDeleteAccount = () => {
		Alert.alert(
			"Delete your account?",
			"Budgets you own will be permanently deleted for everyone. Budgets you've joined will be unaffected. This cannot be undone.",
			[
				{ text: "Cancel", style: "cancel" },
				{
					text: "Delete",
					style: "destructive",
					onPress: async () => {
						setDeletingAccount(true);
						try {
							await deleteAccount();
						} catch (err) {
							Alert.alert("Could not delete account", err instanceof Error ? err.message : undefined);
						} finally {
							setDeletingAccount(false);
						}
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
					<Text style={[styles.title, { color: current.text }]}>Account</Text>
					<Text style={[styles.subtitle, { color: current.textMuted }]}>
						Sign in to sync your budget and share it with others.
					</Text>
				</View>

				{!authAvailable ? (
					<View style={[styles.section, { backgroundColor: current.cardBackground }]}>
						<Text style={[styles.sectionSubtitle, { color: current.textMuted }]}>
							Sign-in isn&apos;t set up for this build yet — you&apos;re using local, on-device storage.
						</Text>
					</View>
				) : initializing ? (
					<View style={[styles.section, { backgroundColor: current.cardBackground, alignItems: "center", paddingVertical: 24 }]}>
						<ActivityIndicator size="small" color={Palette.brand} />
					</View>
				) : !user ? (
					<View style={[styles.section, { backgroundColor: current.cardBackground }]}>
						<Text style={[styles.sectionTitle, { color: current.text }]}>Sign in to unlock these benefits</Text>
						<View style={{ gap: 10, marginBottom: 16 }}>
							{ACCOUNT_BENEFITS.map((benefit) => (
								<View key={benefit.title} style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
									<Ionicons name={benefit.icon} size={18} color={Palette.brand} />
									<View style={{ flex: 1 }}>
										<Text style={[styles.actionText, { color: current.text, fontSize: 14 }]}>{benefit.title}</Text>
										<Text style={[styles.actionMeta, { color: current.textMuted }]}>{benefit.body}</Text>
									</View>
								</View>
							))}
						</View>
						<SignInForm />
					</View>
				) : (
					<>
						<View style={[styles.section, { backgroundColor: current.cardBackground }]}>
							<UsernameRow username={user.username} onChangeUsername={changeUsername} />
							<View style={[styles.actionRow, styles.actionRowLast]}>
								<View style={{ flex: 1 }}>
									<Text style={[styles.actionText, { color: current.text }]}>{user.email}</Text>
									<Text style={[styles.actionMeta, { color: current.textMuted }]}>Signed in</Text>
								</View>
								<Pressable onPress={signOut}>
									<Text style={{ color: current.textMuted, fontSize: 13, fontWeight: "600" }}>Sign out</Text>
								</Pressable>
							</View>
						</View>

						<View style={[styles.section, { backgroundColor: current.cardBackground }]}>
							<Text style={[styles.sectionTitle, { color: current.text }]}>My budgets</Text>
							<BudgetList />
						</View>

						<View style={[styles.section, { backgroundColor: current.cardBackground }]}>
							<Text style={[styles.sectionTitle, { color: current.text }]}>Pending invites</Text>
							<InviteList />
						</View>

						<View style={[styles.section, { backgroundColor: current.cardBackground }]}>
							<Pressable
								onPress={handleDeleteAccount}
								disabled={deletingAccount}
								style={[styles.actionRow, styles.actionRowLast]}
							>
								{deletingAccount ? (
									<ActivityIndicator size="small" color={Palette.spent} />
								) : (
									<Ionicons name="trash-outline" size={20} color={Palette.spent} />
								)}
								<Text style={[styles.actionText, { color: Palette.spent }]}>
									{deletingAccount ? "Deleting account…" : "Delete account"}
								</Text>
							</Pressable>
						</View>
					</>
				)}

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

function UsernameRow({
	username,
	onChangeUsername,
}: {
	username: string;
	onChangeUsername: (username: string) => Promise<void>;
}) {
	const { scheme: current } = useAppTheme();
	const [editing, setEditing] = useState(false);
	const [draft, setDraft] = useState(username);
	const [saving, setSaving] = useState(false);

	const startEdit = () => {
		setDraft(username);
		setEditing(true);
	};

	const cancel = () => {
		setDraft(username);
		setEditing(false);
	};

	const commit = async () => {
		const trimmed = draft.trim();
		if (!trimmed || trimmed === username) {
			setEditing(false);
			return;
		}
		setSaving(true);
		try {
			await onChangeUsername(trimmed);
			setEditing(false);
		} catch (err) {
			Alert.alert("Could not update username", err instanceof Error ? err.message : undefined);
		} finally {
			setSaving(false);
		}
	};

	return (
		<View style={styles.actionRow}>
			<View style={{ flex: 1 }}>
				<Text style={[styles.actionMeta, { color: current.textMuted }]}>Username</Text>
				{editing ? (
					<TextInput
						autoFocus
						value={draft}
						onChangeText={setDraft}
						autoCapitalize="none"
						autoCorrect={false}
						onSubmitEditing={commit}
						style={{ fontSize: 16, color: current.text, padding: 0, marginTop: 2 }}
					/>
				) : (
					<Text style={[styles.actionText, { color: current.text }]}>{username}</Text>
				)}
			</View>
			{editing ? (
				saving ? (
					<ActivityIndicator size="small" color={Palette.brand} />
				) : (
					<View style={{ flexDirection: "row", gap: 12 }}>
						<Pressable onPress={cancel} hitSlop={8} disabled={saving}>
							<Ionicons name="close" size={20} color={current.textMuted} />
						</Pressable>
						<Pressable onPress={commit} hitSlop={8} disabled={saving}>
							<Ionicons name="checkmark" size={20} color={Palette.brand} />
						</Pressable>
					</View>
				)
			) : (
				<Pressable onPress={startEdit} hitSlop={8}>
					<Ionicons name="pencil" size={18} color={current.textMuted} />
				</Pressable>
			)}
		</View>
	);
}

function useMembersCache(budgets: syncApi.BudgetSummary[]) {
	const [cache, setCache] = useState<Map<string, syncApi.BudgetMember[]>>(new Map());

	useEffect(() => {
		let cancelled = false;
		for (const b of budgets) {
			if (cache.has(b.id)) continue;
			syncApi
				.listMembers(b.id)
				.then(({ members }) => {
					if (cancelled) return;
					setCache((prev) => {
						const next = new Map(prev);
						next.set(b.id, members);
						return next;
					});
				})
				// A budget can go stale between this effect firing and the request landing (e.g.
				// the user just left/deleted it) — the backend then 403s with "Not a member of
				// this budget". Swallow it here rather than let it surface as an unhandled rejection.
				.catch(() => {});
		}
		return () => {
			cancelled = true;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [budgets.map((b) => b.id).join(",")]);

	const setMembers = (budgetId: string, members: syncApi.BudgetMember[]) => {
		setCache((prev) => {
			const next = new Map(prev);
			next.set(budgetId, members);
			return next;
		});
	};

	const refetch = (budgetId: string) => {
		syncApi
			.listMembers(budgetId)
			.then(({ members }) => setMembers(budgetId, members))
			.catch(() => {});
	};

	return { cache, setMembers, refetch };
}

function BudgetList() {
	const { scheme } = useAppTheme();
	const { budgets, activeBudgetId, setActiveBudgetId, createBudget, renameBudget, leaveBudget, refreshBudgets } =
		useBudgetSession();
	const membersCache = useMembersCache(budgets);
	const [creating, setCreating] = useState(false);
	const [name, setName] = useState("");
	const [renamingId, setRenamingId] = useState<string | null>(null);
	const [renameValue, setRenameValue] = useState("");
	const [renameSavingId, setRenameSavingId] = useState<string | null>(null);
	const [expandedId, setExpandedId] = useState<string | null>(null);

	const startRename = (id: string, currentName: string) => {
		setRenamingId(id);
		setRenameValue(currentName);
	};

	const commitRename = async () => {
		if (!renamingId) return;
		const id = renamingId;
		const trimmed = renameValue.trim();
		setRenamingId(null);
		if (!trimmed) return;
		setRenameSavingId(id);
		try {
			await renameBudget(id, trimmed);
		} finally {
			setRenameSavingId(null);
		}
	};

	const handleLeave = (id: string, budgetName: string) => {
		Alert.alert("Leave this budget?", `You'll lose access to "${budgetName}" until you're invited back.`, [
			{ text: "Cancel", style: "cancel" },
			{ text: "Leave", style: "destructive", onPress: () => leaveBudget(id) },
		]);
	};

	return (
		<View style={{ gap: 8 }}>
			{budgets.map((b) => {
				const isRenaming = renamingId === b.id;
				const isSavingRename = renameSavingId === b.id;
				const isExpanded = expandedId === b.id;
				return (
					<View
						key={b.id}
						style={{
							borderRadius: 10,
							borderWidth: 1,
							borderColor: activeBudgetId === b.id ? Palette.brand : scheme.border,
							overflow: "hidden",
						}}
					>
						<Pressable
							onPress={() => (isRenaming ? undefined : setActiveBudgetId(b.id))}
							style={{ flexDirection: "row", alignItems: "center", padding: 10, gap: 8 }}
						>
							<View style={{ flex: 1 }}>
								{isRenaming ? (
									<TextInput
										autoFocus
										value={renameValue}
										onChangeText={setRenameValue}
										onSubmitEditing={commitRename}
										onBlur={commitRename}
										placeholder="Budget name"
										placeholderTextColor={scheme.textMuted}
										style={{ fontSize: 16, color: scheme.text, padding: 0 }}
									/>
								) : (
									<>
										<Text style={{ color: scheme.text }}>{b.name}</Text>
										<Text style={{ color: scheme.textMuted, fontSize: 11 }}>{b.role === "owner" ? "Owner" : "Member"}</Text>
									</>
								)}
							</View>
							{isSavingRename && <ActivityIndicator size="small" color={Palette.brand} />}
							{b.role === "owner" && !isRenaming && !isSavingRename && (
								<Pressable onPress={() => startRename(b.id, b.name)} hitSlop={8}>
									<Ionicons name="create-outline" size={18} color={scheme.textMuted} />
								</Pressable>
							)}
							<Pressable onPress={() => setExpandedId(isExpanded ? null : b.id)} hitSlop={8}>
								<Ionicons name="people-outline" size={18} color={scheme.textMuted} />
							</Pressable>
						</Pressable>

						{isExpanded && (
							<BudgetMembersPanel
								budget={b}
								members={membersCache.cache.get(b.id) ?? null}
								onMembersChange={(members) => membersCache.setMembers(b.id, members)}
								onLeave={() => handleLeave(b.id, b.name)}
								onChanged={refreshBudgets}
							/>
						)}
					</View>
				);
			})}

			{creating ? (
				<View style={{ flexDirection: "row", gap: 6 }}>
					<TextInput
						autoFocus
						value={name}
						onChangeText={setName}
						placeholder="Budget name"
						placeholderTextColor={scheme.textMuted}
						style={{ flex: 1, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: scheme.border, backgroundColor: scheme.surface, color: scheme.text }}
					/>
					<Pressable
						onPress={async () => {
							if (!name.trim()) return;
							const budget = await createBudget(name.trim());
							setActiveBudgetId(budget.id);
							setName("");
							setCreating(false);
						}}
						style={{ paddingHorizontal: 16, justifyContent: "center", borderRadius: 10, backgroundColor: Palette.brand }}
					>
						<Text style={{ color: "#fff", fontWeight: "700" }}>Create</Text>
					</Pressable>
				</View>
			) : (
				<Pressable onPress={() => setCreating(true)} style={{ padding: 10, borderRadius: 10, borderWidth: 1, borderColor: scheme.border, borderStyle: "dashed" }}>
					<Text style={{ color: scheme.textMuted, textAlign: "center" }}>+ New budget</Text>
				</Pressable>
			)}
		</View>
	);
}

function BudgetMembersPanel({
	budget,
	members,
	onMembersChange,
	onLeave,
	onChanged,
}: {
	budget: syncApi.BudgetSummary;
	members: syncApi.BudgetMember[] | null;
	onMembersChange: (members: syncApi.BudgetMember[]) => void;
	onLeave: () => void;
	onChanged: () => Promise<void>;
}) {
	const { scheme } = useAppTheme();
	const { user } = useAuth();
	const [inviteEmail, setInviteEmail] = useState("");
	const isOwner = budget.role === "owner";

	useEffect(() => {
		if (members === null) {
			syncApi.listMembers(budget.id).then(({ members: list }) => onMembersChange(list));
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [budget.id, members === null]);

	const handleInvite = async () => {
		if (!inviteEmail.trim()) return;
		try {
			await syncApi.createInvite(budget.id, inviteEmail.trim());
			Alert.alert("Invite sent", `Invite sent to ${inviteEmail.trim()}.`);
			setInviteEmail("");
		} catch (err) {
			Alert.alert("Could not send invite", err instanceof Error ? err.message : undefined);
		}
	};

	const handleDeleteBudget = () => {
		Alert.alert(
			"Delete this budget?",
			"This permanently removes all its transactions, categories, and goals for every member.",
			[
				{ text: "Cancel", style: "cancel" },
				{
					text: "Delete",
					style: "destructive",
					onPress: async () => {
						await syncApi.deleteBudget(budget.id);
						await onChanged();
					},
				},
			],
		);
	};

	return (
		<View
			style={{
				padding: 10,
				gap: 10,
				borderTopWidth: 1,
				borderTopColor: scheme.border,
				backgroundColor: scheme.surface,
			}}
		>
			<Text style={{ color: scheme.textMuted, fontSize: 12, fontWeight: "700" }}>Members</Text>
			{members === null ? (
				<ActivityIndicator size="small" color={Palette.brand} />
			) : (
				members.map((m) => {
					const isYou = !!user && m.email === user.email;
					const displayName = isYou ? "You" : (m.username ?? m.email ?? "Member");
					const roleLabel = m.role === "owner" ? "Owner" : "Member";
					return (
					<View key={m.userId} style={{ flexDirection: "row", justifyContent: "space-between" }}>
						<Text style={{ color: scheme.text, fontSize: 13 }}>
							{displayName} <Text style={{ color: scheme.textMuted }}>({roleLabel})</Text>
						</Text>
						{isOwner && m.role !== "owner" && (
							<Pressable
								onPress={async () => {
									await syncApi.removeMember(budget.id, m.userId);
									onMembersChange(members.filter((x) => x.userId !== m.userId));
								}}
							>
								<Text style={{ color: Palette.spent, fontSize: 12 }}>Remove</Text>
							</Pressable>
						)}
					</View>
					);
				})
			)}

			{isOwner ? (
				<>
					<View style={{ flexDirection: "row", gap: 6 }}>
						<TextInput
							value={inviteEmail}
							onChangeText={setInviteEmail}
							placeholder="Invite by email"
							placeholderTextColor={scheme.textMuted}
							autoCapitalize="none"
							keyboardType="email-address"
							style={{ flex: 1, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: scheme.border, backgroundColor: scheme.background, color: scheme.text }}
						/>
						<Pressable onPress={handleInvite} style={{ paddingHorizontal: 16, justifyContent: "center", borderRadius: 10, backgroundColor: Palette.brand }}>
							<Text style={{ color: "#fff", fontWeight: "700" }}>Invite</Text>
						</Pressable>
					</View>
					<Pressable onPress={handleDeleteBudget}>
						<Text style={{ color: Palette.spent, fontSize: 13 }}>Delete this budget</Text>
					</Pressable>
				</>
			) : (
				<Pressable onPress={onLeave}>
					<Text style={{ color: Palette.spent, fontSize: 13 }}>Leave this budget</Text>
				</Pressable>
			)}
		</View>
	);
}

function InviteList() {
	const { scheme } = useAppTheme();
	const { invites, refreshInvites, refreshBudgets, setActiveBudgetId } = useBudgetSession();

	if (invites.length === 0) {
		return <Text style={{ color: scheme.textMuted, fontSize: 12 }}>No pending invites.</Text>;
	}

	return (
		<View style={{ gap: 8 }}>
			{invites.map((invite) => (
				<View key={invite.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 10, borderRadius: 10, borderWidth: 1, borderColor: scheme.border }}>
					<Text style={{ color: scheme.text, fontSize: 13 }}>{invite.budgetName ?? "A budget"}</Text>
					<View style={{ flexDirection: "row", gap: 8 }}>
						<Pressable
							onPress={async () => {
								const result = await syncApi.acceptInvite(invite.id);
								await refreshBudgets();
								await refreshInvites();
								setActiveBudgetId(result.budgetId);
							}}
							style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: Palette.brand }}
						>
							<Text style={{ color: "#fff", fontSize: 12 }}>Accept</Text>
						</Pressable>
						<Pressable
							onPress={async () => {
								await syncApi.declineInvite(invite.id);
								await refreshInvites();
							}}
							style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: scheme.border }}
						>
							<Text style={{ color: scheme.textMuted, fontSize: 12 }}>Decline</Text>
						</Pressable>
					</View>
				</View>
			))}
		</View>
	);
}
