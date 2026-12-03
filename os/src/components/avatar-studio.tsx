import { Camera, Check, Shuffle, Trash2, Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AvatarFigure, AvatarStageBadge } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import {
  AVATAR_ACCESSORIES,
  AVATAR_PRESETS,
  GEAR_COLORS,
  SKIN_TONES,
  avatarDisplayLabel,
  normalizeAvatarSpec,
  randomCustomAvatar,
  resolveAvatarMode,
} from "@/lib/avatars";
import { useForge } from "@/lib/store";
import {
  AVATAR_STAGES,
  AVATAR_STYLE_LABELS,
} from "@/lib/types";
import type {
  AvatarAccessory,
  AvatarMode,
  AvatarPresetId,
  AvatarStage,
  AvatarStyle,
} from "@/lib/types";
import { cn } from "@/lib/utils";

async function resizePhotoToDataUrl(file: File): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read photo file."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not decode image."));
    el.src = rawUrl;
  });

  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return rawUrl;

  const minSide = Math.min(img.width, img.height);
  const sx = Math.round((img.width - minSide) / 2);
  const sy = Math.round((img.height - minSide) / 2);

  ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
  return canvas.toDataURL("image/jpeg", 0.84);
}

const MODE_TABS: readonly { id: AvatarMode; label: string }[] = [
  { id: "preset", label: "Athletes" },
  { id: "custom", label: "Custom" },
  { id: "photo", label: "Photo" },
];

export function AvatarStudio({ onDone }: { onDone?: () => void }) {
  const profile = useForge((s) => s.profile);
  const avatarState = useForge((s) => s.avatar);
  const updateAvatar = useForge((s) => s.updateAvatar);

  const spec = normalizeAvatarSpec(profile.avatar);
  const activeMode = resolveAvatarMode(spec);
  const [tab, setTab] = useState<AvatarMode>(activeMode);
  const [previewStage, setPreviewStage] = useState<AvatarStage>(avatarState.stage);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPreviewStage(avatarState.stage);
  }, [avatarState.stage]);

  const selectPreset = (presetId: AvatarPresetId, name: string) => {
    updateAvatar({ mode: "preset", presetId });
    toast.success(`Avatar set to ${name}.`);
  };

  const updateCustom = (patch: {
    skin?: string;
    color?: string;
    style?: AvatarStyle;
    accessory?: AvatarAccessory;
  }) => {
    updateAvatar({ mode: "custom", ...patch });
  };

  const handleRandomize = () => {
    const next = randomCustomAvatar();
    updateAvatar(next);
    setTab("custom");
    toast.success("Custom Forge avatar randomized.");
  };

  const handleFileChange = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file (JPG, PNG, or WebP).");
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await resizePhotoToDataUrl(file);
      updateAvatar({ mode: "photo", photoDataUrl: dataUrl });
      setTab("photo");
      toast.success("Profile photo saved.");
    } catch {
      toast.error("Could not process that photo. Try another image.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const clearPhoto = () => {
    updateAvatar({
      mode: "preset",
      presetId: spec.presetId ?? "maverick",
      photoDataUrl: undefined,
    });
    setTab("preset");
    toast.success("Photo removed.");
  };

  return (
    <div className="space-y-5">
      {/* Hero preview strip */}
      <div className="flex flex-col gap-4 border border-border bg-background/70 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <AvatarFigure spec={spec} stage={previewStage} size={88} />
          <div className="min-w-0 space-y-1">
            <div className="engine-kicker text-primary">Active avatar</div>
            <div className="truncate text-base font-semibold">{profile.name}</div>
            <div className="text-xs text-muted-foreground">{avatarDisplayLabel(spec)}</div>
            <AvatarStageBadge stage={avatarState.stage} xp={avatarState.xp} />
          </div>
        </div>

        {/* Stage aura preview switcher */}
        <div className="space-y-1.5">
          <div className="engine-kicker">Preview rank ring</div>
          <div className="grid grid-cols-4 gap-1.5">
            {AVATAR_STAGES.map((st) => {
              const selected = previewStage === st.id;
              const isCurrent = avatarState.stage === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setPreviewStage(st.id)}
                  className={cn(
                    "min-h-[40px] rounded-sm border px-2 py-1 text-center font-mono text-[0.6875rem] uppercase tracking-wider transition-colors",
                    selected
                      ? "border-primary bg-primary/15 text-foreground"
                      : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground",
                  )}
                >
                  <div>{st.label}</div>
                  <div className="text-[0.5625rem] opacity-75">
                    {isCurrent ? "Now" : `${st.xp} XP`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mode segmented control */}
      <div
        role="tablist"
        aria-label="Avatar customization mode"
        className="grid grid-cols-3 gap-2 border-b border-border pb-3"
      >
        {MODE_TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={cn(
                "min-h-[44px] rounded-sm border px-3 text-xs font-medium uppercase tracking-wider transition-colors",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
              )}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Illustrated athlete roster */}
      {tab === "preset" ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {AVATAR_PRESETS.map((preset) => {
            const isSelected = activeMode === "preset" && spec.presetId === preset.id;
            const isFeatured = preset.id === "maverick";
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => selectPreset(preset.id, preset.name)}
                aria-pressed={isSelected}
                className={cn(
                  "group relative rounded-md border p-3.5 transition-colors",
                  isFeatured
                    ? "col-span-2 flex items-center gap-4 text-left sm:col-span-3"
                    : "flex flex-col items-center text-center",
                  isSelected
                    ? "border-primary bg-primary/10"
                    : "border-border bg-card hover:border-primary/45",
                )}
              >
                {isSelected ? (
                  <span
                    className="absolute right-2.5 top-2.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground"
                    aria-hidden="true"
                  >
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                ) : null}
                <AvatarFigure
                  spec={{ ...spec, mode: "preset", presetId: preset.id }}
                  stage={previewStage}
                  size={isFeatured ? 76 : 68}
                />
                <div className={cn(isFeatured ? "min-w-0 flex-1 pr-6" : "mt-2.5")}>
                  {isFeatured ? (
                    <div className="engine-kicker text-primary">Your portrait</div>
                  ) : null}
                  <div className="text-sm font-semibold text-foreground">{preset.name}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">{preset.archetype}</div>
                  {isFeatured ? (
                    <div className="mt-1 text-xs text-muted-foreground/85">{preset.tagline}</div>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Tab 2: Custom Forge vector builder */}
      {tab === "custom" ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Build your custom Forge emblem — updates immediately across your profile.
            </p>
            <Button type="button" size="sm" variant="outline" onClick={handleRandomize}>
              <Shuffle className="mr-1.5 size-3.5" />
              Randomize
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <div className="engine-kicker mb-2">Skin tone</div>
              <div className="flex flex-wrap gap-2">
                {SKIN_TONES.map((tone) => {
                  const selected = activeMode === "custom" && spec.skin === tone.hex;
                  return (
                    <button
                      key={tone.hex}
                      type="button"
                      onClick={() => updateCustom({ skin: tone.hex })}
                      aria-label={`Skin tone ${tone.label}`}
                      aria-pressed={selected}
                      className={cn(
                        "grid size-11 place-items-center rounded-full border transition-transform hover:scale-105",
                        selected ? "border-primary ring-2 ring-primary/40" : "border-border",
                      )}
                    >
                      <span
                        className="size-7 rounded-full border border-black/30"
                        style={{ backgroundColor: tone.hex }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="engine-kicker mb-2">Gear color</div>
              <div className="flex flex-wrap gap-2">
                {GEAR_COLORS.map((swatch) => {
                  const selected = activeMode === "custom" && spec.color === swatch.hex;
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      onClick={() => updateCustom({ color: swatch.hex })}
                      aria-label={`Gear color ${swatch.label}`}
                      aria-pressed={selected}
                      className={cn(
                        "grid size-11 place-items-center rounded-full border transition-transform hover:scale-105",
                        selected ? "border-primary ring-2 ring-primary/40" : "border-border",
                      )}
                    >
                      <span
                        className="size-7 rounded-full border border-black/30"
                        style={{ backgroundColor: swatch.hex }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <div className="engine-kicker mb-2">Hair style</div>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(AVATAR_STYLE_LABELS) as AvatarStyle[]).map((styleKey) => {
                  const selected = activeMode === "custom" && spec.style === styleKey;
                  return (
                    <button
                      key={styleKey}
                      type="button"
                      onClick={() => updateCustom({ style: styleKey })}
                      aria-pressed={selected}
                      className={cn(
                        "min-h-[44px] rounded-sm border px-3 text-xs font-medium transition-colors",
                        selected
                          ? "border-primary bg-primary/15 text-foreground"
                          : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
                      )}
                    >
                      {AVATAR_STYLE_LABELS[styleKey]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="engine-kicker mb-2">Accessory</div>
              <div className="grid grid-cols-2 gap-2">
                {AVATAR_ACCESSORIES.map((acc) => {
                  const selected = activeMode === "custom" && (spec.accessory ?? "none") === acc.id;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => updateCustom({ accessory: acc.id })}
                      aria-pressed={selected}
                      className={cn(
                        "min-h-[44px] rounded-sm border px-3 text-xs font-medium transition-colors",
                        selected
                          ? "border-primary bg-primary/15 text-foreground"
                          : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
                      )}
                    >
                      {acc.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Tab 3: Photo upload */}
      {tab === "photo" ? (
        <div className="rounded-md border border-dashed border-border bg-card p-5 text-center">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void handleFileChange(e.target.files?.[0])}
          />
          <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
            <span className="grid size-12 place-items-center rounded-full border border-border bg-background text-primary">
              <Camera className="size-5" />
            </span>
            <div>
              <div className="text-sm font-semibold">Use your own photo</div>
              <p className="mt-1 text-xs text-muted-foreground">
                Stored locally on this device and cropped into your Forge stage ring.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <Button
                type="button"
                size="sm"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
              >
                <Upload className="mr-1.5 size-3.5" />
                {uploading ? "Processing…" : spec.photoDataUrl ? "Replace photo" : "Choose photo"}
              </Button>
              {spec.photoDataUrl ? (
                <Button type="button" size="sm" variant="ghost" onClick={clearPhoto}>
                  <Trash2 className="mr-1.5 size-3.5" />
                  Remove photo
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {onDone ? (
        <div className="flex justify-end border-t border-border pt-3">
          <Button type="button" size="sm" onClick={onDone}>
            Done
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function AvatarModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-background/80 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Avatar studio"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-lg border border-border bg-card p-5 shadow-2xl sm:rounded-md"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-border pb-3">
          <div>
            <div className="engine-kicker text-primary">Identity</div>
            <h2 className="text-lg font-semibold">Choose your avatar</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close avatar studio"
            className="grid size-10 place-items-center rounded-sm border border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
        <AvatarStudio onDone={onClose} />
      </div>
    </div>
  );
}
