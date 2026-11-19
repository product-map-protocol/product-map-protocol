export interface Reference {
  url: string;
  label: string;
  embed?: string;
}

const FIGMA_KINDS: Record<string, string> = { design: "design", file: "design", board: "board", proto: "proto" };

export function reference(url: string): Reference {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { url, label: url };
  }
  if (!parsed.host) return { url, label: url };
  const host = parsed.host.replace(/^www\./, "");
  const [kind, key, name] = parsed.pathname.split("/").filter(Boolean);
  const embedKind = kind && FIGMA_KINDS[kind];
  if (host === "figma.com" && embedKind && key) {
    const node = parsed.searchParams.get("node-id");
    return {
      url,
      label: `Figma: ${name ? decodeURIComponent(name).replaceAll("-", " ") : "design"}`,
      embed: `https://embed.figma.com/${embedKind}/${key}?embed-host=pipviz${node ? `&node-id=${node}` : ""}`,
    };
  }
  return { url, label: `${host}${parsed.pathname.replace(/\/$/, "")}` };
}
