import type { Finding, Id } from "core";
import { useEffect, useState } from "react";
import { ConfirmPanel } from "./ConfirmPanel.tsx";
import type { Draft } from "./drafts.ts";
import { fullTitle } from "./model.ts";
import { draftProgress, STAGES, type Stage } from "./progress.ts";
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
  const [error, setError] = useState<string>();
  const [naming, setNaming] = useState(false);
  const [title, setTitle] = useState("");
  const [picked, setPicked] = useState<Stage>();
  useEffect(() => setPicked(undefined), [active?.name]);
  const missed = flags.filter((flag) => flag.code === "unlinked-downstream-effect");
  const other = flags.filter((flag) => flag.code !== "unlinked-downstream-effect");
  const progress = active && draftProgress(active, missed.length, review?.ready ?? false);
  const shown = picked ?? progress?.current;
  const changedParts = active ? [...new Set(active.steps.map((step) => step.id))] : [];
  const detail: Record<Stage, string> = {
    change: progress?.changed ? `${progress.changed} ${progress.changed === 1 ? "part" : "parts"} changed` : "",
    decide: !progress?.changed ? "" : progress.open > 0 ? `${progress.open} still open` : "all decided",
    confirm: progress?.ready ? "ready" : "",
  };

  return (
    <section className="draft-bar" aria-label="Draft" data-tour="draft">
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
              placeholder="What are you changing?"
              aria-label="Name the draft"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <button type="submit" className="button primary small">
              Start draft
            </button>
            <button type="button" className="button small" onClick={() => setNaming(false)}>
              Cancel
            </button>
          </form>
        ) : (
          <button type="button" className={`button small${active ? "" : " primary"}`} onClick={() => setNaming(true)}>
            New draft
          </button>
        )}
        <span className="draft-extra">
          {active && (
            <button type="button" className="link" onClick={onRequirements}>
              Requirements
            </button>
          )}
          {onCompare && (
            <button type="button" className="link" onClick={onCompare}>
              Compare drafts
            </button>
          )}
          {active && (
            <button type="button" className="link" onClick={onDelete}>
              Delete draft
            </button>
          )}
        </span>
      </div>
      {!active && !naming && (
        <p className="quiet">
          A draft is a change you try out on the map before it becomes how the product is meant to work. The spec stays
          as it is until you confirm the draft.
        </p>
      )}
      {active && progress && shown && (
        <>
          <ol className="draft-steps" aria-label="Steps">
            {STAGES.map((stage, index) => (
              <li key={stage}>
                <button
                  type="button"
                  aria-current={shown === stage ? "step" : undefined}
                  className={progress.done[stage] ? "done" : ""}
                  onClick={() => setPicked(stage)}
                >
                  <span className="mark" aria-hidden="true">
                    {progress.done[stage] ? "\u2713" : index + 1}
                  </span>
                  <span>
                    {STAGE_LABEL[stage]}
                    {progress.done[stage] && <span className="visually-hidden"> (done)</span>}
                  </span>
                  {detail[stage] && <span className="quiet">{detail[stage]}</span>}
                </button>
              </li>
            ))}
          </ol>
          {stale && (
            <p className="warning">
              This draft was made against an older version of the spec. Check its steps still fit.
            </p>
          )}
          {shown === "change" && (
            <div className="draft-stage">
              <p>
                Pick a part on the map. Use the <strong>+</strong> beside it to add a step after it or something it sets
                off, or the part's own panel to change its intent or link it to another part.
              </p>
              {changedParts.length > 0 && (
                <p>
                  Changed so far:{" "}
                  {changedParts.map((id, index) => (
                    <span key={id}>
                      {index > 0 && ", "}
                      <button type="button" className="link" onClick={() => onSelect(id)}>
                        {fullTitle(id)}
                      </button>
                    </span>
                  ))}
                </p>
              )}
              <label className="field why">
                Why
                <textarea
                  key={active.name}
                  defaultValue={active.why ?? ""}
                  placeholder="The problem this solves, and for whom"
                  onBlur={(event) =>
                    event.target.value.trim() !== (active.why ?? "") && onWhy(event.target.value.trim())
                  }
                />
              </label>
            </div>
          )}
          {shown === "decide" && (
            <div className="draft-stage draft-flags">
              {!progress.changed ? (
                <p className="quiet">
                  Make a change first. This step then lists what the change reaches further on, so you can decide
                  whether each one is affected.
                </p>
              ) : flags.length === 0 ? (
                <p className="quiet">
                  Every effect further on has been decided
                  {active.notAffected.length > 0 && `, ${active.notAffected.length} of them as not affected`}.
                </p>
              ) : (
                <>
                  {missed.length > 0 && (
                    <p>
                      The change reaches{" "}
                      <strong>
                        {missed.length} more {missed.length === 1 ? "part" : "parts"}
                      </strong>{" "}
                      further on. For each one, link it if the change affects it, or say it doesn't.
                    </p>
                  )}
                  <ul>
                    {[...missed, ...other].map((flag, index) => (
                      <li key={index} className={`level-${flag.level}`}>
                        <button
                          type="button"
                          className="link"
                          onClick={() => onSelect(flag.subject ?? flag.link!.from)}
                        >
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
          {shown === "confirm" && review && (
            <ConfirmPanel
              review={review}
              error={error}
              onConfirm={async () => {
                const problem = await onConfirm();
                setError(problem);
              }}
            />
          )}
        </>
      )}
    </section>
  );
}

const STAGE_LABEL: Record<Stage, string> = {
  change: "Make the change",
  decide: "Decide what it affects",
  confirm: "Confirm it",
};

export { slug };
