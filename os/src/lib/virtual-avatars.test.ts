import assert from "node:assert/strict";
import test from "node:test";
import { WORKOUT_COMPANIONS } from "./companions";
import {
  adaptGraphicsForThermalAndBattery,
  ASSET_LICENSE_INVENTORY,
  COACHING_PERSONALITIES,
  CHARACTER_VOICES,
  createDefaultPersonalAvatar,
  GRAPHICS_QUALITY_PROFILES,
  validateAvatarAsset,
  VIRTUAL_AVATAR_LIBRARY,
} from "./virtual-avatars";

test("VIRTUAL_AVATAR_LIBRARY provides 20 genuinely animated avatars preserving all 6 Prompt 01 companions", () => {
  assert.equal(VIRTUAL_AVATAR_LIBRARY.length, 20);
  const preserved = VIRTUAL_AVATAR_LIBRARY.slice(0, 6);
  for (let i = 0; i < 6; i++) {
    assert.equal(preserved[i].preservedCompanionId, WORKOUT_COMPANIONS[i].id);
    assert.equal(preserved[i].conceptArtPath, WORKOUT_COMPANIONS[i].assetPath);
    assert.equal(preserved[i].skeletonStandard, "strideforge-humanoid-18-v1");
    assert.equal(preserved[i].supportedExercisesCount, 122);
    assert.equal(preserved[i].isArtificialParticipant, true);
  }
  const uniqueIds = new Set(VIRTUAL_AVATAR_LIBRARY.map((a) => a.id));
  assert.equal(uniqueIds.size, 20);
});

test("All 20 avatars pass validateAvatarAsset and malformed/unlicensed/script assets are rejected", () => {
  for (const avatar of VIRTUAL_AVATAR_LIBRARY) {
    const res = validateAvatarAsset(avatar);
    assert.equal(res.valid, true, `Expected ${avatar.id} to validate: ${res.errors.join(", ")}`);
    assert.match(res.integrityHash, /^fnv1a-[0-9a-f]{8}$/);
  }

  const unsafe = validateAvatarAsset({
    id: "bad-avatar",
    name: "Bad",
    skeletonStandard: "strideforge-humanoid-18-v1",
    assetLicense: "",
    conceptArtPath: "javascript:alert(1)",
    appearance: {
      ...VIRTUAL_AVATAR_LIBRARY[0].appearance,
      topColor: "not-a-hex",
    },
  });
  assert.equal(unsafe.valid, false);
  assert.ok(unsafe.errors.some((e) => /license/i.test(e)));
  assert.ok(unsafe.errors.some((e) => /script/i.test(e)));
  assert.ok(unsafe.errors.some((e) => /hex/i.test(e)));
});

test("Thermal and battery adaptation protects workout execution without overriding accessible mode", () => {
  const lowBat = adaptGraphicsForThermalAndBattery({
    requested: "ultra",
    batteryPct: 12,
    thermalLevel: "nominal",
    cameraAndCvActive: false,
  });
  assert.equal(lowBat.effective, "battery_saver");
  assert.ok(lowBat.warning);

  const cvThrottle = adaptGraphicsForThermalAndBattery({
    requested: "ultra",
    batteryPct: 80,
    thermalLevel: "nominal",
    cameraAndCvActive: true,
  });
  assert.equal(cvThrottle.effective, "medium");

  const accessible = adaptGraphicsForThermalAndBattery({
    requested: "accessible_simplified",
    batteryPct: 10,
    thermalLevel: "severe",
    cameraAndCvActive: true,
  });
  assert.equal(accessible.effective, "accessible_simplified");
});

test("Personalities, voices, quality profiles, and license inventory are complete", () => {
  assert.equal(COACHING_PERSONALITIES.length, 10);
  assert.equal(CHARACTER_VOICES.length, 6);
  assert.equal(Object.keys(GRAPHICS_QUALITY_PROFILES).length, 6);
  assert.ok(ASSET_LICENSE_INVENTORY.length >= 5);
  const personal = createDefaultPersonalAvatar("vav-05-functional", "2026-12-01T00:00:00.000Z");
  assert.equal(personal.creationMethod, "manual_customization");
  assert.equal(personal.appearance.hairStyle, "sports_hijab");
});
