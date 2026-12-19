import { useEffect, useState } from "react";
import type { MainHand } from "../lib/engine";
import { dirOf, t, useLang } from "../lib/i18n";

interface Item {
  /** what you do */
  name: string;
  /** what happens */
  how: string;
}
interface Section {
  title: string;
  items: Item[];
}

type Tab = "hands" | "typing" | "touch";

const HANDS: Section[] = [
  {
    title: "Cards",
    items: [
      { name: "Index finger, held on canvas", how: "New card" },
      { name: "Pinch a card", how: "Move it" },
      { name: "Pinch the canvas", how: "Pan" },
      { name: "Fist on a card", how: "Select · again for buttons" },
      { name: "Pinch a button", how: "Press it (bin asks first)" },
      { name: "The bin", how: "A checkmark to delete, an ✕ to cancel" },
      { name: "Buttons under a card", how: "Bin · colour · duplicate" },
      { name: "Triangle, top right of a card", how: "Mark it red · press a red one to remove it" },
    ],
  },
  {
    title: "Several cards",
    items: [
      { name: "2nd hand: pinch a card", how: "Add to selection" },
      { name: "2nd hand: pinch canvas, drag", how: "Frame-select" },
      { name: "Hover one, fist another · 2 s", how: "Put it below" },
    ],
  },
  {
    title: "Groups",
    items: [
      { name: "Drop a card on another", how: "Stack them" },
      { name: "Fist on a deck", how: "Select · again for next card" },
      { name: "Pinch deck, release, spread", how: "Ungroup" },
    ],
  },
  {
    title: "Board",
    items: [
      { name: "Victory sign, up / down", how: "Zoom · text size" },
      { name: "Palms together · 2 s", how: "Tidy up" },
      { name: "…keep to 7 s", how: "Archive all" },
      { name: "Both fists", how: "Dark mode" },
    ],
  },
];

const TYPING: Section[] = [
  {
    title: "Type",
    items: [
      { name: "Rock sign, hold", how: "Keyboard on / off" },
      { name: "Phone sign, hold", how: "Voice on / off" },
      { name: "Pinch a key", how: "Type it" },
      { name: "Point at text", how: "Move the cursor" },
      { name: "Pinch text, drag", how: "Select text" },
    ],
  },
  {
    title: "Hand keys",
    items: [
      { name: "Fist · main / 2nd hand", how: "Space / Backspace" },
      { name: "Pinky · main / 2nd hand", how: "Dot / Enter" },
      { name: "Both fists", how: "EN ⇄ فارسی" },
    ],
  },
];

/** the touch / mouse mode: every function on a phone, a tablet or with a mouse alone */
const TOUCH: Section[] = [
  {
    title: "Cards",
    items: [
      { name: "Tap a card", how: "Select · buttons appear" },
      { name: "Double-tap a single card (mobile)", how: "Type" },
      { name: "Hold the text while typing", how: "Use device editing tools" },
      { name: "A button, under a card", how: "Text size · slide to change" },
      { name: "Hold a card or deck, then drag", how: "Move it" },
      { name: "Drag the canvas", how: "Pan" },
      { name: "Double-tap the canvas", how: "New card" },
      { name: "Buttons under a card", how: "Bin · colour · text size · duplicate · link" },
      { name: "Triangle, top right of a card", how: "Mark it red · press a red one to remove it" },
      { name: "Link button", how: "Then tap the card it goes under" },
    ],
  },
  {
    title: "Decks",
    items: [
      { name: "Tap a deck", how: "Select · again for next card" },
      { name: "Hold the selected deck · Enter", how: "Type into its top card" },
      { name: "Title, above the deck", how: "Tap the title to rename it" },
      { name: "Buttons under the deck", how: "Take out · ungroup · expand · duplicate · link" },
    ],
  },
  {
    title: "Several cards",
    items: [
      { name: "Tap a card while another is selected", how: "Pick both · tap more to add" },
      { name: "Hold a card or deck, let go", how: "Pick it" },
      { name: "Hold the canvas, then drag", how: "Frame-select" },
      { name: "Bar at the bottom", how: "Bin · colour · group · link" },
    ],
  },
  {
    title: "Voice",
    items: [
      { name: "Microphone, top right", how: "Only while you write · tap to dictate" },
      { name: "Microphone · hold", how: "EN ⇄ فارسی" },
    ],
  },
  {
    title: "View",
    items: [
      { name: "Two fingers · mouse wheel", how: "Zoom · pan" },
      { name: "Trackpad: two fingers", how: "Pan · pinch to zoom" },
      { name: "cherky, top left", how: "Back to the main menu" },
      { name: "Title box, top", how: "Name the board" },
      { name: "Moon · download, top right", how: "Dark mode · save the board as .md" },
      { name: "Menu, top right", how: "Tidy up · archive · sound · language · guide · about" },
      { name: "Round buttons, bottom right", how: "Zoom · reset the view" },
      { name: "Load boards · Open a .md file", how: "Bring a saved board back" },
      { name: "Empty space in the main menu", how: "Back to your board" },
    ],
  },
];

const LABEL: Record<Tab, string> = { hands: "Hands", typing: "Typing", touch: "Touch & mouse" };

interface Props {
  open: boolean;
  onClose: () => void;
  /** which guide: the camera's, the touch / mouse mode's, or all of them (main menu) */
  mode: "hands" | "pointer" | "all";
  mainHand: MainHand;
  onMainHand: (h: MainHand) => void;
  onClear: () => void;
  /** play the animated walkthrough */
  onTour: () => void;
}

/** The gestures, as plain text: what you do, and what it does. */
export default function Guide({ open, onClose, mode, mainHand, onMainHand, onClear, onTour }: Props) {
  const lang = useLang();
  const tabs: Tab[] = mode === "pointer" ? ["touch"] : mode === "hands" ? ["hands", "typing"] : ["hands", "typing", "touch"];
  const [pick, setPick] = useState<Tab>("hands");
  /** "Reset board" is asked for first: a checkmark to go ahead, an ✕ to leave everything as it is */
  const [asking, setAsking] = useState(false);
  const tab: Tab = tabs.includes(pick) ? pick : tabs[0];

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);

  if (!open) return null;
  const tl = (k: string) => t(k);
  const sections = tab === "hands" ? HANDS : tab === "typing" ? TYPING : TOUCH;

  return (
    <div data-ui dir={dirOf(lang)} className="menu-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-white/85 p-4 backdrop-blur-md" onClick={onClose}>
      <div
        className="menu-panel rise flex max-h-full w-full max-w-[600px] flex-col overflow-hidden"
        style={{
          borderRadius: 30,
          background: "#d8d5cc",
          boxShadow: "0 2px 4px rgba(71,68,64,0.18), 0 40px 80px -30px rgba(71,68,64,0.55)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5 px-6 pb-3 pt-5">
          <div className="text-[18px] font-semibold tracking-tight text-ink">{t("Guide")}</div>
          {tabs.length > 1 && (
            <div className="order-3 flex w-full justify-center rounded-full bg-white/55 p-0.5 sm:order-none sm:w-auto" role="tablist">
              {tabs.map((tb) => (
                <button
                  key={tb}
                  role="tab"
                  aria-selected={tab === tb}
                  onClick={() => setPick(tb)}
                  className={`flex-1 whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-semibold transition sm:flex-none sm:px-4 ${tab === tb ? "bg-umber text-card" : "bg-transparent text-umber"}`}
                >
                  {tl(LABEL[tb])}
                </button>
              ))}
            </div>
          )}
          <button
            className="flex h-8 w-8 items-center justify-center rounded-full text-[20px] leading-none text-umber hover:bg-white/50"
            onClick={onClose}
            aria-label={t("Close guide")}
          >
            ×
          </button>
        </div>

        <div className="flex flex-col gap-3.5 overflow-y-auto px-6 pb-4">
          {/* the animated tour of the controls */}
          <button
            type="button"
            onClick={onTour}
            className="flex h-11 w-full shrink-0 items-center justify-center gap-2.5 rounded-full bg-umber px-5 text-[13px] font-semibold text-card transition hover:bg-ink"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <circle cx="12" cy="12" r="9" />
              <path d="M10 8.5l5.5 3.5L10 15.5z" />
            </svg>
            {t("Take the walkthrough")}
          </button>
          {sections.map((sec) => (
            <section key={sec.title}>
              <h3 className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-clay">{t(sec.title)}</h3>
              <dl className="overflow-hidden rounded-2xl bg-white/60">
                {sec.items.map((it, i) => (
                  <div
                    key={it.name}
                    className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-baseline gap-x-4 px-4 py-2"
                    style={{ borderTop: i ? "1px solid rgba(71,68,64,0.1)" : "none" }}
                  >
                    <dt className="text-[12.5px] font-semibold leading-snug text-ink">{t(it.name)}</dt>
                    <dd className="text-[12.5px] leading-snug text-umber">{t(it.how)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/50 px-6 py-3">
          {mode === "pointer" ? (
            <div className="text-[11.5px] text-clay">{t("Esc · deselect")}</div>
          ) : (
            <div className="flex items-center gap-2 text-[12px] text-umber">
              {t("Main hand")}
              <div className="flex rounded-full bg-white/55 p-0.5" role="radiogroup" aria-label={t("Main hand")}>
                {(["right", "left"] as const).map((h) => (
                  <button
                    key={h}
                    role="radio"
                    aria-checked={mainHand === h}
                    onClick={() => onMainHand(h)}
                    className={`rounded-full px-3 py-1 text-[11.5px] font-semibold capitalize transition ${mainHand === h ? "bg-umber text-card" : "bg-transparent text-umber"}`}
                  >
                    {t(h)}
                  </button>
                ))}
              </div>
            </div>
          )}
          {asking ? (
            <div className="flex items-center gap-2">
              <span className="text-[12px] font-medium text-umber">{t("Reset board?")}</span>
              <button
                type="button"
                aria-label={t("Confirm delete")}
                title={t("Confirm delete")}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-umber text-card transition hover:bg-ink active:scale-95"
                onClick={() => { setAsking(false); onClear(); }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </button>
              <button
                type="button"
                aria-label={t("Cancel")}
                title={t("Cancel")}
                className="flex h-7 w-7 items-center justify-center rounded-full text-umber transition hover:bg-white/60 active:scale-95"
                onClick={() => setAsking(false)}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
                </svg>
              </button>
            </div>
          ) : (
            <button className="text-[12px] font-medium text-clay underline-offset-2 hover:underline" onClick={() => setAsking(true)}>
              {t("Reset board")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
