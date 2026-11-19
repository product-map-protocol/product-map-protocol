import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { placeCard, STOPS, visibleBox, type Box } from "./tour.ts";

const SEEN = "pmpviz.tour-seen";

export function tourSeen(): boolean {
  try {
    return localStorage.getItem(SEEN) === "yes";
  } catch {
    return true;
  }
}

export function markSeen() {
  try {
    localStorage.setItem(SEEN, "yes");
  } catch {}
}

export function Tour({ onClose }: { onClose: () => void }) {
  const stops = STOPS.filter((stop) => document.querySelector(`[data-tour="${stop.target}"]`));
  const [index, setIndex] = useState(0);
  const [hole, setHole] = useState<Box>();
  const [at, setAt] = useState<{ left: number; top: number }>();
  const card = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const stop = stops[index];

  const close = () => {
    markSeen();
    onClose();
  };

  useLayoutEffect(() => {
    if (!stop) return;
    const measure = () => {
      const element = document.querySelector(`[data-tour="${stop.target}"]`);
      if (!element || !card.current) return;
      const rect = element.getBoundingClientRect();
      const viewport = { left: 0, top: 0, width: innerWidth, height: innerHeight };
      const box = visibleBox(rect, viewport);
      setHole(box);
      setAt(placeCard(box, { width: card.current.offsetWidth, height: card.current.offsetHeight }, viewport));
    };
    measure();
    addEventListener("resize", measure);
    return () => removeEventListener("resize", measure);
  }, [stop]);

  useEffect(() => next.current?.focus(), [index]);

  if (!stop) return null;
  const last = index === stops.length - 1;
  return (
    <div
      className="tour"
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") close();
      }}
    >
      <div className="tour-shade" />
      {hole && <div className="tour-hole" style={hole} />}
      <div
        ref={card}
        className="tour-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        style={at ?? { visibility: "hidden" }}
      >
        <p className="quiet">
          {index + 1} of {stops.length}
        </p>
        <h2 id="tour-title">{stop.title}</h2>
        <p>{stop.body}</p>
        <div className="draft-row">
          <button
            ref={next}
            type="button"
            className="button primary small"
            onClick={() => (last ? close() : setIndex(index + 1))}
          >
            {last ? "Done" : "Next"}
          </button>
          {index > 0 && (
            <button type="button" className="button small" onClick={() => setIndex(index - 1)}>
              Back
            </button>
          )}
          {!last && (
            <button type="button" className="link" onClick={close}>
              Skip the tour
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function TourOffer({ onStart, onDismiss }: { onStart: () => void; onDismiss: () => void }) {
  return (
    <aside className="tour-offer" aria-label="Tour">
      <p>
        <strong>New here?</strong> A quick tour shows what's on the screen and how to try a change.
      </p>
      <div className="draft-row">
        <button type="button" className="button primary small" onClick={onStart}>
          Show me around
        </button>
        <button type="button" className="button small" onClick={onDismiss}>
          Not now
        </button>
      </div>
    </aside>
  );
}
