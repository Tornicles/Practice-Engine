export type AreaPath =
  | "/"
  | "/train"
  | "/fuel"
  | "/run"
  | "/progress"
  | "/coach"
  | "/settings";

export type Dest = { to: AreaPath; tab?: string };

export const TRAIN_TABS = [
  { id: "today", label: "Today" },
  { id: "coaches", label: "Coach Studio" },
  { id: "virtual", label: "Virtual Studio" },
  { id: "videos", label: "Videos" },
  { id: "builder", label: "Builder" },
  { id: "timer", label: "Timers & alarms" },
  { id: "plans", label: "Plans" },
  { id: "library", label: "Library" },
] as const;

export const FUEL_TABS = [
  { id: "today", label: "Today" },
  { id: "planner", label: "Planner & Recipes" },
  { id: "groceries", label: "Food Camera" },
  { id: "prefs", label: "Preferences" },
] as const;

export const RUN_TABS = [
  { id: "gps", label: "GPS + Camera" },
  { id: "studio", label: "Video Editor" },
  { id: "vision", label: "CV & Biomechanics" },
  { id: "discover", label: "Maps & Routes" },
  { id: "sports", label: "PRs, Segments & Gear" },
  { id: "gpx", label: "GPX / TCX / Safety" },
  { id: "vault", label: "Media Library" },
  { id: "plan", label: "Run plan" },
  { id: "log", label: "Log" },
] as const;

export const PROGRESS_TABS = [
  { id: "overview", label: "Overview" },
  { id: "lab", label: "Sports Lab" },
  { id: "twin", label: "Digital Twin" },
  { id: "strength", label: "Strength & PRs" },
  { id: "body", label: "Body & weight" },
  { id: "running", label: "Running" },
] as const;

export const COACH_TABS = [
  { id: "chat", label: "AI Coach" },
  { id: "journal", label: "Journal & Reports" },
  { id: "trainer", label: "Trainer Portal" },
  { id: "academy", label: "Academy" },
  { id: "business", label: "Business & Market" },
  { id: "community", label: "Community" },
  { id: "plans", label: "AI Plans" },
] as const;

export const SETTINGS_TABS = [
  { id: "profile", label: "Profile" },
  { id: "companion", label: "Workout Companion" },
  { id: "avatar", label: "Avatar" },
  { id: "devices", label: "Devices & Sync" },
  { id: "plans", label: "Plans & Privacy" },
  { id: "occupation", label: "Work" },
  { id: "equipment", label: "Equipment" },
  { id: "data", label: "Data" },
] as const;

export function parseTabSearch(search: Record<string, unknown>): { tab?: string } {
  return { tab: typeof search.tab === "string" ? search.tab : undefined };
}
