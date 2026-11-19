# RFC 0010: Queries and reports over HTTP

- **Status:** Draft
- **Authors:** Project maintainers
- **Created:** 2026-11-19
- **Requires:** [RFC 0003](0003-observations-and-verification.md), [RFC 0007](0007-queries.md), [RFC 0009](0009-references.md)

## Summary

Other software should be able to build its own integrations with a product's
definition, without going through any one tool. This RFC gives the standard
a network interface: a product gets an address, the queries of RFC 0007 are
answered over HTTPS at that address, a new query finds the parts that
reference a given link, and observation reports can be recorded there. It
adds no new records and no new answer shapes.

## Motivation

Today the queries are answered by tools that read a folder on the same
machine, through a command line or an MCP server started locally. That works
for an engineer and an agent in a repository. It doesn't work for the
software around them:

- A **design tool plugin** wants to show the intent and state of the part a
  frame belongs to. It runs in the design tool, in a browser, and can't read
  a folder or start a process.
- A **test runner** wants to record what it saw as an observation report,
  from a CI job that has no copy of the product's repository to commit to.
- An **issue tracker** wants to show a part's state beside a ticket that
  references it.

Each could be built today only by talking to one tool's private interface.
That makes the tool the platform, and the standard a file format behind it.
A shared network interface lets any of them integrate once, with any
conforming server.

## Proposal

### A product's address

A product served over the network has a base URL, such as
`https://intents.example.test/shop/`. Everything below is relative to it.
How a server stores the product, whether a repository, a database or a
folder, is up to the server.

`GET <base>` describes what the server offers:

```json
{
  "protocol": "0.1",
  "product": { "id": "shop", "name": "Shop" },
  "spec-version": "1.4.0",
  "builds": ["web", "ios"],
  "queries": ["validate", "search", "describe", "downstream", "states", "flags", "referencing"],
  "records": ["observations"]
}
```

`queries` and `records` list only what this server supports, so a client can
tell a read-only server from one that records reports.

### Queries

Each query in RFC 0007 is `GET <base>/<query>`, with its inputs as URL query
parameters under their own names (`subject`, `build`, `as-of`, `revision`,
`query`). The
answer is the query's answer, exactly as RFC 0007 shapes it, as
`application/json`.

```
GET <base>/describe?subject=checkout/pay&build=web
GET <base>/states?build=web&as-of=2026-11-19T09:00:00Z
```

`compare` needs two products, so it isn't offered over HTTP in this version.

### Finding the parts behind a link

A new query, `referencing`, answers "which parts reference this?", the
reverse of RFC 0009's `references`.

| Query | Asks | Inputs | Answers with |
|---|---|---|---|
| `referencing` | Which parts point to this link? | product, `url`, `prefix`? | A list of `id` and `kind`, ordered by ID |

A reference matches when it equals `url`, ignoring a fragment and a trailing
slash. With `prefix` set to `true`, every reference that starts with `url`
matches, so a plugin can ask once for everything that points into one design
file and sort out the frames itself.

`referencing` is a query like the others, so it's also offered over MCP and
by any tool that answers queries locally.

### Recording observation reports

Where the server lists `observations` in `records`, a client records a report
with `POST <base>/reports`. The body is one report, in the format of RFC
0003, as YAML or JSON.

- The server checks the report as `validate` would, together with the rest of
  the product. If the report would add an error, nothing is recorded, and the
  answer is `422` with the findings.
- A recorded report is never changed or removed through the protocol.
  Reports are evidence, and evidence is append-only.
- The answer is `201`, with the report's address in `Location`.

Intents and claims can't be written over the protocol in this version.
Intents change only on a person's instruction (RFC 0008), and a claims set
belongs with its build.

### Errors

An error is a status code and a JSON body with `code` and `message`:

| Status | When |
|---|---|
| `400` | A missing or malformed input |
| `401`, `403` | The client may not read, or may not record |
| `404` | No such product, query, or subject |
| `422` | A report that would make the product invalid, with `findings` |

### Access

- Servers must use HTTPS.
- Who may read and who may record is the server's business: tokens, OAuth or
  a private network. The standard doesn't choose.
- A server that wants integrations running in a browser, such as design tool
  plugins, must answer cross-origin requests for the queries it allows.

### MCP over the network

A server may also offer the queries as an MCP server at `<base>/mcp`, over
MCP's HTTP transport, with the same tools as RFC 0007 describes for MCP and
`referencing` added. Agents can then use a product without a local copy.

## Drawbacks

- A network interface is a bigger surface to keep compatible than a file
  format. Answer shapes are already fixed by RFC 0007; this adds paths, inputs
  and status codes.
- Recording reports makes a server a place where evidence lives. Servers have
  to keep reports as long as the product's history needs them.

## Alternatives

- **MCP only.** Agents already speak it, but plugins, CI jobs and web apps
  mostly don't, and MCP's HTTP transport is session-based where these
  integrations want plain requests.
- **GraphQL.** Flexible, but every query here already has a fixed answer, and
  plain URLs are easier for everyone, including caches and curl.
- **Each tool's own API.** That's the situation this RFC exists to avoid.
- **Writing through git.** Commits work for people and agents in a
  repository, and stay the main way intents and claims change. They don't
  work for a test runner in someone else's CI.

## Changes to other RFCs

- **0001:** the RFC table gains this RFC.
- **0003:** a report can be recorded over the protocol, and stays
  append-only.
- **0007:** gains the `referencing` query, and the HTTP binding beside MCP.
- **0009:** references can be looked up in reverse.

## Open questions

- **Subscriptions.** Should a client be able to follow new flags and reports
  as they happen, for example as server-sent events at `<base>/events`?
- **Discovery.** Should a site be able to announce its product's address,
  for example at `/.well-known/product-map`?
- **Comparing over HTTP.** Should `compare` take a spec version or a commit
  as `before`?
- **Candidate intents.** Once RFC 0004 settles where they're kept, should a
  design tool be able to propose them through the protocol?
- **Paging.** Large products may need paged answers for `states` and
  `search`.
- **Conformance.** `pmpviz conform` runs the suite over MCP. It should also
  run against a base URL.
