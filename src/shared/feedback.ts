import { Platform, ToastAndroid } from "react-native";

// Keep transient confirmations free of amounts, account names and record text.
export function saved(message: string) {
  if (Platform.OS === "android") ToastAndroid.show(message, ToastAndroid.SHORT);
}
