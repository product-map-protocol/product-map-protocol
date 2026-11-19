import { writeFileSync } from "node:fs";

interface Endpoint {
  url: string;
  schemes?: string[];
}

const response = await fetch("https://oembed.com/providers.json");
const registry = (await response.json()) as { provider_name: string; endpoints: Endpoint[] }[];

const providers = registry.flatMap(({ provider_name: name, endpoints }) =>
  endpoints
    .filter((endpoint) => endpoint.url.startsWith("https://") && endpoint.schemes?.length)
    .map((endpoint) => ({
      name,
      endpoint: endpoint.url.replace("{format}", "json"),
      schemes: endpoint.schemes!.filter((scheme) => scheme.startsWith("https://")),
    }))
    .filter((provider) => provider.schemes.length > 0),
);

writeFileSync(new URL("../app/oembed-providers.json", import.meta.url), `${JSON.stringify(providers)}\n`);
console.log(`${providers.length} providers`);
