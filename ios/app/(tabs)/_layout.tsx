import { BottomTabBarButtonProps, Tabs } from "expo-router/js-tabs";
import * as Haptics from "expo-haptics";
import React, { ComponentProps } from "react";
import { ColorValue, Pressable, StyleSheet, View } from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { HapticTab } from "@/components/haptic-tab";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useAppTheme } from "@/contexts/theme-context";

type IconName = ComponentProps<typeof IconSymbol>["name"];

function TabIcon({ color, name }: { color: ColorValue; name: IconName }) {
	return <IconSymbol size={28} name={name} color={color} />;
}

function AddTabButton({ onPress, accessibilityLabel, accessibilityState }: BottomTabBarButtonProps) {
	const { scheme } = useAppTheme();
	return (
		<Pressable
			onPress={(e) => {
				if (process.env.EXPO_OS === "ios") {
					Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
				}
				onPress?.(e);
			}}
			style={styles.addTabOuter}
			accessibilityLabel={accessibilityLabel}
			accessibilityState={accessibilityState}
		>
			<View style={[styles.addTabBtn, { backgroundColor: scheme.lineChart }]}>
				<Ionicons name="add" size={28} color="#fff" />
			</View>
		</Pressable>
	);
}

export default function TabLayout() {
	const { scheme } = useAppTheme();

	return (
		<Tabs
			initialRouteName="overview"
			// Inactive tabs must stay natively detached (the default). With detaching off, react-native-screens
			// hides them with display:none, so they are never laid out until you open them and their
			// content pops in on every tab switch.
			screenOptions={{
				lazy: false,
				freezeOnBlur: false,
				animation: "none",
				tabBarActiveTintColor: scheme.lineChart,
				tabBarInactiveTintColor: scheme.text,
				headerShown: false,
				tabBarButton: HapticTab,
				tabBarStyle: {
					backgroundColor: scheme.toggleTrack,
					borderTopColor: scheme.border,
					borderTopWidth: 2,
				},
			}}
		>
			<Tabs.Screen
				name="overview"
				options={{
					title: "Home",
					tabBarIcon: ({ color }) => <TabIcon color={color} name="house.fill" />,
				}}
			/>
			<Tabs.Screen
				name="goals"
				options={{
					title: "Goals",
					tabBarIcon: ({ color }) => <TabIcon color={color} name="flag.fill" />,
				}}
			/>
			<Tabs.Screen
				name="index"
				options={{
					title: "Add",
					tabBarButton: AddTabButton,
				}}
			/>
			<Tabs.Screen
				name="history"
				options={{
					title: "History",
					tabBarIcon: ({ color }) => <TabIcon color={color} name="clock.fill" />,
				}}
			/>
			<Tabs.Screen
				name="settings"
				options={{
					title: "Settings",
					tabBarIcon: ({ color }) => <TabIcon color={color} name="gearshape.fill" />,
				}}
			/>
		</Tabs>
	);
}

const styles = StyleSheet.create({
	addTabOuter: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
	},
	addTabBtn: {
		width: 54,
		height: 54,
		borderRadius: 27,
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 16,
		shadowColor: "#000",
		shadowOpacity: 0.22,
		shadowOffset: { width: 0, height: 4 },
		shadowRadius: 8,
		elevation: 6,
	},
});
