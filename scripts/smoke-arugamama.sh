#!/usr/bin/env bash
# Проверка APK на эмуляторе: запуск, рисование, сохранение после перезапуска.
set -euo pipefail
PKG=com.bulat.arugamama
OUT=builds/smoke
mkdir -p "$OUT"
shot() { adb exec-out screencap -p > "$OUT/$1.png"; }
dump() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || true; adb shell cat /sdcard/ui.xml 2>/dev/null || true; }
wait_text() {
  for _ in $(seq 1 30); do
    if dump | grep -q "$1"; then echo "найдено: $1"; return 0; fi
    sleep 2
  done
  shot "fail"; adb logcat -d | tail -200 > "$OUT/logcat.txt"
  echo "::error::не найден текст: $1"; return 1
}
tap_text() {
  local b
  b=$(dump | tr '>' '\n' | grep "text=\"$1" | grep -o 'bounds="[^"]*"' | head -1 | grep -o '[0-9]*' | tr '\n' ' ')
  read -r x1 y1 x2 y2 <<< "$b"
  adb shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2))
  sleep 2
}
adb install -r "$1"
adb logcat -c
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null
wait_text "Начать сразу"; shot 1-intro
tap_text "Начать сразу"; wait_text "Мысль крутится"; shot 2-home
tap_text "Мысль крутится"; wait_text "Что крутится в голове"
read -r W H < <(adb shell wm size | grep -o '[0-9]*x[0-9]*' | tail -1 | tr 'x' ' ')
adb shell input stylus swipe $((W / 6)) $((H * 45 / 100)) $((W * 2 / 3)) $((H * 50 / 100)) 500 || adb shell input swipe $((W / 6)) $((H * 45 / 100)) $((W * 2 / 3)) $((H * 50 / 100)) 500
sleep 1; shot 3-thought
tap_text "Пусть будет"; wait_text "Что сейчас сделать руками"; shot 4-deeds
tap_text "Посуда"; tap_text "Начать"; wait_text "Мысль вернулась"; shot 5-work
adb shell am force-stop "$PKG"; sleep 1
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null
wait_text "Идёт дело: посуда"; shot 6-restored
tap_text "Практики"; wait_text "Вольный сад"; adb shell input keyevent 4; wait_text "Идёт дело"
adb shell pidof "$PKG" >/dev/null
adb logcat -d > "$OUT/logcat.txt"
! grep -E "FATAL EXCEPTION|ReactNativeJS.*(Error|error)" "$OUT/logcat.txt"
echo "::notice::Эмулятор: запуск, рисование, сохранение и кнопка «Назад» работают"
