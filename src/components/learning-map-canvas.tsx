import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CalendarClock, Check, ChevronLeft, ChevronRight, Lightbulb, Maximize, Minus, Plus, Tag, Folder, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { MapNode, MapStatus } from "@/lib/learning-map-tree";
import { branchOf, fitView, layoutMap, type LaidNode } from "@/lib/learning-map-layout";

export const STATUS_LABEL: Record<MapStatus, string> = {
  mastered: "Mastered",
  progress: "In progress",
  recommended: "Not practiced yet",
  new: "No study items yet",
};

const MIN_Z = 0.4;
const MAX_Z = 2;

/** Soft per-category tones from theme tokens (works in dark mode). */
const TONES = [
  { stroke: "stroke-primary/60", pill: "bg-primary/10 border-primary/30", badge: "bg-primary text-primary-foreground", ring: "border-primary/40" },
  { stroke: "stroke-chart-2/70", pill: "bg-chart-2/10 border-chart-2/30", badge: "bg-chart-2 text-primary-foreground", ring: "border-chart-2/50" },
  { stroke: "stroke-chart-3/60", pill: "bg-chart-3/10 border-chart-3/30", badge: "bg-chart-3 text-primary-foreground", ring: "border-chart-3/50" },
  { stroke: "stroke-chart-1/60", pill: "bg-chart-1/10 border-chart-1/30", badge: "bg-chart-1 text-primary-foreground", ring: "border-chart-1/50" },
  { stroke: "stroke-chart-5/70", pill: "bg-chart-5/15 border-chart-5/40", badge: "bg-chart-5 text-foreground", ring: "border-chart-5/50" },
];

type Props = {
  roots: MapNode[];
  expanded: Set<string>;
  onToggle: (id: string) => void;
  showAll: Set<string>;
  onShowMore: (parentId: string) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Changing this value refits the view (initial load, category change). */
  fitKey: string;
  /** Nodes that don't match the active status filter; drawn faded, never hidden. */
  dimmed?: Set<string>;
};

export function LearningMapCanvas({ roots, expanded, onToggle, showAll, onShowMore, selectedId, onSelect, fitKey, dimmed }: Props) {
  const layout = useMemo(() => layoutMap(roots, expanded, showAll), [roots, expanded, showAll]);
  const { nodes, edges, bounds } = layout;
  const width = bounds.x + bounds.w + 64;
  const height = bounds.y + bounds.h + 64;
  const branch = useMemo(() => branchOf(layout, selectedId), [layout, selectedId]);
  const wrap = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ x: 0, y: 0, z: 1 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const drag = useRef<{ px: number; py: number; x: number; y: number; moved: boolean } | null>(null);
  const btnRefs = useRef(new Map<string, HTMLButtonElement>());

  const fit = useCallback(() => {
    const el = wrap.current;
    if (!el) return;
    setView(fitView(layout.bounds, el.clientWidth, el.clientHeight));
  }, [layout.bounds]);

  // Fit only on mount and explicit scope changes — never after ordinary clicks.
  useLayoutEffect(() => { fit(); }, [fitKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const zoomAt = (next: number, px: number, py: number) => {
    const v = viewRef.current;
    const z = Math.min(MAX_Z, Math.max(MIN_Z, next));
    const k = z / v.z;
    setView({ z, x: px - (px - v.x) * k, y: py - (py - v.y) * k });
  };

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) {
        const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
        zoomAt(viewRef.current.z * Math.exp(-dy * 0.004), e.clientX - r.left, e.clientY - r.top);
      } else {
        setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const center = () => {
    const el = wrap.current!;
    return [el.clientWidth / 2, el.clientHeight / 2] as const;
  };

  /** Keep a keyboard-focused node inside the viewport. */
  const reveal = (n: LaidNode) => {
    const el = wrap.current;
    if (!el) return;
    const v = viewRef.current;
    const sx = n.x * v.z + v.x, sy = n.y * v.z + v.y, sw = n.w * v.z, sh = n.h * v.z;
    let dx = 0, dy = 0;
    if (sx < 16) dx = 16 - sx; else if (sx + sw > el.clientWidth - 16) dx = el.clientWidth - 16 - sx - sw;
    if (sy < 16) dy = 16 - sy; else if (sy + sh > el.clientHeight - 16) dy = el.clientHeight - 16 - sy - sh;
    if (dx || dy) setView({ ...v, x: v.x + dx, y: v.y + dy });
  };

  const focusNode = (id: string | undefined | null) => {
    if (id) btnRefs.current.get(id)?.focus();
  };

  const onKey = (e: React.KeyboardEvent, n: LaidNode) => {
    const siblings = nodes.filter((s) => s.parentId === n.parentId && s.depth === n.depth);
    const i = siblings.findIndex((s) => s.id === n.id);
    if (e.key === "ArrowDown") { e.preventDefault(); focusNode(siblings[i + 1]?.id); }
    else if (e.key === "ArrowUp") { e.preventDefault(); focusNode(siblings[i - 1]?.id); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); if (n.open) onToggle(n.id); else focusNode(n.parentId); }
    else if (e.key === "ArrowRight") {
      e.preventDefault();
      if (n.hasKids && !n.open) onToggle(n.id);
      else focusNode(nodes.find((c) => c.parentId === n.id)?.id);
    }
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border bg-background">
      <div
        ref={wrap}
        role="tree"
        aria-label="Learning map"
        className="h-[60vh] min-h-[420px] w-full cursor-grab touch-none select-none active:cursor-grabbing md:h-[calc(100vh-17rem)] md:min-h-[520px]"
        style={{
          backgroundImage: "radial-gradient(circle, var(--border) 1px, transparent 1.2px)",
          backgroundSize: `${22 * view.z}px ${22 * view.z}px`,
          backgroundPosition: `${view.x}px ${view.y}px`,
        }}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button")) return;
          drag.current = { px: e.clientX, py: e.clientY, x: view.x, y: view.y, moved: false };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.px, dy = e.clientY - d.py;
          if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
          setView((v) => ({ ...v, x: d.x + dx, y: d.y + dy }));
        }}
        onPointerUp={() => { drag.current = null; }}
      >
        <div className="relative origin-top-left" style={{ width, height, transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
          <svg width={width} height={height} className="absolute inset-0 overflow-visible" aria-hidden>
            {edges.map((e) => {
              const on = (!branch || (branch.has(e.from) && branch.has(e.to))) && !dimmed?.has(e.to);
              return (
                <path key={e.id} d={e.d} fill="none" strokeWidth={on && branch ? 2.5 : 2} strokeLinecap="round"
                  className={cn(TONES[e.band % TONES.length].stroke, "transition-opacity", on ? "opacity-100" : "opacity-25")} />
              );
            })}
          </svg>
          {nodes.map((p) => (
            <NodeView
              key={p.id}
              p={p}
              tone={TONES[p.band % TONES.length]}
              selected={p.id === selectedId}
              faded={(!!branch && !branch.has(p.id)) || (!!p.node && !!dimmed?.has(p.id))}
              setRef={(el) => { if (el) btnRefs.current.set(p.id, el); else btnRefs.current.delete(p.id); }}
              onActivate={() => {
                if (drag.current?.moved) return;
                if (p.kind === "more") onShowMore(p.parentId!);
                else onSelect(p.id);
              }}
              onToggle={() => onToggle(p.id)}
              onKeyDown={(e) => onKey(e, p)}
              onFocus={() => reveal(p)}
            />
          ))}
        </div>
      </div>
      <div className="pointer-events-none absolute bottom-3 left-3 hidden items-center gap-4 rounded-xl border bg-card/95 px-3 py-2 text-xs text-muted-foreground shadow-sm md:flex">
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-5 rounded bg-primary/60" />Topic branch</span>
        <span className="flex items-center gap-1.5"><span className="flex h-4 w-4 items-center justify-center rounded-full bg-chart-2 text-primary-foreground"><Check className="h-3 w-3" /></span>Practiced</span>
        <span className="flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5 text-primary" />Due for review</span>
      </div>
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-xl border bg-card/95 p-1 shadow-sm md:left-auto md:right-3 md:translate-x-0">
        <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Zoom out" onClick={() => zoomAt(view.z / 1.2, ...center())}><Minus className="h-4 w-4" /></Button>
        <span className="w-12 text-center text-xs tabular-nums" aria-live="polite">{Math.round(view.z * 100)}%</span>
        <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Zoom in" onClick={() => zoomAt(view.z * 1.2, ...center())}><Plus className="h-4 w-4" /></Button>
        <Button size="sm" variant="ghost" className="h-8" onClick={fit}><Maximize className="h-4 w-4" />Fit</Button>
      </div>
    </div>
  );
}

function NodeView({ p, tone, selected, faded, setRef, onActivate, onToggle, onKeyDown, onFocus }: {
  p: LaidNode; tone: (typeof TONES)[number]; selected: boolean; faded: boolean;
  setRef: (el: HTMLButtonElement | null) => void; onActivate: () => void; onToggle: () => void;
  onKeyDown: (e: React.KeyboardEvent) => void; onFocus: () => void;
}) {
  const n = p.node;
  if (!n) {
    return (
      <div className="absolute" style={{ left: p.x, top: p.y, width: p.w, height: p.h }}>
        <button ref={setRef} type="button" onClick={onActivate} onKeyDown={onKeyDown} onFocus={onFocus}
          className="flex h-full w-full items-center justify-center gap-1.5 rounded-full border border-dashed bg-card/80 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <MoreHorizontal className="h-4 w-4" />Show {p.hidden} more
        </button>
      </div>
    );
  }
  const isCat = n.level === "category";
  const Icon = isCat ? Folder : n.level === "topic" ? Tag : Lightbulb;
  const practiced = n.progress.started > 0;
  const due = n.progress.due;
  const status = STATUS_LABEL[n.progress.status];
  return (
    <div className={cn("absolute transition-opacity", faded && "opacity-40")} style={{ left: p.x, top: p.y, width: p.w + 30, height: p.h }}>
      <div className="flex h-full items-center">
        <button
          ref={setRef}
          type="button"
          role="treeitem"
          aria-selected={selected}
          aria-expanded={p.hasKids ? p.open : undefined}
          aria-label={`${n.label}, ${n.level}, ${status}${due ? `, ${due} due` : ""}`}
          onClick={onActivate}
          onKeyDown={onKeyDown}
          onFocus={onFocus}
          title={n.label}
          style={{ width: p.w }}
          className={cn(
            "relative flex h-full items-center gap-2.5 rounded-full border pl-1.5 pr-3 text-left shadow-sm transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            isCat ? cn(tone.pill, "font-semibold") : "border-border bg-card font-medium",
            selected && "border-primary shadow-md ring-2 ring-primary/50",
            !selected && "hover:shadow-md",
          )}
        >
          <span className={cn("flex shrink-0 items-center justify-center rounded-full", isCat ? cn("h-10 w-10", tone.badge) : cn("h-8 w-8 border-2 bg-card", tone.ring))}>
            <Icon className={isCat ? "h-5 w-5" : "h-4 w-4 text-foreground/70"} />
          </span>
          <span className={cn("min-w-0 flex-1 leading-tight", isCat ? "text-[15px]" : "text-sm", isCat ? "line-clamp-2" : "line-clamp-3")}>{n.label}</span>
          {due > 0 && (
            <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary">
              <CalendarClock className="h-3 w-3" />{due}
            </span>
          )}
          {practiced && (
            <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-chart-2 text-primary-foreground" title="Practiced">
              <Check className="h-3 w-3" />
            </span>
          )}
        </button>
        {p.hasKids && (
          <button
            type="button"
            tabIndex={-1}
            onClick={onToggle}
            aria-label={`${p.open ? "Collapse" : "Expand"} ${n.label}`}
            className="ml-1.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border bg-card text-muted-foreground shadow-sm hover:text-foreground"
          >
            {p.open ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>
    </div>
  );
}
