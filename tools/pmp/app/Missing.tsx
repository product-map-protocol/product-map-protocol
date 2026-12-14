import type { Id } from "core";
import { byFolder, type Completeness } from "./coverage.ts";
import { fullTitle } from "./model.ts";

interface Props {
  completeness: Completeness;
  undescribed: string[] | undefined;
  onSelect: (id: Id) => void;
}

export function Missing({ completeness, undescribed, onSelect }: Props) {
  return (
    <div className="missing">
      <section>
        <h2>Effects not traced yet ({completeness.untraced.length})</h2>
        <p className="quiet">
          Nobody has followed these parts through to what they set off. Until someone does, the map can't say what a
          change to them would touch.
        </p>
        <ul className="chips">
          {completeness.untraced.map((id) => (
            <li key={id}>
              <button type="button" onClick={() => onSelect(id)}>
                {fullTitle(id)}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Code nothing describes yet {undescribed ? `(${undescribed.length} files)` : ""}</h2>
        {undescribed === undefined ? (
          <p className="quiet">
            Start the visualizer with <code>--code</code> and the folder holding the product's code to see what no claim
            describes yet.
          </p>
        ) : undescribed.length === 0 ? (
          <p className="quiet">Every file is covered by a claim.</p>
        ) : (
          <>
            <p className="quiet">
              No claim points at these files. Each is product behaviour, or support code, still to describe.
            </p>
            {byFolder(undescribed).map(([folder, files]) => (
              <details key={folder}>
                <summary>
                  {folder} <span className="quiet">({files.length})</span>
                </summary>
                <ul>
                  {files.map((file) => (
                    <li key={file}>{file.slice(folder.length + 1)}</li>
                  ))}
                </ul>
              </details>
            ))}
          </>
        )}
      </section>
    </div>
  );
}
