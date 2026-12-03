import { useMemo, useState } from "react";
import { BookOpen, Eye, Layers, RotateCcw, Search, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { AreaLink, Panel } from "@/components/engine";
import { Button } from "@/components/ui/button";
import { ACADEMY_LESSON_BY_ID } from "@/lib/academy-curriculum";
import { invokeAcademyAgentServer } from "@/lib/academy-server";
import {
  ANATOMY_MODEL_METADATA,
  ANATOMY_STRUCTURES,
  ANATOMY_STRUCTURE_BY_ID,
  getRelatedExercisesForStructure,
  searchAnatomyStructures,
  type AnatomyLayer,
  type AnatomyRegion,
  type AnatomyView,
} from "@/lib/anatomy-atlas";
import { resolveCoachMotionAsset } from "@/lib/human-coaches";
import { useForge } from "@/lib/store";

const LAYER_COLORS: Record<AnatomyLayer, { fill: string; stroke: string; badge: string; label: string }> = {
  muscles: {
    fill: "rgba(249, 115, 22, 0.34)",
    stroke: "#f97316",
    badge: "border-orange-500/40 bg-orange-500/10 text-orange-300",
    label: "Muscle",
  },
  joints: {
    fill: "rgba(56, 189, 248, 0.32)",
    stroke: "#38bdf8",
    badge: "border-sky-500/40 bg-sky-500/10 text-sky-300",
    label: "Joint",
  },
  landmarks: {
    fill: "rgba(16, 185, 129, 0.32)",
    stroke: "#10b981",
    badge: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
    label: "Landmark",
  },
};

export function AnatomyExplorer(props: {
  selectedId?: string;
  onSelectId?: (id: string) => void;
  onOpenLesson?: (lessonId: string) => void;
  actorId: string;
}) {
  const humanCoachId = useForge((s) => s.settings.humanCoachId ?? "nova");
  const [internalId, setInternalId] = useState<string>(props.selectedId ?? "anat-quadriceps");
  const selectedId = props.selectedId ?? internalId;
  const selectStructure = (id: string) => {
    setInternalId(id);
    props.onSelectId?.(id);
  };

  const [view, setView] = useState<AnatomyView>("anterior");
  const [layer, setLayer] = useState<AnatomyLayer | "all">("all");
  const [region, setRegion] = useState<AnatomyRegion | "all">("all");
  const [isolateSelected, setIsolateSelected] = useState(false);
  const [query, setQuery] = useState("");
  const [guideBusy, setGuideBusy] = useState(false);
  const [guideReply, setGuideReply] = useState<{
    text: string;
    providerMode: string;
    modelVersion: string;
    promptVersion: string;
    sources: string[];
  } | null>(null);

  const filtered = useMemo(
    () => searchAnatomyStructures({ query, layer, region }),
    [query, layer, region],
  );

  const selected = ANATOMY_STRUCTURE_BY_ID.get(selectedId) ?? ANATOMY_STRUCTURES[0];
  const relatedExercises = useMemo(() => getRelatedExercisesForStructure(selected.id), [selected.id]);

  // Ensure selecting a posterior-only structure switches view automatically when clicked from list
  const handlePickFromList = (id: string) => {
    selectStructure(id);
    const s = ANATOMY_STRUCTURE_BY_ID.get(id);
    if (s && !s.hotspots.some((h) => h.view === view) && s.hotspots[0]) {
      setView(s.hotspots[0].view);
    }
    setGuideReply(null);
  };

  const askAnatomyGuide = async () => {
    setGuideBusy(true);
    try {
      const res = await invokeAcademyAgentServer({
        data: {
          actorId: props.actorId,
          agentId: "anatomy_guide",
          anatomyId: selected.id,
          prompt: `Explain ${selected.name} functional movement role, coaching cues, and linked exercises.`,
        },
      });
      if (!res.ok) {
        toast.error(res.responseText);
        return;
      }
      setGuideReply({
        text: res.responseText,
        providerMode: res.providerMode,
        modelVersion: res.modelVersion,
        promptVersion: res.promptVersion,
        sources: res.citedSources,
      });
    } finally {
      setGuideBusy(false);
    }
  };

  const visibleInSvg = useMemo(() => {
    return filtered.filter((s) => {
      if (isolateSelected && s.id !== selected.id) return false;
      return s.hotspots.some((h) => h.view === view);
    });
  }, [filtered, isolateSelected, selected.id, view]);

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-card/70 p-3 text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">{ANATOMY_MODEL_METADATA.title}:</span>{" "}
        {ANATOMY_MODEL_METADATA.honestDisclosure}
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left: Interactive 2D SVG Body Diagram */}
        <div className="space-y-3 lg:col-span-5">
          <Panel
            title={`2D Educational Model · ${view === "anterior" ? "Anterior (Front)" : "Posterior (Back)"}`}
            action={
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant={view === "anterior" ? "default" : "outline"}
                  onClick={() => setView("anterior")}
                  className="min-h-9"
                >
                  Anterior
                </Button>
                <Button
                  size="sm"
                  variant={view === "posterior" ? "default" : "outline"}
                  onClick={() => setView("posterior")}
                  className="min-h-9"
                >
                  Posterior
                </Button>
              </div>
            }
          >
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant={isolateSelected ? "default" : "outline"}
                onClick={() => setIsolateSelected((v) => !v)}
                className="min-h-9 gap-1.5 text-xs"
              >
                <Eye className="h-3.5 w-3.5" />
                {isolateSelected ? "Isolated: Showing selected" : "Isolate selected"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setLayer("all");
                  setRegion("all");
                  setIsolateSelected(false);
                  setQuery("");
                }}
                className="min-h-9 gap-1.5 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset view
              </Button>
            </div>

            <div className="relative mx-auto flex max-w-[290px] flex-col items-center rounded-lg border border-border bg-background/80 p-3">
              <svg
                viewBox="0 0 220 380"
                className="h-[360px] w-full select-none"
                role="img"
                aria-label={`Interactive 2D ${view} educational human anatomy diagram`}
              >
                {/* Educational neutral anatomical silhouette */}
                <g fill="rgba(148,163,184,0.12)" stroke="rgba(148,163,184,0.45)" strokeWidth="1.4">
                  {/* Head & Neck */}
                  <ellipse cx="110" cy="36" rx="18" ry="22" />
                  <rect x="102" y="56" width="16" height="16" rx="4" />
                  {/* Torso */}
                  <path d="M72,76 Q110,68 148,76 L154,132 L140,186 L80,186 L66,132 Z" />
                  {/* Pelvis */}
                  <path d="M80,186 L140,186 L148,214 L110,224 L72,214 Z" />
                  {/* Arms */}
                  <path d="M68,80 L48,128 L38,186 L50,192 L62,138 L74,104 Z" />
                  <path d="M152,80 L172,128 L182,186 L170,192 L158,138 L146,104 Z" />
                  {/* Legs */}
                  <path d="M74,214 L106,222 L100,294 L94,356 L78,360 L74,294 Z" />
                  <path d="M146,214 L114,222 L120,294 L126,356 L142,360 L146,294 Z" />
                  {/* Centerline spine/sternum reference */}
                  <line x1="110" y1="74" x2="110" y2="218" strokeDasharray="3 3" strokeOpacity="0.45" />
                </g>

                {/* Interactive hotspots */}
                {visibleInSvg.map((struct) => {
                  const isSel = struct.id === selected.id;
                  const style = LAYER_COLORS[struct.layer];
                  const viewHotspots = struct.hotspots.filter((h) => h.view === view);
                  return viewHotspots.map((hs, idx) => {
                    const coords = hs.bilateralMirrorX ? [hs.x, hs.bilateralMirrorX] : [hs.x];
                    return coords.map((cx, cIdx) => {
                      const key = `${struct.id}-${idx}-${cIdx}`;
                      if (hs.shape === "ellipse") {
                        return (
                          <ellipse
                            key={key}
                            cx={cx}
                            cy={hs.y}
                            rx={hs.rx ?? 12}
                            ry={hs.ry ?? 14}
                            fill={isSel ? style.stroke : style.fill}
                            fillOpacity={isSel ? 0.65 : 0.45}
                            stroke={isSel ? "#ffffff" : style.stroke}
                            strokeWidth={isSel ? 2.5 : 1.4}
                            className="cursor-pointer transition-opacity hover:opacity-95"
                            role="button"
                            tabIndex={0}
                            aria-label={`${struct.name} (${style.label})`}
                            onClick={() => selectStructure(struct.id)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                selectStructure(struct.id);
                              }
                            }}
                          />
                        );
                      }
                      return (
                        <circle
                          key={key}
                          cx={cx}
                          cy={hs.y}
                          r={hs.rx ?? 8}
                          fill={isSel ? style.stroke : style.fill}
                          fillOpacity={isSel ? 0.78 : 0.55}
                          stroke={isSel ? "#ffffff" : style.stroke}
                          strokeWidth={isSel ? 2.5 : 1.5}
                          className="cursor-pointer transition-opacity hover:opacity-95"
                          role="button"
                          tabIndex={0}
                          aria-label={`${struct.name} (${style.label})`}
                          onClick={() => selectStructure(struct.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              selectStructure(struct.id);
                            }
                          }}
                        />
                      );
                    });
                  });
                })}
              </svg>

              <div className="mt-2 flex flex-wrap justify-center gap-3 text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-orange-500" /> Muscles
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-sky-400" /> Joints
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Landmarks
                </span>
              </div>
            </div>
          </Panel>
        </div>

        {/* Right: Search, Layer Filters, Accessible Text List & Structure Detail */}
        <div className="space-y-4 lg:col-span-7">
          <Panel title="Structure Search & Accessible Text Index (20 Structures)">
            <div className="grid gap-2 sm:grid-cols-3">
              <label className="relative sm:col-span-3">
                <span className="sr-only">Search anatomy structures</span>
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search muscle, joint, landmark, or action (e.g. knee, pelvis, squat)…"
                  className="min-h-10 w-full rounded-md border border-border bg-background pl-9 pr-3 text-sm"
                />
              </label>

              <div className="flex flex-wrap gap-1.5 sm:col-span-2">
                {(["all", "muscles", "joints", "landmarks"] as const).map((l) => (
                  <Button
                    key={l}
                    size="sm"
                    variant={layer === l ? "default" : "outline"}
                    onClick={() => setLayer(l)}
                    className="min-h-9 text-xs capitalize"
                  >
                    <Layers className="mr-1 h-3 w-3" />
                    {l}
                  </Button>
                ))}
              </div>

              <select
                aria-label="Filter by body region"
                value={region}
                onChange={(e) => setRegion(e.target.value as AnatomyRegion | "all")}
                className="min-h-9 rounded-md border border-border bg-background px-2.5 text-xs"
              >
                <option value="all">All regions</option>
                <option value="upper_body">Upper body</option>
                <option value="trunk">Trunk / core</option>
                <option value="lower_body">Lower body</option>
              </select>
            </div>

            <div className="mt-3 grid max-h-44 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
              {filtered.map((s) => {
                const active = s.id === selected.id;
                const badge = LAYER_COLORS[s.layer];
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handlePickFromList(s.id)}
                    className={`flex min-h-10 items-center justify-between rounded-md border px-2.5 py-1.5 text-left text-xs transition ${
                      active
                        ? "border-primary bg-primary/15 text-foreground"
                        : "border-border bg-background/60 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                    }`}
                  >
                    <span className="truncate font-medium">{s.name}</span>
                    <span className={`ml-2 shrink-0 rounded border px-1.5 py-0.5 text-[10px] ${badge.badge}`}>
                      {badge.label}
                    </span>
                  </button>
                );
              })}
              {filtered.length === 0 ? (
                <p className="col-span-2 py-3 text-center text-xs text-muted-foreground">
                  No anatomy structures match your current search/filter.
                </p>
              ) : null}
            </div>
          </Panel>

          <Panel
            title={selected.name}
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => void askAnatomyGuide()}
                disabled={guideBusy}
                className="min-h-9 gap-1.5 text-xs"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {guideBusy ? "Consulting Guide…" : "Ask Anatomy Guide"}
              </Button>
            }
          >
            <div className="space-y-3 text-sm">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="font-mono text-foreground">{selected.latinOrClinicalName}</span>
                <span>·</span>
                <span className="capitalize">{selected.region.replace("_", " ")}</span>
                <span>·</span>
                <span className={`rounded border px-1.5 py-0.5 ${LAYER_COLORS[selected.layer].badge}`}>
                  {LAYER_COLORS[selected.layer].label}
                </span>
              </div>

              <p className="text-muted-foreground">{selected.summary}</p>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-md border border-border bg-background/60 p-2.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Primary Joint Actions
                  </div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
                    {selected.primaryActions.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-md border border-border bg-background/60 p-2.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Coaching Cue & Common Observation
                  </div>
                  <p className="mt-1 text-xs text-foreground">{selected.coachingExplanation}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    <span className="font-medium text-amber-300">Watch for:</span> {selected.commonObservation}
                  </p>
                </div>
              </div>

              {/* Linked Exercises (connecting anatomy to real catalog & truthful human coach status) */}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Linked Exercises ({relatedExercises.length})
                </div>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {relatedExercises.map((ex) => {
                    const motion = resolveCoachMotionAsset({ coachId: humanCoachId, exerciseId: ex.id });
                    const hasVideo = motion.available && Boolean(motion.asset);
                    return (
                      <AreaLink
                        key={ex.id}
                        to="/train"
                        tab="exercises"
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs hover:border-primary/50"
                      >
                        <span className="font-medium text-foreground">{ex.name}</span>
                        <span className="text-[10px] text-muted-foreground">
                          {hasVideo ? "· Coach clip ready" : "· Reference card"}
                        </span>
                      </AreaLink>
                    );
                  })}
                </div>
              </div>

              {/* Linked Lessons */}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Linked Foundation Lessons
                </div>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {selected.relatedLessonIds.map((lid) => {
                    const lesson = ACADEMY_LESSON_BY_ID.get(lid);
                    if (!lesson) return null;
                    return (
                      <Button
                        key={lid}
                        size="sm"
                        variant="outline"
                        onClick={() => props.onOpenLesson?.(lid)}
                        className="min-h-9 gap-1.5 text-xs"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        M{lesson.moduleNumber}·L{lesson.lessonNumber}: {lesson.title}
                      </Button>
                    );
                  })}
                </div>
              </div>

              {guideReply ? (
                <div className="rounded-md border border-primary/30 bg-primary/5 p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-foreground">
                    <span>Anatomy Guide Explanation (Draft Study Aid)</span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {guideReply.providerMode === "gemini_server" ? "Gemini Server" : "Local Reviewed-Source Mode"} ·{" "}
                      {guideReply.modelVersion} · {guideReply.promptVersion}
                    </span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-foreground/90">{guideReply.text}</p>
                  <p className="mt-1.5 text-[11px] text-muted-foreground">
                    Sources: {guideReply.sources.join(" · ")}
                  </p>
                </div>
              ) : null}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
