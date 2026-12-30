// Без переменной собирается Kanji из app.json, с EXPO_PUBLIC_APP_VARIANT=arugamama отдельная «Аругамама».
module.exports = ({ config }) => {
  if (process.env.EXPO_PUBLIC_APP_VARIANT !== "arugamama") return config;
  return {
    ...config,
    name: "Аругамама",
    slug: "arugamama",
    version: "1.0.0",
    orientation: "default",
    icon: "./assets/arugamama/icon.png",
    backgroundColor: "#e6e4dc",
    android: {
      ...config.android,
      package: "com.bulat.arugamama",
      versionCode: 1,
      adaptiveIcon: {
        foregroundImage: "./assets/arugamama/adaptive.png",
        backgroundColor: "#e6e4dc",
      },
      blockedPermissions: [...config.android.blockedPermissions, "android.permission.INTERNET"],
    },
  };
};
