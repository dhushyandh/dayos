import { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { displayDate, monthCells } from "../core/dateInput";
import { dateValid, shift } from "../core/ledger";
import { localDay } from "../core/session";
import type { useColors } from "./ui";

export function CalendarPicker({
  value,
  choose,
  monday,
  c,
}: {
  value: string;
  choose: (day: string) => void;
  monday: boolean;
  c: ReturnType<typeof useColors>;
}) {
  const today = localDay(new Date());
  const [month, move] = useState(() =>
    (dateValid(value) ? value : today).slice(0, 7),
  );
  const weeks = monday
    ? ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]
    : ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  const heading = new Date(month + "-01T12:00:00Z").toLocaleDateString(
    "en-IN",
    { month: "long", year: "numeric", timeZone: "UTC" },
  );
  const arrow = (next: boolean) => {
    const Icon = next ? ChevronRight : ChevronLeft;
    const disabled = next ? month >= "9999-12" : month <= "0001-01";
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={next ? "Next month" : "Previous month"}
        disabled={disabled}
        onPress={() => move(shift(month, next ? 1 : -1))}
        style={({ pressed }) => ({
          width: 44,
          minHeight: 44,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 14,
          backgroundColor: pressed ? c.muted : "transparent",
          opacity: disabled ? 0.4 : 1,
        })}
      >
        <Icon size={19} color={c.accent} />
      </Pressable>
    );
  };
  return (
    <View
      style={{
        backgroundColor: c.paper,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: c.line,
        padding: 5,
        gap: 5,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {arrow(false)}
        <Text
          accessibilityRole="header"
          style={{
            fontFamily: "Serif",
            fontSize: 20,
            color: c.ink,
            textAlign: "center",
            flex: 1,
          }}
        >
          {heading}
        </Text>
        {arrow(true)}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {weeks.map((w) => (
          <Text
            key={w}
            style={{
              width: "14.285%",
              textAlign: "center",
              fontFamily: "Bold",
              fontSize: 12,
              color: c.sub,
              paddingVertical: 5,
            }}
          >
            {w}
          </Text>
        ))}
        {monthCells(month, monday).map((day, i) =>
          day ? (
            <Pressable
              key={day}
              accessibilityRole="button"
              accessibilityLabel={displayDate(day)}
              accessibilityState={{ selected: day === value }}
              onPress={() => choose(day)}
              style={({ pressed }) => ({
                width: "14.285%",
                minHeight: 42,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 12,
                backgroundColor:
                  day === value
                    ? c.accent
                    : pressed || day === today
                      ? c.muted
                      : "transparent",
              })}
            >
              <Text
                style={{
                  color:
                    day === value ? c.bg : day === today ? c.accent : c.ink,
                  fontFamily: day === value || day === today ? "Bold" : "Sans",
                  fontSize: 14,
                }}
              >
                {Number(day.slice(-2))}
              </Text>
            </Pressable>
          ) : (
            <View key={i} style={{ width: "14.285%" }} />
          ),
        )}
      </View>
      <View
        style={{ flexDirection: "row", borderTopWidth: 1, borderColor: c.line }}
      >
        {["Clear", "Today"].map((name, i) => (
          <Pressable
            key={name}
            accessibilityRole="button"
            accessibilityLabel={i ? "Choose today" : "Clear date"}
            onPress={() => choose(i ? today : "")}
            style={{
              flex: 1,
              minHeight: 44,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Text
              style={{
                fontFamily: "Bold",
                color: i ? c.accent : c.sub,
                fontSize: 14,
              }}
            >
              {name}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
