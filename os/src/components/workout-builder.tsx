import { ArrowDown, ArrowRightLeft, ArrowUp, Copy, Dumbbell, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Field, Panel, Select } from "@/components/engine";
import { Button } from "@/components/ui/button";
import {
  findEquipmentSubstitutions,
  getFullExerciseCatalog,
  isExerciseCompatibleWithEquipment,
} from "@/lib/exercise-catalog";
import { useForge } from "@/lib/store";
import type { BlockStructure, EquipmentKey, MuscleGroup, WorkoutBlock } from "@/lib/types";

const BLOCK_STRUCTURES: { id: BlockStructure; label: string }[] = [
  { id: "straight", label: "Straight sets" },
  { id: "warmup", label: "Warm-up" },
  { id: "superset", label: "Superset" },
  { id: "giant_set", label: "Giant set" },
  { id: "circuit", label: "Circuit" },
  { id: "hiit", label: "HIIT interval" },
  { id: "tabata", label: "Tabata (20/10)" },
  { id: "emom", label: "EMOM" },
  { id: "amrap", label: "AMRAP" },
  { id: "mobility", label: "Mobility / Flow" },
  { id: "timed", label: "Timed hold" },
  { id: "cooldown", label: "Cool-down" },
];

const SET_TYPES: { id: NonNullable<WorkoutBlock["setType"]>; label: string }[] = [
  { id: "standard", label: "Standard" },
  { id: "warmup", label: "Warm-up" },
  { id: "working", label: "Working" },
  { id: "top", label: "Top set" },
  { id: "backoff", label: "Back-off" },
  { id: "drop", label: "Drop set" },
  { id: "amrap", label: "AMRAP" },
  { id: "timed", label: "Timed" },
  { id: "isometric", label: "Isometric" },
];

export function WorkoutBuilderPanel({ onActivated }: { onActivated?: () => void }) {
  const customExercises = useForge((s) => s.customExercises ?? []);
  const workoutPlans = useForge((s) => s.workoutPlans);
  const equipment = useForge((s) => s.equipment);
  const equipmentProfiles = useForge((s) => s.equipmentProfiles ?? []);
  const activeProfileId = useForge((s) => s.activeEquipmentProfileId);
  const addCustomExercise = useForge((s) => s.addCustomExercise);
  const savePlan = useForge((s) => s.savePlan);
  const updatePlan = useForge((s) => s.updatePlan);
  const duplicatePlan = useForge((s) => s.duplicatePlan);
  const activatePlan = useForge((s) => s.activatePlan);

  const fullCatalog = useMemo(() => getFullExerciseCatalog(customExercises), [customExercises]);
  const catalogById = useMemo(() => new Map(fullCatalog.map((e) => [e.id, e])), [fullCatalog]);
  const activeProfile = equipmentProfiles.find((p) => p.id === activeProfileId);

  const [editingPlanId, setEditingPlanId] = useState<string>("");
  const [title, setTitle] = useState("Custom Strength & Conditioning");
  const [focus, setFocus] = useState("Full body");
  const [minutes, setMinutes] = useState(35);
  const [exFilter, setExFilter] = useState("");
  const [blocks, setBlocks] = useState<WorkoutBlock[]>([
    {
      exerciseId: "goblet-squat",
      sets: 3,
      reps: 10,
      restSec: 60,
      setStyle: "normal",
      blockStructure: "straight",
      setType: "working",
      rpeTarget: 8,
    },
    {
      exerciseId: "pushup",
      sets: 3,
      reps: 12,
      restSec: 45,
      setStyle: "superset",
      blockStructure: "superset",
      setType: "working",
      rpeTarget: 8,
    },
  ]);

  // Custom Exercise Creator state
  const [exName, setExName] = useState("");
  const [exMuscle, setExMuscle] = useState<MuscleGroup>("legs");
  const [exEquip, setExEquip] = useState<EquipmentKey>("bodyweight");
  const [exCue, setExCue] = useState("");

  const filteredExercises = useMemo(() => {
    const q = exFilter.trim().toLowerCase();
    if (!q) return fullCatalog;
    return fullCatalog.filter(
      (ex) =>
        ex.name.toLowerCase().includes(q) ||
        ex.category.toLowerCase().includes(q) ||
        ex.muscles.some((m) => m.includes(q)),
    );
  }, [fullCatalog, exFilter]);

  const incompatibleBlocks = useMemo(() => {
    return blocks
      .map((block, index) => {
        const ex = catalogById.get(block.exerciseId);
        if (!ex || isExerciseCompatibleWithEquipment(ex, equipment)) return null;
        const subs = findEquipmentSubstitutions(ex.id, equipment, fullCatalog, 2);
        return { index, block, ex, subs };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [blocks, catalogById, equipment, fullCatalog]);

  const loadPlanForEdit = (planId: string) => {
    setEditingPlanId(planId);
    if (!planId) return;
    const found = workoutPlans.find((p) => p.id === planId);
    if (!found) return;
    setTitle(found.title);
    setFocus(found.focus);
    setMinutes(found.minutes);
    setBlocks(found.blocks.map((b) => ({ ...b })));
    toast.success(`Loaded "${found.title}" into builder. Edits will never mutate completed workout logs.`);
  };

  const addBlock = () => {
    const firstId = filteredExercises[0]?.id ?? "goblet-squat";
    setBlocks((prev) => [
      ...prev,
      {
        exerciseId: firstId,
        sets: 3,
        reps: 10,
        restSec: 45,
        setStyle: "normal",
        blockStructure: "straight",
        setType: "working",
        rpeTarget: 7.5,
      },
    ]);
  };

  const updateBlock = (idx: number, patch: Partial<WorkoutBlock>) => {
    setBlocks((prev) => prev.map((b, i) => (i === idx ? { ...b, ...patch } : b)));
  };

  const moveBlock = (idx: number, delta: -1 | 1) => {
    setBlocks((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const duplicateBlock = (idx: number) => {
    setBlocks((prev) => {
      const copy = [...prev];
      copy.splice(idx + 1, 0, { ...prev[idx] });
      return copy;
    });
  };

  const removeBlock = (idx: number) => {
    setBlocks((prev) => prev.filter((_, i) => i !== idx));
  };

  const createExercise = () => {
    const clean = exName.trim();
    if (!clean) {
      toast.error("Enter an exercise name.");
      return;
    }
    const id = addCustomExercise({
      name: clean,
      muscles: [exMuscle],
      pattern:
        exMuscle === "chest" || exMuscle === "shoulders"
          ? "push"
          : exMuscle === "back"
            ? "pull"
            : exMuscle === "core"
              ? "core"
              : "squat",
      equipment: [exEquip],
      level: 1,
      impact: "low",
      cues: [exCue.trim() || "Move through a controlled range of motion", "Exhale through exertion"],
    });
    setBlocks((prev) => [
      ...prev,
      {
        exerciseId: id,
        sets: 3,
        reps: 10,
        restSec: 45,
        setStyle: "normal",
        blockStructure: "straight",
        setType: "working",
        rpeTarget: 7.5,
      },
    ]);
    setExName("");
    setExCue("");
    toast.success(`Private custom exercise "${clean}" created and added to builder.`);
  };

  const handleSave = (activate: boolean) => {
    if (!title.trim() || blocks.length === 0) {
      toast.error("Add a plan title and at least one exercise block.");
      return;
    }
    let id = editingPlanId;
    if (editingPlanId) {
      updatePlan(editingPlanId, {
        title: title.trim(),
        focus,
        minutes: Math.max(5, minutes),
        blocks,
      });
    } else {
      id = savePlan({
        title: title.trim(),
        focus,
        minutes: Math.max(5, minutes),
        level: "intermediate",
        blocks,
        status: "draft",
        source: "manual",
      });
    }
    if (activate && id) {
      activatePlan(id);
      toast.success(`"${title.trim()}" activated! Completed historical sessions remain untouched.`);
      onActivated?.();
    } else {
      toast.success(editingPlanId ? `Updated template "${title.trim()}".` : `"${title.trim()}" saved as draft.`);
    }
  };

  return (
    <div className="space-y-4">
      <Panel
        title="Advanced workout builder"
        action={
          <span className="font-mono text-[0.625rem] text-muted-foreground">
            {fullCatalog.length} exercises · {activeProfile?.name ?? "Custom gear"}
          </span>
        }
      >
        <p className="mb-3 text-xs text-muted-foreground">
          Compose structured blocks (straight, warm-up, superset, giant set, circuit, HIIT, Tabata, EMOM, AMRAP, cool-down), reorder or duplicate blocks, and swap incompatible gear without mutating past logs.
        </p>

        {/* Load / Edit / Duplicate Existing Plan */}
        <div className="mb-3 flex flex-wrap items-end gap-2.5 rounded-md border border-border bg-background/50 p-3">
          <Field label="Edit existing saved template (optional)" className="min-w-[220px] flex-1">
            <Select value={editingPlanId} onChange={(e) => loadPlanForEdit(e.target.value)}>
              <option value="">— Create new workout template —</option>
              {workoutPlans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.blocks.length} blocks · {p.status})
                </option>
              ))}
            </Select>
          </Field>
          {editingPlanId ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                const copyId = duplicatePlan(editingPlanId);
                if (copyId) {
                  setEditingPlanId(copyId);
                  toast.success("Duplicated template into a new draft.");
                }
              }}
            >
              <Copy className="mr-1.5 size-3.5" />
              Duplicate template
            </Button>
          ) : null}
        </div>

        {/* Equipment-Aware Substitution Preview */}
        {incompatibleBlocks.length > 0 ? (
          <div className="mb-4 rounded-md border border-warn/40 bg-warn/10 p-3">
            <div className="flex items-center gap-1.5 font-mono text-[0.6875rem] uppercase tracking-wider text-warn">
              <ArrowRightLeft className="size-3.5" />
              Equipment compatibility check ({incompatibleBlocks.length} exercise{incompatibleBlocks.length > 1 ? "s" : ""} outside {activeProfile?.name ?? "your gear"})
            </div>
            <div className="mt-2 space-y-2">
              {incompatibleBlocks.map(({ index, ex, subs }) => (
                <div key={index} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-foreground">
                    Block {index + 1}: <strong>{ex.name}</strong> requires {ex.equipment.join(", ")}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {subs.map((sub) => (
                      <Button
                        key={sub.replacement.id}
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          updateBlock(index, { exerciseId: sub.replacement.id });
                          toast.success(`Swapped ${ex.name} → ${sub.replacement.name}.`);
                        }}
                      >
                        Swap → {sub.replacement.name}
                      </Button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Workout title">
            <input className="engine-select" value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label="Focus">
            <Select value={focus} onChange={(e) => setFocus(e.target.value)}>
              <option value="Full body">Full body</option>
              <option value="Upper body">Upper body</option>
              <option value="Lower body">Lower body</option>
              <option value="Core & mobility">Core & mobility</option>
              <option value="HIIT circuit">HIIT circuit</option>
              <option value="Strength & hypertrophy">Strength & hypertrophy</option>
            </Select>
          </Field>
          <Field label="Target minutes">
            <input
              type="number"
              min={5}
              max={150}
              className="engine-select font-mono"
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value) || 30)}
            />
          </Field>
        </div>

        {/* Filter for 122+ Exercise Selector */}
        <div className="mt-3 relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            className="engine-select !pl-8 text-xs"
            placeholder={`Filter ${fullCatalog.length} exercises in dropdowns by name, category, or muscle…`}
            value={exFilter}
            onChange={(e) => setExFilter(e.target.value)}
            aria-label="Filter exercise dropdowns"
          />
        </div>

        <div className="mt-3 space-y-2.5">
          {blocks.map((block, idx) => {
            const isTimed = Boolean(block.seconds && !block.reps);
            const selectedEx = catalogById.get(block.exerciseId);
            const options = filteredExercises.some((e) => e.id === block.exerciseId)
              ? filteredExercises
              : selectedEx
                ? [selectedEx, ...filteredExercises]
                : filteredExercises;

            return (
              <div key={idx} className="rounded-md border border-border bg-background/60 p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[0.6875rem] uppercase tracking-wider text-primary">
                    Block {idx + 1} · {block.blockStructure ?? block.setStyle ?? "straight"}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveBlock(idx, -1)}
                      aria-label={`Move block ${idx + 1} up`}
                      className="grid size-7 place-items-center rounded-sm border border-border text-muted-foreground hover:text-foreground disabled:opacity-35"
                    >
                      <ArrowUp className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === blocks.length - 1}
                      onClick={() => moveBlock(idx, 1)}
                      aria-label={`Move block ${idx + 1} down`}
                      className="grid size-7 place-items-center rounded-sm border border-border text-muted-foreground hover:text-foreground disabled:opacity-35"
                    >
                      <ArrowDown className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateBlock(idx)}
                      aria-label={`Duplicate block ${idx + 1}`}
                      className="grid size-7 place-items-center rounded-sm border border-border text-muted-foreground hover:text-foreground"
                    >
                      <Copy className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeBlock(idx)}
                      aria-label={`Remove exercise block ${idx + 1}`}
                      className="grid size-7 place-items-center rounded-sm border border-border text-muted-foreground hover:border-destructive hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[1.7fr_repeat(5,1fr)]">
                  <Field label="Exercise">
                    <Select
                      value={block.exerciseId}
                      onChange={(e) => updateBlock(idx, { exerciseId: e.target.value })}
                    >
                      {options.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          {ex.name} ({ex.category})
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Structure">
                    <Select
                      value={block.blockStructure ?? "straight"}
                      onChange={(e) => {
                        const val = e.target.value as BlockStructure;
                        const mappedStyle: WorkoutBlock["setStyle"] =
                          val === "warmup" ? "warmup" : val === "superset" || val === "giant_set" ? "superset" : "normal";
                        updateBlock(idx, { blockStructure: val, setStyle: mappedStyle });
                      }}
                    >
                      {BLOCK_STRUCTURES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Set type">
                    <Select
                      value={block.setType ?? "working"}
                      onChange={(e) => updateBlock(idx, { setType: e.target.value as WorkoutBlock["setType"] })}
                    >
                      {SET_TYPES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Sets">
                    <input
                      type="number"
                      min={1}
                      max={12}
                      className="engine-select font-mono"
                      value={block.sets}
                      onChange={(e) => updateBlock(idx, { sets: Math.max(1, Number(e.target.value) || 1) })}
                    />
                  </Field>
                  <Field label={isTimed ? "Seconds" : "Reps"}>
                    <input
                      type="number"
                      min={1}
                      max={300}
                      className="engine-select font-mono"
                      value={isTimed ? (block.seconds ?? 30) : (block.reps ?? 10)}
                      onChange={(e) => {
                        const val = Math.max(1, Number(e.target.value) || 10);
                        updateBlock(idx, isTimed ? { seconds: val, reps: undefined } : { reps: val, seconds: undefined });
                      }}
                    />
                  </Field>
                  <Field label="Rest (sec)">
                    <input
                      type="number"
                      min={0}
                      max={300}
                      step={5}
                      className="engine-select font-mono"
                      value={block.restSec}
                      onChange={(e) => updateBlock(idx, { restSec: Math.max(0, Number(e.target.value) || 0) })}
                    />
                  </Field>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={isTimed}
                      onChange={(e) =>
                        updateBlock(
                          idx,
                          e.target.checked ? { seconds: block.seconds ?? 40, reps: undefined } : { reps: block.reps ?? 10, seconds: undefined },
                        )
                      }
                    />
                    Timed interval / hold
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={Boolean(block.unilateral)}
                      onChange={(e) => updateBlock(idx, { unilateral: e.target.checked })}
                    />
                    Unilateral (L/R)
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <span>Target RPE:</span>
                    <select
                      className="rounded-sm border border-border bg-card px-1.5 py-0.5 font-mono text-xs text-foreground"
                      value={String(block.rpeTarget ?? 8)}
                      onChange={(e) => updateBlock(idx, { rpeTarget: Number(e.target.value) })}
                    >
                      {[5, 6, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={addBlock}>
            <Plus className="mr-1.5 size-3.5" />
            Add exercise block
          </Button>
          <Button type="button" size="sm" onClick={() => handleSave(true)}>
            <Dumbbell className="mr-1.5 size-3.5" />
            {editingPlanId ? "Update & Activate Plan" : "Save & Activate Plan"}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => handleSave(false)}>
            {editingPlanId ? "Save Template Changes" : "Save as Draft"}
          </Button>
        </div>
      </Panel>

      <Panel title={`Create private custom exercise (${customExercises.length} saved)`}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Exercise name">
            <input
              className="engine-select"
              placeholder="e.g. Tempo Landmine Press"
              value={exName}
              onChange={(e) => setExName(e.target.value)}
            />
          </Field>
          <Field label="Primary muscle">
            <Select value={exMuscle} onChange={(e) => setExMuscle(e.target.value as MuscleGroup)}>
              {(["chest", "back", "shoulders", "arms", "core", "glutes", "legs", "full"] as MuscleGroup[]).map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Equipment">
            <Select value={exEquip} onChange={(e) => setExEquip(e.target.value as EquipmentKey)}>
              <option value="bodyweight">Bodyweight</option>
              <option value="dumbbells">Dumbbells</option>
              <option value="bands">Resistance bands</option>
              <option value="chair">Chair / bench</option>
              <option value="pullupBar">Pull-up bar</option>
              <option value="kettlebell">Kettlebell</option>
            </Select>
          </Field>
          <Field label="Form cue">
            <input
              className="engine-select"
              placeholder="Keep ribs stacked & drive smoothly"
              value={exCue}
              onChange={(e) => setExCue(e.target.value)}
            />
          </Field>
        </div>
        <Button type="button" size="sm" variant="outline" className="mt-3" onClick={createExercise}>
          <Plus className="mr-1.5 size-3.5" />
          Add private custom exercise
        </Button>
      </Panel>
    </div>
  );
}
