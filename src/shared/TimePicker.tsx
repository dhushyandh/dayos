import { useState } from "react";
import { View, Text, Pressable } from "react-native";
import {
  display12Hour,
  from12Hour,
  Meridiem,
  splitTime,
} from "../core/timeInput";
import type { useColors } from "./ui";

const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55] as const;

export function TimePicker({
  value,
  choose,
  close,
  c,
}: {
  value: string;
  choose: (time: string) => void;
  close: () => void;
  c: ReturnType<typeof useColors>;
}) {
  const parts = splitTime(value);
  const [draftPeriod, setDraftPeriod] = useState<Meridiem>(
    () => parts?.period ?? "AM",
  );
  const activePeriod = parts?.period ?? draftPeriod;

  function pickPeriod(period: Meridiem) {
    setDraftPeriod(period);
    if (parts) choose(from12Hour(parts.hour, parts.minute, period));
  }

  function currentClock() {
    const now = new Date();
    return (
      String(now.getHours()).padStart(2, "0") +
      ":" +
      String(now.getMinutes()).padStart(2, "0")
    );
  }

  return (
    <View
      style={{
        backgroundColor: c.paper,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: c.line,
        padding: 10,
        gap: 10,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <Text
          style={{
            fontFamily: "Serif",
            fontSize: 18,
            color: parts ? c.ink : c.sub,
            flex: 1,
          }}
        >
          {parts ? `${value} · ${display12Hour(value)}` : "Select time"}
        </Text>
        <View
          style={{
            flexDirection: "row",
            backgroundColor: c.muted,
            borderRadius: 12,
            padding: 3,
            gap: 3,
          }}
        >
          {(["AM", "PM"] as const).map((period) => {
            const selected = activePeriod === period;
            return (
              <Pressable
                key={period}
                accessibilityRole="button"
                accessibilityLabel={period}
                accessibilityState={{ selected }}
                onPress={() => pickPeriod(period)}
                style={{
                  minWidth: 46,
                  minHeight: 38,
                  paddingHorizontal: 10,
                  borderRadius: 9,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: selected ? c.accent : "transparent",
                }}
              >
                <Text
                  style={{
                    fontFamily: "Bold",
                    fontSize: 13,
                    color: selected ? c.bg : c.ink,
                  }}
                >
                  {period}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ gap: 4 }}>
        <Text style={{ fontFamily: "Bold", fontSize: 12, color: c.sub }}>
          Hour (1–12)
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {HOURS.map((hour) => {
            const selected = parts?.hour === hour;
            return (
              <Pressable
                key={hour}
                accessibilityRole="button"
                accessibilityLabel={"Hour " + hour}
                accessibilityState={{ selected }}
                onPress={() =>
                  choose(from12Hour(hour, parts?.minute ?? 0, activePeriod))
                }
                style={({ pressed }) => ({
                  width: "25%",
                  minHeight: 42,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 12,
                  backgroundColor: selected
                    ? c.accent
                    : pressed
                      ? c.muted
                      : "transparent",
                })}
              >
                <Text
                  style={{
                    fontFamily: selected ? "Bold" : "Sans",
                    fontSize: 15,
                    color: selected ? c.bg : c.ink,
                  }}
                >
                  {hour}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ gap: 4 }}>
        <Text style={{ fontFamily: "Bold", fontSize: 12, color: c.sub }}>
          Minute
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {MINUTES.map((minute) => {
            const selected = parts?.minute === minute;
            const padded = String(minute).padStart(2, "0");
            return (
              <Pressable
                key={minute}
                accessibilityRole="button"
                accessibilityLabel={"Minute " + padded}
                accessibilityState={{ selected }}
                onPress={() =>
                  choose(
                    from12Hour(
                      parts?.hour ?? (activePeriod === "AM" ? 9 : 12),
                      minute,
                      activePeriod,
                    ),
                  )
                }
                style={({ pressed }) => ({
                  width: "25%",
                  minHeight: 40,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 12,
                  backgroundColor: selected
                    ? c.accent
                    : pressed
                      ? c.muted
                      : "transparent",
                })}
              >
                <Text
                  style={{
                    fontFamily: selected ? "Bold" : "Sans",
                    fontSize: 14,
                    color: selected ? c.bg : c.ink,
                  }}
                >
                  :{padded}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View
        style={{ flexDirection: "row", borderTopWidth: 1, borderColor: c.line }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear time"
          onPress={() => {
            choose("");
            close();
          }}
          style={{
            flex: 1,
            minHeight: 44,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Text style={{ fontFamily: "Bold", color: c.sub, fontSize: 14 }}>
            Clear
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Choose current time"
          onPress={() => choose(currentClock())}
          style={{
            flex: 1,
            minHeight: 44,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Text style={{ fontFamily: "Bold", color: c.accent, fontSize: 14 }}>
            Now
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Done choosing time"
          onPress={close}
          style={{
            flex: 1,
            minHeight: 44,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Text style={{ fontFamily: "Bold", color: c.ink, fontSize: 14 }}>
            Done
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
