import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { Palette } from "@/constants/colors";
import type { ColorScheme } from "@/constants/colors";

export type PasswordRule = {
	label: string;
	test: (password: string) => boolean;
};

export const PASSWORD_RULES: PasswordRule[] = [
	{ label: "At least 8 characters", test: (p) => p.length >= 8 },
	{ label: "One uppercase letter", test: (p) => /[A-Z]/.test(p) },
	{ label: "One lowercase letter", test: (p) => /[a-z]/.test(p) },
	{ label: "One number", test: (p) => /[0-9]/.test(p) },
];

export function passwordMeetsRequirements(password: string): boolean {
	return PASSWORD_RULES.every((rule) => rule.test(password));
}

export function PasswordInput({
	value,
	onChange,
	showChecklist,
	scheme,
}: {
	value: string;
	onChange: (v: string) => void;
	showChecklist?: boolean;
	scheme: ColorScheme;
}) {
	const [visible, setVisible] = useState(false);

	return (
		<View style={{ gap: 8 }}>
			<View style={{ position: "relative", justifyContent: "center" }}>
				<TextInput
					placeholder="Password"
					placeholderTextColor={scheme.textMuted}
					value={value}
					onChangeText={onChange}
					secureTextEntry={!visible}
					autoCapitalize="none"
					autoCorrect={false}
					style={{
						padding: 12,
						paddingRight: 44,
						borderRadius: 10,
						borderWidth: 1,
						borderColor: scheme.border,
						backgroundColor: scheme.surface,
						color: scheme.text,
					}}
				/>
				<Pressable
					onPress={() => setVisible((v) => !v)}
					hitSlop={10}
					accessibilityLabel={visible ? "Hide password" : "Show password"}
					style={{ position: "absolute", right: 10 }}
				>
					<Ionicons name={visible ? "eye-off-outline" : "eye-outline"} size={20} color={scheme.textMuted} />
				</Pressable>
			</View>

			{showChecklist && (
				<View style={{ gap: 4 }}>
					{PASSWORD_RULES.map((rule) => {
						const met = rule.test(value);
						return (
							<View key={rule.label} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
								<View
									style={{
										width: 14,
										height: 14,
										borderRadius: 7,
										borderWidth: 1.5,
										borderColor: met ? Palette.earned : scheme.border,
										backgroundColor: met ? Palette.earned : "transparent",
										alignItems: "center",
										justifyContent: "center",
									}}
								>
									{met && <Ionicons name="checkmark" size={10} color="#fff" />}
								</View>
								<Text style={{ fontSize: 12, color: met ? Palette.earned : scheme.textMuted }}>{rule.label}</Text>
							</View>
						);
					})}
				</View>
			)}
		</View>
	);
}
