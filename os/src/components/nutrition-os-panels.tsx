import {
  AlertTriangle,
  Barcode,
  Camera,
  Check,
  ChefHat,
  Droplets,
  Flame,
  Plus,
  Search,
  ShoppingCart,
  Sparkles,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { EmptyState, Field, Panel, Select, StatusBadge } from "@/components/engine";
import { Button } from "@/components/ui/button";
import { recognizeMealPhoto } from "@/lib/ai";
import {
  buildRecognitionProposalFromItems,
  calculateRecipeNutrition,
  computeEnergyExpenditureBreakdown,
  consolidateGroceryList,
  generateEditableMealPlan,
  lookupFoodByBarcode,
  parseNaturalLanguageMeal,
  scaleFoodNutrition,
  searchFoodDatabase,
  VERIFIED_FOOD_DATABASE,
  type FoodRecord,
  type FoodRecognitionProposal,
  type HydrationLogEntry,
  type ParsedMealCandidate,
  type PlannedMealProposal,
} from "@/lib/nutrition-os";
import { useForge } from "@/lib/store";
import type { MealSlot } from "@/lib/types";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// 1. Verified USDA/OFF Search, Barcode, NLP Meal Parser, Hydration & Energy (Fuel -> Today)
// ---------------------------------------------------------------------------

export function VerifiedFoodAndNlpLogger() {
  const state = useForge();
  const logFood = useForge((s) => s.logFood);
  const addCustomFood = useForge((s) => s.addCustomFood);
  const logHydrationEntry = useForge((s) => s.logHydrationEntry);

  const todayKey = state.todayStamp || new Date().toISOString().slice(0, 10);
  const customFoods = state.customFoods ?? [];

  // NLP / Voice Meal Parser State
  const [nlpInput, setNlpInput] = useState("");
  const [nlpSlot, setNlpSlot] = useState<MealSlot>("breakfast");
  const [parsedCandidates, setParsedCandidates] = useState<ParsedMealCandidate[]>([]);
  const [parsedNotes, setParsedNotes] = useState<string[]>([]);

  // Verified Food DB & Barcode State
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFood, setSelectedFood] = useState<FoodRecord | null>(VERIFIED_FOOD_DATABASE[0]);
  const [servingMult, setServingMult] = useState(1);
  const [barcodeInput, setBarcodeInput] = useState("");
  const [barcodeMiss, setBarcodeMiss] = useState<string | null>(null);
  const [newCustomName, setNewCustomName] = useState("");
  const [newCustomCal, setNewCustomCal] = useState("");
  const [newCustomProt, setNewCustomProt] = useState("");

  // Hydration Context Logger State
  const [bev, setBev] = useState<HydrationLogEntry["beverage"]>("water");
  const [hydMl, setHydMl] = useState(350);
  const [hydCtx, setHydCtx] = useState<HydrationLogEntry["context"]>("daily");

  // Energy Breakdown Anti-Double-Counting Toggle
  const [useWearableActive, setUseWearableActive] = useState(false);

  const searchResults = useMemo(
    () => searchFoodDatabase(searchQuery, customFoods, 10),
    [searchQuery, customFoods],
  );

  const scaledSelected = useMemo(
    () => (selectedFood ? scaleFoodNutrition(selectedFood, servingMult) : null),
    [selectedFood, servingMult],
  );

  const todaysActiveMinutes = state.vitalsByDate?.[todayKey]?.activeMinutes ?? 0;
  const energyBreakdown = useMemo(
    () =>
      computeEnergyExpenditureBreakdown({
        profile: state.profile,
        occupation: state.occupation,
        todaysActiveMinutes,
        importedWearableActiveKcal: useWearableActive ? 420 : undefined,
      }),
    [state.profile, state.occupation, todaysActiveMinutes, useWearableActive],
  );

  const runNlpParse = (overrideText?: string) => {
    const raw = (overrideText ?? nlpInput).trim();
    if (!raw) {
      toast.error("Describe a meal first (e.g. 'I had two eggs, two slices of toast and a cup of coffee').");
      return;
    }
    if (overrideText) setNlpInput(overrideText);
    const res = parseNaturalLanguageMeal(raw, customFoods);
    setParsedCandidates(res.candidates);
    setParsedNotes(res.missingQuantityNotes);
  };

  const updateCandidateQty = (id: string, qty: number) => {
    setParsedCandidates((prev) =>
      prev.map((c) => {
        if (c.id !== id || !c.matchedFood) return c;
        const sc = scaleFoodNutrition(c.matchedFood, qty);
        return {
          ...c,
          quantity: sc.servings,
          scaledCalories: sc.calories,
          scaledProteinG: sc.proteinG,
          scaledCarbsG: sc.carbsG,
          scaledFatG: sc.fatG,
        };
      }),
    );
  };

  const confirmNlpCandidates = () => {
    const matched = parsedCandidates.filter((c) => c.matchedFood);
    if (!matched.length) {
      toast.error("No matched verified foods to log.");
      return;
    }
    const iso = `${todayKey}T12:00:00.000Z`;
    for (const c of matched) {
      logFood({
        date: iso,
        name: `${c.quantity}× ${c.matchedFood!.name}`,
        slot: nlpSlot,
        calories: c.scaledCalories ?? 0,
        proteinG: c.scaledProteinG ?? 0,
        carbsG: c.scaledCarbsG ?? 0,
        fatG: c.scaledFatG ?? 0,
      });
    }
    toast.success(`Confirmed and logged ${matched.length} verified food item(s).`);
    setParsedCandidates([]);
    setParsedNotes([]);
    setNlpInput("");
  };

  const runBarcodeLookup = () => {
    const res = lookupFoodByBarcode(barcodeInput, customFoods);
    if (res.found) {
      setSelectedFood(res.food);
      setServingMult(1);
      setBarcodeMiss(null);
      toast.success(`Matched barcode to "${res.food.name}" (${res.food.source}).`);
    } else {
      setBarcodeMiss(res.message);
      toast.info(res.message);
    }
  };

  const saveCustomBarcodeFood = () => {
    const clean = newCustomName.trim();
    const cal = Number(newCustomCal);
    if (!clean || !cal || cal <= 0) {
      toast.error("Enter a custom food name and calories from the package label.");
      return;
    }
    addCustomFood({
      name: clean,
      barcode: barcodeInput.replace(/\D/g, "") || undefined,
      category: "prepared",
      servingSize: 1,
      servingUnit: "serving",
      servingWeightG: 100,
      calories: Math.round(cal),
      proteinG: Math.max(0, Number(newCustomProt) || 0),
      carbsG: 0,
      fatG: 0,
      fiberG: null,
      sugarG: null,
      sodiumMg: null,
      saturatedFatG: null,
      ironMg: null,
      calciumMg: null,
      vitaminCMg: null,
      potassiumMg: null,
      allergens: [],
      dietTags: ["omnivore"],
      source: "user_custom",
      sourceVersion: "User label entry",
      verificationStatus: "user_entered",
    });
    setNewCustomName("");
    setNewCustomCal("");
    setNewCustomProt("");
    setBarcodeMiss(null);
    toast.success(`Saved custom food "${clean}" to your local catalog.`);
  };

  const todaysHydration = (state.hydrationLog ?? []).filter((h) => h.date === todayKey);

  return (
    <div className="space-y-4">
      {/* NLP & Voice Meal Parser (Explicit Confirmation Gate) */}
      <Panel
        title="Natural-Language & Voice Meal Logger"
        subtitle="Describe what you ate in plain language — review every parsed USDA/OFF item and serving before saving."
        action={
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => runNlpParse("I had two eggs, two slices of toast and a cup of coffee")}
          >
            Try Example Meal
          </Button>
        }
      >
        <div className="flex flex-wrap gap-2">
          <input
            aria-label="Describe your meal in plain language"
            className="engine-select !h-10 min-w-[220px] flex-1 !w-auto"
            placeholder="e.g. I had two eggs, two slices of toast and a cup of coffee"
            value={nlpInput}
            onChange={(e) => setNlpInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                runNlpParse();
              }
            }}
          />
          <Select className="!h-10 !w-auto" value={nlpSlot} onChange={(e) => setNlpSlot(e.target.value as MealSlot)}>
            <option value="breakfast">Breakfast</option>
            <option value="lunch">Lunch</option>
            <option value="dinner">Dinner</option>
            <option value="snack">Snack</option>
          </Select>
          <Button type="button" onClick={() => runNlpParse()}>
            <Sparkles className="mr-1.5 size-3.5" />
            Parse Meal
          </Button>
        </div>

        {parsedCandidates.length > 0 ? (
          <div className="mt-3 space-y-2 rounded-md border border-primary/40 bg-primary/5 p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-foreground">
                Review Parsed Candidates (Nothing Saved Yet)
              </span>
              <div className="flex gap-2">
                <Button type="button" size="sm" onClick={confirmNlpCandidates}>
                  <Check className="mr-1 size-3.5" />
                  Confirm & Log All
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setParsedCandidates([])}>
                  Discard
                </Button>
              </div>
            </div>
            {parsedCandidates.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border bg-card px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-foreground">
                    {c.matchedFood ? c.matchedFood.name : `"${c.rawPhrase}" (Unmatched)`}
                  </div>
                  <div className="font-mono text-[0.6875rem] text-muted-foreground">
                    {c.matchedFood
                      ? `${c.scaledCalories} kcal · ${c.scaledProteinG}g P · ${c.scaledCarbsG}g C · ${c.scaledFatG}g F · Source: ${c.matchedFood.source}`
                      : "Edit or add manually below"}
                  </div>
                </div>
                {c.matchedFood ? (
                  <div className="flex items-center gap-2">
                    <label className="text-[0.6875rem] text-muted-foreground">Servings</label>
                    <input
                      type="number"
                      step={0.5}
                      min={0.25}
                      max={10}
                      className="h-8 w-16 rounded-sm border border-border bg-background px-2 font-mono text-xs"
                      value={c.quantity}
                      onChange={(e) => updateCandidateQty(c.id, Number(e.target.value) || 1)}
                    />
                  </div>
                ) : null}
              </div>
            ))}
            {parsedNotes.map((n, i) => (
              <p key={i} className="text-[0.6875rem] text-muted-foreground">
                • {n}
              </p>
            ))}
          </div>
        ) : null}
      </Panel>

      {/* Verified Food Database Search & Barcode Lookup */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title={`Verified Food Catalog (${VERIFIED_FOOD_DATABASE.length + customFoods.length} items) & Barcode`}
          subtitle="USDA FoodData Central & Open Food Facts provenance. Unmeasured micronutrients show 'Not reported' — never 0."
        >
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                aria-label="Search verified foods"
                className="engine-select !h-9 !pl-8 text-xs"
                placeholder="Search eggs, chicken, whey, oats…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-1.5">
              <input
                aria-label="UPC or EAN barcode"
                className="engine-select !h-9 flex-1 !w-auto font-mono text-xs"
                placeholder="UPC/EAN (e.g. 0894700010045)"
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
              />
              <Button type="button" size="sm" variant="outline" onClick={runBarcodeLookup}>
                <Barcode className="mr-1 size-3.5" />
                Lookup
              </Button>
            </div>
          </div>

          {barcodeMiss ? (
            <div className="mt-2.5 rounded-sm border border-warn/40 bg-warn/10 p-2.5 text-xs">
              <p className="text-foreground">{barcodeMiss}</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                <input
                  className="engine-select !h-8 text-xs"
                  placeholder="Custom food name"
                  value={newCustomName}
                  onChange={(e) => setNewCustomName(e.target.value)}
                />
                <input
                  type="number"
                  className="engine-select !h-8 font-mono text-xs"
                  placeholder="Calories"
                  value={newCustomCal}
                  onChange={(e) => setNewCustomCal(e.target.value)}
                />
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    className="engine-select !h-8 flex-1 !w-auto font-mono text-xs"
                    placeholder="Protein g"
                    value={newCustomProt}
                    onChange={(e) => setNewCustomProt(e.target.value)}
                  />
                  <Button type="button" size="sm" onClick={saveCustomBarcodeFood}>
                    Save
                  </Button>
                </div>
              </div>
            </div>
          ) : null}

          <div className="mt-3 max-h-44 space-y-1.5 overflow-y-auto pr-1">
            {searchResults.map((food) => (
              <button
                key={food.id}
                type="button"
                onClick={() => {
                  setSelectedFood(food);
                  setServingMult(1);
                }}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-sm border px-2.5 py-2 text-left text-xs transition-colors",
                  selectedFood?.id === food.id
                    ? "border-primary/60 bg-primary/10"
                    : "border-border bg-background/60 hover:border-primary/30",
                )}
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-foreground">{food.name}</div>
                  <div className="font-mono text-[0.625rem] text-muted-foreground">
                    {food.servingSize} {food.servingUnit} ({food.servingWeightG}g) · {food.source}
                  </div>
                </div>
                <span className="shrink-0 font-mono font-semibold text-primary">
                  {food.calories} kcal · {food.proteinG}g P
                </span>
              </button>
            ))}
          </div>

          {selectedFood && scaledSelected ? (
            <div className="mt-3 rounded-md border border-border bg-background/70 p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-foreground">{selectedFood.name}</div>
                  <div className="font-mono text-[0.625rem] text-muted-foreground">
                    {selectedFood.sourceVersion} · {selectedFood.verificationStatus.replace(/_/g, " ")}
                    {selectedFood.allergens.length ? ` · Allergens: ${selectedFood.allergens.join(", ")}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step={0.5}
                    min={0.25}
                    max={10}
                    aria-label="Serving multiplier"
                    className="h-8 w-16 rounded-sm border border-border bg-card px-2 font-mono text-xs"
                    value={servingMult}
                    onChange={(e) => setServingMult(Math.max(0.25, Number(e.target.value) || 1))}
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      logFood({
                        date: `${todayKey}T12:00:00.000Z`,
                        name: `${scaledSelected.servings}× ${selectedFood.name}`,
                        slot: nlpSlot,
                        calories: scaledSelected.calories,
                        proteinG: scaledSelected.proteinG,
                        carbsG: scaledSelected.carbsG,
                        fatG: scaledSelected.fatG,
                      });
                      toast.success(`Logged ${scaledSelected.servings}× ${selectedFood.name}.`);
                    }}
                  >
                    <Plus className="mr-1 size-3.5" />
                    Log ({scaledSelected.calories} kcal)
                  </Button>
                </div>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5 border-t border-border/60 pt-2 font-mono text-[0.6875rem] text-muted-foreground sm:grid-cols-4">
                <span>Fiber: {scaledSelected.fiberG !== null ? `${scaledSelected.fiberG}g` : "Not reported"}</span>
                <span>Sodium: {scaledSelected.sodiumMg !== null ? `${scaledSelected.sodiumMg}mg` : "Not reported"}</span>
                <span>Iron: {scaledSelected.ironMg !== null ? `${scaledSelected.ironMg}mg` : "Not reported"}</span>
                <span>Vit C: {scaledSelected.vitaminCMg !== null ? `${scaledSelected.vitaminCMg}mg` : "Not reported"}</span>
              </div>
            </div>
          ) : null}
        </Panel>

        {/* Hydration Context Logger & Anti-Double-Counting Energy Expenditure */}
        <div className="space-y-4">
          <Panel
            title="Context-Aware Hydration Logger"
            subtitle="Track water and electrolytes around training without enforcing a rigid universal target."
          >
            <div className="grid gap-2 sm:grid-cols-3">
              <Field label="Beverage">
                <Select
                  value={bev}
                  onChange={(e) => setBev(e.target.value as HydrationLogEntry["beverage"])}
                >
                  <option value="water">Water</option>
                  <option value="electrolytes">Electrolytes</option>
                  <option value="coffee_tea">Coffee / Tea</option>
                  <option value="milk_alt">Milk / Alt</option>
                </Select>
              </Field>
              <Field label="Volume (ml)">
                <input
                  type="number"
                  step={50}
                  min={50}
                  max={2000}
                  className="engine-select font-mono"
                  value={hydMl}
                  onChange={(e) => setHydMl(Math.max(50, Number(e.target.value) || 250))}
                />
              </Field>
              <Field label="Context">
                <Select
                  value={hydCtx}
                  onChange={(e) => setHydCtx(e.target.value as HydrationLogEntry["context"])}
                >
                  <option value="daily">Daily</option>
                  <option value="pre_workout">Pre-Workout</option>
                  <option value="during_workout">During Workout</option>
                  <option value="post_workout">Post-Workout</option>
                </Select>
              </Field>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  logHydrationEntry({ date: todayKey, beverage: bev, ml: hydMl, context: hydCtx });
                  toast.success(`Logged ${hydMl} ml (${bev.replace("_", "/")}).`);
                }}
              >
                <Droplets className="mr-1.5 size-3.5 text-info" />
                Log Fluid
              </Button>
              <span className="font-mono text-xs text-muted-foreground">
                Today: {state.vitalsByDate?.[todayKey]?.waterMl ?? 0} ml ({todaysHydration.length} entries)
              </span>
            </div>
          </Panel>

          <Panel
            title="Energy Expenditure Breakdown (No Double-Counting)"
            subtitle="Separates Mifflin-St Jeor BMR/REE estimates from active energy and deduplicates wearable imports."
          >
            <div className="grid grid-cols-2 gap-2 font-mono text-xs sm:grid-cols-4">
              <div className="rounded-sm border border-border bg-background/60 p-2">
                <div className="text-[0.625rem] text-muted-foreground">Est. BMR</div>
                <div className="font-semibold">{energyBreakdown.bmrKcal} kcal</div>
              </div>
              <div className="rounded-sm border border-border bg-background/60 p-2">
                <div className="text-[0.625rem] text-muted-foreground">Est. REE</div>
                <div className="font-semibold">{energyBreakdown.restingEnergyExpenditureKcal} kcal</div>
              </div>
              <div className="rounded-sm border border-border bg-background/60 p-2">
                <div className="text-[0.625rem] text-muted-foreground">Active Est.</div>
                <div className="font-semibold text-primary">{energyBreakdown.activeEnergyEstimateKcal} kcal</div>
              </div>
              <div className="rounded-sm border border-border bg-background/60 p-2">
                <div className="text-[0.625rem] text-muted-foreground">Est. TDEE</div>
                <div className="font-semibold">{energyBreakdown.estimatedTdeeKcal} kcal</div>
              </div>
            </div>
            <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={useWearableActive}
                onChange={(e) => setUseWearableActive(e.target.checked)}
                className="size-4 accent-primary"
              />
              <span>
                Prefer wearable imported active kcal ({energyBreakdown.activeSource})
              </span>
            </label>
            <p className="mt-1.5 text-[0.6875rem] text-muted-foreground">
              <Flame className="mr-1 inline size-3 text-primary" />
              {energyBreakdown.disclosure}
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Meal Photo Recognition Review Panel (Fuel -> Food Camera)
// ---------------------------------------------------------------------------

export function MealPhotoRecognitionReview({ imageDataUrl }: { imageDataUrl?: string | null }) {
  const state = useForge();
  const logFood = useForge((s) => s.logFood);
  const [busy, setBusy] = useState(false);
  const [proposal, setProposal] = useState<FoodRecognitionProposal | null>(null);
  const [manualItems, setManualItems] = useState("grilled chicken, brown rice, broccoli");
  const todayKey = state.todayStamp || new Date().toISOString().slice(0, 10);

  const runPhotoAnalysis = async () => {
    if (imageDataUrl) {
      setBusy(true);
      try {
        const res = await recognizeMealPhoto({ data: { imageDataUrl } });
        if (res.ok) {
          setProposal(buildRecognitionProposalFromItems(res.items, "gemini_vision", state.customFoods ?? []));
          toast.success("Candidate foods detected — review portions before saving.");
          return;
        }
        toast.info(`Cloud photo vision unavailable (${res.error}). Use editable candidate builder below.`);
      } finally {
        setBusy(false);
      }
    }
    const items = manualItems
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name) => ({ name, servings: 1, confidence: 0.72 }));
    setProposal(buildRecognitionProposalFromItems(items, "manual_review", state.customFoods ?? []));
  };

  const confirmMealPhotoLog = () => {
    if (!proposal) return;
    const all = [...(state.customFoods ?? []), ...VERIFIED_FOOD_DATABASE];
    let count = 0;
    for (const c of proposal.candidates) {
      const food = all.find((f) => f.id === c.matchedFoodId);
      if (!food) continue;
      const sc = scaleFoodNutrition(food, c.estimatedServings);
      logFood({
        date: `${todayKey}T12:00:00.000Z`,
        name: `${sc.servings}× ${food.name} (Photo review)`,
        slot: "lunch",
        calories: sc.calories,
        proteinG: sc.proteinG,
        carbsG: sc.carbsG,
        fatG: sc.fatG,
      });
      count++;
    }
    setProposal(null);
    toast.success(`Confirmed and logged ${count} reviewed item(s) to Fuel → Today.`);
  };

  return (
    <Panel
      title="Prepared Meal Photo Recognition & Portion Review"
      subtitle="Uncalibrated visual estimates only — every candidate item requires your review and portion check before logging."
    >
      <div className="flex flex-wrap gap-2">
        <input
          aria-label="Candidate meal items to review"
          className="engine-select !h-9 min-w-[200px] flex-1 !w-auto text-xs"
          value={manualItems}
          onChange={(e) => setManualItems(e.target.value)}
          placeholder="Candidate foods (comma separated) or capture a meal photo above…"
        />
        <Button type="button" size="sm" onClick={() => void runPhotoAnalysis()} disabled={busy}>
          <Camera className="mr-1.5 size-3.5" />
          {busy ? "Analyzing…" : imageDataUrl ? "Analyze Captured Meal Photo" : "Build Review Candidates"}
        </Button>
      </div>

      {proposal ? (
        <div className="mt-3 space-y-2 rounded-md border border-primary/40 bg-primary/5 p-3 text-xs">
          <div className="flex items-start gap-2 text-warn">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
            <div>
              <div>{proposal.uncertaintyNotice}</div>
              <div>{proposal.allergenNotice}</div>
            </div>
          </div>
          {proposal.candidates.map((c) => {
            const food = [...(state.customFoods ?? []), ...VERIFIED_FOOD_DATABASE].find((f) => f.id === c.matchedFoodId);
            const sc = food ? scaleFoodNutrition(food, c.estimatedServings) : null;
            return (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border bg-card px-2.5 py-2">
                <div>
                  <div className="font-medium text-foreground">
                    {food ? food.name : c.detectedLabel}{" "}
                    <span className="font-mono text-[0.625rem] text-muted-foreground">
                      ({Math.round(c.confidence * 100)}% match)
                    </span>
                  </div>
                  <div className="font-mono text-[0.6875rem] text-muted-foreground">
                    {sc ? `${sc.calories} kcal · ${sc.proteinG}g P` : "Unmatched"}
                  </div>
                </div>
                <input
                  type="number"
                  step={0.5}
                  min={0.25}
                  max={6}
                  className="h-8 w-16 rounded-sm border border-border bg-background px-2 font-mono text-xs"
                  value={c.estimatedServings}
                  onChange={(e) => {
                    const next = Math.max(0.25, Number(e.target.value) || 1);
                    setProposal((p) =>
                      p
                        ? {
                            ...p,
                            candidates: p.candidates.map((x) =>
                              x.id === c.id ? { ...x, estimatedServings: next } : x,
                            ),
                          }
                        : p,
                    );
                  }}
                />
              </div>
            );
          })}
          <div className="flex gap-2">
            <Button type="button" size="sm" onClick={confirmMealPhotoLog}>
              <Check className="mr-1 size-3.5" />
              Confirm & Log Reviewed Meal
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setProposal(null)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// 3. Meal Planner, Recipe Builder, Pantry & Consolidated Grocery List (Fuel -> Planner & Recipes)
// ---------------------------------------------------------------------------

export function MealPlannerRecipesPantryPanel() {
  const state = useForge();
  const addRecipe = useForge((s) => s.addRecipe);
  const deleteRecipe = useForge((s) => s.deleteRecipe);
  const addPantryItem = useForge((s) => s.addPantryItem);
  const deletePantryItem = useForge((s) => s.deletePantryItem);
  const setGroceryList = useForge((s) => s.setGroceryList);
  const toggleGroceryItem = useForge((s) => s.toggleGroceryItem);
  const logFood = useForge((s) => s.logFood);

  const todayKey = state.todayStamp || new Date().toISOString().slice(0, 10);
  const customFoods = state.customFoods ?? [];
  const recipes = state.recipes ?? [];
  const pantry = state.pantryItems ?? [];
  const groceries = state.groceryList ?? [];

  const [plannedMeals, setPlannedMeals] = useState<PlannedMealProposal[]>(() =>
    generateEditableMealPlan({ dietary: state.dietary, pantry, customFoods }).meals,
  );
  const [planMeta, setPlanMeta] = useState(() =>
    generateEditableMealPlan({ dietary: state.dietary, pantry, customFoods }),
  );

  // Recipe Builder State
  const [recName, setRecName] = useState("");
  const [recYield, setRecYield] = useState(2);
  const [recPrep, setRecPrep] = useState(15);
  const [recFoodId, setRecFoodId] = useState("fd-oats-rolled");
  const [recFoodServings, setRecFoodServings] = useState(2);
  const [recIngredients, setRecIngredients] = useState<{ foodId: string; foodName: string; servings: number }[]>([
    { foodId: "fd-oats-rolled", foodName: "Rolled Oats, dry", servings: 2 },
    { foodId: "fd-greek-yogurt", foodName: "Plain Greek Yogurt (0% Fat)", servings: 1 },
  ]);

  // Pantry Form State
  const [pantryName, setPantryName] = useState("");
  const [pantryQty, setPantryQty] = useState(1);
  const [pantryUnit, setPantryUnit] = useState("pack");

  const regeneratePlan = () => {
    const res = generateEditableMealPlan({ dietary: state.dietary, pantry, customFoods });
    setPlannedMeals(res.meals);
    setPlanMeta(res);
    toast.success(`Generated ${state.dietary.diet} meal plan respecting your preferences.`);
  };

  const buildConsolidatedGroceryList = () => {
    const list = consolidateGroceryList(plannedMeals, pantry, customFoods);
    setGroceryList(list);
    toast.success(`Built grocery list (${list.length} item(s) needed after deducting pantry).`);
  };

  const addRecipeIngredient = () => {
    const food = [...customFoods, ...VERIFIED_FOOD_DATABASE].find((f) => f.id === recFoodId);
    if (!food) return;
    setRecIngredients((prev) => [...prev, { foodId: food.id, foodName: food.name, servings: recFoodServings }]);
  };

  const liveRecipeCalc = useMemo(
    () => calculateRecipeNutrition({ servingsYield: recYield, ingredients: recIngredients }, customFoods),
    [recYield, recIngredients, customFoods],
  );

  const saveNewRecipe = () => {
    const clean = recName.trim();
    if (!clean || recIngredients.length === 0) {
      toast.error("Name your recipe and include at least one ingredient.");
      return;
    }
    addRecipe({
      name: clean,
      servingsYield: Math.max(1, recYield),
      prepMin: Math.max(1, recPrep),
      instructions: "Combine ingredients, adjust seasoning to taste, and divide evenly by servings.",
      ingredients: recIngredients,
    });
    setRecName("");
    toast.success(`Saved recipe "${clean}".`);
  };

  return (
    <div className="space-y-4">
      {/* Editable Allergy-Aware Meal Plan */}
      <Panel
        title="Editable Allergy-Aware Meal Planner"
        subtitle={`Diet: ${state.dietary.diet} · Exclusions: ${planMeta.respectedExclusions.join(", ") || "none listed"}`}
        action={
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={regeneratePlan}>
              <UtensilsCrossed className="mr-1.5 size-3.5" />
              Regenerate Proposal
            </Button>
            <Button type="button" size="sm" onClick={buildConsolidatedGroceryList}>
              <ShoppingCart className="mr-1.5 size-3.5" />
              Build Grocery List (Minus Pantry)
            </Button>
          </div>
        }
      >
        {planMeta.safetyWarning ? (
          <div className="mb-3 rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-foreground">
            <AlertTriangle className="mr-1.5 inline size-3.5 text-destructive" />
            {planMeta.safetyWarning}
          </div>
        ) : null}

        <div className="grid gap-3 md:grid-cols-3">
          {plannedMeals.map((m) => (
            <div key={m.id} className="rounded-md border border-border bg-background/60 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <StatusBadge status={m.slot} tone="gold" />
                <span className="font-mono text-muted-foreground">{m.prepMin} min</span>
              </div>
              <div className="mt-1.5 text-sm font-semibold text-foreground">{m.title}</div>
              <ul className="mt-1.5 space-y-0.5 text-muted-foreground">
                {m.foodItems.map((fi, idx) => (
                  <li key={idx}>
                    • {fi.servings}× {fi.name}
                  </li>
                ))}
              </ul>
              <div className="mt-2 font-mono text-[0.6875rem] text-primary">
                {m.calories} kcal · {m.proteinG}g P · {m.carbsG}g C · {m.fatG}g F
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-2.5 w-full"
                onClick={() => {
                  logFood({
                    date: `${todayKey}T12:00:00.000Z`,
                    name: m.title,
                    slot: m.slot,
                    calories: m.calories,
                    proteinG: m.proteinG,
                    carbsG: m.carbsG,
                    fatG: m.fatG,
                  });
                  toast.success(`Logged "${m.title}" to Fuel → Today.`);
                }}
              >
                Log Meal
              </Button>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[0.6875rem] text-muted-foreground">{planMeta.allergenDisclaimer}</p>
      </Panel>

      {/* Pantry & Consolidated Grocery Checklist */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title={`Pantry Inventory (${pantry.length})`}
          subtitle="Items already on hand are automatically deducted when generating your consolidated grocery list."
        >
          <div className="flex flex-wrap gap-2">
            <input
              aria-label="Pantry item name"
              className="engine-select !h-9 min-w-[140px] flex-1 !w-auto text-xs"
              placeholder="e.g. Rolled Oats, Olive Oil"
              value={pantryName}
              onChange={(e) => setPantryName(e.target.value)}
            />
            <input
              type="number"
              min={1}
              aria-label="Pantry quantity"
              className="engine-select !h-9 !w-16 font-mono text-xs"
              value={pantryQty}
              onChange={(e) => setPantryQty(Math.max(1, Number(e.target.value) || 1))}
            />
            <input
              aria-label="Pantry unit"
              className="engine-select !h-9 !w-20 text-xs"
              value={pantryUnit}
              onChange={(e) => setPantryUnit(e.target.value)}
            />
            <Button
              type="button"
              size="sm"
              onClick={() => {
                if (!pantryName.trim()) return;
                addPantryItem({ name: pantryName.trim(), quantity: pantryQty, unit: pantryUnit || "unit" });
                setPantryName("");
                toast.success("Added to pantry.");
              }}
            >
              Add
            </Button>
          </div>
          <div className="mt-3 space-y-1.5">
            {pantry.length === 0 ? (
              <EmptyState title="Pantry empty" detail="Add staple items you already own to avoid duplicate shopping." />
            ) : (
              pantry.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-sm border border-border bg-background/60 px-3 py-1.5 text-xs"
                >
                  <span>
                    <span className="font-medium text-foreground">{item.name}</span>{" "}
                    <span className="font-mono text-muted-foreground">
                      ({item.quantity} {item.unit})
                    </span>
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove pantry item ${item.name}`}
                    onClick={() => deletePantryItem(item.id)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </Panel>

        <Panel
          title={`Consolidated Grocery List (${groceries.filter((g) => !g.checked).length} remaining)`}
          subtitle="Grouped by food aisle category after subtracting items in your pantry."
        >
          {groceries.length === 0 ? (
            <EmptyState
              title="No grocery list generated yet"
              detail="Tap 'Build Grocery List (Minus Pantry)' above to consolidate needed ingredients."
            />
          ) : (
            <div className="space-y-1.5">
              {groceries.map((g) => (
                <label
                  key={g.id}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-2 rounded-sm border border-border bg-background/60 px-3 py-2 text-xs",
                    g.checked && "opacity-60 line-through",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={g.checked}
                      onChange={() => toggleGroceryItem(g.id)}
                      className="size-4 accent-primary"
                    />
                    <span className="font-medium text-foreground">{g.name}</span>
                  </span>
                  <span className="font-mono text-[0.6875rem] text-muted-foreground">
                    {g.quantity} {g.unit} · {g.category}
                  </span>
                </label>
              ))}
            </div>
          )}
        </Panel>
      </div>

      {/* Recipe Builder & Saved Recipes */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Recipe Builder & Live Per-Serving Math"
          subtitle="Calculates per-serving macros deterministically from verified food records."
        >
          <div className="grid gap-2.5 sm:grid-cols-3">
            <Field label="Recipe Name">
              <input
                className="engine-select text-xs"
                placeholder="High-Protein Berry Oats"
                value={recName}
                onChange={(e) => setRecName(e.target.value)}
              />
            </Field>
            <Field label="Servings Yield">
              <input
                type="number"
                min={1}
                className="engine-select font-mono text-xs"
                value={recYield}
                onChange={(e) => setRecYield(Math.max(1, Number(e.target.value) || 1))}
              />
            </Field>
            <Field label="Prep (min)">
              <input
                type="number"
                min={1}
                className="engine-select font-mono text-xs"
                value={recPrep}
                onChange={(e) => setRecPrep(Math.max(1, Number(e.target.value) || 5))}
              />
            </Field>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-2">
            <Select
              className="!h-9 min-w-[160px] flex-1 !w-auto text-xs"
              value={recFoodId}
              onChange={(e) => setRecFoodId(e.target.value)}
            >
              {VERIFIED_FOOD_DATABASE.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.calories} kcal)
                </option>
              ))}
            </Select>
            <input
              type="number"
              step={0.5}
              min={0.5}
              className="engine-select !h-9 !w-16 font-mono text-xs"
              value={recFoodServings}
              onChange={(e) => setRecFoodServings(Math.max(0.5, Number(e.target.value) || 1))}
            />
            <Button type="button" size="sm" variant="outline" onClick={addRecipeIngredient}>
              + Ingredient
            </Button>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {recIngredients.map((ing, i) => (
              <span key={i} className="inline-flex items-center gap-1 rounded-sm border border-border bg-secondary px-2 py-0.5 text-xs">
                {ing.servings}× {ing.foodName}
                <button
                  type="button"
                  aria-label={`Remove ${ing.foodName}`}
                  onClick={() => setRecIngredients((prev) => prev.filter((_, idx) => idx !== i))}
                  className="text-muted-foreground hover:text-foreground"
                >
                  ×
                </button>
              </span>
            ))}
          </div>

          <div className="mt-3 rounded-sm border border-border bg-background/60 p-2.5 text-xs">
            <div className="font-mono text-primary">
              Per Serving: {liveRecipeCalc.perServing.calories} kcal · {liveRecipeCalc.perServing.proteinG}g P ·{" "}
              {liveRecipeCalc.perServing.carbsG}g C · {liveRecipeCalc.perServing.fatG}g F
            </div>
            <div className="mt-0.5 text-[0.6875rem] text-muted-foreground">{liveRecipeCalc.cookingNote}</div>
          </div>

          <Button type="button" size="sm" className="mt-3" onClick={saveNewRecipe}>
            <ChefHat className="mr-1.5 size-3.5" />
            Save Recipe
          </Button>
        </Panel>

        <Panel title={`Saved Recipes (${recipes.length})`}>
          {recipes.length === 0 ? (
            <EmptyState title="No saved recipes yet" detail="Build a recipe on the left to log servings in one tap." />
          ) : (
            <div className="space-y-2">
              {recipes.map((r) => {
                const calc = calculateRecipeNutrition(r, customFoods);
                return (
                  <div key={r.id} className="rounded-md border border-border bg-background/60 p-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-foreground">{r.name}</div>
                        <div className="font-mono text-[0.6875rem] text-primary">
                          {calc.perServing.calories} kcal · {calc.perServing.proteinG}g P · {calc.perServing.carbsG}g C ·{" "}
                          {calc.perServing.fatG}g F (per serving, yields {r.servingsYield})
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete recipe ${r.name}`}
                        onClick={() => deleteRecipe(r.id)}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">
                        {r.ingredients.map((i) => `${i.servings}× ${i.foodName}`).join(", ")}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          logFood({
                            date: `${todayKey}T12:00:00.000Z`,
                            name: `${r.name} (1 serving)`,
                            slot: "lunch",
                            calories: calc.perServing.calories,
                            proteinG: calc.perServing.proteinG,
                            carbsG: calc.perServing.carbsG,
                            fatG: calc.perServing.fatG,
                          });
                          toast.success(`Logged 1 serving of "${r.name}".`);
                        }}
                      >
                        Log 1 Serving
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
