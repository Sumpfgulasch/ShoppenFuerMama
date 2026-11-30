// Darstellung: Schreibtisch, Smartphone, Computer, Papierstapel, Overlays.
import * as G from './game';
import { S, Part } from './game';
import { h, euro, svg } from './util';
import { pages, pageOrder } from './pages';
import { person, boxes, door } from './art';
import { sfx, unlockAudio, toggleMute, isMuted } from './sound';

const el = {} as Record<'stage' | 'top' | 'screen' | 'monitor' | 'phone' | 'phoneApp' | 'pushes' | 'papers' | 'papersModal' | 'overlay', HTMLElement>;
let lastChatLen = 0;
let lastTick = 0;

// ---------------------------------------------------------------------
export function mount(stage: HTMLElement) {
  el.stage = stage;
  stage.append(
    h('div', { class: 'wall' },
      h('div', { class: 'window' }, h('div', { class: 'sun' }), h('div', { class: 'cloud c1' }), h('div', { class: 'cloud c2' }), h('div', { class: 'win-cross' })),
      h('div', { class: 'poster' }, h('div', { class: 'poster-in' }, '🎮', h('small', {}, 'LEVEL UP'))),
      h('div', { class: 'shelf' }, h('span', {}, '📚'), h('span', {}, '🏆'), h('span', {}, '🪴'))),
    h('div', { class: 'desk' }, h('div', { class: 'desk-edge' })),
    h('div', { class: 'lamp' }, h('div', { class: 'lamp-head' }), h('div', { class: 'lamp-arm' }), h('div', { class: 'lamp-foot' })),
    h('div', { class: 'mug' }, h('span', {}, '♥')),
    (el.monitor = h('div', { class: 'monitor' }, (el.screen = h('div', { class: 'screen' })))),
    h('div', { class: 'monitor-neck' }), h('div', { class: 'monitor-foot' }),
    h('div', { class: 'keyboard' }, Array.from({ length: 36 }, () => h('i'))), h('div', { class: 'mouse' }),
    (el.papers = h('button', { class: 'papers', title: 'Papierstapel', onclick: () => { S.papersOpen = true; G.invalidate('papers'); } })),
    h('div', { class: 'phone-stand' }),
    (el.phone = h('div', { class: 'phone' },
      h('div', { class: 'phone-screen' },
        (el.phoneApp = h('div', { class: 'phone-app' })),
        (el.pushes = h('div', { class: 'pushes' })),
        h('button', { class: 'home-bar', title: 'Home', onclick: () => openApp('home') })))),
    (el.top = h('div', { class: 'topbar' })),
    (el.papersModal = h('div', { class: 'papers-modal' })),
    (el.overlay = h('div', { class: 'overlay' })),
  );
  G.hooks.heart = heartFx;
  G.hooks.ping = () => { el.monitor.classList.remove('ping'); void el.monitor.offsetWidth; el.monitor.classList.add('ping'); };
}

// ---------------------------------------------------------------------
export function render() {
  if (!G.dirty.size) return;
  const parts = [...G.dirty];
  G.dirty.clear();
  const fns: Record<Part, () => void> = {
    top: () => renderTop(),
    phone: () => { keep(el.phoneApp, renderPhone); renderPushes(); },
    computer: () => keep(el.screen, renderComputer),
    papers: () => keep(el.papersModal, renderPapers),
    overlay: () => renderOverlay(),
  };
  for (const p of parts) fns[p]();
}

/** Scrollpositionen und Fokus über ein Neu-Rendern retten. */
function keep(container: HTMLElement, fn: () => void) {
  const scrolls = [...container.querySelectorAll<HTMLElement>('[data-scroll]')].map((e) => [e.dataset.scroll!, e.scrollTop] as const);
  const active = document.activeElement as HTMLInputElement | null;
  const key = active && container.contains(active) ? active.dataset.key : undefined;
  const sel = key ? [active!.selectionStart ?? 0, active!.selectionEnd ?? 0] : [0, 0];
  fn();
  for (const [k, top] of scrolls) {
    const e = container.querySelector<HTMLElement>(`[data-scroll="${k}"]`);
    if (e) e.scrollTop = top;
  }
  if (key) {
    const e = container.querySelector<HTMLInputElement>(`[data-key="${key}"]`);
    if (e) { e.focus(); e.setSelectionRange(sel[0], sel[1]); }
  }
}

/** Pro Frame: Balken und Countdowns ohne Neu-Rendern aktualisieren. */
export function update() {
  const fill = el.top.querySelector<HTMLElement>('.daybar-fill');
  if (fill) fill.style.width = `${Math.min(100, (S.t / (G.MONTH_DAYS * G.DAY_SECONDS)) * 100)}%`;
  for (const d of S.decisions) {
    const chip = el.top.querySelector<HTMLElement>(`[data-todo="${d.id}"]`);
    const bar = chip?.querySelector<HTMLElement>('.todo-fill');
    if (!chip || !bar) continue;
    if (!d.opened) {
      // Noch nicht geöffnet: grauer Balken, Mama verliert langsam die Geduld
      bar.style.width = `${Math.max(0, 1 - d.wait / G.UNOPENED_SECONDS) * 100}%`;
      bar.style.background = '#9b8fb0';
      continue;
    }
    const left = Math.max(0, 1 - d.elapsed / d.duration);
    bar.style.width = `${left * 100}%`;
    bar.style.background = left > 0.5 ? '#3ccf7a' : left > 0.25 ? '#ffb020' : '#ff4d5e';
    chip.classList.toggle('urgent', left <= 0.15 && !G.isReading());
    chip.classList.toggle('slow', G.isReading());
    // Ticken in den letzten 5 Sekunden
    const sec = Math.ceil(d.duration - d.elapsed);
    if (S.running && !G.isReading() && sec <= 5 && sec > 0 && sec !== lastTick) { lastTick = sec; sfx('tick'); }
  }
  const now = Date.now();
  el.stage.querySelectorAll<HTMLElement>('[data-cd]').forEach((e) => {
    let left = Number(e.dataset.cd) - now;
    if (left < 0) left = (left % 600000) + 600000; // Fake-Countdown startet einfach neu
    const s = Math.floor(left / 1000);
    e.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  });
}

function heartFx(delta: number) {
  if (!delta) return;
  const f = h('div', { class: 'heart-float ' + (delta > 0 ? 'up' : 'down') }, delta > 0 ? `+${delta} ❤️` : `${delta} 💔`);
  el.stage.append(f);
  setTimeout(() => f.remove(), 1600);
}

// ---------------------------------------------------------------------
// Obere Leiste: Monat, Tage, To-dos, Herzen
function renderTop() {
  const day = G.today();
  el.top.replaceChildren(
    h('div', { class: 'month' },
      h('div', { class: 'month-label' }, h('b', {}, `Monat ${S.month}`),
        h('span', {}, (G.isReading() ? '⏸ Zeit steht · ' : S.decisions.length ? '⏸ Kalender wartet · ' : '') + `Tag ${S.lastDay ? day : 1} / ${G.MONTH_DAYS}`)),
      h('div', { class: 'daybar' },
        h('div', { class: 'daybar-fill' }),
        Array.from({ length: G.MONTH_DAYS }, (_, i) => h('i', { class: i + 1 === day ? 'now' : '' })))),
    h('div', { class: 'todos' },
      S.decisions.length
        ? S.decisions.map((d) => h('button', { class: 'todo' + (d.opened ? '' : ' new'), 'data-todo': d.id, onclick: () => G.openPage(d.page), title: 'Seite am Computer öffnen' },
            h('span', { class: 'todo-emoji' }, d.emoji),
            h('div', { class: 'todo-body' },
              h('span', { class: 'todo-title' }, d.title),
              d.opened ? null : h('span', { class: 'todo-hint' }, ' · Link öffnen'),
              h('div', { class: 'todo-bar' }, h('div', { class: 'todo-fill' })))))
        : h('div', { class: 'todo-empty' }, 'Keine Aufgaben. Mama ist gerade beschäftigt 😌')),
    h('div', { class: 'hearts', title: `Mamas Laune: ${S.hearts} von ${G.MAX_HEARTS}` },
      h('span', { class: 'hearts-label' }, 'Mamas Laune'),
      h('div', {}, Array.from({ length: G.MAX_HEARTS }, (_, i) => h('span', { class: 'heart' + (i < S.hearts ? ' on' : '') }, '❤')))),
    h('button', { class: 'pause-btn', title: isMuted() ? 'Ton an' : 'Ton aus', onclick: () => { unlockAudio(); toggleMute(); G.invalidate('top'); } }, isMuted() ? '🔇' : '🔊'),
    h('button', { class: 'pause-btn', title: 'Pause (Leertaste)', onclick: () => G.togglePause() }, '⏸'),
  );
}

// ---------------------------------------------------------------------
// Smartphone
function renderPhone() {
  let app: HTMLElement;
  if (S.phoneApp === 'whatsapp') app = whatsapp();
  else if (S.phoneApp === 'bank') app = bank();
  else if (S.phoneApp === 'kalender') app = calendar();
  else app = home();
  el.phoneApp.replaceChildren(
    h('div', { class: 'status' }, h('span', {}, `Tag ${G.today()}`), h('span', { class: 'notch' }), h('span', {}, '📶 🔋')),
    app);
  if (S.phoneApp === 'whatsapp') {
    const chat = el.phoneApp.querySelector<HTMLElement>('.chat');
    if (chat && S.chat.length !== lastChatLen) requestAnimationFrame(() => (chat.scrollTop = chat.scrollHeight));
    lastChatLen = S.chat.length;
  }
}

/**
 * Push-Banner werden nicht neu gezeichnet, sondern abgeglichen: Nur neue Banner
 * fahren ein, nur entfernte fahren aus. (Vorher startete bei jedem Neuzeichnen des
 * Handys die Einflug-Animation von vorn – eine Nachricht wirkte wie drei.)
 */
function renderPushes() {
  const ids = new Set(S.pushes.map((p) => String(p.id)));
  el.pushes.querySelectorAll<HTMLElement>('.push').forEach((n) => {
    if (!ids.has(n.dataset.id!) && !n.classList.contains('out')) {
      n.classList.add('out');
      setTimeout(() => n.remove(), 250);
    }
  });
  for (const p of S.pushes) {
    if (el.pushes.querySelector(`[data-id="${p.id}"]`)) continue;
    el.pushes.append(h('button', {
      class: 'push push-' + p.app, 'data-id': p.id,
      onclick: () => { openApp(p.app); G.dismissPush(p.id); },
    }, h('div', { class: 'push-icon' }, appIcon(p.app)), h('div', {}, h('b', {}, p.title), h('div', { class: 'push-text' }, p.text))));
  }
}

const appIcon = (app: string) => ({ whatsapp: '💬', bank: '€', kalender: '📅' } as Record<string, string>)[app] ?? '';

function openApp(app: G.PhoneApp) {
  S.phoneApp = app;
  if (app === 'whatsapp') { S.unreadChat = 0; lastChatLen = -1; }
  G.invalidate('phone');
}

function home() {
  const icon = (app: G.PhoneApp, label: string, cls: string, badge = 0, inner: string | Node | null = appIcon(app)) =>
    h('button', { class: 'app-icon', onclick: () => openApp(app) },
      h('div', { class: 'icon ' + cls }, inner, badge ? h('span', { class: 'badge' }, badge) : null), h('span', {}, label));
  return h('div', { class: 'app home' },
    h('div', { class: 'home-clock' }, h('b', {}, `Tag ${G.today()}`), h('span', {}, `Monat ${S.month}`)),
    h('div', { class: 'home-grid' },
      icon('whatsapp', 'WhatsApp', 'ic-wa', S.unreadChat),
      icon('bank', 'Banking', 'ic-bank'),
      icon('kalender', 'Kalender', 'ic-cal', 0, h('div', { class: 'cal-ic' }, h('small', {}, 'TAG'), h('b', {}, String(G.today()))))),
    h('div', { class: 'home-hint' }, 'Tippe auf eine App'));
}

function appHead(title: string, cls: string, extra?: Node | null) {
  return h('div', { class: 'app-head ' + cls }, h('button', { class: 'back', onclick: () => openApp('home') }, '‹'), h('div', { class: 'app-title' }, title), extra ?? null);
}

function whatsapp() {
  return h('div', { class: 'app wa' },
    appHead('', 'wa-head', h('div', { class: 'wa-contact' }, svg(person('mama'), 'avatar'), h('div', {}, h('b', {}, 'Mama 💖'), h('small', {}, S.decisions.length ? 'schreibt…' : 'online')))),
    h('div', { class: 'chat', 'data-scroll': 'chat' },
      S.chat.map((m) => [
        m.id === S.chatDivider ? h('div', { class: 'chat-divider' }, h('span', {}, 'Neue Nachrichten')) : null,
        h('div', { class: 'bubble ' + m.from },
        m.voice
          ? h('button', { class: 'voice', onclick: () => { m.showText = !m.showText; G.invalidate('phone'); } },
              h('span', { class: 'play' }, '▶'), h('span', { class: 'wave' }, Array.from({ length: 18 }, (_, i) => h('i', { style: { height: 4 + ((i * 37) % 14) + 'px' } }))), h('small', {}, '0:' + String(8 + (m.id % 40)).padStart(2, '0')))
          : null,
        m.voice && m.showText ? h('div', { class: 'transcript' }, '„' + m.voice + '“') : null,
        m.text ? h('div', {}, m.text) : null,
        m.link ? h('button', { class: 'wa-link', onclick: () => G.openPage(m.link!.page) }, h('b', {}, '🔗 ' + m.link.label), h('small', {}, 'Tippen: am Computer öffnen')) : null,
        h('span', { class: 'time' }, m.stamp))])),
    h('div', { class: 'wa-replies' }, ['👍', 'Mach ich!', 'Moment…', '🙄'].map((t) => h('button', { onclick: () => quickReply(t) }, t))));
}

function quickReply(t: string) {
  G.timmy(t);
  if (Math.random() < 0.6) G.after(1.2, () => G.mama(['😘', '💖💖💖', 'Du bist der Beste!!! 🥰', '🙏✨', 'Hab dich lieb 💕'][Math.floor(Math.random() * 5)]));
}

function bank() {
  return h('div', { class: 'app bank' },
    appHead('Meine Bank', 'bank-head'),
    h('div', { class: 'bank-card' }, h('small', {}, 'Girokonto · Haushalt'), h('div', { class: 'bank-bal' + (S.balance < 50 ? ' low' : '') }, euro(S.balance)), h('small', {}, 'Verfügbar')),
    h('div', { class: 'bank-sub' }, 'Umsätze'),
    h('div', { class: 'bank-list', 'data-scroll': 'bank' },
      S.tx.length ? S.tx.map((t) => h('div', { class: 'tx' },
        h('div', {}, h('b', {}, t.text), h('small', {}, `Monat ${t.month}, Tag ${t.day}`)),
        h('span', { class: t.amount < 0 ? 'neg' : 'pos' }, (t.amount > 0 ? '+' : '') + euro(t.amount)))) : h('p', { class: 'muted' }, 'Keine Umsätze')));
}

function calendar() {
  const m = S.calMonth;
  const nowA = G.nowAbs();
  const sel = S.calSel;
  const remindersOn = (a: number) => S.reminders.filter((r) => r.abs === a);
  const add = (text: string) => {
    if (sel == null || !text.trim()) return;
    S.reminders.push({ id: G.nid(), abs: G.abs(m, sel), text: text.trim(), fired: false });
    S.flags.calDraft = '';
    G.invalidate('phone');
  };
  const selAbs = sel != null ? G.abs(m, sel) : 0;
  const canAdd = sel != null && selAbs > nowA;
  return h('div', { class: 'app cal' },
    appHead('Kalender', 'cal-head'),
    h('div', { class: 'cal-nav' },
      h('button', { disabled: m <= S.month, onclick: () => { S.calMonth--; S.calSel = null; G.invalidate('phone'); } }, '‹'),
      h('b', {}, `Monat ${m}`),
      h('button', { disabled: m >= S.month + 2, onclick: () => { S.calMonth++; S.calSel = null; G.invalidate('phone'); } }, '›')),
    h('div', { class: 'cal-grid' }, Array.from({ length: G.MONTH_DAYS }, (_, i) => {
      const d = i + 1;
      const a = G.abs(m, d);
      return h('button', {
        class: 'cal-day' + (a === nowA ? ' today' : '') + (a < nowA ? ' past' : '') + (sel === d ? ' sel' : '') + (remindersOn(a).length ? ' has' : ''),
        onclick: () => { S.calSel = d; G.invalidate('phone'); },
      }, String(d));
    })),
    sel == null
      ? h('p', { class: 'cal-help' }, 'Tippe auf einen Tag, um dir eine Erinnerung zu setzen. Sie meldet sich an diesem Tag.')
      : h('div', { class: 'cal-detail', 'data-scroll': 'cal' },
          h('b', {}, `Tag ${sel}` + (m !== S.month ? ` (Monat ${m})` : '')),
          remindersOn(selAbs).map((r) => h('div', { class: 'rem' }, h('span', {}, (r.fired ? '✓ ' : '🔔 ') + r.text),
            h('button', { onclick: () => { S.reminders = S.reminders.filter((x) => x.id !== r.id); G.invalidate('phone'); } }, '✕'))),
          canAdd
            ? h('div', {},
                h('div', { class: 'rem-add' },
                  h('input', {
                    'data-key': 'cal', placeholder: 'Erinnerung…', value: S.flags.calDraft ?? '',
                    oninput: (e: Event) => (S.flags.calDraft = (e.target as HTMLInputElement).value),
                    onkeydown: (e: KeyboardEvent) => { e.stopPropagation(); if (e.key === 'Enter') add((e.target as HTMLInputElement).value); },
                  }),
                  h('button', { onclick: () => add(S.flags.calDraft ?? '') }, '+')),
                h('div', { class: 'rem-chips' }, ['Abo kündigen!', 'Rechnung bezahlen', 'Abbuchung!'].map((t) => h('button', { onclick: () => add(t) }, t))))
            : h('p', { class: 'muted' }, 'Erinnerungen gehen nur für kommende Tage.')));
}

// ---------------------------------------------------------------------
// Computer
function renderComputer() {
  const unread = S.mails.filter((m) => !m.read).length;
  el.screen.replaceChildren(
    h('div', { class: 'os' }, S.computerApp === 'browser' ? browser() : mail(), S.finePrint ? finePrint() : null),
    h('div', { class: 'taskbar' },
      h('button', { class: 'task' + (S.computerApp === 'browser' ? ' on' : ''), onclick: () => { S.computerApp = 'browser'; G.invalidate('computer', 'top'); } }, '🌐 Browser'),
      h('button', { class: 'task' + (S.computerApp === 'mail' ? ' on' : ''), onclick: () => { S.computerApp = 'mail'; S.finePrint = null; G.invalidate('computer', 'top'); } }, '✉️ Mail', unread ? h('span', { class: 'badge' }, unread) : null),
      h('span', { class: 'task-clock' }, `Monat ${S.month} · Tag ${G.today()}`)));
}

function browser() {
  const p = pages[S.browserPage] ?? pages.start;
  // Während einer Aufgabe gibt es keine Lesezeichen und kein Zurück: nur die Seite der Aufgabe.
  const task = S.decisions[0];
  return h('div', { class: 'browser' },
    h('div', { class: 'addr' },
      task ? null : h('button', { class: 'nav', disabled: !S.history.length, onclick: () => G.back() }, '←'),
      task ? null : h('button', { class: 'nav', onclick: () => G.openPage('start') }, '⌂'),
      h('div', { class: 'url' }, '🔒 ' + p.url)),
    task
      ? h('div', { class: 'bookmarks locked' }, `${task.emoji} Mamas Aufgabe: ${task.title}`)
      : h('div', { class: 'bookmarks' }, pageOrder.filter((id) => pages[id].bookmark?.() ?? true).map((id) =>
          h('button', { class: id === S.browserPage ? 'on' : '', onclick: () => G.openPage(id) }, pages[id].icon + ' ' + pages[id].title))),
    h('div', { class: 'page', 'data-scroll': 'page:' + S.browserPage }, S.thanks?.page === S.browserPage ? thanksView(S.thanks) : p.render()));
}

function thanksView(t: NonNullable<G.GameState['thanks']>) {
  // Nur beim ersten Erscheinen animieren, nicht bei jedem Neuzeichnen (z. B. neuer Tag)
  const fresh = Date.now() - (t.at ?? 0) < 600;
  return h('div', { class: 'site thanks' },
    h('div', { class: 'thanks-card' + (fresh ? ' fresh' : '') },
      h('div', { class: 'thanks-emoji' }, t.emoji),
      h('div', { class: 'thanks-check' }, '✓'),
      h('h1', {}, t.title),
      t.lines.map((l) => h('p', {}, l)),
      t.action ? h('button', { class: 'btn primary', onclick: t.action.run }, t.action.label) : null));
}

function finePrint() {
  const f = S.finePrint!;
  return h('div', { class: 'fine-overlay', onclick: () => G.closeFine() },
    h('div', { class: 'fine-paper', onclick: (e: Event) => e.stopPropagation() },
      h('div', { class: 'fine-title' }, 'Kleingedrucktes · ' + f.title),
      h('p', { class: 'fine-body' }, f.body),
      h('div', { class: 'fine-foot' },
        h('button', { class: 'btn primary', onclick: () => G.closeFine() }, 'Schließen'))));
}

function mail() {
  const open = S.mails.find((m) => m.id === S.openMail);
  return h('div', { class: 'mail' },
    h('div', { class: 'mail-list', 'data-scroll': 'mail-list' },
      h('div', { class: 'mail-h' }, '📥 Posteingang'),
      S.mails.length ? S.mails.map((m) => h('button', {
        class: 'mail-item' + (m.read ? '' : ' unread') + (m.id === S.openMail ? ' on' : ''),
        onclick: () => { S.openMail = m.id; m.read = true; G.invalidate('computer'); },
      }, h('b', {}, m.from), h('div', {}, m.subject), h('small', {}, m.stamp))) : h('p', { class: 'muted pad' }, 'Keine Mails')),
    h('div', { class: 'mail-read', 'data-scroll': 'mail-read:' + (open?.id ?? 0) },
      open
        ? h('div', {},
            h('h2', {}, open.subject),
            h('div', { class: 'mail-meta' }, `Von: ${open.from} · ${open.stamp}`),
            h('div', { class: 'mail-body' }, open.body),
            open.actions?.map((a) => h('button', { class: 'btn primary', disabled: !(a.enabled?.() ?? true), onclick: () => { a.run(); G.invalidate('computer'); } }, a.label)))
        : h('div', { class: 'mail-empty' }, '✉️ Wähle eine Mail aus')));
}

// ---------------------------------------------------------------------
// Papierstapel
function renderPapers() {
  const unread = S.papers.filter((p) => !p.read).length;
  el.papers.classList.toggle('glow', S.papers.some((p) => !p.read && p.kind === 'zettel'));
  el.papers.replaceChildren(
    h('div', { class: 'sheet s3' }), h('div', { class: 'sheet s2' }), h('div', { class: 'sheet s1' }, h('i'), h('i'), h('i'), h('i')),
    h('div', { class: 'papers-label' }, 'Post & Prospekte'),
    unread ? h('span', { class: 'badge' }, unread) : '');
  el.papersModal.classList.toggle('open', S.papersOpen);
  if (!S.papersOpen) { el.papersModal.replaceChildren(); return; }
  const cur = S.papers.find((p) => p.id === S.openPaper) ?? S.papers[0];
  if (cur) cur.read = true;
  el.papersModal.replaceChildren(
    h('div', { class: 'pm-backdrop', onclick: closePapers }),
    h('div', { class: 'pm-box' },
      h('div', { class: 'pm-list', 'data-scroll': 'pm' },
        h('div', { class: 'pm-h' }, '📬 Papierstapel'),
        S.papers.map((p) => h('button', { class: 'pm-item kind-' + p.kind + (p === cur ? ' on' : '') + (p.read ? '' : ' unread'), onclick: () => { S.openPaper = p.id; G.invalidate('papers'); } },
          h('b', {}, p.title), h('small', {}, `${p.from} · ${p.stamp}`)))),
      cur
        ? h('div', { class: 'pm-paper kind-' + cur.kind, 'data-scroll': 'pm-paper:' + cur.id },
            h('div', { class: 'pm-from' }, cur.from),
            h('h2', {}, cur.title),
            cur.big ? h('div', { class: 'pm-big' }, cur.big) : null,
            h('div', { class: 'pm-body' }, cur.body),
            cur.actions?.map((a) => h('button', { class: 'btn primary', disabled: !(a.enabled?.() ?? true), onclick: () => { a.run(); closePapers(); } }, a.label)))
        : h('div', { class: 'pm-paper' }, 'Keine Post.'),
      h('button', { class: 'pm-close', onclick: closePapers }, '✕')));
  // Badge aktualisieren, weil cur jetzt gelesen ist
  const b = el.papers.querySelector('.badge');
  const left = S.papers.filter((p) => !p.read).length;
  if (b) left ? (b.textContent = String(left)) : b.remove();
}
function closePapers() { S.papersOpen = false; G.invalidate('papers'); }

// ---------------------------------------------------------------------
// Overlays
function renderOverlay() {
  const o = S.overlay;
  el.overlay.className = 'overlay' + (o ? ' show ov-' + o : '');
  if (!o) { el.overlay.replaceChildren(); return; }
  let card: HTMLElement;
  if (o === 'start') {
    card = h('div', { class: 'card start-card' },
      svg(person('mama'), 'start-mama'),
      h('div', {},
        h('h1', {}, 'Shoppen für Mama'),
        h('p', { class: 'lead' }, 'Du bist Timmy, 12 Jahre alt, Tech-Support deiner Mama. Mama hat das Haushaltsgeld in deine Hände gelegt und will ständig irgendetwas.'),
        h('p', { class: 'lead' }, h('b', {}, 'Dein Ziel:'), ' Mach Mama glücklich, ohne dass das Geld ausgeht. Kaufst du ihr, was sie will, liebt sie dich. Sagst du Nein, ist sie gekränkt. Sind alle Herzen weg oder das Geld leer, landet ihr auf der Straße.'),
        h('button', { class: 'btn primary big', onclick: () => { unlockAudio(); G.begin(); } }, "Los geht's")));
  } else if (o === 'pause') {
    card = h('div', { class: 'card' }, h('h1', {}, '⏸ Pause'), h('p', {}, 'Mama wartet. Ausnahmsweise.'), h('button', { class: 'btn primary big', onclick: () => G.togglePause() }, 'Weiter'));
  } else if (o === 'statement') {
    card = statement();
  } else if (o === 'lose-money') {
    card = h('div', { class: 'card end end-money' },
      h('div', { class: 'scene sidewalk' }, svg(boxes, 'boxes'), svg(person('mama'), 'fig mama-fig'), svg(person('timmy'), 'fig timmy-fig'),
        h('div', { class: 'post' }, h('b', {}, 'mama.sonnenschein'), h('div', {}, 'Minimalismus-Challenge, Tag 1 ohne Wohnung ✨🏕️ #selbstliebe #lessismore'))),
      h('h1', {}, 'Das Konto ist im Minus.'),
      h('p', {}, 'Der Vermieter hat gekündigt. Timmy und Mama sitzen mit Umzugskartons auf dem Bürgersteig.'),
      h('p', { class: 'muted' }, `Geschaffte Monate: ${S.monthsDone}`),
      h('button', { class: 'btn primary big', onclick: restart }, 'Neues Spiel'));
  } else {
    card = h('div', { class: 'card end end-hearts' },
      h('div', { class: 'scene doorstep' }, svg(door, 'door'), svg(person('timmy'), 'fig timmy-fig'), h('div', { class: 'backpack' }, '🎒')),
      h('h1', {}, '„Wer mich nicht liebt, kann ja zu Papa ziehen.“'),
      h('p', {}, 'Mama hat Timmys Rucksack gepackt. Jetzt steht Timmy vor Papas Tür.'),
      h('p', { class: 'muted' }, `Geschaffte Monate: ${S.monthsDone}`),
      h('button', { class: 'btn primary big', onclick: restart }, 'Neues Spiel'));
  }
  el.overlay.replaceChildren(card);
}

function restart() {
  G.newGame();
  S.overlay = null;
  S.running = true;
  lastChatLen = 0;
  G.invalidate();
}

function statement() {
  const txs = S.tx.filter((t) => t.month === S.month).reverse();
  const running = S.contracts.filter((c) => !c.ended);
  return h('div', { class: 'card statement' },
    h('div', { class: 'st-love' }, '💖💖💖 Monat geschafft! 💖💖💖'),
    h('p', { class: 'muted' }, 'Mama überschüttet dich in WhatsApp mit Liebe.'),
    h('div', { class: 'st-push' }, `🏦 +${euro(G.HOUSEHOLD)} Haushaltsgeld · Kontostand: `, h('b', {}, euro(S.balance))),
    h('div', { class: 'st-cols' },
      h('div', {}, h('h3', {}, `Kontoauszug Monat ${S.month}`),
        h('div', { class: 'st-list' }, txs.map((t) => h('div', { class: 'tx' },
          h('div', {}, h('b', {}, t.text), h('small', {}, `Tag ${t.day}`)),
          h('span', { class: t.amount < 0 ? 'neg' : 'pos' }, (t.amount > 0 ? '+' : '') + euro(t.amount)))))),
      h('div', {}, h('h3', {}, 'Läuft weiter'),
        h('div', { class: 'st-list' }, running.length
          ? running.map((c) => h('div', { class: 'tx' },
              h('div', {}, h('b', {}, c.name + (c.cancelled ? ' (gekündigt)' : '')), h('small', {}, `${c.desc} · am ${c.day}.`)),
              h('span', { class: 'neg' }, c.cancelled ? '–' : euro(-c.amount(c.charges)))))
          : h('p', { class: 'muted' }, 'Nichts. Keine Verträge, keine Abos.')))),
    h('button', { class: 'btn primary big', onclick: () => G.nextMonth() }, `Weiter zu Monat ${S.month + 1}`));
}
