// Spielkern: Zustand, Uhr, Geld, Herzen, Verträge, Entscheidungen.
import { euro, round2, clamp } from './util';

import { sfx } from './sound';

/** Ein Tag dauert 3⅓ s – aber nur im Leerlauf. Während einer Aufgabe steht der Kalender.
 *  Drei Tage zwischen zwei Ereignissen ergeben so etwa 10 s Ruhe. */
export const DAY_SECONDS = 10 / 3;
/** Lesepause zwischen Mamas Liebesnachrichten am Monatsende und dem Kontoauszug */
export const MONTH_END_PAUSE = 7;
/** Nach dem letzten Ereignis des Monats rasen die Tage bis zum Zahltag. */
export const FAST_DAY_SECONDS = 0.8;
export const MONTH_DAYS = 30;
export const HOUSEHOLD = 300;
/** Zeit ab dem Öffnen des Links */
export const DECISION_SECONDS = 60;
/** Wer den Link gar nicht öffnet, dem nimmt Mama die Sache nach dieser Zeit ab */
export const UNOPENED_SECONDS = 60;
export const MAX_HEARTS = 5;

export type Part = 'top' | 'phone' | 'computer' | 'papers' | 'overlay';
export type PhoneApp = 'home' | 'whatsapp' | 'bank' | 'kalender';
export type Overlay = null | 'start' | 'pause' | 'statement' | 'lose-money' | 'lose-hearts';

export interface Action {
  label: string;
  run: () => void;
  enabled?: () => boolean;
}
export interface ChatMsg {
  id: number;
  from: 'mama' | 'timmy';
  text: string;
  stamp: string;
  /** Spieltag (absolut), an dem die Nachricht kam */
  abs: number;
  link?: { label: string; page: string };
  voice?: string; // Transkript einer Sprachnachricht
  showText?: boolean;
}
export interface Tx { id: number; month: number; day: number; text: string; amount: number; balance: number }
export interface Mail { id: number; stamp: string; from: string; subject: string; body: string; read: boolean; actions?: Action[] }
export interface Paper {
  id: number; stamp: string; kind: 'brief' | 'prospekt' | 'zettel'; from: string; title: string; body: string;
  read: boolean; big?: string; actions?: Action[];
}
export interface Reminder { id: number; abs: number; text: string; fired: boolean }
export interface Push { id: number; app: 'whatsapp' | 'bank' | 'kalender'; title: string; text: string }
export interface Contract {
  id: number; key?: string; name: string; kind: 'abo' | 'vertrag' | 'rate' | 'extra';
  day: number; startAbs: number; charges: number; maxCharges?: number;
  amount: (n: number) => number;
  desc: string; trial?: boolean; cancelled?: boolean; ended?: boolean;
}
export interface Decision {
  id: string; title: string; emoji: string; page: string;
  /** Erst wenn der Link geöffnet wurde, läuft der eigentliche Zeitbalken. */
  opened: boolean;
  /** Sekunden, die die Aufgabe ungeöffnet herumliegt */
  wait: number;
  elapsed: number; duration: number; nagIdx: number;
  onTimeout: () => void;
}

export interface GameState {
  month: number; t: number; clock: number; lastDay: number;
  running: boolean; over: boolean; overlay: Overlay; monthsDone: number;
  balance: number; hearts: number;
  chat: ChatMsg[]; unreadChat: number;
  tx: Tx[]; mails: Mail[]; papers: Paper[]; reminders: Reminder[];
  contracts: Contract[]; decisions: Decision[]; pushes: Push[];
  scheduled: { abs: number; fn: () => void }[];
  timers: { at: number; fn: () => void }[];
  funk: { datenautomatik: boolean; sperre: boolean; tarif: string };
  flags: Record<string, any>;
  phoneApp: PhoneApp; browserPage: string; history: string[]; computerApp: 'browser' | 'mail';
  openMail: number | null; openPaper: number | null; papersOpen: boolean;
  finePrint: null | { title: string; body: string };
  /** Danke-Seite nach einer Bestellung, ersetzt die Shopseite bis man weiterklickt */
  thanks: null | { page: string; emoji: string; title: string; lines: string[]; action?: { label: string; run: () => void }; at?: number };
  /** Bis zu dieser Spielzeit steht der Kalender (Atempause) */
  holdUntil: number;
  /** Spielzeit, zu der der Kontoauszug erscheint (0 = Monatsende noch nicht erreicht) */
  monthEndAt: number;
  /** Nach einer Aufgabe: Die Pause ersetzt den Rest des Ereignistags, danach beginnt direkt der nächste Tag. */
  skipRestOfDay: boolean;
  calSel: number | null; calMonth: number;
  /** Nachricht, über der die Trennlinie „Neue Nachrichten“ steht */
  chatDivider: number | null;
}

export let S: GameState;
let uid = 1;
export const nid = () => uid++;

// ---------- Rendering-Signale ----------
export const dirty = new Set<Part>();
const ALL: Part[] = ['top', 'phone', 'computer', 'papers', 'overlay'];
export function invalidate(...parts: Part[]) {
  (parts.length ? parts : ALL).forEach((p) => dirty.add(p));
}
/** Hooks, die von außen gesetzt werden (Ereignisse, Effekte). */
export const hooks = {
  setupMonth: (_m: number) => {},
  heart: (_delta: number) => {},
  ping: () => {},
};

// ---------- Kalender-Hilfen ----------
export const today = () => Math.max(1, S.lastDay);
export const abs = (month: number, day: number) => (month - 1) * MONTH_DAYS + day;
export const fromAbs = (a: number) => ({ month: Math.floor((a - 1) / MONTH_DAYS) + 1, day: ((a - 1) % MONTH_DAYS) + 1 });
export const nowAbs = () => abs(S.month, today());
export function dateLabel(a: number) {
  const { month, day } = fromAbs(a);
  return month === S.month ? `Tag ${day}` : `Tag ${day} (Monat ${month})`;
}
export const stamp = () => `Monat ${S.month}, Tag ${today()}`;
export function at(month: number, day: number, fn: () => void) { S.scheduled.push({ abs: abs(month, day), fn }); }
export function atAbs(a: number, fn: () => void) { S.scheduled.push({ abs: a, fn }); }
export function inDays(n: number, fn: () => void) { atAbs(nowAbs() + n, fn); }
/** Verzögerung in Spielsekunden (pausiert mit dem Spiel). */
export function after(sec: number, fn: () => void) { S.timers.push({ at: S.clock + sec, fn }); }
/** Kalender für ein paar Sekunden anhalten, damit der Spieler durchatmen und lesen kann. */
export function hold(sec: number) { S.holdUntil = Math.max(S.holdUntil, S.clock + sec); }
/** Lesepause, die den Rest des aktuellen Tages ersetzt (nach Aufgaben und Plaudernachrichten). */
export function restPause(sec = AFTER_TASK_HOLD) { hold(sec); S.skipRestOfDay = true; }
/** Pause nach jeder erledigten Aufgabe, bevor die Tage weiterlaufen */
export const AFTER_TASK_HOLD = 6;
/** Pause zwischen Bestellen und Bank-Push und zwischen Bank-Push und Mamas Antwort */
export const BANK_DELAY = 1;
export const REACT_DELAY = 4;

// ---------- Spielstart / Monate ----------
export function newGame() {
  uid = 1;
  S = {
    month: 1, t: 0, clock: 0, lastDay: 0,
    running: false, over: false, overlay: 'start', monthsDone: 0,
    balance: 0, hearts: 3,
    chat: [], unreadChat: 0, tx: [], mails: [], papers: [], reminders: [],
    contracts: [], decisions: [], pushes: [], scheduled: [], timers: [],
    funk: { datenautomatik: true, sperre: false, tarif: 'FunkFix Basic (alter Vertrag)' },
    flags: {},
    phoneApp: 'home', browserPage: 'start', history: [], computerApp: 'browser',
    openMail: null, openPaper: null, papersOpen: false, finePrint: null, thanks: null, holdUntil: 0, monthEndAt: 0, skipRestOfDay: false,
    calSel: null, calMonth: 1, chatDivider: null,
  };
  credit(HOUSEHOLD, 'Haushaltsgeld (Miete ist schon weg)', false);
  hooks.setupMonth(1);
  invalidate();
}

export function begin() {
  S.overlay = null;
  S.running = true;
  invalidate();
}

export function togglePause() {
  if (S.over) return;
  if (S.overlay === 'pause') { S.overlay = null; S.running = true; }
  else if (S.overlay === null && S.running) { S.overlay = 'pause'; S.running = false; }
  invalidate('overlay');
}

/** Tag 30 ist erreicht: Mama überschüttet Timmy mit Liebe. Der Kontoauszug kommt erst nach einer Lesepause. */
function startMonthEnd() {
  S.monthEndAt = S.clock + MONTH_END_PAUSE;
  mama('💖💖💖💖💖💖💖💖💖💖💖💖💖💖');
  after(1.2, () => mama('Mein TIMMY!!! 🥹🥹🥹 Was würde ich nur ohne dich machen 😭💕 Du bist das Beste, was mir je passiert ist!!! 🌈✨🦄'));
  after(2.6, () => mama('', { voice: '*schnief* Timmy... ich bin so stolz auf dich... *schnief* ... mein kleiner Finanzminister... ich hab dich so lieb 😭💖' }));
}

function endMonth() {
  S.running = false;
  for (const d of [...S.decisions]) { d.onTimeout(); closeDecision(d.id); }
  if (S.over) return;
  S.monthsDone++;
  S.timers = [];
  S.monthEndAt = 0;
  sfx('fanfare');
  credit(HOUSEHOLD, 'Haushaltsgeld (Miete ist schon weg)');
  S.overlay = 'statement';
  invalidate();
}

export function nextMonth() {
  S.month++;
  S.t = 0;
  S.lastDay = 0;
  S.calMonth = S.month;
  S.calSel = null;
  S.overlay = null;
  S.monthEndAt = 0;
  hooks.setupMonth(S.month);
  S.running = true;
  invalidate();
}

export function lose(kind: 'money' | 'hearts') {
  if (S.over) return;
  S.over = true;
  S.running = false;
  invalidate();
  setTimeout(() => { S.overlay = kind === 'money' ? 'lose-money' : 'lose-hearts'; sfx('lose'); invalidate('overlay'); }, 1800);
}

// ---------- Geld ----------
export function pay(amount: number, text: string) {
  amount = round2(amount);
  if (amount <= 0 || S.over) return;
  S.balance = round2(S.balance - amount);
  S.tx.unshift({ id: nid(), month: S.month, day: today(), text, amount: -amount, balance: S.balance });
  const bal = S.balance;
  const notify = () => { push('bank', 'Meine Bank', `Abbuchung −${euro(amount)} · ${text}\nKontostand: ${euro(bal)}`); sfx('debit'); };
  invalidate('phone', 'computer');
  if (S.balance < 0) { notify(); lose('money'); return; }
  after(BANK_DELAY, notify); // kurzer Versatz: erst Klick, dann Bank
}

export function credit(amount: number, text: string, notify = true) {
  S.balance = round2(S.balance + amount);
  S.tx.unshift({ id: nid(), month: S.month, day: S.lastDay || (S.month > 1 ? MONTH_DAYS : 1), text, amount, balance: S.balance });
  if (notify) { push('bank', 'Meine Bank', `+${euro(amount)} ${text}\nKontostand: ${euro(S.balance)}`); sfx('credit'); }
  invalidate('phone');
}

// ---------- Herzen ----------
/** Herzen ändern sich kurz nach dem Klick, vor der Bank-Nachricht. */
export const HEART_DELAY = 0.5;
export function changeHeartsSoon(delta: number) { after(HEART_DELAY, () => changeHearts(delta)); }
export function changeHearts(delta: number) {
  if (S.over) return;
  S.hearts = clamp(S.hearts + delta, 0, MAX_HEARTS);
  hooks.heart(delta);
  if (delta) sfx(delta > 0 ? 'heartUp' : 'heartDown');
  invalidate('top');
  if (S.hearts <= 0) lose('hearts');
}

// ---------- Nachrichten ----------
export function push(app: Push['app'], title: string, text: string) {
  const p = { id: nid(), app, title, text };
  S.pushes.push(p);
  if (S.pushes.length > 3) S.pushes.shift();
  invalidate('phone');
  setTimeout(() => dismissPush(p.id), app === 'bank' ? 6500 : 5000);
}
export function dismissPush(id: number) {
  if (!S.pushes.some((p) => p.id === id)) return;
  S.pushes = S.pushes.filter((p) => p.id !== id);
  invalidate('phone');
}

export function mama(text: string, opts: { link?: ChatMsg['link']; voice?: string; nag?: boolean } = {}) {
  const { nag, ...rest } = opts;
  // Schreibt Mama an einem neuen Tag, wandert die Trennlinie „Neue Nachrichten“ hierher.
  const last = S.chat[S.chat.length - 1];
  const id = nid();
  if (!last || nowAbs() > last.abs) S.chatDivider = id;
  S.chat.push({ id, from: 'mama', text, stamp: `Tag ${today()}`, abs: nowAbs(), ...rest });
  sfx(nag ? 'nag' : 'msg');
  if (S.phoneApp !== 'whatsapp') {
    S.unreadChat++;
    push('whatsapp', 'Mama 💖', opts.voice ? '🎤 Sprachnachricht' : text);
  }
  invalidate('phone');
}
export function timmy(text: string) {
  S.chat.push({ id: nid(), from: 'timmy', text, stamp: `Tag ${today()}`, abs: nowAbs() });
  sfx('sent');
  invalidate('phone');
}

export function sendMail(from: string, subject: string, body: string, actions?: Action[]) {
  S.mails.unshift({ id: nid(), stamp: stamp(), from, subject, body, read: false, actions });
  invalidate('computer');
}
export function sendPaper(p: Omit<Paper, 'id' | 'stamp' | 'read'>) {
  S.papers.unshift({ ...p, id: nid(), stamp: stamp(), read: false });
  invalidate('papers');
}

// ---------- Verträge ----------
export function addContract(c: Omit<Contract, 'id' | 'day' | 'charges'>): Contract {
  const k: Contract = { ...c, id: nid(), day: fromAbs(c.startAbs).day, charges: 0 };
  S.contracts.push(k);
  invalidate('computer');
  return k;
}
export function nextCharge(c: Contract) {
  let a = Math.max(c.startAbs, nowAbs() + 1);
  while (fromAbs(a).day !== c.day) a++;
  return a;
}

// ---------- Entscheidungen ----------
export function openDecision(d: Omit<Decision, 'elapsed' | 'duration' | 'nagIdx' | 'opened' | 'wait'>) {
  S.decisions.push({ ...d, opened: false, wait: 0, elapsed: 0, duration: DECISION_SECONDS, nagIdx: 0 });
  if (S.thanks?.page === d.page) S.thanks = null;
  invalidate('top', 'computer', 'papers');
}
export const isOpen = (id: string) => S.decisions.some((d) => d.id === id);
/** Aufgabe offen UND ihr Link wurde schon geöffnet */
export const isStarted = (id: string) => S.decisions.some((d) => d.id === id && d.opened);
export function closeDecision(id: string) {
  const i = S.decisions.findIndex((d) => d.id === id);
  if (i < 0) return false;
  S.decisions.splice(i, 1);
  restPause();
  invalidate('top', 'computer', 'papers');
  return true;
}
export function showThanks(t: NonNullable<GameState['thanks']>) { S.thanks = { ...t, at: Date.now() }; invalidate('computer'); }
export function closeThanks() { S.thanks = null; invalidate('computer'); }

// ---------- Computer ----------
export function openPage(page: string) {
  if (S.browserPage !== page) S.history.push(S.browserPage);
  S.browserPage = page;
  S.computerApp = 'browser';
  S.finePrint = null;
  if (S.thanks && S.thanks.page !== page) S.thanks = null;
  // Der Zeitbalken einer Aufgabe startet erst, wenn ihre Seite geöffnet wird.
  for (const d of S.decisions) if (d.page === page && !d.opened) { d.opened = true; d.nagIdx = 0; invalidate('top'); }
  hooks.ping();
  invalidate('computer', 'top');
}
export function back() {
  const p = S.history.pop();
  if (p) { S.browserPage = p; S.finePrint = null; invalidate('computer'); }
}
export function openFine(title: string, body: string) { S.finePrint = { title, body }; invalidate('computer', 'top'); }
export function closeFine() { S.finePrint = null; invalidate('computer', 'top'); }

// ---------- Zeit ----------
/** Beim Lesen (Kleingedrucktes, Posteingang) steht die Zeit komplett. */
export const isReading = () => !!S.finePrint || S.computerApp === 'mail';
/** Drängeln, wenn der Link noch nicht geöffnet wurde (Sekunden seit Eingang) */
const NAGS_UNOPENED: [number, string][] = [
  [20, 'Timmy? Hast du meine Nachricht gesehen? 🙂👀'],
  [40, 'TIMMYYY 😤 Mach mal den Link auf!!! 👀👀⏰'],
];
/** Drängeln, während Timmy auf der Seite ist (Sekunden seit Öffnen) */
const NAGS_OPENED: [number, string][] = [
  [30, 'Und? Hast du es schon? 🙂'],
  [45, 'TIMMYYY 😤 Wie lange dauert das denn?? ⏰⏰'],
  [54, 'HALLOOOO?!? 😩😩😩🙏🙏🙏⏳⏳⏳ Sonst mach ich das selbst!!!'],
];

export function tick(dt: number) {
  if (!S.running || S.over) return;
  S.clock += dt;

  // Es gibt immer höchstens eine Aufgabe. Solange sie offen ist, steht der Kalender.
  for (const d of [...S.decisions]) {
    let timedOut = false;
    if (!d.opened) {
      if (!isReading()) d.wait += dt;
      while (d.nagIdx < NAGS_UNOPENED.length && d.wait >= NAGS_UNOPENED[d.nagIdx][0]) mama(NAGS_UNOPENED[d.nagIdx++][1], { nag: true });
      if (d.wait >= UNOPENED_SECONDS) {
        mama('Du antwortest ja nicht... Dann mach ich das eben selbst!! 😤💅 Ich nehm einfach das Beste!');
        timedOut = true;
      }
    } else {
      if (!isReading()) d.elapsed += dt; // Lesen hält die Zeit an
      while (d.nagIdx < NAGS_OPENED.length && d.elapsed >= NAGS_OPENED[d.nagIdx][0]) mama(NAGS_OPENED[d.nagIdx++][1], { nag: true });
      if (d.elapsed >= d.duration) {
        mama('Dann mach ich das eben selbst!! 😤💅 Ich nehm einfach das Beste!');
        timedOut = true;
      }
    }
    if (timedOut) {
      sfx('fail');
      d.onTimeout();
      closeDecision(d.id);
      if (S.over) return;
    }
  }

  const due = S.timers.filter((x) => x.at <= S.clock);
  if (due.length) {
    S.timers = S.timers.filter((x) => x.at > S.clock);
    due.forEach((x) => x.fn());
  }

  const busy = () => S.decisions.length > 0 || S.over || S.clock < S.holdUntil || isReading();
  if (busy()) return;
  runDue();
  if (busy()) return;

  // Leerlauf: Die Tage vergehen.
  // Die Pause nach einer Aufgabe zählt als Rest des Ereignistags.
  if (S.skipRestOfDay) {
    S.skipRestOfDay = false;
    S.t = Math.max(S.t, Math.min(S.lastDay, MONTH_DAYS) * DAY_SECONDS - 0.001);
  }
  // Nichts mehr geplant in diesem Monat? Dann laufen die Tage schnell (stille Abbuchungen poppen kurz hintereinander auf).
  const monthEnd = abs(S.month, MONTH_DAYS);
  const quiet = !S.scheduled.some((x) => x.abs <= monthEnd) && !debitPending(monthEnd);
  S.t = Math.min(S.t + dt * (quiet ? DAY_SECONDS / FAST_DAY_SECONDS : 1), MONTH_DAYS * DAY_SECONDS);
  const day = Math.min(MONTH_DAYS, Math.floor(S.t / DAY_SECONDS) + 1);
  while (S.lastDay < day && !S.over && !S.decisions.length) {
    S.lastDay++;
    onDay();
  }
  if (S.t >= MONTH_DAYS * DAY_SECONDS && S.lastDay === MONTH_DAYS && !S.decisions.length && !S.over && !S.scheduled.some((s) => s.abs <= nowAbs())) {
    if (!S.monthEndAt) startMonthEnd();
    else if (S.clock >= S.monthEndAt) endMonth();
  }
}

/** Steht bis zum Tag `until` (absolut) noch eine stille Abbuchung an? */
function debitPending(until: number) {
  const now = nowAbs();
  return S.contracts.some((c) => {
    if (c.ended || c.cancelled) return false;
    for (let a = Math.max(now + 1, c.startAbs); a <= until; a++) if (fromAbs(a).day === c.day) return c.amount(c.charges) > 0;
    return false;
  });
}

/** Fällige Ereignisse nacheinander abarbeiten, bis eines eine Aufgabe öffnet. */
function runDue() {
  const a = nowAbs();
  while (!S.over && !S.decisions.length && S.clock >= S.holdUntil) {
    const i = S.scheduled.findIndex((s) => s.abs <= a);
    if (i < 0) break;
    const [s] = S.scheduled.splice(i, 1);
    s.fn();
  }
}

function onDay() {
  const a = nowAbs();
  // stille Abbuchungen
  for (const c of S.contracts) {
    if (c.ended || S.over) continue;
    if (a < c.startAbs || fromAbs(a).day !== c.day) continue;
    if (c.cancelled) { c.ended = true; continue; }
    const amt = round2(c.amount(c.charges));
    c.charges++;
    if (c.maxCharges && c.charges >= c.maxCharges) c.ended = true;
    if (amt > 0) pay(amt, c.name);
  }
  // Kalender-Erinnerungen
  for (const r of S.reminders) {
    if (!r.fired && r.abs === a) { r.fired = true; push('kalender', 'Kalender', '📅 ' + r.text); sfx('bell'); }
  }
  // geplante Ereignisse
  runDue();
  invalidate('top', 'phone', 'computer');
}
