import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  calculateRecipeNutrition,
  computeEnergyExpenditureBreakdown,
  consolidateGroceryList,
  generateEditableMealPlan,
  lookupFoodByBarcode,
  parseNaturalLanguageMeal,
  scaleFoodNutrition,
  searchFoodDatabase,
  VERIFIED_FOOD_DATABASE,
} from "./nutrition-os";
import { createSeed } from "./seed";

describe("Prompt 05 — Unified Nutrition OS, Provenance, NLP Parser, Meal Planner & Anti-Double-Counting", () => {
  it("searches verified USDA/OFF catalog, looks up barcodes, and handles unknown barcodes cleanly", () => {
    assert.ok(VERIFIED_FOOD_DATABASE.length >= 25);
    const hits = searchFoodDatabase("chicken");
    assert.ok(hits.length >= 1);
    assert.equal(hits[0].source, "usda_fdc");

    const barcodeFood = VERIFIED_FOOD_DATABASE.find((f) => Boolean(f.barcode))!;
    const found = lookupFoodByBarcode(barcodeFood.barcode!);
    assert.equal(found.found, true);
    assert.equal(found.food?.id, barcodeFood.id);

    const missing = lookupFoodByBarcode("9999999999999");
    assert.equal(missing.found, false);
    assert.equal("food" in missing, false);
  });

  it("preserves null micronutrients during serving scaling (never converts unknown null to 0)", () => {
    const withNullMicro = VERIFIED_FOOD_DATABASE.find(
      (f) => f.vitaminCMg === null || f.ironMg === null || f.calciumMg === null,
    );
    assert.ok(withNullMicro, "Catalog must explicitly represent unmeasured micronutrients as null");
    const scaled = scaleFoodNutrition(withNullMicro!, 2);
    if (withNullMicro!.vitaminCMg === null) assert.equal(scaled.vitaminCMg, null);
    if (withNullMicro!.ironMg === null) assert.equal(scaled.ironMg, null);
    if (withNullMicro!.calciumMg === null) assert.equal(scaled.calciumMg, null);
    assert.equal(scaled.calories, Math.round(withNullMicro!.calories * 2));
  });

  it("parses natural-language meals accurately without fabricating unstated ingredients", () => {
    const parsed = parseNaturalLanguageMeal("I had two eggs, two slices of toast and a cup of coffee");
    assert.equal(parsed.candidates.length, 3);
    assert.equal(parsed.candidates[0].quantity, 2);
    assert.equal(parsed.candidates[0].matchedFood?.id, "fd-egg-large");
    assert.equal(parsed.candidates[1].quantity, 2);
    assert.equal(parsed.candidates[1].matchedFood?.id, "fd-toast-wholewheat");
    assert.equal(parsed.candidates[2].quantity, 1);
    assert.equal(parsed.candidates[2].matchedFood?.id, "fd-coffee-black");
  });

  it("computes recipe per-serving nutrition, enforces allergen filters + safety warning, and deducts pantry items from grocery list", () => {
    const recCalc = calculateRecipeNutrition({
      servingsYield: 2,
      ingredients: [
        { foodId: "fd-oats-rolled", foodName: "Rolled Oats", servings: 2 },
        { foodId: "fd-greek-yogurt", foodName: "Greek Yogurt", servings: 2 },
      ],
    });
    assert.ok(recCalc.perServing.calories > 150);
    assert.ok(recCalc.perServing.proteinG > 15);

    const plan = generateEditableMealPlan({
      dietary: {
        diet: "vegan",
        allergies: ["nuts", "dairy"],
        dislikes: ["broccoli"],
        calorieTarget: 950,
        proteinTargetG: 90,
      },
    });
    assert.ok(plan.safetyWarning && plan.safetyWarning.length > 10);
    assert.ok(plan.allergenDisclaimer.length > 10);
    for (const m of plan.meals) {
      assert.ok(!m.foodItems.some((i) => /chicken|salmon|egg|yogurt|dairy|almond|peanut/i.test(i.name)));
    }

    const groceries = consolidateGroceryList(
      plan.meals,
      [{ id: "p1", name: "Rolled Oats", quantity: 500, unit: "g" }],
    );
    assert.ok(!groceries.some((g) => g.name.toLowerCase().includes("rolled oats")));
  });

  it("prevents double-counting active calories when wearable active kcal is imported", () => {
    const seed = createSeed();
    const withWearable = computeEnergyExpenditureBreakdown({
      profile: seed.profile,
      occupation: seed.occupation,
      todaysActiveMinutes: 60,
      importedWearableActiveKcal: 420,
    });
    assert.equal(withWearable.activeEnergyEstimateKcal, 420);
    assert.match(withWearable.activeSource, /wearable/i);

    const withoutWearable = computeEnergyExpenditureBreakdown({
      profile: seed.profile,
      occupation: seed.occupation,
      todaysActiveMinutes: 60,
    });
    assert.ok(withoutWearable.activeEnergyEstimateKcal > 0);
    assert.match(withoutWearable.activeSource, /estimate/i);
  });
});
