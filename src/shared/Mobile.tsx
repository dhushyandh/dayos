import { frost } from "./Lake";
import { type ReactNode } from "react";
import { View, Pressable, Text, type TextStyle } from "react-native";
import { Menu, Search, Ellipsis } from "lucide-react-native";
import { useSheet } from "../core/session";
import { useColors } from "./ui";
export const row = { flexDirection: "row", alignItems: "center" } as const;
export const shadow = {
  shadowColor: "#132C55",
  shadowOpacity: 0.09,
  shadowOffset: { width: 0, height: 2 },
  shadowRadius: 5,
  elevation: 2,
};
export const center = {
  alignItems: "center",
  justifyContent: "center",
} as const;
export function Label({
  children,
  size = 12,
  color,
  font = "Sans",
  lines,
  style,
}: {
  children: ReactNode;
  size?: number;
  color?: string;
  font?: "Serif" | "Sans" | "Bold";
  lines?: number;
  style?: TextStyle;
}) {
  const c = useColors();
  return (
    <Text
      numberOfLines={lines}
      adjustsFontSizeToFit={lines === 1}
      style={[
        { fontSize: size, color: color ?? c.ink, fontFamily: font },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
export function Card({ children }: { children: ReactNode }) {
  const c = useColors();
  return (
    <View
      style={{
        ...shadow,
        padding: 15,
        ...frost(c.night),
        gap: 11,
      }}
    >
      {children}
    </View>
  );
}
export function MobileHeader({
  onMenu,
  onSearch,
}: {
  onMenu?: () => void;
  onSearch?: () => void;
}) {
  const show = useSheet((s) => s.show),
    c = useColors();
  const hit = { ...center, width: 44, minHeight: 46 };
  return (
    <View>
      <View style={{ ...row, ...frost(c.night), paddingHorizontal: 6, gap: 3 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Explore DayOS"
          style={hit}
          onPress={onMenu ?? (() => show("Explore"))}
        >
          <Menu size={23} color={c.ink} />
        </Pressable>
        <Label size={28} font="Serif" style={{ flex: 1 }} lines={1}>
          DayOS
        </Label>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search"
          style={hit}
          onPress={onSearch ?? (() => show("Search"))}
        >
          <Search size={23} color={c.ink} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="More actions"
          style={hit}
          onPress={() => show("Choose")}
        >
          <Ellipsis size={25} color={c.ink} />
        </Pressable>
      </View>
    </View>
  );
}
