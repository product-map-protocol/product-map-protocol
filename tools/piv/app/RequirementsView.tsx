import { useState } from "react";

interface Props {
  name: string;
  markdown: string;
}

export function RequirementsView({ name, markdown }: Props) {
  const [copied, setCopied] = useState(false);
  const download = () => {
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${name}.requirements.md`;
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="missing requirements">
      <div className="draft-row">
        <button
          type="button"
          className="button primary small"
          onClick={async () => {
            await navigator.clipboard.writeText(markdown);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
        <button type="button" className="button small" onClick={download}>
          Download
        </button>
        <span className="quiet">Hand this to whoever builds it, person or agent. It names no technology.</span>
      </div>
      <pre className="document">{markdown}</pre>
    </div>
  );
}
