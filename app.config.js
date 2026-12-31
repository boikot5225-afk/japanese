// Без переменной собирается Kanji из app.json, с EXPO_PUBLIC_APP_VARIANT=arugamama отдельная «Аругамама».
module.exports = ({ config }) => {
  if (process.env.EXPO_PUBLIC_APP_VARIANT !== "arugamama") {
    // Напоминания нужны только «Аругамаме», у Kanji разрешения не меняются.
    return {
      ...config,
      android: {
        ...config.android,
        blockedPermissions: [
          ...config.android.blockedPermissions,
          "android.permission.POST_NOTIFICATIONS",
          "android.permission.RECEIVE_BOOT_COMPLETED",
        ],
      },
    };
  }
  return {
    ...config,
    name: "Аругамама",
    slug: "arugamama",
    version: "1.3.0",
    orientation: "default",
    icon: "./assets/arugamama/icon.png",
    backgroundColor: "#e6e4dc",
    android: {
      ...config.android,
      package: "com.bulat.arugamama",
      versionCode: 4,
      adaptiveIcon: {
        foregroundImage: "./assets/arugamama/adaptive.png",
        backgroundColor: "#e6e4dc",
      },
      blockedPermissions: [...config.android.blockedPermissions, "android.permission.INTERNET"],
    },
    plugins: [
      ...(config.plugins ?? []),
      ["expo-notifications", { icon: "./assets/arugamama/notify.png", color: "#4a35b8" }],
    ],
  };
};
