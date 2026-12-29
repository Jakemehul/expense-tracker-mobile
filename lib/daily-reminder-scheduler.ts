import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { getReminderSettings, parseTimeString } from "./daily-reminder-service";

export const DAILY_REMINDER_ID = "daily-reminder";
const CHANNEL_ID = "default";

/**
 * Make the phone's scheduled notification match the saved setting.
 * Returns false if a reminder is wanted but cannot be scheduled.
 */
export async function syncDailyReminder(): Promise<boolean> {
  const { enabled, time } = await getReminderSettings();
  if (Platform.OS === "web") return !enabled;

  await Notifications.cancelScheduledNotificationAsync(DAILY_REMINDER_ID);
  if (!enabled) return true;

  // Android needs a channel before it will show the permission prompt or the notification
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Reminders",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return false;

  const { hours, minutes } = parseTimeString(time);
  await Notifications.scheduleNotificationAsync({
    identifier: DAILY_REMINDER_ID,
    content: { title: "Expense Tracker", body: "Time to log your expenses!" },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: hours,
      minute: minutes,
      channelId: CHANNEL_ID,
    },
  });
  return true;
}
