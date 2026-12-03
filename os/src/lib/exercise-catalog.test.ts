import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveAnimationArchetype } from "./exercise-animation";
import {
  EXERCISE_KNOWLEDGE_CATALOG,
  exerciseKnowledgeById,
  findEquipmentSubstitutions,
  searchExerciseCatalog,
  validateExerciseImport,
} from "./exercise-catalog";
import { EXERCISES } from "./exercises";

describe("Prompt 01 Exercise Knowledge Engine", () => {
  it("contains 122 distinct validated exercises and preserves all 41 original IDs", () => {
    assert.equal(EXERCISE_KNOWLEDGE_CATALOG.length, 122);
    const uniqueIds = new Set(EXERCISE_KNOWLEDGE_CATALOG.map((e) => e.id));
    assert.equal(uniqueIds.size, 122);

    for (const base of EXERCISES) {
      assert.ok(exerciseKnowledgeById.has(base.id), `Original exercise ID missing: ${base.id}`);
    }

    for (const ex of EXERCISE_KNOWLEDGE_CATALOG) {
      assert.ok(ex.setup.length > 5, `Missing setup on ${ex.id}`);
      assert.ok(ex.executionSteps.length >= 2, `Missing steps on ${ex.id}`);
      assert.ok(ex.breathing.length > 5, `Missing breathing on ${ex.id}`);
      assert.ok(ex.commonMistakes.length >= 1, `Missing mistakes on ${ex.id}`);
      assert.ok(ex.detailedZones.length >= 1, `Missing detailed zones on ${ex.id}`);
      assert.ok(ex.license.length > 0, `Missing license on ${ex.id}`);
      assert.ok(resolveAnimationArchetype(ex.id).length > 0, `Invalid archetype on ${ex.id}`);
    }
  });

  it("supports fast offline multi-filter search across aliases, detailed zones, low-impact, and seated", () => {
    const byAlias = searchExerciseCatalog(EXERCISE_KNOWLEDGE_CATALOG, { query: "air squat" });
    assert.ok(byAlias.some((e) => e.id === "squat"));

    const seated = searchExerciseCatalog(EXERCISE_KNOWLEDGE_CATALOG, { seatedOnly: true });
    assert.ok(seated.length >= 4);
    assert.ok(seated.every((e) => e.accessibleSeated || e.category === "seated"));

    const lowImpact = searchExerciseCatalog(EXERCISE_KNOWLEDGE_CATALOG, { lowImpactOnly: true });
    assert.ok(lowImpact.every((e) => e.impact === "low"));

    const glutes = searchExerciseCatalog(EXERCISE_KNOWLEDGE_CATALOG, { detailedZone: "glutes" });
    assert.ok(glutes.length >= 8);
    assert.ok(glutes.every((e) => e.detailedZones.includes("glutes")));
  });

  it("finds movement-pattern and muscle-preserving equipment substitutions", () => {
    const subs = findEquipmentSubstitutions("db-press", {
      bodyweight: true,
      dumbbells: false,
      bands: false,
      chair: false,
      pullupBar: false,
      kettlebell: false,
    });
    assert.ok(subs.length >= 1);
    assert.equal(subs[0].replacement.pattern, "push");
    assert.ok(subs[0].replacement.equipment.includes("bodyweight"));
    assert.ok(subs[0].differenceSummary.length > 5);
  });

  it("validates JSON and CSV exercise imports with duplicate skipping and strict rollback on errors", () => {
    const jsonInput = JSON.stringify([
      {
        name: "Goblet Squat", // duplicate of existing catalog exercise
        muscles: ["legs"],
        pattern: "squat",
        equipment: ["dumbbells"],
        level: 1,
        impact: "low",
        cues: ["Chest tall"],
      },
      {
        name: "Tempo Box Squat",
        muscles: ["legs", "glutes"],
        pattern: "squat",
        equipment: ["chair"],
        level: 1,
        impact: "low",
        cues: ["Sit back smoothly", "Pause 1 second"],
      },
    ]);
    const resJson = validateExerciseImport(jsonInput, EXERCISE_KNOWLEDGE_CATALOG, true);
    assert.equal(resJson.rolledBack, false);
    assert.equal(resJson.accepted.length, 1);
    assert.equal(resJson.duplicatesSkipped.length, 1);
    assert.equal(resJson.accepted[0].name, "Tempo Box Squat");

    const csvInput = [
      "name,muscles,pattern,equipment,level,impact,cues",
      "Band Pallof March,core,core,bands,1,low,Keep ribs stacked|Move slow",
    ].join("\n");
    const resCsv = validateExerciseImport(csvInput, EXERCISE_KNOWLEDGE_CATALOG, true);
    assert.equal(resCsv.rolledBack, false);
    assert.equal(resCsv.accepted.length, 1);
    assert.equal(resCsv.accepted[0].pattern, "core");

    // Malformed row triggers atomic rollback in strict mode (0 accepted)
    const badJson = JSON.stringify([{ name: "A", pattern: "squat", muscles: [] }]);
    const resBad = validateExerciseImport(badJson, EXERCISE_KNOWLEDGE_CATALOG, true);
    assert.equal(resBad.rolledBack, true);
    assert.equal(resBad.accepted.length, 0);
    assert.ok(resBad.errors.length >= 1);
  });
});
