import { channels } from "./notices";
import * as Auth from "expo-local-authentication";
import * as Notifications from "expo-notifications";
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});
export async function verify() {
  if (!(await Auth.isEnrolledAsync())) return false;
  return (
    await Auth.authenticateAsync({
      promptMessage: "Unlock DayOS",
      disableDeviceFallback: true,
    })
  ).success;
}
export async function reminders() {
  await channels();
  return (await Notifications.requestPermissionsAsync()).granted;
}
