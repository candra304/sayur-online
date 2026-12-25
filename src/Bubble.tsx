import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { forceCenter, forceCollide, forceSimulation, forceX, forceY } from "d3";
import type { Simulation, SimulationNodeDatum } from "d3";
import { formatNominalRp, formatPercent, formatPriceUnit } from "./data";
import type { ChangeStatus, VegetableView } from "./types";
import { STATUS, initials } from "./ui";

const TINT_COLOR: Record<ChangeStatus, string> = {
  naik: "#14532D",
  turun: "#7F1D1D",
  stabil: "#334155",
};

/** Definisi gradasi bersama: fallback status, scrim lokal belakang teks, dan tint tipis tepi ring. */
export function BubbleDefs() {
  const keys = Object.keys(STATUS) as ChangeStatus[];
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        {keys.map((key) => (
          <linearGradient key={key} id={`bubble-grad-${key}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={STATUS[key].gradFrom} />
            <stop offset="100%" stopColor={STATUS[key].gradTo} />
          </linearGradient>
        ))}
        <radialGradient id="bubble-scrim" cx="50%" cy="62%" r="48%">
          <stop offset="0%" stopColor="#050a05" stopOpacity="0.42" />
          <stop offset="52%" stopColor="#050a05" stopOpacity="0.24" />
          <stop offset="82%" stopColor="#050a05" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#050a05" stopOpacity="0" />
        </radialGradient>
        {keys.map((key) => (
          <radialGradient key={`tint-${key}`} id={`bubble-tint-${key}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={TINT_COLOR[key]} stopOpacity="0" />
            <stop offset="72%" stopColor={TINT_COLOR[key]} stopOpacity="0" />
            <stop offset="100%" stopColor={TINT_COLOR[key]} stopOpacity="0.22" />
          </radialGradient>
        ))}
      </defs>
    </svg>
  );
}

/** Pecah nama jadi maksimal 2 baris agar muat besar dan jelas di dalam lingkaran. */
function wrapName(name: string, fontSize: number): string[] {
  const maxChars = Math.max(6, Math.floor(84 / (fontSize * 0.6)));
  const lines: string[] = [];
  let current = "";
  for (const word of name.split(/\s+/)) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars || !current) current = candidate;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 2);
}

interface BubbleNode extends SimulationNodeDatum {
  id: string;
  r: number;
  view: VegetableView;
  angle: number;
  phase: number;
  turn: number;
}

/**
 * Isi satu bubble: foto item memenuhi seluruh lingkaran (clipPath + slice),
 * tint radial status gelap agar teks putih kontras tinggi, dan ring warna status.
 */
function BubbleSvg({
  view,
  r,
  failed,
}: {
  view: VegetableView;
  r: number;
  failed: boolean;
}) {
  const clipId = `clip-${view.id}`;
  const style = STATUS[view.status];
  const small = r < 42;
  const len = view.name.length;
  const nameSize = small
    ? len > 14 ? 11.5 : len > 10 ? 13 : len > 7 ? 14.5 : 16.5
    : len > 16 ? 11.5 : len > 11 ? 13 : len > 7 ? 14.5 : 16;
  const lines = wrapName(view.name, nameSize);
  const lineStep = nameSize * 1.08;
  const strokeProps = {
    stroke: "rgba(5, 10, 5, 0.92)",
    strokeWidth: small ? 2.4 : 2.1,
    paintOrder: "stroke" as const,
    strokeLinejoin: "round" as const,
  };
  const nameBaseY = small
    ? lines.length === 2 ? 43 : 48
    : lines.length === 2 ? 38 : 44;
  return (
    <svg viewBox="0 0 100 100" className="block h-full w-full select-none">
      <defs>
        <clipPath id={clipId}>
          <circle cx="50" cy="50" r="50" />
        </clipPath>
      </defs>
      {view.image && !failed ? (
        <image
          href={view.image}
          x="0"
          y="0"
          width="100"
          height="100"
          preserveAspectRatio="xMidYMid slice"
          clipPath={`url(#${clipId})`}
          style={{ filter: "brightness(1.08) saturate(1.25) contrast(1.05)" }}
        />
      ) : (
        <>
          <circle cx="50" cy="50" r="50" fill={`url(#bubble-grad-${view.status})`} />
          <text x="50" y="58" textAnchor="middle" fontSize="24" fontWeight="800" fill={style.fallbackTextFill}>
            {initials(view.name)}
          </text>
        </>
      )}
      <circle cx="50" cy="50" r="50" fill="url(#bubble-scrim)" />
      <circle cx="50" cy="50" r="50" fill={`url(#bubble-tint-${view.status})`} />
      {lines.map((line, index) => (
        <text
          key={index}
          x="50"
          y={nameBaseY + index * lineStep - (lines.length - 1) * (lineStep * 0.45)}
          textAnchor="middle"
          fontSize={nameSize}
          fontWeight="700"
          fill="#ffffff"
          {...strokeProps}
        >
          {line}
        </text>
      ))}
      {small ? (
        <text x="50" y={lines.length === 2 ? 68 : 66} textAnchor="middle" fontSize="13" fontWeight="700" fill="#ffffff" {...strokeProps}>
          {formatPercent(view.percent)}
        </text>
      ) : (
        <>
          <text x="50" y={lines.length === 2 ? 59 : 58} textAnchor="middle" fontSize="8.8" fontWeight="600" fill="#F8FAFC" {...strokeProps}>
            {formatPriceUnit(view.price, view.unit)}
          </text>
          <text x="50" y={lines.length === 2 ? 70 : 69} textAnchor="middle" fontSize="7.8" fontWeight="600" fill="#ffffff" {...strokeProps}>
            {formatNominalRp(view.diff)}
          </text>
          <text x="50" y={lines.length === 2 ? 83 : 82} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#ffffff" {...strokeProps}>
            {formatPercent(view.percent)}
          </text>
        </>
      )}
      <circle cx="50" cy="50" r="47" fill="none" stroke={style.ring} strokeWidth="6" />
    </svg>
  );
}

/**
 * Kanvas bubble: simulasi fisika D3 hidup — bubble saling dorong, berkemas,
 * lalu mengambang pelan tanpa henti; bisa digeser dan mendorong bubble lain.
 */
export function BubbleCanvas({
  items,
  onOpen,
}: {
  items: VegetableView[];
  onOpen: (id: string) => void;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const nodesRef = useRef<BubbleNode[]>([]);
  const nodeElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const simRef = useRef<Simulation<BubbleNode, undefined> | null>(null);
  const dragRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  } | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [layoutNodes, setLayoutNodes] = useState<BubbleNode[]>([]);
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [tappedId, setTappedId] = useState<string | null>(null);

  const applyNodeTransform = (node: BubbleNode, w: number, h: number) => {
    const el = nodeElsRef.current.get(node.id);
    if (!el) return;
    const x = Math.min(Math.max((node.x ?? node.r) - node.r, 0), Math.max(w - node.r * 2, 0));
    const y = Math.min(Math.max((node.y ?? node.r) - node.r, 0), Math.max(h - node.r * 2, 0));
    el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0].contentRect;
      setSize({ w: rect.width, h: rect.height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!size.w || !size.h || items.length === 0) {
      nodesRef.current = [];
      setLayoutNodes([]);
      return;
    }
    const base = Math.min(size.w, size.h);
    // Normalisasi harga per kategori agar lauk, seafood, dan bahan pokok tetap menonjol & terbaca.
    const maxByCat = new Map<string, number>();
    for (const item of items) {
      const prev = maxByCat.get(item.category) ?? 1;
      if (item.price > prev) maxByCat.set(item.category, item.price);
    }
    const raw = items.map((item) => {
      const catMax = maxByCat.get(item.category) ?? 1;
      const norm = Math.sqrt(Math.max(item.price, 1) / Math.max(catMax, 1));
      const boost =
        item.category === "lauk" || item.category === "seafood"
          ? 1.22
          : item.category === "pokok"
            ? 1.05
            : 0.96;
      return (0.55 + norm * 0.65) * boost;
    });
    const rawArea = raw.reduce((sum, r) => sum + Math.PI * r * r, 0);
    const scale = Math.sqrt((0.66 * size.w * size.h) / Math.max(rawArea, 1));
    const maxR = Math.max(60, base * 0.19);
    const minR = 29;
    const radii = raw.map((r) => Math.min(Math.max(r * scale, minR), maxR));

    const previous = new Map(
      nodesRef.current.map((n) => [n.id, { x: n.x ?? 0, y: n.y ?? 0 }])
    );
    const nodes: BubbleNode[] = items.map((view, index) => {
      const saved = previous.get(view.id);
      const angle = Math.random() * Math.PI * 2;
      return {
        id: view.id,
        r: radii[index],
        view,
        x: saved?.x ?? size.w / 2 + Math.cos(angle) * base * 0.2,
        y: saved?.y ?? size.h / 2 + Math.sin(angle) * base * 0.2,
        angle: Math.random() * Math.PI * 2,
        phase: Math.random() * Math.PI * 2,
        turn: 0,
      };
    });

    const clampNode = (node: BubbleNode) => {
      node.x = Math.min(Math.max(node.x ?? node.r, node.r), Math.max(size.w - node.r, node.r));
      node.y = Math.min(Math.max(node.y ?? node.r, node.r), Math.max(size.h - node.r, node.r));
    };

    const sim = forceSimulation(nodes)
      .force("collide", forceCollide<BubbleNode>((d) => d.r + 2).iterations(4))
      .force("center", forceCenter(size.w / 2, size.h / 2).strength(0.14))
      .force("x", forceX(size.w / 2).strength(0.05))
      .force("y", forceY(size.h / 2).strength(0.06))
      .velocityDecay(0.32)
      .alphaDecay(0.002);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      sim.stop();
      while (sim.alpha() > sim.alphaMin()) {
        sim.tick();
        for (const node of nodes) clampNode(node);
      }
      nodesRef.current = nodes;
      simRef.current = sim;
      setLayoutNodes(nodes);
      return () => {
        sim.on("tick", null);
        sim.stop();
        simRef.current = null;
      };
    }

    let driftTime = 0;
    sim
      .force("wander", () => {
        driftTime += 0.015;
        const thrust = 0.22;
        for (const node of nodes) {
          if (node.fx != null || node.fy != null) continue;
          node.turn = node.turn * 0.94 + (Math.random() - 0.5) * 0.012;
          node.angle += Math.sin(driftTime + node.phase) * 0.012 + node.turn;
          node.vx = (node.vx ?? 0) + Math.cos(node.angle) * thrust;
          node.vy = (node.vy ?? 0) + Math.sin(node.angle) * thrust;
        }
      })
      .alpha(0.15)
      .alphaTarget(0.08);

    sim.on("tick", () => {
      for (const node of nodes) {
        clampNode(node);
        applyNodeTransform(node, size.w, size.h);
      }
    });

    const onVisibilityChange = () => {
      if (document.hidden) {
        sim.stop();
      } else {
        sim.alphaTarget(0.08).restart();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    nodesRef.current = nodes;
    simRef.current = sim;
    setLayoutNodes(nodes);

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      sim.on("tick", null);
      sim.stop();
      simRef.current = null;
    };
  }, [items, size.w, size.h]);

  const nodeById = (id: string) =>
    nodesRef.current.find((node) => node.id === id);

  const onPointerDown = (
    event: ReactPointerEvent<HTMLDivElement>,
    node: BubbleNode
  ) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    setDraggingId(node.id);
    dragRef.current = {
      id: node.id,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      moved: false,
    };
    node.fx = node.x;
    node.fy = node.y;
    simRef.current?.alphaTarget(0.25).restart();
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const node = nodeById(drag.id);
    if (!node) return;
    const nextX = (node.fx ?? node.x ?? 0) + (event.clientX - drag.lastX);
    const nextY = (node.fy ?? node.y ?? 0) + (event.clientY - drag.lastY);
    node.fx = Math.min(Math.max(nextX, node.r), Math.max(size.w - node.r, node.r));
    node.fy = Math.min(Math.max(nextY, node.r), Math.max(size.h - node.r, node.r));
    node.x = node.fx;
    node.y = node.fy;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 6) {
      drag.moved = true;
    }
    applyNodeTransform(node, size.w, size.h);
  };

  const releaseDrag = (node: BubbleNode, open: boolean) => {
    const drag = dragRef.current;
    dragRef.current = null;
    setDraggingId(null);
    node.fx = null;
    node.fy = null;
    simRef.current?.alphaTarget(0.08);
    if (open && drag && !drag.moved) {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        onOpen(node.view.id);
        return;
      }
      setTappedId(node.view.id);
      window.setTimeout(() => {
        setTappedId(null);
        onOpen(node.view.id);
      }, 180);
    }
  };

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden">
      {layoutNodes.length === 0 ? (
        <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm font-medium text-lime-800">
          Tidak ada item yang cocok dengan pencarian atau filter.
        </p>
      ) : (
        layoutNodes.map((node) => {
          const isDragging = draggingId === node.id;
          return (
            <div
              key={node.view.id}
              ref={(el) => {
                if (el) nodeElsRef.current.set(node.id, el);
                else nodeElsRef.current.delete(node.id);
              }}
              className="absolute left-0 top-0 touch-none select-none will-change-transform [contain:layout_paint]"
              style={{
                width: node.r * 2,
                height: node.r * 2,
                transform: `translate3d(${Math.min(
                  Math.max((node.x ?? node.r) - node.r, 0),
                  Math.max(size.w - node.r * 2, 0)
                )}px, ${Math.min(
                  Math.max((node.y ?? node.r) - node.r, 0),
                  Math.max(size.h - node.r * 2, 0)
                )}px, 0)`,
                cursor: isDragging ? "grabbing" : "grab",
                zIndex: isDragging ? 10 : 1,
              }}
              onPointerDown={(event) => onPointerDown(event, node)}
              onPointerMove={onPointerMove}
              onPointerUp={() => releaseDrag(node, true)}
              onPointerCancel={() => releaseDrag(node, false)}
            >
              <div
                className={`tap-bubble h-full w-full overflow-hidden rounded-full ${
                  tappedId === node.id ? "is-tapped" : ""
                }`}
              >
                <BubbleSvg
                  view={node.view}
                  r={node.r}
                  failed={Boolean(failed[node.view.id])}
                />
              </div>
              {node.view.image && !failed[node.view.id] ? (
                <img
                  src={node.view.image}
                  alt=""
                  decoding="async"
                  className="hidden"
                  onError={() =>
                    setFailed((prev) => ({ ...prev, [node.view.id]: true }))
                  }
                />
              ) : null}
            </div>
          );
        })
      )}
    </div>
  );
}
