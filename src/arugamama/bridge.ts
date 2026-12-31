export interface Reminder {
  id: string;
  at: number;
  title: string;
  body: string;
  view: "decisions" | "home";
}

/** Сообщения, которые веб-часть «Аругамамы» отправляет оболочке. */
export type WebMessage =
  | { type: "save"; state: string }
  | { type: "speak"; text: string }
  | { type: "buzz"; ms: number }
  | { type: "theme"; dark: boolean }
  | { type: "reminders"; items: Reminder[] }
  | { type: "askNotify" }
  | { type: "dial" }
  | { type: "ready" }
  | { type: "exit" };

const MAX_STATE_LENGTH = 4_000_000;
const MAX_REMINDERS = 60;

const parseReminder = (value: unknown): Reminder | null => {
  if (!value || typeof value !== "object") return null;
  const { id, at, title, body, view } = value as Record<string, unknown>;
  if (typeof id !== "string" || typeof title !== "string" || typeof body !== "string") return null;
  if (typeof at !== "number" || !Number.isFinite(at)) return null;
  if (view !== "decisions" && view !== "home") return null;
  return { id: id.slice(0, 80), at, title: title.slice(0, 80), body: body.slice(0, 160), view };
};

export const parseWebMessage = (raw: string): WebMessage | null => {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const message = value as Record<string, unknown>;
  switch (message.type) {
    case "save":
      return typeof message.state === "string" && message.state.length <= MAX_STATE_LENGTH
        ? { type: "save", state: message.state }
        : null;
    case "speak":
      return typeof message.text === "string" && message.text.length <= 200
        ? { type: "speak", text: message.text }
        : null;
    case "buzz":
      return typeof message.ms === "number" && Number.isFinite(message.ms)
        ? { type: "buzz", ms: Math.min(60, Math.max(1, message.ms)) }
        : null;
    case "theme":
      return typeof message.dark === "boolean" ? { type: "theme", dark: message.dark } : null;
    case "reminders":
      return Array.isArray(message.items)
        ? {
            type: "reminders",
            items: message.items
              .map(parseReminder)
              .filter((item): item is Reminder => item !== null)
              .slice(0, MAX_REMINDERS),
          }
        : null;
    case "askNotify":
    case "dial":
    case "ready":
    case "exit":
      return { type: message.type };
    default:
      return null;
  }
};

/** Вставляет сохранённое состояние прямо в страницу, чтобы оно было готово до первого экрана. */
export const withInitialScript = (html: string, script: string): string =>
  html.replace("<head>", () => `<head><script>${script}</script>`);

/** Скрипт начального состояния: сохранённые данные и отступы экрана. */
export const buildInitialScript = (
  state: string | null,
  insets: { top: number; bottom: number },
): string => {
  const encoded = JSON.stringify(state)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  return `window.__STATE__=${encoded};window.__INSETS__=[${Math.round(insets.top)},${Math.round(insets.bottom)}];true;`;
};
