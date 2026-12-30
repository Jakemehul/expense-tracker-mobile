// TEMPORARY: finds out why the Daily Reminder does not arrive.
// Delete this file and its button in settings-modal-full.tsx once it is fixed.
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { DAILY_REMINDER_ID, syncDailyReminder } from "./daily-reminder-scheduler";
import { getReminderSettings, parseTimeString } from "./daily-reminder-service";

const CHANNEL_ID = "default";

export async function runReminderTest(): Promise<string> {
  if (Platform.OS === "web") return "This test only works on the phone.";

  const lines: string[] = [];
  // Each step reports its own error, so one failure does not hide the rest
  const step = async (label: string, run: () => Promise<string>) => {
    try {
      lines.push(`${label}: ${await run()}`);
    } catch (error) {
      lines.push(`${label}: ERROR ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const listScheduled = async () => {
    const items = await Notifications.getAllScheduledNotificationsAsync();
    if (items.length === 0) return "none";
    return items.map((item) => `\n  ${item.identifier} ${JSON.stringify(item.trigger)}`).join("");
  };

  lines.push(`Phone: ${Platform.OS} API ${Platform.Version}`);
  lines.push(`Now: ${new Date().toLocaleTimeString()}`);

  await step("Saved setting", async () => {
    const { enabled, time } = await getReminderSettings();
    return `${enabled ? "ON" : "OFF"} at ${time}`;
  });

  await step("Channel before test", async () => {
    const channel = await Notifications.getNotificationChannelAsync(CHANNEL_ID);
    if (!channel) return "missing";
    return `${channel.name}, importance ${Notifications.AndroidImportance[channel.importance]}`;
  });

  await step("Permission", async () => {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Reminders",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    let permission = await Notifications.getPermissionsAsync();
    if (!permission.granted) permission = await Notifications.requestPermissionsAsync();
    return `${permission.granted ? "granted" : "NOT granted"} (${permission.status})`;
  });

  await step("Scheduled before test", listScheduled);

  await step("Instant notification", async () => {
    await Notifications.scheduleNotificationAsync({
      content: { title: "Test 1", body: "Instant notification works" },
      trigger: { channelId: CHANNEL_ID },
    });
    return "sent";
  });

  await step("60 second notification", async () => {
    await Notifications.scheduleNotificationAsync({
      identifier: "reminder-test-delayed",
      content: { title: "Test 2", body: "Delayed notification works" },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 60,
        channelId: CHANNEL_ID,
      },
    });
    return "scheduled";
  });

  await step("Daily reminder re-schedule", async () => {
    const scheduled = await syncDailyReminder();
    return scheduled ? "no error" : "refused (no permission)";
  });

  await step("Next daily reminder", async () => {
    const { enabled, time } = await getReminderSettings();
    if (!enabled) return "switch is OFF";
    const { hours, minutes } = parseTimeString(time);
    const next = await Notifications.getNextTriggerDateAsync({
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: hours,
      minute: minutes,
    });
    return next ? new Date(next).toLocaleString() : "none";
  });

  await step(`Scheduled after test (look for ${DAILY_REMINDER_ID})`, listScheduled);

  return lines.join("\n");
}
