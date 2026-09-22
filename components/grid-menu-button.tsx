import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, StyleSheet } from "react-native";

import { useAppTheme } from "@/contexts/theme-context";

export function GridMenuButton() {
	const { scheme } = useAppTheme();

	return (
		<Pressable
			onPress={() => router.push("/grid-menu" as never)}
			hitSlop={10}
			style={[styles.btn, { backgroundColor: scheme.surface, borderColor: scheme.border }]}
			accessibilityLabel="Menu"
			accessibilityRole="button"
		>
			<Ionicons name="grid" size={16} color={scheme.textMuted} />
		</Pressable>
	);
}

const styles = StyleSheet.create({
	btn: {
		width: 28,
		height: 28,
		borderRadius: 14,
		borderWidth: 1,
		alignItems: "center",
		justifyContent: "center",
	},
});
