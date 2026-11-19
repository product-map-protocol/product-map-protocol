import registry from "./oembed-providers.json";

export interface Provider {
  name: string;
  endpoint: string;
}

export interface Reference {
  url: string;
  label: string;
  provider?: Provider;
}

export interface Embed {
  src: string;
  title?: string;
}

const pattern = (scheme: string) =>
  new RegExp(
    `^${scheme
      .replace(/^https:\/\/(www\.)?/, "")
      .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
      .replaceAll("*", ".*")}$`,
  );

const providers = registry.map(({ name, endpoint, schemes }) => ({ name, endpoint, patterns: schemes.map(pattern) }));

export function reference(url: string): Reference {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { url, label: url };
  }
  if (!parsed.host) return { url, label: url };
  const host = parsed.host.replace(/^www\./, "");
  const path = parsed.pathname.replace(/\/$/, "");
  const bare = `${host}${parsed.pathname}${parsed.search}`;
  const found = parsed.protocol === "https:" && providers.find((each) => each.patterns.some((test) => test.test(bare)));
  if (!found) return { url, label: `${host}${path}` };
  const named = path
    .split("/")
    .reverse()
    .find((segment) => /[a-z]-?[a-z]/i.test(segment) && /-|%20/.test(segment));
  const title = named ? decodeURIComponent(named).replaceAll("-", " ") : `${host}${path}`;
  return { url, label: `${found.name}: ${title}`, provider: { name: found.name, endpoint: found.endpoint } };
}

const ENTITIES: Record<string, string> = { "&amp;": "&", "&#47;": "/", "&quot;": '"', "&#x2F;": "/" };

export async function embedFor(
  { url, provider }: Reference,
  request: (address: string) => Promise<Response> = fetch,
): Promise<Embed | undefined> {
  if (!provider) return undefined;
  try {
    const response = await request(`${provider.endpoint}?url=${encodeURIComponent(url)}&format=json&maxwidth=800`);
    if (!response.ok) return undefined;
    const answer = (await response.json()) as { type?: string; title?: string; html?: string };
    if (answer.type !== "rich" && answer.type !== "video") return undefined;
    const quoted = /<iframe\b[^>]*\bsrc="([^"]+)"/i.exec(answer.html ?? "")?.[1];
    const src = quoted?.replace(/&(amp|#47|quot|#x2F);/g, (entity) => ENTITIES[entity]!);
    if (!src?.startsWith("https://")) return undefined;
    return { src, ...(answer.title && { title: answer.title }) };
  } catch {
    return undefined;
  }
}
