import { useState } from "react";
import type { Finding, GraphLink, Id, Statement, SubjectView } from "core";
import { STATE_GUIDE, STATE_LABEL, title } from "./model.ts";
import { reference } from "./references.ts";

interface Props {
  view: SubjectView;
  build: Id | undefined;
  findings: Finding[];
  isStep: (kind: string) => boolean;
  onSelect: (id: Id) => void;
  onRemoveLink?: ((link: GraphLink) => void) | undefined;
}

export function Details({ view, build, findings, isStep, onSelect, onRemoveLink }: Props) {
  const before = view.linksIn.filter((link) => isStep(link.kind)).map((link) => link.from);
  const next = view.linksOut.filter((link) => isStep(link.kind)).map((link) => link.to);
  const crumbs = view.id
    .split("/")
    .slice(0, -1)
    .map((_, index, parts) => parts.slice(0, index + 1).join("/"));
  const own = findings.filter((finding) => finding.subject === view.id || finding.link?.from === view.id);
  const claim = view.claims.find((entry) => entry.build === build);
  return (
    <article className="details" aria-labelledby="details-title">
      {crumbs.length > 0 && (
        <nav className="crumbs" aria-label="Where it sits">
          {crumbs.map((crumb) => (
            <button key={crumb} type="button" className="link" onClick={() => onSelect(crumb)}>
              {title(crumb)}
            </button>
          ))}
        </nav>
      )}
      <h2 id="details-title">{title(view.id)}</h2>
      <p className="id">{view.id}</p>
      {(before.length > 0 || next.length > 0) && (
        <div className="steps-around">
          <StepList label="Before" ids={before} onSelect={onSelect} />
          <StepList label="Next" ids={next} onSelect={onSelect} />
        </div>
      )}

      <section>
        <h3>Intent</h3>
        {view.intent ? (
          <StatementText statement={view.intent} />
        ) : (
          <p className="quiet">No intent. Whatever the build does here is fine.</p>
        )}
        {view.references.length > 0 && <References key={view.id} urls={view.references} />}
      </section>

      {build && (
        <section>
          <h3>Claimed for {build}</h3>
          {!claim && <p className="quiet">This build doesn't claim it yet.</p>}
          {claim?.sameAsIntent && <p className="quiet">Same as the intent.</p>}
          {claim?.statement && <StatementText statement={claim.statement} />}
          {claim?.source && <p className="quiet">From: {claim.source}</p>}
        </section>
      )}

      <section>
        <h3>State</h3>
        <ul className="states">
          {view.states.map((entry) => (
            <li key={`${entry.build} ${entry.target}`} className={`state-${entry.state}`}>
              <span className="dot" aria-hidden="true" />
              <span>
                {entry.build}
                {entry.target !== view.id && ` (${entry.target.slice(entry.target.indexOf("#") + 1)})`}:{" "}
                {STATE_LABEL[entry.state]}
              </span>
            </li>
          ))}
          {view.states.length === 0 && <li className="quiet">No builds loaded.</li>}
        </ul>
        {[...new Set(view.states.map((entry) => entry.state))].map((state) => (
          <div key={state} className="state-next">
            <p className="quiet">{STATE_GUIDE[state].means}</p>
            <p>
              <strong>Next:</strong> {STATE_GUIDE[state].next}
            </p>
            <p className="quiet">
              An agent does this with the <code>{STATE_GUIDE[state].skill}</code> skill.
            </p>
          </div>
        ))}
      </section>

      {own.length > 0 && (
        <section>
          <h3>Needs a look</h3>
          <ul className="findings">
            {own.map((finding, index) => (
              <li key={index} className={`level-${finding.level}`}>
                {finding.message}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Links
        heading="Leads to and affects"
        links={view.linksOut}
        side="to"
        build={build}
        intended={Boolean(view.intent)}
        onSelect={onSelect}
        onRemove={onRemoveLink}
      />
      <Links
        heading="Reached from"
        links={view.linksIn}
        side="from"
        build={build}
        intended={Boolean(view.intent)}
        onSelect={onSelect}
      />

      {view.sideEffects.length > 0 && (
        <section>
          <h3>Outside the product</h3>
          <ul>
            {view.sideEffects.map((effect) => (
              <li key={effect}>{effect}</li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

function References({ urls }: { urls: string[] }) {
  const [shown, setShown] = useState<string>();
  return (
    <div className="references">
      <p className="quiet">Also written down or shown in:</p>
      <ul>
        {urls.map(reference).map(({ url, label, embed }) => (
          <li key={url}>
            <a href={url} target="_blank" rel="noreferrer">
              {label}
            </a>
            {embed && shown !== url && (
              <button type="button" className="button small" onClick={() => setShown(url)}>
                Show the design
              </button>
            )}
            {embed && shown === url && (
              <iframe className="design-embed" src={embed} title={label} loading="lazy" allowFullScreen />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function StatementText({ statement }: { statement: Statement }) {
  return (
    <div className="statement">
      <p>{statement.text}</p>
      {statement.given && (
        <ul className="given">
          {statement.given.map((given) => (
            <li key={given}>Given {given.charAt(0).toLowerCase() + given.slice(1)}</li>
          ))}
        </ul>
      )}
      {statement.within && <p className="quiet">Within {statement.within}.</p>}
      {statement.examples && (
        <p className="quiet">For each of: {statement.examples.map((row) => row.id).join(", ")}.</p>
      )}
    </div>
  );
}

function Links({
  heading,
  links,
  side,
  build,
  intended,
  onSelect,
  onRemove,
}: {
  heading: string;
  links: GraphLink[];
  side: "to" | "from";
  build: Id | undefined;
  intended: boolean;
  onSelect: (id: Id) => void;
  onRemove?: ((link: GraphLink) => void) | undefined;
}) {
  if (links.length === 0) return null;
  return (
    <section>
      <h3>{heading}</h3>
      <ul className="links">
        {links.map((link) => {
          const other = link[side];
          return (
            <li key={`${link.from} ${link.kind} ${link.to}`}>
              <span className="kind">{link.kind}</span>{" "}
              <button type="button" className="link" onClick={() => onSelect(other)}>
                {title(other)}
              </button>
              {link.records.length === 0 && <span className="quiet"> (seen, not recorded)</span>}
              {intended && link.records.length > 0 && !link.records.includes("intended") && (
                <span className="quiet"> (not intended)</span>
              )}
              {build && !link.records.includes("claimed") && link.records.length > 0 && (
                <span className="quiet"> (not claimed)</span>
              )}
              {onRemove && (
                <button
                  type="button"
                  className="link remove"
                  onClick={() => onRemove(link)}
                  aria-label={`Remove ${link.kind} ${title(other)} in this draft`}
                >
                  remove
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function StepList({ label, ids, onSelect }: { label: string; ids: Id[]; onSelect: (id: Id) => void }) {
  return (
    <div>
      <h3>{label}</h3>
      {ids.length === 0 ? (
        <p className="quiet">{label === "Before" ? "Where this journey starts" : "Where this journey ends"}</p>
      ) : (
        <ul>
          {ids.map((id) => (
            <li key={id}>
              <button type="button" className="link" onClick={() => onSelect(id)}>
                {title(id)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
