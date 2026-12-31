import * as Notifications from "expo-notifications";

import type { Reminder } from "./bridge";

const CHANNEL_ID = "gentle";

// Пока приложение открыто, напоминание видно на его экране: баннер не нужен.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: false,
    shouldShowList: false,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const ensureChannel = () =>
  Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Опоры и отложенные решения",
    importance: Notifications.AndroidImportance.DEFAULT,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
  });

export const askNotificationPermission = async (): Promise<boolean> => {
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
};

let queue: Promise<void> = Promise.resolve();

/** Полностью заменяет расписание. Вызовы идут по очереди, чтобы не оставить дублей. */
export const replaceReminders = (items: readonly Reminder[]): Promise<void> => {
  queue = queue
    .then(async () => {
      await Notifications.cancelAllScheduledNotificationsAsync();
      if (items.length === 0) return;
      await ensureChannel();
      for (const item of items) {
        if (item.at <= Date.now()) continue;
        await Notifications.scheduleNotificationAsync({
          identifier: item.id,
          content: { title: item.title, body: item.body, data: { view: item.view } },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: new Date(item.at),
            channelId: CHANNEL_ID,
          },
        });
      }
    })
    .catch((error: unknown) => {
      console.warn("Не удалось обновить напоминания", error);
    });
  return queue;
};
