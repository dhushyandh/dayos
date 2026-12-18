import { CalendarPicker } from "./CalendarPicker";
import { TimePicker } from "./TimePicker";
import { displayDate, editDate } from "../core/dateInput";
import { commitTime, editTime, timeValid } from "../core/timeInput";
import { dateValid } from "../core/ledger";
import {
  Check,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  CalendarDays,
  Clock3,
  type LucideIcon,
} from "lucide-react-native";
import { useState, createContext, useContext, ReactNode } from "react";
import {
  View,
  Keyboard,
  ScrollView,
  Pressable,
  Text,
  TextInput,
  TextInputProps,
  Image,
  useColorScheme,
  useWindowDimensions,
  KeyboardAvoidingView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as Haptics from "expo-haptics";
import { Profile } from "../core/schema";
import { defaults, Appearance } from "../core/appearance";
export const art = {
  agenda: require("../../assets/agenda.webp"),
  project: require("../../assets/project.webp"),
  rest: require("../../assets/rest.webp"),
  savings: require("../../assets/savings.webp"),
  bills: require("../../assets/bills.webp"),
  debts: require("../../assets/debts.webp"),
  desk: require("../../assets/desk.webp"),
  wallet: require("../../assets/wallet.webp"),
  books: require("../../assets/books.webp"),
  hills: require("../../assets/hills.webp"),
};
const light = {
  bg: "#F9F1E7",
  paper: "#FFFBF6",
  ink: "#29211D",
  sub: "#6D6157",
  line: "#E7D9CB",
  accent: "#93482F",
  clay: "#B96C50",
  sage: "#577256",
  sky: "#46748A",
  lavender: "#796399",
  muted: "#F1E6DA",
};
const dark = {
  bg: "#1C1917",
  paper: "#27221E",
  ink: "#F4EDE2",
  sub: "#C2B6A9",
  line: "#51463C",
  accent: "#DDA58D",
  clay: "#DDA58D",
  sage: "#B4C2AD",
  sky: "#ADCBD9",
  lavender: "#B9AED5",
  muted: "#322B26",
};
type Display = Appearance & {
  haptics?: boolean;
  logo?: import("../core/local").Logo;
};
const Style = createContext<Display>(defaults);
export const useStyle = () => useContext(Style);
const Palette = createContext({ ...light, night: false });
export const useColors = () => useContext(Palette);
export function Theme({
  mode,
  settings = defaults,
  children,
}: {
  settings?: Display;
  mode: Profile["theme"];
  children: ReactNode;
}) {
  const system = useColorScheme();
  const night = mode === "System" ? system === "dark" : mode === "Dark";
  const colors = night ? dark : light;
  const accent = (
    night
      ? {
          Terracotta: dark.accent,
          Sage: "#B4CDAE",
          Sky: "#A3CDE6",
          Lavender: "#CDB8EE",
          Clay: "#E7B49F",
        }
      : {
          Terracotta: light.accent,
          Sage: "#435E43",
          Sky: "#345F73",
          Lavender: "#674C80",
          Clay: "#824231",
        }
  )[settings.accent];
  return (
    <Style.Provider value={settings}>
      <Palette.Provider value={{ ...colors, accent, night }}>
        <StatusBar style={night ? "light" : "dark"} />
        {children}
      </Palette.Provider>
    </Style.Provider>
  );
}
export function Page({
  children,
  tabs = false,
  mobile = false,
}: {
  children: ReactNode;
  tabs?: boolean;
  mobile?: boolean;
}) {
  const c = useColors(),
    compact = useStyle().density === "Compact";
  return (
    <SafeAreaView
      edges={tabs ? ["top", "left", "right"] : undefined}
      style={{
        flex: 1,
        backgroundColor: mobile && !c.night ? "#F9F1E7" : c.bg,
      }}
    >
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="height">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            padding: compact ? 14 : mobile ? 15 : 20,
            ...(mobile
              ? {
                  width: "100%" as const,
                  maxWidth: 720,
                  alignSelf: "center" as const,
                }
              : {}),
            gap: compact ? 10 : mobile ? 12 : 16,
            flexGrow: 1,
            paddingBottom: 28,
          }}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function Type({
  children,
  kind = "body",
  tone = "ink",
}: {
  children: ReactNode;
  kind?:
    | "title"
    | "hero"
    | "label"
    | "body"
    | "section"
    | "small"
    | "italic"
    | "button";
  tone?: keyof typeof light;
}) {
  const c = useColors();
  const size = {
    hero: 40,
    title: 32,
    italic: 38,
    section: 23,
    label: 12,
    small: 14,
    body: 16,
    button: 16,
  }[kind];
  return (
    <Text
      style={{
        color: c[tone],
        fontSize: size,
        lineHeight: Math.ceil(size * 1.32),
        fontFamily:
          kind === "italic"
            ? "Italic"
            : size >= 23
              ? "Serif"
              : ["label", "button"].includes(kind)
                ? "Bold"
                : "Sans",
        letterSpacing: kind === "label" ? 1.6 : 0,
        textTransform: kind === "label" ? "uppercase" : "none",
      }}
    >
      {children}
    </Text>
  );
}
export function Picture({
  id,
  ratio = 1.8,
}: {
  id: keyof typeof art;
  ratio?: number;
}) {
  return (
    <Image
      accessible={false}
      source={art[id]}
      style={{ width: "100%", aspectRatio: ratio, borderRadius: 16 }}
    />
  );
}
export function Row({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        flexWrap: "wrap",
      }}
    >
      {children}
    </View>
  );
}
export function FormGroup({ children }: { children: ReactNode }) {
  const c = useColors(),
    compact = useStyle().density === "Compact";
  return (
    <View
      style={{
        padding: compact ? 12 : 16,
        gap: compact ? 12 : 16,
        borderRadius: 21,
        backgroundColor: c.paper,
        borderWidth: 1,
        borderColor: c.line + "AD",
        shadowColor: "#673F27",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: c.night ? 0 : 0.055,
        shadowRadius: 7,
        elevation: c.night ? 0 : 1,
      }}
    >
      {children}
    </View>
  );
}
export function FieldLabel({ children }: { children: ReactNode }) {
  const c = useColors();
  return (
    <Text
      style={{ fontFamily: "Bold", fontSize: 14, lineHeight: 20, color: c.ink }}
    >
      {children}
    </Text>
  );
}
export function OptionRow({
  label,
  icon: Icon,
  onPress,
  detail,
}: {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  detail?: string;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={detail}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 12,
        minHeight: 58,
        borderRadius: 17,
        borderWidth: 1,
        borderColor: c.line,
        backgroundColor: pressed ? c.muted : c.paper,
      })}
    >
      <View
        style={{ padding: 9, borderRadius: 12, backgroundColor: c.clay + "1C" }}
      >
        <Icon size={20} color={c.accent} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <FieldLabel>{label}</FieldLabel>
        {!!detail && (
          <Type kind="small" tone="sub">
            {detail}
          </Type>
        )}
      </View>
      <ChevronRight size={18} color={c.sub} />
    </Pressable>
  );
}
export function Button({
  label,
  accessibilityLabel,
  onPress,
  quiet = false,
  selected,
  disabled = false,
  icon: Icon,
  destructive = false,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  quiet?: boolean;
  selected?: boolean;
  disabled?: boolean;
  icon?: LucideIcon;
  destructive?: boolean;
}) {
  const c = useColors(),
    haptics = useStyle().haptics;
  const primary = !quiet && selected === undefined && !destructive;
  const danger = c.night ? "#FFB5A9" : "#A1382D";
  const ink = disabled
    ? c.sub
    : destructive
      ? danger
      : primary
        ? c.night
          ? "#39241C"
          : "#FFFBF4"
        : selected
          ? c.accent
          : c.ink;
  const bg = disabled
    ? c.muted
    : destructive
      ? danger + "0E"
      : primary
        ? c.night
          ? "#F2C6A7"
          : "#503327"
        : selected
          ? c.accent + "14"
          : c.paper;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={() => {
        if (haptics !== false) void Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      style={({ pressed }) => ({
        flexDirection: "row",
        gap: 7,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: bg,
        borderWidth: 1,
        borderColor: disabled
          ? c.line
          : destructive
            ? danger + "42"
            : primary
              ? bg
              : selected
                ? c.accent
                : c.line,
        borderRadius: primary ? 16 : 13,
        maxWidth: "100%",
        paddingHorizontal: primary ? 16 : 13,
        paddingVertical: 10,
        minHeight: primary ? 53 : 50,
        opacity: pressed ? 0.74 : 1,
        shadowColor: "#49210F",
        shadowOffset: { width: 0, height: 3 },
        shadowRadius: 6,
        shadowOpacity: primary && !disabled && !c.night ? 0.12 : 0,
        elevation: primary && !disabled && !c.night ? 2 : 0,
      })}
    >
      {Icon ? (
        <Icon size={19} color={ink} />
      ) : selected ? (
        <Check size={16} color={ink} />
      ) : null}
      <Text
        style={{
          fontFamily: "Bold",
          fontSize: primary ? 16 : 14,
          lineHeight: 21,
          flexShrink: 1,
          textAlign: "center",
          color: ink,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function Choices<T extends string>({
  values,
  value,
  set,
  tones,
}: {
  values: readonly T[];
  value: T | T[];
  set: (v: T) => void;
  tones?: readonly (keyof typeof light)[];
}) {
  const c = useColors(),
    { fontScale } = useWindowDimensions(),
    [width, measure] = useState(340),
    haptics = useStyle().haptics,
    single = !Array.isArray(value);
  const available = width / Math.max(1, fontScale);
  const split = values.length === 4 && available < (tones ? 306 : 280);
  const stack = available < 190 || (values.length === 3 && available < 225);

  const segmented =
    single && values.length <= 4 && values.every((v) => v.length <= 10);
  return (
    <View
      onLayout={(e) => measure(e.nativeEvent.layout.width)}
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        gap: segmented ? 3 : 7,
        padding: segmented ? 4 : 0,
        borderRadius: 16,
        backgroundColor: segmented ? c.muted : "transparent",
      }}
    >
      {values.map((v, i) => {
        const active = Array.isArray(value) ? value.includes(v) : value === v;
        const tone = tones?.[i],
          tint = tone ? c[tone] : c.accent;
        return (
          <Pressable
            key={v}
            accessibilityRole="button"
            accessibilityLabel={v}
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (haptics !== false)
                void Haptics.selectionAsync().catch(() => {});
              set(v);
            }}
            style={({ pressed }) => ({
              flexDirection: "row",
              flexGrow: segmented ? 1 : 0,
              flexBasis: segmented
                ? stack
                  ? "100%"
                  : split
                    ? "47%"
                    : values.length === 3 &&
                        values.some((v) => v.length >= 10) &&
                        available < 300
                      ? "100%"
                      : "auto"
                : undefined,
              justifyContent: "center",
              alignItems: "center",
              maxWidth: "100%",
              minHeight: 44,
              borderWidth: 1,
              borderRadius: 12,
              paddingVertical: 9,
              paddingHorizontal: segmented ? 7 : 12,
              gap: 5,
              borderColor: segmented
                ? active
                  ? c.line
                  : "transparent"
                : active
                  ? tint
                  : c.line,
              backgroundColor: pressed
                ? tint + "25"
                : segmented
                  ? active
                    ? c.paper
                    : "transparent"
                  : active
                    ? tint + "15"
                    : c.paper,
              shadowColor: "#603E23",
              shadowOpacity: segmented && active ? 0.1 : 0,
              shadowRadius: 3,
              shadowOffset: { width: 0, height: 2 },
            })}
          >
            {tone ? (
              <View
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 4,
                  backgroundColor: tint,
                }}
              />
            ) : active && !segmented ? (
              <Check color={tint} size={15} />
            ) : null}
            <Text
              style={{
                fontFamily: active ? "Bold" : "Sans",
                fontSize: 14,
                lineHeight: 19,
                color: active ? c.accent : c.sub,
                textAlign: "center",
                flexShrink: 1,
              }}
            >
              {v}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
export function Dropdown<T extends string>({
  label,
  values,
  value,
  set,
  nameOf,
  placeholder = "Select an option",
}: {
  label: string;
  values: readonly T[];
  value: T;
  set: (v: T) => void;
  nameOf?: (v: T) => string;
  placeholder?: string;
}) {
  const c = useColors(),
    [open, toggle] = useState(false),
    [query, search] = useState("");
  const title = (v: T) => (nameOf ? nameOf(v) : v);
  const filtered = values.filter((v) =>
    title(v).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const Icon = open ? ChevronUp : ChevronDown;
  function close() {
    toggle(false);
    search("");
    Keyboard.dismiss();
  }
  return (
    <View style={{ gap: 7 }}>
      <FieldLabel>{label}</FieldLabel>
      <Pressable
        accessibilityRole="combobox"
        accessibilityLabel={label}
        accessibilityValue={{
          text: values.includes(value) ? title(value) : placeholder,
        }}
        accessibilityState={{ expanded: open }}
        onPress={() => {
          if (open) close();
          else {
            Keyboard.dismiss();
            toggle(true);
          }
        }}
        style={({ pressed }) => ({
          backgroundColor: pressed ? c.muted : c.night ? c.bg : "#FFFDFA",
          borderRadius: 14,
          borderWidth: 1.25,
          borderColor: open ? c.accent : c.night ? "#66584C" : "#DCCBBC",
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          paddingHorizontal: 14,
          minHeight: 52,
          paddingVertical: 10,
        })}
      >
        <Text
          style={{
            flex: 1,
            fontFamily: "Sans",
            fontSize: 16,
            color: values.includes(value) ? c.ink : c.sub,
          }}
        >
          {values.includes(value) ? title(value) : placeholder}
        </Text>
        <Icon color={c.accent} size={19} />
      </Pressable>
      {open && (
        <View
          style={{
            padding: 5,
            backgroundColor: c.paper,
            borderWidth: 1,
            borderColor: c.line,
            borderRadius: 15,
            shadowColor: "#49210F",
            shadowOpacity: 0.08,
            shadowRadius: 6,
            shadowOffset: { width: 0, height: 3 },
          }}
        >
          {values.length > 7 && (
            <TextInput
              accessibilityLabel={"Search " + label}
              placeholder="Search…"
              placeholderTextColor={c.sub}
              value={query}
              onChangeText={search}
              style={{
                backgroundColor: c.muted,
                color: c.ink,
                fontFamily: "Sans",
                fontSize: 15,
                minHeight: 46,
                paddingHorizontal: 12,
                borderRadius: 10,
                marginBottom: 4,
              }}
            />
          )}
          <ScrollView
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            style={{ maxHeight: 240 }}
          >
            {filtered.map((v) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: v === value }}
                accessibilityLabel={title(v)}
                key={v}
                onPress={() => {
                  close();
                  set(v);
                }}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  borderRadius: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  minHeight: 46,
                  backgroundColor:
                    pressed || value === v ? c.accent + "14" : "transparent",
                })}
              >
                <Text
                  style={{
                    flex: 1,
                    fontFamily: v === value ? "Bold" : "Sans",
                    fontSize: 15,
                    color: v === value ? c.accent : c.ink,
                  }}
                >
                  {title(v)}
                </Text>
                {v === value && <Check size={18} color={c.accent} />}
              </Pressable>
            ))}
            {!filtered.length && (
              <Text style={{ fontFamily: "Sans", color: c.sub, padding: 14 }}>
                No matches
              </Text>
            )}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

export function Field({
  accessory,
  label,
  icon: Icon,
  emphasis = "normal",
  prefix,
  time: timeProp,
  style,
  onFocus,
  onBlur,
  onSubmitEditing,
  ...props
}: TextInputProps & {
  accessory?: ReactNode;
  label: string;
  icon?: LucideIcon;
  emphasis?: "normal" | "title" | "amount";
  prefix?: string;
  time?: boolean;
}) {
  const c = useColors(),
    [focused, focus] = useState(false),
    [calendar, toggleCalendar] = useState(false),
    [clockPicker, toggleClockPicker] = useState(false),
    monday = useStyle().first_day === "Monday";
  const date = label.includes("DD-MM-YYYY"),
    time = timeProp ?? /HH:mm/i.test(label);
  const raw = props.value ?? "",
    invalid =
      !!raw && (date ? !dateValid(raw) : time ? !timeValid(raw) : false);
  const Glyph = Icon ?? (date ? CalendarDays : time ? Clock3 : undefined);
  const amount = emphasis === "amount",
    title = emphasis === "title";
  const caption = label.replace(/ (?:· |\()(DD-MM-YYYY|HH:mm)\)?$/i, "");
  const formatHint = date
    ? "DD-MM-YYYY"
    : time && caption !== label
      ? "HH:mm"
      : "";
  function normalizeTime() {
    if (!time) return;
    const next = commitTime(raw);
    if (next !== raw) props.onChangeText?.(next);
  }
  return (
    <View style={{ gap: 8 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 4,
        }}
      >
        <FieldLabel>{caption}</FieldLabel>
        {!!formatHint && (
          <Text style={{ fontFamily: "Sans", fontSize: 12, color: c.sub }}>
            {formatHint}
          </Text>
        )}
      </View>
      <View
        style={{
          flexDirection: "row",
          gap: 10,
          alignItems: props.multiline ? "flex-start" : "center",
          borderWidth: 1.25,
          borderColor:
            focused ||
            calendar ||
            clockPicker ||
            ((date || time) && invalid && !focused)
              ? c.accent
              : c.night
                ? "#66584C"
                : "#DCCBBC",
          borderRadius: 14,
          paddingHorizontal: 13,
          backgroundColor: c.night ? c.bg : focused ? "#FFFFFF" : "#FFFDFA",
          shadowColor: c.accent,
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: focused ? 0.12 : 0,
          shadowRadius: 5,
        }}
      >
        {Glyph && (
          <View style={{ paddingTop: props.multiline ? 16 : 0 }}>
            <Glyph size={20} color={focused ? c.accent : c.sub} />
          </View>
        )}
        {!!prefix && (
          <Text style={{ fontFamily: "Serif", fontSize: 28, color: c.accent }}>
            {prefix}
          </Text>
        )}
        <TextInput
          {...props}
          {...(date
            ? {
                value: displayDate(raw),
                keyboardType: "number-pad" as const,
                selectTextOnFocus: true,
                placeholder: props.placeholder ?? "DD-MM-YYYY",
                maxLength: 10,
                onChangeText: (v: string) =>
                  props.onChangeText?.(editDate(raw, v)),
              }
            : time
              ? {
                  selectTextOnFocus: true,
                  placeholder: props.placeholder ?? "HH:mm",
                  maxLength: props.maxLength ?? 10,
                  onChangeText: (v: string) =>
                    props.onChangeText?.(editTime(raw, v)),
                }
              : {})}
          accessibilityLabel={props.accessibilityLabel ?? label}
          placeholderTextColor={c.sub}
          selectionColor={c.clay}
          underlineColorAndroid="transparent"
          onFocus={(e) => {
            focus(true);
            toggleCalendar(false);
            toggleClockPicker(false);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            focus(false);
            normalizeTime();
            onBlur?.(e);
          }}
          onSubmitEditing={(e) => {
            normalizeTime();
            onSubmitEditing?.(e);
          }}
          style={[
            {
              flex: 1,
              minWidth: 0,
              paddingHorizontal: 0,
              paddingVertical: 13,
              minHeight: amount
                ? 70
                : props.multiline
                  ? title
                    ? 72
                    : 100
                  : 50,
              color: c.ink,
              fontFamily: amount ? "Serif" : "Sans",
              fontSize: amount ? 33 : title ? 18 : 16,
              textAlignVertical: props.multiline ? "top" : "center",
            },
            style,
          ]}
        />
        {accessory}
        {(date || time) && props.editable !== false && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              (date ? "Calendar for " : "Time picker for ") + caption
            }
            accessibilityState={{ expanded: date ? calendar : clockPicker }}
            onPress={() => {
              Keyboard.dismiss();
              if (date) toggleCalendar(!calendar);
              else toggleClockPicker(!clockPicker);
            }}
            style={{
              width: 44,
              minHeight: 46,
              marginRight: -10,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {(date ? calendar : clockPicker) ? (
              <ChevronUp size={19} color={c.accent} />
            ) : (
              <ChevronDown size={19} color={c.accent} />
            )}
          </Pressable>
        )}
      </View>
      {date && invalid && !focused && !calendar && (
        <Text
          accessibilityLiveRegion="polite"
          style={{ fontFamily: "Sans", color: c.accent, fontSize: 13 }}
        >
          Enter a valid date in DD-MM-YYYY format.
        </Text>
      )}
      {time && invalid && !focused && !clockPicker && (
        <Text
          accessibilityLiveRegion="polite"
          style={{ fontFamily: "Sans", color: c.accent, fontSize: 13 }}
        >
          Enter a valid time in HH:mm format.
        </Text>
      )}
      {date && calendar && (
        <CalendarPicker
          value={raw}
          monday={monday}
          c={c}
          choose={(day) => {
            props.onChangeText?.(day);
            toggleCalendar(false);
          }}
        />
      )}
      {time && clockPicker && (
        <TimePicker
          value={raw}
          c={c}
          choose={(next) => props.onChangeText?.(next)}
          close={() => toggleClockPicker(false)}
        />
      )}
    </View>
  );
}
