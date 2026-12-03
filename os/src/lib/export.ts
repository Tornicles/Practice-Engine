import { useForge } from "./store";

/** Full-data export as a trust feature: everything the user gave us, in one file. */
export function downloadExport() {
  const json = useForge.getState().exportData();
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `strideforge-export-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Portable CSV export of completed workout sets with formula-injection sanitization. */
export function downloadWorkoutsCsv() {
  const csv = useForge.getState().exportWorkoutsCsv();
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `strideforge-workouts-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
