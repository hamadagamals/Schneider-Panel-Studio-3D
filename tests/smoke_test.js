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
assert.strictEqual(all.length, 124, "Expected 124 catalog components");
const cvs2024 = all.filter((c) => c.catalog_source === "LVED210011EN-2024");
assert.strictEqual(cvs2024.length, 29, "Expected 29 EasyPact CVS 2024 SKUs");
const nsx2019 = all.filter((c) => c.catalog_source === "LVPED217032EN");
assert.strictEqual(nsx2019.length, 53, "Expected 53 ComPact NSX & NSXm LVPED217032EN SKUs");

// Verify exact official dimensions & SVGs from LVPED217032EN
const xm160 = PS.Catalog.findComponent("LV426309");
assert.strictEqual(`${xm160.width_mm}x${xm160.height_mm}x${xm160.depth_mm}`, "81x137x80", "LV426309 dims");
const xmVigi = PS.Catalog.findComponent("LV426722");
assert.strictEqual(`${xmVigi.width_mm}x${xmVigi.height_mm}x${xmVigi.depth_mm}`, "108x144x80", "LV426722 dims");
const nsx630Lcd = PS.Catalog.findComponent("LV432878");
assert.strictEqual(`${nsx630Lcd.width_mm}x${nsx630Lcd.height_mm}x${nsx630Lcd.depth_mm}`, "140x255x110", "LV432878 dims");
assert.ok(PS.Catalog.generateComponentSvgDataUri(xmVigi).includes("Vigi"), "NSXm Vigi SVG");
assert.ok(PS.Catalog.generateComponentSvgDataUri(nsx630Lcd).includes("630A"), "NSX630 LCD SVG");

for (const preset of ["easypact_cvs_630a", "compact_nsx_630a", "mcc_400a", "smdb_250a", "blank_600x800"]) {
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
assert.strictEqual(JSON.parse(PS.Exporters.buildUnifiedCatalogJson()).components.length, 124, "Unified catalog count");

// AI Copilot NSXm matching test
const addXm = PS.AICopilot.executeLocalCommand("أضف قاطع NSXm160F");
assert.strictEqual(addXm.appliedCount, 1, "AI add NSXm160F applies");
assert.ok(addXm.text.includes("LV426309"), "AI matched LV426309 for NSXm160F");
const addXmVigi = PS.AICopilot.executeLocalCommand("أضف قاطع NSXm Vigi 100A");
assert.strictEqual(addXmVigi.appliedCount, 1, "AI add NSXm Vigi 100A applies");
assert.ok(addXmVigi.text.includes("LV426722"), "AI matched LV426722 for NSXm Vigi 100A");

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

// Test newBlankPanel() & undo() recovery
const prevCount = PS.State.get().components.length;
assert.ok(prevCount > 0, "Expected non-empty panel before newBlankPanel");
PS.State.newBlankPanel();
assert.strictEqual(PS.State.get().components.length, 0, "newBlankPanel empties components");
assert.strictEqual(PS.State.get().busbars.length, 0, "newBlankPanel empties busbars");
PS.State.undo();
assert.strictEqual(PS.State.get().components.length, prevCount, "undo restores panel after newBlankPanel");

console.log("SMOKE_SUITE=PASSED");
