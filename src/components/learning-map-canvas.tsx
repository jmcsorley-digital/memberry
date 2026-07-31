import { useMemo, useRef, useState } from "react";
import { Check, CircleDashed, RotateCcw, Sparkles, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { LearningMapDomain, LearningMapSkill } from "@/lib/learning-map.functions";

const W = 900;
const H = 620;
const CX = W / 2;
const CY = H / 2;
const DOMAIN_R = 205;
const SKILL_R = 150;

export const STATUS_LABEL: Record<string, string> = {
  mastered: "Mastered",
  progress: "In progress",
  review: "Needs review",
  recommended: "Recommended",
  new: "Not explored",
};

function polar(cx: number, cy: number, r: number, angle: number) {
  return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
}

type Props = {
  domains: LearningMapDomain[];
  profileLabel: string;
  overallProgress: number;
  selectedDomainId: string | null;
  selectedSkillId: string | null;
  matches: (s: LearningMapSkill) => boolean;
  onSelectDomain: (id: string | null) => void;
  onSelectSkill: (id: string | null) => void;
};

export function LearningMapCanvas({
  domains,
  profileLabel,
  overallProgress,
  selectedDomainId,
  selectedSkillId,
  matches,
  onSelectDomain,
  onSelectSkill,
}: Props) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  const layout = useMemo(() => {
    const n = Math.max(domains.length, 1);
    return domains.map((d, i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      const pos = polar(CX, CY, DOMAIN_R, angle);
      return { domain: d, angle, ...pos };
    });
  }, [domains]);

  const active = layout.find((l) => l.domain.id === selectedDomainId) ?? null;

  const skillNodes = useMemo(() => {
    if (!active) return [];
    const skills = active.domain.skills;
    const count = Math.max(skills.length, 1);
    const spread = Math.min(Math.PI * 1.1, 0.42 * count);
    return skills.map((s, i) => {
      const offset = count === 1 ? 0 : -spread / 2 + (i * spread) / (count - 1);
      const a = active.angle + offset;
      const pos = polar(active.x, active.y, SKILL_R, a);
      return { skill: s, ...pos };
    });
  }, [active]);

  const reset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div
      className="relative h-[520px] w-full select-none overflow-hidden rounded-xl bg-muted/30"
      onMouseDown={(e) => {
        drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
      }}
      onMouseMove={(e) => {
        if (!drag.current) return;
        setPan({
          x: drag.current.px + (e.clientX - drag.current.x),
          y: drag.current.py + (e.clientY - drag.current.y),
        });
      }}
      onMouseUp={() => (drag.current = null)}
      onMouseLeave={() => (drag.current = null)}
    >
      <div className="absolute right-3 top-3 z-10 flex flex-col gap-1">
        <Button variant="secondary" size="icon" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(1.8, z + 0.2))}>
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button variant="secondary" size="icon" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.6, z - 0.2))}>
          <ZoomOut className="h-4 w-4" />
        </Button>
        <Button variant="secondary" size="icon" aria-label="Reset view" onClick={reset}>
          <RotateCcw className="h-4 w-4" />
        </Button>
      </div>

      <div
        className="absolute left-1/2 top-1/2 transition-transform duration-300"
        style={{
          width: W,
          height: H,
          transform: `translate(-50%, -50%) translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
        }}
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" aria-hidden>
          {layout.map((l) => (
            <line
              key={l.domain.id}
              x1={CX}
              y1={CY}
              x2={l.x}
              y2={l.y}
              stroke="currentColor"
              className={cn(
                "text-border transition-opacity duration-500",
                active && active.domain.id !== l.domain.id ? "opacity-25" : "opacity-100",
              )}
              strokeWidth={2}
            />
          ))}
          {active &&
            skillNodes.map((s) => (
              <line
                key={s.skill.id}
                x1={active.x}
                y1={active.y}
                x2={s.x}
                y2={s.y}
                stroke="currentColor"
                className="text-border"
                strokeWidth={1.5}
                strokeDasharray={s.skill.status === "recommended" ? "4 4" : undefined}
              />
            ))}
        </svg>

        {/* Center profile node */}
        <button
          type="button"
          onClick={() => {
            onSelectDomain(null);
            onSelectSkill(null);
          }}
          className="absolute flex h-28 w-28 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border bg-background shadow-sm transition hover:shadow-md"
          style={{ left: CX, top: CY }}
        >
          <span className="text-[11px] uppercase tracking-wide text-muted-foreground">You</span>
          <span className="max-w-[88px] truncate px-1 text-sm font-semibold">{profileLabel}</span>
          <span className="text-xs text-muted-foreground">{overallProgress}% mastered</span>
        </button>

        {/* Domain nodes */}
        {layout.map((l) => {
          const dimmed = !!active && active.domain.id !== l.domain.id;
          const isActive = active?.domain.id === l.domain.id;
          return (
            <button
              key={l.domain.id}
              type="button"
              onClick={() => {
                onSelectSkill(null);
                onSelectDomain(isActive ? null : l.domain.id);
              }}
              title={l.domain.summary ?? l.domain.label}
              className={cn(
                "group absolute -translate-x-1/2 -translate-y-1/2 rounded-2xl border px-3 py-2 text-left shadow-sm transition-all duration-500",
                dimmed ? "scale-75 opacity-45" : "hover:-translate-y-[calc(50%+2px)] hover:shadow-md",
                isActive && "ring-2 ring-offset-2 ring-offset-background",
              )}
              style={{
                left: l.x,
                top: l.y,
                backgroundColor: `var(--map-${l.domain.color_key}-soft)`,
                borderColor: `var(--map-${l.domain.color_key})`,
                ...(isActive ? ({ ["--tw-ring-color" as string]: `var(--map-${l.domain.color_key})` } as React.CSSProperties) : {}),
              }}
            >
              <span className="block max-w-[150px] truncate text-sm font-semibold text-foreground">
                {l.domain.label}
              </span>
              <span className="mt-0.5 block text-[11px] text-muted-foreground">
                {l.domain.skills.length} skills · {l.domain.progress}%
              </span>
              <span className="mt-1.5 block h-1 w-full overflow-hidden rounded-full bg-background/70">
                <span
                  className="block h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${l.domain.progress}%`,
                    backgroundColor: `var(--map-${l.domain.color_key})`,
                  }}
                />
              </span>
            </button>
          );
        })}

        {/* Skill nodes for the open domain */}
        {active &&
          skillNodes.map((s, i) => {
            const on = matches(s.skill);
            const selected = selectedSkillId === s.skill.id;
            return (
              <button
                key={s.skill.id}
                type="button"
                onClick={() => onSelectSkill(selected ? null : s.skill.id)}
                title={s.skill.summary ?? s.skill.label}
                className={cn(
                  "absolute flex max-w-[170px] -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-full border bg-background px-3 py-1.5 text-xs shadow-sm transition-all",
                  s.skill.status === "recommended" && "border-dashed",
                  s.skill.status === "new" && "text-muted-foreground",
                  selected && "ring-2 ring-ring",
                  on ? "opacity-100" : "opacity-30",
                )}
                style={{ left: s.x, top: s.y, animation: `map-pop 380ms ease-out ${i * 45}ms both` }}
              >
                {s.skill.status === "mastered" ? (
                  <Check className="h-3.5 w-3.5 text-foreground" />
                ) : s.skill.status === "review" ? (
                  <span className="h-2 w-2 rounded-full bg-chart-5" />
                ) : s.skill.status === "recommended" ? (
                  <Sparkles className="h-3.5 w-3.5 text-muted-foreground" />
                ) : (
                  <CircleDashed className="h-3.5 w-3.5 text-muted-foreground" />
                )}
                <span className="truncate font-medium">{s.skill.label}</span>
                {s.skill.question_count > 0 && (
                  <span className="text-[10px] text-muted-foreground">{s.skill.progress}%</span>
                )}
              </button>
            );
          })}
      </div>

      <style>{`@keyframes map-pop { from { opacity: 0; transform: translate(-50%, -50%) scale(0.7); } to { opacity: 1; transform: translate(-50%, -50%) scale(1); } }`}</style>
    </div>
  );
}