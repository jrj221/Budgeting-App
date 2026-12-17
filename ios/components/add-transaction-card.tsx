import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import type { StyleProp, TextStyle } from "react-native";
import { type RefObject } from "react";
import {
	InputAccessoryView,
	Keyboard,
	Platform,
	Pressable,
	Text,
	TextInput,
	View,
} from "react-native";

import {
	formatDateLabel,
	formatRepeatSummary,
	MODE_LABELS,
	REPEAT_PERIOD_LABELS,
	RepeatConfig,
	RepeatEndMode,
	RepeatPeriod,
	submitButtonLabel,
	Transaction,
	TransactionMode,
} from "@/components/add-transaction-card.presenter";
import { styles } from "@/components/add-transaction-card.styles";
import { AmountInput } from "@/components/amount-input";
import { AnimatedCollapse } from "@/components/animated-collapse";
import { InlineCalendar } from "@/components/inline-calendar";
import { TogglePill } from "@/components/toggle-pill";
import { ModeColors, Palette } from "@/constants/colors";
import { useCategoryPick } from "@/contexts/category-pick-context";
import { useAppTheme } from "@/contexts/theme-context";
import { useAddTransactionCard } from "@/hooks/use-add-transaction-card";

export type AddTransactionCardSectionRefs = {
	modeToggle?: RefObject<View | null>;
	amount?: RefObject<View | null>;
	title?: RefObject<View | null>;
	date?: RefObject<View | null>;
	category?: RefObject<View | null>;
	repeat?: RefObject<View | null>;
	submit?: RefObject<View | null>;
};

export type AddTransactionCardProps = {
	onSubmit?: (transactions: Transaction[]) => void;
	sectionRefs?: AddTransactionCardSectionRefs;
};

const NUMPAD_ACCESSORY_ID = "number-pad-done";

export function AddTransactionCard({ onSubmit, sectionRefs }: AddTransactionCardProps) {
	const presenter = useAddTransactionCard({ onSubmit });
	const { scheme } = useAppTheme();

	// The category is chosen on its own screen; the result comes back through this context.
	const router = useRouter();
	const categoryPick = useCategoryPick();
	const { selectCategory } = presenter;
	useFocusEffect(
		useCallback(() => {
			const r = categoryPick.take();
			if (r) selectCategory(r.id);
		}, [categoryPick, selectCategory]),
	);

	return (
		<View style={[styles.card, { backgroundColor: scheme.cardBackground }]}>
			<View ref={sectionRefs?.modeToggle} collapsable={false}>
				<ModeToggle mode={presenter.draft.mode} onChange={presenter.setMode} />
			</View>

			<View ref={sectionRefs?.amount} collapsable={false}>
				<AmountInput
					digits={presenter.draft.amountDigits}
					onChangeDigits={presenter.setAmountFromInput}
					accessoryViewId={NUMPAD_ACCESSORY_ID}
					wrapStyle={styles.amountWrap}
					textStyle={[styles.amount, { color: scheme.text }]}
					placeholderStyle={styles.amountMuted}
				/>
			</View>

			<View ref={sectionRefs?.title} collapsable={false}>
				<TextInput
					style={[
						styles.titleInput,
						{ backgroundColor: scheme.surface, color: scheme.text },
						presenter.titleError && styles.titleInputError,
					]}
					placeholder="What's it for?"
					placeholderTextColor={scheme.textMuted}
					value={presenter.draft.title}
					onChangeText={presenter.setTitle}
					returnKeyType="done"
				/>
				{presenter.titleError && (
					<Text style={styles.titleErrorHint}>Please give this transaction a name.</Text>
				)}
			</View>

			<View ref={sectionRefs?.date} collapsable={false}>
				<Pressable
					style={[styles.row, { backgroundColor: scheme.surface }]}
					onPress={() => {
						Keyboard.dismiss();
						presenter.toggleDatePicker();
					}}
				>
					<View style={styles.rowLeft}>
						<Ionicons name="calendar-outline" size={20} color={scheme.text} />
						<Text style={[styles.rowLabel, { color: scheme.text }]}>Date</Text>
					</View>
					<View style={styles.rowRight}>
						<Text style={[styles.rowValue, { color: scheme.text }]}>
							{formatDateLabel(presenter.draft.date)}
						</Text>
						<Ionicons
							name={presenter.isDatePickerOpen ? "chevron-up" : "chevron-down"}
							size={18}
							color={scheme.textMuted}
						/>
					</View>
				</Pressable>
				<AnimatedCollapse expanded={presenter.isDatePickerOpen}>
					<View style={{ paddingTop: 8 }}>
						<InlineCalendar value={presenter.draft.date} onChange={presenter.setDate} />
					</View>
				</AnimatedCollapse>
			</View>

			{presenter.draft.mode === "spent" && (
				<View ref={sectionRefs?.category} collapsable={false}>
					<Pressable
						style={[styles.row, { backgroundColor: scheme.surface }]}
						onPress={() => {
							Keyboard.dismiss();
							categoryPick.begin(presenter.draft.categoryId);
							router.push("/select-category" as never);
						}}
					>
						<View style={styles.rowLeft}>
							<Ionicons name="pricetag-outline" size={20} color={scheme.text} />
							<Text style={[styles.rowLabel, { color: scheme.text }]}>Category</Text>
						</View>
						<View style={styles.rowRight}>
							<Text
								style={[
									styles.rowValue,
									{ color: scheme.text },
									!presenter.selectedCategory && styles.rowValueMuted,
								]}
							>
								{presenter.selectedCategory?.name ?? "None"}
							</Text>
							<Ionicons name="chevron-forward" size={18} color={scheme.textMuted} />
						</View>
					</Pressable>
				</View>
			)}

			<View ref={sectionRefs?.repeat} collapsable={false}>
				<Pressable
					style={[styles.row, { backgroundColor: scheme.surface }]}
					onPress={() => {
						Keyboard.dismiss();
						presenter.setRepeatEnabled(!presenter.repeat.enabled);
					}}
				>
					<View style={styles.rowLeft}>
						<Ionicons name="repeat" size={20} color={scheme.text} />
						<Text style={[styles.rowLabel, { color: scheme.text }]}>Repeat</Text>
					</View>
					<View style={styles.rowRight}>
						{presenter.repeat.enabled && (
							<Text style={[styles.rowValue, { color: scheme.textMuted, fontSize: 10, flexShrink: 1 }]} numberOfLines={1}>
								{formatRepeatSummary(presenter.repeat)}
							</Text>
						)}
						<TogglePill value={presenter.repeat.enabled} onValueChange={presenter.setRepeatEnabled} accessibilityLabel="Repeat" />
					</View>
				</Pressable>
				<AnimatedCollapse expanded={presenter.repeat.enabled}>
					<RepeatFields
						repeat={presenter.repeat}
						onSetEvery={presenter.setRepeatEvery}
						onSetPeriod={presenter.setRepeatPeriod}
						onSetEndMode={presenter.setRepeatEndMode}
						onSetEndDate={presenter.setRepeatEndDate}
						onSetCount={presenter.setRepeatCount}
					/>
				</AnimatedCollapse>
			</View>

			<View ref={sectionRefs?.submit} collapsable={false}>
				<Pressable
					style={[styles.submit, !presenter.canSubmit && styles.submitDisabled]}
					onPress={presenter.submit}
					disabled={!presenter.canSubmit}
				>
					<Text style={styles.submitText}>{submitButtonLabel(presenter.draft.mode)}</Text>
				</Pressable>
			</View>


			{Platform.OS === "ios" && (
				<InputAccessoryView nativeID={NUMPAD_ACCESSORY_ID}>
					<View
						style={[
							styles.kbAccessory,
							{ backgroundColor: scheme.background, borderTopColor: scheme.border },
						]}
					>
						<Pressable onPress={() => Keyboard.dismiss()} hitSlop={10} style={styles.kbAccessoryBtn}>
							<Ionicons name="checkmark" size={22} color={Palette.brand} />
							<Text style={styles.kbAccessoryText}>Done</Text>
						</Pressable>
					</View>
				</InputAccessoryView>
			)}
		</View>
	);
}

function ModeToggle({ mode, onChange }: { mode: TransactionMode; onChange: (m: TransactionMode) => void }) {
	const { scheme } = useAppTheme();
	const options: TransactionMode[] = ["spent", "earned"];
	return (
		<View style={[styles.toggle, { backgroundColor: scheme.toggleTrack }]}>
			{options.map((m) => {
				const active = mode === m;
				return (
					<Pressable
						key={m}
						style={[
							styles.toggleBtn,
							active && styles.toggleBtnActive,
							active && { backgroundColor: ModeColors[m] },
						]}
						onPress={() => onChange(m)}
					>
						<Text style={[styles.toggleText, active && styles.toggleTextActive]}>{MODE_LABELS[m]}</Text>
					</Pressable>
				);
			})}
		</View>
	);
}

type RepeatFieldsProps = {
	repeat: RepeatConfig;
	onSetEvery: (every: number) => void;
	onSetPeriod: (period: RepeatPeriod) => void;
	onSetEndMode: (mode: RepeatEndMode) => void;
	onSetEndDate: (date: Date) => void;
	onSetCount: (count: number) => void;
};

/** Inline repeat options, shown (animated) under the Repeat row when it is switched on. */
function RepeatFields(props: RepeatFieldsProps) {
	const { scheme } = useAppTheme();
	const periodOptions: RepeatPeriod[] = ["weeks", "months"];
	const endModeOptions: RepeatEndMode[] = ["date", "count", "indefinite"];
	const periodLabel = (p: RepeatPeriod) =>
		props.repeat.every === 1 ? REPEAT_PERIOD_LABELS[p].singular : REPEAT_PERIOD_LABELS[p].plural;

	return (
		<View style={[styles.repeatBody, { paddingTop: 10 }]}>
			<View style={styles.repeatEveryRow}>
				<Text style={[styles.repeatEveryLabel, { color: scheme.text }]}>Every</Text>
				<NumberField
					style={[styles.repeatNumberInput, { backgroundColor: scheme.surface, color: scheme.text }]}
					value={props.repeat.every}
					onCommit={props.onSetEvery}
					maxLength={3}
				/>
				<View style={[styles.periodToggle, { backgroundColor: scheme.toggleTrack }]}>
					{periodOptions.map((p) => {
						const active = props.repeat.period === p;
						return (
							<Pressable
								key={p}
								onPress={() => props.onSetPeriod(p)}
								style={[styles.periodBtn, active && styles.periodBtnActive, active && { backgroundColor: scheme.cardBackground }]}
							>
								<Text
									style={[
										styles.periodText,
										{ color: scheme.textMuted },
										active && [styles.periodTextActive, { color: scheme.text }],
									]}
								>
									{periodLabel(p)}
								</Text>
							</Pressable>
						);
					})}
				</View>
			</View>

			<View style={[styles.endModeToggle, { backgroundColor: scheme.toggleTrack }]}>
				{endModeOptions.map((m) => {
					const active = props.repeat.endMode === m;
					return (
						<Pressable
							key={m}
							onPress={() => props.onSetEndMode(m)}
							style={[styles.endModeBtn, active && styles.endModeBtnActive, active && { backgroundColor: scheme.cardBackground }]}
						>
							<Text
								style={[
									styles.endModeText,
									{ color: scheme.textMuted },
									active && [styles.endModeTextActive, { color: scheme.text }],
								]}
							>
								{m === "date" ? "Until date" : m === "count" ? "After N times" : "Indefinitely"}
							</Text>
						</Pressable>
					);
				})}
			</View>

			{props.repeat.endMode === "date" ? (
				<InlineCalendar value={props.repeat.endDate} onChange={props.onSetEndDate} />
			) : props.repeat.endMode === "count" ? (
				<View style={[styles.row, { backgroundColor: scheme.surface }]}>
					<Text style={[styles.rowLabel, { color: scheme.text }]}>Number of occurrences</Text>
					<NumberField
						style={[styles.repeatNumberInput, { backgroundColor: scheme.surface, color: scheme.text }]}
						value={props.repeat.count}
						onCommit={props.onSetCount}
						maxLength={3}
					/>
				</View>
			) : null}

			<Text style={[styles.repeatSummary, { color: scheme.textMuted }]}>{formatRepeatSummary(props.repeat)}</Text>
		</View>
	);
}

function NumberField({
	value,
	onCommit,
	style,
	maxLength,
}: {
	value: number;
	onCommit: (n: number) => void;
	style?: StyleProp<TextStyle>;
	maxLength?: number;
}) {
	const [draft, setDraft] = useState(String(value));
	useEffect(() => {
		setDraft(String(value));
	}, [value]);
	return (
		<TextInput
			style={style}
			keyboardType="number-pad"
			maxLength={maxLength}
			inputAccessoryViewID={NUMPAD_ACCESSORY_ID}
			value={draft}
			onChangeText={(v) => {
				const cleaned = v.replace(/\D/g, "");
				setDraft(cleaned);
				if (cleaned !== "") {
					const n = parseInt(cleaned, 10);
					if (Number.isFinite(n) && n >= 1) onCommit(n);
				}
			}}
			onBlur={() => {
				const n = parseInt(draft, 10);
				if (draft === "" || !Number.isFinite(n) || n < 1) {
					setDraft("1");
					onCommit(1);
				}
			}}
		/>
	);
}
