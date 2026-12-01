import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  AVATAR_ACCESSORIES,
  AVATAR_PRESETS,
  COACH_AVATAR_SRC,
  GEAR_COLORS,
  SKIN_TONES,
  avatarDisplayLabel,
  getPresetById,
  normalizeAvatarSpec,
  randomCustomAvatar,
  resolveAvatarMode,
} from "./avatars";

const PUBLIC_DIR = path.resolve(import.meta.dirname, "../../public");

test("all 6 avatar presets and coach avatar exist on disk", () => {
  assert.equal(AVATAR_PRESETS.length, 6);
  const ids = new Set(AVATAR_PRESETS.map((p) => p.id));
  assert.equal(ids.size, 6);

  for (const preset of AVATAR_PRESETS) {
    assert.ok(preset.src.startsWith("/avatars/"), `Preset ${preset.id} must use /avatars/ path`);
    const diskPath = path.join(PUBLIC_DIR, preset.src.replace(/^\//, ""));
    assert.ok(fs.existsSync(diskPath), `Missing avatar asset on disk: ${diskPath}`);
    assert.ok(fs.statSync(diskPath).size > 10_000, `Avatar asset appears empty: ${diskPath}`);
  }

  const coachDiskPath = path.join(PUBLIC_DIR, COACH_AVATAR_SRC.replace(/^\//, ""));
  assert.ok(fs.existsSync(coachDiskPath), `Missing coach avatar asset: ${coachDiskPath}`);
});

test("resolveAvatarMode handles preset, custom, photo, and legacy specs", () => {
  assert.equal(resolveAvatarMode({ mode: "preset", presetId: "valkyrie" }), "preset");
  assert.equal(resolveAvatarMode({ mode: "custom", skin: "#c98d64", color: "#F7B32B", style: "bolt" }), "custom");
  assert.equal(resolveAvatarMode({ mode: "photo", photoDataUrl: "data:image/jpeg;base64,abc" }), "photo");
  // Photo mode without data falls back gracefully
  assert.equal(resolveAvatarMode({ mode: "photo", presetId: "striker" }), "preset");
  // Legacy persisted avatar without mode or presetId resolves to custom vector
  assert.equal(resolveAvatarMode({ skin: "#c98d64", color: "#c9a84e", style: "wave" }), "custom");
});

test("normalizeAvatarSpec and avatarDisplayLabel stay backwards-compatible", () => {
  const normalized = normalizeAvatarSpec({ skin: "#7d4c31", color: "#4fd18b", style: "wave" });
  assert.equal(normalized.skin, "#7d4c31");
  assert.equal(normalized.accessory, "none");
  assert.equal(avatarDisplayLabel(normalized), "Custom · Wave");

  const presetSpec = { ...normalized, mode: "preset" as const, presetId: "phoenix" as const };
  assert.equal(getPresetById("phoenix")?.name, "Phoenix");
  assert.equal(avatarDisplayLabel(presetSpec), "Phoenix · Urban Tempo");
});

test("randomCustomAvatar produces valid palette selections", () => {
  const skinSet = new Set(SKIN_TONES.map((s) => s.hex));
  const colorSet = new Set(GEAR_COLORS.map((c) => c.hex));
  const accSet = new Set(AVATAR_ACCESSORIES.map((a) => a.id));

  for (const seedVal of [0, 0.25, 0.5, 0.75, 0.99]) {
    const spec = randomCustomAvatar(() => seedVal);
    assert.equal(spec.mode, "custom");
    assert.ok(skinSet.has(spec.skin));
    assert.ok(colorSet.has(spec.color));
    assert.ok(accSet.has(spec.accessory ?? "none"));
  }
});
