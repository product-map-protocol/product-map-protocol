import type { GraphLink, Id, State } from "core";
import { useEffect, useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { RING, type Layout, type Placed } from "./layout.ts";
import { title } from "./model.ts";

const NODE_W = 188;
const NODE_H = 58;

interface Props {
  layout: Layout;
  selected: Id;
  stateOf: (id: Id) => State | undefined;
  marked?: Set<Id>;
  linkStateOf: (link: GraphLink) => State | undefined;
  isEffect: (kind: string) => boolean;
  onSelect: (id: Id) => void;
}

export function Canvas({ layout, selected, stateOf, marked, linkStateOf, isEffect, onSelect }: Props) {
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const drag = useRef<{ x: number; y: number } | undefined>(undefined);
  useEffect(() => setView({ x: 0, y: 0, k: 1 }), [layout]);

  const at = new Map(layout.nodes.map((node) => [node.id, node]));
  const xs = layout.nodes.map((node) => node.x);
  const ys = layout.nodes.map((node) => node.y);
  const pad = 90;
  const left = Math.min(...xs) - NODE_W / 2 - pad;
  const top = Math.min(...ys) - NODE_H / 2 - pad;
  const width = Math.max(Math.max(...xs) + NODE_W / 2 + pad - left, 760);
  const height = Math.max(Math.max(...ys) + NODE_H / 2 + pad - top, 480);

  const onWheel = (event: WheelEvent) => {
    const k = Math.min(3, Math.max(0.3, view.k * Math.exp(-event.deltaY / 400)));
    setView({ ...view, k });
  };
  const onPointerDown = (event: PointerEvent) => {
    if ((event.target as Element).closest(".node")) return;
    drag.current = { x: event.clientX - view.x, y: event.clientY - view.y };
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent) => {
    if (drag.current) setView({ ...view, x: event.clientX - drag.current.x, y: event.clientY - drag.current.y });
  };

  return (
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
      <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
        {layout.rings.map((depth) => (
          <g key={depth} className="ring">
            <ellipse rx={depth * RING.x} ry={depth * RING.y} />
            <text y={-depth * RING.y - 10}>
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
        {layout.nodes.map((node) => (
          <Node
            key={node.id}
            node={node}
            state={stateOf(node.id)}
            selected={node.id === selected}
            marked={marked?.has(node.id) ?? false}
            onSelect={() => onSelect(node.id)}
          />
        ))}
      </g>
    </svg>
  );
}

function Node({
  node,
  state,
  selected,
  marked,
  onSelect,
}: {
  node: Placed;
  state: State | undefined;
  selected: boolean;
  marked: boolean;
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
        node.outside && "outside",
      ]
        .filter(Boolean)
        .join(" ")}
      transform={`translate(${node.x} ${node.y})`}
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
