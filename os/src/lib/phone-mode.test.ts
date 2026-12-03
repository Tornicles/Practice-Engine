import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPhoneIframeSrc,
  isPhoneFrameWindow,
  parseViewportMode,
  PHONE_FRAME_NAME,
  stripPhoneParam,
} from "./phone-mode";

test("isPhoneFrameWindow detects frame name or phone=1 query parameter", () => {
  assert.equal(isPhoneFrameWindow(PHONE_FRAME_NAME, ""), true);
  assert.equal(isPhoneFrameWindow("", "?phone=1"), true);
  assert.equal(isPhoneFrameWindow("", "?tab=timer&phone=1"), true);
  assert.equal(isPhoneFrameWindow("", "?tab=timer"), false);
  assert.equal(isPhoneFrameWindow("other-frame", ""), false);
});

test("buildPhoneIframeSrc preserves existing path and query params while adding phone=1", () => {
  assert.equal(buildPhoneIframeSrc("/", ""), "/?phone=1");
  assert.equal(buildPhoneIframeSrc("/train", "?tab=library"), "/train?tab=library&phone=1");
  assert.equal(buildPhoneIframeSrc("/settings", "?tab=avatar&phone=1"), "/settings?tab=avatar&phone=1");
});

test("stripPhoneParam removes only the phone query flag", () => {
  assert.equal(stripPhoneParam("?phone=1"), "");
  assert.equal(stripPhoneParam("?tab=avatar&phone=1"), "?tab=avatar");
  assert.equal(stripPhoneParam(""), "");
});

test("parseViewportMode defaults to phone and respects desktop", () => {
  assert.equal(parseViewportMode(null), "phone");
  assert.equal(parseViewportMode(undefined), "phone");
  assert.equal(parseViewportMode("phone"), "phone");
  assert.equal(parseViewportMode("desktop"), "desktop");
});
