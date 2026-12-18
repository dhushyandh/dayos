import { Image, Pressable, View } from "react-native";
import { expo } from "../../app.json";
import { logos, type Logo } from "../core/local";
import { Type, useColors, useStyle, Row } from "./ui";
export const brand = expo;
const sources = {
  Daybreak: [
    require("../../assets/brand/symbols/Daybreak-light.png"),
    require("../../assets/brand/symbols/Daybreak-dark.png"),
  ],
  Folio: [
    require("../../assets/brand/symbols/Folio-light.png"),
    require("../../assets/brand/symbols/Folio-dark.png"),
  ],
  Bloom: [
    require("../../assets/brand/symbols/Bloom-light.png"),
    require("../../assets/brand/symbols/Bloom-dark.png"),
  ],
  Stride: [
    require("../../assets/brand/symbols/Stride-light.png"),
    require("../../assets/brand/symbols/Stride-dark.png"),
  ],
  Orbit: [
    require("../../assets/brand/symbols/Orbit-light.png"),
    require("../../assets/brand/symbols/Orbit-dark.png"),
  ],
  Meridian: [
    require("../../assets/brand/symbols/Meridian-light.png"),
    require("../../assets/brand/symbols/Meridian-dark.png"),
  ],
} as const;

export function Mark({ name, size = 34 }: { name?: Logo; size?: number }) {
  const chosen = useStyle().logo ?? "Daybreak",
    night = useColors().night;
  return (
    <Image
      accessible={false}
      accessibilityIgnoresInvertColors
      source={sources[name ?? chosen][night ? 1 : 0]}
      style={{ width: size, height: size }}
      resizeMode="contain"
    />
  );
}
export function Brand({ name }: { name?: Logo }) {
  return (
    <Row>
      <Mark name={name} size={38} />
      <Type kind="section">{brand.name}</Type>
    </Row>
  );
}
export function LogoPicker({
  value,
  select,
}: {
  value: Logo;
  select: (name: Logo) => void;
}) {
  const c = useColors();
  return (
    <View style={{ gap: 12 }}>
      <Type kind="section">App logo</Type>
      <View
        style={{
          padding: 16,
          alignItems: "center",
          backgroundColor: c.muted,
          borderRadius: 18,
        }}
      >
        <Brand name={value} />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {logos.map((name) => {
          const active = value === name;
          return (
            <Pressable
              key={name}
              accessibilityRole="radio"
              accessibilityLabel={name + " logo"}
              accessibilityState={{ checked: active }}
              onPress={() => select(name)}
              style={({ pressed }) => ({
                flexBasis: "30%",
                minWidth: 84,
                flexGrow: 1,
                minHeight: 96,
                gap: 8,
                paddingVertical: 12,
                paddingHorizontal: 3,
                borderRadius: 16,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 2,
                borderColor: active ? c.accent : c.line,
                backgroundColor: c.paper,
                opacity: pressed ? 0.72 : 1,
              })}
            >
              <Mark name={name} size={36} />
              <Type kind="small" tone={active ? "accent" : "ink"}>
                {active ? "✓ " : ""}
                {name}
              </Type>
            </Pressable>
          );
        })}
      </View>
      <Type kind="small" tone="sub">
        Choose your logo for Today and About. The Android launcher and splash
        screen keep Daybreak.
      </Type>
    </View>
  );
}
