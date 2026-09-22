import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Palette } from '@/constants/colors';
import { useAppTheme } from '@/contexts/theme-context';
import { useAuth } from '@/auth/AuthContext';
import { useBudgetSession } from '@/contexts/budget-session-context';
import * as syncApi from '@/sync/api';

export default function GridMenuScreen() {
	const { scheme } = useAppTheme();
	const { user, authAvailable, initializing, signOut, deleteAccount } = useAuth();

	const handleDeleteAccount = () => {
		Alert.alert(
			'Delete your account?',
			"Budgets you own will be permanently deleted for everyone. Budgets you've joined will be unaffected. This cannot be undone.",
			[
				{ text: 'Cancel', style: 'cancel' },
				{
					text: 'Delete',
					style: 'destructive',
					onPress: async () => {
						try {
							await deleteAccount();
						} catch (err) {
							Alert.alert('Could not delete account', err instanceof Error ? err.message : undefined);
						}
					},
				},
			],
		);
	};

	return (
		<SafeAreaView style={{ flex: 1, backgroundColor: scheme.background }} edges={['top', 'bottom']}>
			<View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 }}>
				<Text style={{ fontSize: 20, fontWeight: '700', color: scheme.text }}>Menu</Text>
				<Pressable onPress={() => router.back()} hitSlop={10}>
					<Text style={{ color: scheme.textMuted, fontSize: 16 }}>Close</Text>
				</Pressable>
			</View>

			<ScrollView contentContainerStyle={{ padding: 16, gap: 20 }}>
				{!authAvailable ? (
					<Text style={{ color: scheme.textMuted, fontSize: 13 }}>
						Sign-in isn&apos;t set up for this build yet — you&apos;re using local, on-device storage.
					</Text>
				) : initializing ? (
					<Text style={{ color: scheme.textMuted, fontSize: 13 }}>Loading…</Text>
				) : !user ? (
					<SignInForm />
				) : (
					<>
						<View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
							<Text style={{ color: scheme.text, fontSize: 14 }}>{user.email}</Text>
							<Pressable onPress={signOut}>
								<Text style={{ color: scheme.textMuted, fontSize: 13 }}>Sign out</Text>
							</Pressable>
						</View>

						<Pressable onPress={handleDeleteAccount}>
							<Text style={{ color: Palette.spent, fontSize: 13 }}>Delete account</Text>
						</Pressable>

						<View style={{ gap: 8 }}>
							<Text style={{ fontSize: 13, fontWeight: '700', color: scheme.text }}>My budgets</Text>
							<BudgetList />
						</View>

						<View style={{ gap: 8 }}>
							<Text style={{ fontSize: 13, fontWeight: '700', color: scheme.text }}>Pending invites</Text>
							<InviteList />
						</View>

						<OwnerActions />
					</>
				)}
			</ScrollView>
		</SafeAreaView>
	);
}

function SignInForm() {
	const { scheme } = useAppTheme();
	const { signIn, signUp, confirmSignUp } = useAuth();
	const [mode, setMode] = useState<'signIn' | 'signUp' | 'confirm'>('signIn');
	const [email, setEmail] = useState('');
	const [password, setPassword] = useState('');
	const [code, setCode] = useState('');
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	const handleSubmit = async () => {
		setError(null);
		setBusy(true);
		try {
			if (mode === 'signIn') {
				await signIn(email, password);
			} else if (mode === 'signUp') {
				await signUp(email, password);
				setMode('confirm');
			} else {
				await confirmSignUp(email, code);
				await signIn(email, password);
			}
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Something went wrong');
		} finally {
			setBusy(false);
		}
	};

	return (
		<View style={{ gap: 10 }}>
			<View style={{ flexDirection: 'row', gap: 6 }}>
				<Pressable onPress={() => setMode('signIn')} style={{ flex: 1, padding: 8, borderRadius: 8, backgroundColor: mode === 'signIn' ? scheme.surface : 'transparent' }}>
					<Text style={{ textAlign: 'center', color: mode === 'signIn' ? scheme.text : scheme.textMuted, fontWeight: mode === 'signIn' ? '700' : '500' }}>Sign in</Text>
				</Pressable>
				<Pressable onPress={() => setMode('signUp')} style={{ flex: 1, padding: 8, borderRadius: 8, backgroundColor: mode !== 'signIn' ? scheme.surface : 'transparent' }}>
					<Text style={{ textAlign: 'center', color: mode !== 'signIn' ? scheme.text : scheme.textMuted, fontWeight: mode !== 'signIn' ? '700' : '500' }}>Sign up</Text>
				</Pressable>
			</View>

			<TextInput
				placeholder="Email"
				placeholderTextColor={scheme.textMuted}
				value={email}
				onChangeText={setEmail}
				autoCapitalize="none"
				keyboardType="email-address"
				style={{ padding: 10, borderRadius: 10, borderWidth: 1, borderColor: scheme.border, backgroundColor: scheme.surface, color: scheme.text }}
			/>

			{mode !== 'confirm' && (
				<TextInput
					placeholder="Password"
					placeholderTextColor={scheme.textMuted}
					value={password}
					onChangeText={setPassword}
					secureTextEntry
					style={{ padding: 10, borderRadius: 10, borderWidth: 1, borderColor: scheme.border, backgroundColor: scheme.surface, color: scheme.text }}
				/>
			)}

			{mode === 'confirm' && (
				<TextInput
					placeholder="Confirmation code"
					placeholderTextColor={scheme.textMuted}
					value={code}
					onChangeText={setCode}
					style={{ padding: 10, borderRadius: 10, borderWidth: 1, borderColor: scheme.border, backgroundColor: scheme.surface, color: scheme.text }}
				/>
			)}

			{error && <Text style={{ color: Palette.spent, fontSize: 12 }}>{error}</Text>}

			<Pressable
				onPress={handleSubmit}
				disabled={busy}
				style={{ padding: 12, borderRadius: 10, backgroundColor: Palette.brand, opacity: busy ? 0.6 : 1 }}
			>
				<Text style={{ textAlign: 'center', color: '#fff', fontWeight: '700' }}>
					{mode === 'signIn' ? 'Sign in' : mode === 'signUp' ? 'Create account' : 'Confirm'}
				</Text>
			</Pressable>
		</View>
	);
}

function BudgetList() {
	const { scheme } = useAppTheme();
	const { budgets, activeBudgetId, setActiveBudgetId, createBudget, loading } = useBudgetSession();
	const [creating, setCreating] = useState(false);
	const [name, setName] = useState('');

	return (
		<View style={{ gap: 8 }}>
			<Pressable
				onPress={() => setActiveBudgetId(null)}
				style={{ padding: 10, borderRadius: 10, borderWidth: 1, borderColor: activeBudgetId === null ? Palette.brand : scheme.border }}
			>
				<Text style={{ color: scheme.text }}>Use local storage only</Text>
			</Pressable>

			{loading && <Text style={{ color: scheme.textMuted, fontSize: 12 }}>Loading budgets…</Text>}

			{budgets.map((b) => (
				<Pressable
					key={b.id}
					onPress={() => setActiveBudgetId(b.id)}
					style={{ padding: 10, borderRadius: 10, borderWidth: 1, borderColor: activeBudgetId === b.id ? Palette.brand : scheme.border }}
				>
					<Text style={{ color: scheme.text }}>{b.name}</Text>
					<Text style={{ color: scheme.textMuted, fontSize: 11 }}>{b.role === 'owner' ? 'Owner' : 'Member'}</Text>
				</Pressable>
			))}

			{creating ? (
				<View style={{ flexDirection: 'row', gap: 6 }}>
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
							setName('');
							setCreating(false);
						}}
						style={{ paddingHorizontal: 16, justifyContent: 'center', borderRadius: 10, backgroundColor: Palette.brand }}
					>
						<Text style={{ color: '#fff', fontWeight: '700' }}>Create</Text>
					</Pressable>
				</View>
			) : (
				<Pressable onPress={() => setCreating(true)} style={{ padding: 10, borderRadius: 10, borderWidth: 1, borderColor: scheme.border, borderStyle: 'dashed' }}>
					<Text style={{ color: scheme.textMuted, textAlign: 'center' }}>+ New budget</Text>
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
				<View key={invite.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: scheme.border }}>
					<Text style={{ color: scheme.text, fontSize: 13 }}>{invite.budgetName ?? 'A budget'}</Text>
					<View style={{ flexDirection: 'row', gap: 8 }}>
						<Pressable
							onPress={async () => {
								const result = await syncApi.acceptInvite(invite.id);
								await refreshBudgets();
								await refreshInvites();
								setActiveBudgetId(result.budgetId);
							}}
							style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: Palette.brand }}
						>
							<Text style={{ color: '#fff', fontSize: 12 }}>Accept</Text>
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

function OwnerActions() {
	const { scheme } = useAppTheme();
	const { activeBudget, setActiveBudgetId, refreshBudgets } = useBudgetSession();
	const [inviteEmail, setInviteEmail] = useState('');
	const [members, setMembers] = useState<syncApi.BudgetMember[]>([]);

	useEffect(() => {
		if (activeBudget?.role !== 'owner') return;
		syncApi.listMembers(activeBudget.id).then(({ members: list }) => setMembers(list));
	}, [activeBudget]);

	if (!activeBudget || activeBudget.role !== 'owner') return null;

	const handleInvite = async () => {
		if (!inviteEmail.trim()) return;
		try {
			await syncApi.createInvite(activeBudget.id, inviteEmail.trim());
			Alert.alert('Invite sent', `Invite sent to ${inviteEmail.trim()}.`);
			setInviteEmail('');
		} catch (err) {
			Alert.alert('Could not send invite', err instanceof Error ? err.message : undefined);
		}
	};

	const handleDeleteBudget = () => {
		Alert.alert(
			'Delete this budget?',
			'This permanently removes all its transactions, categories, and goals for every member.',
			[
				{ text: 'Cancel', style: 'cancel' },
				{
					text: 'Delete',
					style: 'destructive',
					onPress: async () => {
						await syncApi.deleteBudget(activeBudget.id);
						setActiveBudgetId(null);
						await refreshBudgets();
					},
				},
			],
		);
	};

	return (
		<View style={{ gap: 10 }}>
			<Text style={{ fontSize: 13, fontWeight: '700', color: scheme.text }}>Members</Text>
			{members.map((m) => (
				<View key={m.userId} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
					<Text style={{ color: scheme.text, fontSize: 13 }}>{m.role === 'owner' ? 'Owner' : 'Member'}</Text>
					{m.role !== 'owner' && (
						<Pressable
							onPress={async () => {
								await syncApi.removeMember(activeBudget.id, m.userId);
								setMembers((prev) => prev.filter((x) => x.userId !== m.userId));
							}}
						>
							<Text style={{ color: Palette.spent, fontSize: 12 }}>Remove</Text>
						</Pressable>
					)}
				</View>
			))}

			<View style={{ flexDirection: 'row', gap: 6 }}>
				<TextInput
					value={inviteEmail}
					onChangeText={setInviteEmail}
					placeholder="Invite by email"
					placeholderTextColor={scheme.textMuted}
					autoCapitalize="none"
					keyboardType="email-address"
					style={{ flex: 1, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: scheme.border, backgroundColor: scheme.surface, color: scheme.text }}
				/>
				<Pressable onPress={handleInvite} style={{ paddingHorizontal: 16, justifyContent: 'center', borderRadius: 10, backgroundColor: Palette.brand }}>
					<Text style={{ color: '#fff', fontWeight: '700' }}>Invite</Text>
				</Pressable>
			</View>

			<Pressable onPress={handleDeleteBudget}>
				<Text style={{ color: Palette.spent, fontSize: 13 }}>Delete this budget</Text>
			</Pressable>
		</View>
	);
}
