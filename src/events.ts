// Alle Ereignisse, Folgeereignisse und die zugehörigen Webseiten.
import * as G from './game';
import { S, Contract } from './game';
import { h, euro, pick, svg } from './util';
import { page } from './pages';
import { person } from './art';

type Via = 'timmy' | 'mama';

// ---------- Hilfen ----------
/** Schließt die Entscheidung und verbucht Herzen. false, wenn sie schon zu war. */
function decide(id: string, via: Via, yes: boolean, hearts?: number) {
  if (!G.closeDecision(id)) return false;
  G.changeHeartsSoon(via === 'mama' ? -1 : (hearts ?? (yes ? 1 : -1)));
  return true;
}
/** Mama antwortet erst ein paar Sekunden nach der Bank-Nachricht, damit beides lesbar bleibt. */
const react = (text: string, delay = G.REACT_DELAY) => G.after(delay, () => G.mama(text));
/** Danke-Seite im Browser, nur wenn Timmy selbst bestellt hat */
function thanks(via: Via, page: string, emoji: string, title: string, ...lines: string[]) {
  if (via === 'timmy') G.showThanks({ page, emoji, title, lines });
}
function btn(label: string, onclick: () => void, cls = '', enabled = true) {
  return h('button', { class: 'btn ' + cls, onclick, disabled: !enabled }, label);
}
function fineLink(label: string, title: string, body: string) {
  return h('button', { class: 'fine-link', onclick: (e: Event) => { e.stopPropagation(); G.openFine(title, body); } }, label);
}
const idle = (open: boolean, text = 'Mama hat hier gerade keinen Wunsch offen.') =>
  open ? null : h('div', { class: 'idle-note' }, 'ℹ️ ' + text);
/** Nächster Tag mit dieser Tageszahl ab morgen. */
function nextDayAbs(day: number) {
  let a = G.nowAbs() + 1;
  while (G.fromAbs(a).day !== day) a++;
  return a;
}
const row = (k: string, v: string | Node) => h('div', { class: 'kv' }, h('span', {}, k), h('b', {}, v));

// =====================================================================
// Ereignis „Probeabo“ (Monat 1: Musik hören)
// =====================================================================
interface AboCfg {
  key: string; name: string; url: string; logo: string; color: string; what: string; hero: string; price: number;
  trigger: string; freeYes: string; adsAgain: string; yes: string; no: string;
}
const ABOS: AboCfg[] = [
  {
    key: 'tonwelle', name: 'Tonwelle', url: 'www.tonwelle.de', logo: '🌊', color: '#13a88f', what: 'Musik hören',
    hero: 'Alle Songs. Alle Frequenzen. Überall.', price: 11.99,
    trigger: 'Kannst du mir Musik aufs Handy machen?? 🎶📱 Ich will JETZT Tokio Hotel und meine Heilfrequenzen hören!!! 🔮🎸',
    freeYes: 'Na gut... mit Werbung 🙄📢 Hauptsache Tokio Hotel läuft.',
    adsAgain: 'Die Werbung nervt!!! 😤📢 In der Musik-App kommt nach jedem Lied Zahnpasta-Werbung 🦷🦷 Mach das WEG!!',
    yes: 'DANKE Schatz 🥰🎧 Die 432-Hertz-Frequenzen heilen schon meine Aura ✨🔮',
    no: 'Pff 😒 Dann sing ich halt selber. LAUT. 🎤🎤🎤',
  },
  {
    key: 'omoase', name: 'Om-Oase', url: 'www.om-oase.app', logo: '🪷', color: '#8a5cd0', what: 'Meditations-App',
    hero: 'Finde deine Mitte. In 3 Minuten am Tag.', price: 14.99,
    trigger: 'Sunny sagt, ohne geführte Vollmond-Meditation kann man nicht richtig manifestieren 🌕🧘‍♀️✨ Ich brauch die Om-Oase App!!!',
    freeYes: 'Hmpf. Meditieren mit Werbung 🙄 Na ja, besser als nichts.',
    adsAgain: 'Die Werbung nervt!!! 😤 In der Meditations-App kommt mitten in der Meditation Werbung für Autoreifen 🚗😡 Mach das WEG!!',
    yes: 'Namasté mein Schatz 🙏💜 Ich spür schon die Mondenergie 🌕',
    no: 'Dann meditier ich eben mit dem Staubsauger als Hintergrundgeräusch 😤🌀',
  },
  {
    key: 'fitfee', name: 'FitFee', url: 'www.fitfee.fit', logo: '💪', color: '#ec5a33', what: 'Fitness-App',
    hero: 'Dein Bikini-Body. In 7 Tagen.*', price: 9.99,
    trigger: 'Bikini-Body in 7 Tagen!!! 💪👙🔥 Lad mir die FitFee-App runter, ich fang HEUTE an!!!',
    freeYes: 'Okay... dann eben mit Werbung 🙄 Ich nutz die Pausen zum Verschnaufen.',
    adsAgain: 'Die Werbung nervt!!! 😤 In der Fitness-App kommt nach jeder Kniebeuge 30 Sekunden Werbung 😩 Mach das WEG!!',
    yes: 'Ich spür schon meine Bauchmuskeln!!! 💪✨ Glaub ich 😅',
    no: 'Gut, dann jogg ich eben ohne App. Morgen. Vielleicht. 😒🏃‍♀️',
  },
];
const aboState = (key: string) =>
  (S.flags['abo:' + key] ??= { tab: 'angebote', followUp: false, plan: 'none' }) as { tab: string; followUp: boolean; plan: string };
const currentAbo = (key: string) => [...S.contracts].reverse().find((c) => c.key === key && !c.ended);

for (const cfg of ABOS) {
  page('abo:' + cfg.key, {
    url: cfg.url, title: cfg.name, icon: cfg.logo,
    render: () => aboPage(cfg),
    bookmark: () => !!S.flags['abo:' + cfg.key],
  });
}

function scheduleAbo(cfg: AboCfg, month: number, day: number) {
  G.at(month, day, () => {
    if (currentAbo(cfg.key)) { G.mama(`Zum Glück hab ich ${cfg.name} schon 😌✨`); return; }
    const st = aboState(cfg.key);
    st.followUp = false;
    st.tab = 'angebote';
    G.mama(cfg.trigger, { link: { label: cfg.url, page: 'abo:' + cfg.key } });
    G.openDecision({ id: 'abo:' + cfg.key, title: cfg.what, emoji: cfg.logo, page: 'abo:' + cfg.key, onTimeout: () => chooseAbo(cfg, 'premium', 'mama') });
  });
}

function adsFollowUp(cfg: AboCfg) {
  const st = aboState(cfg.key);
  if (currentAbo(cfg.key) || st.plan !== 'free') return;
  st.followUp = true;
  st.tab = 'angebote';
  G.mama(cfg.adsAgain, { link: { label: cfg.url, page: 'abo:' + cfg.key } });
  G.openDecision({ id: 'abo:' + cfg.key, title: 'Ohne Werbung', emoji: cfg.logo, page: 'abo:' + cfg.key, onTimeout: () => chooseAbo(cfg, 'premium', 'mama') });
}

function chooseAbo(cfg: AboCfg, opt: 'free' | 'premium' | 'trial' | 'no', via: Via) {
  // Kostenlos mit Werbung: Mama findet sich damit ab, kein Herz dazu, keins weg.
  if (!decide('abo:' + cfg.key, via, opt !== 'no', opt === 'free' ? 0 : undefined)) return;
  const st = aboState(cfg.key);
  if (opt === 'free') {
    st.plan = 'free';
    thanksAbo(via, cfg, `Willkommen bei ${cfg.name}!`, 'Du nutzt jetzt die kostenlose Version mit Werbung.');
    react(cfg.freeYes);
    G.inDays(7, () => adsFollowUp(cfg)); // Folgeereignis: „Die Werbung nervt!“
  } else if (opt === 'premium') {
    st.plan = 'premium';
    G.pay(cfg.price, `${cfg.name} Premium`);
    const c = G.addContract({ key: cfg.key, name: `${cfg.name} Premium`, kind: 'abo', startAbs: G.nowAbs() + 30, amount: () => cfg.price, desc: `${euro(cfg.price)} pro Monat` });
    G.sendMail(cfg.name, `Willkommen bei ${cfg.name} Premium!`,
      `Hallo!\n\nDanke für deinen Kauf. Wir haben heute ${euro(cfg.price)} abgebucht.\n\nDein Abo verlängert sich automatisch jeden Monat.\nNächste Abbuchung: ${G.dateLabel(c.startAbs)}, danach monatlich.\n\nKündigen kannst du jederzeit unter „Mein Konto“ auf ${cfg.url}.\n\nDein ${cfg.name}-Team`);
    thanksAbo(via, cfg, `Willkommen bei ${cfg.name} Premium!`, `${euro(cfg.price)} pro Monat.`);
    react(cfg.yes);
  } else if (opt === 'trial') {
    st.plan = 'trial';
    const c = G.addContract({ key: cfg.key, name: `${cfg.name} Premium`, kind: 'abo', trial: true, startAbs: G.nowAbs() + 14, amount: () => cfg.price, desc: `${euro(cfg.price)} pro Monat nach Testphase` });
    G.sendMail(cfg.name, 'Deine Testphase hat begonnen 🎉',
      `Hallo!\n\nDeine 14 Tage ${cfg.name} Premium sind ab heute gratis.\n\nDie Testphase endet am ${G.dateLabel(c.startAbs)}. Danach verlängert sich dein Abo automatisch für ${euro(cfg.price)} pro Monat.\nErste Abbuchung: ${G.dateLabel(c.startAbs)}.\n\nDu kannst jederzeit unter „Mein Konto“ kündigen.\n\nDein ${cfg.name}-Team`);
    thanksAbo(via, cfg, 'Deine Testphase läuft! 🎉', '14 Tage Premium gratis.');
    react(cfg.yes);
  } else {
    react(cfg.no);
  }
}

/** Danke-Seite fürs Abo, mit direktem Weg zu „Mein Konto“ (dort kann man sofort kündigen). */
function thanksAbo(via: Via, cfg: AboCfg, title: string, line: string) {
  if (via !== 'timmy') return;
  G.showThanks({
    page: 'abo:' + cfg.key, emoji: cfg.logo, title, lines: [line],
    action: { label: '👤 Zu Mein Konto', run: () => { aboState(cfg.key).tab = 'konto'; G.closeThanks(); } },
  });
}

function cancelAbo(cfg: AboCfg, c: Contract) {
  c.cancelled = true;
  const end = G.nextCharge(c);
  G.sendMail(cfg.name, 'Kündigungsbestätigung',
    `Schade, dass du gehst!\n\nDein Abo ist gekündigt. ${c.trial && c.charges === 0 ? 'Deine Testphase' : 'Dein Premium-Zugang'} läuft noch bis ${G.dateLabel(end)}. Danach wird nichts mehr abgebucht.\n\nDein ${cfg.name}-Team`);
  G.invalidate('computer');
}

function aboPage(cfg: AboCfg) {
  const st = aboState(cfg.key);
  const id = 'abo:' + cfg.key;
  const open = G.isOpen(id);
  const tab = (t: string, label: string) =>
    h('button', { class: 'abo-tab' + (st.tab === t ? ' on' : ''), onclick: () => { st.tab = t; G.invalidate('computer'); } }, label);
  const head = h('div', { class: 'abo-head' },
    h('div', { class: 'abo-brand' }, cfg.logo + ' ' + cfg.name),
    h('div', { class: 'abo-tabs' }, tab('angebote', 'Angebote'), tab('konto', '👤 Mein Konto')));
  const wrap = (...c: (Node | null)[]) => h('div', { class: 'site abo', style: { '--brand': cfg.color } as any }, head, ...c);

  if (st.tab === 'konto') return wrap(aboAccount(cfg, st));

  const trialFine =
    `Die Testphase dauert 14 Tage ab Abschluss und ist kostenlos. Wird nicht vor Ablauf gekündigt, verlängert sich die Mitgliedschaft automatisch ` +
    `in ein kostenpflichtiges Premium-Abo zum Preis von ${euro(cfg.price)} pro Monat. Die erste Abbuchung erfolgt am letzten Tag der Testphase und danach monatlich.` +
    `Eine Kündigung ist jederzeit unter „Mein Konto“ möglich, auch direkt nach Abschluss der Testphase. ` +
    `Bei Kündigung während der Testphase bleibt der Premium-Zugang bis zum Ende der Testphase bestehen. Es fallen dann keine Kosten an.`;
  return wrap(
    h('div', { class: 'abo-hero' }, h('h1', {}, cfg.hero), h('p', {}, 'Wähle deinen Plan.')),
    idle(open),
    h('div', { class: 'abo-cards' },
      st.followUp ? null : h('div', { class: 'abo-card' },
        h('h3', {}, 'Kostenlos'), h('div', { class: 'abo-price' }, '0 €'),
        h('ul', {}, h('li', {}, 'mit Werbung'), h('li', {}, 'Basisfunktionen')),
        btn('Kostenlos nutzen', () => chooseAbo(cfg, 'free', 'timmy'), 'ghost', open)),
      h('div', { class: 'abo-card hot' },
        h('div', { class: 'ribbon' }, 'BELIEBT'),
        h('h3', {}, 'Premium testen'), h('div', { class: 'abo-price' }, '0 €', h('sup', {}, '*')),
        h('ul', {}, h('li', {}, '14 Tage gratis'), h('li', {}, 'ohne Werbung')),
        btn('Jetzt gratis testen', () => chooseAbo(cfg, 'trial', 'timmy'), 'primary', open),
        fineLink('* Bedingungen', `${cfg.name}: Testphase`, trialFine)),
      h('div', { class: 'abo-card' },
        h('h3', {}, 'Premium'), h('div', { class: 'abo-price' }, euro(cfg.price), h('small', {}, ' / Monat')),
        h('ul', {}, h('li', {}, 'ohne Werbung'), h('li', {}, 'monatlich kündbar')),
        btn('Premium kaufen', () => chooseAbo(cfg, 'premium', 'timmy'), '', open)),
    ),
    h('div', { class: 'no-row' }, btn('Nein, Mama. Brauchen wir nicht.', () => chooseAbo(cfg, 'no', 'timmy'), 'no', open)),
  );
}

function aboAccount(cfg: AboCfg, st: { plan: string }) {
  const c = currentAbo(cfg.key);
  let body: Node;
  if (!c) {
    body = h('p', {}, st.plan === 'free' ? `Du nutzt ${cfg.name} kostenlos mit Werbung.` : 'Du hast noch kein Abo.');
  } else {
    const next = G.nextCharge(c);
    const inTrial = c.trial && c.charges === 0;
    body = h('div', {},
      row('Plan', inTrial ? 'Premium – Testphase' : 'Premium'),
      inTrial ? row('Testphase endet', G.dateLabel(c.startAbs)) : null,
      c.cancelled
        ? h('div', { class: 'ok-box' }, `✅ Gekündigt. Du kannst Premium noch bis ${G.dateLabel(next)} nutzen. Danach wird nichts mehr abgebucht.`)
        : h('div', {}, row('Nächste Abbuchung', `${G.dateLabel(next)} · ${euro(cfg.price)}`),
            h('div', { class: 'acc-actions' }, btn('Abo kündigen', () => cancelAbo(cfg, c), 'danger'))),
    );
  }
  return h('div', { class: 'abo-account' }, h('h2', {}, '👤 Mein Konto'), h('div', { class: 'acc-mail' }, 'Angemeldet als: mama.sonnenschein@mail.de'), body);
}

// =====================================================================
// Ereignis „Neues Handy“ (Vertrag lesen) – nur Monat 1
// =====================================================================
interface HandyOffer { k: 'A' | 'B' | 'C'; tag: string; big: string; sub: string; star: boolean; fine: string; look: 'hero' | 'normal' | 'plain'; badge?: string }
const HANDY: HandyOffer[] = [
  // A schreit am lautesten und ist am teuersten, C wirkt unscheinbar und ist am günstigsten.
  { k: 'A', tag: 'Top-Handy für nur', big: '1 €*', sub: 'Das neue Phonix 15 Pro', star: true, look: 'hero', badge: '🔥 MEGA-DEAL · NUR HEUTE 🔥',
    fine: 'Nur in Verbindung mit Tarif „FunkFix Max“: 54,99 €/Monat, Mindestlaufzeit 24 Monate. Einmalige Anschlussgebühr 79,99 €, fällig mit der ersten Monatsrechnung. Gerätepreis 1,00 €. Gesamtkosten über 24 Monate: 1.400,74 €. Die Abbuchung erfolgt monatlich am 15.' },
  { k: 'B', tag: 'Nur', big: '9,99 €*', sub: 'im Monat · Phonix 15', star: true, look: 'normal',
    fine: 'Tarif „FunkFix Smart“: 9,99 €/Monat in Monat 1–6, ab Monat 7: 39,99 €/Monat. Mindestlaufzeit 24 Monate. Datenautomatik inklusive: Ist das Datenvolumen verbraucht, werden bis zu 3 × 1 GB für je 4,99 € automatisch nachgebucht. Gesamtkosten über 24 Monate: mindestens 779,76 €. Abbuchung monatlich am 15.' },
  { k: 'C', tag: 'Handy + Tarif', big: '149 €', sub: '+ 19,99 € / Monat', star: false, look: 'plain',
    fine: 'Tarif „FunkFix Fair“: einmalige Zuzahlung 149 € für das Phonix 15, danach 19,99 €/Monat, Laufzeit 24 Monate. Keine Anschlussgebühr. Gesamtkosten über 24 Monate: 628,76 €. Abbuchung monatlich am 15.' },
];

page('megamarkt', { url: 'www.megamarkt.de/phonix-15', title: 'MegaMarkt', icon: '🏬', render: handyPage, bookmark: () => !!S.flags.handySeen });

function scheduleHandy(month: number, day: number) {
  G.at(month, day, () => {
    S.flags.handySeen = true;
    G.mama('Mein Handy ist sooo lahm 🐌📱 ALLE haben das neue Phonix 15!!! Bitte bitte hol mir das auch 🙏🙏🙏', { link: { label: 'www.megamarkt.de/phonix-15', page: 'megamarkt' } });
    G.openDecision({ id: 'handy', title: 'Neues Handy', emoji: '📱', page: 'megamarkt', onTimeout: () => chooseHandy('A', 'mama') });
  });
}

function chooseHandy(k: HandyOffer['k'] | 'no', via: Via) {
  if (!decide('handy', via, k !== 'no')) return;
  if (k === 'no') { react('Na toll. Dann bin ich eben die Einzige mit Steinzeit-Handy 🦕📱😢'); return; }
  const start = G.nowAbs() < G.abs(S.month, 15) ? G.abs(S.month, 15) : nextDayAbs(15);
  const tarif = { A: 'FunkFix Max', B: 'FunkFix Smart', C: 'FunkFix Fair' }[k];
  S.funk.tarif = tarif;
  S.flags.funkSeen = true;
  let mail = '';
  if (k === 'A') {
    G.pay(1, 'MegaMarkt Phonix 15 Pro');
    G.addContract({ key: 'handy', name: 'FunkFix Max', kind: 'vertrag', startAbs: start, maxCharges: 24, amount: (n) => (n === 0 ? 54.99 + 79.99 : 54.99), desc: '54,99 €/Monat, 24 Monate' });
    mail = `Tarif: FunkFix Max\nMonatlicher Grundpreis: 54,99 €\nEinmalige Anschlussgebühr: 79,99 € (mit der ersten Rechnung)\nLaufzeit: 24 Monate\nAbbuchung: jeweils am 15. des Monats, erstmals am ${G.dateLabel(start)}.`;
  } else if (k === 'B') {
    G.addContract({ key: 'handy', name: 'FunkFix Smart', kind: 'vertrag', startAbs: start, maxCharges: 24, amount: (n) => (n < 6 ? 9.99 : 39.99), desc: '9,99 €/Monat, ab Monat 7: 39,99 €' });
    mail = `Tarif: FunkFix Smart\nMonatlicher Grundpreis: 9,99 € (Monat 1–6), danach 39,99 €\nDatenautomatik: aktiv (bis zu 3 × 1 GB à 4,99 €)\nLaufzeit: 24 Monate\nAbbuchung: jeweils am 15. des Monats, erstmals am ${G.dateLabel(start)}.`;
    S.funk.datenautomatik = true;
  } else {
    G.pay(149, 'MegaMarkt Phonix 15 (Zuzahlung)');
    G.addContract({ key: 'handy', name: 'FunkFix Fair', kind: 'vertrag', startAbs: start, maxCharges: 24, amount: () => 19.99, desc: '19,99 €/Monat, 24 Monate' });
    mail = `Tarif: FunkFix Fair\nMonatlicher Grundpreis: 19,99 €\nLaufzeit: 24 Monate\nAbbuchung: jeweils am 15. des Monats, erstmals am ${G.dateLabel(start)}.`;
  }
  G.sendMail('FunkFix GmbH', 'Ihre Vertragsbestätigung', `Sehr geehrte Kundin,\n\nvielen Dank für Ihren Vertragsabschluss bei MegaMarkt.\n\n${mail}\n\nIhre Vertragsdetails und Zusatzoptionen verwalten Sie im FunkFix-Kundenportal.\n\nMit freundlichen Grüßen\nIhr FunkFix-Team`);
  thanks(via, 'megamarkt', '📱', 'Danke für deine Bestellung!', `Phonix 15 mit Tarif „${tarif}“.`, 'Die Vertragsbestätigung kommt per Mail.');
  react(via === 'mama' ? 'Ich hab das mit dem 1 € genommen, war ja quasi geschenkt 🤑📱✨' : 'OMG das neue Handy!!! 😍📱✨ Ich mach gleich 100 Selfies 🤳🤳🤳');
}

function handyPage() {
  const open = G.isOpen('handy');
  return h('div', { class: 'site mega' },
    h('div', { class: 'mega-head' }, h('div', { class: 'mega-logo' }, 'MegaMarkt'), h('div', { class: 'mega-claim' }, 'Technik. Mega. Günstig.')),
    h('div', { class: 'mega-title' }, '📱 Das neue Phonix 15: jetzt mit Vertrag!'),
    idle(open, S.flags.handySeen ? 'Mama will gerade kein neues Handy.' : 'Stöbern erlaubt. Mama will gerade nichts.'),
    h('div', { class: 'mega-tags' },
      HANDY.map((o) => h('div', { class: 'tag-card ' + o.look },
        o.badge ? h('div', { class: 'tag-badge' }, o.badge) : null,
        h('div', { class: 'tag-hole' }),
        h('div', { class: 'tag-top' }, o.tag),
        h('div', { class: 'tag-big' }, o.big),
        h('div', { class: 'tag-sub' }, o.sub),
        fineLink(o.star ? '* Kleingedrucktes' : 'Details', `Angebot ${o.k}: ${o.tag} ${o.big}`, o.fine),
        btn('Nehmen', () => chooseHandy(o.k, 'timmy'), 'primary', open)))),
    h('div', { class: 'no-row' }, btn('Nein, Mama. Dein Handy geht noch.', () => chooseHandy('no', 'timmy'), 'no', open)),
  );
}

// ---------- Folgeereignis: Brief vom Anbieter + Kundenportal ----------
page('funkfix', { url: 'www.funkfix.de/kundenportal', title: 'FunkFix', icon: '📶', render: funkPage, bookmark: () => !!S.flags.funkSeen });

function scheduleFunkLetter(month: number, day: number) {
  G.at(month, day, () => {
    G.sendMail('FunkFix GmbH', 'Rechnung: Zusatzleistungen 27,50 €',
      `Sehr geehrte Kundin,\n\nüber Ihre Mobilfunkrechnung wurden folgende Leistungen abgerechnet:\n\n• Datenautomatik: 3 × 1 GB à 4,99 € = 14,97 €\n• Drittanbieter „GemGame Diamanten-Abo“ = 12,53 €\n\nGesamtbetrag: 27,50 €\nDer Betrag wird am Tag ${day + 2} von Ihrem Konto abgebucht.\n\nDatenautomatik und Drittanbieterdienste verwalten Sie im Kundenportal unter www.funkfix.de/kundenportal.\n\nMit freundlichen Grüßen\nIhr FunkFix-Team`);
    S.flags.funkSeen = true;
    G.mama('Timmy, FunkFix hat mir eine Rechnung gemailt 😱📧 27,50 €?!? Ich hab nur ein paar Diamanten in meinem Edelstein-Spiel gekauft 💎💎💎 und das Internet war plötzlich wieder schnell 🤷‍♀️', { link: { label: 'FunkFix Kundenportal', page: 'funkfix' } });
  });
  G.at(month, day + 2, () => G.pay(27.5, 'FunkFix Zusatzleistungen'));
  // Wer nichts ändert, zahlt bis Monatsende erneut – und danach jeden Monat.
  G.addContract({
    key: 'funkextra', name: 'FunkFix Zusatzleistungen', kind: 'extra', startAbs: G.abs(month, 28),
    amount: () => (S.funk.datenautomatik ? 14.97 : 0) + (S.funk.sperre ? 0 : 12.53),
    desc: 'Datenautomatik und Drittanbieter',
  });
}

function funkPage() {
  const f = S.funk;
  const handy = S.contracts.find((c) => c.key === 'handy' && !c.ended);
  const stream = S.contracts.find((c) => c.key === 'flimmer' && !c.ended);
  const toggle = (label: string, status: string, bad: boolean, action: string, run: () => void) =>
    h('div', { class: 'funk-toggle' + (bad ? ' bad' : ' good') },
      h('div', {}, h('b', {}, label), h('div', { class: 'funk-status' }, (bad ? '⚠️ ' : '✅ ') + status)),
      bad ? btn(action, () => { run(); G.invalidate('computer'); }, 'danger') : null);
  const bills = S.tx.filter((t) => /FunkFix|FlimmerPlus/.test(t.text));
  return h('div', { class: 'site funk' },
    h('div', { class: 'funk-head' }, h('div', { class: 'funk-logo' }, '📶 FunkFix'), h('div', {}, 'Kundenportal · angemeldet als Mama 💖')),
    h('div', { class: 'funk-grid' },
      h('section', { class: 'funk-box' }, h('h3', {}, 'Mein Tarif'),
        h('div', { class: 'funk-big' }, f.tarif),
        handy
          ? [row('Monatlicher Preis', euro(handy.amount(handy.charges))), row('Abbuchung', 'jeweils am 15.'), row('Restlaufzeit', `${(handy.maxCharges ?? 0) - handy.charges} Monate`)]
          : row('Status', 'läuft, bereits bezahlt')),
      h('section', { class: 'funk-box' }, h('h3', {}, 'Zusatzleistungen & Sicherheit'),
        toggle('Datenautomatik', f.datenautomatik ? 'aktiv: bucht bis zu 3 × 1 GB à 4,99 € nach' : 'abbestellt', f.datenautomatik, 'Abbestellen', () => {
          f.datenautomatik = false;
          G.sendMail('FunkFix GmbH', 'Datenautomatik abbestellt', 'Sehr geehrte Kundin,\n\ndie Datenautomatik wurde deaktiviert. Ist Ihr Datenvolumen verbraucht, surfen Sie langsamer weiter. Es entstehen keine zusätzlichen Kosten.\n\nIhr FunkFix-Team');
        }),
        toggle('Drittanbietersperre', f.sperre ? 'gesetzt: keine Käufe über die Handyrechnung' : 'nicht gesetzt: Apps und Spiele können über die Handyrechnung abrechnen', !f.sperre, 'Sperre setzen', () => {
          f.sperre = true;
          G.sendMail('FunkFix GmbH', 'Drittanbietersperre eingerichtet', 'Sehr geehrte Kundin,\n\nab sofort können Drittanbieter keine Leistungen mehr über Ihre Mobilfunkrechnung abrechnen. Laufende Drittanbieter-Abos wurden beendet.\n\nIhr FunkFix-Team');
        }),
        stream ? toggle('FlimmerPlus Streaming', stream.cancelled ? 'gekündigt' : `ab ${G.dateLabel(G.nextCharge(stream))}: 9,99 €/Monat`, !stream.cancelled, 'Kündigen', () => { stream.cancelled = true; }) : null),
      h('section', { class: 'funk-box wide' }, h('h3', {}, 'Rechnungen'),
        bills.length
          ? bills.map((t) => h('div', { class: 'kv' }, h('span', {}, `Monat ${t.month}, Tag ${t.day} · ${t.text}`), h('b', {}, euro(t.amount))))
          : h('p', { class: 'muted' }, 'Noch keine Rechnungen in diesem Portal.')),
    ),
  );
}

// =====================================================================
// Ereignis „Ratenkauf“ (Monat 1: Manifestations-Kugel)
// =====================================================================
interface RateCfg { key: string; item: string; emoji: string; price: number; blurb: string; trigger: string; yes: string; no: string }
const RATEN: RateCfg[] = [
  { key: 'kugel', item: 'Manifestations-Kugel', emoji: '🔮', price: 199, blurb: 'Handgeschliffener Bergkristall. Zieht Fülle, Liebe und Parkplätze an.',
    trigger: 'TIMMY SCHNELL!!! 🔮🔮 Sunny verkauft gerade LIVE ihre Manifestations-Kugel!!! Nur noch 10 Minuten, nur noch 3 Stück!!! 😱😱 Die zieht Reichtum an!!! 💸✨',
    yes: 'Sie kommt!!! 🔮😍 Ich manifestiere uns jetzt einen Lottogewinn 🤑✨', no: 'Wenn wir arm bleiben, liegt das an deiner negativen Energie 😤🔮' },
  { key: 'klang', item: 'Chakra-Klangschalen-Set', emoji: '🔔', price: 159, blurb: '7 Schalen für 7 Chakren. Klingt nach innerem Frieden.',
    trigger: 'Sunny ist wieder LIVE!!! 🔔✨ Das Chakra-Klangschalen-Set!!! Nur heute!!! Nur noch 5 Stück!!! 😱 BITTE TIMMY!!!',
    yes: 'Bald klingt unsere Wohnung nach Tibet 🔔🏔️🥰', no: 'Meine Chakren und ich sind sehr enttäuscht von dir 😔🔔' },
  { key: 'aura', item: 'Aura-Luftbefeuchter mit Bergkristall', emoji: '💎', price: 129, blurb: 'Befeuchtet die Luft und reinigt die Aura. Mit LED in 12 Aura-Farben.',
    trigger: 'Sunnys Aura-Luftbefeuchter ist wieder da!!! 💎💨 Nur 20 Minuten!!! Unsere Luft ist sooo trocken für die Aura 😩',
    yes: 'Meine Aura wird SO feucht 💎💨😍 äh... frisch!!!', no: 'Na gut. Dann trocknet meine Aura eben aus 🏜️😢' },
];
const rateMonthly = (p: number) => Math.floor((p * 1.506) / 30) + 0.99;

page('sunny', { url: 'www.sunny-seelenglanz.shop/live', title: 'Sunny-Shop', icon: '✨', render: sunnyPage, bookmark: () => !!S.flags.rate });

function scheduleRate(cfg: RateCfg, month: number, day: number) {
  G.at(month, day, () => {
    S.flags.rate = { key: cfg.key, deadline: Date.now() + 10 * 60 * 1000 };
    G.mama(cfg.trigger, { link: { label: 'Sunny LIVE ✨', page: 'sunny' } });
    G.openDecision({ id: 'rate', title: cfg.item, emoji: cfg.emoji, page: 'sunny', onTimeout: () => chooseRate('thirty', 'mama') });
  });
}

function chooseRate(opt: 'now' | 'four' | 'thirty' | 'later' | 'no', via: Via) {
  const cfg = RATEN.find((r) => r.key === S.flags.rate?.key)!;
  if (!decide('rate', via, opt !== 'no')) return;
  const p = cfg.price;
  if (opt === 'no') { react(cfg.no); return; }
  if (opt === 'now') {
    G.pay(p, `Sunny-Shop ${cfg.item}`);
    G.sendMail('Sunny-Shop ✨', 'Danke für deine Bestellung!', `Deine ${cfg.item} ist unterwegs! 💫\n\nBezahlt: ${euro(p)}\n\nIn Liebe,\nSunny 🌞`);
  } else if (opt === 'four') {
    const start = nextDayAbs(23);
    G.addContract({ name: `Rate ${cfg.item} (4×)`, kind: 'rate', startAbs: start, maxCharges: 4, amount: () => p / 4, desc: `4 × ${euro(p / 4)}, 0 % Zinsen` });
    G.sendMail('Sunny-Shop ✨', 'Dein Ratenplan', `Danke für deine Bestellung: ${cfg.item}.\n\nRatenplan: 4 × ${euro(p / 4)} ohne Zinsen.\nDie Raten werden jeweils am 23. abgebucht, erstmals am ${G.dateLabel(start)}.\n\nIn Liebe,\nSunny 🌞`);
  } else if (opt === 'thirty') {
    const r = rateMonthly(p);
    const start = nextDayAbs(23);
    G.addContract({ name: `Flexi-Kredit ${cfg.item}`, kind: 'rate', startAbs: start, maxCharges: 30, amount: () => r, desc: `30 × ${euro(r)}, 14,9 % Zinsen` });
    G.sendMail('Flexi-Kredit Bank', 'Ihr Ratenkreditvertrag', `Sehr geehrte Kundin,\n\nIhr Kauf „${cfg.item}“ wird über einen Ratenkredit finanziert.\n\nMonatsrate: ${euro(r)}\nAnzahl Raten: 30\nEffektiver Jahreszins: 14,9 %\nGesamtbetrag: ${euro(r * 30)}\nAbbuchung: jeweils am 23., erstmals am ${G.dateLabel(start)}.\n\nIhre Flexi-Kredit Bank`);
  } else {
    const due = G.nowAbs() + 14;
    const bill = { paid: false, overdue: false };
    G.sendMail('PayLater', `Deine Rechnung: ${euro(p)}`,
      `Hallo!\n\nDu hast „${cfg.item}“ mit PayLater gekauft.\n\nRechnungsbetrag: ${euro(p)}\nZahlbar bis: ${G.dateLabel(due)}\n\nNicht fristgerecht bezahlte Rechnungen ziehen wir inklusive 9,95 € Mahngebühr ein.\n\nDein PayLater-Team`,
      [{ label: `Jetzt bezahlen (${euro(p)})`, enabled: () => !bill.paid && !bill.overdue, run: () => { bill.paid = true; G.pay(p, 'PayLater Rechnung'); } }]);
    G.atAbs(due, () => {
      if (bill.paid) return;
      bill.overdue = true;
      G.pay(p + 9.95, 'PayLater inkl. Mahngebühr');
      G.sendMail('PayLater', 'Mahnung', `Deine Rechnung über ${euro(p)} war am ${G.dateLabel(due)} fällig.\nWir haben ${euro(p)} plus 9,95 € Mahngebühr eingezogen.\n\nDein PayLater-Team`);
    });
  }
  thanks(via, 'sunny', cfg.emoji, 'Danke für deine Bestellung! 💫', `${cfg.item} ist unterwegs.`, 'Alle Infos zur Zahlung kommen per Mail.');
  react(via === 'mama' ? 'Ich hab die Mini-Rate genommen!! Merkt man gar nicht 🥰🔮' : cfg.yes);
}

const COMMENTS = ['omg 😍😍', 'hab 2 gekauft!!', 'meine Kugel hat mir nen Parkplatz manifestiert ✨', '@sunny du bist ein Engel 🙏', 'NUR NOCH 3!!!', 'wer noch? 🙋‍♀️', 'Liebe euch Mädels 💖', 'schon bestellt 🛒'];

function sunnyPage() {
  const st = S.flags.rate;
  const open = G.isOpen('rate');
  const live = h('div', { class: 'sunny-live' },
    h('div', { class: 'live-badge' }, '🔴 LIVE'), h('div', { class: 'live-viewers' }, '👁 12.483'),
    svg(person('sunny'), 'sunny-face'),
    h('div', { class: 'live-name' }, '@sunny.seelenglanz'),
    h('div', { class: 'live-comments' }, h('div', { class: 'live-scroll' }, [...COMMENTS, ...COMMENTS].map((c) => h('div', { class: 'live-c' }, c)))),
    h('div', { class: 'live-hearts' }, ['💖', '💜', '✨', '💖', '💛'].map((x, i) => h('span', { style: { animationDelay: i * 0.6 + 's' } }, x))));
  if (!st) return h('div', { class: 'site sunny' }, live, h('div', { class: 'sunny-shop' }, h('h2', {}, 'Sunny Seelenglanz'), h('p', {}, 'Selbstliebe-Coach 🌞 Manifestieren · Heilsteine · Mindset'), h('p', { class: 'muted' }, 'Nächstes Live: bald ✨')));
  const cfg = RATEN.find((r) => r.key === st.key)!;
  const p = cfg.price;
  const r = rateMonthly(p);
  const opt = (title: string, sub: string, run: () => void, fine?: [string, string]) =>
    h('div', { class: 'pay-opt' },
      h('div', {}, h('b', {}, title), h('div', { class: 'muted' }, sub), fine ? fineLink('* Details', fine[0], fine[1]) : null),
      btn('Wählen', run, 'primary', open));
  return h('div', { class: 'site sunny' }, live,
    h('div', { class: 'sunny-shop' },
      h('div', { class: 'sunny-urgent' }, '⏰ Angebot endet in ', h('b', { 'data-cd': st.deadline }, '10:00'), ' · 🔥 Nur noch 3 Stück!'),
      h('div', { class: 'sunny-product' }, h('div', { class: 'sunny-prod-img' }, cfg.emoji),
        h('div', {}, h('h2', {}, cfg.item), h('div', { class: 'sunny-price' }, euro(p)), h('p', { class: 'muted' }, cfg.blurb))),
      idle(open, 'Das Live ist vorbei.'),
      h('div', { class: 'pay-opts' },
        opt('Sofort bezahlen', `${euro(p)} einmalig`, () => chooseRate('now', 'timmy')),
        opt(`4 × ${euro(p / 4)}`, '0 % Zinsen · monatlich', () => chooseRate('four', 'timmy'),
          ['4 Raten ohne Zinsen', `Der Kaufpreis von ${euro(p)} wird in 4 gleichen Monatsraten zu je ${euro(p / 4)} ohne Zinsen bezahlt. Abbuchung jeweils am 23. des Monats, erstmals am nächsten 23. Gesamtbetrag: ${euro(p)}.`]),
        opt(`Nur ${euro(r)} im Monat!*`, 'Mini-Rate · merkt man kaum', () => chooseRate('thirty', 'timmy'),
          ['Flexi-Kredit', `Finanzierung über die Flexi-Kredit Bank. 30 Monatsraten à ${euro(r)}. Effektiver Jahreszins 14,9 %. Gesamtbetrag: ${euro(r * 30)} statt ${euro(p)}. Abbuchung jeweils am 23. des Monats.`]),
        opt('Jetzt kaufen, in 14 Tagen zahlen*', 'PayLater · heute 0 €', () => chooseRate('later', 'timmy'),
          ['PayLater', `Die Rechnung über ${euro(p)} wird ausschließlich per E-Mail zugestellt. Zahlungsziel: 14 Tage ab Kauf. Bei Zahlungsverzug wird der Betrag zuzüglich 9,95 € Mahngebühr automatisch eingezogen.`]),
      ),
      h('div', { class: 'no-row' }, btn(`Nein, Mama. Die brauchen wir nicht.`, () => chooseRate('no', 'timmy'), 'no', open)),
    ));
}

// =====================================================================
// Ereignis „Billig-Shop“ (Monat 1: Badelatschen)
// =====================================================================
interface ShopCfg { key: string; item: string; emoji: string; price: number; trigger: string; yes: string; no: string; prospekt: { from: string; price: number; text: string } }
const SHOPS: ShopCfg[] = [
  { key: 'latschen', item: 'Badelatschen', emoji: '🩴', price: 3.99,
    trigger: 'Meine Latschen sind durch 🩴💔 Bestell mal bei ShopShop, nur 3,99!!! 🤑',
    yes: 'Neue Latschen 🩴✨ Ich fühl mich wie auf Bali 🌴', no: 'Dann lauf ich eben barfuß. Wie die Naturvölker. 🦶😤',
    prospekt: { from: 'Drogerie Blümchen', price: 6.99, text: 'Badelatschen, Größe 36–46, viele Farben. Diese Woche im Angebot!' } },
  { key: 'huelle', item: 'Glitzer-Handyhülle', emoji: '✨', price: 2.49,
    trigger: 'Ich brauch eine Glitzerhülle!!! ✨📱 Bei ShopShop gibts die für 2,49!!!',
    yes: 'Mein Handy funkelt wie meine Seele ✨✨✨', no: 'Mein Handy ist jetzt traurig. Und ich auch. 📱😢',
    prospekt: { from: 'MegaMarkt', price: 5.99, text: 'Handyhüllen mit Glitzer, für alle gängigen Modelle.' } },
  { key: 'yoga', item: 'Yogamatte', emoji: '🧘', price: 4.99,
    trigger: 'Ich brauch eine Yogamatte für meinen Sonnengruß 🧘‍♀️☀️ ShopShop hat eine für 4,99!!!',
    yes: 'Sonnengruß, ich komme!!! ☀️🧘‍♀️', no: 'Dann grüß ich die Sonne eben vom Teppich aus 😒☀️',
    prospekt: { from: 'Preisfuchs Discounter', price: 8.99, text: 'Yogamatte, rutschfest, 6 mm, Lila oder Mint.' } },
];
const EXTRAS = [
  { name: 'LED-Duschkopf', emoji: '🚿', price: 12.99 },
  { name: 'Bauchmuskelgürtel', emoji: '⚡', price: 19.99 },
  { name: 'Katzenohren-Mütze', emoji: '🐱', price: 7.99 },
  { name: 'Mini-Waffeleisen', emoji: '🧇', price: 9.99 },
  { name: 'Selfie-Ringlicht', emoji: '💡', price: 11.49 },
  { name: 'Heilstein-Anhänger', emoji: '💎', price: 4.49 },
];
const SHIPPING = 9.99;
const FREE_FROM = 25;
interface CartItem { uid: number; name: string; emoji: string; price: number; main?: boolean }
interface ShopState { key: string; cart: CartItem[]; lastAdd: number; lastAddAt: number }
const shopCfg = () => SHOPS.find((s) => s.key === (S.flags.shop as ShopState | undefined)?.key);
function cartTotals(cart: CartItem[]) {
  const sub = cart.reduce((a, c) => a + c.price, 0);
  const ship = sub >= FREE_FROM ? 0 : SHIPPING;
  return { sub, ship, total: sub + ship };
}

page('shopshop', { url: 'www.shopshop.com', title: 'ShopShop', icon: '🛍️', render: shopPage, bookmark: () => !!S.flags.shop });

function scheduleShop(cfg: ShopCfg, month: number, day: number, prospektDay: number) {
  void prospektDay; // Prospekte im Papierstapel kommen später wieder
  G.at(month, day, () => {
    const st: ShopState = { key: cfg.key, cart: [{ uid: G.nid(), name: cfg.item, emoji: cfg.emoji, price: cfg.price, main: true }], lastAdd: 0, lastAddAt: 0 };
    S.flags.shop = st;
    G.mama(cfg.trigger, { link: { label: 'www.shopshop.com', page: 'shopshop' } });
    G.openDecision({ id: 'shop', title: cfg.item, emoji: cfg.emoji, page: 'shopshop', onTimeout: () => { addExtra(false); addExtra(false); chooseShop('order', 'mama'); } });
    let n = 0;
    const hand = () => {
      if (!G.isOpen('shop')) return;
      if (G.isStarted('shop')) addExtra(n++ < 2); // Mamas Hand greift erst zu, wenn Timmy im Shop ist
      G.after(G.isStarted('shop') ? 9 : 2, hand);
    };
    G.after(2, hand);
  });
}

/** Mamas Hand zieht etwas in den Warenkorb. */
function addExtra(say: boolean) {
  const st = S.flags.shop as ShopState;
  const options = EXTRAS.filter((e) => !st.cart.some((c) => c.name === e.name));
  if (!options.length) return;
  const e = pick(options);
  const item = { ...e, uid: G.nid() };
  st.cart.push(item);
  st.lastAdd = item.uid;
  st.lastAddAt = Date.now();
  if (say) G.mama(pick([`Ohh und ${e.name === 'LED-Duschkopf' ? 'den' : 'das'} ${e.name} noch 😍${e.emoji}`, `${e.emoji} brauchen wir auch!!!`, `Guck mal ${e.emoji}${e.emoji} SO süß!!!`]));
  G.invalidate('computer');
}

function chooseShop(opt: 'order' | 'prospekt' | 'no', via: Via) {
  const cfg = shopCfg()!;
  const st = S.flags.shop as ShopState;
  if (!decide('shop', via, opt !== 'no')) return;
  if (opt === 'no') { react(cfg.no); return; }
  if (opt === 'order') {
    const t = cartTotals(st.cart);
    G.pay(t.total, 'ShopShop Bestellung');
    G.sendMail('ShopShop', 'Deine Bestellung ist unterwegs 🚀',
      `Danke für deine Bestellung!\n\n${st.cart.map((c) => `• ${c.name}: ${euro(c.price)}`).join('\n')}\nVersand: ${euro(t.ship)}\n\nGesamt: ${euro(t.total)}\n\nLieferzeit: 3–6 Wochen.\nDein ShopShop-Team`);
    thanks(via, 'shopshop', '📦', 'Danke für deine Bestellung!', ...st.cart.map((c) => `${c.emoji} ${c.name}`), `Gesamt: ${euro(t.total)} · Lieferzeit 3–6 Wochen`);
    react(via === 'mama' ? 'Hab noch ein paar Sachen dazugepackt 😍🛒 Lohnt sich ja wegen Versand!!' : st.cart.length > 1 ? `${cfg.yes} Und die anderen Sachen erst 😍📦` : cfg.yes);
  } else {
    G.inDays(1, () => G.pay(cfg.prospekt.price, cfg.prospekt.from));
    react(`Ich geh morgen zu ${cfg.prospekt.from} 🛍️ ${cfg.yes}`);
  }
}

function shopPage() {
  const st = S.flags.shop as ShopState | undefined;
  const cfg = shopCfg();
  const open = G.isOpen('shop');
  const head = h('div', { class: 'shop-head' },
    h('div', { class: 'shop-logo' }, '🛍️ ShopShop'),
    h('div', { class: 'shop-search' }, '🔍 Suche nach Schnäppchen…'),
    h('div', { class: 'shop-timer' }, '⏰ Deal endet in ', h('b', { 'data-cd': (S.flags.shopDeadline ??= Date.now() + 9 * 60 * 1000) }, '09:00')));
  const banner = h('div', { class: 'shop-banner' }, h('div', { class: 'wheel' }), h('div', {}, h('b', {}, 'DREH DAS GLÜCKSRAD! 🎰'), h('div', {}, 'Bis zu −90 % auf ALLES 🔥🔥🔥')));
  if (!st || !cfg) return h('div', { class: 'site shop' }, head, banner, h('div', { class: 'shop-grid' }, EXTRAS.map(extraCard)));
  const t = cartTotals(st.cart);
  const fresh = Date.now() - st.lastAddAt < 1400;
  return h('div', { class: 'site shop' }, head,
    idle(open, 'Gerade keine Bestellung von Mama offen.'),
    h('div', { class: 'shop-main' },
      h('div', { class: 'shop-product' },
        h('div', { class: 'shop-img' }, cfg.emoji),
        h('div', {}, h('h2', {}, cfg.item),
          h('div', { class: 'shop-price' }, euro(cfg.price), ' ', h('s', {}, euro(cfg.price * 5))),
          h('div', { class: 'shop-scarce' }, '🔥 Nur noch 2 Stück! · 87 Personen schauen gerade'),
          h('div', { class: 'shop-ship' }, `Versand ${euro(SHIPPING)} · gratis ab ${euro(FREE_FROM)} Bestellwert`))),
      h('div', { class: 'shop-cart' },
        h('h3', {}, '🛒 Warenkorb'),
        st.cart.map((c) => h('div', { class: 'cart-row' + (fresh && c.uid === st.lastAdd ? ' by-hand' : '') },
          h('span', {}, `${c.emoji} ${c.name}`), h('b', {}, euro(c.price)),
          c.main ? h('span', { class: 'x-ph' }) : h('button', { class: 'x', title: 'Entfernen', disabled: !open, onclick: () => { st.cart = st.cart.filter((x) => x.uid !== c.uid); G.invalidate('computer'); } }, '✕'),
          fresh && c.uid === st.lastAdd ? h('span', { class: 'hand' }, '🫳') : null)),
        h('div', { class: 'cart-sum' }, row('Zwischensumme', euro(t.sub)), row('Versand', t.ship ? euro(t.ship) : 'gratis'), row('Gesamt', euro(t.total))),
        t.ship ? h('div', { class: 'cart-hint' }, `Noch ${euro(FREE_FROM - t.sub)} bis zum Gratisversand! 🚚`) : null,
        btn(`Jetzt bestellen · ${euro(t.total)}`, () => chooseShop('order', 'timmy'), 'primary', open),
        btn('Nein, Mama', () => chooseShop('no', 'timmy'), 'no', open))),
    banner,
    h('h3', { class: 'shop-sub' }, 'Kunden kauften auch'),
    h('div', { class: 'shop-grid' }, EXTRAS.map(extraCard)));
}
const extraCard = (e: (typeof EXTRAS)[number]) =>
  h('div', { class: 'shop-card' }, h('div', { class: 'shop-card-img' }, e.emoji), h('div', {}, e.name), h('b', {}, euro(e.price)), h('div', { class: 'shop-card-flag' }, '−' + (40 + (e.name.length * 7) % 50) + ' %'));

// =====================================================================
// Einfache Ereignisse ohne Falle: Essen bestellen, Geschenk für Oma
// =====================================================================
interface SimpleItem { k: string; name: string; emoji: string; price: number; react: string; /** Herzen für diese Wahl, Standard +1 */ hearts?: number }
interface SimpleCfg {
  id: string; url: string; site: string; icon: string; color: string; claim: string; todo: string; todoEmoji: string;
  triggers: string[]; items: SimpleItem[]; noLabel: string; noReact: string; timeoutKey: string; idleText: string;
}
const SIMPLE: Record<'food' | 'gift', SimpleCfg> = {
  food: {
    id: 'food', url: 'www.futterflitzer.de', site: 'Futterflitzer', icon: '🛵', color: '#19a463', claim: 'Lieferung in 30 Minuten · keine Liefergebühr',
    todo: 'Essen bestellen', todoEmoji: '🍽️', timeoutKey: 'fleisch', idleText: 'Gerade hat niemand Hunger.',
    triggers: [
      'Wir haben nix mehr zu essen 😩🍽️ Bestell uns was!!',
      'Mein Magen knurrt so laut, die Nachbarn haben geklopft 😅🍽️ Bestell was!!',
      'Im Kühlschrank liegen nur noch Heilsteine 💎🧊 Bestell uns Essen!!!',
    ],
    items: [
      { k: 'schoko', name: 'Schokocreme', emoji: '🍫', price: 3.99, react: 'Seelenfutter 🍫😋 Selbstliebe geht durch den Magen!!! 💕' },
      { k: 'linsen', name: 'Linsensuppe', emoji: '🥣', price: 6.9, react: 'Linsen sind gut fürs Wurzelchakra 🌱🥣 Hat Sunny gesagt!' },
      { k: 'fleisch', name: 'Zwei Kilo Fleisch', emoji: '🥩', price: 24.9, react: 'ZWEI KILO?? 😳🥩 Okay... wir grillen!!! 🔥🔥 Ich lad die Nachbarn ein 🎉' },
    ],
    noLabel: 'Nein, Mama. Wir kochen selbst.', noReact: 'Dann ess ich eben Luft und Liebe 💨💖 ... und Toast. 🍞😒',
  },
  gift: {
    id: 'gift', url: 'www.blumen-und-glueck.de', site: 'Blumen & Glück', icon: '🎁', color: '#e0567a', claim: 'Geschenke mit Herz · Lieferung morgen',
    todo: 'Geschenk für Oma', todoEmoji: '🎂', timeoutKey: 'kette', idleText: 'Gerade hat niemand Geburtstag.',
    triggers: ['Oma hat übermorgen Geburtstag!!! 🎂👵 Such ihr was RICHTIG Schönes aus, sie hat es verdient!! Man lebt nur einmal 💎✨'],
    // Mama will verschwenden: billig kostet ein Herz, mittel ist neutral, teuer bringt eins.
    items: [
      { k: 'bonbons', name: 'Tüte Bonbons', emoji: '🍬', price: 1.99, hearts: -1, react: 'Eine Tüte BONBONS?! 😳🍬 Timmy, sei doch nicht so geizig!! Oma hat uns die Couch geschenkt!!! 😤' },
      { k: 'tulpen', name: 'Tulpenstrauß', emoji: '🌷', price: 12.9, hearts: 0, react: 'Tulpen sind schön 🌷😊 ... Hätte ruhig auch was Größeres sein dürfen, aber okay.' },
      { k: 'kette', name: 'Goldkette mit Herz', emoji: '💎', price: 89, hearts: 1, react: 'Eine GOLDKETTE!!! 💎😭 Oma wird weinen vor Glück!!! Du hast so ein großes Herz, genau wie ich 🥹💖' },
    ],
    noLabel: 'Nein, Mama. Wir malen ihr eine Karte.', noReact: 'Dann kriegt Oma eben eine selbstgemalte Karte 🖍️😒 Wie im Kindergarten.',
  },
};

for (const cfg of Object.values(SIMPLE)) {
  page(cfg.id, { url: cfg.url, title: cfg.site, icon: cfg.icon, render: () => simplePage(cfg), bookmark: () => !!S.flags['seen:' + cfg.id] });
}

function scheduleSimple(cfg: SimpleCfg, month: number, day: number) {
  G.at(month, day, () => {
    S.flags['seen:' + cfg.id] = true;
    G.mama(cfg.triggers[(month - 1) % cfg.triggers.length], { link: { label: cfg.url, page: cfg.id } });
    G.openDecision({ id: cfg.id, title: cfg.todo, emoji: cfg.todoEmoji, page: cfg.id, onTimeout: () => chooseSimple(cfg, cfg.timeoutKey, 'mama') });
  });
}

/** Ja bringt normalerweise ein Herz; einzelne Waren können mehr oder weniger bringen. */
function chooseSimple(cfg: SimpleCfg, k: string, via: Via) {
  const f = cfg.items.find((x) => x.k === k);
  if (!decide(cfg.id, via, !!f, f?.hearts)) return;
  if (!f) { react(cfg.noReact); return; }
  G.pay(f.price, `${cfg.site} ${f.name}`);
  thanks(via, cfg.id, f.emoji, 'Danke für deine Bestellung!', `${f.name} · ${euro(f.price)}`);
  react(f.react);
}

function simplePage(cfg: SimpleCfg) {
  const open = G.isOpen(cfg.id);
  return h('div', { class: 'site food', style: { '--brand': cfg.color } },
    h('div', { class: 'food-head' }, h('div', { class: 'food-logo' }, `${cfg.icon} ${cfg.site}`), h('div', {}, cfg.claim)),
    idle(open, cfg.idleText),
    h('div', { class: 'food-grid', style: { gridTemplateColumns: `repeat(${cfg.items.length}, 1fr)` } }, cfg.items.map((f) => h('div', { class: 'food-card' },
      h('div', { class: 'food-img' }, f.emoji), h('h3', {}, f.name), h('div', { class: 'food-price' }, euro(f.price)),
      btn('Bestellen', () => chooseSimple(cfg, f.k, 'timmy'), 'primary', open)))),
    h('div', { class: 'no-row' }, btn(cfg.noLabel, () => chooseSimple(cfg, 'no', 'timmy'), 'no', open)));
}

// =====================================================================
// Startseite
// =====================================================================
page('start', {
  url: 'www.findo.de', title: 'Findo', icon: '🏠',
  render: () => h('div', { class: 'site start' },
    h('div', { class: 'findo' }, h('span', { style: { color: '#4f7cff' } }, 'F'), h('span', { style: { color: '#ff5d73' } }, 'i'), h('span', { style: { color: '#ffb21e' } }, 'n'), h('span', { style: { color: '#4f7cff' } }, 'd'), h('span', { style: { color: '#2fbf71' } }, 'o')),
    h('div', { class: 'search' }, '🔍 Suchen oder Adresse eingeben'),
    h('p', { class: 'muted' }, 'Tipp: Mama schickt dir Links per WhatsApp. Ein Tippen darauf öffnet die Seite hier.')),
});

// =====================================================================
// Flair: Kettenbriefe, Selbstliebe, Sprachnachrichten
// =====================================================================
const FLAVOR: { text?: string; voice?: string }[] = [
  { text: '⚠️⚠️ WICHTIG!!! Schick diese Nachricht an 10 Leute, sonst hast du 7 Jahre kein WLAN!!! 📶😱 Ich schick sie dir, weil du mir wichtig bist 💕🙏' },
  { text: 'Ich hab beim Gewinnspiel von Sunny mitgemacht 🎁🤩 Man muss nur teilen und 5 Freundinnen markieren!! Hab dich auch markiert 😘' },
  { text: 'Heute ist Neumond 🌑✨ Ich hab alle Heilsteine zum Aufladen aufs Fensterbrett gelegt 💎💎💎 NICHT anfassen!!!' },
  { voice: 'Timmy, ich hab heute zu meinem Spiegelbild gesagt: „Ich bin genug.“ Die Nachbarin hat es gehört. Egal! Selbstliebe! 💖' },
  { text: 'Was heißt eigentlich „rizz“?? 🤔 Hab ich unter ein Video geschrieben 😅😅' },
  { text: 'Guck mal mein neues Profilbild 🤳✨🦄 (Filter: Einhorn-Königin)' },
  { voice: 'Schatz, Sunny sagt, Geld ist nur Energie. Also eigentlich sind wir voll reich. Energetisch. Hab dich lieb!' },
  { text: '🍀🍀 Diese Glücks-Kleeblatt-Nachricht wurde 1.000.000 Mal geteilt!!! Wer sie nicht teilt, verliert seine Socken 🧦😱' },
];
/** Plaudernachricht von Mama. Danach steht der Kalender kurz, damit man sie in Ruhe lesen kann. */
function flavor(month: number, day: number, i: number) {
  G.at(month, day, () => {
    const f = FLAVOR[i % FLAVOR.length];
    G.mama(f.text ?? '', f.voice ? { voice: f.voice } : {});
    G.hold(7);
  });
}

// =====================================================================
// Monatsplan
// =====================================================================
G.hooks.setupMonth = (m: number) => {
  if (m === 1) {
    G.sendPaper({
      kind: 'zettel', from: 'Mama', title: 'Zettel von Mama 💖',
      body: 'Hallo mein Schatz!\n\nDu kümmerst dich ab jetzt um unser Geld, ja? Du kannst das so gut mit dem Technikkram 🤓\n\nJeden Monat haben wir 300 € Haushaltsgeld. Die Miete ist schon bezahlt.\nIch schick dir alles per WhatsApp! 📱\n\nBitte nicht ins Minus, sonst wird der Vermieter sauer 😬\n\nKuss, Mama 😘😘😘\n\nPS: Sunny sagt, Geld ist nur Energie ✨',
    });
    // Ruhiger Einstieg: ein paar Tage zum Umschauen. Ab Mamas erster Nachricht steht der
    // Kalender; nach einer Atempause kommt die erste Aufgabe noch am selben Tag.
    G.at(1, 5, () => {
      G.mama('Guten Morgen mein Schatz ☀️💖 Du bist doch mein kleines Tech-Genie 🤓 Ich schick dir heute ein paar Sachen, ok? 😘😘');
      G.hold(10);
    });
    scheduleSimple(SIMPLE.food, 1, 5);
    scheduleSimple(SIMPLE.gift, 1, 8);
    scheduleAbo(ABOS[0], 1, 11);
    flavor(1, 11, 0); // kommt nach der Musik-Aufgabe, 3 Tage vor dem Handy
    scheduleHandy(1, 14);
    scheduleRate(RATEN[0], 1, 17);
    scheduleShop(SHOPS[0], 1, 20, 1); // Prospekt liegt schon ab Tag 1 auf dem Tisch
    scheduleFunkLetter(1, 22);
    flavor(1, 25, 3);
    flavor(1, 27, 2);
  } else {
    const v = (m - 1) % 3;
    scheduleSimple(SIMPLE.food, m, 3);
    scheduleAbo(ABOS[v], m, 7);
    scheduleRate(RATEN[v], m, 11);
    scheduleShop(SHOPS[v], m, 15, 12);
    flavor(m, 7, m * 3); // nach der Abo-Aufgabe
    flavor(m, 18, m * 3 + 1);
    flavor(m, 25, m * 3 + 2);
    if (m === 2) G.at(m, 1, () => { G.mama('Neuer Monat, neues Ich!!! 🌱✨ Sunny sagt, diesen Monat manifestieren wir Fülle 💸💸'); G.hold(7); });
  }
};
