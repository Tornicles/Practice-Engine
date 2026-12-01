import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { detectInstallPlatform, isRunningStandalone } from "./use-pwa-install";

test("detectInstallPlatform identifies Android, iOS, and desktop user agents", () => {
  assert.equal(
    detectInstallPlatform(
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36",
    ),
    "android",
  );
  assert.equal(
    detectInstallPlatform(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1",
    ),
    "ios",
  );
  assert.equal(
    detectInstallPlatform(
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36",
    ),
    "desktop",
  );
});

test("isRunningStandalone checks media query and navigator.standalone", () => {
  assert.equal(isRunningStandalone(true, false), true);
  assert.equal(isRunningStandalone(false, true), true);
  assert.equal(isRunningStandalone(false, false), false);
  assert.equal(isRunningStandalone(false, undefined), false);
});

test("manifest.webmanifest meets Android PWA installability requirements", () => {
  const publicDir = path.resolve(import.meta.dirname, "../../public");
  const raw = fs.readFileSync(
    path.join(publicDir, "manifest.webmanifest"),
    "utf-8",
  );
  const manifest = JSON.parse(raw) as {
    id: string;
    name: string;
    short_name: string;
    start_url: string;
    scope: string;
    display: string;
    icons: { src: string; sizes: string; type: string; purpose: string }[];
  };

  assert.equal(manifest.id, "/");
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.scope, "/");
  assert.equal(manifest.display, "standalone");
  assert.ok(manifest.short_name.length > 0 && manifest.short_name.length <= 12);

  const any192 = manifest.icons.find(
    (i) => i.sizes === "192x192" && i.purpose === "any",
  );
  const any512 = manifest.icons.find(
    (i) => i.sizes === "512x512" && i.purpose === "any",
  );
  const maskable512 = manifest.icons.find(
    (i) => i.sizes === "512x512" && i.purpose === "maskable",
  );
  assert.ok(any192, "192x192 any icon required");
  assert.ok(any512, "512x512 any icon required");
  assert.ok(maskable512, "512x512 maskable icon required");

  for (const icon of [any192, any512, maskable512]) {
    const filePath = path.join(publicDir, icon.src.replace(/^\//, ""));
    assert.ok(fs.existsSync(filePath), `Icon file missing: ${icon.src}`);
  }
  assert.ok(
    fs.existsSync(path.join(publicDir, "apple-touch-icon.png")),
    "apple-touch-icon.png required",
  );
  assert.ok(
    fs.existsSync(path.join(publicDir, "sw.js")),
    "Service worker sw.js required",
  );
});
