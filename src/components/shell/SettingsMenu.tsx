import { useEffect, useRef, useState } from "react";
import { Check, Palette } from "lucide-react";
import { THEMES, applyTheme, loadTheme } from "../../lib/theme";

export function SettingsMenu() {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState(loadTheme());
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  function pick(id: string) {
    setTheme(id);
    applyTheme(id);
  }

  return (
    <div className="settings" ref={ref}>
      <button
        className={`tb-btn${open ? " on" : ""}`}
        onClick={() => setOpen((o) => !o)}
        title="主題色系"
        aria-haspopup="true"
        aria-expanded={open}
      >
        <Palette size={15} />
      </button>
      {open && (
        <div className="settings-pop" role="menu">
          <div className="sp-title">色系</div>
          <div className="sp-themes">
            {THEMES.map((t) => (
              <button
                key={t.id}
                className={`sp-swatch${theme === t.id ? " on" : ""}`}
                onClick={() => pick(t.id)}
                role="menuitemradio"
                aria-checked={theme === t.id}
              >
                <span className="sw-chip" style={{ background: t.swatch }} />
                {t.label}
                {theme === t.id && <Check size={13} />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
