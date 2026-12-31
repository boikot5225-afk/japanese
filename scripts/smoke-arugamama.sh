#!/usr/bin/env bash
# Проверка APK на эмуляторе: запуск, рисование, сохранение после перезапуска.
set -euo pipefail
PKG=com.bulat.arugamama
OUT=builds/smoke
mkdir -p "$OUT"
shot() { adb exec-out screencap -p > "$OUT/$1.png"; }
UI="$OUT/ui.xml"
# Сначала сохраняем дерево экрана в файл: обрыв канала не должен ронять проверку.
dump() {
  adb shell rm -f /sdcard/ui.xml
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || true
  adb shell cat /sdcard/ui.xml > "$UI" 2>/dev/null || true
  if grep -q "Launcher isn't responding" "$UI"; then
    echo "закрываю системное окно лаунчера"
    adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true
    adb shell am force-stop com.google.android.apps.nexuslauncher || true
    adb shell am start -n "$PKG/.MainActivity" >/dev/null 2>&1 || true
  fi
}
texts() { python3 - "$UI" <<'PY'
import re,sys
print(" | ".join(t for t in re.findall(r'(?:text|content-desc)="([^"]+)"', open(sys.argv[1], encoding="utf8").read())))
PY
}
fail() {
  shot fail || true
  adb logcat -d > "$OUT/logcat.txt" || true
  echo "::error::$1"
  echo "На экране: $(texts || true)"
  echo "Процесс приложения: $(adb shell pidof "$PKG" || echo нет)"
  adb shell dumpsys activity activities | grep -E "topResumedActivity|ResumedActivity" | head -4 || true
  adb logcat -b crash -d | tail -40 || true
  adb logcat -b events -d | grep -E "am_crash|am_anr|am_kill|am_proc_died|wm_(finish|destroy|stop|pause|on_).*(arugamama|Launcher)" | tail -30 || true
  grep -E "FATAL|Fatal signal|has died|lowmemorykiller|chromium.*(CONSOLE|Error)|ReactNativeJS" "$OUT/logcat.txt" | tail -25 || true
  exit 1
}
wait_text() {
  for _ in $(seq 1 25); do
    dump
    if grep -qF "$1" "$UI"; then echo "найдено: $1"; return 0; fi
    sleep 2
  done
  fail "не найден текст: $1"
}
tap_text() {
  local xy=""
  for _ in $(seq 1 8); do
    dump
    xy=$(python3 - "$UI" "$1" <<'PY'
import re,sys
nodes = re.findall(r"<node[^>]*>", open(sys.argv[1], encoding="utf8").read())
exact = [n for n in nodes if f' text="{sys.argv[2]}"' in n]
ends = [n for n in nodes if re.search(r' text="[^"]*' + re.escape(sys.argv[2]) + '"', n)]
for node in exact + ends:
    if True:
        x1,y1,x2,y2 = map(int, re.search(r'bounds="\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]"', node).groups())
        if x2 > x1 and y2 > y1:
            print((x1+x2)//2, (y1+y2)//2); break
PY
)
    if [[ -n "$xy" ]]; then echo "нажатие: $1 ($xy)"; adb shell input tap $xy; sleep 2; return 0; fi
    sleep 1
  done
  fail "нет кнопки: $1"
}
# Нажимает и ждёт результата; на медленном эмуляторе первое касание может потеряться.
tap_until() {
  for try in 1 2 3; do
    tap_text "$1"
    for _ in 1 2 3 4; do
      dump
      if grep -qF "$2" "$UI"; then echo "найдено: $2 (нажатий: $try)"; return 0; fi
      sleep 2
    done
  done
  fail "после «$1» не появилось: $2"
}
# На медленном эмуляторе зависает лаунчер: его системное окно не относится к приложению.
adb shell settings put global hide_error_dialogs 1
adb shell settings put secure anr_show_background 0
# Сразу после загрузки сервисы Google обновляются и роняют зависимые процессы: ждём, пока их PID не меняется минуту.
gms() { adb shell pidof com.google.android.gms.persistent || true; }
if adb shell pm list packages | grep -q "^package:com.google.android.gms"; then
  prev=""; same=0
  for _ in $(seq 1 30); do
    now=$(gms); if [[ -n "$now" && "$now" == "$prev" ]]; then same=$((same + 1)); else same=0; fi
    prev="$now"; [[ $same -ge 6 ]] && break; sleep 10
  done
  echo "сервисы Google: PID $prev, стабильны $((same * 10)) с"
else
  sleep 45
fi
adb install -r "$1"
adb shell pm grant "$PKG" android.permission.POST_NOTIFICATIONS
adb logcat -c
adb shell am start -W -n "$PKG/.MainActivity" >/dev/null
wait_text "Начать сразу"; shot 1-intro
tap_until "Начать сразу" "Мысль крутится"; shot 2-home
tap_until "Мысль крутится" "Что крутится в голове"
read -r W H < <(adb shell wm size | grep -o '[0-9]*x[0-9]*' | tail -1 | tr 'x' ' ')
adb shell input stylus swipe $((W / 6)) $((H * 45 / 100)) $((W * 2 / 3)) $((H * 50 / 100)) 500 || adb shell input swipe $((W / 6)) $((H * 45 / 100)) $((W * 2 / 3)) $((H * 50 / 100)) 500
sleep 1; shot 3-thought
tap_until "Пусть будет" "Что сделать руками"; shot 4-deeds
# Своё дело с клавиатуры: поле и кнопка должны остаться доступны над клавиатурой.
adb shell settings put secure show_ime_with_hard_keyboard 1
dump
xy=$(python3 - "$UI" <<'PY'
import re,sys
n=next(n for n in re.findall(r"<node[^>]*>", open(sys.argv[1], encoding="utf8").read()) if "android.widget.EditText" in n)
a=list(map(int, re.search(r'bounds="\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]"', n).groups()))
print((a[0]+a[2])//2, (a[1]+a[3])//2)
PY
)
adb shell input tap $xy; sleep 3; adb shell input text Zaryadka; sleep 1; shot 4b-typing
tap_text "Начать"; wait_text "Мысль вернулась"; wait_text "Zaryadka"
# После клавиатуры приложение должно снова занять экран до самого низа.
sleep 2; dump
bottom=$(python3 - "$UI" <<'PY'
import re,sys
n=[n for n in re.findall(r"<node[^>]*>", open(sys.argv[1], encoding="utf8").read()) if 'class="android.webkit.WebView"' in n]
print(max(int(re.search(r'\]\[-?\d+,(-?\d+)\]', x).group(1)) for x in n))
PY
)
echo "низ приложения: $bottom из $H"
[[ $bottom -ge $((H - 3)) ]] || fail "внизу полоса: $bottom из $H"
tap_text "Сделал"; tap_until "В сад" "Качает"

# Отложенное решение и настоящее уведомление: переводим часы за срок.
tap_until "Качает" "Куда качает"; tap_until "Несёт вверх" "Сейчас волна вверх"; shot 4d-wave
tap_until "Решу завтра" "Что тянет сделать"
dump
xy=$(python3 - "$UI" <<'PY'
import re,sys
n=next(n for n in re.findall(r"<node[^>]*>", open(sys.argv[1], encoding="utf8").read()) if "android.widget.EditText" in n)
a=list(map(int, re.search(r'bounds="\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]"', n).groups()))
print((a[0]+a[2])//2, (a[1]+a[3])//2)
PY
)
adb shell input tap $xy; sleep 2; adb shell input text Kupit; sleep 1; adb shell input keyevent 66
wait_text "Пока закрыто"; sleep 4; shot 4e-later
adb shell dumpsys alarm | grep -q "$PKG" || fail "напоминание не запланировано"
adb shell input keyevent 3; sleep 2
adb root >/dev/null 2>&1 || true; sleep 4; adb wait-for-device
adb shell settings put global auto_time 0
adb shell date "$(date -u -d '+36 hours' +%m%d1305%Y.00)"
seen=""
for _ in $(seq 1 45); do
  if adb shell dumpsys notification --noredact | grep -q "Ещё хочешь"; then seen=1; break; fi
  sleep 4
done
[[ -n "$seen" ]] || fail "уведомление не пришло"
if adb shell dumpsys notification --noredact | grep -q "Kupit"; then fail "текст решения попал в уведомление"; fi
echo "уведомление пришло"
adb shell cmd statusbar expand-notifications; sleep 3; shot 4f-notification
tap_until "Ещё хочешь?" "Ещё хочу"; shot 4g-decision
tap_until "Ещё хочу" "Какой самый маленький шаг"; wait_text "Убрать лишнее"; shot 4c-own
tap_text "Разное"; tap_text "Посуда"; tap_text "Начать"; wait_text "Мысль вернулась"; shot 5-work
adb shell am force-stop "$PKG"; sleep 1
adb shell am start -W -n "$PKG/.MainActivity" >/dev/null
wait_text "Идёт дело: посуда"; shot 6-restored
tap_until "行 Практики" "Вольный сад"; adb shell input keyevent 4; wait_text "Идёт дело"; shot 7-back
adb shell pidof "$PKG" >/dev/null
adb logcat -d > "$OUT/logcat.txt"
if grep -E "AndroidRuntime: Process: $PKG|Fatal signal.*arugamama|ReactNativeJS.*(Error|error)|chromium.*Uncaught" "$OUT/logcat.txt"; then fail "ошибка в журнале"; fi
echo "::notice::Эмулятор: запуск, рисование, сохранение и кнопка «Назад» работают"
