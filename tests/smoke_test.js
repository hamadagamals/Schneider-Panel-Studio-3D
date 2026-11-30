"use strict";

const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const storage = {};
const sandbox = {
  console,
  Math,
  Date,
  JSON,
  RegExp,
  Object,
  Array,
  String,
  Number,
  Boolean,
  Error,
  Promise,
  Set,
  Map,
  parseInt,
  parseFloat,
  isNaN,
  isFinite,
  encodeURIComponent,
  decodeURIComponent,
  setTimeout,
  clearTimeout,
  localStorage: {
    getItem: (k) => (k in storage ? storage[k] : null),
    setItem: (k, v) => { storage[k] = String(v); },
    removeItem: (k) => { delete storage[k]; }
  },
  document: { addEventListener: () => {} }
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

for (const rel of [
  "js/catalog_schneider.js",
  "js/panel_state.js",
  "js/exporters.js",
  "js/ai_copilot.js"
]) {
  const full = path.join(root, rel);
  vm.runInContext(fs.readFileSync(full, "utf8"), sandbox, { filename: rel });
}

const PS = sandbox.PanelStudio;
const all = PS.Catalog.getAllComponents();
assert.strictEqual(all.length, 76, "Expected 76 catalog components");
const cvs2024 = all.filter((c) => c.catalog_source === "LVED210011EN-2024");
assert.strictEqual(cvs2024.length, 29, "Expected 29 EasyPact CVS 2024 SKUs");

for (const preset of ["easypact_cvs_630a", "mcc_400a", "smdb_250a", "blank_600x800"]) {
  PS.State.loadPreset(preset);
  const cols = PS.State.detectCollisions();
  const clr = PS.State.detectSafetyClearanceViolations();
  assert.strictEqual(cols.count, 0, `${preset} collisions=${cols.count}`);
  assert.strictEqual(clr.count, 0, `${preset} clearance=${clr.count}`);
}

PS.State.loadPreset("easypact_cvs_630a");
PS.State.setEnvironment({ ambient_c: 48, mounting_type: "bayed_mid" });
const th = PS.State.computeThermalAndStats();
assert.strictEqual(th.topTempC, 78, "Expected 78C at 48C bayed_mid");
assert.ok(th.recommendedFan && th.recommendedFan.part_number === "NSYCVF300M230PF", "Expected NSYCVF300M230PF");

const audit = PS.AICopilot.runFullEngineeringAudit();
assert.ok(audit.length > 100, "Expected non-empty offline audit");
const cmd = PS.AICopilot.executeLocalCommand("أضف قاطع CVS100BS 40A");
assert.strictEqual(cmd.appliedCount, 1, "Expected Arabic command appliedCount=1");

const st = PS.State.get();
assert.ok(PS.Exporters.buildDxfString(st).trim().endsWith("EOF"), "DXF EOF check");
assert.ok(PS.Exporters.buildBomCsv(st).length > 100, "BOM CSV check");
assert.ok(PS.Exporters.buildWireCutListCsv(st).length > 100, "WireCutList CSV check");
assert.ok(PS.Exporters.buildCncDrillingCsv(st).length > 100, "CNC CSV check");
assert.strictEqual(JSON.parse(PS.Exporters.buildAiEngPanelJson(st)).components.length, 32, "AIENGPANEL JSON count");
assert.strictEqual(JSON.parse(PS.Exporters.buildUnifiedCatalogJson()).components.length, 76, "Unified catalog count");

// Busbar full control + AI Copilot help/busbar tests
const barCountBefore = st.busbars.length;
const bb0 = st.busbars[0];
const origY0 = bb0.points[0].y;
assert.strictEqual(PS.State.moveBusbar(bb0.uid, 0, -30, true), true, "moveBusbar works");
assert.strictEqual(bb0.points[0].y, origY0 - 30, "moveBusbar Y updated");
assert.strictEqual(PS.State.updateBusbarProperties(bb0.uid, { phase: "L2", z_mm: 64 }), true, "updateBusbarProperties works");
assert.strictEqual(bb0.z_mm, 64, "busbar Z updated");
assert.strictEqual(PS.State.rotateBusbar90(bb0.uid), true, "rotateBusbar90 works");

const helpRes = PS.AICopilot.executeLocalCommand("لية مش عارف اتحكم في بارت النحاس");
assert.strictEqual(helpRes.appliedCount, 0, "Help question should not mutate panel");
assert.strictEqual(PS.State.get().busbars.length, barCountBefore, "Help question must not add a busbar");
assert.ok(helpRes.text.includes("3D") && helpRes.text.includes("السحب المباشر"), "Help response gives actionable busbar steps");

PS.State.setSelection({ type: "busbar", uid: bb0.uid });
const yBeforeAi = bb0.points[0].y;
const aiMoveRes = PS.AICopilot.executeLocalCommand("ارفع البارة 40");
assert.strictEqual(aiMoveRes.appliedCount, 1, "AI move busbar applies");
assert.strictEqual(bb0.points[0].y, yBeforeAi + 40, "AI move busbar shifts Y by +40");

console.log("SMOKE_SUITE=PASSED");
