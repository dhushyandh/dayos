import { Text, Pressable, Linking, Alert, View } from "react-native";
import { lines, spans, toggleLine } from "../../core/markdown";
import { Type, useColors } from "../../shared/ui";
export function Markdown({
  text,
  change,
}: {
  text: string;
  change?: (s: string) => void;
}) {
  const c = useColors();
  return (
    <View style={{ gap: 5 }}>
      {lines(text).map(({ type, index, value, checked }) => {
        if (type === "fence") return null;
        if (type === "code")
          return (
            <Text
              key={index}
              selectable
              style={{
                fontFamily: "monospace",
                backgroundColor: c.muted,
                color: c.ink,
                padding: 6,
              }}
            >
              {value || " "}
            </Text>
          );
        const content = (
          <Type
            kind={type === "heading" ? "section" : "body"}
            tone={type === "quote" || checked ? "sub" : "ink"}
          >
            {spans(value).map((s, i) => (
              <Text
                key={i}
                accessibilityRole={s.href ? "link" : undefined}
                onPress={
                  s.href
                    ? () =>
                        Linking.openURL(s.href!).catch(() =>
                          Alert.alert("Could not open link."),
                        )
                    : undefined
                }
                style={{
                  fontFamily: s.bold ? "Bold" : s.italic ? "Italic" : undefined,
                  textDecorationLine: s.href
                    ? "underline"
                    : checked
                      ? "line-through"
                      : undefined,
                  color: s.href ? c.accent : undefined,
                }}
              >
                {s.value}
              </Text>
            ))}
          </Type>
        );
        if (type === "check")
          return (
            <Pressable
              key={index}
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
              disabled={!change}
              onPress={() => change?.(toggleLine(text, index))}
              style={{
                flexDirection: "row",
                gap: 12,
                minHeight: 48,
                alignItems: "center",
              }}
            >
              <Type tone="accent">{checked ? "☑" : "☐"}</Type>
              <View style={{ flex: 1 }}>{content}</View>
            </Pressable>
          );
        return (
          <View
            key={index}
            style={
              type === "quote"
                ? { borderLeftWidth: 3, borderColor: c.clay, paddingLeft: 12 }
                : undefined
            }
          >
            {content}
          </View>
        );
      })}
    </View>
  );
}
