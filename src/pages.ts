// Registry der Browser-Seiten am Computer.
export interface Page {
  url: string;
  title: string;
  icon: string;
  render: () => HTMLElement;
  /** Lesezeichen nur zeigen, wenn true */
  bookmark?: () => boolean;
}

export const pages: Record<string, Page> = {};
export const pageOrder: string[] = [];

export function page(id: string, p: Page) {
  pages[id] = p;
  pageOrder.push(id);
}
