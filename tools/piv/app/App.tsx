import { downstream, linkGraph, load, search, type Id, type Snapshot } from "core";
import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { Canvas } from "./Canvas.tsx";
import { Details } from "./Details.tsx";
import { flow, journeys, ripple, stepsAround } from "./layout.ts";
import { fullTitle, model, STATE_LABEL, title } from "./model.ts";
import { completeness, sourcePaths, undescribedFiles } from "./coverage.ts";
import { Missing } from "./Missing.tsx";
import { exampleSource, folderSource, servedCode, servedSource } from "./sources.ts";

type View = "ripple" | "flow" | "missing";

const params = new URLSearchParams(location.search);

export function App() {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [build, setBuild] = useState<Id>();
  const [selected, setSelected] = useState<Id>();
  const [view, setView] = useState<View>(
    params.get("view") === "flow" ? "flow" : params.get("view") === "missing" ? "missing" : "ripple",
  );
  const [code, setCode] = useState<string[]>();
  const [query, setQuery] = useState("");
  const [asOf] = useState(() => Date.now());

  const open = async (next: Snapshot) => {
    setSnapshot(next);
    const wantedBuild = params.get("build");
    const chosen = wantedBuild !== null && next.builds.has(wantedBuild) ? wantedBuild : [...next.builds.keys()][0];
    setBuild(chosen);
    setSelected(params.get("subject") ?? widestReach(next, chosen));
  };
  const openExample = async () => open(await load(exampleSource()));
  const openFolder = async (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files?.length) open(await load(await folderSource(event.target.files)));
  };

  useEffect(() => {
    if (params.has("example")) {
      openExample();
      return;
    }
    servedSource().then(async (source) => {
      if (!source) return;
      await open(await load(source));
      setCode(await servedCode());
      new EventSource("/@product/events").onmessage = () => location.reload();
    });
  }, []);

  useEffect(() => {
    if (!snapshot || !selected) return;
    const next = new URLSearchParams(location.search);
    next.set("subject", selected);
    next.set("view", view);
    if (build) next.set("build", build);
    else next.delete("build");
    history.replaceState(null, "", `?${next}`);
  }, [snapshot, selected, view, build]);

  const current = useMemo(() => snapshot && model(snapshot, build, asOf), [snapshot, build, asOf]);
  const layout = useMemo(() => {
    if (!current || !selected) return undefined;
    if (view === "missing") return undefined;
    if (view === "ripple") return ripple(current.links, selected);
    const isStep = (kind: string) => !current.isEffect(kind);
    return flow(current.links, stepsAround(current.links, selected, isStep), isStep);
  }, [current, selected, view]);

  const journeyList = useMemo(
    () => (current ? journeys(current.links, (kind) => !current.isEffect(kind)) : []),
    [current],
  );
  const complete = useMemo(() => current && completeness(current.snapshot, current.ids, current.build), [current]);
  const undescribed = useMemo(
    () => (code && snapshot ? undescribedFiles(code, sourcePaths(snapshot)) : undefined),
    [code, snapshot],
  );
  const journey = selected ? journeyList.find((each) => each.steps.includes(selected)) : undefined;

  useEffect(() => {
    if (!current || !selected) return;
    const isStep = (kind: string) => !current.isEffect(kind);
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select")) return;
      const before = current.links.filter((link) => link.to === selected && isStep(link.kind)).map((link) => link.from);
      const next = current.links.filter((link) => link.from === selected && isStep(link.kind)).map((link) => link.to);
      const parent = selected.includes("/") ? selected.slice(0, selected.lastIndexOf("/")) : undefined;
      const go = { ArrowLeft: before[0], ArrowRight: next[0], ArrowUp: parent }[event.key];
      if (go) {
        event.preventDefault();
        setSelected(go);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, selected]);

  if (!snapshot || !current) {
    return (
      <main className="welcome">
        <h1>See a product as it's meant to work</h1>
        <p>
          Open a folder with a <code>product.spec.yaml</code> to explore its flows, what each step leads to, and what it
          sets off further down.
        </p>
        <div className="actions">
          <label className="button primary">
            Open a product folder
            <input type="file" webkitdirectory="" multiple onChange={openFolder} hidden />
          </label>
          <button type="button" className="button" onClick={openExample}>
            Open the example
          </button>
        </div>
      </main>
    );
  }

  const matches = query.trim() ? search(snapshot, query) : [];
  const subject = selected ? current.describe(selected) : undefined;
  const flagged = current.findings.filter((finding) => finding.level !== "info");
  const depthOf = (id: Id) => id.split("/").length - 1;

  return (
    <div className="app">
      <aside className="sidebar">
        <header>
          <h1>{snapshot.spec?.product.name ?? "Untitled product"}</h1>
          {snapshot.builds.size > 0 && (
            <label className="field">
              Build
              <select value={build ?? ""} onChange={(event) => setBuild(event.target.value || undefined)}>
                {[...snapshot.builds.keys()].map((id) => (
                  <option key={id} value={id}>
                    {id}
                  </option>
                ))}
                <option value="">Intents only</option>
              </select>
            </label>
          )}
          <input
            className="search"
            type="search"
            placeholder="Find a subject"
            aria-label="Find a subject"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {complete && (
            <button type="button" className="complete" onClick={() => setView("missing")}>
              <Meter label="have an intent" value={complete.withIntent} total={complete.parts} />
              <Meter label="have their effects traced" value={complete.traced} total={complete.parts} />
              {undescribed && (
                <span className="quiet">
                  {undescribed.length} code {undescribed.length === 1 ? "file" : "files"} not described yet
                </span>
              )}
            </button>
          )}
        </header>

        {journeyList.length > 0 && !query.trim() && (
          <nav aria-label="Journeys" className="journeys">
            <h2>Journeys</h2>
            <ul>
              {journeyList.map((each) => (
                <li key={each.start}>
                  <button
                    type="button"
                    className="journey-item"
                    aria-current={journey === each}
                    onClick={() => {
                      setSelected(each.start);
                      setView("flow");
                    }}
                  >
                    <span>{fullTitle(each.start)}</span>
                    <span className="quiet">{each.steps.length} steps</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <nav aria-label="All parts">
          {!query.trim() && <h2>All parts</h2>}
          <ul className="tree">
            {(matches.length > 0 || query.trim() ? matches.map((match) => match.id) : current.ids).map((id) => {
              const state = current.subjectState(id);
              return (
                <li key={id} style={{ paddingInlineStart: query.trim() ? 0 : depthOf(id) * 14 }}>
                  <button
                    type="button"
                    className={`tree-item state-${state ?? "none"}`}
                    aria-current={id === selected}
                    onClick={() => setSelected(id)}
                    title={state ? STATE_LABEL[state] : undefined}
                  >
                    <span className="dot" aria-hidden="true" />
                    {query.trim() ? id : title(id)}
                  </button>
                </li>
              );
            })}
            {query.trim() && matches.length === 0 && <li className="quiet">Nothing matches every word.</li>}
          </ul>
        </nav>

        <section className="flags" aria-label="Needs a look">
          <h2>Needs a look ({flagged.length})</h2>
          <ul>
            {flagged.map((finding, index) => (
              <li key={index} className={`level-${finding.level}`}>
                {finding.subject ? (
                  <button
                    type="button"
                    className="link"
                    onClick={() => setSelected(finding.link?.from ?? finding.subject)}
                  >
                    {finding.subject}
                  </button>
                ) : (
                  finding.file
                )}
                <span>{finding.message}</span>
              </li>
            ))}
            {flagged.length === 0 && <li className="quiet">Nothing flagged.</li>}
          </ul>
        </section>
      </aside>

      <main className="stage">
        <div className="toolbar" role="toolbar" aria-label="View">
          <div className="segmented">
            <button type="button" aria-pressed={view === "ripple"} onClick={() => setView("ripple")}>
              What it affects
            </button>
            <button type="button" aria-pressed={view === "flow"} onClick={() => setView("flow")}>
              Its flow
            </button>
            <button type="button" aria-pressed={view === "missing"} onClick={() => setView("missing")}>
              What's missing
            </button>
          </div>
          <Legend />
        </div>
        {journey && selected && (
          <ol className="journey-strip" aria-label="This journey">
            {journey.steps.map((step) => (
              <li key={step}>
                <button
                  type="button"
                  aria-current={step === selected ? "step" : undefined}
                  onClick={() => setSelected(step)}
                >
                  {title(step)}
                </button>
              </li>
            ))}
          </ol>
        )}
        {view === "missing" && complete ? (
          <Missing
            completeness={complete}
            undescribed={undescribed}
            onSelect={(id) => {
              setSelected(id);
              setView("ripple");
            }}
          />
        ) : layout && selected ? (
          <Canvas
            layout={layout}
            selected={selected}
            stateOf={current.subjectState}
            linkStateOf={current.linkState}
            isEffect={current.isEffect}
            onSelect={setSelected}
          />
        ) : (
          <p className="empty">Pick a subject to see what it leads to and what it sets off.</p>
        )}
      </main>

      <aside className="inspector">
        {subject ? (
          <Details
            view={subject}
            build={build}
            findings={current.findings}
            isStep={(kind) => !current.isEffect(kind)}
            onSelect={setSelected}
          />
        ) : (
          <p className="quiet">Pick a subject to see its intent, claims and links.</p>
        )}
      </aside>
    </div>
  );
}

function widestReach(snapshot: Snapshot, build: Id | undefined): Id | undefined {
  const links = linkGraph(snapshot.spec, build ? snapshot.builds.get(build) : undefined);
  let best: { id: Id; size: number } | undefined;
  for (const id of new Set(links.map((link) => link.from))) {
    const size = downstream(links, id).length;
    if (!best || size > best.size) best = { id, size };
  }
  return best?.id;
}

function Meter({ label, value, total }: { label: string; value: number; total: number }) {
  return (
    <span className="meter">
      <span>
        {value} of {total} {label}
      </span>
      <meter min={0} max={total || 1} value={value} />
    </span>
  );
}

function Legend() {
  const shown = [
    "settled",
    "improvement",
    "stale-claim",
    "bug",
    "mismatch",
    "wanted-not-built",
    "unverified",
    "unconstrained",
  ] as const;
  return (
    <ul className="legend" aria-label="Legend">
      {shown.map((state) => (
        <li key={state} className={`state-${state}`}>
          <span className="dot" aria-hidden="true" />
          {STATE_LABEL[state]}
        </li>
      ))}
      <li className="edge-key step">Leads to</li>
      <li className="edge-key effect">Sets off</li>
    </ul>
  );
}
