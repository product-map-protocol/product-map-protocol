import type { Id } from "core";
import { useState } from "react";
import { slug } from "./DraftBar.tsx";
import { fullTitle } from "./model.ts";

interface Props {
  draftTitle: string;
  selected: Id;
  intent: string | undefined;
  next: Id[];
  ids: Id[];
  kinds: string[];
  onAddAfter: (title: string, statement: string, slotBefore: Id | undefined) => void;
  onLink: (kind: string, to: Id) => void;
  given: string[];
  within: string | undefined;
  onIntent: (text: string, given: string[], within: string | undefined) => void;
}

export function DraftTools({
  draftTitle,
  selected,
  intent,
  given,
  within,
  next,
  ids,
  kinds,
  onAddAfter,
  onLink,
  onIntent,
}: Props) {
  const [givenText, setGivenText] = useState(given.join("\n"));
  const [withinText, setWithinText] = useState(within ?? "");
  const [mode, setMode] = useState<"add" | "link" | "intent" | undefined>();
  const [title, setTitle] = useState("");
  const [statement, setStatement] = useState("");
  const [slot, setSlot] = useState(true);
  const [kind, setKind] = useState(kinds[0] ?? "leads-to");
  const [target, setTarget] = useState("");
  const [text, setText] = useState(intent ?? "");
  const close = () => {
    setMode(undefined);
    setTitle("");
    setStatement("");
  };

  return (
    <section className="draft-tools" aria-label="Change this in the draft">
      <h3>Change it in the draft: {draftTitle}</h3>
      <div className="draft-row">
        <button type="button" className="button small" onClick={() => setMode("add")}>
          Add a step after this
        </button>
        <button type="button" className="button small" onClick={() => setMode("link")}>
          Link to another part
        </button>
        <button
          type="button"
          className="button small"
          onClick={() => {
            setText(intent ?? "");
            setMode("intent");
          }}
        >
          {intent ? "Change its intent" : "Write its intent"}
        </button>
      </div>

      {mode === "add" && (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            if (!slug(title) || !statement.trim()) return;
            onAddAfter(title.trim(), statement.trim(), slot ? next[0] : undefined);
            close();
          }}
        >
          <input
            className="search"
            autoFocus
            placeholder="Name, e.g. Ask for a review"
            aria-label="Step name"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <textarea
            placeholder="What happens, in one checkable sentence"
            aria-label="What happens"
            value={statement}
            onChange={(event) => setStatement(event.target.value)}
          />
          {next[0] && (
            <label className="check">
              <input type="checkbox" checked={slot} onChange={(event) => setSlot(event.target.checked)} />
              Slot it in before {fullTitle(next[0])}
            </label>
          )}
          <div className="draft-row">
            <button type="submit" className="button primary small">
              Add step
            </button>
            <button type="button" className="button small" onClick={close}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {mode === "link" && (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            if (!ids.includes(target)) return;
            onLink(kind, target);
            close();
          }}
        >
          <div className="draft-row">
            <select aria-label="How it's linked" value={kind} onChange={(event) => setKind(event.target.value)}>
              {kinds.map((each) => (
                <option key={each}>{each}</option>
              ))}
            </select>
            <input
              className="search"
              list="all-parts"
              placeholder="Which part"
              aria-label="Which part"
              value={target}
              onChange={(event) => setTarget(event.target.value)}
            />
            <datalist id="all-parts">
              {ids.map((id) => (
                <option key={id} value={id}>
                  {fullTitle(id)}
                </option>
              ))}
            </datalist>
          </div>
          <div className="draft-row">
            <button type="submit" className="button primary small">
              Add link
            </button>
            <button type="button" className="button small" onClick={close}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {mode === "intent" && (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            if (!text.trim()) return;
            const lines = givenText
              .split("\n")
              .map((line) => line.trim())
              .filter(Boolean);
            onIntent(text.trim(), lines, withinText.trim() || undefined);
            close();
          }}
        >
          <textarea
            autoFocus
            aria-label="Intent"
            placeholder="What happens, in one checkable sentence"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <label className="stack">
            <span className="quiet">Given (one condition per line)</span>
            <textarea
              aria-label="Given"
              placeholder="The order has been collected."
              value={givenText}
              onChange={(event) => setGivenText(event.target.value)}
            />
          </label>
          <label className="stack">
            <span className="quiet">Within (for something that happens later)</span>
            <input
              className="search"
              aria-label="Within"
              placeholder="e.g. 1 day"
              value={withinText}
              onChange={(event) => setWithinText(event.target.value)}
            />
          </label>
          <div className="draft-row">
            <button type="submit" className="button primary small">
              Save intent
            </button>
            <button type="button" className="button small" onClick={close}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
