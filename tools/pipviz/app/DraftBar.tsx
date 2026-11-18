import type { Finding, Id } from "core";
import { useState } from "react";
import { ConfirmPanel } from "./ConfirmPanel.tsx";
import type { Draft } from "./drafts.ts";
import { fullTitle } from "./model.ts";
import type { Review } from "./review.ts";

interface Props {
  drafts: Record<string, Draft>;
  active: Draft | undefined;
  stale: boolean;
  flags: Finding[];
  onPick: (name: string | undefined) => void;
  onCreate: (title: string) => void;
  onDelete: () => void;
  onLink: (finding: Finding) => void;
  onNotAffected: (finding: Finding) => void;
  onWhy: (why: string) => void;
  onSelect: (id: Id) => void;
  onCompare?: (() => void) | undefined;
  onRequirements: () => void;
  review: Review | undefined;
  onConfirm: () => Promise<string | undefined>;
}

const slug = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export function DraftBar({
  drafts,
  active,
  stale,
  flags,
  onPick,
  onCreate,
  onDelete,
  onLink,
  onNotAffected,
  onWhy,
  onSelect,
  onCompare,
  onRequirements,
  review,
  onConfirm,
}: Props) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const [naming, setNaming] = useState(false);
  const [title, setTitle] = useState("");
  const missed = flags.filter((flag) => flag.code === "unlinked-downstream-effect");
  const other = flags.filter((flag) => flag.code !== "unlinked-downstream-effect");

  return (
    <section className="draft-bar" aria-label="Draft">
      <div className="draft-row">
        <label className="field inline">
          Draft
          <select value={active?.name ?? ""} onChange={(event) => onPick(event.target.value || undefined)}>
            <option value="">None: the product as it is</option>
            {Object.values(drafts).map((draft) => (
              <option key={draft.name} value={draft.name}>
                {draft.title}
              </option>
            ))}
          </select>
        </label>
        {naming ? (
          <form
            className="draft-row"
            onSubmit={(event) => {
              event.preventDefault();
              if (!slug(title)) return;
              onCreate(title.trim());
              setNaming(false);
              setTitle("");
            }}
          >
            <input
              className="search"
              autoFocus
              placeholder="What are you trying out?"
              aria-label="Name the draft"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <button type="submit" className="button primary small">
              Start draft
            </button>
          </form>
        ) : (
          <button type="button" className="button small" onClick={() => setNaming(true)}>
            New draft
          </button>
        )}
        {active && (
          <button type="button" className="button small" onClick={onRequirements}>
            Requirements
          </button>
        )}
        {active && (
          <button type="button" className="button small" onClick={() => setConfirming(true)}>
            Confirm draft
          </button>
        )}
        {active && (
          <button type="button" className="button small" onClick={onDelete}>
            Delete draft
          </button>
        )}
        {onCompare && (
          <button type="button" className="button small" onClick={onCompare}>
            Compare drafts
          </button>
        )}
      </div>
      {active && confirming && review && (
        <ConfirmPanel
          review={review}
          error={error}
          onConfirm={async () => {
            const problem = await onConfirm();
            setError(problem);
            if (!problem) setConfirming(false);
          }}
          onCancel={() => {
            setConfirming(false);
            setError(undefined);
          }}
        />
      )}
      {active && (
        <label className="field why">
          Why
          <textarea
            key={active.name}
            defaultValue={active.why ?? ""}
            placeholder="The problem this solves, and for whom"
            onBlur={(event) => event.target.value.trim() !== (active.why ?? "") && onWhy(event.target.value.trim())}
          />
        </label>
      )}
      {active && stale && (
        <p className="warning">This draft was made against an older version of the spec. Check its steps still fit.</p>
      )}
      {active && (
        <div className="draft-flags">
          {flags.length === 0 && active.steps.length === 0 ? (
            <p className="quiet">Nothing flagged yet. Add or move a step to see what it touches.</p>
          ) : flags.length === 0 ? (
            <p className="quiet">
              Every effect further on has been decided
              {active.notAffected.length > 0 && `, ${active.notAffected.length} of them as not affected`}.
            </p>
          ) : (
            <>
              {missed.length > 0 && (
                <p>
                  <strong>{missed.length} effects further on</strong> that the draft's new or changed steps don't link
                  to. Link each one the step affects; leave the rest.
                </p>
              )}
              <ul>
                {[...missed, ...other].map((flag, index) => (
                  <li key={index} className={`level-${flag.level}`}>
                    <button type="button" className="link" onClick={() => onSelect(flag.subject ?? flag.link!.from)}>
                      {fullTitle(flag.subject ?? flag.link!.from)}
                    </button>
                    <span>
                      {flag.code === "unlinked-downstream-effect"
                        ? `${flag.link!.kind} ${fullTitle(flag.link!.to)} is ${flag.path?.length ?? "?"} steps on.`
                        : flag.message}
                    </span>
                    {flag.code === "unlinked-downstream-effect" && (
                      <>
                        <button type="button" className="button small" onClick={() => onLink(flag)}>
                          Link it
                        </button>
                        <button type="button" className="button small" onClick={() => onNotAffected(flag)}>
                          Doesn't affect it
                        </button>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}

export { slug };
