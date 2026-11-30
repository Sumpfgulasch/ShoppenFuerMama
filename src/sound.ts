// Alle Sounds werden live mit Web Audio erzeugt – keine Audiodateien.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = localStorage.getItem('timmy-muted') === '1';

export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  localStorage.setItem('timmy-muted', muted ? '1' : '0');
}

/** Browser erlauben Audio erst nach einer Nutzeraktion. */
export function unlockAudio() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

interface ToneOpts { type?: OscillatorType; vol?: number; slideTo?: number }
function tone(freq: number, start: number, dur: number, o: ToneOpts = {}) {
  const c = ctx!;
  const t0 = c.currentTime + start;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(o.vol ?? 0.2, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master!);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

const SOUNDS = {
  /** Neue WhatsApp-Nachricht: heller Zweiklang */
  msg: () => { tone(880, 0, 0.13, { type: 'triangle', vol: 0.22 }); tone(1320, 0.09, 0.2, { type: 'triangle', vol: 0.2 }); },
  /** Mama drängelt: schneller, höher, dreifach */
  nag: () => { [1046, 1318, 1568].forEach((f, i) => tone(f, i * 0.07, 0.1, { type: 'square', vol: 0.07 })); },
  /** Timmy schickt eine Antwort */
  sent: () => tone(700, 0, 0.08, { type: 'sine', vol: 0.1, slideTo: 900 }),
  /** Geldeingang: Münzklimpern */
  credit: () => { tone(1568, 0, 0.08, { type: 'square', vol: 0.06 }); tone(2093, 0.07, 0.35, { type: 'square', vol: 0.06 }); },
  /** Abbuchung: kurzer, fallender Ton */
  debit: () => { tone(587, 0, 0.12, { type: 'triangle', vol: 0.25 }); tone(392, 0.11, 0.3, { type: 'triangle', vol: 0.25, slideTo: 330 }); },
  /** Kalender-Erinnerung: Glöckchen */
  bell: () => { tone(1046, 0, 0.8, { vol: 0.2 }); tone(2093, 0, 0.5, { vol: 0.06 }); tone(1046, 0.25, 0.8, { vol: 0.12 }); },
  /** Herz dazu: Glitzer nach oben */
  heartUp: () => { [784, 988, 1318, 1568].forEach((f, i) => tone(f, i * 0.06, 0.18, { type: 'triangle', vol: 0.14 })); },
  /** Herz weg: dumpf nach unten */
  heartDown: () => tone(260, 0, 0.35, { type: 'sawtooth', vol: 0.07, slideTo: 130 }),
  /** Zeitbalken: Ticken */
  tick: () => tone(1500, 0, 0.035, { type: 'square', vol: 0.05 }),
  /** Timeout: enttäuschtes Wah-wah */
  fail: () => {
    [[392, 370], [370, 349], [349, 330]].forEach(([a, b], i) => tone(a, i * 0.28, 0.26, { type: 'sawtooth', vol: 0.06, slideTo: b }));
    tone(330, 0.84, 0.7, { type: 'sawtooth', vol: 0.06, slideTo: 247 });
  },
  /** Monat geschafft */
  fanfare: () => {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.12, 0.2, { type: 'triangle', vol: 0.18 }));
    [523, 659, 784, 1046].forEach((f) => tone(f, 0.5, 0.9, { type: 'triangle', vol: 0.1 }));
  },
  /** Spielende */
  lose: () => { [440, 415, 392, 349].forEach((f, i) => tone(f, i * 0.32, 0.4, { type: 'triangle', vol: 0.18 })); tone(262, 1.3, 1.1, { type: 'triangle', vol: 0.15 }); },
};
export type SoundName = keyof typeof SOUNDS;

export function sfx(name: SoundName) {
  if (muted || !ctx || ctx.state !== 'running') return;
  SOUNDS[name]();
}
