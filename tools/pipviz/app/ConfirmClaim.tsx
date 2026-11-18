import { useState } from "react";

interface Props {
  claim: string;
  linkCount: number;
  onConfirm: (withLinks: boolean) => Promise<string | undefined>;
}

export function ConfirmClaim({ claim, linkCount, onConfirm }: Props) {
  const [withLinks, setWithLinks] = useState(true);
  const [error, setError] = useState<string>();
  return (
    <section className="draft-tools" aria-label="Confirm this claim">
      <h3>Is this how it's meant to work?</h3>
      <p className="quiet">The build does this, but nobody has said it's intended: {claim}</p>
      {linkCount > 0 && (
        <label className="check">
          <input type="checkbox" checked={withLinks} onChange={(event) => setWithLinks(event.target.checked)} />
          And what it leads to and sets off ({linkCount})
        </label>
      )}
      {error && <p className="warning">{error}</p>}
      <div className="draft-row">
        <button type="button" className="button small" onClick={async () => setError(await onConfirm(withLinks))}>
          Confirm as intended
        </button>
      </div>
    </section>
  );
}
