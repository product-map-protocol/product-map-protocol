import type { GraphLink, Id, State } from "core";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { RING, type Layout, type Placed } from "./layout.ts";
import { fullTitle, title } from "./model.ts";

const NODE_W = 188;
const NODE_H = 58;
export const JOURNEY_COLOURS = 8;

interface Props {
  layout: Layout;
  selected: Id;
  stateOf: (id: Id) => State | undefined;
  marked?: Set<Id>;
  linkStateOf: (link: GraphLink) => State | undefined;
  isEffect: (kind: string) => boolean;
  onSelect: (id: Id) => void;
  journeyOf?: (id: Id) => number | undefined;
  adding?: Adding | undefined;
}

export interface NewBlock {
  name: string;
  statement: string;
  kind: string;
  area: Id | undefined;
}

export interface Adding {
  kinds: string[];
  areas: Id[];
  defaultArea: (from: Id, effect: boolean) => Id | undefined;
  onAdd: (from: Id, block: NewBlock) => void;
}

export function Canvas({
  layout,
  selected,
  stateOf,
  marked,
  linkStateOf,
  isEffect,
  onSelect,
  journeyOf,
  adding,
}: Props) {
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const [form, setForm] = useState<{ effect: boolean } | undefined>();
  useEffect(() => setForm(undefined), [selected]);
  const wrap = useRef<HTMLDivElement>(null);
  const [popAt, setPopAt] = useState<{ left: number; top: number }>();
  useLayoutEffect(() => {
    if (!form || !wrap.current) return setPopAt(undefined);
    const element = wrap.current.querySelector(`.node[data-id="${CSS.escape(selected)}"]`);
    if (!element) return setPopAt(undefined);
    const box = wrap.current.getBoundingClientRect();
    const node = element.getBoundingClientRect();
    const width = 320;
    const height = 330;
    const left = form.effect ? node.left + node.width / 2 - width / 2 : node.right + 16;
    const top = form.effect ? node.bottom + 12 : node.top + node.height / 2 - height / 2;
    setPopAt({
      left: Math.max(8, Math.min(left - box.left, box.width - width - 8)),
      top: Math.max(8, Math.min(top - box.top, box.height - height - 8)),
    });
  }, [form, selected, view, layout]);
  const drag = useRef<{ x: number; y: number } | undefined>(undefined);
  useEffect(() => setView({ x: 0, y: 0, k: 1 }), [layout]);

  const xs = layout.nodes.map((node) => node.x);
  const ys = layout.nodes.map((node) => node.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const spread = (node: Placed): Placed => ({
    ...node,
    x: cx + (node.x - cx) * view.k,
    y: cy + (node.y - cy) * view.k,
  });
  const placed = layout.nodes.map(spread);
  const at = new Map(placed.map((node) => [node.id, node]));
  const pad = 90;
  const left = Math.min(...xs) - NODE_W / 2 - pad;
  const top = Math.min(...ys) - NODE_H / 2 - pad;
  const width = Math.max(Math.max(...xs) + NODE_W / 2 + pad - left, 760);
  const height = Math.max(Math.max(...ys) + NODE_H / 2 + pad - top, 480);

  const onWheel = (event: WheelEvent) => {
    const k = Math.min(12, Math.max(0.25, view.k * Math.exp(-event.deltaY / 400)));
    setView({ ...view, k });
  };
  const onPointerDown = (event: PointerEvent) => {
    if ((event.target as Element).closest(".node, .adder")) return;
    drag.current = { x: event.clientX - view.x, y: event.clientY - view.y };
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent) => {
    if (drag.current) setView({ ...view, x: event.clientX - drag.current.x, y: event.clientY - drag.current.y });
  };

  return (
    <div className="canvas-wrap" ref={wrap}>
      <svg
        className="canvas"
        viewBox={`${left} ${top} ${width} ${height}`}
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => (drag.current = undefined)}
        role="group"
        aria-label="Subjects and the links between them"
      >
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0 0 L10 5 L0 10 z" fill="context-stroke" />
          </marker>
        </defs>
        <g transform={`translate(${view.x} ${view.y})`}>
          {layout.rings.map((depth) => (
            <g key={depth} className="ring" transform={`translate(${cx * (1 - view.k)} ${cy * (1 - view.k)})`}>
              <ellipse rx={depth * RING.x * view.k} ry={depth * RING.y * view.k} />
              <text y={-depth * RING.y * view.k - 10}>
                {depth} {depth === 1 ? "step" : "steps"} away
              </text>
            </g>
          ))}
          {layout.edges.map((link) => {
            const from = at.get(link.from)!;
            const to = at.get(link.to)!;
            const state = linkStateOf(link);
            const observedOnly = link.records.length === 0;
            return (
              <Edge
                key={`${link.from} ${link.kind} ${link.to}`}
                from={from}
                to={to}
                kind={link.kind}
                className={[
                  "edge",
                  isEffect(link.kind) ? "effect" : "step",
                  observedOnly ? "unrecorded" : state && `state-${state}`,
                ]
                  .filter(Boolean)
                  .join(" ")}
              />
            );
          })}
          {placed.map((node) => (
            <Node
              key={node.id}
              node={node}
              state={stateOf(node.id)}
              selected={node.id === selected}
              marked={marked?.has(node.id) ?? false}
              journey={journeyOf?.(node.id)}
              onSelect={() => onSelect(node.id)}
            />
          ))}
          {adding && at.get(selected) && (
            <Adder
              node={at.get(selected)!}
              adding={adding}
              open={form !== undefined}
              onOpen={(effect) => setForm({ effect })}
            />
          )}
        </g>
      </svg>
      {adding && form && popAt && (
        <div className="block-pop" style={popAt}>
          <BlockForm from={selected} effect={form.effect} adding={adding} onClose={() => setForm(undefined)} />
        </div>
      )}
    </div>
  );
}

function Node({
  node,
  state,
  selected,
  marked,
  journey,
  onSelect,
}: {
  node: Placed;
  state: State | undefined;
  selected: boolean;
  marked: boolean;
  journey: number | undefined;
  onSelect: () => void;
}) {
  const parent = node.id.includes("/") ? node.id.slice(0, node.id.lastIndexOf("/")) : "";
  return (
    <g
      className={[
        "node",
        state ? `state-${state}` : "state-none",
        selected && "selected",
        marked && "marked",
        journey !== undefined && `journey journey-${journey % JOURNEY_COLOURS}`,
        node.outside && "outside",
      ]
        .filter(Boolean)
        .join(" ")}
      transform={`translate(${node.x} ${node.y})`}
      data-id={node.id}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={`${node.id}${state ? `, ${state}` : ""}`}
      onClick={onSelect}
      onKeyDown={(event) => (event.key === "Enter" || event.key === " ") && (event.preventDefault(), onSelect())}
    >
      <rect x={-NODE_W / 2} y={-NODE_H / 2} width={NODE_W} height={NODE_H} rx={NODE_H / 2} />
      <circle className="dot" cx={-NODE_W / 2 + 20} cy={0} r={6} />
      <text className="name" x={-NODE_W / 2 + 36} y={parent ? -3 : 5}>
        {clip(title(node.id), 20)}
      </text>
      {parent && (
        <text className="path" x={-NODE_W / 2 + 36} y={15}>
          {clip(parent, 26)}
        </text>
      )}
    </g>
  );
}

function Edge({ from, to, kind, className }: { from: Placed; to: Placed; kind: string; className: string }) {
  const start = boundary(from, to);
  const end = boundary(to, from);
  const backwards = to.x <= from.x && Math.abs(to.y - from.y) < NODE_H && from.depth !== 0 && to.depth !== 0;
  const bend = backwards ? -110 : 0;
  const mx = (start.x + end.x) / 2;
  const my = (start.y + end.y) / 2 + bend;
  return (
    <g className={className}>
      <path d={`M${start.x} ${start.y} Q${mx} ${my} ${end.x} ${end.y}`} markerEnd="url(#arrow)" />
      <text x={mx} y={my - 6}>
        {kind}
      </text>
    </g>
  );
}

function boundary(node: Placed, toward: Placed): { x: number; y: number } {
  const dx = toward.x - node.x;
  const dy = toward.y - node.y;
  if (dx === 0 && dy === 0) return node;
  const scale = Math.min(NODE_W / 2 / Math.abs(dx || 1e-9), NODE_H / 2 / Math.abs(dy || 1e-9));
  return { x: node.x + dx * Math.min(scale, 1), y: node.y + dy * Math.min(scale, 1) };
}

function clip(text: string, length: number): string {
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}

function Adder({
  node,
  open,
  onOpen,
}: {
  node: Placed;
  adding: Adding;
  open: boolean;
  onOpen: (effect: boolean) => void;
}) {
  if (open) return null;
  const right = { x: node.x + NODE_W / 2 + 22, y: node.y };
  const below = { x: node.x, y: node.y + NODE_H / 2 + 22 };
  return (
    <g className="adder">
      <PlusButton at={right} label={`Add a step after ${fullTitle(node.id)}`} onClick={() => onOpen(false)} />
      <PlusButton at={below} label={`Add something ${fullTitle(node.id)} sets off`} onClick={() => onOpen(true)} />
    </g>
  );
}

function PlusButton({ at, label, onClick }: { at: { x: number; y: number }; label: string; onClick: () => void }) {
  return (
    <g
      className="plus"
      transform={`translate(${at.x} ${at.y})`}
      role="button"
      tabIndex={0}
      aria-label={label}
      onClick={onClick}
      onKeyDown={(event) => (event.key === "Enter" || event.key === " ") && (event.preventDefault(), onClick())}
    >
      <title>{label}</title>
      <circle r={12} />
      <path d="M-5 0 H5 M0 -5 V5" />
    </g>
  );
}

function BlockForm({
  from,
  effect,
  adding,
  onClose,
}: {
  from: Id;
  effect: boolean;
  adding: Adding;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [statement, setStatement] = useState("");
  const [kind, setKind] = useState(
    effect ? (adding.kinds.find((each) => each === "triggers") ?? adding.kinds[0]!) : "leads-to",
  );
  const [area, setArea] = useState(adding.defaultArea(from, effect) ?? "");
  return (
    <form
      className="block-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim()) return;
        adding.onAdd(from, { name: name.trim(), statement: statement.trim(), kind, area: area || undefined });
        onClose();
      }}
      onKeyDown={(event) => event.key === "Escape" && onClose()}
    >
      <h3>{effect ? `Something ${fullTitle(from)} sets off` : `A step after ${fullTitle(from)}`}</h3>
      <label>
        Name
        <input
          autoFocus
          placeholder={effect ? "e.g. Review email" : "e.g. Ask for a review"}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label>
        What happens
        <textarea
          placeholder="One checkable sentence"
          value={statement}
          onChange={(event) => setStatement(event.target.value)}
        />
      </label>
      <div className="block-pair">
        <label>
          {fullTitle(from)}
          <select value={kind} onChange={(event) => setKind(event.target.value)}>
            {adding.kinds.map((each) => (
              <option key={each}>{each}</option>
            ))}
          </select>
        </label>
        <label>
          Area
          <select value={area} onChange={(event) => setArea(event.target.value)}>
            <option value="">Its own</option>
            {adding.areas.map((each) => (
              <option key={each} value={each}>
                {fullTitle(each)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="block-row">
        <button type="submit" className="button primary small">
          Add
        </button>
        <button type="button" className="button small" onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  );
}
