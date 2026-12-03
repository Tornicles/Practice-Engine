export type ViewportMode = "phone" | "desktop";

export const PHONE_FRAME_NAME = "forge-phone-screen";
export const VIEWPORT_MODE_STORAGE_KEY = "forge-viewport-mode";

export function isPhoneFrameWindow(winName: string, search: string): boolean {
  if (winName === PHONE_FRAME_NAME) return true;
  const params = new URLSearchParams(search);
  return params.get("phone") === "1";
}

export function buildPhoneIframeSrc(pathname: string, search: string): string {
  const params = new URLSearchParams(search);
  params.set("phone", "1");
  const qs = params.toString();
  const cleanPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${cleanPath}?${qs}`;
}

export function stripPhoneParam(search: string): string {
  const params = new URLSearchParams(search);
  params.delete("phone");
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function parseViewportMode(raw: string | null | undefined): ViewportMode {
  return raw === "desktop" ? "desktop" : "phone";
}
