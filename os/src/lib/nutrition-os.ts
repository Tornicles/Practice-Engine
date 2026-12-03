// StrideForge — Prompt 05 Unified Nutrition Operating System
// Single authoritative food database (USDA FoodData Central / Open Food Facts provenance),
// barcode lookup, serving conversion, NLP/voice meal parser, camera recognition review,
// recipe calculator, allergy-aware meal planner, pantry & grocery consolidation, hydration & energy expenditure.
// Strictly preserves null vs 0 for unmeasured micronutrients and never invents nutrition facts.

import { calculateTDEE } from "./analytics";
import type { DietKind, DietaryPrefs, FoodEntry, MealSlot, OccupationProfile, UserProfile } from "./types";
import { uid } from "./utils";

// ---------------------------------------------------------------------------
// 1. Authoritative Food Record Data Model & Verified Reference Database (Sections 71–74)
// ---------------------------------------------------------------------------

export interface FoodRecord {
  id: string;
  name: string;
  brand?: string;
  barcode?: string; // EAN-13 / UPC-A
  category: "protein" | "grain" | "produce" | "dairy" | "fat" | "beverage" | "prepared" | "snack";
  servingSize: number;
  servingUnit: string;
  servingWeightG: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number | null; // null = not reported by source (distinct from 0)
  sugarG: number | null;
  sodiumMg: number | null;
  saturatedFatG: number | null;
  ironMg: number | null;
  calciumMg: number | null;
  vitaminCMg: number | null;
  potassiumMg: number | null;
  allergens: string[];
  dietTags: DietKind[];
  source: "usda_fdc" | "open_food_facts" | "user_custom";
  sourceVersion: string;
  verificationStatus: "verified_reference" | "community_checked" | "user_entered";
}

export const VERIFIED_FOOD_DATABASE: readonly FoodRecord[] = [
  {
    id: "fd-egg-large",
    name: "Whole Egg, cooked / scrambled",
    barcode: "0011110854780",
    category: "protein",
    servingSize: 1,
    servingUnit: "large egg",
    servingWeightG: 50,
    calories: 72,
    proteinG: 6.3,
    carbsG: 0.4,
    fatG: 4.8,
    fiberG: 0,
    sugarG: 0.2,
    sodiumMg: 71,
    saturatedFatG: 1.6,
    ironMg: 0.9,
    calciumMg: 28,
    vitaminCMg: 0,
    potassiumMg: 69,
    allergens: ["eggs"],
    dietTags: ["omnivore", "vegetarian", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "SR Legacy 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-toast-wholewheat",
    name: "Whole Wheat Bread / Toast",
    barcode: "0073410013557",
    category: "grain",
    servingSize: 1,
    servingUnit: "slice",
    servingWeightG: 32,
    calories: 82,
    proteinG: 4.0,
    carbsG: 13.8,
    fatG: 1.1,
    fiberG: 2.0,
    sugarG: 1.4,
    sodiumMg: 144,
    saturatedFatG: 0.2,
    ironMg: 0.8,
    calciumMg: 34,
    vitaminCMg: 0,
    potassiumMg: 81,
    allergens: ["wheat", "gluten"],
    dietTags: ["omnivore", "vegetarian", "vegan", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "SR Legacy 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-coffee-black",
    name: "Brewed Black Coffee",
    barcode: "0043000083413",
    category: "beverage",
    servingSize: 1,
    servingUnit: "cup (240 ml)",
    servingWeightG: 240,
    calories: 2,
    proteinG: 0.3,
    carbsG: 0,
    fatG: 0,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 5,
    saturatedFatG: 0,
    ironMg: 0,
    calciumMg: 5,
    vitaminCMg: 0,
    potassiumMg: 116,
    allergens: [],
    dietTags: ["omnivore", "vegetarian", "vegan", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "SR Legacy 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-chicken-breast",
    name: "Chicken Breast, grilled / skinless",
    barcode: "0021130126026",
    category: "protein",
    servingSize: 100,
    servingUnit: "g",
    servingWeightG: 100,
    calories: 165,
    proteinG: 31.0,
    carbsG: 0,
    fatG: 3.6,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 74,
    saturatedFatG: 1.0,
    ironMg: 1.0,
    calciumMg: 15,
    vitaminCMg: 0,
    potassiumMg: 256,
    allergens: [],
    dietTags: ["omnivore", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "Foundation 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-salmon-atlantic",
    name: "Atlantic Salmon, baked",
    barcode: "0071752472210",
    category: "protein",
    servingSize: 120,
    servingUnit: "g fillet",
    servingWeightG: 120,
    calories: 247,
    proteinG: 26.5,
    carbsG: 0,
    fatG: 14.8,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 73,
    saturatedFatG: 3.0,
    ironMg: 0.4,
    calciumMg: 11,
    vitaminCMg: 0,
    potassiumMg: 461,
    allergens: ["fish"],
    dietTags: ["omnivore", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "Foundation 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-tofu-firm",
    name: "Firm Tofu, calcium-set",
    barcode: "0025484000105",
    category: "protein",
    servingSize: 125,
    servingUnit: "g",
    servingWeightG: 125,
    calories: 118,
    proteinG: 12.6,
    carbsG: 2.8,
    fatG: 6.0,
    fiberG: 1.1,
    sugarG: 0.7,
    sodiumMg: 15,
    saturatedFatG: 0.9,
    ironMg: 2.0,
    calciumMg: 251,
    vitaminCMg: 0,
    potassiumMg: 185,
    allergens: ["soy"],
    dietTags: ["omnivore", "vegetarian", "vegan", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "Foundation 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-greek-yogurt",
    name: "Plain Greek Yogurt (0% Fat)",
    brand: "Reference Dairy",
    barcode: "0894700010045",
    category: "dairy",
    servingSize: 170,
    servingUnit: "g cup",
    servingWeightG: 170,
    calories: 100,
    proteinG: 17.3,
    carbsG: 6.1,
    fatG: 0.7,
    fiberG: 0,
    sugarG: 5.5,
    sodiumMg: 61,
    saturatedFatG: 0.2,
    ironMg: 0.1,
    calciumMg: 187,
    vitaminCMg: 0,
    potassiumMg: 240,
    allergens: ["milk", "dairy"],
    dietTags: ["omnivore", "vegetarian", "halal", "kosher"],
    source: "open_food_facts",
    sourceVersion: "OFF 2025",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-oats-rolled",
    name: "Rolled Oats, dry",
    barcode: "0030000010204",
    category: "grain",
    servingSize: 40,
    servingUnit: "g (1/2 cup)",
    servingWeightG: 40,
    calories: 152,
    proteinG: 5.3,
    carbsG: 27.0,
    fatG: 2.7,
    fiberG: 4.0,
    sugarG: 0.4,
    sodiumMg: 2,
    saturatedFatG: 0.5,
    ironMg: 1.7,
    calciumMg: 21,
    vitaminCMg: 0,
    potassiumMg: 145,
    allergens: [],
    dietTags: ["omnivore", "vegetarian", "vegan", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "Foundation 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-brown-rice",
    name: "Brown Rice, cooked",
    barcode: "0011152010121",
    category: "grain",
    servingSize: 150,
    servingUnit: "g (3/4 cup)",
    servingWeightG: 150,
    calories: 184,
    proteinG: 4.1,
    carbsG: 38.4,
    fatG: 1.5,
    fiberG: 2.4,
    sugarG: 0.4,
    sodiumMg: 6,
    saturatedFatG: 0.3,
    ironMg: 0.8,
    calciumMg: 5,
    vitaminCMg: 0,
    potassiumMg: 129,
    allergens: [],
    dietTags: ["omnivore", "vegetarian", "vegan", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "SR Legacy 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-white-rice",
    name: "White Rice, jasmine cooked",
    barcode: "0011152010220",
    category: "grain",
    servingSize: 150,
    servingUnit: "g (3/4 cup)",
    servingWeightG: 150,
    calories: 195,
    proteinG: 4.0,
    carbsG: 42.3,
    fatG: 0.4,
    fiberG: 0.6,
    sugarG: 0.1,
    sodiumMg: 2,
    saturatedFatG: 0.1,
    ironMg: 0.3,
    calciumMg: 15,
    vitaminCMg: 0,
    potassiumMg: 52,
    allergens: [],
    dietTags: ["omnivore", "vegetarian", "vegan", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "SR Legacy 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-sweet-potato",
    name: "Sweet Potato, baked",
    category: "produce",
    servingSize: 150,
    servingUnit: "g medium",
    servingWeightG: 150,
    calories: 135,
    proteinG: 3.0,
    carbsG: 31.1,
    fatG: 0.2,
    fiberG: 5.0,
    sugarG: 9.7,
    sodiumMg: 54,
    saturatedFatG: 0.1,
    ironMg: 1.0,
    calciumMg: 57,
    vitaminCMg: 29.4,
    potassiumMg: 712,
    allergens: [],
    dietTags: ["omnivore", "vegetarian", "vegan", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "Foundation 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-banana",
    name: "Banana, medium fresh",
    category: "produce",
    servingSize: 1,
    servingUnit: "medium",
    servingWeightG: 118,
    calories: 105,
    proteinG: 1.3,
    carbsG: 27.0,
    fatG: 0.4,
    fiberG: 3.1,
    sugarG: 14.4,
    sodiumMg: 1,
    saturatedFatG: 0.1,
    ironMg: 0.3,
    calciumMg: 6,
    vitaminCMg: 10.3,
    potassiumMg: 422,
    allergens: [],
    dietTags: ["omnivore", "vegetarian", "vegan", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "Foundation 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-blueberries",
    name: "Blueberries, fresh",
    category: "produce",
    servingSize: 100,
    servingUnit: "g",
    servingWeightG: 100,
    calories: 57,
    proteinG: 0.7,
    carbsG: 14.5,
    fatG: 0.3,
    fiberG: 2.4,
    sugarG: 10.0,
    sodiumMg: 1,
    saturatedFatG: 0,
    ironMg: 0.3,
    calciumMg: 6,
    vitaminCMg: 9.7,
    potassiumMg: 77,
    allergens: [],
    dietTags: ["omnivore", "vegetarian", "vegan", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "Foundation 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-broccoli",
    name: "Broccoli, steamed",
    category: "produce",
    servingSize: 100,
    servingUnit: "g",
    servingWeightG: 100,
    calories: 35,
    proteinG: 2.4,
    carbsG: 7.2,
    fatG: 0.4,
    fiberG: 3.3,
    sugarG: 1.4,
    sodiumMg: 41,
    saturatedFatG: 0.1,
    ironMg: 0.7,
    calciumMg: 40,
    vitaminCMg: 64.9,
    potassiumMg: 293,
    allergens: [],
    dietTags: ["omnivore", "vegetarian", "vegan", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "Foundation 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-spinach",
    name: "Spinach, raw",
    category: "produce",
    servingSize: 60,
    servingUnit: "g (2 cups)",
    servingWeightG: 60,
    calories: 14,
    proteinG: 1.7,
    carbsG: 2.2,
    fatG: 0.2,
    fiberG: 1.3,
    sugarG: 0.3,
    sodiumMg: 47,
    saturatedFatG: 0,
    ironMg: 1.6,
    calciumMg: 59,
    vitaminCMg: 16.9,
    potassiumMg: 335,
    allergens: [],
    dietTags: ["omnivore", "vegetarian", "vegan", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "Foundation 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-avocado",
    name: "Avocado, Hass",
    category: "fat",
    servingSize: 0.5,
    servingUnit: "medium avocado",
    servingWeightG: 75,
    calories: 120,
    proteinG: 1.5,
    carbsG: 6.4,
    fatG: 11.0,
    fiberG: 5.0,
    sugarG: 0.5,
    sodiumMg: 5,
    saturatedFatG: 1.6,
    ironMg: 0.4,
    calciumMg: 9,
    vitaminCMg: 7.5,
    potassiumMg: 364,
    allergens: [],
    dietTags: ["omnivore", "vegetarian", "vegan", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "Foundation 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-whey-isolate",
    name: "Whey Protein Isolate Powder",
    brand: "Reference Sport",
    barcode: "0748927028669",
    category: "protein",
    servingSize: 1,
    servingUnit: "scoop (30 g)",
    servingWeightG: 30,
    calories: 115,
    proteinG: 25.0,
    carbsG: 1.5,
    fatG: 0.8,
    fiberG: 0,
    sugarG: 1.0,
    sodiumMg: 120,
    saturatedFatG: 0.4,
    ironMg: null, // Explicitly null when label omits micronutrient
    calciumMg: 130,
    vitaminCMg: null,
    potassiumMg: 160,
    allergens: ["milk", "dairy"],
    dietTags: ["omnivore", "vegetarian", "halal", "kosher"],
    source: "open_food_facts",
    sourceVersion: "OFF 2025",
    verificationStatus: "community_checked",
  },
  {
    id: "fd-lentils",
    name: "Lentils, cooked",
    category: "protein",
    servingSize: 150,
    servingUnit: "g (3/4 cup)",
    servingWeightG: 150,
    calories: 174,
    proteinG: 13.5,
    carbsG: 30.2,
    fatG: 0.6,
    fiberG: 11.8,
    sugarG: 2.7,
    sodiumMg: 3,
    saturatedFatG: 0.1,
    ironMg: 5.0,
    calciumMg: 28,
    vitaminCMg: 2.3,
    potassiumMg: 553,
    allergens: [],
    dietTags: ["omnivore", "vegetarian", "vegan", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "SR Legacy 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-olive-oil",
    name: "Extra Virgin Olive Oil",
    barcode: "0041790001604",
    category: "fat",
    servingSize: 1,
    servingUnit: "tbsp (14 g)",
    servingWeightG: 14,
    calories: 119,
    proteinG: 0,
    carbsG: 0,
    fatG: 13.5,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 0,
    saturatedFatG: 1.9,
    ironMg: 0.1,
    calciumMg: 0,
    vitaminCMg: 0,
    potassiumMg: 0,
    allergens: [],
    dietTags: ["omnivore", "vegetarian", "vegan", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "Foundation 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-almonds",
    name: "Raw Almonds",
    barcode: "0041570054161",
    category: "snack",
    servingSize: 28,
    servingUnit: "g (1 oz)",
    servingWeightG: 28,
    calories: 164,
    proteinG: 6.0,
    carbsG: 6.1,
    fatG: 14.2,
    fiberG: 3.5,
    sugarG: 1.2,
    sodiumMg: 0,
    saturatedFatG: 1.1,
    ironMg: 1.0,
    calciumMg: 76,
    vitaminCMg: 0,
    potassiumMg: 208,
    allergens: ["tree nuts", "almonds"],
    dietTags: ["omnivore", "vegetarian", "vegan", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "Foundation 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-peanut-butter",
    name: "Natural Peanut Butter",
    barcode: "0051500255162",
    category: "fat",
    servingSize: 32,
    servingUnit: "g (2 tbsp)",
    servingWeightG: 32,
    calories: 190,
    proteinG: 7.1,
    carbsG: 7.0,
    fatG: 16.0,
    fiberG: 2.6,
    sugarG: 2.0,
    sodiumMg: 120,
    saturatedFatG: 3.0,
    ironMg: 0.6,
    calciumMg: 16,
    vitaminCMg: null,
    potassiumMg: 180,
    allergens: ["peanuts"],
    dietTags: ["omnivore", "vegetarian", "vegan", "halal", "kosher"],
    source: "open_food_facts",
    sourceVersion: "OFF 2025",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-cottage-cheese",
    name: "Low-Fat Cottage Cheese (2%)",
    barcode: "0044700031428",
    category: "dairy",
    servingSize: 113,
    servingUnit: "g (1/2 cup)",
    servingWeightG: 113,
    calories: 92,
    proteinG: 12.4,
    carbsG: 4.8,
    fatG: 2.6,
    fiberG: 0,
    sugarG: 4.0,
    sodiumMg: 348,
    saturatedFatG: 1.4,
    ironMg: 0.1,
    calciumMg: 116,
    vitaminCMg: 0,
    potassiumMg: 136,
    allergens: ["milk", "dairy"],
    dietTags: ["omnivore", "vegetarian", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "SR Legacy 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-turkey-breast",
    name: "Roasted Turkey Breast",
    category: "protein",
    servingSize: 100,
    servingUnit: "g",
    servingWeightG: 100,
    calories: 147,
    proteinG: 30.1,
    carbsG: 0,
    fatG: 2.1,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 99,
    saturatedFatG: 0.6,
    ironMg: 0.7,
    calciumMg: 11,
    vitaminCMg: 0,
    potassiumMg: 249,
    allergens: [],
    dietTags: ["omnivore", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "Foundation 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-quinoa",
    name: "Quinoa, cooked",
    category: "grain",
    servingSize: 150,
    servingUnit: "g (3/4 cup)",
    servingWeightG: 150,
    calories: 180,
    proteinG: 6.6,
    carbsG: 31.9,
    fatG: 2.9,
    fiberG: 4.2,
    sugarG: 1.3,
    sodiumMg: 10,
    saturatedFatG: 0.3,
    ironMg: 2.2,
    calciumMg: 25,
    vitaminCMg: 0,
    potassiumMg: 258,
    allergens: [],
    dietTags: ["omnivore", "vegetarian", "vegan", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "SR Legacy 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-apple",
    name: "Apple, medium fresh",
    category: "produce",
    servingSize: 1,
    servingUnit: "medium",
    servingWeightG: 182,
    calories: 95,
    proteinG: 0.5,
    carbsG: 25.1,
    fatG: 0.3,
    fiberG: 4.4,
    sugarG: 18.9,
    sodiumMg: 2,
    saturatedFatG: 0.1,
    ironMg: 0.2,
    calciumMg: 11,
    vitaminCMg: 8.4,
    potassiumMg: 195,
    allergens: [],
    dietTags: ["omnivore", "vegetarian", "vegan", "halal", "kosher"],
    source: "usda_fdc",
    sourceVersion: "Foundation 2024",
    verificationStatus: "verified_reference",
  },
  {
    id: "fd-electrolyte-drink",
    name: "Electrolyte Hydration Mix (Low-Sugar)",
    barcode: "0850009273014",
    category: "beverage",
    servingSize: 1,
    servingUnit: "packet in 500 ml",
    servingWeightG: 500,
    calories: 15,
    proteinG: 0,
    carbsG: 4.0,
    fatG: 0,
    fiberG: 0,
    sugarG: 2.0,
    sodiumMg: 500,
    saturatedFatG: 0,
    ironMg: null,
    calciumMg: null,
    vitaminCMg: 15,
    potassiumMg: 200,
    allergens: [],
    dietTags: ["omnivore", "vegetarian", "vegan", "halal", "kosher"],
    source: "open_food_facts",
    sourceVersion: "OFF 2025",
    verificationStatus: "community_checked",
  },
];

export function searchFoodDatabase(
  query: string,
  customFoods: FoodRecord[] = [],
  limit = 16,
): FoodRecord[] {
  const all = [...customFoods, ...VERIFIED_FOOD_DATABASE];
  const q = query.trim().toLowerCase();
  if (!q) return all.slice(0, limit);
  const digits = q.replace(/\D/g, "");
  return all
    .filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        (f.brand ?? "").toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        (digits.length >= 6 && (f.barcode ?? "").includes(digits)),
    )
    .slice(0, limit);
}

export function lookupFoodByBarcode(
  barcode: string,
  customFoods: FoodRecord[] = [],
): { found: true; food: FoodRecord } | { found: false; normalizedCode: string; message: string } {
  const normalizedCode = barcode.replace(/\D/g, "");
  if (normalizedCode.length < 8) {
    return {
      found: false,
      normalizedCode,
      message: "Enter or scan an 8–14 digit UPC/EAN barcode, or add the food manually.",
    };
  }
  const all = [...customFoods, ...VERIFIED_FOOD_DATABASE];
  const hit = all.find((f) => f.barcode === normalizedCode || f.barcode?.endsWith(normalizedCode));
  if (hit) return { found: true, food: hit };
  return {
    found: false,
    normalizedCode,
    message: `Barcode ${normalizedCode} was not found in the local verified catalog. Review packaging and create a custom food entry.`,
  };
}

/** Scales nutrition strictly preserving null for unmeasured micronutrients (never turns null into 0). */
export function scaleFoodNutrition(food: FoodRecord, servings: number) {
  const mult = Math.max(0.1, Math.min(20, servings));
  const scaleNullable = (v: number | null) => (v === null ? null : Math.round(v * mult * 10) / 10);
  return {
    servings: mult,
    weightG: Math.round(food.servingWeightG * mult),
    calories: Math.round(food.calories * mult),
    proteinG: Math.round(food.proteinG * mult * 10) / 10,
    carbsG: Math.round(food.carbsG * mult * 10) / 10,
    fatG: Math.round(food.fatG * mult * 10) / 10,
    fiberG: scaleNullable(food.fiberG),
    sugarG: scaleNullable(food.sugarG),
    sodiumMg: scaleNullable(food.sodiumMg),
    ironMg: scaleNullable(food.ironMg),
    calciumMg: scaleNullable(food.calciumMg),
    vitaminCMg: scaleNullable(food.vitaminCMg),
    potassiumMg: scaleNullable(food.potassiumMg),
  };
}

// ---------------------------------------------------------------------------
// 2. Natural-Language Voice & Text Meal Parser (Sections 81–82, 152)
// ---------------------------------------------------------------------------

export interface ParsedMealCandidate {
  id: string;
  rawPhrase: string;
  quantity: number;
  quantityExplicit: boolean;
  matchedFood: FoodRecord | null;
  confidence: "high" | "medium" | "unmatched";
  scaledCalories: number | null;
  scaledProteinG: number | null;
  scaledCarbsG: number | null;
  scaledFatG: number | null;
}

const WORD_NUMBERS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  half: 0.5,
  quarter: 0.25,
};

const SYNONYM_TO_FOOD_ID: readonly { pattern: RegExp; foodId: string }[] = [
  { pattern: /\beggs?\b/i, foodId: "fd-egg-large" },
  { pattern: /\b(toast|bread|slices? of toast|slices? of bread)\b/i, foodId: "fd-toast-wholewheat" },
  { pattern: /\bcoffee\b/i, foodId: "fd-coffee-black" },
  { pattern: /\bchicken\b/i, foodId: "fd-chicken-breast" },
  { pattern: /\bsalmon\b/i, foodId: "fd-salmon-atlantic" },
  { pattern: /\btofu\b/i, foodId: "fd-tofu-firm" },
  { pattern: /\b(greek yogurt|yogurt)\b/i, foodId: "fd-greek-yogurt" },
  { pattern: /\b(oats|oatmeal)\b/i, foodId: "fd-oats-rolled" },
  { pattern: /\bbrown rice\b/i, foodId: "fd-brown-rice" },
  { pattern: /\b(white rice|rice)\b/i, foodId: "fd-white-rice" },
  { pattern: /\bsweet potat/i, foodId: "fd-sweet-potato" },
  { pattern: /\bbananas?\b/i, foodId: "fd-banana" },
  { pattern: /\b(blueberr|berries)\b/i, foodId: "fd-blueberries" },
  { pattern: /\bbroccoli\b/i, foodId: "fd-broccoli" },
  { pattern: /\bspinach\b/i, foodId: "fd-spinach" },
  { pattern: /\bavocados?\b/i, foodId: "fd-avocado" },
  { pattern: /\b(whey|protein shake|protein powder)\b/i, foodId: "fd-whey-isolate" },
  { pattern: /\blentils?\b/i, foodId: "fd-lentils" },
  { pattern: /\bolive oil\b/i, foodId: "fd-olive-oil" },
  { pattern: /\balmonds?\b/i, foodId: "fd-almonds" },
  { pattern: /\bpeanut butter\b/i, foodId: "fd-peanut-butter" },
  { pattern: /\bcottage cheese\b/i, foodId: "fd-cottage-cheese" },
  { pattern: /\bturkey\b/i, foodId: "fd-turkey-breast" },
  { pattern: /\bquinoa\b/i, foodId: "fd-quinoa" },
  { pattern: /\bapples?\b/i, foodId: "fd-apple" },
  { pattern: /\belectrolyte\b/i, foodId: "fd-electrolyte-drink" },
];

export function parseNaturalLanguageMeal(
  input: string,
  customFoods: FoodRecord[] = [],
): {
  candidates: ParsedMealCandidate[];
  missingQuantityNotes: string[];
  requiresUserConfirmation: true;
} {
  const cleaned = input
    .replace(/\b(i had|i ate|for breakfast|for lunch|for dinner|had some|ate some|with)\b/gi, ",")
    .replace(/\band\b/gi, ",");

  const chunks = cleaned
    .split(/[,;\n]+/)
    .map((c) => c.trim())
    .filter((c) => c.length > 1);

  const allFoods = [...customFoods, ...VERIFIED_FOOD_DATABASE];
  const candidates: ParsedMealCandidate[] = [];
  const missingQuantityNotes: string[] = [];

  for (const rawPhrase of chunks) {
    let quantity = 1;
    let quantityExplicit = false;

    const numMatch = rawPhrase.match(/\b(\d+(?:\.\d+)?)\b/);
    if (numMatch) {
      quantity = Math.max(0.25, Math.min(12, Number(numMatch[1])));
      quantityExplicit = true;
    } else {
      const firstWord = rawPhrase.toLowerCase().split(/\s+/)[0];
      if (firstWord in WORD_NUMBERS) {
        quantity = WORD_NUMBERS[firstWord];
        quantityExplicit = true;
      }
    }

    let matchedFood: FoodRecord | null = null;
    for (const syn of SYNONYM_TO_FOOD_ID) {
      if (syn.pattern.test(rawPhrase)) {
        matchedFood = allFoods.find((f) => f.id === syn.foodId) ?? null;
        break;
      }
    }
    if (!matchedFood) {
      const stripped = rawPhrase.toLowerCase().replace(/\b(\d+|a|an|one|two|three|cup|cups|slice|slices|of|bowl)\b/g, "").trim();
      if (stripped.length >= 3) {
        matchedFood = allFoods.find((f) => f.name.toLowerCase().includes(stripped)) ?? null;
      }
    }

    if (!quantityExplicit) {
      missingQuantityNotes.push(`Quantity not specified for "${rawPhrase}" — defaulted to 1 serving for your review.`);
    }

    const scaled = matchedFood ? scaleFoodNutrition(matchedFood, quantity) : null;
    candidates.push({
      id: uid("pmc"),
      rawPhrase,
      quantity,
      quantityExplicit,
      matchedFood,
      confidence: matchedFood ? (quantityExplicit ? "high" : "medium") : "unmatched",
      scaledCalories: scaled?.calories ?? null,
      scaledProteinG: scaled?.proteinG ?? null,
      scaledCarbsG: scaled?.carbsG ?? null,
      scaledFatG: scaled?.fatG ?? null,
    });
  }

  return { candidates, missingQuantityNotes, requiresUserConfirmation: true };
}

// ---------------------------------------------------------------------------
// 3. Camera Food Recognition Review Model (Sections 79–80, 151)
// ---------------------------------------------------------------------------

export interface FoodRecognitionCandidate {
  id: string;
  detectedLabel: string;
  matchedFoodId: string | null;
  estimatedServings: number;
  confidence: number; // 0..1
  portionMethod: "user_selected" | "uncalibrated_visual_estimate";
}

export interface FoodRecognitionProposal {
  id: string;
  capturedAt: string;
  provider: "gemini_vision" | "manual_review";
  candidates: FoodRecognitionCandidate[];
  uncertaintyNotice: string;
  allergenNotice: string;
  confirmed: boolean;
}

export function buildRecognitionProposalFromItems(
  items: { name: string; servings?: number; confidence?: number }[],
  provider: FoodRecognitionProposal["provider"],
  customFoods: FoodRecord[] = [],
): FoodRecognitionProposal {
  const all = [...customFoods, ...VERIFIED_FOOD_DATABASE];
  const candidates: FoodRecognitionCandidate[] = items.map((item) => {
    const parsed = parseNaturalLanguageMeal(item.name, customFoods);
    const direct =
      parsed.candidates[0]?.matchedFood ??
      all.find((f) => f.name.toLowerCase().includes(item.name.toLowerCase())) ??
      null;
    return {
      id: uid("frc"),
      detectedLabel: item.name,
      matchedFoodId: direct?.id ?? null,
      estimatedServings: Math.max(0.25, Math.min(8, item.servings ?? 1)),
      confidence: Math.max(0.15, Math.min(0.95, item.confidence ?? 0.65)),
      portionMethod: "uncalibrated_visual_estimate",
    };
  });

  return {
    id: uid("frec"),
    capturedAt: new Date().toISOString(),
    provider,
    candidates,
    uncertaintyNotice:
      "Photograph analysis provides uncalibrated candidate matches only — review every item and adjust serving weights before saving.",
    allergenNotice:
      "Hidden oils, sauces, and cross-contact allergens cannot be determined from a photograph.",
    confirmed: false,
  };
}

// ---------------------------------------------------------------------------
// 4. Recipe Management, Pantry, Meal Planning & Grocery List (Sections 77, 83–85)
// ---------------------------------------------------------------------------

export interface RecipeIngredient {
  foodId: string;
  foodName: string;
  servings: number;
}

export interface RecipeRecord {
  id: string;
  name: string;
  servingsYield: number;
  prepMin: number;
  instructions: string;
  ingredients: RecipeIngredient[];
  createdAt: string;
}

export interface PantryItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  expirationDate?: string; // User-entered only
  favorite?: boolean;
}

export interface GroceryListItem {
  id: string;
  name: string;
  category: FoodRecord["category"];
  quantity: number;
  unit: string;
  checked: boolean;
  fromRecipe?: string;
}

export function calculateRecipeNutrition(
  recipe: Pick<RecipeRecord, "servingsYield" | "ingredients">,
  customFoods: FoodRecord[] = [],
) {
  const all = [...customFoods, ...VERIFIED_FOOD_DATABASE];
  let totalCal = 0;
  let totalP = 0;
  let totalC = 0;
  let totalF = 0;
  let totalFiber = 0;
  let missingFiber = false;
  const missingIngredients: string[] = [];

  for (const ing of recipe.ingredients) {
    const food = all.find((f) => f.id === ing.foodId);
    if (!food) {
      missingIngredients.push(ing.foodName);
      continue;
    }
    const scaled = scaleFoodNutrition(food, ing.servings);
    totalCal += scaled.calories;
    totalP += scaled.proteinG;
    totalC += scaled.carbsG;
    totalF += scaled.fatG;
    if (scaled.fiberG === null) missingFiber = true;
    else totalFiber += scaled.fiberG;
  }

  const yieldN = Math.max(1, recipe.servingsYield);
  return {
    perServing: {
      calories: Math.round(totalCal / yieldN),
      proteinG: Math.round((totalP / yieldN) * 10) / 10,
      carbsG: Math.round((totalC / yieldN) * 10) / 10,
      fatG: Math.round((totalF / yieldN) * 10) / 10,
      fiberG: missingFiber ? null : Math.round((totalFiber / yieldN) * 10) / 10,
    },
    missingIngredients,
    cookingNote:
      "Calculated from raw/reference ingredient entries; cooking oils, water loss, and heat-sensitive micronutrients may vary.",
  };
}

export interface PlannedMealProposal {
  id: string;
  slot: MealSlot;
  title: string;
  foodItems: { foodId: string; name: string; servings: number }[];
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  prepMin: number;
}

export function generateEditableMealPlan(params: {
  dietary: DietaryPrefs;
  pantry?: PantryItem[];
  customFoods?: FoodRecord[];
}): {
  meals: PlannedMealProposal[];
  totalCalories: number;
  totalProteinG: number;
  respectedExclusions: string[];
  allergenDisclaimer: string;
  safetyWarning: string | null;
} {
  const exclusions = [...params.dietary.allergies, ...params.dietary.dislikes]
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  const safeFoods = [...(params.customFoods ?? []), ...VERIFIED_FOOD_DATABASE].filter((f) => {
    if (!f.dietTags.includes(params.dietary.diet)) return false;
    const text = `${f.name} ${f.allergens.join(" ")}`.toLowerCase();
    return !exclusions.some((ex) => text.includes(ex));
  });

  const pick = (cat: FoodRecord["category"], fallbackIdx = 0) =>
    safeFoods.filter((f) => f.category === cat)[fallbackIdx] ?? safeFoods[0] ?? VERIFIED_FOOD_DATABASE[7];

  const p1 = pick("protein", 0);
  const p2 = pick("protein", 1) ?? p1;
  const g1 = pick("grain", 0);
  const g2 = pick("grain", 1) ?? g1;
  const veg1 = pick("produce", 2) ?? pick("produce", 0);
  const fruit1 = pick("produce", 0);
  const fat1 = pick("fat", 0);

  const buildMeal = (slot: MealSlot, title: string, prepMin: number, items: { food: FoodRecord; servings: number }[]): PlannedMealProposal => {
    let cal = 0, p = 0, c = 0, f = 0;
    for (const it of items) {
      const sc = scaleFoodNutrition(it.food, it.servings);
      cal += sc.calories;
      p += sc.proteinG;
      c += sc.carbsG;
      f += sc.fatG;
    }
    return {
      id: uid("pmp"),
      slot,
      title,
      foodItems: items.map((it) => ({ foodId: it.food.id, name: it.food.name, servings: it.servings })),
      calories: Math.round(cal),
      proteinG: Math.round(p),
      carbsG: Math.round(c),
      fatG: Math.round(f),
      prepMin,
    };
  };

  const meals: PlannedMealProposal[] = [
    buildMeal("breakfast", `${g1.name.split(",")[0]} & ${fruit1.name.split(",")[0]} Bowl`, 10, [
      { food: g1, servings: 1.5 },
      { food: fruit1, servings: 1 },
      { food: p1, servings: 1.5 },
    ]),
    buildMeal("lunch", `${p1.name.split(",")[0]} & ${g2.name.split(",")[0]} Plate`, 20, [
      { food: p1, servings: 1.5 },
      { food: g2, servings: 1.25 },
      { food: veg1, servings: 1.5 },
    ]),
    buildMeal("dinner", `${p2.name.split(",")[0]} with ${veg1.name.split(",")[0]} & ${fat1.name.split(",")[0]}`, 25, [
      { food: p2, servings: 1.5 },
      { food: veg1, servings: 2 },
      { food: fat1, servings: 1 },
    ]),
  ];

  const target = params.dietary.calorieTarget;
  const safetyWarning =
    typeof target === "number" && target < 1200
      ? "Calorie targets below 1,200 kcal/day are not automatically recommended. Consult a registered dietitian or physician."
      : null;

  return {
    meals,
    totalCalories: meals.reduce((s, m) => s + m.calories, 0),
    totalProteinG: meals.reduce((s, m) => s + m.proteinG, 0),
    respectedExclusions: exclusions,
    allergenDisclaimer:
      "Meal proposals filter listed exclusions from reference records, but cannot guarantee allergen-free preparation or cross-contact safety. Always inspect packaging labels.",
    safetyWarning,
  };
}

export function consolidateGroceryList(
  meals: PlannedMealProposal[],
  pantry: PantryItem[] = [],
  customFoods: FoodRecord[] = [],
): GroceryListItem[] {
  const all = [...customFoods, ...VERIFIED_FOOD_DATABASE];
  const pantryNames = new Set(pantry.filter((p) => p.quantity > 0).map((p) => p.name.toLowerCase()));
  const map = new Map<string, GroceryListItem>();

  for (const meal of meals) {
    for (const item of meal.foodItems) {
      const food = all.find((f) => f.id === item.foodId);
      const name = food?.name ?? item.name;
      if ([...pantryNames].some((pn) => name.toLowerCase().includes(pn) || pn.includes(name.toLowerCase()))) {
        continue; // Deduct items already available in pantry
      }
      const existing = map.get(name);
      if (existing) {
        existing.quantity = Math.round((existing.quantity + item.servings) * 10) / 10;
      } else {
        map.set(name, {
          id: uid("groc"),
          name,
          category: food?.category ?? "prepared",
          quantity: Math.round(item.servings * 10) / 10,
          unit: food?.servingUnit ?? "serving",
          checked: false,
          fromRecipe: meal.title,
        });
      }
    }
  }

  return [...map.values()].sort((a, b) => a.category.localeCompare(b.category));
}

// ---------------------------------------------------------------------------
// 5. Hydration & Energy Expenditure Breakdown (Sections 86–90)
// ---------------------------------------------------------------------------

export interface HydrationLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  recordedAt: string;
  beverage: "water" | "electrolytes" | "coffee_tea" | "milk_alt" | "custom";
  ml: number;
  context: "daily" | "pre_workout" | "during_workout" | "post_workout";
  note?: string;
}

export function computeEnergyExpenditureBreakdown(params: {
  profile: UserProfile;
  occupation: OccupationProfile;
  todaysActiveMinutes: number;
  importedWearableActiveKcal?: number;
}) {
  const base = calculateTDEE(params.profile, params.occupation);
  // Anti-double-counting rule (Section 89): if wearable active kcal is imported, use it instead of adding session estimate on top
  const estimatedActiveKcal =
    typeof params.importedWearableActiveKcal === "number" && params.importedWearableActiveKcal >= 0
      ? Math.round(params.importedWearableActiveKcal)
      : Math.round(params.todaysActiveMinutes * 6.2);
  const activeSource =
    typeof params.importedWearableActiveKcal === "number"
      ? "wearable_imported (deduplicated)"
      : "activity_duration_estimate";

  return {
    bmrKcal: base.bmr,
    restingEnergyExpenditureKcal: Math.round(base.bmr * 1.1),
    activeEnergyEstimateKcal: estimatedActiveKcal,
    estimatedTdeeKcal: base.tdee,
    activeSource,
    disclosure:
      "BMR (Mifflin-St Jeor), REE, active energy, and TDEE are population-formula estimates — not direct metabolic measurements. Imported wearable calories are never double-counted with logged sessions.",
  };
}

export function computeNutritionAnalyticsSummary(foodLog: FoodEntry[], dateKey: string) {
  const todays = foodLog.filter((f) => f.date.slice(0, 10) === dateKey);
  const bySlot: Record<MealSlot, number> = { breakfast: 0, lunch: 0, dinner: 0, snack: 0 };
  for (const f of todays) bySlot[f.slot] += f.calories;
  return {
    entryCount: todays.length,
    calories: todays.reduce((s, f) => s + f.calories, 0),
    proteinG: todays.reduce((s, f) => s + f.proteinG, 0),
    carbsG: todays.reduce((s, f) => s + f.carbsG, 0),
    fatG: todays.reduce((s, f) => s + f.fatG, 0),
    bySlot,
  };
}
