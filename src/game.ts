// Spielkern: Zustand, Uhr, Geld, Herzen, Verträge, Entscheidungen.
import { euro, round2, clamp } from './util';

export const DAY_SECONDS = 10; // 30 Tage × 10 s = 5 Minuten pro Monat
export const MONTH_DAYS = 30;
export const HOUSEHOLD = 300;
export const DECISION_SECONDS = 25;
export const MAX_HEARTS = 10;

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
  calSel: number | null; calMonth: number;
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

// ---------- Spielstart / Monate ----------
export function newGame() {
  uid = 1;
  S = {
    month: 1, t: 0, clock: 0, lastDay: 0,
    running: false, over: false, overlay: 'start', monthsDone: 0,
    balance: 0, hearts: 5,
    chat: [], unreadChat: 0, tx: [], mails: [], papers: [], reminders: [],
    contracts: [], decisions: [], pushes: [], scheduled: [], timers: [],
    funk: { datenautomatik: true, sperre: false, tarif: 'FunkFix Basic (alter Vertrag)' },
    flags: {},
    phoneApp: 'home', browserPage: 'start', history: [], computerApp: 'browser',
    openMail: null, openPaper: null, papersOpen: false, finePrint: null,
    calSel: null, calMonth: 1,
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

function endMonth() {
  S.running = false;
  for (const d of [...S.decisions]) { d.onTimeout(); closeDecision(d.id); }
  if (S.over) return;
  S.monthsDone++;
  S.timers = [];
  mama('💖💖💖💖💖💖💖💖💖💖💖💖💖💖');
  mama('Mein TIMMY!!! 🥹🥹🥹 Was würde ich nur ohne dich machen 😭💕 Du bist das Beste, was mir je passiert ist!!! 🌈✨🦄');
  mama('', { voice: '*schnief* Timmy... ich bin so stolz auf dich... *schnief* ... mein kleiner Finanzminister... ich hab dich so lieb 😭💖' });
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
  hooks.setupMonth(S.month);
  S.running = true;
  invalidate();
}

export function lose(kind: 'money' | 'hearts') {
  if (S.over) return;
  S.over = true;
  S.running = false;
  invalidate();
  setTimeout(() => { S.overlay = kind === 'money' ? 'lose-money' : 'lose-hearts'; invalidate('overlay'); }, 1800);
}

// ---------- Geld ----------
export function pay(amount: number, text: string) {
  amount = round2(amount);
  if (amount <= 0 || S.over) return;
  S.balance = round2(S.balance - amount);
  S.tx.unshift({ id: nid(), month: S.month, day: today(), text, amount: -amount, balance: S.balance });
  push('bank', 'Meine Bank', `Abbuchung −${euro(amount)} · ${text}\nKontostand: ${euro(S.balance)}`);
  invalidate('phone', 'computer');
  if (S.balance < 0) lose('money');
}

export function credit(amount: number, text: string, notify = true) {
  S.balance = round2(S.balance + amount);
  S.tx.unshift({ id: nid(), month: S.month, day: S.lastDay || (S.month > 1 ? MONTH_DAYS : 1), text, amount, balance: S.balance });
  if (notify) push('bank', 'Meine Bank', `+${euro(amount)} ${text}\nKontostand: ${euro(S.balance)}`);
  invalidate('phone');
}

// ---------- Herzen ----------
export function changeHearts(delta: number) {
  if (S.over) return;
  S.hearts = clamp(S.hearts + delta, 0, MAX_HEARTS);
  hooks.heart(delta);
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

export function mama(text: string, opts: { link?: ChatMsg['link']; voice?: string } = {}) {
  S.chat.push({ id: nid(), from: 'mama', text, stamp: `Tag ${today()}`, ...opts });
  if (S.phoneApp !== 'whatsapp') {
    S.unreadChat++;
    push('whatsapp', 'Mama 💖', opts.voice ? '🎤 Sprachnachricht' : text);
  }
  invalidate('phone');
}
export function timmy(text: string) {
  S.chat.push({ id: nid(), from: 'timmy', text, stamp: `Tag ${today()}` });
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
export function openDecision(d: Omit<Decision, 'elapsed' | 'duration' | 'nagIdx'>) {
  S.decisions.push({ ...d, elapsed: 0, duration: DECISION_SECONDS, nagIdx: 0 });
  invalidate('top', 'computer', 'papers');
}
export const isOpen = (id: string) => S.decisions.some((d) => d.id === id);
export function closeDecision(id: string) {
  const i = S.decisions.findIndex((d) => d.id === id);
  if (i < 0) return false;
  S.decisions.splice(i, 1);
  invalidate('top', 'computer', 'papers');
  return true;
}

// ---------- Computer ----------
export function openPage(page: string) {
  if (S.browserPage !== page) S.history.push(S.browserPage);
  S.browserPage = page;
  S.computerApp = 'browser';
  S.finePrint = null;
  hooks.ping();
  invalidate('computer');
}
export function back() {
  const p = S.history.pop();
  if (p) { S.browserPage = p; S.finePrint = null; invalidate('computer'); }
}
export function openFine(title: string, body: string) { S.finePrint = { title, body }; invalidate('computer'); }
export function closeFine() { S.finePrint = null; invalidate('computer'); }

// ---------- Zeit ----------
const NAGS: [number, string][] = [
  [9, 'Timmy? 🙂'],
  [16, 'TIMMYYY 😤 Hast du das gesehen?? 👀👀⏰'],
  [21, 'HALLOOOO?!? 😩😩😩🙏🙏🙏⏳⏳⏳ Sonst mach ich das selbst!!!'],
];

export function tick(dt: number) {
  if (!S.running || S.over) return;
  S.clock += dt;
  S.t += dt;

  for (const d of [...S.decisions]) {
    d.elapsed += dt * (S.finePrint ? 0.25 : 1); // Kleingedrucktes verlangsamt den Balken
    while (d.nagIdx < NAGS.length && d.elapsed >= NAGS[d.nagIdx][0]) mama(NAGS[d.nagIdx++][1]);
    if (d.elapsed >= d.duration) {
      mama('Dann mach ich das eben selbst!! 😤💅 Ich nehm einfach das Beste!');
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

  const day = Math.min(MONTH_DAYS, Math.floor(S.t / DAY_SECONDS) + 1);
  while (S.lastDay < day && !S.over) {
    S.lastDay++;
    onDay();
  }
  if (S.t >= MONTH_DAYS * DAY_SECONDS && !S.over) endMonth();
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
  // geplante Ereignisse
  const due = S.scheduled.filter((s) => s.abs <= a);
  S.scheduled = S.scheduled.filter((s) => s.abs > a);
  for (const s of due) if (!S.over) s.fn();
  // Kalender-Erinnerungen
  for (const r of S.reminders) {
    if (!r.fired && r.abs === a) { r.fired = true; push('kalender', 'Kalender', '📅 ' + r.text); }
  }
  invalidate('top', 'phone', 'computer');
}
