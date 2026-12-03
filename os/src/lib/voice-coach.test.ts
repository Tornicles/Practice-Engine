import assert from "node:assert/strict";
import test from "node:test";
import { formatCoachLine, parseVoiceCommand } from "./voice-coach";

test("parseVoiceCommand recognizes navigation, tracker, timer, and audio intents", () => {
  assert.deepEqual(parseVoiceCommand("Start run"), { type: "start_run" });
  assert.deepEqual(parseVoiceCommand("Open videos please"), { type: "navigate", to: "/train", tab: "videos" });
  assert.deepEqual(parseVoiceCommand("Show GPS map"), { type: "navigate", to: "/run", tab: "gps" });
  assert.deepEqual(parseVoiceCommand("Start rest for 60 seconds"), { type: "start_rest", seconds: 60 });
  assert.deepEqual(parseVoiceCommand("Log 500 ml water"), { type: "log_water", ml: 500 });
  assert.deepEqual(parseVoiceCommand("Add 1500 steps"), { type: "log_steps", steps: 1500 });
  assert.deepEqual(parseVoiceCommand("Read my summary"), { type: "read_summary" });
  assert.deepEqual(parseVoiceCommand("Mute voice"), { type: "toggle_voice", enabled: false });
  assert.deepEqual(parseVoiceCommand("Unmute"), { type: "toggle_voice", enabled: true });
  assert.deepEqual(parseVoiceCommand("Pause"), { type: "pause_session" });
  assert.deepEqual(parseVoiceCommand("Resume"), { type: "resume_session" });
});

test("formatCoachLine adapts tone to coach persona", () => {
  assert.equal(formatCoachLine("Kilometer 1 done.", "steady"), "Kilometer 1 done.");
  assert.ok(formatCoachLine("Kilometer 1 done.", "drill").includes("Stay locked in"));
  assert.ok(formatCoachLine("Kilometer 1 done.", "cheer").includes("You've got this"));
});
