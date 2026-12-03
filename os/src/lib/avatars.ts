import type {
  AvatarAccessory,
  AvatarMode,
  AvatarPresetId,
  AvatarSpec,
  AvatarStyle,
} from "./types";

export interface AvatarPreset {
  id: AvatarPresetId;
  name: string;
  archetype: string;
  tagline: string;
  src: string;
  focalClass?: string;
  isTallPortrait?: boolean;
}

export const AVATAR_PRESETS: readonly AvatarPreset[] = [
  {
    id: "maverick",
    name: "Maverick",
    archetype: "Signature Athlete",
    tagline: "Your signature portrait in every workout",
    src: "/assets/aistudio/totonderai_4e005f93.jpg",
    focalClass: "object-[48%_0%] scale-[1.32] origin-[45%_36%]",
    isTallPortrait: true,
  },
  {
    id: "striker",
    name: "Striker",
    archetype: "Sprint & HIIT",
    tagline: "Explosive intervals and sharp pace",
    src: "/avatars/avatar_striker_1796149441791.jpg",
  },
  {
    id: "valkyrie",
    name: "Valkyrie",
    archetype: "Strength & Calisthenics",
    tagline: "Bodyweight mastery and heavy lifts",
    src: "/avatars/avatar_valkyrie_1796149443836.jpg",
  },
  {
    id: "ironclad",
    name: "Ironclad",
    archetype: "Power & Grit",
    tagline: "Consistent sessions, progressive load",
    src: "/avatars/avatar_ironclad_1796149443910.jpg",
  },
  {
    id: "flow",
    name: "Flow",
    archetype: "Endurance & Mobility",
    tagline: "Steady mileage and clean recovery",
    src: "/avatars/avatar_flow_1796149445639.jpg",
  },
  {
    id: "phoenix",
    name: "Phoenix",
    archetype: "Urban Tempo",
    tagline: "High-cadence runs and conditioning",
    src: "/avatars/avatar_phoenix_1796149447598.jpg",
  },
  {
    id: "mentor",
    name: "Mentor",
    archetype: "Veteran Coach",
    tagline: "Composed discipline built over years",
    src: "/avatars/avatar_titan_mentor_1796149446574.jpg",
  },
] as const;

export const COACH_AVATAR_SRC = "/avatars/avatar_titan_mentor_1796149446574.jpg";

export const SKIN_TONES: readonly { hex: string; label: string }[] = [
  { hex: "#f1c7a6", label: "Fair" },
  { hex: "#dfa883", label: "Light" },
  { hex: "#c98d64", label: "Warm tan" },
  { hex: "#a96e49", label: "Bronze" },
  { hex: "#7d4c31", label: "Deep brown" },
  { hex: "#523222", label: "Espresso" },
] as const;

export const GEAR_COLORS: readonly { hex: string; label: string }[] = [
  { hex: "#F7B32B", label: "Forge amber" },
  { hex: "#22d3ee", label: "Studio cyan" },
  { hex: "#c9a84e", label: "Brass gold" },
  { hex: "#4fd18b", label: "Emerald" },
  { hex: "#5b9bd5", label: "Cobalt" },
  { hex: "#e07a5f", label: "Terracotta" },
  { hex: "#8e9aaf", label: "Slate steel" },
] as const;

export const AVATAR_ACCESSORIES: readonly { id: AvatarAccessory; label: string }[] = [
  { id: "none", label: "None" },
  { id: "headband", label: "Headband" },
  { id: "visor", label: "Sport visor" },
  { id: "crest", label: "Forge crest" },
] as const;

export const DEFAULT_AVATAR_SPEC: AvatarSpec = {
  mode: "preset",
  presetId: "maverick",
  skin: "#7d4c31",
  color: "#22d3ee",
  style: "bolt",
  accessory: "none",
};

export function getPresetById(id?: AvatarPresetId): AvatarPreset | undefined {
  if (!id) return undefined;
  return AVATAR_PRESETS.find((p) => p.id === id);
}

export function resolveAvatarMode(spec?: Partial<AvatarSpec> | null): AvatarMode {
  if (!spec) return "preset";
  if (spec.mode === "photo" && spec.photoDataUrl) return "photo";
  if (spec.mode === "preset" && getPresetById(spec.presetId)) return "preset";
  if (spec.mode === "custom") return "custom";
  if (spec.photoDataUrl) return "photo";
  if (spec.presetId && getPresetById(spec.presetId)) return "preset";
  return "custom";
}

export function resolveAvatarPortrait(spec?: Partial<AvatarSpec> | null): {
  src?: string;
  isTallPortrait?: boolean;
  focalClass?: string;
} {
  const mode = resolveAvatarMode(spec);
  if (mode === "photo" && spec?.photoDataUrl) {
    return { src: spec.photoDataUrl, isTallPortrait: false };
  }
  if (mode === "preset") {
    const preset = getPresetById(spec?.presetId);
    if (preset) {
      return {
        src: preset.src,
        isTallPortrait: preset.isTallPortrait,
        focalClass: preset.focalClass,
      };
    }
  }
  return {};
}

export function normalizeAvatarSpec(spec?: Partial<AvatarSpec> | null): AvatarSpec {
  return {
    skin: spec?.skin || DEFAULT_AVATAR_SPEC.skin,
    color: spec?.color || DEFAULT_AVATAR_SPEC.color,
    style: spec?.style || DEFAULT_AVATAR_SPEC.style,
    accessory: spec?.accessory ?? "none",
    mode: spec?.mode,
    presetId: spec?.presetId,
    photoDataUrl: spec?.photoDataUrl,
  };
}

export function avatarDisplayLabel(spec?: Partial<AvatarSpec> | null): string {
  const mode = resolveAvatarMode(spec);
  if (mode === "photo") return "Custom photo";
  if (mode === "preset") {
    const preset = getPresetById(spec?.presetId);
    return preset ? `${preset.name} · ${preset.archetype}` : "Athlete preset";
  }
  const styleName = spec?.style ? spec.style.charAt(0).toUpperCase() + spec.style.slice(1) : "Forge";
  return `Custom · ${styleName}`;
}

export function randomCustomAvatar(rng: () => number = Math.random): AvatarSpec {
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(rng() * list.length) % list.length];
  const styles: readonly AvatarStyle[] = ["spark", "bolt", "wave"];
  return {
    mode: "custom",
    skin: pick(SKIN_TONES).hex,
    color: pick(GEAR_COLORS).hex,
    style: pick(styles),
    accessory: pick(AVATAR_ACCESSORIES).id,
  };
}
