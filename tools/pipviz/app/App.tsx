import {
  compareSnapshots,
  CORE_KINDS,
  downstream,
  linkGraph,
  load,
  search,
  type Finding,
  type Id,
  type Link,
  type Snapshot,
} from "core";
import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { Canvas, JOURNEY_COLOURS, type NewBlock } from "./Canvas.tsx";
import { Details } from "./Details.tsx";
import { context, flow, journeys, overview, ripple } from "./layout.ts";
import { fullTitle, model, STATE_GUIDE, STATE_LABEL, STATE_ORDER, title } from "./model.ts";
import { completeness, sourcePaths, undescribedFiles } from "./coverage.ts";
import { Missing } from "./Missing.tsx";
import { type Reference } from "./references.ts";
import { DraftBar, slug } from "./DraftBar.tsx";
import { DraftTools } from "./DraftTools.tsx";
import { markSeen, Tour, TourOffer, tourSeen } from "./Tour.tsx";
import { CompareDrafts } from "./CompareDrafts.tsx";
import { reviewDraft } from "./review.ts";
import { requirements } from "./requirements.ts";
import { RequirementsView } from "./RequirementsView.tsx";
import { ConfirmClaim } from "./ConfirmClaim.tsx";
import {
  applyDraft,
  draftToYaml,
  editStep,
  markNotAffected,
  openFlags,
  parseDraft,
  removeLink,
  type Draft,
} from "./drafts.ts";
import {
  EXAMPLES,
  exampleDrafts,
  exampleName,
  exampleSource,
  folderSource,
  servedCode,
  servedDrafts,
  servedSource,
  type DraftStore,
} from "./sources.ts";

const VIEWS = ["ripple", "flow", "all", "missing", "compare", "requirements"] as const;
type View = (typeof VIEWS)[number];

const params = new URLSearchParams(location.search);

export function App() {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [build, setBuild] = useState<Id>();
  const [selected, setSelected] = useState<Id>();
  const [design, setDesign] = useState<Reference>();
  useEffect(() => setDesign(undefined), [selected]);
  const [view, setView] = useState<View>(VIEWS.find((each) => each === params.get("view")) ?? "ripple");
  const [code, setCode] = useState<string[]>();
  const [store, setStore] = useState<DraftStore>();
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [activeName, setActiveName] = useState<string | undefined>(params.get("draft") ?? undefined);
  const [query, setQuery] = useState("");
  const [asOf] = useState(() => Date.now());
  const [starting, setStarting] = useState(true);
  const [touring, setTouring] = useState(false);
  const [offering, setOffering] = useState(false);

  const open = async (next: Snapshot) => {
    setSnapshot(next);
    const wantedBuild = params.get("build");
    const chosen = wantedBuild !== null && next.builds.has(wantedBuild) ? wantedBuild : [...next.builds.keys()][0];
    setBuild(chosen);
    setSelected(params.get("subject") ?? widestReach(next, chosen));
  };
  const openExample = async (name: string) => {
    await open(await load(exampleSource(name)));
    const draftStore = exampleDrafts(name);
    setStore(draftStore);
    const texts = await draftStore.list();
    setDrafts(Object.fromEntries(Object.entries(texts).map(([draft, text]) => [draft, parseDraft(draft, text)])));
  };
  const openFolder = async (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files?.length) open(await load(await folderSource(event.target.files)));
  };

  useEffect(() => {
    if (params.has("example")) {
      const wanted = params.get("example");
      void openExample(wanted && EXAMPLES.includes(wanted) ? wanted : EXAMPLES[0]!).finally(() => setStarting(false));
      return;
    }
    servedSource()
      .then(async (source) => {
        if (!source) return;
        await open(await load(source));
        setCode(await servedCode());
        const draftStore = await servedDrafts();
        if (draftStore) {
          setStore(draftStore);
          const texts = await draftStore.list();
          setDrafts(Object.fromEntries(Object.entries(texts).map(([name, text]) => [name, parseDraft(name, text)])));
        }
        new EventSource("/@product/events").onmessage = () => location.reload();
      })
      .finally(() => setStarting(false));
  }, []);

  useEffect(() => {
    if (!snapshot || !selected) return;
    const next = new URLSearchParams(location.search);
    next.set("subject", selected);
    next.set("view", view);
    if (build) next.set("build", build);
    else next.delete("build");
    if (activeName) next.set("draft", activeName);
    else next.delete("draft");
    history.replaceState(null, "", `?${next}`);
  }, [snapshot, selected, view, build, activeName]);

  const active = activeName ? drafts[activeName] : undefined;
  const drafted = useMemo(() => (snapshot && active ? applyDraft(snapshot, active) : snapshot), [snapshot, active]);
  const draftFlags = useMemo<Finding[]>(
    () => (snapshot?.spec && drafted && active ? compareSnapshots(snapshot, drafted, build) : []),
    [snapshot, drafted, active, build],
  );
  const current = useMemo(() => drafted && model(drafted, build, asOf), [drafted, build, asOf]);
  const review = useMemo(
    () => (snapshot?.spec && active ? reviewDraft(snapshot, active, build) : undefined),
    [snapshot, active, build],
  );
  const save = (draft: Draft) => {
    setDrafts((all) => ({ ...all, [draft.name]: draft }));
    void store?.save(draft.name, draftToYaml(draft));
  };
  const everything = useMemo(() => current && overview(current.links, current.ids), [current]);
  const layout = useMemo(() => {
    if (!current || !selected) return undefined;
    if (view === "all") return everything;
    if (view === "missing" || view === "compare" || view === "requirements") return undefined;
    const isStep = (kind: string) => !current.isEffect(kind);
    const children = current.ids.filter((id) => id.startsWith(`${selected}/`));
    const ownLinks = current.links.some((link) => link.from === selected || link.to === selected);
    if (children.length > 0 && (view === "flow" || !ownLinks)) {
      return flow(current.links, [selected, ...children], isStep);
    }
    if (view === "ripple") return ripple(current.links, selected);
    const around = context(current.links, selected, isStep);
    if (around) return flow(current.links, around.chain, isStep, around.trail);
    const area = selected.includes("/") ? selected.slice(0, selected.lastIndexOf("/")) : undefined;
    const siblings = area ? current.ids.filter((id) => id.startsWith(`${area}/`)) : [selected];
    return flow(current.links, area ? [area, ...siblings] : siblings, isStep);
  }, [current, selected, view, everything]);

  const journeyList = useMemo(
    () => (current ? journeys(current.links, (kind) => !current.isEffect(kind)) : []),
    [current],
  );
  const complete = useMemo(() => current && completeness(current.snapshot, current.ids, current.build), [current]);
  const undescribed = useMemo(
    () => (code && snapshot ? undescribedFiles(code, sourcePaths(snapshot)) : undefined),
    [code, snapshot],
  );
  const journeyIndex = useMemo(
    () => new Map(journeyList.flatMap((each, index) => each.steps.map((step) => [step, index] as const))),
    [journeyList],
  );
  const journey = selected ? journeyList.find((each) => each.steps.includes(selected)) : undefined;

  const loaded = Boolean(current);
  useEffect(() => {
    if (loaded && !tourSeen() && window.self === window.top) setOffering(true);
  }, [loaded]);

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
    if (starting) return null;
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
          {EXAMPLES.map((name) => (
            <button key={name} type="button" className="button" onClick={() => openExample(name)}>
              Open {exampleName(name)}
            </button>
          ))}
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
          <button
            type="button"
            className="link"
            onClick={() => {
              setOffering(false);
              setTouring(true);
            }}
          >
            Show me around
          </button>
        </header>

        {journeyList.length > 0 && !query.trim() && (
          <nav aria-label="Journeys" className="journeys" data-tour="journeys">
            <h2>Journeys</h2>
            <ul>
              {journeyList.map((each) => (
                <li key={each.start}>
                  <button
                    type="button"
                    className={`journey-item journey-${journeyList.indexOf(each) % JOURNEY_COLOURS}`}
                    aria-current={journey === each}
                    onClick={() => {
                      setSelected(each.start);
                      setView("flow");
                    }}
                  >
                    <span className="swatch" aria-hidden="true" />
                    <span className="journey-name">{fullTitle(each.start)}</span>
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
                    onClick={() => {
                      setSelected(id);
                      setView("flow");
                    }}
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
          <div className="segmented" data-tour="views">
            <button type="button" aria-pressed={view === "ripple"} onClick={() => setView("ripple")}>
              What it affects
            </button>
            <button type="button" aria-pressed={view === "flow"} onClick={() => setView("flow")}>
              Its flow
            </button>
            <button type="button" aria-pressed={view === "all"} onClick={() => setView("all")}>
              Everything
            </button>
            <button type="button" aria-pressed={view === "missing"} onClick={() => setView("missing")}>
              What's missing
            </button>
          </div>
          <Legend />
        </div>
        {store && snapshot.spec && (
          <DraftBar
            drafts={drafts}
            active={active}
            stale={Boolean(active && active.specVersion !== snapshot.spec.version)}
            flags={active ? openFlags(active, draftFlags) : []}
            onNotAffected={(flag) => active && flag.link && save(markNotAffected(active, flag.link))}
            onWhy={(why) => {
              if (!active) return;
              const { why: _, ...rest } = active;
              save(why ? { ...rest, why } : rest);
            }}
            onPick={setActiveName}
            onCreate={(title) => {
              let name = slug(title);
              for (let n = 2; drafts[name]; n++) name = `${slug(title)}-${n}`;
              save({ name, title, specVersion: snapshot.spec!.version, steps: [], removeLinks: [], notAffected: [] });
              setActiveName(name);
            }}
            onDelete={() => {
              if (!active) return;
              void store.remove(active.name);
              setDrafts(({ [active.name]: _, ...rest }) => rest);
              setActiveName(undefined);
            }}
            onLink={(flag) => {
              if (!active || !flag.subject || !flag.link) return;
              const { kind, to } = flag.link;
              save(editStep(active, flag.subject, (step) => step.links.push({ from: flag.subject!, kind, to })));
            }}
            onSelect={setSelected}
            onCompare={Object.keys(drafts).length > 1 ? () => setView("compare") : undefined}
            onRequirements={() => setView("requirements")}
            review={review}
            onConfirm={async () => {
              if (!active) return undefined;
              if (!review?.ready) return review?.blockers.join(" ");
              const { subjects, bump } = review.plan;
              const problem = await store.confirm({ subjects, bump });
              if (problem) return problem;
              await store.remove(active.name);
              setDrafts(({ [active.name]: _, ...rest }) => rest);
              setActiveName(undefined);
              return undefined;
            }}
          />
        )}
        {journey && selected && (
          <ol
            className={`journey-strip journey-${journeyList.indexOf(journey) % JOURNEY_COLOURS}`}
            aria-label="This journey"
          >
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
        {view === "requirements" && snapshot.spec && active ? (
          <RequirementsView name={active.name} markdown={requirements(snapshot, active, build)} />
        ) : view === "compare" && snapshot ? (
          <CompareDrafts
            snapshot={snapshot}
            drafts={Object.values(drafts)}
            build={build}
            isStep={(kind) => !current.isEffect(kind)}
            onOpen={(name) => {
              setActiveName(name);
              setView("flow");
            }}
          />
        ) : view === "missing" && complete ? (
          <Missing
            completeness={complete}
            undescribed={undescribed}
            onSelect={(id) => {
              setSelected(id);
              setView("ripple");
            }}
          />
        ) : layout && selected ? (
          <>
            {view === "ripple" && layout.nodes.length === 1 && (
              <p className="dead-end">
                {fullTitle(selected)} doesn't lead to or set off anything.{" "}
                <button type="button" className="button small" onClick={() => setView("flow")}>
                  See where it sits
                </button>
              </p>
            )}
            <Canvas
              layout={layout}
              whole={view === "all"}
              selected={selected}
              stateOf={current.subjectState}
              marked={new Set(active?.steps.map((step) => step.id))}
              linkStateOf={current.linkState}
              isEffect={current.isEffect}
              journeyOf={(id) => journeyIndex.get(id)}
              design={design && { ...design, onClose: () => setDesign(undefined) }}
              adding={
                store && snapshot.spec
                  ? {
                      kinds: [...CORE_KINDS.keys(), ...snapshot.spec.linkKinds.keys()],
                      areas: [...new Set(current.ids.map((id) => id.split("/")[0]!))],
                      defaultArea: (from, effect) => {
                        if (effect) return current.ids.find((id) => id === "notifications");
                        return from.includes("/") ? from.slice(0, from.lastIndexOf("/")) : undefined;
                      },
                      onAdd: (from: Id, block: NewBlock) => {
                        const base = block.area ? `${block.area}/${slug(block.name)}` : slug(block.name);
                        let id = base;
                        for (let n = 2; current.ids.includes(id); n++) id = `${base}-${n}`;
                        let draft = active;
                        if (!draft) {
                          let name = slug(`add ${block.name}`);
                          for (let n = 2; drafts[name]; n++) name = `${slug(`add ${block.name}`)}-${n}`;
                          draft = {
                            name,
                            title: `Add ${block.name}`,
                            specVersion: snapshot.spec!.version,
                            steps: [],
                            removeLinks: [],
                            notAffected: [],
                          };
                        }
                        draft = editStep(draft, id, (step) => {
                          if (block.statement) step.intent = block.statement;
                        });
                        draft = editStep(draft, from, (step) => step.links.push({ from, kind: block.kind, to: id }));
                        save(draft);
                        setActiveName(draft.name);
                        setSelected(id);
                      },
                    }
                  : undefined
              }
              onSelect={setSelected}
            />
          </>
        ) : (
          <p className="empty">Pick a subject to see what it leads to and what it sets off.</p>
        )}
      </main>

      <aside className="inspector" data-tour="inspector">
        {subject && active && selected && (
          <DraftTools
            key={`${active.name} ${selected}`}
            draftTitle={active.title}
            selected={selected}
            intent={drafted?.spec?.subjects.get(selected)?.intent?.text}
            next={subject.linksOut.filter((link) => !current.isEffect(link.kind)).map((link) => link.to)}
            ids={current.ids}
            kinds={[...CORE_KINDS.keys(), ...(snapshot.spec?.linkKinds.keys() ?? [])]}
            onAddAfter={(title, statement, before) => {
              const parent = selected.includes("/") ? selected.slice(0, selected.lastIndexOf("/")) : undefined;
              let id = parent ? `${parent}/${slug(title)}` : slug(title);
              for (let n = 2; current.ids.includes(id); n++) id = `${parent ? `${parent}/` : ""}${slug(title)}-${n}`;
              let draft = editStep(active, id, (step) => {
                step.intent = statement;
                if (before) step.links.push({ from: id, kind: "leads-to", to: before });
              });
              draft = editStep(draft, selected, (step) =>
                step.links.push({ from: selected, kind: "leads-to", to: id }),
              );
              if (before) draft = removeLink(draft, { from: selected, kind: "leads-to", to: before });
              save(draft);
              setSelected(id);
            }}
            onLink={(kind, to) =>
              save(editStep(active, selected, (step) => step.links.push({ from: selected, kind, to })))
            }
            given={
              active.steps.find((step) => step.id === selected)?.given ??
              drafted?.spec?.subjects.get(selected)?.intent?.given ??
              []
            }
            within={
              active.steps.find((step) => step.id === selected)?.within ??
              drafted?.spec?.subjects.get(selected)?.intent?.within
            }
            onIntent={(text, given, within) =>
              save(
                editStep(active, selected, (step) => {
                  step.intent = text;
                  if (given.length > 0) step.given = given;
                  else delete step.given;
                  if (within) step.within = within;
                  else delete step.within;
                }),
              )
            }
          />
        )}
        {subject &&
          store &&
          !active &&
          !snapshot.spec?.subjects.get(subject.id)?.intent &&
          (() => {
            const claim = subject.claims.find((each) => each.build === build)?.statement?.text;
            const claimed = subject.linksOut.filter((link) => link.records.includes("claimed"));
            return claim ? (
              <ConfirmClaim
                key={subject.id}
                claim={claim}
                linkCount={claimed.length}
                onConfirm={(withLinks) =>
                  store.confirm({
                    subjects: [
                      {
                        id: subject.id,
                        intent: claim,
                        ...(withLinks &&
                          claimed.length > 0 && {
                            links: claimed.map(({ from, kind, to, within }) => ({
                              from,
                              kind,
                              to,
                              ...(within && { within }),
                            })),
                          }),
                      },
                    ],
                    bump: "minor",
                  })
                }
              />
            ) : null;
          })()}
        {subject ? (
          <Details
            view={subject}
            build={build}
            findings={[...current.findings, ...(active ? openFlags(active, draftFlags) : [])]}
            onRemoveLink={active ? (link: Link) => save(removeLink(active, link)) : undefined}
            isStep={(kind) => !current.isEffect(kind)}
            onSelect={setSelected}
            onShowDesign={(shown) => {
              setDesign(shown);
              if (!["ripple", "flow", "all"].includes(view)) setView("ripple");
            }}
          />
        ) : (
          <p className="quiet">Pick a subject to see its intent, claims and links.</p>
        )}
      </aside>
      {offering && !touring && (
        <TourOffer
          onStart={() => {
            setOffering(false);
            setTouring(true);
          }}
          onDismiss={() => {
            markSeen();
            setOffering(false);
          }}
        />
      )}
      {touring && <Tour onClose={() => setTouring(false)} />}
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
  const [open, setOpen] = useState(false);
  return (
    <div className="legend-wrap" data-tour="legend">
      <ul className="legend" aria-label="Legend">
        {STATE_ORDER.map((state) => (
          <li key={state} className={`state-${state}`}>
            <span className="dot" aria-hidden="true" />
            {STATE_LABEL[state]}
          </li>
        ))}
        <li className="edge-key step">Leads to</li>
        <li className="edge-key effect">Sets off</li>
        <li>
          <button type="button" className="link" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? "Hide what these mean" : "What these mean"}
          </button>
        </li>
      </ul>
      {open && (
        <div className="state-guide">
          <p>
            A part is settled when the build does what's intended and a recent check shows it. Each other state says
            what stands in the way, and what to do next.
          </p>
          <table>
            <thead>
              <tr>
                <th scope="col">State</th>
                <th scope="col">What it means</th>
                <th scope="col">What to do next</th>
              </tr>
            </thead>
            <tbody>
              {STATE_ORDER.map((state) => (
                <tr key={state} className={`state-${state}`}>
                  <th scope="row">
                    <span className="dot" aria-hidden="true" />
                    {STATE_LABEL[state]}
                  </th>
                  <td>{STATE_GUIDE[state].means}</td>
                  <td>{STATE_GUIDE[state].next}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
