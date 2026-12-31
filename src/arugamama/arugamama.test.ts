import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

import { normalizeJapaneseSpeechText } from "../audio/japaneseSpeechText";
import { buildInitialScript, parseWebMessage, withInitialScript } from "./bridge";
import { webAppHtml } from "./webAppHtml";

type Sign = { c: string; kana: string; say?: string; ex: string; exk: string };
type Lesson = { id: string; kana: string; cards: string[]; a: string[]; ok: number; why: string; go: string };
type Content = {
  SIGNS: Sign[];
  LESSONS: Lesson[];
  WEATHER: { kana: string }[];
  SENSES: { kana: string }[];
  PRACTICES: { id: string }[];
  DEEDS: Record<string, string[]>;
};
const sandbox = { module: { exports: {} } };
vm.runInNewContext(fs.readFileSync("arugamama/web/content.js", "utf8"), sandbox);
const content = sandbox.module.exports as Content;
const strokes = createRequire(import.meta.url)("../../arugamama/web/strokes.json") as Record<string, string[]>;

test("встроенная страница собрана из текущих исходников", () => {
  execFileSync("node", ["scripts/build-arugamama.mjs", "--check"]);
  assert.doesNotMatch(webAppHtml, /__(CONTENT|STROKES|GARDEN|APP)__/u);
});

test("страница ничего не загружает из сети", () => {
  assert.match(webAppHtml, /default-src 'none'/u);
  assert.doesNotMatch(webAppHtml, /(?:src|href)="https?:/u);
});

test("у каждого знака есть порядок черт", () => {
  assert.equal(content.SIGNS.length, 26);
  for (const sign of content.SIGNS) assert.ok((strokes[sign.c]?.length ?? 0) > 0, sign.c);
  assert.equal(strokes["静"]?.length, 14);
  assert.equal(strokes["永"]?.length, 5);
});

test("чтения записаны каной и произносятся", () => {
  const readings = [
    ...content.SIGNS.flatMap((s) => [s.kana, s.exk]),
    ...content.LESSONS.map((l) => l.kana),
    ...content.WEATHER.map((w) => w.kana),
    ...content.SENSES.map((s) => s.kana),
  ];
  for (const reading of readings) {
    assert.match(reading, /^[ぁ-んァ-ヶー]+$/u, reading);
    assert.equal(normalizeJapaneseSpeechText(reading), reading);
  }
});

test("в уроках есть верный ответ и существующая практика", () => {
  const targets = new Set([...content.PRACTICES.map((p) => p.id), "diary"]);
  assert.equal(content.LESSONS.length, 11);
  assert.equal(new Set(content.LESSONS.map((l) => l.id)).size, 11);
  for (const lesson of content.LESSONS) {
    assert.equal(lesson.cards.length, 3, lesson.id);
    assert.ok(lesson.a[lesson.ok], lesson.id);
    assert.ok(targets.has(lesson.go), lesson.id);
  }
});

test("дел много и они не повторяются", () => {
  const all = Object.values(content.DEEDS).flat();
  assert.ok(all.length >= 80, String(all.length));
  assert.equal(new Set(all).size, all.length);
  assert.ok(all.every((deed) => deed.length <= 32));
});

test("мост принимает только известные сообщения", () => {
  assert.deepEqual(parseWebMessage('{"type":"buzz","ms":5000}'), { type: "buzz", ms: 60 });
  assert.deepEqual(parseWebMessage('{"type":"exit"}'), { type: "exit" });
  assert.equal(parseWebMessage('{"type":"open","url":"x"}'), null);
  assert.equal(parseWebMessage("не json"), null);
  const good = { id: "later-1", at: 5, title: "а", body: "б", view: "decisions" };
  assert.deepEqual(
    parseWebMessage(JSON.stringify({ type: "reminders", items: [good, { ...good, at: "x" }, { ...good, view: "url" }, null] })),
    { type: "reminders", items: [good] },
  );
});

test("сохранённое состояние не ломает начальный скрипт", () => {
  const state = JSON.stringify({ v: 1, deeds: [{ t: 1, text: "</script>\u2028'\"" }] });
  const scope = { window: {} as Record<string, unknown> };
  const script = buildInitialScript(state, { top: 23.6, bottom: 0 });
  assert.doesNotMatch(script, /<\/script/u);
  assert.ok(withInitialScript(webAppHtml, script).includes(`<head><script>${script}</script>`));
  vm.runInNewContext(script, scope);
  assert.equal(scope.window.__STATE__, state);
  assert.equal(JSON.stringify(scope.window.__INSETS__), "[24,0]");
});
