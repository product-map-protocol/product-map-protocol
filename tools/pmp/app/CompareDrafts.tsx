import { compareSnapshots, linkGraph, type Id, type Snapshot } from "core";
import { applyDraft, type Draft } from "./drafts.ts";
import { fullTitle } from "./model.ts";

interface Props {
  snapshot: Snapshot;
  drafts: Draft[];
  build: Id | undefined;
  isStep: (kind: string) => boolean;
  onOpen: (name: string) => void;
}

export function CompareDrafts({ snapshot, drafts, build, isStep, onOpen }: Props) {
  const rows = drafts.map((draft) => {
    const drafted = applyDraft(snapshot, draft);
    const links = linkGraph(drafted.spec, build ? drafted.builds.get(build) : undefined);
    const added = draft.steps
      .map((step) => step.id)
      .filter((id) => !snapshot.spec?.subjects.has(id) && !isClaimed(snapshot, id));
    const flags = compareSnapshots(snapshot, drafted, build);
    return {
      draft,
      added,
      before: added.flatMap((id) =>
        links.filter((link) => link.to === id && isStep(link.kind)).map((link) => link.from),
      ),
      after: added.flatMap((id) =>
        links.filter((link) => link.from === id && isStep(link.kind)).map((link) => link.to),
      ),
      reach: added.flatMap((id) =>
        links.filter((link) => link.to === id).map((link) => `${link.kind} from ${fullTitle(link.from)}`),
      ),
      missed: flags.filter((flag) => flag.code === "unlinked-downstream-effect").length,
      removed: flags.filter((flag) => flag.code.endsWith("link-removed")).length,
    };
  });

  return (
    <div className="missing compare">
      <h2>Comparing drafts</h2>
      <p className="quiet">
        Each column is one way of doing it. Timing is what comes before and after the new steps; reach is what brings
        someone to them; effects are what they could touch further on.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col" />
              {rows.map((row) => (
                <th key={row.draft.name} scope="col">
                  <button type="button" className="link" onClick={() => onOpen(row.draft.name)}>
                    {row.draft.title}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <Row label="New steps" cells={rows.map((row) => row.added.map(fullTitle))} />
            <Row label="Comes after" cells={rows.map((row) => row.before.map(fullTitle))} />
            <Row label="Leads on to" cells={rows.map((row) => row.after.map(fullTitle))} />
            <Row label="Reached by" cells={rows.map((row) => row.reach)} />
            <Row label="Effects further on not linked" cells={rows.map((row) => [String(row.missed)])} />
            <Row label="Links removed" cells={rows.map((row) => [String(row.removed)])} />
          </tbody>
        </table>
      </div>
    </div>
  );
}

function isClaimed(snapshot: Snapshot, id: Id): boolean {
  return [...snapshot.builds.values()].some((build) => build.claims?.subjects.has(id));
}

function Row({ label, cells }: { label: string; cells: string[][] }) {
  return (
    <tr>
      <th scope="row">{label}</th>
      {cells.map((items, index) => (
        <td key={index}>{items.length === 0 ? <span className="quiet">None</span> : items.join(", ")}</td>
      ))}
    </tr>
  );
}
