import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { useColors, useStyle } from "./ui";
import { center, Label, row } from "./Mobile";

export function useMotion() {
  const { motion } = useStyle(),
    [reduce, set] = useState(true);
  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (live) set(v);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", set);
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  return motion !== "Reduced" && !reduce;
}
export function Reveal({
  children,
  identity,
}: {
  children: ReactNode;
  identity: string;
}) {
  const motion = useMotion(),
    [value] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!motion) {
      value.setValue(1);
      return;
    }
    value.setValue(0);
    const animation = Animated.timing(value, {
      toValue: 1,
      duration: 340,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [motion, value, identity]);
  return (
    <Animated.View
      style={{
        opacity: value.interpolate({
          inputRange: [0, 1],
          outputRange: [0.4, 1],
        }),
        transform: [
          {
            scaleY: value.interpolate({
              inputRange: [0, 1],
              outputRange: [0.88, 1],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}
export function Ring({
  slices,
  children,
  size = 112,
}: {
  slices: { length: number; start: number; color: string }[];
  children?: ReactNode;
  size?: number;
}) {
  const c = useColors();
  return (
    <Reveal identity={slices.map((s) => s.length).join(",")}>
      <View style={{ ...center, width: size, height: size }}>
        <Svg width={size} height={size} viewBox="0 0 120 120">
          <Circle
            cx={60}
            cy={60}
            r={51}
            fill="none"
            stroke={c.line}
            strokeWidth={14}
          />
          {slices.map(
            (s, i) =>
              s.length > 0 && (
                <Circle
                  key={i}
                  cx={60}
                  cy={60}
                  r={51}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={14}
                  strokeDasharray={[
                    Math.min(100, s.length) * 1.02 * Math.PI,
                    102 * Math.PI,
                  ]}
                  transform={`rotate(${s.start * 3.6 - 90} 60 60)`}
                />
              ),
          )}
        </Svg>
        <View style={{ position: "absolute", width: size * 0.67, ...center }}>
          {children}
        </View>
      </View>
    </Reveal>
  );
}
export function Trend({
  values,
  area = false,
  color,
  label,
}: {
  values: number[];
  area?: boolean;
  color: string;
  label: string;
}) {
  const id = "curve" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const max = Math.max(0, ...values) || 1,
    unit = 300 / Math.max(values.length, 1);
  const points = values.map(
    (n, i) =>
      [
        area ? (i * 300) / Math.max(1, values.length - 1) : unit * i,
        60 - (56 * n) / max,
      ] as const,
  );
  const path = points
    .map(([x, y], i) => (i ? "L" : "M") + x + " " + y)
    .join("");
  return (
    <Reveal identity={values.join(",")}>
      <View accessible accessibilityLabel={label} style={{ height: 66 }}>
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 300 66"
          preserveAspectRatio="none"
        >
          <Defs>
            <LinearGradient id={id} x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={color} stopOpacity={0.52} />
              <Stop offset="100%" stopColor={color} stopOpacity={0.03} />
            </LinearGradient>
          </Defs>
          <Path d="M0 61H300" stroke={color} opacity={0.35} />
          {area && points.length > 1 ? (
            <>
              <Path d={path + "L300 61H0Z"} fill={`url(#${id})`} />
              <Path
                d={path}
                stroke={color}
                strokeWidth={2.5}
                strokeLinejoin="round"
                fill="none"
              />
            </>
          ) : (
            points.map(([x, y], i) => (
              <Rect
                key={i}
                x={x + unit * 0.22}
                y={y}
                width={unit * 0.56}
                height={60 - y}
                rx={3}
                fill={color}
              />
            ))
          )}
        </Svg>
      </View>
    </Reveal>
  );
}
export const tones = ["#58392f", "#294b44", "#483952", "#2b465d", "#783c2c"];
export function Silk({
  tone = 0,
  children,
}: {
  tone?: number;
  children: ReactNode;
}) {
  const id = "silk" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <View
      style={{
        backgroundColor: tones[tone],
        borderRadius: 23,
        overflow: "hidden",
        padding: 18,
        gap: 6,
        flexGrow: 1,
      }}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 340 170"
          preserveAspectRatio="none"
        >
          <Defs>
            <RadialGradient id={id} cx="86%" cy="6%" r="82%">
              <Stop offset="0%" stopColor="#ffdb9a" stopOpacity={0.36} />
              <Stop offset="100%" stopColor="#cd7963" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={id + "b"} cx="12%" cy="89%" r="70%">
              <Stop offset="0%" stopColor="#241521" stopOpacity={0.52} />
              <Stop offset="100%" stopColor="#211612" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width={340} height={170} fill={`url(#${id})`} />
          <Rect width={340} height={170} fill={`url(#${id}b)`} />
          {Array.from({ length: 8 }, (_, i) => (
            <Path
              key={i}
              d={`M${160 + i * 10} 190 Q${335 - i * 12} 80 360 ${32 + i * 8}`}
              stroke="#ffe6c4"
              opacity={0.18}
              fill="none"
              strokeWidth={0.8}
            />
          ))}
        </Svg>
      </View>
      {children}
    </View>
  );
}
export function Deck({ pages, label }: { pages: ReactNode[]; label: string }) {
  const [width, measure] = useState(0),
    [index, set] = useState(0),
    ref = useRef<React.ComponentRef<typeof ScrollView>>(null),
    c = useColors(),
    motion = useMotion();
  const active = Math.min(index, pages.length - 1);
  useEffect(() => {
    ref.current?.scrollTo({ x: active * width, animated: false });
  }, [width, active]);
  function go(i: number) {
    ref.current?.scrollTo({ x: i * width, animated: motion });
    if (!motion) set(i);
  }
  return (
    <View onLayout={(e) => measure(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <ScrollView
          horizontal
          pagingEnabled
          nestedScrollEnabled
          ref={ref}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) =>
            set(
              Math.max(
                0,
                Math.min(
                  pages.length - 1,
                  Math.round(e.nativeEvent.contentOffset.x / width),
                ),
              ),
            )
          }
        >
          {pages.map((page, i) => (
            <View
              key={i}
              accessibilityElementsHidden={i !== active}
              importantForAccessibility={
                i === active ? "auto" : "no-hide-descendants"
              }
              style={{ width }}
            >
              {page}
            </View>
          ))}
        </ScrollView>
      )}
      {pages.length > 1 && (
        <View style={{ ...row, justifyContent: "center", gap: 6 }}>
          {([-1, 1] as const).map((dir) => {
            const Icon = dir === 1 ? ChevronRight : ChevronLeft;
            const disabled = active + dir < 0 || active + dir >= pages.length;
            return (
              <View key={dir} style={row}>
                {dir === 1 &&
                  (pages.length <= 7 ? (
                    <View
                      accessible
                      accessibilityLabel={`${active + 1} of ${pages.length}`}
                      style={{ ...row, gap: 5 }}
                    >
                      {pages.map((_, i) => (
                        <View
                          key={i}
                          style={{
                            height: 6,
                            width: i === active ? 19 : 6,
                            borderRadius: 4,
                            backgroundColor: i === active ? c.accent : c.line,
                          }}
                        />
                      ))}
                    </View>
                  ) : (
                    <Label>
                      {active + 1} / {pages.length}
                    </Label>
                  ))}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    (dir === 1 ? "Next " : "Previous ") + label
                  }
                  disabled={disabled}
                  onPress={() => go(active + dir)}
                  style={{ ...center, width: 44, height: 44 }}
                >
                  <Icon size={18} color={disabled ? c.line : c.ink} />
                </Pressable>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}
export function Insight({
  title,
  metric,
  detail,
  tone,
  children,
}: {
  title: string;
  metric: string;
  detail: string;
  tone: number;
  children: ReactNode;
}) {
  return (
    <Silk tone={tone}>
      <Label font="Bold" size={13} color="#fff1d9">
        {title}
      </Label>
      <Label font="Serif" size={34} color="#fffaf2" lines={1}>
        {metric}
      </Label>
      <Label color="#fff1d9" size={13}>
        {detail}
      </Label>
      {children}
    </Silk>
  );
}
