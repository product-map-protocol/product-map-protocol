import type { GraphLink, Id, State } from "core";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { NODE, type Layout, type Placed } from "./layout.ts";
import { embedsAllowed } from "./sources.ts";
import { embedFor, type Embed, type Reference } from "./references.ts";
import { placeCard } from "./tour.ts";
import { fullTitle, title } from "./model.ts";

const GLIDE_MS = 420;
const READABLE = 0.75;
const FULL_SIZE = 1;
export const JOURNEY_COLOURS = 8;

interface Frame {
  left: number;
  top: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
  fx: number;
  fy: number;
}

function frameOf(nodes: Placed[], focus: Id): Frame {
  const xs = nodes.map((node) => node.x);
  const ys = nodes.map((node) => node.y);
  const pad = 90;
  const left = Math.min(...xs) - NODE.width / 2 - pad;
  const top = Math.min(...ys) - NODE.height / 2 - pad;
  return {
    left,
    top,
    width: Math.max(Math.max(...xs) + NODE.width / 2 + pad - left, 760),
    height: Math.max(Math.max(...ys) + NODE.height / 2 + pad - top, 480),
    cx: (Math.min(...xs) + Math.max(...xs)) / 2,
    cy: (Math.min(...ys) + Math.max(...ys)) / 2,
    fx: nodes.find((node) => node.id === focus)?.x ?? (Math.min(...xs) + Math.max(...xs)) / 2,
    fy: nodes.find((node) => node.id === focus)?.y ?? (Math.min(...ys) + Math.max(...ys)) / 2,
  };
}

const stillMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Glide {
  from: Map<Id, Placed>;
  frame: Frame | undefined;
  leaving: Placed[];
  fresh: Set<Id>;
  t: number;
}

const AT_REST: Glide = { from: new Map(), frame: undefined, leaving: [], fresh: new Set(), t: 1 };

function useGlide(nodes: Placed[], origin: Id) {
  const last = useRef<{ nodes: Map<Id, Placed>; frame: Frame } | undefined>(undefined);
  const [glide, setGlide] = useState(AT_REST);
  useLayoutEffect(() => {
    const previous = last.current;
    if (!previous || stillMotion()) return setGlide(AT_REST);
    const ids = new Set(nodes.map((node) => node.id));
    const start = previous.nodes.get(origin);
    const glide = {
      from: new Map(nodes.map((node) => [node.id, previous.nodes.get(node.id) ?? start ?? node])),
      frame: previous.frame,
      leaving: [...previous.nodes.values()].filter((node) => !ids.has(node.id)),
      fresh: new Set([...ids].filter((id) => !previous.nodes.has(id))),
    };
    const began = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - began) / GLIDE_MS);
      setGlide(t < 1 ? { ...glide, t } : AT_REST);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    setGlide({ ...glide, t: 0 });
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [nodes]);
  const progress = 1 - (1 - glide.t) ** 3;
  const between = (from: number, to: number) => from + (to - from) * progress;
  const shown = nodes.map((node) => {
    const from = glide.from.get(node.id) ?? node;
    return { ...node, x: between(from.x, node.x), y: between(from.y, node.y) };
  });
  const target = frameOf(nodes, origin);
  const before = glide.frame ?? target;
  const frame: Frame = {
    left: between(before.left, target.left),
    top: between(before.top, target.top),
    width: between(before.width, target.width),
    height: between(before.height, target.height),
    cx: between(before.cx, target.cx),
    cy: between(before.cy, target.cy),
    fx: between(before.fx, target.fx),
    fy: between(before.fy, target.fy),
  };
  useLayoutEffect(() => {
    last.current = { nodes: new Map(shown.map((node) => [node.id, node])), frame };
  });
  return { shown, frame, leaving: glide.leaving, fresh: glide.fresh, progress };
}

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
  design?: (Reference & { onClose: () => void }) | undefined;
  whole?: boolean;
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
  design,
  whole = false,
}: Props) {
  const [view, setView] = useState<{ x: number; y: number; k: number; m?: number }>({ x: 0, y: 0, k: 1 });
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = svg.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setSize({ width: element.clientWidth, height: element.clientHeight }));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const [form, setForm] = useState<{ effect: boolean } | undefined>();
  useEffect(() => setForm(undefined), [selected]);
  const [, setFontsLoaded] = useState(false);
  useEffect(() => void document.fonts.ready.then(() => setFontsLoaded(true)), []);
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
  const [designAt, setDesignAt] = useState<{ left: number; top: number; width: number; height: number }>();
  const { shown, frame, leaving, fresh, progress } = useGlide(layout.nodes, whole ? "" : selected);
  const settled = progress === 1;
  useLayoutEffect(() => {
    if (!design?.provider || !settled || !wrap.current) return setDesignAt(undefined);
    const element = wrap.current.querySelector(`.node[data-id="${CSS.escape(selected)}"]`);
    if (!element) return setDesignAt(undefined);
    const box = wrap.current.getBoundingClientRect();
    const node = element.getBoundingClientRect();
    const target = { left: node.left - box.left, top: node.top - box.top, width: node.width, height: node.height };
    const room = Math.max(target.top, box.height - target.top - target.height) - 14 - 8;
    const width = Math.min(480, box.width - 16);
    const height = Math.min(380, Math.max(room, 200));
    const area = { left: 0, top: 0, width: box.width, height: box.height };
    setDesignAt({
      ...placeCard(target, { width, height }, area, 14, ["above", "below", "right", "left"]),
      width,
      height,
    });
  }, [design, selected, view, layout, settled, size]);
  useEffect(() => {
    if (!design) return;
    const close = (event: KeyboardEvent) => event.key === "Escape" && design.onClose();
    addEventListener("keydown", close);
    return () => removeEventListener("keydown", close);
  }, [design]);
  const drag = useRef<{ x: number; y: number; from: { x: number; y: number } } | undefined>(undefined);
  useEffect(() => setView({ x: 0, y: 0, k: 1 }), [layout]);

  const { left, top, width, height, cx, cy, fx, fy } = frame;
  const spread = (node: Placed): Placed => ({
    ...node,
    x: cx + (node.x - cx) * view.k,
    y: cy + (node.y - cy) * view.k,
  });
  const placed = shown.map(spread);
  const at = new Map(placed.map((node) => [node.id, node]));

  const fit = size.width ? Math.min(size.width / width, size.height / height) : 1;
  const magnify = view.m ?? Math.min(whole ? 1 : Math.max(1, READABLE / fit), FULL_SIZE / fit);
  const scale = fit * magnify;
  const middle = { x: left + width / 2, y: top + height / 2 };
  const focus = { x: cx + (fx - cx) * view.k, y: cy + (fy - cy) * view.k };
  const pull = 1 - 1 / magnify;
  const box = {
    x: middle.x + (focus.x - middle.x) * pull - width / magnify / 2,
    y: middle.y + (focus.y - middle.y) * pull - height / magnify / 2,
    width: width / magnify,
    height: height / magnify,
  };

  const zoom = (factor: number) => {
    if (factor > 1 && scale < FULL_SIZE) setView({ ...view, m: Math.min(magnify * factor, FULL_SIZE / fit) });
    else if (factor > 1) setView({ ...view, m: magnify, k: Math.min(12, view.k * factor) });
    else if (view.k > 1) setView({ ...view, m: magnify, k: Math.max(1, view.k * factor) });
    else if (magnify > 1) setView({ ...view, m: Math.max(1, magnify * factor) });
    else setView({ ...view, m: magnify, k: Math.max(0.25, view.k * factor) });
  };
  const zoomNow = useRef(zoom);
  zoomNow.current = zoom;
  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    // React's wheel listener is passive, so it can't stop a pinch from zooming the whole page.
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      zoomNow.current(Math.exp(-event.deltaY / (event.ctrlKey ? 100 : 400)));
    };
    let pinched = 1;
    const onGesture = (event: Event) => {
      event.preventDefault();
      const scale = (event as Event & { scale: number }).scale;
      if (event.type === "gesturestart") pinched = 1;
      else zoomNow.current(scale / pinched);
      pinched = scale;
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    for (const type of ["gesturestart", "gesturechange"]) element.addEventListener(type, onGesture);
    return () => {
      element.removeEventListener("wheel", onWheel);
      for (const type of ["gesturestart", "gesturechange"]) element.removeEventListener(type, onGesture);
    };
  }, []);
  const onPointerDown = (event: PointerEvent) => {
    if ((event.target as Element).closest(".node, .adder")) return;
    drag.current = { x: event.clientX, y: event.clientY, from: { x: view.x, y: view.y } };
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!drag.current) return;
    const { x, y, from } = drag.current;
    setView({ ...view, x: from.x + (event.clientX - x) / scale, y: from.y + (event.clientY - y) / scale });
  };

  return (
    <div className="canvas-wrap" ref={wrap} data-tour="map">
      <svg
        ref={svg}
        className="canvas"
        viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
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
          {layout.rings.map(({ depth, rx, ry }) => (
            <g key={depth} className="ring" transform={`translate(${cx * (1 - view.k)} ${cy * (1 - view.k)})`}>
              <ellipse rx={rx * view.k} ry={ry * view.k} />
              <text y={-ry * view.k - 10}>
                {depth} {depth === 1 ? "step" : "steps"} away
              </text>
            </g>
          ))}
          {layout.edges.map((link) => {
            const from = at.get(link.from)!;
            const to = at.get(link.to)!;
            const state = linkStateOf(link);
            const observedOnly = link.records.length === 0;
            const related = link.from === selected || link.to === selected;
            return (
              <Edge
                key={`${link.from} ${link.kind} ${link.to}`}
                from={from}
                to={to}
                kind={link.kind}
                opacity={fresh.has(link.from) || fresh.has(link.to) ? progress : 1}
                pulse={related && settled && !stillMotion()}
                className={[
                  "edge",
                  isEffect(link.kind) ? "effect" : "step",
                  related && "related",
                  observedOnly ? "unrecorded" : state && `state-${state}`,
                ]
                  .filter(Boolean)
                  .join(" ")}
              />
            );
          })}
          <g className="leaving" aria-hidden="true">
            {leaving.map(spread).map((node) => (
              <Node
                key={node.id}
                node={node}
                state={stateOf(node.id)}
                selected={false}
                marked={false}
                journey={journeyOf?.(node.id)}
                opacity={1 - progress}
                onSelect={() => undefined}
              />
            ))}
          </g>
          {placed.map((node) => (
            <Node
              key={node.id}
              node={node}
              state={stateOf(node.id)}
              selected={node.id === selected}
              marked={marked?.has(node.id) ?? false}
              journey={journeyOf?.(node.id)}
              opacity={fresh.has(node.id) ? progress : 1}
              onSelect={() => onSelect(node.id)}
            />
          ))}
          {adding && settled && at.get(selected) && (
            <Adder
              node={at.get(selected)!}
              adding={adding}
              open={form !== undefined}
              onOpen={(effect) => setForm({ effect })}
            />
          )}
        </g>
      </svg>
      {design?.provider && designAt && <DesignCard design={design} style={designAt} />}
      {adding && form && popAt && (
        <div className="block-pop" style={popAt}>
          <BlockForm from={selected} effect={form.effect} adding={adding} onClose={() => setForm(undefined)} />
        </div>
      )}
    </div>
  );
}

function DesignCard({
  design,
  style,
}: {
  design: Reference & { onClose: () => void };
  style: { left: number; top: number; width: number; height: number };
}) {
  const [embed, setEmbed] = useState<Embed | null | "off">();
  useEffect(() => {
    let live = true;
    setEmbed(undefined);
    void embedsAllowed().then((allowed) =>
      allowed ? embedFor(design).then((found) => live && setEmbed(found ?? null)) : live && setEmbed("off"),
    );
    return () => {
      live = false;
    };
  }, [design.url]);
  const provider = design.provider!.name;
  const shown = embed === "off" ? undefined : embed;
  return (
    <section className="design-pop" style={style} aria-label={design.label}>
      <header>
        <a href={design.url} target="_blank" rel="noreferrer">
          {shown?.title ? `${provider}: ${shown.title}` : design.label}
        </a>
        <button type="button" className="link" aria-label="Close" onClick={design.onClose}>
          Close
        </button>
      </header>
      {shown ? (
        <iframe src={shown.src} title={shown.title ?? design.label} allowFullScreen />
      ) : (
        <p className="design-note quiet">
          {embed === undefined
            ? "Checking whether embeds are on."
            : embed === "off"
              ? `Embeds are off, so nothing was sent to ${provider}. Open the link to see it, or run pmp view with --embeds.`
              : `${provider} didn't offer a way to show this here. Open the link to see it.`}
        </p>
      )}
    </section>
  );
}

function Node({
  node,
  state,
  selected,
  marked,
  journey,
  opacity,
  onSelect,
}: {
  node: Placed;
  state: State | undefined;
  selected: boolean;
  marked: boolean;
  journey: number | undefined;
  opacity: number;
  onSelect: () => void;
}) {
  const parent = node.id.includes("/") ? node.id.slice(0, node.id.lastIndexOf("/")) : "";
  const name = fitName(title(node.id));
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
      opacity={opacity}
      data-id={node.id}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={`${node.id}${state ? `, ${state}` : ""}`}
      onClick={onSelect}
      onKeyDown={(event) => (event.key === "Enter" || event.key === " ") && (event.preventDefault(), onSelect())}
    >
      <rect
        className="halo"
        x={-NODE.width / 2 - 7}
        y={-NODE.height / 2 - 7}
        width={NODE.width + 14}
        height={NODE.height + 14}
        rx={NODE.height / 2 + 7}
      />
      <rect x={-NODE.width / 2} y={-NODE.height / 2} width={NODE.width} height={NODE.height} rx={NODE.height / 2} />
      <circle className="dot" cx={-NODE.width / 2 + 20} cy={0} r={6} />
      <title>{fullTitle(node.id)}</title>
      {name.lines.length === 1 ? (
        <text className="name" x={-NODE.width / 2 + 36} y={parent ? -3 : 5} style={{ fontSize: name.size }}>
          {name.lines[0]}
        </text>
      ) : (
        <text className="name" x={-NODE.width / 2 + 36} y={-3} style={{ fontSize: name.size }}>
          {name.lines.map((line, index) => (
            <tspan key={index} x={-NODE.width / 2 + 36} dy={index === 0 ? 0 : name.size + 2}>
              {line}
            </tspan>
          ))}
        </text>
      )}
      {parent && name.lines.length === 1 && (
        <text className="path" x={-NODE.width / 2 + 36} y={15}>
          {fit(parent, TEXT_W, 400, [12]).text}
        </text>
      )}
    </g>
  );
}

function Edge({
  from,
  to,
  kind,
  className,
  opacity,
  pulse,
}: {
  from: Placed;
  to: Placed;
  kind: string;
  className: string;
  opacity: number;
  pulse: boolean;
}) {
  const start = boundary(from, to);
  const end = boundary(to, from);
  const backwards = to.x <= from.x && Math.abs(to.y - from.y) < NODE.height && from.depth !== 0 && to.depth !== 0;
  const bend = backwards ? -110 : 0;
  const mx = (start.x + end.x) / 2;
  const my = (start.y + end.y) / 2 + bend;
  const d = `M${start.x} ${start.y} Q${mx} ${my} ${end.x} ${end.y}`;
  return (
    <g className={className} opacity={opacity}>
      <path d={d} markerEnd="url(#arrow)" />
      {pulse && (
        <circle key={d} className="pulse" r={3.5}>
          <animateMotion dur="2.4s" repeatCount="indefinite" path={d} />
          <animate
            attributeName="opacity"
            dur="2.4s"
            repeatCount="indefinite"
            values="0;1;1;0"
            keyTimes="0;0.2;0.8;1"
          />
        </circle>
      )}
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
  const scale = Math.min(NODE.width / 2 / Math.abs(dx || 1e-9), NODE.height / 2 / Math.abs(dy || 1e-9));
  return { x: node.x + dx * Math.min(scale, 1), y: node.y + dy * Math.min(scale, 1) };
}

const TEXT_W = NODE.width - 56;
const FONT = '"Atkinson Hyperlegible Next", system-ui, sans-serif';
let measurer: CanvasRenderingContext2D | null | undefined;

function width(text: string, weight: number, size: number): number {
  measurer ??= document.createElement("canvas").getContext("2d");
  if (!measurer) return text.length * size * 0.55;
  measurer.font = `${weight} ${size}px ${FONT}`;
  return measurer.measureText(text).width;
}

function fitName(text: string): { lines: string[]; size: number } {
  for (const size of [15, 14, 13]) if (width(text, 700, size) <= TEXT_W) return { lines: [text], size };
  const words = text.split(" ");
  let split = 1;
  while (split < words.length - 1 && width(words.slice(0, split + 1).join(" "), 700, 13) <= TEXT_W) split++;
  const first = fit(words.slice(0, split).join(" "), TEXT_W, 700, [13]).text;
  const second = fit(words.slice(split).join(" "), TEXT_W, 700, [13]).text;
  return { lines: second ? [first, second] : [first], size: 13 };
}

function fit(text: string, room: number, weight: number, sizes: number[]): { text: string; size: number } {
  for (const size of sizes) if (width(text, weight, size) <= room) return { text, size };
  const size = sizes.at(-1)!;
  const words = text.split(" ");
  for (let count = words.length - 1; count > 0; count--) {
    const shorter = `${words.slice(0, count).join(" ")}…`;
    if (width(shorter, weight, size) <= room) return { text: shorter, size };
  }
  let cut = text;
  while (cut.length > 1 && width(`${cut}…`, weight, size) > room) cut = cut.slice(0, -1);
  return { text: `${cut}…`, size };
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
  const right = { x: node.x + NODE.width / 2 + 22, y: node.y };
  const below = { x: node.x, y: node.y + NODE.height / 2 + 22 };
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
