import type { BottomTabBarProps } from "expo-router/js-tabs";
import { Animated, Pressable, View } from "react-native";
import { useState, useEffect } from "react";
import { selectionAsync } from "expo-haptics";
import {
  CalendarDays,
  Wallet,
  House,
  NotebookPen,
  LayoutGrid,
  Plus,
} from "lucide-react-native";
import { useSheet } from "../core/session";
import { useColors, useStyle } from "./ui";
import { row, center, Label, shadow } from "./Mobile";
import { useMotion } from "./Visuals";

export const tabs = [
  ["index", "Today", House],
  ["finance", "Finance", Wallet],
  ["planner", "Planner", CalendarDays],
  ["notes", "Notes", NotebookPen],
  ["more", "More", LayoutGrid],
] as const;
export function Dock({
  state,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  const c = useColors(),
    { haptics } = useStyle(),
    motion = useMotion(),
    show = useSheet((s) => s.show);
  const [width, set] = useState(0),
    [position] = useState(() => new Animated.Value(0));
  const unit = width / state.routes.length;
  useEffect(() => {
    const toValue = unit * state.index;
    if (!motion) {
      position.setValue(toValue);
      return;
    }
    const anim = Animated.spring(position, {
      toValue,
      useNativeDriver: true,
      overshootClamping: true,
      speed: 24,
    });
    anim.start();
    return () => anim.stop();
  }, [position, state.index, unit, motion]);
  function touch() {
    if (haptics !== false) void selectionAsync().catch(() => {});
  }
  return (
    <View
      style={{
        backgroundColor: c.bg,
        paddingLeft: insets.left + 8,
        paddingRight: insets.right + 8,
        paddingBottom: insets.bottom + 7,
        paddingTop: 5,
      }}
    >
      <View
        style={{
          ...row,
          ...shadow,
          padding: 6,
          borderRadius: 36,
          backgroundColor: c.paper,
          gap: 4,
          width: "100%",
          alignSelf: "center",
          maxWidth: 680,
        }}
      >
        <View
          style={{ ...row, flex: 1 }}
          onLayout={(e) => set(e.nativeEvent.layout.width)}
        >
          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              bottom: 0,
              width: unit,
              transform: [{ translateX: position }],
              borderRadius: 28,
              backgroundColor: c.accent + "20",
            }}
          />
          {state.routes.map((route, i) => {
            const tab = tabs.find((t) => t[0] === route.name);
            if (!tab) return null;
            const [, title, Icon] = tab,
              selected = state.index === i,
              color = selected ? c.accent : c.sub;
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                accessibilityLabel={title}
                onLongPress={() =>
                  emitter.emit({ type: "tabLongPress", target: route.key })
                }
                onPress={() => {
                  touch();
                  const event = emitter.emit({
                    type: "tabPress",
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!selected && !event.defaultPrevented)
                    navigateToTab(route.key);
                }}
                style={({ pressed }) => ({
                  ...center,
                  flex: 1,
                  minHeight: 54,
                  gap: 3,
                  opacity: pressed ? 0.65 : 1,
                })}
              >
                <Icon
                  color={color}
                  size={21}
                  strokeWidth={selected ? 2.25 : 1.8}
                  fill={selected && i === 0 ? color : "none"}
                />
                <Label
                  color={color}
                  font="Bold"
                  size={unit < 54 ? 10 : 11}
                  lines={1}
                  style={{ maxWidth: "98%" }}
                >
                  {title}
                </Label>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quick add"
          onPress={() => {
            touch();
            show("Choose");
          }}
          style={({ pressed }) => ({
            ...center,
            width: 46,
            height: 46,
            borderRadius: 24,
            backgroundColor: c.ink,
            transform: [{ scale: pressed && motion ? 0.94 : 1 }],
          })}
        >
          <Plus size={25} color={c.paper} />
        </Pressable>
      </View>
    </View>
  );
}
