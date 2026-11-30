import './style.css';
import * as G from './game';
import './events';
import { mount, render, update } from './ui';
import { unlockAudio } from './sound';

const stage = document.getElementById('stage')!;

function fit() {
  const s = Math.min(window.innerWidth / 1600, window.innerHeight / 900);
  stage.style.transform = `translate(-50%, -50%) scale(${s})`;
}
window.addEventListener('resize', fit);
fit();

mount(stage);
G.newGame();
// Audio darf erst nach einer Nutzeraktion starten
window.addEventListener('pointerdown', unlockAudio, { once: true });

window.addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).tagName === 'INPUT') return;
  if (e.code === 'Space' || e.code === 'Escape') {
    e.preventDefault();
    if (G.S.finePrint && e.code === 'Escape') G.closeFine();
    else G.togglePause();
  }
});
// Tab verlassen = Pause
document.addEventListener('visibilitychange', () => {
  if (document.hidden && G.S.running && !G.S.overlay) G.togglePause();
});

let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  G.tick(dt);
  render();
  update();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Debug-Zugriff im Browser: window.game
(window as any).game = G;
(window as any).ui = { render, update };
