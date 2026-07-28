export interface ThemeDef {
  id: string;
  label: string;
  swatch: string;
}

export const THEMES: ThemeDef[] = [
  { id: "moye", label: "墨夜", swatch: "linear-gradient(135deg,#0c1211,#1b2620)" },
  { id: "zhuge", label: "朱閣", swatch: "linear-gradient(135deg,#2a120e,#c2452f)" },
  { id: "qingci", label: "青瓷", swatch: "linear-gradient(135deg,#0f2420,#3f8f73)" },
  { id: "zhulu", label: "竹露", swatch: "linear-gradient(135deg,#16261a,#6f8f2f)" },
  { id: "xuanzhi", label: "宣紙", swatch: "linear-gradient(135deg,#e6d2aa,#c79a52)" },
  { id: "chenxi", label: "晨曦", swatch: "linear-gradient(135deg,#f6ddaa,#78a6c8)" },
  { id: "bairi", label: "白晝", swatch: "linear-gradient(135deg,#f7f1df,#8fc2e8)" },
  { id: "songfeng", label: "松風", swatch: "linear-gradient(135deg,#e9efcf,#7fad7a)" },
  { id: "chunxing", label: "春杏", swatch: "linear-gradient(135deg,#fde2dc,#78b78a)" },
  { id: "qingchuan", label: "晴川", swatch: "linear-gradient(135deg,#e4f4ff,#d7ad58)" },
  { id: "qiuguang", label: "秋光", swatch: "linear-gradient(135deg,#fff0c7,#c87b43)" },
];

const KEY = "lunyu-theme";

export function loadTheme(): string {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored && THEMES.some((t) => t.id === stored)) return stored;
  } catch {
    /* ignore */
  }
  return "moye";
}

export function applyTheme(id: string): void {
  if (typeof document !== "undefined") document.documentElement.dataset.theme = id;
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* ignore */
  }
}

export function initTheme(): void {
  applyTheme(loadTheme());
}
