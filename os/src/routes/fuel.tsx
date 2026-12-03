import { createFileRoute } from "@tanstack/react-router";
import { Camera, CameraOff, Plus, RefreshCw, Sparkles, Trash2, Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { EmptyState, Field, PageHeader, Panel, Select, SourceNote, StatusBadge, TabBar } from "@/components/engine";
import { RadialRing } from "@/components/macro-ring";
import {
  MealPhotoRecognitionReview,
  MealPlannerRecipesPantryPanel,
  VerifiedFoodAndNlpLogger,
} from "@/components/nutrition-os-panels";
import { Button } from "@/components/ui/button";
import { extractGroceries, planMeals, templateMealsFromIngredients } from "@/lib/ai";
import { calculateTDEE, dailyMacroTotals } from "@/lib/analytics";
import { FUEL_TABS, parseTabSearch } from "@/lib/nav";
import { useForge } from "@/lib/store";
import { DIET_LABELS, MEAL_SLOT_LABELS } from "@/lib/types";
import type { DietKind, Ingredient, Meal, MealSlot } from "@/lib/types";
import { cn, fmtDate } from "@/lib/utils";

export const Route = createFileRoute("/fuel")({
  validateSearch: parseTabSearch,
  component: Fuel,
});

function Fuel() {
  const { tab: initialTab } = Route.useSearch();
  const [tab, setTab] = useState(initialTab ?? "today");

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  return (
    <div>
      <PageHeader
        kicker="Fuel & Nutrition OS"
        title="Verified nutrition, food camera & meal planner"
        detail="Natural-language & barcode logging against USDA/OFF references, live grocery & meal photo review, recipes, pantry, and consolidated shopping lists."
      />
      <TabBar tabs={[...FUEL_TABS]} value={tab} onChange={setTab} />
      {tab === "today" ? (
        <TodayMeals onOpenCamera={() => setTab("groceries")} />
      ) : tab === "groceries" ? (
        <GroceryScans onMenuGenerated={() => setTab("today")} />
      ) : tab === "planner" ? (
        <MealPlannerRecipesPantryPanel />
      ) : (
        <Prefs />
      )}
    </div>
  );
}

const QUICK_FOODS: readonly {
  name: string;
  slot: MealSlot;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}[] = [
  { name: "Whey protein shake", slot: "snack", calories: 140, proteinG: 28, carbsG: 4, fatG: 2 },
  { name: "Salmon & sweet potato", slot: "dinner", calories: 580, proteinG: 44, carbsG: 52, fatG: 20 },
  { name: "Spinach & 3-egg scramble", slot: "dinner", calories: 390, proteinG: 28, carbsG: 12, fatG: 24 },
  { name: "Cottage cheese & berries", slot: "snack", calories: 220, proteinG: 24, carbsG: 18, fatG: 5 },
];

function MealCard({ meal, onLog }: { meal: Meal; onLog: () => void }) {
  return (
    <div className="engine-card flex flex-col justify-between p-4">
      <div>
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold">{meal.name}</h3>
          {meal.calories ? (
            <span className="font-mono text-xs tabular-nums text-muted-foreground">{meal.calories} kcal</span>
          ) : null}
        </div>
        <div className="mt-1 text-xs text-muted-foreground">{meal.ingredients.join(", ")}</div>
        <div className="mt-2 flex items-center gap-2 font-mono text-[0.625rem] text-muted-foreground">
          <span>{meal.prepMin} min</span>
          {meal.proteinG ? <span>· {meal.proteinG}g protein</span> : null}
          {meal.tags.includes("template") ? <StatusBadge status="template" tone="warn" /> : null}
        </div>
      </div>
      <div className="mt-3 pt-2 border-t border-border">
        <Button type="button" size="sm" variant="outline" onClick={onLog} className="w-full">
          <Plus className="mr-1 size-3.5" />
          Log to today's macros
        </Button>
      </div>
    </div>
  );
}

function TodayMeals({ onOpenCamera }: { onOpenCamera: () => void }) {
  const state = useForge();
  const saveMealPlan = useForge((s) => s.saveMealPlan);
  const logFood = useForge((s) => s.logFood);
  const deleteFood = useForge((s) => s.deleteFood);

  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [slot, setSlot] = useState<MealSlot>("dinner");
  const [calories, setCalories] = useState("");
  const [proteinG, setProteinG] = useState("");
  const [carbsG, setCarbsG] = useState("");
  const [fatG, setFatG] = useState("");

  const today = new Date().toISOString().slice(0, 10);
  const plan = state.mealPlans.find((m) => m.date.slice(0, 10) === today) ?? state.mealPlans[0];
  const latestScan = state.groceryScans[0];

  const adaptive = calculateTDEE(state.profile, state.occupation);
  const calTarget = state.dietary.calorieTarget ?? adaptive.calories;
  const protTarget = state.dietary.proteinTargetG ?? adaptive.proteinG;
  const todaysEntries = (state.foodLog ?? []).filter((f) => f.date.slice(0, 10) === today);
  const totals = dailyMacroTotals(state.foodLog ?? [], today);
  const calRemaining = Math.max(0, calTarget - totals.calories);

  const submitFood = () => {
    const trimmed = name.trim();
    const cal = Number(calories);
    if (!trimmed || !cal || cal <= 0) {
      toast.error("Enter a food name and calories.");
      return;
    }
    logFood({
      date: new Date().toISOString(),
      name: trimmed,
      slot,
      calories: Math.round(cal),
      proteinG: Math.max(0, Math.round(Number(proteinG) || 0)),
      carbsG: Math.max(0, Math.round(Number(carbsG) || 0)),
      fatG: Math.max(0, Math.round(Number(fatG) || 0)),
    });
    setName("");
    setCalories("");
    setProteinG("");
    setCarbsG("");
    setFatG("");
    toast.success(`Logged ${trimmed}.`);
  };

  const logFromMeal = (meal: Meal) => {
    const estCal = meal.calories ?? 500;
    const estProt = meal.proteinG ?? 32;
    const estFat = Math.round((estCal * 0.28) / 9);
    const estCarb = Math.max(10, Math.round((estCal - estProt * 4 - estFat * 9) / 4));
    const inferredSlot: MealSlot = meal.tags.includes("breakfast")
      ? "breakfast"
      : meal.tags.includes("lunch")
        ? "lunch"
        : meal.tags.includes("dinner")
          ? "dinner"
          : "snack";
    logFood({
      date: new Date().toISOString(),
      name: meal.name,
      slot: inferredSlot,
      calories: estCal,
      proteinG: estProt,
      carbsG: estCarb,
      fatG: estFat,
    });
    toast.success(`Logged "${meal.name}" (+${estCal} kcal).`);
  };

  const generateFromScan = async () => {
    if (!latestScan) {
      toast.error("Scan some groceries first.");
      return;
    }
    setBusy(true);
    try {
      const res = await planMeals({
        data: {
          ingredients: latestScan.ingredients.map((i) => (i.qty ? `${i.name} (${i.qty})` : i.name)),
          diet: state.dietary.diet,
          allergies: state.dietary.allergies,
          calorieTarget: calTarget,
        },
      });
      const meals: Meal[] = res.ok
        ? (res as { ok: true; meals: Meal[] }).meals
        : templateMealsFromIngredients(
            latestScan.ingredients.map((i) => i.name),
            state.dietary.diet,
          );
      if (!res.ok) toast.error(`AI unavailable (${res.error}). Template meals used — clearly labeled.`);
      saveMealPlan({
        date: new Date().toISOString(),
        meals,
        source: res.ok ? "ai" : "template",
        groceryScanId: latestScan.id,
      });
      toast.success("Today's meals planned.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Adaptive TDEE & Daily Macro Rings */}
      <Panel
        title="Today's calories & macros"
        action={
          <span className="font-mono text-[0.6875rem] tabular-nums text-muted-foreground">
            BMR {adaptive.bmr} · TDEE {adaptive.tdee} kcal
          </span>
        }
      >
        <div className="grid items-center gap-6 md:grid-cols-[auto_1fr]">
          <div className="flex items-center gap-4">
            <RadialRing
              value={totals.calories}
              max={calTarget}
              size={104}
              strokeWidth={8}
              color={totals.calories > calTarget * 1.1 ? "#e36d6d" : "#F7B32B"}
              label={String(totals.calories)}
              sublabel="KCAL"
            />
            <div className="space-y-1">
              <div className="engine-kicker">Remaining</div>
              <div className="font-mono text-2xl font-semibold tabular-nums text-foreground">
                {calRemaining} <span className="text-xs font-normal text-muted-foreground">kcal</span>
              </div>
              <div className="font-mono text-xs tabular-nums text-muted-foreground">
                Target {calTarget} kcal / day
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { label: "Protein", val: totals.proteinG, target: protTarget, color: "bg-primary" },
              { label: "Carbs", val: totals.carbsG, target: adaptive.carbsG, color: "bg-info" },
              { label: "Fat", val: totals.fatG, target: adaptive.fatG, color: "bg-ok" },
            ].map((macro) => {
              const pct = Math.min(100, Math.round((macro.val / Math.max(1, macro.target)) * 100));
              return (
                <div key={macro.label} className="rounded-md border border-border bg-background/60 p-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-medium text-muted-foreground">{macro.label}</span>
                    <span className="font-mono text-xs tabular-nums text-foreground">{pct}%</span>
                  </div>
                  <div className="mt-1 font-mono text-lg font-semibold tabular-nums">
                    {macro.val}g{" "}
                    <span className="text-xs font-normal text-muted-foreground">/ {macro.target}g</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#222a31]">
                    <div className={cn("h-full rounded-full", macro.color)} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Panel>

      {/* Quick-log food & Today's Diary */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Quick-log food">
          <div className="mb-3 flex flex-wrap gap-1.5">
            {QUICK_FOODS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => {
                  logFood({ date: new Date().toISOString(), ...preset });
                  toast.success(`Logged ${preset.name}.`);
                }}
                className="min-h-[36px] rounded-sm border border-border bg-background px-2.5 py-1 text-xs text-foreground transition-colors hover:border-primary/50"
              >
                + {preset.name} <span className="font-mono text-[0.6875rem] text-muted-foreground">({preset.calories} kcal · {preset.proteinG}g P)</span>
              </button>
            ))}
          </div>

          <div className="grid gap-2.5 border-t border-border pt-3 sm:grid-cols-2">
            <Field label="Food / meal name">
              <input
                className="engine-select"
                placeholder="e.g. Turkey wrap"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field label="Meal slot">
              <Select value={slot} onChange={(e) => setSlot(e.target.value as MealSlot)}>
                {(Object.keys(MEAL_SLOT_LABELS) as MealSlot[]).map((s) => (
                  <option key={s} value={s}>{MEAL_SLOT_LABELS[s]}</option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Field label="Calories">
              <input
                type="number"
                min={0}
                className="engine-select font-mono tabular-nums"
                placeholder="450"
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
              />
            </Field>
            <Field label="Protein (g)">
              <input
                type="number"
                min={0}
                className="engine-select font-mono tabular-nums"
                placeholder="35"
                value={proteinG}
                onChange={(e) => setProteinG(e.target.value)}
              />
            </Field>
            <Field label="Carbs (g)">
              <input
                type="number"
                min={0}
                className="engine-select font-mono tabular-nums"
                placeholder="45"
                value={carbsG}
                onChange={(e) => setCarbsG(e.target.value)}
              />
            </Field>
            <Field label="Fat (g)">
              <input
                type="number"
                min={0}
                className="engine-select font-mono tabular-nums"
                placeholder="14"
                value={fatG}
                onChange={(e) => setFatG(e.target.value)}
              />
            </Field>
          </div>
          <Button type="button" size="sm" className="mt-3" onClick={submitFood}>
            Add to food diary
          </Button>
        </Panel>

        <Panel
          title={`Food diary (${todaysEntries.length})`}
          action={
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              {totals.calories} kcal · {totals.proteinG}g P
            </span>
          }
        >
          {todaysEntries.length === 0 ? (
            <EmptyState
              title="Nothing logged yet today"
              detail="Tap a quick preset or log one of your grocery meals below."
            />
          ) : (
            <ul className="divide-y divide-border">
              {todaysEntries.map((entry) => (
                <li key={entry.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{entry.name}</div>
                    <div className="font-mono text-[0.6875rem] tabular-nums text-muted-foreground">
                      {MEAL_SLOT_LABELS[entry.slot]} · {entry.proteinG}g P · {entry.carbsG}g C · {entry.fatG}g F
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-xs font-semibold tabular-nums">{entry.calories} kcal</span>
                    <button
                      type="button"
                      aria-label={`Delete ${entry.name}`}
                      onClick={() => {
                        deleteFood(entry.id);
                        toast.success(`Removed ${entry.name}.`);
                      }}
                      className="grid size-8 place-items-center rounded-sm text-muted-foreground hover:bg-secondary hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* Grocery-based meal plan suggestions */}
      <Panel
        title="Meals from your grocery haul"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {plan ? <SourceNote source={plan.source} /> : null}
            <Button size="sm" variant="outline" onClick={onOpenCamera}>
              <Camera className="mr-1.5 size-3.5 text-primary" />
              Food camera
            </Button>
            <Button size="sm" variant="outline" onClick={() => void generateFromScan()} disabled={busy || !latestScan}>
              {busy ? "Planning…" : "Generate menu"}
            </Button>
          </div>
        }
      >
        {plan ? (
          <div className="grid gap-3 md:grid-cols-3">
            {plan.meals.map((m, i) => (
              <MealCard key={i} meal={m} onLog={() => logFromMeal(m)} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No grocery menu generated"
            detail={
              latestScan
                ? `Generate meals from your ${fmtDate(latestScan.scannedAt)} grocery haul.`
                : "Open the Food Camera to photograph your fridge or groceries and build today's menu."
            }
          />
        )}
      </Panel>

      {/* Prompt 05 Unified Nutrition OS: NLP/Voice Logger, USDA/OFF Catalog, Barcode, Hydration & Energy */}
      <VerifiedFoodAndNlpLogger />
    </div>
  );
}

function GroceryScans({ onMenuGenerated }: { onMenuGenerated: () => void }) {
  const state = useForge();
  const addGroceryScan = useForge((s) => s.addGroceryScan);
  const saveMealPlan = useForge((s) => s.saveMealPlan);
  const fileRef = useRef<HTMLInputElement>(null);
  const mobileCameraRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraOn, setCameraOn] = useState(false);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [busy, setBusy] = useState(false);
  const [buildingMenu, setBuildingMenu] = useState(false);
  const [visionNote, setVisionNote] = useState<string | null>(null);
  const [manual, setManual] = useState("");

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOn(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const startLiveCamera = async (nextFacing: "environment" | "user" = facing) => {
    setCameraError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError("Live browser camera is unavailable on this device. Use Take Photo or Upload Photo below.");
      return;
    }
    stopCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setFacing(nextFacing);
      setCameraOn(true);
      setPreview(null);
      requestAnimationFrame(() => {
        if (videoRef.current && streamRef.current) {
          videoRef.current.srcObject = streamRef.current;
          void videoRef.current.play().catch(() => {});
        }
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Camera permission denied";
      setCameraError(`Could not open live camera (${msg}). You can still use Take Photo or Upload Photo.`);
    }
  };

  const snapPhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      toast.error("Camera preview is still warming up.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
    stopCamera();
    setPreview(dataUrl);
    setIngredients([]);
    setVisionNote("Photo captured. Tap Extract ingredients with AI or add items below.");
  };

  const onFile = (f: File | undefined) => {
    if (!f) return;
    stopCamera();
    const reader = new FileReader();
    reader.onload = () => {
      setPreview(String(reader.result));
      setIngredients([]);
      setVisionNote("Photo loaded. Tap Extract ingredients with AI or add items below.");
    };
    reader.readAsDataURL(f);
  };

  const extract = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      const res = await extractGroceries({ data: { imageDataUrl: preview } });
      if (!res.ok) {
        setVisionNote(`Vision unavailable (${res.error}). Type ingredients manually below to build your menu.`);
        return;
      }
      const list = (res as { ok: true; ingredients: { name: string; qty?: string }[] }).ingredients;
      setIngredients(list.map((i) => ({ name: i.name, qty: i.qty })));
      setVisionNote(`Vision read ${list.length} ingredients. Edit if needed, then tap Save & generate food menu.`);
    } finally {
      setBusy(false);
    }
  };

  const addManual = () => {
    const names = manual.split(",").map((s) => s.trim()).filter(Boolean);
    if (!names.length) return;
    setIngredients((prev) => [...prev, ...names.map((name) => ({ name }))]);
    setManual("");
  };

  const buildMenuFromIngredients = async (ingList: Ingredient[], scanId: string) => {
    setBuildingMenu(true);
    try {
      const adaptive = calculateTDEE(state.profile, state.occupation);
      const calTarget = state.dietary.calorieTarget ?? adaptive.calories;
      const res = await planMeals({
        data: {
          ingredients: ingList.map((i) => (i.qty ? `${i.name} (${i.qty})` : i.name)),
          diet: state.dietary.diet,
          allergies: state.dietary.allergies,
          calorieTarget: calTarget,
        },
      });
      const meals: Meal[] = res.ok
        ? (res as { ok: true; meals: Meal[] }).meals
        : templateMealsFromIngredients(
            ingList.map((i) => i.name),
            state.dietary.diet,
          );
      if (!res.ok) {
        toast.info(`AI unavailable (${res.error}). Built menu from templates — clearly labeled.`);
      }
      saveMealPlan({
        date: new Date().toISOString(),
        meals,
        source: res.ok ? "ai" : "template",
        groceryScanId: scanId,
      });
      toast.success(`Food menu created (${meals.length} meals).`);
      onMenuGenerated();
    } finally {
      setBuildingMenu(false);
    }
  };

  const saveAndBuildMenu = async (generateMenuNow: boolean) => {
    if (!ingredients.length) {
      toast.error("Extract ingredients from your photo or type at least one ingredient first.");
      return;
    }
    const scanId = addGroceryScan({
      ingredients,
      note: preview ? "Food camera scan" : "Manual grocery list",
      visionUsed: visionNote?.startsWith("Vision read") ?? false,
    });
    const savedIngredients = [...ingredients];
    setPreview(null);
    setIngredients([]);
    setVisionNote(null);
    if (generateMenuNow) {
      await buildMenuFromIngredients(savedIngredients, scanId);
    } else {
      toast.success("Groceries saved.");
    }
  };

  return (
    <div className="space-y-4">
      <Panel title="Food & grocery menu camera">
        <p className="mb-3 text-xs text-muted-foreground">
          Photograph your fridge, pantry, or grocery haul to detect ingredients and automatically create today&apos;s personalized food menu.
        </p>

        {/* Native mobile rear-camera capture + gallery upload inputs */}
        <input
          ref={mobileCameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => onFile(e.target.files?.[0])}
        />

        {cameraOn ? (
          <div className="space-y-3">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-md border border-primary/50 bg-[#0b0e12]">
              <video ref={videoRef} autoPlay playsInline muted className="size-full object-cover" />
              <div className="pointer-events-none absolute inset-3 rounded border border-white/25" />
              <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 rounded bg-black/70 px-2.5 py-1 font-mono text-[0.625rem] text-white">
                Point camera at groceries, fridge, or ingredients
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={snapPhoto}>
                <Camera className="mr-1.5 size-4" />
                Snap Photo
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void startLiveCamera(facing === "environment" ? "user" : "environment")}
              >
                <RefreshCw className="mr-1.5 size-3.5" />
                Flip camera
              </Button>
              <Button size="sm" variant="ghost" onClick={stopCamera}>
                <CameraOff className="mr-1.5 size-3.5" />
                Close camera
              </Button>
            </div>
          </div>
        ) : preview ? (
          <div className="space-y-3">
            <img src={preview} alt="Captured groceries" className="max-h-64 w-full rounded-md border border-border object-contain bg-background" />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => void extract()} disabled={busy}>
                <Sparkles className="mr-1.5 size-3.5" />
                {busy ? "Scanning photo…" : "Extract ingredients with AI"}
              </Button>
              <Button size="sm" variant="outline" onClick={() => void startLiveCamera()}>
                <Camera className="mr-1.5 size-3.5" />
                Retake
              </Button>
              <Button size="sm" variant="ghost" onClick={() => { setPreview(null); setIngredients([]); setVisionNote(null); }}>
                Discard
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-border bg-background/60 px-4 py-6 text-center">
              <Camera className="size-7 text-primary" />
              <div className="mt-2 text-sm font-semibold text-foreground">Scan your food to build a menu</div>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                Open your live camera, snap a quick phone photo, or upload an image from your gallery.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button size="sm" onClick={() => void startLiveCamera("environment")}>
                  <Camera className="mr-1.5 size-4" />
                  Open Live Camera
                </Button>
                <Button size="sm" variant="outline" onClick={() => mobileCameraRef.current?.click()}>
                  <Camera className="mr-1.5 size-3.5" />
                  Take Photo
                </Button>
                <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}>
                  <Upload className="mr-1.5 size-3.5" />
                  Upload Photo
                </Button>
              </div>
            </div>
          </div>
        )}

        {cameraError ? (
          <p className="mt-3 rounded-md border border-warn/40 bg-warn/10 px-3 py-2 text-xs text-warn">
            {cameraError}
          </p>
        ) : null}

        {visionNote ? <p className="mt-3 text-xs text-muted-foreground">{visionNote}</p> : null}

        {/* Always-available ingredient list & menu builder */}
        <div className="mt-4 space-y-3 border-t border-border pt-4">
          <Field label="Detected or manual ingredients (edit freely)">
            <div className="flex gap-2">
              <input
                className="engine-select !h-10 flex-1 !w-auto"
                placeholder="Add items: chicken, eggs, rice, spinach, avocado…"
                value={manual}
                onChange={(e) => setManual(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addManual(); } }}
              />
              <Button size="sm" variant="outline" onClick={addManual}>Add</Button>
            </div>
          </Field>
          {ingredients.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {ingredients.map((ing, i) => (
                <li key={i} className="flex items-center gap-1 rounded-sm border border-border bg-secondary px-2.5 py-1 text-xs">
                  {ing.name}{ing.qty ? ` (${ing.qty})` : ""}
                  <button
                    type="button"
                    aria-label={`Remove ${ing.name}`}
                    className="text-muted-foreground hover:text-foreground"
                    onClick={() => setIngredients((prev) => prev.filter((_, j) => j !== i))}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {ingredients.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void saveAndBuildMenu(true)} disabled={buildingMenu}>
                <Sparkles className="mr-1.5 size-4" />
                {buildingMenu ? "Creating menu…" : "Save & Generate Food Menu"}
              </Button>
              <Button variant="outline" onClick={() => void saveAndBuildMenu(false)} disabled={buildingMenu}>
                Save list only
              </Button>
            </div>
          ) : null}
        </div>
      </Panel>

      {/* Prompt 05 Prepared Meal Photo Recognition Review */}
      <MealPhotoRecognitionReview imageDataUrl={preview} />

      <div className="space-y-3">
        {state.groceryScans.map((s) => (
          <div key={s.id} className="engine-card flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold">{s.note ?? "Grocery scan"}</span>
                <span className="font-mono text-[0.625rem] text-muted-foreground">{fmtDate(s.scannedAt)}</span>
                {s.visionUsed ? <StatusBadge status="vision" tone="gold" /> : <StatusBadge status="manual" tone="muted" />}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{s.ingredients.map((i) => i.name).join(", ")}</p>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={buildingMenu}
              onClick={() => void buildMenuFromIngredients(s.ingredients, s.id)}
            >
              <Sparkles className="mr-1 size-3.5 text-primary" />
              Build menu
            </Button>
          </div>
        ))}
        {state.groceryScans.length === 0 ? (
          <EmptyState title="No scans yet" detail="Your food camera photos and ingredient lists will appear here." />
        ) : null}
      </div>
    </div>
  );
}

function Prefs() {
  const profile = useForge((s) => s.profile);
  const occupation = useForge((s) => s.occupation);
  const dietary = useForge((s) => s.dietary);
  const updateDietary = useForge((s) => s.updateDietary);
  const [allergies, setAllergies] = useState(dietary.allergies.join(", "));
  const [dislikes, setDislikes] = useState(dietary.dislikes.join(", "));

  const adaptive = calculateTDEE(profile, occupation);

  return (
    <div className="space-y-4">
      <Panel
        title="Adaptive TDEE recommendation"
        action={
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              updateDietary({ calorieTarget: adaptive.calories, proteinTargetG: adaptive.proteinG });
              toast.success("Adaptive calorie and protein targets applied.");
            }}
          >
            Apply adaptive targets
          </Button>
        }
      >
        <div className="grid gap-3 font-mono sm:grid-cols-4">
          <div>
            <div className="engine-kicker">BMR</div>
            <div className="mt-1 text-lg font-semibold tabular-nums">{adaptive.bmr} kcal</div>
          </div>
          <div>
            <div className="engine-kicker">Estimated TDEE</div>
            <div className="mt-1 text-lg font-semibold tabular-nums">{adaptive.tdee} kcal</div>
          </div>
          <div>
            <div className="engine-kicker">Goal calories</div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-primary">{adaptive.calories} kcal</div>
          </div>
          <div>
            <div className="engine-kicker">Macro split</div>
            <div className="mt-1 text-sm font-semibold tabular-nums">
              {adaptive.proteinG}P / {adaptive.carbsG}C / {adaptive.fatG}F
            </div>
          </div>
        </div>
      </Panel>

      <Panel title="Dietary preferences">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Diet">
            <Select value={dietary.diet} onChange={(e) => updateDietary({ diet: e.target.value as DietKind })}>
              {(Object.keys(DIET_LABELS) as DietKind[]).map((d) => (
                <option key={d} value={d}>{DIET_LABELS[d]}</option>
              ))}
            </Select>
          </Field>
          <Field label="Daily calorie target">
            <input
              type="number"
              className="engine-select font-mono tabular-nums"
              value={dietary.calorieTarget ?? ""}
              placeholder={String(adaptive.calories)}
              onChange={(e) => updateDietary({ calorieTarget: e.target.value ? Number(e.target.value) : undefined })}
            />
          </Field>
          <Field label="Protein target (g)">
            <input
              type="number"
              className="engine-select font-mono tabular-nums"
              value={dietary.proteinTargetG ?? ""}
              placeholder={String(adaptive.proteinG)}
              onChange={(e) => updateDietary({ proteinTargetG: e.target.value ? Number(e.target.value) : undefined })}
            />
          </Field>
          <div />
          <Field label="Allergies (comma separated)">
            <input
              className="engine-select"
              value={allergies}
              onChange={(e) => setAllergies(e.target.value)}
              onBlur={() => updateDietary({ allergies: allergies.split(",").map((s) => s.trim()).filter(Boolean) })}
              placeholder="peanuts, shellfish"
            />
          </Field>
          <Field label="Dislikes (comma separated)">
            <input
              className="engine-select"
              value={dislikes}
              onChange={(e) => setDislikes(e.target.value)}
              onBlur={() => updateDietary({ dislikes: dislikes.split(",").map((s) => s.trim()).filter(Boolean) })}
              placeholder="mushrooms, cilantro"
            />
          </Field>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Allergies are always respected by AI meal generation.</p>
      </Panel>
    </div>
  );
}
