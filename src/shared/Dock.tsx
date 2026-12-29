import { Lake, frost } from "./Lake";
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

type TabTuple = (typeof tabs)[number];

function DockTab({
  title,
  Icon,
  filled,
  selected,
  compactLabel,
  motion,
  onPress,
  onLongPress,
}: {
  title: string;
  Icon: TabTuple[2];
  filled: boolean;
  selected: boolean;
  compactLabel: boolean;
  motion: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const c = useColors();
  const [pressScale] = useState(() => new Animated.Value(1));
  const [activeAnim] = useState(() => new Animated.Value(selected ? 1 : 0));

  useEffect(() => {
    const target = selected ? 1 : 0;
    if (!motion) {
      activeAnim.setValue(target);
      return;
    }
    const anim = Animated.spring(activeAnim, {
      toValue: target,
      useNativeDriver: true,
      speed: 26,
      bounciness: 6,
    });
    anim.start();
    return () => anim.stop();
  }, [activeAnim, selected, motion]);

  function bounce(toValue: number) {
    if (!motion) {
      pressScale.setValue(1);
      return;
    }
    Animated.spring(pressScale, {
      toValue,
      useNativeDriver: true,
      speed: 36,
      bounciness: 4,
    }).start();
  }

  const color = selected ? c.accent : c.sub;
  const iconTranslateY = activeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -1.5],
  });
  const iconScale = activeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.07],
  });

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={title}
      onPressIn={() => bounce(0.93)}
      onPressOut={() => bounce(1)}
      onLongPress={onLongPress}
      onPress={onPress}
      style={{
        ...center,
        flex: 1,
        minHeight: 54,
      }}
    >
      <Animated.View
        style={{
          ...center,
          gap: 3,
          paddingBottom: 3,
          transform: [{ scale: pressScale }],
        }}
      >
        <Animated.View
          style={{
            transform: [{ translateY: iconTranslateY }, { scale: iconScale }],
          }}
        >
          <Icon
            color={color}
            size={20}
            strokeWidth={selected ? 2.25 : 1.75}
            fill={selected && filled ? color + "26" : "none"}
          />
        </Animated.View>
        <Label
          color={color}
          font={selected ? "Bold" : "Sans"}
          size={compactLabel ? 10 : 11}
          lines={1}
          style={{ maxWidth: "98%" }}
        >
          {title}
        </Label>
      </Animated.View>
    </Pressable>
  );
}

export function Dock({
  state,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  const c = useColors(),
    { haptics } = useStyle(),
    motion = useMotion(),
    show = useSheet((s) => s.show),
    chooseOpen = useSheet((s) => s.mode === "Choose");
  const [width, set] = useState(0),
    [position] = useState(() => new Animated.Value(0)),
    [fabScale] = useState(() => new Animated.Value(1)),
    [fabSpin] = useState(() => new Animated.Value(chooseOpen ? 1 : 0));
  const unit = state.routes.length ? width / state.routes.length : 0;

  useEffect(() => {
    const toValue = unit * state.index;
    if (!motion) {
      position.setValue(toValue);
      return;
    }
    const anim = Animated.spring(position, {
      toValue,
      useNativeDriver: true,
      speed: 26,
      bounciness: 5,
    });
    anim.start();
    return () => anim.stop();
  }, [position, state.index, unit, motion]);

  useEffect(() => {
    const toValue = chooseOpen ? 1 : 0;
    if (!motion) {
      fabSpin.setValue(toValue);
      return;
    }
    const anim = Animated.spring(fabSpin, {
      toValue,
      useNativeDriver: true,
      speed: 24,
      bounciness: 6,
    });
    anim.start();
    return () => anim.stop();
  }, [fabSpin, chooseOpen, motion]);

  function touch() {
    if (haptics !== false) void selectionAsync().catch(() => {});
  }

  function bounceFab(toValue: number) {
    if (!motion) {
      fabScale.setValue(1);
      return;
    }
    Animated.spring(fabScale, {
      toValue,
      useNativeDriver: true,
      speed: 36,
      bounciness: 4,
    }).start();
  }

  const plusRotate = fabSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "45deg"],
  });

  return (
    <View
      style={{
        backgroundColor: c.bg,
        paddingLeft: insets.left + 10,
        paddingRight: insets.right + 10,
        paddingBottom: insets.bottom + 8,
        paddingTop: 6,
      }}
    >
      <Lake night={c.night} soft vivid />
      <View
        style={{
          ...row,
          gap: 8,
          width: "100%",
          alignSelf: "center",
          maxWidth: 680,
        }}
      >
        <View
          style={{
            ...row,
            ...shadow,
            flex: 1,
            padding: 4,
            ...frost(c.night),
            borderRadius: 36,
          }}
        >
          <View
            style={{ ...row, flex: 1 }}
            onLayout={(e) => set(e.nativeEvent.layout.width)}
          >
            {unit > 0 && (
              <Animated.View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: unit,
                  transform: [{ translateX: position }],
                  borderRadius: 27,
                  backgroundColor: c.accent + "18",
                  borderWidth: 1,
                  borderColor: c.accent + "30",
                  alignItems: "center",
                  justifyContent: "flex-end",
                  paddingBottom: 4,
                }}
              >
                <View
                  style={{
                    width: 16,
                    height: 2.5,
                    borderRadius: 2,
                    backgroundColor: c.accent,
                  }}
                />
              </Animated.View>
            )}
            {state.routes.map((route, i) => {
              const tab = tabs.find((t) => t[0] === route.name);
              if (!tab) return null;
              const [, title, Icon] = tab,
                selected = state.index === i;
              return (
                <DockTab
                  key={route.key}
                  title={title}
                  Icon={Icon}
                  filled={i === 0}
                  selected={selected}
                  compactLabel={unit > 0 && unit < 56}
                  motion={motion}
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
                />
              );
            })}
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quick add"
          accessibilityState={{ expanded: chooseOpen }}
          onPressIn={() => bounceFab(0.92)}
          onPressOut={() => bounceFab(1)}
          onPress={() => {
            touch();
            show(chooseOpen ? null : "Choose");
          }}
        >
          <Animated.View
            style={{
              ...center,
              ...shadow,
              width: 56,
              height: 56,

              ...frost(c.night),
              borderRadius: 28,
              ...(chooseOpen ? { backgroundColor: c.accent } : {}),
              transform: [{ scale: fabScale }],
            }}
          >
            <Animated.View style={{ transform: [{ rotate: plusRotate }] }}>
              <Plus
                size={25}
                color={chooseOpen ? c.paper : c.accent}
                strokeWidth={2.2}
              />
            </Animated.View>
          </Animated.View>
        </Pressable>
      </View>
    </View>
  );
}
