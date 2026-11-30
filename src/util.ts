type Child = Node | string | number | null | undefined | false | Child[];

/** Kleiner DOM-Helfer: h('div', { class: 'x', onclick }, ...kinder) */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, unknown> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = String(v);
    else if (k === 'style' && typeof v === 'object') {
      for (const [sk, sv] of Object.entries(v as Record<string, string>)) {
        if (sk.startsWith('--')) el.style.setProperty(sk, sv);
        else (el.style as any)[sk] = sv;
      }
    }
    else if (k === 'html') el.innerHTML = String(v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  append(el, children);
  return el;
}

function append(el: Element, children: Child[]) {
  for (const c of children) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.append(c instanceof Node ? c : String(c));
  }
}

export function svg(markup: string, cls = ''): HTMLElement {
  return h('div', { class: 'svg ' + cls, html: markup });
}

const fmt = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
export const euro = (n: number) => fmt.format(n);
export const round2 = (n: number) => Math.round(n * 100) / 100;
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
