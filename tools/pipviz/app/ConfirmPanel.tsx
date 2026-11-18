import type { Plan } from "./confirming.ts";
import { fullTitle } from "./model.ts";

interface Props {
  plan: Plan;
  error: string | undefined;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmPanel({ plan, error, onConfirm, onCancel }: Props) {
  const intents = plan.subjects.filter(
    (subject) => subject.intent && !plan.adopted.some((each) => each.id === subject.id),
  );
  return (
    <div className="confirm-panel" role="group" aria-label="Confirm this draft">
      <p>
        <strong>Confirming makes this draft how the product is meant to work.</strong> It writes into the spec, and the
        spec's version goes up a{" "}
        {plan.bump === "major" ? "major version, because it changes or removes what was intended" : "minor version"}.
      </p>
      {intents.length > 0 && (
        <>
          <h4>Intents it writes</h4>
          <ul>
            {intents.map((subject) => (
              <li key={subject.id}>
                <strong>{fullTitle(subject.id)}</strong>:{" "}
                {typeof subject.intent === "string" ? subject.intent : subject.intent?.text}
              </li>
            ))}
          </ul>
        </>
      )}
      {plan.adopted.length > 0 && (
        <>
          <h4>Also confirmed as intended, in the build's own words</h4>
          <p className="quiet">The draft links from these, and a step in the spec needs an intent.</p>
          <ul>
            {plan.adopted.map((each) => (
              <li key={each.id}>
                <strong>{fullTitle(each.id)}</strong>: {each.text}
              </li>
            ))}
          </ul>
        </>
      )}
      {plan.kept.length > 0 && (
        <>
          <h4>Can't be removed by the spec</h4>
          <p className="quiet">Only the code has these links. They stay until the code changes.</p>
          <ul>
            {plan.kept.map((link) => (
              <li key={`${link.from} ${link.kind} ${link.to}`}>
                {fullTitle(link.from)} {link.kind} {fullTitle(link.to)}
              </li>
            ))}
          </ul>
        </>
      )}
      {plan.needIntent.length > 0 && (
        <p className="warning">
          Say what happens first: {plan.needIntent.map(fullTitle).join(", ")}{" "}
          {plan.needIntent.length === 1 ? "has" : "have"} no intent yet. Select it and choose Write its intent.
        </p>
      )}
      {error && <p className="warning">{error}</p>}
      <div className="draft-row">
        <button
          type="button"
          className="button primary small"
          onClick={onConfirm}
          disabled={plan.needIntent.length > 0}
        >
          Confirm as intended
        </button>
        <button type="button" className="button small" onClick={onCancel}>
          Keep drafting
        </button>
      </div>
    </div>
  );
}
