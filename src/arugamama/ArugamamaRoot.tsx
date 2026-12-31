import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BackHandler,
  Keyboard,
  Linking,
  StyleSheet,
  useColorScheme,
  Vibration,
  View,
} from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";

import { speakJapanese } from "../audio/japaneseSpeech";
import { buildInitialScript, parseWebMessage, withInitialScript } from "./bridge";
import { askNotificationPermission, replaceReminders } from "./reminders";
import { webAppHtml } from "./webAppHtml";

const STORAGE_KEY = "arugamama.app.v1";
const BASE_URL = "https://arugamama.invalid/";
const SAND = "#e6e4dc";
const NIGHT = "#2b2d29";

/**
 * Рисование живёт в WebView намеренно: события касания React Native не передают
 * нажим и тип указателя, а Pointer Events отличают стилус от ладони.
 */
function ArugamamaScreen() {
  const web = useRef<WebView>(null);
  const insets = useSafeAreaInsets();
  const [dark, setDark] = useState(useColorScheme() === "dark");
  const [html, setHtml] = useState<string | null>(null);
  const [webKey, setWebKey] = useState(0);
  const [keyboard, setKeyboard] = useState(0);
  const fullHeight = useRef(0);
  const [rootHeight, setRootHeight] = useState(0);
  const insetsRef = useRef(insets);
  insetsRef.current = insets;
  const stateRef = useRef<string | null>(null);
  const ready = useRef(false);

  useEffect(() => {
    let cancelled = false;
    void AsyncStorage.getItem(STORAGE_KEY)
      .catch(() => null)
      .then((value) => {
        if (cancelled) return;
        stateRef.current = value;
        setHtml(withInitialScript(webAppHtml, buildInitialScript(value, insetsRef.current)));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // KeyboardAvoidingView после закрытия клавиатуры оставлял полосу высотой с системную
  // панель, поэтому отступ считаем сами и сбрасываем его явно.
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (event) =>
      setKeyboard(event.endCoordinates.height),
    );
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboard(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const windowResized = rootHeight > 0 && rootHeight < fullHeight.current - 80;
  const keyboardPadding = keyboard > 0 && !windowResized ? keyboard + insets.bottom : 0;
  const bottomInset = keyboard > 0 ? 0 : insets.bottom;

  useEffect(() => {
    web.current?.injectJavaScript(
      `window.__insets&&window.__insets(${Math.round(insets.top)},${Math.round(bottomInset)});true;`,
    );
  }, [bottomInset, insets.top]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!web.current) return false;
      web.current.injectJavaScript("window.__back&&window.__back();true;");
      return true;
    });
    return () => subscription.remove();
  }, []);

  // Нажатие на уведомление открывает нужный экран, в том числе при холодном старте.
  const response = Notifications.useLastNotificationResponse();
  const pendingView = useRef<string | null>(null);
  const openedId = useRef<string | null>(null);
  const openPending = useCallback(() => {
    if (!pendingView.current || !web.current || !ready.current) return;
    web.current.injectJavaScript(
      `window.__open&&window.__open(${JSON.stringify(pendingView.current)});true;`,
    );
    pendingView.current = null;
  }, []);
  useEffect(() => {
    if (!response) return;
    const key = `${response.notification.request.identifier}:${response.notification.date}`;
    if (openedId.current === key) return;
    openedId.current = key;
    pendingView.current =
      response.notification.request.content.data?.view === "decisions" ? "decisions" : "home";
    openPending();
  }, [openPending, response]);

  const onMessage = useCallback((event: WebViewMessageEvent) => {
    const message = parseWebMessage(event.nativeEvent.data);
    if (!message) return;
    if (message.type === "save") {
      stateRef.current = message.state;
      void AsyncStorage.setItem(STORAGE_KEY, message.state).catch(() => undefined);
    } else if (message.type === "speak") {
      void speakJapanese(message.text);
    } else if (message.type === "buzz") {
      Vibration.vibrate(message.ms);
    } else if (message.type === "theme") {
      setDark(message.dark);
    } else if (message.type === "reminders") {
      void replaceReminders(message.items);
    } else if (message.type === "askNotify") {
      void askNotificationPermission()
        .catch(() => false)
        .then((granted) => {
          web.current?.injectJavaScript(`window.__notify&&window.__notify(${granted});true;`);
        });
    } else if (message.type === "dial") {
      void Linking.openURL("tel:112").catch(() => undefined);
    } else if (message.type === "ready") {
      ready.current = true;
      openPending();
    } else if (message.type === "exit") {
      BackHandler.exitApp();
    }
  }, [openPending]);

  const restartWeb = () => {
    setHtml(withInitialScript(webAppHtml, buildInitialScript(stateRef.current, insetsRef.current)));
    setWebKey((value) => value + 1);
  };

  const source = useMemo(() => (html ? { html, baseUrl: BASE_URL } : null), [html]);
  const background = { backgroundColor: dark ? NIGHT : SAND };
  return (
    <View
      style={[styles.fill, background, { paddingBottom: keyboardPadding }]}
      onLayout={(event) => {
        const { height, width } = event.nativeEvent.layout;
        // Поворот экрана меняет высоту без клавиатуры, тогда запоминаем новую.
        if (keyboard === 0 || height > fullHeight.current || width > height) {
          fullHeight.current = height;
        }
        setRootHeight(height);
      }}
    >
      <StatusBar style={dark ? "light" : "dark"} />
      {source ? (
        <WebView
          key={webKey}
          ref={web}
          source={source}
          originWhitelist={["https://arugamama.invalid", "about:*"]}
          onShouldStartLoadWithRequest={(request) =>
            request.url.startsWith(BASE_URL) || request.url.startsWith("about:")
          }
          onMessage={onMessage}
          onRenderProcessGone={restartWeb}
          allowFileAccess={false}
          geolocationEnabled={false}
          setSupportMultipleWindows={false}
          overScrollMode="never"
          textZoom={100}
          forceDarkOn={false}
          style={[styles.fill, background]}
        />
      ) : (
        <View style={styles.fill} />
      )}
    </View>
  );
}

export default function ArugamamaRoot() {
  return (
    <SafeAreaProvider>
      <ArugamamaScreen />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
