import { Pressable, View } from "react-native";
import Svg, { G, Path, Rect, Text as Caption } from "react-native-svg";
import type { Activity } from "../core/spending";
import { Label, row, center } from "./Mobile";
import { useColors, useStyle } from "./ui";
import { Reveal } from "./Visuals";

export function DayGrid({
  cells,
  flat,
  selected,
  choose,
  today,
}: {
  cells: Activity["cells"];
  flat: boolean;
  selected: number;
  choose: (i: number) => void;
  today: string;
}) {
  const c = useColors(),
    monday = useStyle().first_day === "Monday",
    labels = monday ? "MTWTFSS" : "SMTWTFS";
  const rows = Math.ceil((cells.at(-1)!.slot + 1) / 7);
  const height = flat ? 24 + rows * 42 : 166 + rows * 12;
  return (
    <Reveal identity={String(flat) + cells[0]?.day}>
      <View
        style={{ aspectRatio: 308 / height, width: "100%" }}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        <Svg width="100%" height="100%" viewBox={`0 0 308 ${height}`}>
          {[...labels].map((d, i) => (
            <Caption
              key={i}
              x={flat ? 22 + i * 44 : 159 + i * 23}
              y={flat ? 15 : 12 + i * 12}
              fontSize={11}
              fill={c.sub}
              textAnchor="middle"
            >
              {d}
            </Caption>
          ))}
          {cells.map((cell, i) => {
            const col = cell.slot % 7,
              r = Math.floor(cell.slot / 7),
              x = flat ? 22 + 44 * col : 143 + (col - r) * 23,
              y = flat ? 44 + r * 42 : 76 + (col + r) * 12;
            const v = cell.intensity,
              high = cell.gross > 0n,
              h = high ? 6 + Math.sqrt(v) * 40 : 2;
            const shade = high
              ? v > 0.65
                ? "#9F422B"
                : v > 0.3
                  ? "#C26440"
                  : v > 0.1
                    ? "#DC9269"
                    : "#EBC7A2"
              : cell.day > today
                ? c.bg
                : c.muted;
            const edge = selected === i ? c.ink : c.line;
            return (
              <G
                key={cell.day}
                onPress={() => choose(i)}
                transform={`translate(${x} ${y})`}
              >
                {flat ? (
                  <Rect
                    x={-20}
                    y={-19}
                    width={40}
                    height={38}
                    rx={10}
                    fill={shade}
                    stroke={edge}
                    strokeWidth={selected === i ? 2.4 : 0.6}
                  />
                ) : (
                  <>
                    <Path
                      d={`M-22 ${-h}l22 11v${h}l-22 -11Z`}
                      fill={high ? "#9F5035" : c.line}
                    />
                    <Path
                      d={`M22 ${-h}l-22 11v${h}l22 -11Z`}
                      fill={high ? "#793D2B" : c.line}
                    />
                    <Path
                      d={`M-22 ${-h}l22 -11 22 11 -22 11Z`}
                      fill={shade}
                      stroke={edge}
                      strokeWidth={selected === i ? 2 : 0.6}
                    />
                  </>
                )}
                <Caption
                  x={0}
                  y={flat ? 5 : 4 - h}
                  fontSize={flat ? 14 : 10}
                  fontWeight="bold"
                  textAnchor="middle"
                  fill={high ? (v > 0.3 ? "#fff" : "#432419") : c.ink}
                >
                  {i + 1}
                </Caption>
              </G>
            );
          })}
        </Svg>
      </View>
    </Reveal>
  );
}
export function Segments({
  choices,
  index,
  select,
}: {
  choices: string[];
  index: number;
  select: (i: number) => void;
}) {
  const c = useColors();
  return (
    <View
      style={{
        ...row,
        backgroundColor: c.muted,
        borderRadius: 24,
        flexWrap: "wrap",
      }}
    >
      {choices.map((s, i) => (
        <Pressable
          key={s}
          accessibilityRole="button"
          accessibilityState={{ selected: index === i }}
          onPress={() => select(i)}
          style={{
            ...center,
            minHeight: 44,
            paddingHorizontal: 14,
            borderRadius: 24,
            backgroundColor: index === i ? c.ink : undefined,
          }}
        >
          <Label color={index === i ? c.bg : c.ink} font="Bold">
            {s}
          </Label>
        </Pressable>
      ))}
    </View>
  );
}
