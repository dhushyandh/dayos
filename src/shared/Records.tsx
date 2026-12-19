import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { ChevronRight, type LucideIcon } from "lucide-react-native";
import { Label, row, center } from "./Mobile";
import { useColors } from "./ui";

export type Tint = "accent" | "sage" | "sky" | "lavender" | "clay";
export function Emblem({
  icon: Icon,
  tint = "accent",
}: {
  icon: LucideIcon;
  tint?: Tint;
}) {
  const c = useColors();
  return (
    <View
      style={{
        ...center,
        width: 40,
        height: 40,
        borderRadius: 14,
        backgroundColor: c[tint] + "19",
      }}
    >
      <Icon color={c[tint]} size={21} strokeWidth={1.75} />
    </View>
  );
}
export function RecordRow({
  icon,
  tint,
  title,
  detail,
  onPress,
  meta,
  unread = false,
}: {
  icon: LucideIcon;
  tint?: Tint;
  title: ReactNode;
  detail?: ReactNode;
  meta?: string;
  onPress: () => void;
  unread?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        ...row,
        gap: 11,
        padding: 13,
        minHeight: 66,
        borderWidth: 1,
        borderColor: unread ? c.accent + "80" : c.line,
        borderRadius: 18,
        backgroundColor: pressed ? c.muted : c.paper,
      })}
    >
      <Emblem icon={icon} tint={tint} />
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        {meta && (
          <Label font="Bold" size={12} color={c.accent}>
            {meta}
          </Label>
        )}
        {typeof title === "string" ? (
          <Label font="Bold" size={16}>
            {title}
          </Label>
        ) : (
          title
        )}
        {!!detail &&
          (typeof detail === "string" ? (
            <Label size={14} color={c.sub}>
              {detail}
            </Label>
          ) : (
            detail
          ))}
      </View>
      <ChevronRight size={16} color={c.sub} />
    </Pressable>
  );
}
export function SmallAction({
  label,
  onPress,
  icon: Icon,
}: {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        ...row,
        gap: 6,
        maxWidth: "100%",
        minHeight: 44,
        borderRadius: 22,
        backgroundColor: pressed ? c.muted : c.paper,
        borderWidth: 1,
        borderColor: c.line,
        paddingHorizontal: 13,
        paddingVertical: 7,
      })}
    >
      {Icon && <Icon size={16} color={c.accent} />}
      <Label size={14} font="Bold" style={{ flexShrink: 1 }}>
        {label}
      </Label>
    </Pressable>
  );
}
