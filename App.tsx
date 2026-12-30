import ArugamamaRoot from "./src/arugamama/ArugamamaRoot";
import KanjiOnlyRoot from "./src/screens/KanjiOnlyRoot";

// Одна кодовая база, два приложения. Вариант задаётся при сборке, см. app.config.js.
export default process.env.EXPO_PUBLIC_APP_VARIANT === "arugamama"
  ? ArugamamaRoot
  : KanjiOnlyRoot;
