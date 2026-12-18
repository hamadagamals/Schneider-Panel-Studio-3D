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
  Uint8Array,
  DataView,
  TextDecoder,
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
  "js/meshes_schneider.js",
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
assert.strictEqual(all.length, 168, "Expected 168 catalog components");
assert.ok(PS.Catalog.findComponent("NSYSF20840") || PS.Catalog.ENCLOSURES.some((e) => e.part_number === "NSYSF20840"), "NSYSF20840 800x2000x400 enclosure in catalog");
assert.ok(PS.Catalog.findComponent("LGY425048"), "Linergy DS 250A 4P Distribution Block in catalog");
for (const sku of ["VPR-2P-80A", "LGYT-N-12", "LGYT-PE-12", "A9XPH312", "WAGO-221-413", "FLEX-CONDUIT-25", "MS132-16"]) {
  const item = PS.Catalog.findComponent(sku);
  assert.ok(item, `Expected realistic SKU ${sku}`);
  assert.ok(PS.Catalog.generateComponentSvgDataUri(item).startsWith("data:image/svg+xml"), `Expected SVG thumb for ${sku}`);
}
const cvs2024 = all.filter((c) => c.catalog_source === "LVED210011EN-2024");
assert.strictEqual(cvs2024.length, 29, "Expected 29 EasyPact CVS 2024 SKUs");
const nsx2019 = all.filter((c) => c.catalog_source === "LVPED217032EN");
assert.strictEqual(nsx2019.length, 53, "Expected 53 ComPact NSX & NSXm LVPED217032EN SKUs");

// Verify exact official dimensions & SVGs for METSECT5CC010, METSECT5CC020, METSEPM2120 datasheets
const ct100 = PS.Catalog.findComponent("METSECT5CC010");
assert.ok(ct100, "METSECT5CC010 exists");
assert.strictEqual(`${ct100.width_mm}x${ct100.height_mm}x${ct100.depth_mm}`, "44x65x37", "METSECT5CC010 dims");
assert.strictEqual(ct100.rated_amps, 100, "METSECT5CC010 rated_amps=100");
assert.strictEqual(ct100.din_rail, true, "METSECT5CC010 supports DIN rail");
assert.ok(PS.Catalog.generateComponentSvgDataUri(ct100).includes("100%2F5A"), "METSECT5CC010 SVG");

const ct200 = PS.Catalog.findComponent("METSECT5CC020");
assert.ok(ct200, "METSECT5CC020 exists");
assert.strictEqual(`${ct200.width_mm}x${ct200.height_mm}x${ct200.depth_mm}`, "44x65x37", "METSECT5CC020 dims");
assert.strictEqual(ct200.rated_amps, 200, "METSECT5CC020 rated_amps=200");
assert.ok(PS.Catalog.generateComponentSvgDataUri(ct200).includes("200%2F5A"), "METSECT5CC020 SVG");

const pm2120 = PS.Catalog.findComponent("METSEPM2120");
assert.ok(pm2120, "METSEPM2120 exists");
assert.strictEqual(`${pm2120.width_mm}x${pm2120.height_mm}x${pm2120.depth_mm}`, "96x96x76.09", "METSEPM2120 dims");
assert.strictEqual(pm2120.weight_kg, 0.3, "METSEPM2120 weight=0.3kg");
assert.ok(PS.Catalog.generateComponentSvgDataUri(pm2120).includes("PM2120"), "METSEPM2120 SVG");

// Verify exact official dimensions & SVGs from LVPED217032EN
const xm160 = PS.Catalog.findComponent("LV426309");
assert.strictEqual(`${xm160.width_mm}x${xm160.height_mm}x${xm160.depth_mm}`, "81x137x80", "LV426309 dims");
const xmVigi = PS.Catalog.findComponent("LV426722");
assert.strictEqual(`${xmVigi.width_mm}x${xmVigi.height_mm}x${xmVigi.depth_mm}`, "108x144x80", "LV426722 dims");
const nsx630Lcd = PS.Catalog.findComponent("LV432878");
assert.strictEqual(`${nsx630Lcd.width_mm}x${nsx630Lcd.height_mm}x${nsx630Lcd.depth_mm}`, "140x255x110", "LV432878 dims");
assert.ok(PS.Catalog.generateComponentSvgDataUri(xmVigi).includes("Vigi"), "NSXm Vigi SVG");
assert.ok(PS.Catalog.generateComponentSvgDataUri(nsx630Lcd).includes("630A"), "NSX630 LCD SVG");

for (const preset of ["fe_mn_water_plant", "pall_ultra_60_uf", "easypact_cvs_630a", "compact_nsx_630a", "mcc_400a", "smdb_250a", "blank_600x800"]) {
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
assert.strictEqual(JSON.parse(PS.Exporters.buildUnifiedCatalogJson()).components.length, 168, "Unified catalog count");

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

// Offline Switchgear Engineering Consultant tests
PS.State.loadPreset("easypact_cvs_630a");
PS.State.setEnvironment({ ambient_c: 35, mounting_type: "free_standing" });
const stEng = PS.State.get();
const barsBeforeQ = stEng.busbars.length;
const compsBeforeQ = stEng.components.length;

const qBusbarMain = PS.AICopilot.executeLocalCommand("كم مساحة النحاس المطلوب لتوصيلة مع القاع الموجود حاليا");
assert.strictEqual(qBusbarMain.appliedCount, 0, "Busbar engineering Q&A must not mutate panel");
assert.strictEqual(PS.State.get().busbars.length, barsBeforeQ, "Busbar engineering Q&A must not add busbar");
assert.ok(qBusbarMain.text.includes("630A") && qBusbarMain.text.includes("80x10 Cu") && qBusbarMain.text.includes("800 mm²"), "Main 630A busbar Q&A gives derated 80x10 Cu / 800 mm²");

const subBr = stEng.components.find((c) => {
  const sp = PS.State.getCompSpec(c);
  return sp && (sp.rated_amps === 250 || sp.rated_amps === 160);
});
assert.ok(subBr, "Expected a 160A or 250A sub-breaker in easypact_cvs_630a");
const subSp = PS.State.getCompSpec(subBr);
PS.State.setSelection({ type: "component", uid: subBr.uid });
const qBusbarSel = PS.AICopilot.executeLocalCommand("كم مساحة النحاس للقاطع المحدد؟");
assert.strictEqual(qBusbarSel.appliedCount, 0, "Selected breaker Q&A must not mutate panel");
assert.ok(qBusbarSel.text.includes(String(subSp.rated_amps) + "A"), "Selected breaker Q&A uses selected breaker amps");

const qCable = PS.AICopilot.executeLocalCommand("ما مقاس الكابل المطلوب لـ 250 أمبير؟");
assert.strictEqual(qCable.appliedCount, 0, "Cable Q&A must not mutate panel");
assert.ok(qCable.text.includes("250A") && qCable.text.includes("mm²"), "Cable Q&A reports mm² for 250A");

const qLoad = PS.AICopilot.executeLocalCommand("ما القاطع المناسب لحمل 100 كيلو وات؟");
assert.strictEqual(qLoad.appliedCount, 0, "Load conversion Q&A must not mutate panel");
assert.strictEqual(PS.State.get().components.length, compsBeforeQ, "Load conversion Q&A must not add component");
assert.ok(qLoad.text.includes("100") && qLoad.text.includes("LV"), "Load conversion Q&A picks Schneider LV breaker for 100kW");

const qThermal = PS.AICopilot.executeLocalCommand("كم درجة الحرارة الداخلية وهل نحتاج مروحة؟");
assert.strictEqual(qThermal.appliedCount, 0, "Thermal Q&A must not mutate panel");
assert.ok(qThermal.text.includes("°C"), "Thermal Q&A reports temperatures in °C");

// DIN Rail & Cable Duct CRUD, move, rotate, delete, undo & AI commands
PS.State.loadPreset("easypact_cvs_630a");
const stRd = PS.State.get();
const origRailCount = stRd.rails.length;
const newRail = PS.State.addDinRail(520);
assert.strictEqual(stRd.rails.length, origRailCount + 1, "addDinRail adds a rail");
assert.strictEqual(newRail.y_mm, 520, "addDinRail sets Y=520");

// Verify moveDinRail moves mounted components with it
const existingRail = stRd.rails[0];
const mountedOnExisting = stRd.components.find((c) => c.rail_id === existingRail.id);
if (mountedOnExisting) {
  const cyBefore = mountedOnExisting.y_mm;
  const ryBefore = existingRail.y_mm;
  assert.strictEqual(PS.State.moveDinRail(existingRail.id, 0, -25, true, true), true, "moveDinRail works");
  assert.strictEqual(existingRail.y_mm, ryBefore - 25, "moveDinRail updates rail Y");
  assert.strictEqual(mountedOnExisting.y_mm, cyBefore - 25, "moveDinRail moves mounted component Y");
}

assert.strictEqual(PS.State.updateDinRailProperties(newRail.id, { y_mm: 560, x_start_mm: 80, x_end_mm: 760 }), true, "updateDinRailProperties works");
assert.strictEqual(newRail.y_mm, 560, "updateDinRailProperties Y updated");
PS.State.setSelection({ type: "rail", uid: newRail.id });
assert.strictEqual(PS.State.deleteSelected(), true, "deleteSelected deletes rail");
assert.strictEqual(PS.State.get().rails.length, origRailCount, "rail deleted from state");
assert.strictEqual(PS.State.undo(), true, "undo restores deleted rail");
assert.strictEqual(PS.State.get().rails.length, origRailCount + 1, "rail count restored by undo");

const origDuctCount = PS.State.get().ducts.length;
const newDuct = PS.State.addCableDuct("H", 80, 620, 500, 40, 60);
assert.strictEqual(PS.State.get().ducts.length, origDuctCount + 1, "addCableDuct adds a duct");
assert.strictEqual(PS.State.moveCableDuct(newDuct.id, 20, -20, true), true, "moveCableDuct works");
assert.strictEqual(newDuct.x_mm, 100, "moveCableDuct updates X");
assert.strictEqual(PS.State.rotateCableDuct90(newDuct.id), true, "rotateCableDuct90 works");
assert.strictEqual(newDuct.orientation, "V", "rotateCableDuct90 flips orientation to V");
assert.strictEqual(PS.State.updateCableDuctProperties(newDuct.id, { depth_mm: 80 }), true, "updateCableDuctProperties works");
assert.strictEqual(newDuct.depth_mm, 80, "updateCableDuctProperties updates depth");
PS.State.setSelection({ type: "duct", uid: newDuct.id });
assert.strictEqual(PS.State.deleteSelected(), true, "deleteSelected deletes duct");
assert.strictEqual(PS.State.get().ducts.length, origDuctCount, "duct deleted from state");

const aiRailCmd = PS.AICopilot.executeLocalCommand("أضف DIN Rail على ارتفاع 520");
assert.strictEqual(aiRailCmd.appliedCount, 1, "AI add DIN Rail applied");
assert.ok(aiRailCmd.text.includes("520"), "AI add DIN Rail reports Y=520");

const aiDuctCmd = PS.AICopilot.executeLocalCommand("أضف مجرى أسلاك أفقي 60x60");
assert.strictEqual(aiDuctCmd.appliedCount, 1, "AI add duct applied");
assert.ok(aiDuctCmd.text.includes("60×60"), "AI add duct reports 60x60");

// Wire routing, waypoint editing, terminal reassignment, reverse & reset tests
PS.State.loadPreset("easypact_cvs_630a");
const stW = PS.State.get();
assert.ok(stW.components.length >= 3, "Expected >= 3 components for wire edit tests");
const wC1 = stW.components[0];
const wC2 = stW.components[1];
const wC3 = stW.components[2];
const rw = PS.State.routeWire(wC1.uid, "LOAD-P1", wC2.uid, "LINE-P1", "L1", 6, "TEST-W1");
assert.ok(rw && rw.route_pts.length >= 3, "routeWire produces >= 3 route_pts (at least 1 draggable waypoint)");
assert.ok(rw.length_mm > 60, "routeWire computes positive length_mm");

const wpIdx = 1;
const movedWp = PS.State.moveWireWaypoint(rw.uid, wpIdx, 250, 750, true);
assert.strictEqual(movedWp, true, "moveWireWaypoint moves waypoint");
assert.strictEqual(rw.custom_route, true, "moveWireWaypoint marks custom_route=true");
assert.strictEqual(rw.route_pts[wpIdx].x, 250, "waypoint X snapped/updated to 250");
assert.strictEqual(rw.route_pts[wpIdx].y, 750, "waypoint Y snapped/updated to 750");

const compOrigX = wC2.x_mm;
PS.State.moveComponent(wC2.uid, compOrigX + 20, wC2.y_mm, true);
assert.strictEqual(rw.route_pts[wpIdx].x, 250, "custom waypoint preserved when connected component moves");

const ptsBeforeAdd = rw.route_pts.length;
assert.strictEqual(PS.State.addWireWaypoint(rw.uid), true, "addWireWaypoint inserts new waypoint");
assert.strictEqual(rw.route_pts.length, ptsBeforeAdd + 1, "route_pts increased by 1");

assert.strictEqual(PS.State.updateWireProperties(rw.uid, { to_uid: wC3.uid, from_term: "LOAD-P2", to_term: "LINE-P2", route_mode: "direct" }), true, "updateWireProperties changes terminals and mode");
assert.strictEqual(rw.to_uid, wC3.uid, "to_uid updated");
assert.strictEqual(rw.from_term, "LOAD-P2", "from_term updated");
assert.strictEqual(rw.to_term, "LINE-P2", "to_term updated");
assert.strictEqual(rw.route_mode, "direct", "route_mode updated to direct");
assert.strictEqual(rw.custom_route, false, "endpoint/mode change recalculates auto route");

assert.strictEqual(PS.State.reverseWireDirection(rw.uid), true, "reverseWireDirection swaps wire direction");
assert.strictEqual(rw.from_uid, wC3.uid, "reverse swapped from_uid");
assert.strictEqual(rw.to_uid, wC1.uid, "reverse swapped to_uid");
assert.strictEqual(rw.from_term, "LINE-P2", "reverse swapped from_term");
assert.strictEqual(rw.to_term, "LOAD-P2", "reverse swapped to_term");

PS.State.moveWireWaypoint(rw.uid, 1, 300, 600, true);
assert.strictEqual(rw.custom_route, true, "custom_route set again");
assert.strictEqual(PS.State.resetWireRoute(rw.uid, "duct"), true, "resetWireRoute restores automatic duct route");
assert.strictEqual(rw.custom_route, false, "resetWireRoute clears custom_route");
assert.strictEqual(rw.route_mode, "duct", "resetWireRoute updates route_mode");

// reconnectWireEndpoint tests (v2.7.0)
const rc1 = PS.State.reconnectWireEndpoint(rw.uid, "to", wC2.uid, "LINE-P3");
assert.strictEqual(rc1, true, "reconnectWireEndpoint(to) succeeds");
assert.strictEqual(rw.to_uid, wC2.uid, "to_uid updated to wC2");
assert.strictEqual(rw.to_term, "LINE-P3", "to_term updated to LINE-P3");
const rc2 = PS.State.reconnectWireEndpoint(rw.uid, "from", wC1.uid, "LOAD-P2");
assert.strictEqual(rc2, true, "reconnectWireEndpoint(from) succeeds");
assert.strictEqual(rw.from_uid, wC1.uid, "from_uid updated to wC1");
assert.strictEqual(rw.from_term, "LOAD-P2", "from_term updated to LOAD-P2");
const rcSelf = PS.State.reconnectWireEndpoint(rw.uid, "from", wC2.uid, "LOAD");
assert.strictEqual(rcSelf, false, "reconnectWireEndpoint rejects same component on both ends");

// AI Copilot matching tests for newly added datasheets
const addCt200 = PS.AICopilot.executeLocalCommand("أضف محول تيار METSECT5CC020");
assert.strictEqual(addCt200.appliedCount, 1, "AI add METSECT5CC020 applies");
assert.ok(addCt200.text.includes("METSECT5CC020"), "AI matched METSECT5CC020");
const addPm2120 = PS.AICopilot.executeLocalCommand("أضف عداد PM2120");
assert.strictEqual(addPm2120.appliedCount, 1, "AI add PM2120 applies");
assert.ok(addPm2120.text.includes("METSEPM2120"), "AI matched METSEPM2120");

// Inner Hinged Door / Deadfront Panel tests (v2.9.0)
PS.State.loadPreset("easypact_cvs_630a");
const st29 = PS.State.get();
const pm1 = st29.components.find((c) => c.tag === "PM1");
assert.ok(pm1, "PM1 meter present in preset");
assert.strictEqual(pm1.mount_plane, "inner_door", "PM1 defaults to inner_door mount_plane");
const expectedDoorZ = Math.max(115, Math.round(st29.enclosure.depth_mm - 105));
assert.strictEqual(PS.State.getInnerDoorZ(), expectedDoorZ, "getInnerDoorZ matches enclosure depth minus 105mm");
assert.ok(PS.State.getEffectiveCompZ(pm1) > PS.State.getInnerDoorZ() - 70, "Inner-door meter positioned flush at inner door front plane");

const pm2120Comp = PS.State.addComponent("METSEPM2120", 700, 1520, "PM2");
assert.ok(pm2120Comp, "METSEPM2120 adds cleanly on inner_door");
assert.strictEqual(pm2120Comp.mount_plane, "inner_door", "METSEPM2120 defaults to inner_door mount_plane");

const cutouts29 = PS.State.getInnerDoorCutouts();
const pm2Cut = cutouts29.find((k) => k.tag === "PM2");
assert.ok(pm2Cut && pm2Cut.kind === "meter_cutout", "PM2 generates meter_cutout on inner door");
assert.strictEqual(pm2Cut.w_mm, 92, "PM2120 cutout width is 92mm");
assert.strictEqual(pm2Cut.h_mm, 92, "PM2120 cutout height is 92mm");
assert.ok(cutouts29.some((k) => k.kind === "breaker_escutcheon"), "Breaker escutcheon cutouts present on inner door");

// Switching PM2 between plate and inner_door
PS.State.updateComponentProperties(pm2120Comp.uid, { mount_plane: "plate" });
assert.strictEqual(pm2120Comp.mount_plane, "plate", "updateComponentProperties switches to plate");
PS.State.updateComponentProperties(pm2120Comp.uid, { mount_plane: "inner_door" });
assert.strictEqual(pm2120Comp.mount_plane, "inner_door", "updateComponentProperties switches back to inner_door");

// DXF export includes Inner Door + Cutouts layers
const dxf29 = PS.Exporters.buildDxfString(PS.State.get());
assert.ok(dxf29.includes("_AI_3D_07_INNER_DOOR"), "DXF includes _AI_3D_07_INNER_DOOR layer");
assert.ok(dxf29.includes("_AI_INNER_DOOR_CUTOUTS"), "DXF includes _AI_INNER_DOOR_CUTOUTS layer");
assert.ok(dxf29.includes("PM2 CUTOUT 92x92"), "DXF includes PM2 92x92 cutout annotation");

// AI Copilot local toggle test
const aiHideId = PS.AICopilot.executeLocalCommand("إخفاء الباب الداخلي");
assert.strictEqual(aiHideId.appliedCount, 1, "AI hides inner door");
assert.strictEqual(PS.State.get().layers.inner_door, false, "inner_door layer hidden");
const aiShowId = PS.AICopilot.executeLocalCommand("إظهار التقفيلة الداخلية");
assert.strictEqual(aiShowId.appliedCount, 1, "AI shows inner door");
assert.strictEqual(PS.State.get().layers.inner_door, true, "inner_door layer visible");

// Verify all 5 presets have 0 collisions and >= 25mm outer door clearance with inner door active
for (const pk29 of ["easypact_cvs_630a", "compact_nsx_630a", "smdb_250a", "mcc_400a", "custom_empty"]) {
  PS.State.loadPreset(pk29);
  const cols29 = PS.State.detectCollisions();
  const stats29 = PS.State.computeThermalAndStats();
  assert.strictEqual(cols29.count, 0, "Preset " + pk29 + " zero collisions with inner door");
  assert.ok(stats29.doorClearanceMm >= 25, "Preset " + pk29 + " outer door clearance >= 25mm (got " + stats29.doorClearanceMm + ")");
}

// Realistic Per-Side Enclosure Checkboxes, Openable Outer & Inner Doors, and IEC Cable Sizing (v2.10.0)
PS.State.loadPreset("easypact_cvs_630a");
assert.strictEqual(PS.State.setEnclosureFace("left_solid", true), true, "setEnclosureFace left_solid=true");
assert.strictEqual(PS.State.get().enclosureFaces.left_solid, true, "left_solid persisted");
assert.strictEqual(PS.State.setEnclosureFace("right_solid", true), true, "setEnclosureFace right_solid=true");
assert.strictEqual(PS.State.setEnclosureFace("outer_door_open", true), true, "open outer door");
assert.strictEqual(PS.State.get().enclosureFaces.outer_door_open, true, "outer_door_open persisted");
assert.strictEqual(PS.State.setEnclosureFace("inner_door_open", true), true, "open inner door");
assert.strictEqual(PS.State.get().enclosureFaces.inner_door_open, true, "inner_door_open persisted");

PS.State.setEnclosureAppearancePreset("realistic");
assert.strictEqual(PS.State.get().enclosureFaces.outer_door_solid, true, "realistic preset sets outer_door_solid=true");
assert.strictEqual(PS.State.get().enclosureFaces.inner_door_solid, true, "realistic preset sets inner_door_solid=true");
assert.strictEqual(PS.State.get().enclosureFaces.top_solid, true, "realistic preset sets top_solid=true");

PS.State.setEnclosureAppearancePreset("xray");
assert.strictEqual(PS.State.get().enclosureFaces.left_solid, false, "xray preset sets left_solid=false");
assert.strictEqual(PS.State.get().enclosureFaces.inner_door_open, false, "xray preset closes inner door");

// Cable sizing table & heavy cable routing (up to 300mm2)
const info95 = PS.State.getCableSizeInfo(95);
assert.strictEqual(info95.gland, "M50", "95mm2 recommends M50 gland");
assert.ok(info95.ampacity_a >= 200, "95mm2 ampacity >= 200A");
const info240 = PS.State.getCableSizeInfo(240);
assert.strictEqual(info240.gland, "M63", "240mm2 recommends M63 gland");

const cA = PS.State.get().components[0], cB = PS.State.get().components[1];
const heavyWire = PS.State.routeWire(cA.uid, "LOAD-P1", cB.uid, "LINE-P1", "L1", 120, "MAIN-120");
assert.ok(heavyWire && heavyWire.size_mm2 === 120, "routeWire supports 120mm2 cable");
PS.State.updateWireProperties(heavyWire.uid, { size_mm2: 185 });
assert.strictEqual(heavyWire.size_mm2, 185, "updateWireProperties updates cable to 185mm2");

// AI Copilot Door Open/Close + Per-side Realistic + Heavy Cable commands
const aiOpenId = PS.AICopilot.executeLocalCommand("افتح الباب الداخلي");
assert.strictEqual(aiOpenId.appliedCount, 1, "AI opens inner door");
assert.strictEqual(PS.State.get().enclosureFaces.inner_door_open, true, "inner_door_open=true via AI");
const aiCloseOd = PS.AICopilot.executeLocalCommand("اقفل الباب الخارجي");
assert.strictEqual(aiCloseOd.appliedCount, 1, "AI closes outer door");
assert.strictEqual(PS.State.get().enclosureFaces.outer_door_open, false, "outer_door_open=false via AI");
const aiLeftSolid = PS.AICopilot.executeLocalCommand("أضف الجنب الأيسر صلب");
assert.strictEqual(PS.State.get().enclosureFaces.left_solid, true, "AI sets left_solid=true");
const aiCable = PS.AICopilot.executeLocalCommand("أضف كابل 95 مم بين " + cA.tag + " و " + cB.tag);
assert.ok(aiCable.appliedCount >= 1 && aiCable.text.includes("95"), "AI routes 95mm2 cable");

// Project Submittal & Multi-Angle Export checks (v2.11.0)
PS.State.loadPreset("easypact_cvs_630a");
const subHtml = PS.Exporters.buildProjectSubmittalHtml(PS.State.get(), [
  { key: "front", label: "Front Elevation", shortLabel: "FRONT", dataUrl: "data:image/png;base64,iVBORw0KGgo=" }
]);
assert.ok(subHtml.includes("Shop Drawing & Technical Submittal"), "Submittal HTML header present");
assert.ok(subHtml.includes("1000 × 2000 × 600 mm"), "Submittal HTML shows enclosure dimensions");
assert.ok(subHtml.includes("Front Elevation"), "Submittal HTML embeds view gallery");
assert.ok(subHtml.includes("window.print()"), "Submittal HTML includes Print/PDF button");

const aiExpHelp = PS.AICopilot.executeLocalCommand("ازاي استخرج اللوحة صور من اكثر من زاوية لملفات المشروع");
assert.ok(aiExpHelp.text.includes("6 زوايا") && aiExpHelp.text.includes("PDF"), "AI explains submittal & 6-view export");

// Schneider 2P A9F74216 STL + Pure-JS STL Importer + Custom Catalog Persistence checks
assert.ok(PS.Meshes && PS.Meshes.frames.acti9_2p, "Expected acti9_2p STL frame from a9f74216.stl");
assert.strictEqual(PS.Meshes.resolveFrameKey({ part_number: "A9F74216", poles: 2, category: "mcb" }), "acti9_2p", "2P Acti9 maps to acti9_2p");
assert.strictEqual(PS.Meshes.resolveFrameKey({ part_number: "A9F74116", poles: 1, category: "mcb" }), "acti9_1p", "1P Acti9 maps to acti9_1p");
const sampleAsciiStl = [
  "solid box",
  "facet normal 0 0 1",
  "  outer loop",
  "    vertex 0 0 0",
  "    vertex 36 0 0",
  "    vertex 36 85 72",
  "  endloop",
  "endfacet",
  "endsolid box"
].join("\n");
const stlBytes = new TextEncoder().encode(sampleAsciiStl);
const parsedMesh = PS.Meshes.parseStlBuffer(stlBytes, "test_custom.stl", 500);
assert.strictEqual(`${parsedMesh.raw_dims_mm[0]}x${parsedMesh.raw_dims_mm[1]}x${parsedMesh.raw_dims_mm[2]}`, "36x85x72", "parseStlBuffer computes exact raw_dims_mm");
assert.ok(parsedMesh.v.length >= 9 && parsedMesh.f.length >= 3, "parseStlBuffer builds vertices & faces");
PS.Catalog.addOrUpdateCustomComponent({
  part_number: "ABB-S202-C16",
  manufacturer: "ABB",
  series: "S202 C16 2P",
  category: "mcb",
  poles: 2,
  rated_amps: 16,
  width_mm: 35,
  height_mm: 88,
  depth_mm: 69,
  din_rail: true,
  custom_mesh: { source_stl: parsedMesh.source_stl, raw_dims_mm: parsedMesh.raw_dims_mm, v: parsedMesh.v, f: parsedMesh.f }
});
const exportedWithCustom = JSON.parse(PS.Exporters.buildAiEngPanelJson(PS.State.get()));
assert.ok(Array.isArray(exportedWithCustom.custom_catalog) && exportedWithCustom.custom_catalog.length === 1, "Project export embeds custom_catalog");
assert.ok(exportedWithCustom.custom_catalog[0].custom_mesh && exportedWithCustom.custom_catalog[0].custom_mesh.f.length >= 3, "Exported custom_catalog keeps custom_mesh");
PS.Catalog.clearCustomComponents();
const reimp = PS.State.importCatalogFromJson(JSON.stringify(exportedWithCustom));
assert.ok(reimp.added >= 1 && PS.Catalog.findComponent("ABB-S202-C16").custom_mesh, "Importing project JSON restores custom_mesh");
PS.Catalog.clearCustomComponents();

// Cable Power/Control Lengths, Copper Weight (kg), Lugs/Ferrules BOM, Z-Spacers & Deadfront Flush tests
PS.State.loadPreset("mcc_400a");
const cbom = PS.State.computeCableAndCopperBom(60);
assert.ok(cbom.power_length_m > 0 && cbom.control_length_m > 0, "Expected both Power and Control cable lengths > 0");
assert.ok(cbom.wire_copper_kg > 0 && cbom.busbar_copper_kg > 0 && cbom.total_copper_kg > cbom.wire_copper_kg, "Expected valid Copper weights");
assert.strictEqual(cbom.total_lugs_qty, PS.State.get().wires.length * 2, "Expected 2 lugs/ferrules per wire");
assert.ok(cbom.by_size.length >= 2, "Expected multiple cable sizes grouped");
const cutCsv = PS.Exporters.buildWireCutListCsv(PS.State.get());
assert.ok(cutCsv.includes("SUMMARY") && cutCsv.includes("Total Panel Cu (kg)"), "WireCutList CSV includes Copper & Lugs summary");

const testComp = PS.State.get().components.find((c) => c.part_number && c.part_number.startsWith("A9F"));
assert.ok(testComp, "Found Acti9 MCB in mcc_400a");
const baseZ = PS.State.getEffectiveCompZ(testComp);
PS.State.updateComponentProperties(testComp.uid, { z_offset_mm: 120 });
assert.strictEqual(PS.State.getEffectiveCompZ(testComp), baseZ + 120, "z_offset_mm raises component cleanly off backplate");
const bulkCnt = PS.State.applyMountModeToAllBreakers("deadfront_flush");
assert.ok(bulkCnt >= 5, "applyMountModeToAllBreakers raises breakers flush with deadfront");
const innerZ = PS.State.getInnerDoorZ();
const testSpec = PS.State.getCompSpec(testComp);
const effToggleTip = PS.State.getEffectiveCompZ(testComp, testSpec) + (testSpec.toggle_depth_mm || (testSpec.depth_mm + 16));
assert.ok(effToggleTip >= innerZ + 3, "deadfront_flush brings breaker toggle handle through deadfront cutout");
const cutsAfter = PS.State.getInnerDoorCutouts();
const compCut = cutsAfter.find((ct) => ct.uid === testComp.uid && ct.is_flush_protruding === true);
assert.ok(compCut && compCut.h_mm <= testSpec.height_mm * 0.36, "Inner door cutout exposes ONLY compact toggle handle slot");
assert.ok(PS.State.computeThermalAndStats().doorClearanceMm >= 25, "Deadfront flush keeps >=25mm outer door clearance");

// Verify close adjacent devices still route through horizontal wire duct when routeMode='duct'
PS.State.loadPreset("easypact_cvs_630a");
const fr2Comp = PS.State.get().components.find((c) => c.tag === "FR2");
const kpr1Comp = PS.State.get().components.find((c) => c.tag === "KPR1");
assert.ok(fr2Comp && kpr1Comp, "Found adjacent FR2 and KPR1 in easypact_cvs_630a");
const adjWire = PS.State.routeWire(fr2Comp.uid, "LINE-P3", kpr1Comp.uid, "LINE-P1", "L1", 4, "ADJ-DUCT");
assert.ok(adjWire && adjWire.route_pts.length >= 4, "Adjacent wire in duct mode enters wire duct (>=4 route_pts)");
const maxWireY = Math.max(...adjWire.route_pts.map((pt) => pt.y));
const fr2TopY = fr2Comp.y_mm + PS.State.getCompSpec(fr2Comp).height_mm;
assert.ok(maxWireY > fr2TopY + 20, "Adjacent wire travels UP into upper horizontal duct instead of jumping directly");

// Verify door-mounted devices (PM1) route neatly through left hinge vertical duct + flexible spiral loom (مكرونة)
const pmDoorWire = PS.State.get().wires.find((w) => w.code === "PM-L1");
assert.ok(pmDoorWire && pmDoorWire.route_pts.some((pt) => pt.isLoomStart) && pmDoorWire.route_pts.some((pt) => pt.isLoomEnd), "Door wire routes via hinge spiral loom");
const cbomDoor = PS.State.computeCableAndCopperBom(60);
assert.ok(cbomDoor.door_loom_wires >= 2 && cbomDoor.door_loom_m > 0, "Door spiral loom (مكرونة) counted in cable BOM");

// Verify exported AutoCAD R12 DXF has proper AC1009 header, TABLES/LAYER, POLYLINE/VERTEX/SEQEND, and no LWPOLYLINE/$INSUNITS
const dxfOut = PS.Exporters.buildDxfString(PS.State.get());
assert.ok(dxfOut.includes("$ACADVER") && dxfOut.includes("AC1009"), "DXF declares R12 AC1009 header");
assert.ok(dxfOut.includes("TABLES") && dxfOut.includes("_AI_3D_00_ENCLOSURE"), "DXF includes LAYER table");
assert.ok(dxfOut.includes("POLYLINE") && dxfOut.includes("VERTEX") && dxfOut.includes("SEQEND"), "DXF uses standard POLYLINE/VERTEX/SEQEND");
assert.ok(!dxfOut.includes("LWPOLYLINE") && !dxfOut.includes("$INSUNITS") && !dxfOut.includes("NaN"), "DXF avoids unversioned LWPOLYLINE/$INSUNITS/NaN");

// Verify Pall Ultra 60 UF 3-Bay Switchgear (2600x2000x600) layout, part numbers, zero collisions & door looms
PS.State.loadPreset("pall_ultra_60_uf");
const pallSt = PS.State.get();
assert.strictEqual(pallSt.enclosure.width_mm, 2600, "Pall Ultra 60 UF width=2600mm");
assert.strictEqual(pallSt.enclosure.height_mm, 2000, "Pall Ultra 60 UF height=2000mm");
assert.strictEqual(pallSt.enclosure.depth_mm, 600, "Pall Ultra 60 UF depth=600mm");
assert.deepStrictEqual(pallSt.enclosure.bays, [600, 1200, 800], "Pall Ultra 60 UF 3-bay split 600+1200+800");
assert.strictEqual(PS.State.detectCollisions().count, 0, "Pall Ultra 60 UF zero collisions");
assert.strictEqual(PS.State.detectSafetyClearanceViolations().count, 0, "Pall Ultra 60 UF zero safety clearance violations");
assert.ok(PS.State.computeThermalAndStats().doorClearanceMm >= 25, "Pall Ultra 60 UF outer door clearance >= 25mm");
assert.strictEqual(pallSt.components.filter((c) => c.part_number === "ATV340D30N4E").length, 2, "2x 30kW VFDs");
assert.strictEqual(pallSt.components.filter((c) => c.part_number === "ATV340D22N4E").length, 2, "2x 22kW VFDs");
assert.strictEqual(pallSt.components.filter((c) => c.part_number === "RSB2A080BD").length, 32, "32x RSB relays");
assert.strictEqual(pallSt.components.filter((c) => c.part_number === "XB4BD33").length, 7, "7x Door Selectors");
assert.ok(pallSt.components.some((c) => c.part_number === "6ES7513-1AL02-0AB0"), "S7-1500 PLC Rack");
assert.ok(pallSt.components.some((c) => c.part_number === "6AV2124-0QC02-0AX1" && c.mount_plane === "outer_door"), "TP1500 HMI on front door");
assert.ok(pallSt.wires.some((w) => w.code === "Q1-KM1-L1") && pallSt.wires.some((w) => w.code === "KM1-V1-L1") && pallSt.wires.some((w) => w.code === "PU9101A-L3"), "VFD1 3P series Q1->KM1->VFD1->XT");
assert.ok(pallSt.wires.some((w) => w.code === "CMP-1-L1") && pallSt.wires.some((w) => w.code === "CMP-2-L3"), "Air Comp 11kW 6-wire Star-Delta (2x 3-phase terminals)");
assert.ok(pallSt.wires.some((w) => w.code === "UPS-IN") && pallSt.wires.some((w) => w.code === "PN-X1"), "Sheet 02 Q8->UPS->PSU->PLC + PROFINET HMI");
const qfMainPall = pallSt.components.find((c) => c.tag === "QFMAIN");
assert.ok(qfMainPall && qfMainPall.y_mm <= 500, "QFMAIN mounted ergonomically at bottom-fed incomer height");
assert.strictEqual(qfMainPall.mount_mode, "deadfront_flush", "QFMAIN toggle handle protrudes cleanly through inner deadfront cutout");
const qfPallCut = PS.State.getInnerDoorCutouts().find((ct) => ct.uid === qfMainPall.uid);
assert.ok(qfPallCut && qfPallCut.is_flush_protruding === true && qfPallCut.h_mm <= 58, "QFMAIN deadfront cutout exposes ONLY compact toggle handle");
assert.strictEqual(pallSt.wires.filter((w) => w.from_uid === qfMainPall.uid || w.to_uid === qfMainPall.uid).length, 0, "Zero stacked feeder cables directly on QFMAIN lugs");
assert.ok(pallSt.busbars.some((b) => b.tag === "RISER-P1") && pallSt.components.some((c) => c.tag === "DIST-MAIN" && c.part_number === "LGY425048"), "Compact local risers feed Linergy DS 250A distribution block");
assert.ok(pallSt.busbars.length <= 8, "No excessive copper busbars wrapping across bays");
assert.ok(pallSt.wires.some((w) => w.code === "SPD-PE") && pallSt.wires.some((w) => w.code === "SPD-L1"), "SPD1 connected on both power and PE terminals");
const hmiWire = pallSt.wires.find((w) => w.code === "F2-HMI");
const hmiLoomPt = hmiWire && hmiWire.route_pts.find((pt) => pt.isLoomStart);
assert.ok(hmiLoomPt && hmiLoomPt.x >= 1780, "Bay 3 door HMI loom routes via Bay 3's own hinge duct (VD-B3-L), not Bay 1");
const pallCompMap = new Map(pallSt.components.map((c) => [c.uid, c]));
const pallDoorWires = pallSt.wires.filter((w) => {
  const f = pallCompMap.get(w.from_uid);
  const t = pallCompMap.get(w.to_uid);
  return (f && f.mount_plane === "outer_door") || (t && t.mount_plane === "outer_door");
});
assert.strictEqual(pallDoorWires.length, 14, "Expected 14 outer_door harness wires in pall_ultra_60_uf");
for (const dw of pallDoorWires) {
  const pts = dw.route_pts || [];
  assert.ok(pts.some((p) => p.isLoomStart) && pts.some((p) => p.isLoomEnd), `${dw.code} crosses via hinge spiral loom`);
  assert.ok(pts.filter((p) => p.onDoor).every((p) => p.doorPlane === "outer_door"), `${dw.code} tags onDoor vertices with outer_door`);
}

// Verify full project JSON save & open round-trip + UID sequence bump safety
const exportedProj = PS.State.exportProjectJson();
const exportedStr = JSON.stringify(exportedProj);
PS.State.newBlankPanel();
assert.strictEqual(PS.State.get().components.length, 0, "Blank panel cleared before project load");
const reloadedProj = PS.State.importProjectJson(exportedStr);
assert.strictEqual(reloadedProj.panelName, "PALL-ULTRA-60-UF-PLANT", "Project JSON restored panelName");
assert.strictEqual(reloadedProj.components.length, pallSt.components.length, "Project JSON restored all components");
assert.strictEqual(reloadedProj.wires.length, pallSt.wires.length, "Project JSON restored all wires");
assert.strictEqual(reloadedProj.busbars.length, pallSt.busbars.length, "Project JSON restored all busbars");
const extraAfterImport = PS.State.addComponent("A9F74106", 100, 100, "plate", "din");
assert.ok(extraAfterImport && reloadedProj.components.filter((c) => c.uid === extraAfterImport.uid).length === 1, "Unique UID generated safely after project JSON import");
PS.State.loadPreset("pall_ultra_60_uf");

// Verify cable totals by size (2.5mm2 & 1.5mm2 combined), accessories BOM, and forced-fan thermal calculation
const pallCbom = PS.State.computeCableAndCopperBom(60);
const row25 = pallCbom.totals_by_size.find((r) => r.size_mm2 === 2.5);
const row15 = pallCbom.totals_by_size.find((r) => r.size_mm2 === 1.5);
assert.ok(row25 && row25.total_length_m > 10 && row15 && row15.total_length_m > 20, "Totals by size combine 2.5mm2 & 1.5mm2 cleanly");
assert.ok(pallCbom.accessories && pallCbom.accessories.din_rail_m > 4 && pallCbom.accessories.wire_duct_m > 15 && pallCbom.accessories.wire_markers_qty === pallSt.wires.length * 2, "Accessories quantities calculated");
const pallThermal = PS.State.computeThermalAndStats();
assert.ok(pallThermal.installedFanCount === 2 && pallThermal.installedAirflowM3h === 600, "Detected 2x 300m3/h cooling fans");
assert.ok(pallThermal.naturalTopTempC >= 75 && pallThermal.topTempC <= 55, "Forced fans lower internal temp from ~79C to <= 55C");

// Verify Fe/Mn Well Water Treatment Plant 800x2000x400 corrected panel & audit findings
PS.State.loadPreset("fe_mn_water_plant");
const feSt = PS.State.get();
assert.strictEqual(`${feSt.enclosure.width_mm}x${feSt.enclosure.height_mm}x${feSt.enclosure.depth_mm}`, "800x2000x400", "Fe/Mn panel enclosure 800x2000x400");
assert.strictEqual(PS.State.detectCollisions().count, 0, "Fe/Mn panel zero collisions");
assert.strictEqual(PS.State.detectSafetyClearanceViolations().count, 0, "Fe/Mn panel zero clearance violations");
assert.strictEqual(feSt.components.filter((c) => /^SK\d+$/.test(c.tag)).length, 19, "19x Type-2 MPCBs SK1..SK19");
assert.strictEqual(feSt.components.filter((c) => c.part_number === "LC1E09M7").length, 19, "19x Contactors K1..K19");
assert.ok(feSt.components.some((c) => c.tag === "Q1" && c.mount_mode === "deadfront_flush" && c.y_mm <= 400), "Bottom-fed Q1 100A flush toggle through inner door");
const q1FeCut = PS.State.getInnerDoorCutouts().find((ct) => ct.tag === "Q1");
assert.ok(q1FeCut && q1FeCut.is_flush_protruding === true && feSt.busbars.some((b) => b.tag === "RISER-P1"), "Q1 toggle cutout on inner door + compact copper risers through CTs into DIST-MAIN");
assert.ok(feSt.components.some((c) => c.tag === "PSU-24V") && feSt.components.some((c) => c.tag === "DIST-MAIN"), "Safe 24VDC float PSU + Linergy DS distribution block");
assert.strictEqual(PS.State.getFeMnAuditFindings().length, 6, "6 schematic audit comparison findings available");

// Verify door visibility & separate door-parts toggles (outer_door_parts & inner_door_parts)
const sampleOuterComp = pallSt.components.find((c) => c.mount_plane === "outer_door");
const samplePlateComp = pallSt.components.find((c) => (c.mount_plane || "plate") === "plate");
assert.ok(sampleOuterComp && samplePlateComp, "Found outer_door and plate components");
PS.State.setLayerVisible("door", false);
assert.strictEqual(PS.State.get().layers.outer_door_parts, false, "Hiding outer door also hides outer_door_parts");
assert.strictEqual(PS.State.isComponentVisibleInLayers(sampleOuterComp), false, "Outer door component hidden when door unchecked");
assert.strictEqual(PS.State.isComponentVisibleInLayers(samplePlateComp), true, "Plate component stays visible");
PS.State.setLayerVisible("door", true);
assert.strictEqual(PS.State.get().layers.outer_door_parts, true, "Showing outer door restores outer_door_parts");
PS.State.setLayerVisible("outer_door_parts", false);
assert.strictEqual(PS.State.get().layers.door, true, "Unchecking outer_door_parts keeps outer door frame visible");
assert.strictEqual(PS.State.isComponentVisibleInLayers(sampleOuterComp), false, "Outer door parts can be hidden separately");
PS.State.setLayerVisible("inner_door", false);
assert.strictEqual(PS.State.get().layers.inner_door_parts, false, "Hiding inner door also hides inner_door_parts");
const sampleInnerComp = { uid: "cmp_inner_test", mount_plane: "inner_door" };
assert.strictEqual(PS.State.isComponentVisibleInLayers(sampleInnerComp), false, "Inner door component hidden when inner_door unchecked");
PS.State.setLayerVisible("inner_door", true);
assert.strictEqual(PS.State.get().layers.inner_door_parts, true, "Showing inner door restores inner_door_parts");
PS.State.setLayerVisible("inner_door_parts", false);
assert.strictEqual(PS.State.get().layers.inner_door, true, "Unchecking inner_door_parts keeps inner door sheet visible");
assert.strictEqual(PS.State.isComponentVisibleInLayers(sampleInnerComp), false, "Inner door parts can be hidden separately");

// Verify project JSON round-trip (.sps3d.json with BOM/wrapper + *_aiengpanel.json + catalog diagnostic)
PS.State.loadPreset("pall_ultra_60_uf");
const spsJson = JSON.stringify({ project: PS.State.exportProjectJson() });
PS.State.loadPreset("fe_mn_water_plant");
const restoredSps = PS.State.importProjectJson("\uFEFF" + spsJson);
assert.strictEqual(restoredSps.panelName, "PALL-ULTRA-60-UF-PLANT", "Restored .sps3d.json with BOM and project wrapper");
assert.strictEqual(restoredSps.components.length, pallSt.components.length, "Restored exact component count from .sps3d.json");
assert.strictEqual(PS.State.detectCollisions().count, 0, "Restored .sps3d.json has 0 collisions");
const aiEngJson = PS.Exporters.buildAiEngPanelJson(restoredSps);
PS.State.loadPreset("fe_mn_water_plant");
const restoredAiEng = PS.State.importProjectJson(aiEngJson);
assert.strictEqual(restoredAiEng.panelName, "PALL-ULTRA-60-UF-PLANT", "Restored *_aiengpanel.json cleanly");
assert.ok(restoredAiEng.wires.length > 50 && restoredAiEng.wires[0].from_uid && restoredAiEng.busbars.length > 0, "Normalized wires & busbars from aiengpanel JSON");
assert.strictEqual(PS.State.detectCollisions().count, 0, "Restored *_aiengpanel.json has 0 collisions");
assert.throws(() => PS.State.importProjectJson(PS.Exporters.buildUnifiedCatalogJson()), /Catalog JSON/, "Catalog JSON gives explicit guidance");

console.log("SMOKE_SUITE=PASSED");
