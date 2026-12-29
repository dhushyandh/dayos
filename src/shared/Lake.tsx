import { Image, StyleSheet, View } from "react-native";

export function Lake({
  night,
  soft = false,
  vivid = false,
}: {
  night: boolean;
  soft?: boolean;
  vivid?: boolean;
}) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image
        accessible={false}
        source={
          night
            ? require("../../assets/lake-1.webp")
            : require("../../assets/lake-0.webp")
        }
        blurRadius={soft ? 22 : 0}
        resizeMode="stretch"
        style={{ width: "100%", height: "100%" }}
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: vivid
              ? night
                ? "#08142B55"
                : "#F7FAFF44"
              : soft
                ? night
                  ? "#071226E8"
                  : "#F2F6FCE8"
                : night
                  ? "#06152D24"
                  : "#FFFFFF24",
          },
        ]}
      />
    </View>
  );
}
export function frost(night: boolean) {
  return {
    backgroundColor: night ? "#10213BCC" : "#F9FCFFCC",
    borderWidth: 1,
    borderColor: night ? "#D6E7FF50" : "#FFFFFF",
    borderTopColor: night ? "#EFF7FF88" : "#FFFFFF",
    borderRadius: 26,
  };
}
