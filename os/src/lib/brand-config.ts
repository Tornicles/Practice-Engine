export interface SubscriptionTier {
  id: "free" | "pro" | "coach";
  name: string;
  priceLabel: string;
  tagline: string;
  features: string[];
  highlighted?: boolean;
}

export interface BrandConfig {
  id: string;
  name: string;
  shortName: string;
  tagline: string;
  accentHex: string;
  reusableStarter: string;
  defaultRole: "athlete" | "coach" | "admin";
  featureFlags: {
    gpsTracking: boolean;
    cameraStudio: boolean;
    workoutVideos: boolean;
    voiceCoach: boolean;
    trainerPortal: boolean;
    trainerAcademy: boolean;
    communityChallenges: boolean;
    aiCoach: boolean;
  };
  tiers: readonly SubscriptionTier[];
}

export const BRAND_CONFIG: BrandConfig = {
  id: "strideforge",
  name: "StrideForge",
  shortName: "StrideForge",
  tagline: "Unified athletic training, GPS & camera studio, coaching, and recovery OS.",
  accentHex: "#F7B32B",
  reusableStarter: "LocalPitch Starter Compatible (brand, plans, and tenant boundaries decoupled)",
  defaultRole: "athlete",
  featureFlags: {
    gpsTracking: true,
    cameraStudio: true,
    workoutVideos: true,
    voiceCoach: true,
    trainerPortal: true,
    trainerAcademy: true,
    communityChallenges: true,
    aiCoach: true,
  },
  tiers: [
    {
      id: "free",
      name: "Free Athlete",
      priceLabel: "$0 / mo",
      tagline: "Core offline training, GPS tracking, timers, and personal data ownership.",
      features: [
        "Offline set-by-set workout logger & custom workout builder",
        "Live GPS map tracking, GPX export & privacy zones",
        "Monotonic rest & HIIT timers, reminders & daily step tracker",
        "Full JSON/CSV/GPX export & permanent account wipe (never paywalled)",
      ],
    },
    {
      id: "pro",
      name: "StrideForge Pro",
      priceLabel: "$12 / mo (Sandbox)",
      tagline: "HD avatar video studio, simultaneous GPS + camera clips, and adaptive AI coach.",
      highlighted: true,
      features: [
        "Simultaneous GPS + camera recording & local private media vault",
        "Full HD workout video library & slow-motion form review",
        "Hands-free Voice Coach commands & split audio announcements",
        "Adaptive AI training & recovery recommendations (opt-in)",
      ],
    },
    {
      id: "coach",
      name: "Coach & Business",
      priceLabel: "$39 / mo (Sandbox)",
      tagline: "Consent-gated client portal, Trainer Academy, session scheduling & audit logs.",
      features: [
        "Client roster with per-category revocable data consent grants",
        "Workout & program assignment plus client clip feedback",
        "Trainer Education Academy with quizzes & practical portfolio",
        "Privileged-action audit log & workspace role management",
      ],
    },
  ],
};
