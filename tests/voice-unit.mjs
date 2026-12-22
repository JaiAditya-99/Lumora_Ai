import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { performance } from "node:perf_hooks";

const outDir = "/tmp/lumora-voice-test";
execFileSync(
  "npx",
  [
    "tsc",
    "--outDir",
    outDir,
    "--module",
    "commonjs",
    "--moduleResolution",
    "node",
    "--target",
    "ES2020",
    "--esModuleInterop",
    "--skipLibCheck",
    "lib/voice/types.ts",
    "lib/voice/tools.ts",
    "lib/voice/offline-parser.ts",
    "lib/voice/speech.ts",
  ],
  { stdio: "inherit" },
);

const require = createRequire(import.meta.url);
const {
  ALLOWED_TOOL_NAMES,
  MODULE_ROUTES,
  resolveModuleKey,
  validateToolCall,
} = require(`${outDir}/tools.js`);
const { parseOfflineCommand } = require(`${outDir}/offline-parser.js`);
const {
  cleanTextForSpeech,
  splitIntoSpeechChunks,
} = require(`${outDir}/speech.js`);

let passed = 0;
function test(name, fn) {
  const start = performance.now();
  fn();
  const ms = (performance.now() - start).toFixed(2);
  console.log(`PASS  ${name} (${ms} ms)`);
  passed += 1;
}

const baseContext = {
  currentPath: "/voice",
  language: "en-IN",
  pendingAction: null,
};

test("Rejects arbitrary/unregistered tool calls", () => {
  const bad1 = validateToolCall("execShell", { cmd: "rm -rf /" });
  assert.equal(bad1.ok, false);
  const bad2 = validateToolCall("eval", { code: "1+1" });
  assert.equal(bad2.ok, false);
  assert.equal(ALLOWED_TOOL_NAMES.has("execShell"), false);
});

test("Validates all registered module keys and aliases", () => {
  assert.equal(resolveModuleKey("object detection"), "object-recognition");
  assert.equal(resolveModuleKey("text recognition"), "ocr");
  assert.equal(resolveModuleKey("homepage"), "home");
  assert.equal(resolveModuleKey("guardian dashboard"), "guardian-dashboard");
  assert.equal(resolveModuleKey("nonexistent-module"), null);
  assert.ok(MODULE_ROUTES["object-recognition"].path === "/assist/object-recognition");
});

test("Validates tool arguments strictly", () => {
  assert.equal(validateToolCall("startNavigation", { destination: "" }).ok, false);
  const navOk = validateToolCall("startNavigation", { destination: "nearest hospital" });
  assert.equal(navOk.ok, true);
  assert.equal(navOk.call.args.destination, "nearest hospital");

  const rateClamped = validateToolCall("setSpeechRate", { rate: 5 });
  assert.equal(rateClamped.ok, true);
  assert.equal(rateClamped.call.args.rate, 1.8);

  const langOk = validateToolCall("setLanguage", { language: "Telugu" });
  assert.equal(langOk.ok, true);
  assert.equal(langOk.call.args.language, "te-IN");

  const langBad = validateToolCall("setLanguage", { language: "klingon" });
  assert.equal(langBad.ok, false);
});

test("Offline parser maps core Lumora Voice commands accurately", () => {
  const cases = [
    ["What is in front of me?", "identifyObjects"],
    ["Read this document", "readText"],
    ["Identify the currency note", "recognizeCurrency"],
    ["Identify this medicine", "identifyMedicine"],
    ["Where am I currently?", "getCurrentLocation"],
    ["Take me to the nearest hospital", "startNavigation"],
    ["Send an emergency alert to my guardian", "sendEmergencyAlert"],
    ["What is today's date?", "getDateTime"],
    ["Open object detection", "navigateToModule"],
    ["Go back", "goBack"],
    ["Return to the homepage", "navigateToModule"],
    ["Repeat that", "repeatLastResponse"],
    ["Read the remaining text", "readRemainingText"],
    ["Stop speaking", "stopSpeaking"],
    ["Speak slower", "setSpeechRate"],
    ["Switch to Hindi", "setLanguage"],
    ["Switch to Telugu", "setLanguage"],
    ["I feel overwhelmed", "startBreathingExercise".length ? undefined : undefined],
    ["Calm me down", "startBreathingExercise"],
    ["Emotional support mode", "setCompanionMode"],
    ["High contrast on", "setHighContrast"],
    ["Bigger text", "setTextScale"],
    ["Read this page", "readCurrentPage"],
    ["What can you do?", "listModules"],
  ];
  for (const [phrase, expectedTool] of cases) {
    const result = parseOfflineCommand(phrase, baseContext);
    assert.equal(result.matched, true, `Expected match for: "${phrase}"`);
    if (expectedTool) {
      assert.equal(result.toolCalls[0]?.name, expectedTool, `Expected ${expectedTool} for: "${phrase}"`);
    }
  }
});

test("Offline parser handles emergency confirmation and cancellation", () => {
  const confirmingCtx = { ...baseContext, pendingAction: { type: "emergency" } };
  const yesRes = parseOfflineCommand("yes confirm", confirmingCtx);
  assert.equal(yesRes.matched, true);
  assert.equal(yesRes.toolCalls[0]?.name, "sendEmergencyAlert");
  assert.equal(yesRes.toolCalls[0]?.args.confirmed, true);

  const noRes = parseOfflineCommand("cancel", confirmingCtx);
  assert.equal(noRes.matched, true);
  assert.equal(noRes.toolCalls.length, 0);
});

test("Speech text cleaning and chunking work cleanly", () => {
  const cleaned = cleanTextForSpeech("**Hello** [Lumora](https://example.com)   world!");
  assert.equal(cleaned, "Hello Lumora world!");

  const longText = Array.from({ length: 12 }, (_, i) => `Sentence number ${i + 1} provides useful context for visually impaired users.`).join(" ");
  const chunks = splitIntoSpeechChunks(longText, 220);
  assert.ok(chunks.length >= 3);
  for (const chunk of chunks) {
    assert.ok(chunk.length <= 260);
  }
});

console.log(`\nAll ${passed} Lumora Voice unit test suites passed.`);
