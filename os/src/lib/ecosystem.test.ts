import test from "node:test";
import assert from "node:assert/strict";
import {
  ACADEMY_COURSES,
  DEFAULT_TRAINER_CLIENTS,
  canTrainerViewCategory,
  filterClientDataByConsent,
  gradeAcademyQuiz,
} from "./ecosystem";

test("RBAC & consent engine enforces per-category client consent and revocation", () => {
  const client = DEFAULT_TRAINER_CLIENTS[0];
  assert.equal(canTrainerViewCategory("coach", client.consents, "routes"), true);
  assert.equal(canTrainerViewCategory("coach", client.consents, "clips"), false);
  assert.equal(canTrainerViewCategory("athlete", client.consents, "routes"), false);

  // Simulate client revoking routes consent
  const revoked = { ...client, consents: { ...client.consents, routes: false } };
  const filtered = filterClientDataByConsent("coach", revoked);
  assert.equal(filtered.routeKm, null);
  assert.equal(filtered.workouts, client.recentWorkoutCount);
  assert.equal(filtered.clips, null);
});

test("gradeAcademyQuiz grades answers deterministically and enforces 70% pass bar", () => {
  const course = ACADEMY_COURSES[0];
  const perfect = gradeAcademyQuiz(course, {
    "q-anat-1": 1,
    "q-anat-2": 1,
  });
  assert.equal(perfect.percent, 100);
  assert.equal(perfect.passed, true);

  const failed = gradeAcademyQuiz(course, {
    "q-anat-1": 0,
    "q-anat-2": 0,
  });
  assert.equal(failed.percent, 0);
  assert.equal(failed.passed, false);
});
