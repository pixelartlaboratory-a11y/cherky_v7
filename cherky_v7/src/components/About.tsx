import { useEffect } from "react";
import { dirOf, t, useLang } from "../lib/i18n";

interface Props {
  open: boolean;
  onClose: () => void;
}

/** the opening line: it starts with what matters most */
const LEAD = "Your privacy comes first. cherky has no account, no cloud and no tracking — your notes stay on your device, and what never leaves it cannot be read, sold or lost by anyone else.";

/** the sections: a title and a short paragraph each, meant for everyone (English texts: they are translated by `t`) */
const SECTIONS: { title: string; body: string }[] = [
  {
    title: "What is cherky?",
    body: "A simple canvas for your thoughts: write on cards, group them and link them. Everything is saved as plain files that belong to you.",
  },
  {
    title: "Your files, your rules",
    body: "There is no cherky server. Your boards live on this device, and the files you save are yours alone. Keep them, move them, back them up or delete them — nobody else holds a copy.",
  },
  {
    title: "What is a Markdown file?",
    body: "Markdown (.md) is a plain text file that almost any app can open — no account, no special program. cherky saves each board as one: the title becomes the file name and every card becomes a paragraph. Any ordinary note can be opened as a board, too.",
  },
  {
    title: "Inspired by Obsidian Canvas",
    body: "cherky is inspired by Obsidian Canvas and by Obsidian's local-first, plain-text idea. It is a practice project, made independently — not affiliated with Obsidian.",
  },
];

const NOTE = "cherky never sends your boards anywhere. The only things it downloads are the hand-tracking model used by Airboard and, when you dictate, your browser's own speech recognition.";

/** The "about" page: what the .md files are, why they matter, and where the idea comes from. */
export default function About({ open, onClose }: Props) {
  const lang = useLang();

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div data-ui dir={dirOf(lang)} role="dialog" aria-label={t("About cherky")} className="menu-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-white/85 p-4 backdrop-blur-md" onClick={onClose}>
      <div
        className="menu-panel rise flex max-h-full w-full max-w-[520px] flex-col overflow-hidden"
        style={{ borderRadius: 30, background: "#d8d5cc", boxShadow: "0 2px 4px rgba(71,68,64,0.18), 0 40px 80px -30px rgba(71,68,64,0.55)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 pb-2 pt-5">
          <div className="text-[18px] font-semibold tracking-tight text-ink">{t("About cherky")}</div>
          <button className="flex h-8 w-8 items-center justify-center rounded-full text-[20px] leading-none text-umber hover:bg-white/50" onClick={onClose} aria-label={t("Close about")}>
            ×
          </button>
        </div>

        <div className="flex flex-col gap-8 overflow-y-auto px-6 pb-7 pt-3">
          <p className="text-[15px] font-semibold leading-[1.7] text-ink">{t(LEAD)}</p>
          {SECTIONS.map((s) => (
            // (a faint line above every part, with plenty of room around it)
            <section key={s.title} className="border-t pt-6" style={{ borderColor: "rgba(71,68,64,0.13)" }}>
              <h3 className="mb-2 text-[13.5px] font-semibold text-ink">{t(s.title)}</h3>
              <p className="text-[13px] leading-[1.7] text-umber">{t(s.body)}</p>
            </section>
          ))}
          <p className="border-t pt-6 text-[11.5px] leading-[1.7] text-clay" style={{ borderColor: "rgba(71,68,64,0.13)" }}>{t(NOTE)}</p>
        </div>

        {/* who made it: small and quiet, at the bottom — in lower case, with the social handle only (no name) */}
        <div className="flex shrink-0 flex-col items-center gap-0.5 border-t px-6 pb-4 pt-3 text-center" style={{ borderColor: "rgba(71,68,64,0.13)" }}>
          <div className="text-[10.5px] font-medium tracking-[0.04em] text-clay opacity-80">{t("designed & developed by")}</div>
          <div dir="ltr" className="text-[13px] font-semibold tracking-[0.02em] text-ink">@sohrsadi</div>
        </div>
      </div>
    </div>
  );
}
