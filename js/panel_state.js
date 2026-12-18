(function (global) {
  "use strict";

  var ROOT = global.PanelStudio = global.PanelStudio || {};

  var PHASE_COLORS = {
    L1: "#EF4444",
    L2: "#EAB308",
    L3: "#3B82F6",
    N: "#38BDF8",
    PE: "#22C55E",
    CTRL: "#F97316"
  };

  var _uidSeq = 1;
  function nextUid(prefix) {
    return (prefix || "id") + "_" + (_uidSeq++);
  }

  function cloneJson(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  var state = {
    panelName: "MCC-SCH-400A",
    codingScheme: "circuit_phase", // circuit_phase | numeric | iec_motor
    numericStart: 101,
    enclosure: null,
    plate: { width_mm: 720, height_mm: 1880, offset_x_mm: 40, offset_y_mm: 60 },
    rails: [],
    ducts: [],
    components: [],
    busbars: [],
    wires: [],
    layers: {
      enclosure: true,
      plate: true,
      rails: true,
      ducts_body: true,
      ducts_cover: true,
      components: true,
      busbars: true,
      wires: true,
      inner_door: true,
      inner_door_parts: true,
      door: true,
      outer_door_parts: true,
      cnc_holes: false,
      safety_zones: false,
      real_meshes: false
    },
    enclosureFaces: {
      left_solid: false,
      right_solid: false,
      top_solid: false,
      bottom_solid: true,
      back_solid: true,
      outer_door_solid: false,
      inner_door_solid: false,
      outer_door_open: false,
      inner_door_open: false
    },
    environment: {
      ambient_c: 35,
      mounting_type: "free_standing", // free_standing | wall_mounted | bayed_end | bayed_mid
      max_internal_c: 55
    },
    defaultMountMode: "auto", // auto | din | plate_direct | deadfront_flush
    selection: null, // { type: 'component'|'busbar'|'wire', uid: string }
    traceResult: null
  };

  var undoStack = [];
  var redoStack = [];
  var listeners = [];

  function subscribe(fn) {
    if (typeof fn === "function") listeners.push(fn);
  }

  function emitChange(reason) {
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](state, reason || "update"); } catch (e) { }
    }
  }

  function createSnapshot() {
    return cloneJson({
      panelName: state.panelName,
      codingScheme: state.codingScheme,
      numericStart: state.numericStart,
      enclosure: state.enclosure,
      plate: state.plate,
      rails: state.rails,
      ducts: state.ducts,
      components: state.components,
      busbars: state.busbars,
      wires: state.wires,
      layers: state.layers,
      enclosureFaces: state.enclosureFaces,
      environment: state.environment,
      defaultMountMode: state.defaultMountMode || "auto"
    });
  }

  function pushUndoSnapshot() {
    undoStack.push(createSnapshot());
    if (undoStack.length > 40) undoStack.shift();
    redoStack = [];
  }

  function restoreSnapshot(snap) {
    state.panelName = snap.panelName;
    state.codingScheme = snap.codingScheme;
    state.numericStart = snap.numericStart;
    state.enclosure = snap.enclosure;
    state.plate = snap.plate;
    state.rails = snap.rails;
    state.ducts = snap.ducts;
    state.components = snap.components;
    state.busbars = snap.busbars;
    state.wires = snap.wires;
    state.layers = snap.layers;
    if (state.layers.inner_door_parts === undefined) state.layers.inner_door_parts = state.layers.inner_door !== false;
    if (state.layers.outer_door_parts === undefined) state.layers.outer_door_parts = state.layers.door !== false;
    state.enclosureFaces = snap.enclosureFaces || {
      left_solid: false,
      right_solid: false,
      top_solid: false,
      bottom_solid: true,
      back_solid: true,
      outer_door_solid: false,
      inner_door_solid: false,
      outer_door_open: false,
      inner_door_open: false
    };
    state.environment = snap.environment || { ambient_c: 35, mounting_type: "free_standing", max_internal_c: 55 };
    state.defaultMountMode = snap.defaultMountMode || "auto";
    state.selection = null;
    state.traceResult = null;
    emitChange("undo_redo");
  }

  function undo() {
    if (undoStack.length === 0) return false;
    redoStack.push(createSnapshot());
    restoreSnapshot(undoStack.pop());
    return true;
  }

  function redo() {
    if (redoStack.length === 0) return false;
    undoStack.push(createSnapshot());
    restoreSnapshot(redoStack.pop());
    return true;
  }

  function setEnvironment(patch) {
    if (!patch || typeof patch !== "object") return;
    pushUndoSnapshot();
    if (typeof patch.ambient_c !== "undefined" && !isNaN(parseFloat(patch.ambient_c))) {
      state.environment.ambient_c = Math.max(10, Math.min(65, parseFloat(patch.ambient_c)));
    }
    if (typeof patch.max_internal_c !== "undefined" && !isNaN(parseFloat(patch.max_internal_c))) {
      state.environment.max_internal_c = Math.max(40, Math.min(75, parseFloat(patch.max_internal_c)));
    }
    if (typeof patch.mounting_type === "string" && patch.mounting_type) {
      state.environment.mounting_type = patch.mounting_type;
    }
    emitChange("environment");
  }

  function getComponentMountingHolesPlate(comp) {
    var spec = getCompSpec(comp);
    if (!comp || !spec) return [];
    var mode = getEffectiveMountMode(comp, spec);
    if (Array.isArray(spec.mounting_holes_mm) && spec.mounting_holes_mm.length > 0 && (mode === "plate_direct" || !spec.din_rail)) {
      return spec.mounting_holes_mm.map(function (h) {
        return {
          x: Math.round((comp.x_mm + h.x) * 10) / 10,
          y: Math.round((comp.y_mm + h.y) * 10) / 10,
          dia_mm: h.dia_mm || 6.0,
          screw: h.screw || "M5/Ø6"
        };
      });
    }
    if (mode === "din") {
      return [
        { x: Math.round((comp.x_mm + 4) * 10) / 10, y: Math.round((comp.y_mm + spec.height_mm / 2) * 10) / 10, dia_mm: 4.5, screw: "DIN" },
        { x: Math.round((comp.x_mm + spec.width_mm - 4) * 10) / 10, y: Math.round((comp.y_mm + spec.height_mm / 2) * 10) / 10, dia_mm: 4.5, screw: "DIN" }
      ];
    }
    var insetX = Math.min(12, Math.max(4, Math.round(spec.width_mm * 0.16)));
    var insetY = Math.min(12, Math.max(5, Math.round(spec.height_mm * 0.10)));
    return [
      { x: Math.round((comp.x_mm + insetX) * 10) / 10, y: Math.round((comp.y_mm + insetY) * 10) / 10, dia_mm: 5.5, screw: "M5" },
      { x: Math.round((comp.x_mm + spec.width_mm - insetX) * 10) / 10, y: Math.round((comp.y_mm + insetY) * 10) / 10, dia_mm: 5.5, screw: "M5" },
      { x: Math.round((comp.x_mm + insetX) * 10) / 10, y: Math.round((comp.y_mm + spec.height_mm - insetY) * 10) / 10, dia_mm: 5.5, screw: "M5" },
      { x: Math.round((comp.x_mm + spec.width_mm - insetX) * 10) / 10, y: Math.round((comp.y_mm + spec.height_mm - insetY) * 10) / 10, dia_mm: 5.5, screw: "M5" }
    ];
  }

  function getCompSpec(comp) {
    if (!comp) return null;
    return ROOT.Catalog.findComponent(comp.part_number) || comp._inline_spec || null;
  }

  function isInnerDoorDefaultSpec(spec) {
    return !!(spec && spec.category === "meter" && !spec.din_rail && spec.visual_style !== "ct_din");
  }

  function isComponentVisibleInLayers(comp, layersOpt) {
    var layers = layersOpt || state.layers || {};
    if (layers.components === false) return false;
    var mp = (comp && comp.mount_plane) || "plate";
    if (mp === "outer_door") {
      return layers.outer_door_parts !== undefined ? !!layers.outer_door_parts : (layers.door !== false);
    }
    if (mp === "inner_door") {
      return layers.inner_door_parts !== undefined ? !!layers.inner_door_parts : (layers.inner_door !== false);
    }
    return true;
  }

  function getEffectiveMountMode(comp, specOpt) {
    if (!comp) return "plate_direct";
    if ((comp.mount_plane || "plate") === "inner_door") return "inner_door";
    if ((comp.mount_plane || "plate") === "outer_door") return "outer_door";
    if (comp.mount_mode === "din" || comp.mount_mode === "plate_direct" || comp.mount_mode === "deadfront_flush") return comp.mount_mode;
    var spec = specOpt || getCompSpec(comp);
    return (spec && spec.din_rail) ? "din" : "plate_direct";
  }

  function getInnerDoorZ(encOpt) {
    var enc = encOpt || state.enclosure || { depth_mm: 600 };
    var depth = enc.depth_mm || 600;
    return Math.max(115, Math.round(depth - 105));
  }

  function getOuterDoorZ(encOpt) {
    var enc = encOpt || state.enclosure || { depth_mm: 600 };
    var depth = enc.depth_mm || 600;
    return Math.max(140, Math.round(depth - 30));
  }

  function getEffectiveCompZ(comp, specOpt) {
    if (!comp) return 16;
    var spec = specOpt || getCompSpec(comp);
    var mode = getEffectiveMountMode(comp, spec);
    var zOff = (typeof comp.z_offset_mm === "number" && !isNaN(comp.z_offset_mm)) ? Math.max(0, Math.min(500, comp.z_offset_mm)) : 0;
    if (mode === "inner_door") {
      var bezelProj = (spec && spec.depth_mm > 20) ? 14.5 : 2;
      return Math.round((getInnerDoorZ() + bezelProj - (spec ? spec.depth_mm : 60) + zOff) * 10) / 10;
    }
    if (mode === "outer_door") {
      var outerBezel = (spec && spec.depth_mm > 20) ? 14 : 6;
      return Math.round((getOuterDoorZ() + 12 + outerBezel - (spec ? spec.depth_mm : 60) + zOff) * 10) / 10;
    }
    if (mode === "deadfront_flush") {
      var innerZ = getInnerDoorZ();
      var dMm = spec ? (spec.depth_mm || 78) : 78;
      var encD = (state.enclosure && state.enclosure.depth_mm) ? state.enclosure.depth_mm : 600;
      var toggleExtra = spec && spec.toggle_depth_mm ? Math.max(0, spec.toggle_depth_mm - dMm) : 16;
      // Sit breaker body behind the steel deadfront (Z <= innerZ) so ONLY the toggle handle protrudes through the cutout
      var desiredNose = (spec && (spec.category === "mccb" || spec.category === "acb")) ? -2 : 0;
      var maxSafeNose = (encD - 30 - 26) - innerZ - toggleExtra;
      var noseOut = Math.min(desiredNose, Math.max(-38, maxSafeNose));
      return Math.round((Math.max(12, innerZ + noseOut - dMm) + zOff) * 10) / 10;
    }
    if (mode === "plate_direct") {
      return Math.round((12 + zOff) * 10) / 10;
    }
    if (mode === "din") {
      return Math.round((22 + zOff) * 10) / 10;
    }
    return typeof comp.z_mm === "number" ? comp.z_mm : (spec && spec.din_rail ? (22 + zOff) : (12 + zOff));
  }

  function getInnerDoorCutouts() {
    var cutouts = [];
    var innerZ = getInnerDoorZ();
    for (var i = 0; i < state.components.length; i++) {
      var c = state.components[i];
      var s = getCompSpec(c);
      if (!s) continue;
      var effZ = getEffectiveCompZ(c, s);
      var effFront = effZ + Math.max(s.depth_mm || 0, s.toggle_depth_mm || 0);
      var mode = getEffectiveMountMode(c, s);
      var isProtruding = (mode === "inner_door") || (mode === "deadfront_flush") || (effFront >= innerZ - 2);
      if ((c.mount_plane || "plate") === "inner_door") {
        var cw = Math.max(20, Math.round((s.width_mm - 4) * 10) / 10);
        var ch = Math.max(20, Math.round((s.height_mm - 4) * 10) / 10);
        cutouts.push({
          kind: "meter_cutout",
          uid: c.uid,
          tag: c.tag,
          part_number: c.part_number,
          x_mm: Math.round((c.x_mm + 2) * 10) / 10,
          y_mm: Math.round((c.y_mm + 2) * 10) / 10,
          w_mm: cw,
          h_mm: ch,
          is_flush_protruding: true
        });
      } else if (s.category === "mccb" || s.category === "acb" || s.category === "mcb" || s.category === "rccb" || (mode === "deadfront_flush")) {
        var isMod = (s.category === "mcb" || s.category === "rccb");
        var isRotary = (s.visual_style || "") === "rotary_mpcb";
        var cutX, cutW, cutY, cutH;
        if (isMod) {
          // Narrow handle/toggle window only (hides body shoulders & terminal screws behind steel deadfront)
          cutX = c.x_mm + 1.5;
          cutW = Math.max(13, s.width_mm - 3);
          cutY = c.y_mm + s.height_mm * 0.34;
          cutH = Math.max(18, s.height_mm * 0.30);
        } else if (isRotary) {
          cutX = c.x_mm + s.width_mm * 0.18;
          cutW = Math.max(20, s.width_mm * 0.64);
          cutY = c.y_mm + s.height_mm * 0.31;
          cutH = Math.max(22, s.height_mm * 0.38);
        } else if (s.category === "mccb" || s.category === "acb") {
          // Tight central toggle & ON/OFF/Trip slot only (hides MCCB casing & copper lugs behind deadfront)
          cutX = c.x_mm + s.width_mm * 0.22;
          cutW = Math.max(22, s.width_mm * 0.56);
          cutY = c.y_mm + s.height_mm * 0.31;
          cutH = Math.max(24, s.height_mm * 0.28);
        } else {
          cutX = c.x_mm + s.width_mm * 0.24;
          cutW = Math.max(18, s.width_mm * 0.52);
          cutY = c.y_mm + s.height_mm * 0.36;
          cutH = Math.max(18, s.height_mm * 0.26);
        }
        cutouts.push({
          kind: "breaker_escutcheon",
          uid: c.uid,
          tag: c.tag,
          part_number: c.part_number,
          x_mm: Math.round(cutX * 10) / 10,
          y_mm: Math.round(cutY * 10) / 10,
          w_mm: Math.round(cutW * 10) / 10,
          h_mm: Math.round(cutH * 10) / 10,
          is_flush_protruding: isProtruding
        });
      }
    }
    return cutouts;
  }

  function buildChassisGeometry(enc) {
    var w = Math.max(350, enc.width_mm);
    var h = Math.max(450, enc.height_mm);
    var plateW = Math.max(280, w - 80);
    var plateH = Math.max(360, h - 120);
    state.plate = { width_mm: plateW, height_mm: plateH, offset_x_mm: (w - plateW) / 2, offset_y_mm: (h - plateH) / 2 };

    var ductW = plateW >= 560 ? 40 : 30;
    var sideMargin = 12;
    var innerLeft = sideMargin + ductW + 8;
    var innerRight = plateW - sideMargin - ductW - 8;
    var horizW = Math.max(120, innerRight - innerLeft - 6);
    var horizX = innerLeft + 3;

    var ducts = [];
    var rails = [];
    if (Array.isArray(enc.bays) && enc.bays.length === 3 && enc.bays[0] === 600 && enc.bays[1] === 1200 && enc.bays[2] === 800) {
      // Multi-Bay Pall Ultra 60 UF Plant Enclosure (Bay 1: 600 | Bay 2: 1200 | Bay 3: 800)
      var b1L = 18, b1R = 496;
      var b2L = 586, b2R = 1694;
      var b3L = 1786, b3R = 2464;
      ducts.push({ id: "VD-B1-L", orientation: "V", x_mm: b1L, y_mm: 30, width_mm: 36, height_mm: plateH - 60, depth_mm: 60 });
      ducts.push({ id: "VD-B1-R", orientation: "V", x_mm: b1R, y_mm: 30, width_mm: 36, height_mm: plateH - 60, depth_mm: 60 });
      ducts.push({ id: "VD-B2-L", orientation: "V", x_mm: b2L, y_mm: 30, width_mm: 40, height_mm: plateH - 60, depth_mm: 60 });
      ducts.push({ id: "VD-B2-R", orientation: "V", x_mm: b2R, y_mm: 30, width_mm: 40, height_mm: plateH - 60, depth_mm: 60 });
      ducts.push({ id: "VD-B3-L", orientation: "V", x_mm: b3L, y_mm: 30, width_mm: 38, height_mm: plateH - 60, depth_mm: 60 });
      ducts.push({ id: "VD-B3-R", orientation: "V", x_mm: b3R, y_mm: 30, width_mm: 38, height_mm: plateH - 60, depth_mm: 60 });

      [1810, 1550, 1040, 790, 240].forEach(function (yy, idx) {
        ducts.push({ id: "HD-B1-" + (idx + 1), orientation: "H", x_mm: 56, y_mm: yy, width_mm: 438, height_mm: 36, depth_mm: 60 });
      });
      [1805, 1045, 735, 250].forEach(function (yy, idx) {
        ducts.push({ id: "HD-B2-" + (idx + 1), orientation: "H", x_mm: 628, y_mm: yy, width_mm: 1064, height_mm: 38, depth_mm: 60 });
      });
      [1810, 1545, 1265, 1020, 795, 545].forEach(function (yy, idx) {
        ducts.push({ id: "HD-B3-" + (idx + 1), orientation: "H", x_mm: 1826, y_mm: yy, width_mm: 636, height_mm: 36, depth_mm: 60 });
      });

      rails.push({ id: "RAIL-B1-1", label: "Bay 1 DIN Rail (SPD / Relay)", y_mm: 935, x_start_mm: 64, x_end_mm: 488 });
      rails.push({ id: "RAIL-B2-1", label: "Bay 2 Row 2 (7x Motor Protection MPCBs)", y_mm: 905, x_start_mm: 642, x_end_mm: 1680 });
      rails.push({ id: "RAIL-B2-2", label: "Bay 2 Row 3 Top (Contactors + Star-Delta + DOL)", y_mm: 555, x_start_mm: 642, x_end_mm: 1680 });
      rails.push({ id: "RAIL-B2-3", label: "Bay 2 Row 3 Lower (Comp Overload LRE16 + Timer)", y_mm: 415, x_start_mm: 1110, x_end_mm: 1290 });
      rails.push({ id: "RAIL-B2-4", label: "Bay 2 Outgoing Power Terminals", y_mm: 150, x_start_mm: 642, x_end_mm: 1680 });
      rails.push({ id: "RAIL-B3-1", label: "Bay 3 Control MCBs + 24VDC PSU", y_mm: 1675, x_start_mm: 1834, x_end_mm: 2452 });
      rails.push({ id: "RAIL-B3-2", label: "Bay 3 Relay Bank 1 (16x RSB2A080BD)", y_mm: 1145, x_start_mm: 1834, x_end_mm: 2452 });
      rails.push({ id: "RAIL-B3-3", label: "Bay 3 Relay Bank 2 (16x RSB2A080BD)", y_mm: 905, x_start_mm: 1834, x_end_mm: 2452 });
      rails.push({ id: "RAIL-B3-4", label: "Bay 3 Field Marshalling Terminals", y_mm: 660, x_start_mm: 1834, x_end_mm: 2452 });

      state.ducts = ducts;
      state.rails = rails;
      return;
    }

    if (enc && enc.part_number === "NSYSF20840") {
      // Fe/Mn Well Water Treatment 800x2000x400 (Clean Per-Row Ducts + Direct Inline SK->K Jumpers + Bottom-Fed Q1)
      ducts.push({ id: "VD-L", orientation: "V", x_mm: 12, y_mm: 24, width_mm: 40, height_mm: plateH - 48, depth_mm: 60 });
      ducts.push({ id: "VD-R", orientation: "V", x_mm: plateW - 52, y_mm: 24, width_mm: 40, height_mm: plateH - 48, depth_mm: 60 });
      [1832, 1640, 1485, 1215, 940, 775].forEach(function (yy, idx) {
        ducts.push({ id: "HD-" + (idx + 1), orientation: "H", x_mm: 56, y_mm: yy, width_mm: 608, height_mm: 30, depth_mm: 60 });
      });
      // Bottom-Right Terminal Marshalling Ducts (leave Bottom-Left x=56..236 open for Bottom Cable Entry -> Q1!)
      ducts.push({ id: "HD-XT1", orientation: "H", x_mm: 240, y_mm: 525, width_mm: 424, height_mm: 30, depth_mm: 60 });
      ducts.push({ id: "HD-XT2", orientation: "H", x_mm: 240, y_mm: 375, width_mm: 424, height_mm: 30, depth_mm: 60 });
      ducts.push({ id: "HD-BOT", orientation: "H", x_mm: 240, y_mm: 215, width_mm: 424, height_mm: 30, depth_mm: 60 });

      rails.push({ id: "RAIL-1", label: "Zone 1 Control MCBs + PFR + Master K20 + 24VDC PSU", y_mm: 1750, x_start_mm: 62, x_end_mm: 656 });
      rails.push({ id: "RAIL-RLY1", label: "Timers T1..T4 + Logic Relays R2..R19", y_mm: 1575, x_start_mm: 62, x_end_mm: 656 });
      rails.push({ id: "RAIL-SK1", label: "Motor Breakers SK1..SK10 (Well, Blower, Mixers, Dosing)", y_mm: 1425, x_start_mm: 62, x_end_mm: 656 });
      rails.push({ id: "RAIL-K1", label: "Motor Contactors K1..K10", y_mm: 1300, x_start_mm: 62, x_end_mm: 656 });
      rails.push({ id: "RAIL-SK2", label: "Motor Breakers SK11..SK19 (Chem Mix, CTW, Outlet, Spare)", y_mm: 1155, x_start_mm: 62, x_end_mm: 656 });
      rails.push({ id: "RAIL-K2", label: "Motor Contactors K11..K19", y_mm: 1030, x_start_mm: 62, x_end_mm: 656 });
      rails.push({ id: "RAIL-RLY2", label: "Alternation & Trip Relays R20..R36", y_mm: 880, x_start_mm: 62, x_end_mm: 656 });
      rails.push({ id: "RAIL-XT1", label: "Field Motor Terminals XT-WELL / BLW / MIX", y_mm: 615, x_start_mm: 240, x_end_mm: 656 });
      rails.push({ id: "RAIL-XT2", label: "Field Motor Terminals XT-DOS / CTW / OUT", y_mm: 465, x_start_mm: 240, x_end_mm: 656 });
      rails.push({ id: "RAIL-XT3", label: "Field Terminals XT-SPR + 24VDC Float Bank", y_mm: 315, x_start_mm: 240, x_end_mm: 656 });
      state.ducts = ducts;
      state.rails = rails;
      return;
    }

    ducts.push({ id: "VD-L", orientation: "V", x_mm: sideMargin, y_mm: 24, width_mm: ductW, height_mm: plateH - 48, depth_mm: 60 });
    ducts.push({ id: "VD-R", orientation: "V", x_mm: plateW - sideMargin - ductW, y_mm: 24, width_mm: ductW, height_mm: plateH - 48, depth_mm: 60 });

    if (plateH >= 1400) {
      // Tall floor-standing enclosure (e.g. 2000mm -> plate 1880mm)
      var hDuctYs = [plateH - 70, 1480, 1230, 1040, 850, 630, 290, 40];
      for (var i = 0; i < hDuctYs.length; i++) {
        ducts.push({ id: "HD-" + (i + 1), orientation: "H", x_mm: horizX, y_mm: hDuctYs[i], width_mm: horizW, height_mm: 40, depth_mm: 60 });
      }
      rails.push({ id: "RAIL-1", label: "DIN Rail 1 (Feeders / MCB / Fuses)", y_mm: 1155, x_start_mm: innerLeft + 6, x_end_mm: innerRight - 6 });
      rails.push({ id: "RAIL-2", label: "DIN Rail 2 (Contactors / Overloads)", y_mm: 965, x_start_mm: innerLeft + 6, x_end_mm: innerRight - 6 });
      rails.push({ id: "RAIL-3", label: "DIN Rail 3 (Spare Expansion Rail)", y_mm: 760, x_start_mm: innerLeft + 6, x_end_mm: innerRight - 6 });
      rails.push({ id: "RAIL-4", label: "DIN Rail 4 (Linergy Terminals)", y_mm: 165, x_start_mm: innerLeft + 6, x_end_mm: innerRight - 6 });
    } else if (plateH >= 800) {
      // Medium SMDB enclosure (e.g. 1000mm -> plate 880mm)
      var topY = plateH - 55;
      var stepYs = [topY, Math.round(plateH * 0.62), Math.round(plateH * 0.42), Math.round(plateH * 0.22), 35];
      for (var j = 0; j < stepYs.length; j++) {
        ducts.push({ id: "HD-" + (j + 1), orientation: "H", x_mm: horizX, y_mm: stepYs[j], width_mm: horizW, height_mm: 36, depth_mm: 55 });
      }
      rails.push({ id: "RAIL-1", label: "DIN Rail 1 (Acti9 MCB / RCCB)", y_mm: Math.round(plateH * 0.52), x_start_mm: innerLeft + 6, x_end_mm: innerRight - 6 });
      rails.push({ id: "RAIL-2", label: "DIN Rail 2 (Control / Relays)", y_mm: Math.round(plateH * 0.32), x_start_mm: innerLeft + 6, x_end_mm: innerRight - 6 });
      rails.push({ id: "RAIL-3", label: "DIN Rail 3 (Linergy Terminals)", y_mm: Math.round(plateH * 0.13), x_start_mm: innerLeft + 6, x_end_mm: innerRight - 6 });
    } else {
      // Compact enclosure (e.g. 600..800mm)
      ducts.push({ id: "HD-1", orientation: "H", x_mm: horizX, y_mm: plateH - 52, width_mm: horizW, height_mm: 34, depth_mm: 50 });
      ducts.push({ id: "HD-2", orientation: "H", x_mm: horizX, y_mm: Math.round(plateH * 0.56), width_mm: horizW, height_mm: 34, depth_mm: 50 });
      ducts.push({ id: "HD-3", orientation: "H", x_mm: horizX, y_mm: Math.round(plateH * 0.28), width_mm: horizW, height_mm: 34, depth_mm: 50 });
      ducts.push({ id: "HD-4", orientation: "H", x_mm: horizX, y_mm: 24, width_mm: horizW, height_mm: 34, depth_mm: 50 });
      rails.push({ id: "RAIL-1", label: "DIN Rail 1", y_mm: Math.round(plateH * 0.72), x_start_mm: innerLeft + 6, x_end_mm: innerRight - 6 });
      rails.push({ id: "RAIL-2", label: "DIN Rail 2", y_mm: Math.round(plateH * 0.42), x_start_mm: innerLeft + 6, x_end_mm: innerRight - 6 });
      rails.push({ id: "RAIL-3", label: "DIN Rail 3", y_mm: Math.round(plateH * 0.16), x_start_mm: innerLeft + 6, x_end_mm: innerRight - 6 });
    }

    state.ducts = ducts;
    state.rails = rails;
  }

  function findCompByUid(uid) {
    for (var i = 0; i < state.components.length; i++) {
      if (state.components[i].uid === uid) return state.components[i];
    }
    return null;
  }

  function findBusbarByUid(uid) {
    for (var i = 0; i < state.busbars.length; i++) {
      if (state.busbars[i].uid === uid) return state.busbars[i];
    }
    return null;
  }

  function findWireByUid(uid) {
    for (var i = 0; i < state.wires.length; i++) {
      if (state.wires[i].uid === uid) return state.wires[i];
    }
    return null;
  }

  function snapComponentPosition(spec, targetX, targetY, excludeUid, mountPlaneOpt, mountModeOpt) {
    var pw = state.plate.width_mm;
    var ph = state.plate.height_mm;
    var cw = spec ? spec.width_mm : 50;
    var ch = spec ? spec.height_mm : 80;
    var mPlane = mountPlaneOpt || (isInnerDoorDefaultSpec(spec) ? "inner_door" : "plate");
    var mMode = mPlane === "inner_door" ? "inner_door" : (mountModeOpt || ((spec && spec.din_rail) ? "din" : "plate_direct"));
    var x = Math.max(mPlane === "inner_door" ? 30 : 54, Math.min(pw - (mPlane === "inner_door" ? 30 : 54) - cw, targetX));
    var y = Math.max(30, Math.min(ph - 30 - ch, targetY));
    var railId = null;
    var guides = { railY: null, snapX: null };

    var usesDinSnap = (mMode === "din" || (mMode === "deadfront_flush" && spec && spec.din_rail));
    if (mPlane === "plate" && usesDinSnap && state.rails.length > 0) {
      var cy = y + ch / 2;
      var bestRail = null;
      var bestDist = Infinity;
      for (var r = 0; r < state.rails.length; r++) {
        var d = Math.abs(state.rails[r].y_mm - cy);
        if (d < bestDist) {
          bestDist = d;
          bestRail = state.rails[r];
        }
      }
      if (bestRail && bestDist <= 95) {
        y = bestRail.y_mm - ch / 2;
        railId = bestRail.id;
        guides.railY = bestRail.y_mm;
        x = Math.max(bestRail.x_start_mm, Math.min(bestRail.x_end_mm - cw, x));

        // Magnetic horizontal snap next to neighboring components on the same rail
        for (var i = 0; i < state.components.length; i++) {
          var o = state.components[i];
          if (o.uid === excludeUid) continue;
          var oSpec = getCompSpec(o);
          if (!oSpec || Math.abs((o.y_mm + oSpec.height_mm / 2) - bestRail.y_mm) > 20) continue;
          var rightEdge = o.x_mm + oSpec.width_mm;
          if (Math.abs(x - (rightEdge + 4)) <= 12) {
            x = rightEdge + 4;
            guides.snapX = x;
            break;
          }
          if (Math.abs(x - rightEdge) <= 6 && oSpec.din_rail && spec.din_rail) {
            x = rightEdge + 2;
            guides.snapX = x;
            break;
          }
          if (Math.abs((x + cw + 4) - o.x_mm) <= 12) {
            x = o.x_mm - cw - 4;
            guides.snapX = x + cw;
            break;
          }
        }
      }
    }

    return { x_mm: Math.round(x * 10) / 10, y_mm: Math.round(y * 10) / 10, rail_id: railId, guides: guides };
  }

  function findFirstFreePosition(spec, mountPlaneOpt, mountModeOpt) {
    var cw = spec.width_mm;
    var ch = spec.height_mm;
    var mPlane = mountPlaneOpt || (isInnerDoorDefaultSpec(spec) ? "inner_door" : "plate");
    var mMode = mPlane === "inner_door" ? "inner_door" : (mountModeOpt || ((spec && spec.din_rail) ? "din" : "plate_direct"));
    if (mPlane === "inner_door") {
      for (var my = Math.max(80, state.plate.height_mm - 200); my >= 120; my -= 120) {
        for (var mx = Math.max(60, Math.round(state.plate.width_mm * 0.45)); mx <= state.plate.width_mm - 60 - cw; mx += 25) {
          if (!overlapsAnything(mx, my, cw, ch, null, "inner_door")) {
            return { x_mm: mx, y_mm: my, rail_id: null };
          }
        }
        for (var mx2 = 60; mx2 <= state.plate.width_mm - 60 - cw; mx2 += 25) {
          if (!overlapsAnything(mx2, my, cw, ch, null, "inner_door")) {
            return { x_mm: mx2, y_mm: my, rail_id: null };
          }
        }
      }
      return { x_mm: 80, y_mm: Math.max(80, state.plate.height_mm - 200), rail_id: null };
    }
    var freeDinSnap = (mMode === "din" || (mMode === "deadfront_flush" && spec && spec.din_rail));
    if (freeDinSnap && state.rails.length > 0) {
      // Prefer spare rails (like RAIL-3 or whichever has space)
      var order = [];
      for (var r = 0; r < state.rails.length; r++) order.push(state.rails[r]);
      // Sort rails with fewer items first if non-terminal, or terminal rail for terminals
      if (spec.category === "terminal") {
        order.sort(function (a, b) { return a.y_mm - b.y_mm; });
      }
      for (var ri = 0; ri < order.length; ri++) {
        var rail = order[ri];
        var y = rail.y_mm - ch / 2;
        for (var cx = rail.x_start_mm; cx <= rail.x_end_mm - cw; cx += 12) {
          if (!overlapsAnything(cx, y, cw, ch, null, "plate")) {
            return { x_mm: cx, y_mm: y, rail_id: rail.id };
          }
        }
      }
    }
    // Backplate non-DIN search
    for (var py = Math.max(90, state.plate.height_mm - 260); py >= 90; py -= 35) {
      for (var px = 70; px <= state.plate.width_mm - 70 - cw; px += 25) {
        if (!overlapsAnything(px, py, cw, ch, null, "plate")) {
          return { x_mm: px, y_mm: py, rail_id: null };
        }
      }
    }
    return { x_mm: 80, y_mm: 120, rail_id: null };
  }

  function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh, pad) {
    var p = pad || 0;
    return (ax < bx + bw + p) && (ax + aw + p > bx) && (ay < by + bh + p) && (ay + ah + p > by);
  }

  function overlapsAnything(x, y, w, h, excludeUid, mountPlaneOpt) {
    var mPlane = mountPlaneOpt || "plate";
    for (var i = 0; i < state.components.length; i++) {
      var o = state.components[i];
      if (o.uid === excludeUid) continue;
      if ((o.mount_plane || "plate") !== mPlane) continue;
      var os = getCompSpec(o);
      if (!os) continue;
      if (rectsOverlap(x, y, w, h, o.x_mm, o.y_mm, os.width_mm, os.height_mm, 3)) return true;
    }
    if (mPlane === "inner_door" || mPlane === "outer_door") return false;
    for (var d = 0; d < state.ducts.length; d++) {
      var dk = state.ducts[d];
      if (rectsOverlap(x, y, w, h, dk.x_mm, dk.y_mm, dk.width_mm, dk.height_mm, 1)) return true;
    }
    for (var b = 0; b < state.busbars.length; b++) {
      var bb = state.busbars[b];
      if (bb.is_comb) continue;
      if (componentHitsBusbar(x, y, w, h, bb)) return true;
    }
    return false;
  }

  function componentHitsBusbar(x, y, w, h, bb) {
    if (!bb.points || bb.points.length < 2) return false;
    var halfW = (bb.width_mm || 20) / 2;
    for (var i = 0; i < bb.points.length - 1; i++) {
      var p1 = bb.points[i];
      var p2 = bb.points[i + 1];
      var minX = Math.min(p1.x, p2.x) - halfW;
      var maxX = Math.max(p1.x, p2.x) + halfW;
      var minY = Math.min(p1.y, p2.y) - halfW;
      var maxY = Math.max(p1.y, p2.y) + halfW;
      if (rectsOverlap(x, y, w, h, minX, minY, maxX - minX, maxY - minY, 2)) return true;
    }
    return false;
  }

  function detectCollisions() {
    var collidingUids = {};
    var details = [];
    for (var i = 0; i < state.components.length; i++) {
      var a = state.components[i];
      var as = getCompSpec(a);
      if (!as) continue;
      var aPlane = a.mount_plane || "plate";
      var aZ0 = getEffectiveCompZ(a, as);
      var aZ1 = aZ0 + (as.depth_mm || 60);
      for (var j = i + 1; j < state.components.length; j++) {
        var b = state.components[j];
        if ((b.mount_plane || "plate") !== aPlane) continue;
        var bs = getCompSpec(b);
        if (!bs) continue;
        var bZ0 = getEffectiveCompZ(b, bs);
        var bZ1 = bZ0 + (bs.depth_mm || 60);
        if (aZ0 >= bZ1 - 1 || bZ0 >= aZ1 - 1) continue;
        if (rectsOverlap(a.x_mm, a.y_mm, as.width_mm, as.height_mm, b.x_mm, b.y_mm, bs.width_mm, bs.height_mm, -0.5)) {
          collidingUids[a.uid] = true;
          collidingUids[b.uid] = true;
          details.push(a.tag + " ↔ " + b.tag);
        }
      }
      if (aPlane === "plate" && aZ0 < 62) {
        for (var d = 0; d < state.ducts.length; d++) {
          var dk = state.ducts[d];
          if (rectsOverlap(a.x_mm, a.y_mm, as.width_mm, as.height_mm, dk.x_mm, dk.y_mm, dk.width_mm, dk.height_mm, -1)) {
            collidingUids[a.uid] = true;
            details.push(a.tag + " ↔ " + dk.id);
          }
        }
      }
    }
    return { count: details.length, uids: collidingUids, details: details };
  }

  function detectSafetyClearanceViolations() {
    var violatingUids = {};
    var details = [];
    for (var i = 0; i < state.components.length; i++) {
      var a = state.components[i];
      if ((a.mount_plane || "plate") !== "plate") continue;
      var as = getCompSpec(a);
      if (!as) continue;
      var sc = as.safety_clearance_mm;
      var topC = sc ? (sc.top || 0) : (as.category === "mccb" || as.category === "acb" ? (as.arc_clearance_top_mm || 0) : 0);
      var botC = sc ? (sc.bottom || 0) : (as.category === "mccb" || as.category === "acb" ? (as.arc_clearance_top_mm || 0) * 0.7 : 0);
      if (topC <= 0 && botC <= 0) continue;

      for (var j = 0; j < state.components.length; j++) {
        if (i === j) continue;
        var b = state.components[j];
        if ((b.mount_plane || "plate") !== "plate") continue;
        var bs = getCompSpec(b);
        if (!bs) continue;
        if (topC > 0 && rectsOverlap(a.x_mm, a.y_mm + as.height_mm, as.width_mm, topC, b.x_mm, b.y_mm, bs.width_mm, bs.height_mm, -0.5)) {
          violatingUids[a.uid] = true;
          details.push(a.tag + " D1(" + topC + "mm) ↔ " + b.tag);
        }
        if (botC > 0 && rectsOverlap(a.x_mm, a.y_mm - botC, as.width_mm, botC, b.x_mm, b.y_mm, bs.width_mm, bs.height_mm, -0.5)) {
          violatingUids[a.uid] = true;
          details.push(a.tag + " D2(" + botC + "mm) ↔ " + b.tag);
        }
      }

      for (var bi = 0; bi < state.busbars.length; bi++) {
        var bb = state.busbars[bi];
        if (!bb.points || bb.points.length < 2) continue;
        // Skip direct terminal dropper/riser busbars anchored to this breaker's poles
        var isDirectDropper = false;
        for (var p = 0; p < bb.points.length; p++) {
          var pt = bb.points[p];
          if (pt.x >= a.x_mm - 5 && pt.x <= a.x_mm + as.width_mm + 5 && pt.y >= a.y_mm - 10 && pt.y <= a.y_mm + as.height_mm + 25) {
            isDirectDropper = true;
            break;
          }
        }
        if (isDirectDropper) continue;
        if (topC > 0 && componentHitsBusbar(a.x_mm, a.y_mm + as.height_mm, as.width_mm, topC, bb)) {
          violatingUids[a.uid] = true;
          details.push(a.tag + " D1(" + topC + "mm) ↔ " + bb.tag);
        }
        if (botC > 0 && componentHitsBusbar(a.x_mm, a.y_mm - botC, as.width_mm, botC, bb)) {
          violatingUids[a.uid] = true;
          details.push(a.tag + " D2(" + botC + "mm) ↔ " + bb.tag);
        }
      }
    }
    return { count: details.length, uids: violatingUids, details: details };
  }

  function generateNextTag(category) {
    var prefixMap = {
      mcb: "QF",
      rccb: "QRD",
      mccb: "QF",
      acb: "QA",
      contactor: "KM",
      overload: "FR",
      fuse: "FU",
      vfd: "VFD",
      relay_plc: "KA",
      meter: "PM",
      terminal: "XT"
    };
    var pref = prefixMap[category] || "K";
    var num = 1;
    while (true) {
      var candidate = pref + num;
      var used = false;
      for (var i = 0; i < state.components.length; i++) {
        if (String(state.components[i].tag).toUpperCase() === candidate.toUpperCase()) {
          used = true;
          break;
        }
      }
      if (!used) return candidate;
      num++;
    }
  }

  function addComponent(partNumber, x_mm, y_mm, tagOpt, mountPlaneOpt, mountModeOpt) {
    var spec = ROOT.Catalog.findComponent(partNumber);
    if (!spec) return null;
    pushUndoSnapshot();
    var mPlane = mountPlaneOpt || (isInnerDoorDefaultSpec(spec) ? "inner_door" : "plate");
    var mMode = mountModeOpt;
    if (!mMode) {
      if (mPlane === "inner_door") mMode = "inner_door";
      else if (state.defaultMountMode === "din" || state.defaultMountMode === "plate_direct" || state.defaultMountMode === "deadfront_flush") mMode = state.defaultMountMode;
      else mMode = spec.din_rail ? "din" : "plate_direct";
    }
    var pos;
    if (typeof x_mm === "number" && typeof y_mm === "number") {
      pos = snapComponentPosition(spec, x_mm, y_mm, null, mPlane, mMode);
    } else {
      pos = findFirstFreePosition(spec, mPlane, mMode);
    }
    var item = {
      uid: nextUid("cmp"),
      tag: tagOpt || generateNextTag(spec.category),
      part_number: spec.part_number,
      x_mm: pos.x_mm,
      y_mm: pos.y_mm,
      z_mm: mMode === "din" ? 22 : 12,
      mount_plane: mPlane,
      mount_mode: mMode,
      rail_id: pos.rail_id || null,
      notes: ""
    };
    item.z_mm = getEffectiveCompZ(item, spec);
    state.components.push(item);
    state.selection = { type: "component", uid: item.uid };
    emitChange("add_component");
    return item;
  }

  function moveComponent(uid, x_mm, y_mm, commitUndo) {
    var comp = findCompByUid(uid);
    if (!comp) return null;
    var spec = getCompSpec(comp);
    if (!spec) return null;
    if (commitUndo) pushUndoSnapshot();
    var mMode = getEffectiveMountMode(comp, spec);
    var res = snapComponentPosition(spec, x_mm, y_mm, uid, comp.mount_plane || "plate", mMode);
    comp.x_mm = res.x_mm;
    comp.y_mm = res.y_mm;
    comp.rail_id = res.rail_id;
    recomputeWireRoutesForComponent(uid);
    emitChange("move_component");
    return res;
  }

  function snapComponentToNearestRail(uid) {
    var comp = findCompByUid(uid);
    if (!comp || state.rails.length === 0) return false;
    var spec = getCompSpec(comp);
    if (!spec) return false;
    pushUndoSnapshot();
    comp.mount_plane = "plate";
    comp.mount_mode = "din";
    comp.z_mm = 22;
    var cy = comp.y_mm + spec.height_mm / 2;
    var best = state.rails[0];
    var bestD = Math.abs(best.y_mm - cy);
    for (var i = 1; i < state.rails.length; i++) {
      var d = Math.abs(state.rails[i].y_mm - cy);
      if (d < bestD) { bestD = d; best = state.rails[i]; }
    }
    comp.y_mm = best.y_mm - spec.height_mm / 2;
    comp.x_mm = Math.max(best.x_start_mm, Math.min(best.x_end_mm - spec.width_mm, comp.x_mm));
    comp.rail_id = best.id;
    recomputeWireRoutesForComponent(uid);
    emitChange("snap_rail");
    return true;
  }

  function deleteSelected() {
    if (!state.selection) return false;
    var sel = state.selection;
    pushUndoSnapshot();
    if (sel.type === "component") {
      state.components = state.components.filter(function (c) { return c.uid !== sel.uid; });
      state.wires = state.wires.filter(function (w) { return w.from_uid !== sel.uid && w.to_uid !== sel.uid; });
    } else if (sel.type === "busbar") {
      state.busbars = state.busbars.filter(function (b) { return b.uid !== sel.uid; });
    } else if (sel.type === "wire") {
      state.wires = state.wires.filter(function (w) { return w.uid !== sel.uid; });
    } else if (sel.type === "rail") {
      state.rails = state.rails.filter(function (r) { return r.id !== sel.uid; });
      for (var i = 0; i < state.components.length; i++) {
        if (state.components[i].rail_id === sel.uid) state.components[i].rail_id = null;
      }
    } else if (sel.type === "duct") {
      state.ducts = state.ducts.filter(function (d) { return d.id !== sel.uid; });
    }
    state.selection = null;
    state.traceResult = null;
    emitChange("delete");
    return true;
  }

  function duplicateComponent(uid) {
    var orig = findCompByUid(uid);
    if (!orig) return null;
    var spec = getCompSpec(orig);
    if (!spec) return null;
    return addComponent(spec.part_number, orig.x_mm + spec.width_mm + 8, orig.y_mm);
  }

  function addBusbar(phase, specInput, x1, y1, x2, y2, isBent) {
    pushUndoSnapshot();
    var std = ROOT.Catalog.matchStandardBusbar(specInput || "30x5 Cu");
    var pts = isBent
      ? [{ x: Math.round(x1), y: Math.round(y1) }, { x: Math.round(x2), y: Math.round(y1) }, { x: Math.round(x2), y: Math.round(y2) }]
      : [{ x: Math.round(x1), y: Math.round(y1) }, { x: Math.round(x2), y: Math.round(y2) }];
    var ph = phase || "L1";
    var bb = {
      uid: nextUid("bb"),
      tag: "BB-" + ph + "-" + (state.busbars.length + 1),
      phase: ph,
      spec_label: std.spec,
      width_mm: std.width_mm,
      thickness_mm: std.thickness_mm,
      runs: std.runs,
      ampacity_a: std.ampacity_a,
      points: pts,
      z_mm: ph === "L1" ? 58 : (ph === "L2" ? 48 : (ph === "L3" ? 38 : 30)),
      is_comb: false
    };
    state.busbars.push(bb);
    state.selection = { type: "busbar", uid: bb.uid };
    emitChange("add_busbar");
    return bb;
  }

  function resizeBusbarStandard(uid, specText) {
    var bb = findBusbarByUid(uid);
    if (!bb) return null;
    pushUndoSnapshot();
    var std = ROOT.Catalog.matchStandardBusbar(specText);
    bb.spec_label = std.spec;
    bb.width_mm = std.width_mm;
    bb.thickness_mm = std.thickness_mm;
    bb.runs = std.runs;
    bb.ampacity_a = std.ampacity_a;
    emitChange("resize_busbar");
    return std;
  }

  function addOrToggle90Bend(uid) {
    var bb = findBusbarByUid(uid);
    if (!bb || !bb.points || bb.points.length < 2) return false;
    pushUndoSnapshot();
    if (bb.points.length === 2) {
      var a = bb.points[0];
      var b = bb.points[1];
      var midX = Math.round((a.x + b.x) / 2);
      var dropY = Math.max(120, b.y - 110);
      if (Math.abs(a.x - b.x) >= Math.abs(a.y - b.y)) {
        // Horizontal bar -> add 90 deg vertical dropper tail at end
        bb.points = [a, { x: b.x, y: a.y }, { x: b.x, y: dropY }];
      } else {
        // Vertical bar -> add 90 deg horizontal arm
        bb.points = [a, { x: a.x, y: b.y }, { x: Math.min(state.plate.width_mm - 70, b.x + 100), y: b.y }];
      }
    } else {
      // Straighten back to 2 endpoints
      bb.points = [bb.points[0], bb.points[bb.points.length - 1]];
    }
    emitChange("bend_busbar");
    return true;
  }

  function moveBusbarVertex(uid, idx, newX, newY, commitUndo) {
    var bb = findBusbarByUid(uid);
    if (!bb || idx < 0 || idx >= bb.points.length) return;
    if (commitUndo) pushUndoSnapshot();
    var cx = Math.max(10, Math.min(state.plate.width_mm - 10, Math.round(newX)));
    var cy = Math.max(10, Math.min(state.plate.height_mm - 10, Math.round(newY)));
    bb.points[idx] = { x: cx, y: cy };
    emitChange("move_busbar_vertex");
  }

  function moveBusbar(uid, dx, dy, commitUndo) {
    var bb = findBusbarByUid(uid);
    if (!bb || !bb.points || bb.points.length === 0) return false;
    if (commitUndo) pushUndoSnapshot();
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (var i = 0; i < bb.points.length; i++) {
      if (bb.points[i].x < minX) minX = bb.points[i].x;
      if (bb.points[i].x > maxX) maxX = bb.points[i].x;
      if (bb.points[i].y < minY) minY = bb.points[i].y;
      if (bb.points[i].y > maxY) maxY = bb.points[i].y;
    }
    var margin = 10;
    var rdx = Math.round(dx || 0);
    var rdy = Math.round(dy || 0);
    if (minX + rdx < margin) rdx = Math.round(margin - minX);
    if (maxX + rdx > state.plate.width_mm - margin) rdx = Math.round(state.plate.width_mm - margin - maxX);
    if (minY + rdy < margin) rdy = Math.round(margin - minY);
    if (maxY + rdy > state.plate.height_mm - margin) rdy = Math.round(state.plate.height_mm - margin - maxY);
    if (rdx === 0 && rdy === 0 && !commitUndo) return false;
    for (var k = 0; k < bb.points.length; k++) {
      bb.points[k] = { x: Math.round(bb.points[k].x + rdx), y: Math.round(bb.points[k].y + rdy) };
    }
    emitChange("move_busbar");
    return true;
  }

  function rotateBusbar90(uid) {
    var bb = findBusbarByUid(uid);
    if (!bb || !bb.points || bb.points.length < 2) return false;
    pushUndoSnapshot();
    var cx = 0, cy = 0;
    for (var i = 0; i < bb.points.length; i++) {
      cx += bb.points[i].x;
      cy += bb.points[i].y;
    }
    cx /= bb.points.length;
    cy /= bb.points.length;
    var rotated = [];
    for (var j = 0; j < bb.points.length; j++) {
      var rx = cx - (bb.points[j].y - cy);
      var ry = cy + (bb.points[j].x - cx);
      rotated.push({
        x: Math.max(10, Math.min(state.plate.width_mm - 10, Math.round(rx))),
        y: Math.max(10, Math.min(state.plate.height_mm - 10, Math.round(ry)))
      });
    }
    bb.points = rotated;
    emitChange("rotate_busbar");
    return true;
  }

  function updateBusbarProperties(uid, patch) {
    var bb = findBusbarByUid(uid);
    if (!bb || !patch || typeof patch !== "object") return false;
    pushUndoSnapshot();
    if (typeof patch.tag === "string" && patch.tag.trim()) bb.tag = patch.tag.trim();
    if (typeof patch.phase === "string" && PHASE_COLORS[patch.phase]) {
      bb.phase = patch.phase;
      bb.color = PHASE_COLORS[patch.phase];
    }
    if (typeof patch.z_mm !== "undefined" && !isNaN(parseFloat(patch.z_mm))) {
      var maxZ = Math.max(40, ((state.enclosure && state.enclosure.depth_mm) || 300) - 40);
      bb.z_mm = Math.max(15, Math.min(maxZ, Math.round(parseFloat(patch.z_mm))));
    }
    if (Array.isArray(patch.points) && patch.points.length >= 2) {
      bb.points = patch.points.map(function (pt) {
        return {
          x: Math.max(10, Math.min(state.plate.width_mm - 10, Math.round(pt.x))),
          y: Math.max(10, Math.min(state.plate.height_mm - 10, Math.round(pt.y)))
        };
      });
    } else if (
      typeof patch.x1 !== "undefined" && typeof patch.y1 !== "undefined" &&
      typeof patch.x2 !== "undefined" && typeof patch.y2 !== "undefined" &&
      bb.points.length >= 2
    ) {
      var pts = cloneJson(bb.points);
      pts[0] = {
        x: Math.max(10, Math.min(state.plate.width_mm - 10, Math.round(patch.x1))),
        y: Math.max(10, Math.min(state.plate.height_mm - 10, Math.round(patch.y1)))
      };
      pts[pts.length - 1] = {
        x: Math.max(10, Math.min(state.plate.width_mm - 10, Math.round(patch.x2))),
        y: Math.max(10, Math.min(state.plate.height_mm - 10, Math.round(patch.y2)))
      };
      bb.points = pts;
    }
    emitChange("update_busbar");
    return true;
  }

  function findRailById(id) {
    if (!id) return null;
    for (var i = 0; i < state.rails.length; i++) {
      if (state.rails[i].id === id) return state.rails[i];
    }
    return null;
  }

  function findDuctById(id) {
    if (!id) return null;
    for (var i = 0; i < state.ducts.length; i++) {
      if (state.ducts[i].id === id) return state.ducts[i];
    }
    return null;
  }

  function addDinRail(yOpt, xStartOpt, xEndOpt, labelOpt) {
    pushUndoSnapshot();
    var pw = state.plate.width_mm;
    var ph = state.plate.height_mm;
    var n = 1;
    while (findRailById("RAIL-" + n)) n++;
    var id = "RAIL-" + n;
    var x1 = (typeof xStartOpt === "number" && !isNaN(xStartOpt)) ? xStartOpt : 66;
    var x2 = (typeof xEndOpt === "number" && !isNaN(xEndOpt)) ? xEndOpt : Math.max(166, pw - 66);
    x1 = Math.max(10, Math.min(pw - 70, Math.round(x1)));
    x2 = Math.max(x1 + 60, Math.min(pw - 10, Math.round(x2)));

    var y = Math.round(ph * 0.5);
    if (typeof yOpt === "number" && !isNaN(yOpt)) {
      y = Math.max(25, Math.min(ph - 25, Math.round(yOpt)));
    } else {
      var offsets = [0, -110, 110, -220, 220, -330, 330, -440, 440];
      for (var o = 0; o < offsets.length; o++) {
        var cand = Math.max(35, Math.min(ph - 35, Math.round(ph * 0.5) + offsets[o]));
        var ok = true;
        for (var r = 0; r < state.rails.length; r++) {
          if (Math.abs(state.rails[r].y_mm - cand) < 75) { ok = false; break; }
        }
        if (ok) { y = cand; break; }
      }
    }

    var rail = {
      id: id,
      label: (typeof labelOpt === "string" && labelOpt.trim()) ? labelOpt.trim() : ("DIN Rail " + n),
      y_mm: y,
      x_start_mm: x1,
      x_end_mm: x2
    };
    state.rails.push(rail);
    state.selection = { type: "rail", uid: id };
    emitChange("add_rail");
    return rail;
  }

  function moveDinRail(id, dx, dy, commitUndo, moveMountedComps) {
    var rail = findRailById(id);
    if (!rail) return false;
    if (commitUndo) pushUndoSnapshot();
    var pw = state.plate.width_mm;
    var ph = state.plate.height_mm;
    var rdx = Math.round(dx || 0);
    var rdy = Math.round(dy || 0);
    if (rail.x_start_mm + rdx < 10) rdx = Math.round(10 - rail.x_start_mm);
    if (rail.x_end_mm + rdx > pw - 10) rdx = Math.round(pw - 10 - rail.x_end_mm);
    if (rail.y_mm + rdy < 25) rdy = Math.round(25 - rail.y_mm);
    if (rail.y_mm + rdy > ph - 25) rdy = Math.round(ph - 25 - rail.y_mm);
    if (rdx === 0 && rdy === 0 && !commitUndo) return false;

    rail.x_start_mm = Math.round(rail.x_start_mm + rdx);
    rail.x_end_mm = Math.round(rail.x_end_mm + rdx);
    rail.y_mm = Math.round(rail.y_mm + rdy);

    if (moveMountedComps !== false) {
      for (var i = 0; i < state.components.length; i++) {
        var c = state.components[i];
        if (c.rail_id !== id) continue;
        var sp = getCompSpec(c);
        var cw = sp ? sp.width_mm : 54;
        var ch = sp ? sp.height_mm : 85;
        c.x_mm = Math.max(8, Math.min(pw - cw - 8, Math.round(c.x_mm + rdx)));
        c.y_mm = Math.max(8, Math.min(ph - ch - 8, rail.y_mm - ch / 2));
        recomputeWireRoutesForComponent(c.uid);
      }
    }
    emitChange("move_rail");
    return true;
  }

  function updateDinRailProperties(id, patch) {
    var rail = findRailById(id);
    if (!rail || !patch || typeof patch !== "object") return false;
    pushUndoSnapshot();
    var pw = state.plate.width_mm;
    var ph = state.plate.height_mm;
    var oldY = rail.y_mm;
    if (typeof patch.label === "string" && patch.label.trim()) rail.label = patch.label.trim();
    if (typeof patch.y_mm !== "undefined" && !isNaN(parseFloat(patch.y_mm))) {
      rail.y_mm = Math.max(25, Math.min(ph - 25, Math.round(parseFloat(patch.y_mm))));
    }
    if (typeof patch.x_start_mm !== "undefined" && !isNaN(parseFloat(patch.x_start_mm))) {
      rail.x_start_mm = Math.max(10, Math.min(pw - 70, Math.round(parseFloat(patch.x_start_mm))));
    }
    if (typeof patch.x_end_mm !== "undefined" && !isNaN(parseFloat(patch.x_end_mm))) {
      rail.x_end_mm = Math.max(rail.x_start_mm + 60, Math.min(pw - 10, Math.round(parseFloat(patch.x_end_mm))));
    } else if (rail.x_end_mm < rail.x_start_mm + 60) {
      rail.x_end_mm = Math.min(pw - 10, rail.x_start_mm + 60);
    }
    if (rail.y_mm !== oldY) {
      var dy = rail.y_mm - oldY;
      for (var i = 0; i < state.components.length; i++) {
        var c = state.components[i];
        if (c.rail_id !== id) continue;
        var sp = getCompSpec(c);
        var ch = sp ? sp.height_mm : 85;
        c.y_mm = Math.max(8, Math.min(ph - ch - 8, Math.round(c.y_mm + dy)));
        recomputeWireRoutesForComponent(c.uid);
      }
    }
    emitChange("update_rail");
    return true;
  }

  function addCableDuct(orientationOpt, xOpt, yOpt, wOpt, hOpt, depthOpt) {
    pushUndoSnapshot();
    var pw = state.plate.width_mm;
    var ph = state.plate.height_mm;
    var ori = String(orientationOpt || "H").toUpperCase() === "V" ? "V" : "H";
    var prefix = ori === "V" ? "VD-" : "HD-";
    var n = 1;
    while (findDuctById(prefix + n)) n++;
    var id = prefix + n;

    var w = ori === "H" ? Math.max(120, pw - 120) : 40;
    var h = ori === "H" ? 40 : Math.max(160, ph - 80);
    var x = ori === "H" ? 60 : Math.round(pw * 0.5 - 20);
    var y = ori === "H" ? Math.round(ph * 0.55) : 40;
    var depth = 60;

    if (typeof wOpt === "number" && !isNaN(wOpt)) w = wOpt;
    if (typeof hOpt === "number" && !isNaN(hOpt)) h = hOpt;
    if (typeof xOpt === "number" && !isNaN(xOpt)) x = xOpt;
    if (typeof yOpt === "number" && !isNaN(yOpt)) y = yOpt;
    if (typeof depthOpt === "number" && !isNaN(depthOpt)) depth = depthOpt;

    w = Math.max(20, Math.min(pw - 8, Math.round(w)));
    h = Math.max(20, Math.min(ph - 8, Math.round(h)));
    x = Math.max(4, Math.min(pw - w - 4, Math.round(x)));
    y = Math.max(4, Math.min(ph - h - 4, Math.round(y)));
    depth = Math.max(25, Math.min(100, Math.round(depth)));

    var duct = {
      id: id,
      orientation: ori,
      x_mm: x,
      y_mm: y,
      width_mm: w,
      height_mm: h,
      depth_mm: depth
    };
    state.ducts.push(duct);
    state.selection = { type: "duct", uid: id };
    emitChange("add_duct");
    return duct;
  }

  function moveCableDuct(id, dx, dy, commitUndo) {
    var dk = findDuctById(id);
    if (!dk) return false;
    if (commitUndo) pushUndoSnapshot();
    var pw = state.plate.width_mm;
    var ph = state.plate.height_mm;
    var nx = Math.max(4, Math.min(pw - dk.width_mm - 4, Math.round(dk.x_mm + (dx || 0))));
    var ny = Math.max(4, Math.min(ph - dk.height_mm - 4, Math.round(dk.y_mm + (dy || 0))));
    if (nx === dk.x_mm && ny === dk.y_mm && !commitUndo) return false;
    dk.x_mm = nx;
    dk.y_mm = ny;
    if (state.wires.length > 0) {
      for (var i = 0; i < state.components.length; i++) {
        recomputeWireRoutesForComponent(state.components[i].uid);
      }
    }
    emitChange("move_duct");
    return true;
  }

  function rotateCableDuct90(id) {
    var dk = findDuctById(id);
    if (!dk) return false;
    pushUndoSnapshot();
    var pw = state.plate.width_mm;
    var ph = state.plate.height_mm;
    var cx = dk.x_mm + dk.width_mm / 2;
    var cy = dk.y_mm + dk.height_mm / 2;
    var oldW = dk.width_mm;
    var oldH = dk.height_mm;
    dk.orientation = dk.orientation === "H" ? "V" : "H";
    dk.width_mm = Math.max(20, Math.min(pw - 8, oldH));
    dk.height_mm = Math.max(20, Math.min(ph - 8, oldW));
    dk.x_mm = Math.max(4, Math.min(pw - dk.width_mm - 4, Math.round(cx - dk.width_mm / 2)));
    dk.y_mm = Math.max(4, Math.min(ph - dk.height_mm - 4, Math.round(cy - dk.height_mm / 2)));
    emitChange("rotate_duct");
    return true;
  }

  function updateCableDuctProperties(id, patch) {
    var dk = findDuctById(id);
    if (!dk || !patch || typeof patch !== "object") return false;
    pushUndoSnapshot();
    var pw = state.plate.width_mm;
    var ph = state.plate.height_mm;
    if (patch.orientation === "H" || patch.orientation === "V") dk.orientation = patch.orientation;
    if (typeof patch.width_mm !== "undefined" && !isNaN(parseFloat(patch.width_mm))) {
      dk.width_mm = Math.max(20, Math.min(pw - 8, Math.round(parseFloat(patch.width_mm))));
    }
    if (typeof patch.height_mm !== "undefined" && !isNaN(parseFloat(patch.height_mm))) {
      dk.height_mm = Math.max(20, Math.min(ph - 8, Math.round(parseFloat(patch.height_mm))));
    }
    if (typeof patch.depth_mm !== "undefined" && !isNaN(parseFloat(patch.depth_mm))) {
      dk.depth_mm = Math.max(25, Math.min(100, Math.round(parseFloat(patch.depth_mm))));
    }
    if (typeof patch.x_mm !== "undefined" && !isNaN(parseFloat(patch.x_mm))) {
      dk.x_mm = Math.round(parseFloat(patch.x_mm));
    }
    if (typeof patch.y_mm !== "undefined" && !isNaN(parseFloat(patch.y_mm))) {
      dk.y_mm = Math.round(parseFloat(patch.y_mm));
    }
    dk.x_mm = Math.max(4, Math.min(pw - dk.width_mm - 4, dk.x_mm));
    dk.y_mm = Math.max(4, Math.min(ph - dk.height_mm - 4, dk.y_mm));
    emitChange("update_duct");
    return true;
  }

  function getTerminalCoords3D(comp, termLabel) {
    var spec = getCompSpec(comp);
    if (!spec) return { x: comp.x_mm, y: comp.y_mm, z: 30 };
    var t = String(termLabel || "BOTTOM").toUpperCase();
    var isTop = (t.indexOf("TOP") >= 0 || t.indexOf("LINE") >= 0 || t.indexOf("L1") === 0 && t.indexOf("T") < 0 && t.indexOf("2") < 0 && t.indexOf("4") < 0 && t.indexOf("6") < 0);
    if (t === "TOP" || t === "LINE" || t === "1" || t === "3" || t === "5") isTop = true;
    if (t === "BOTTOM" || t === "LOAD" || t === "2" || t === "4" || t === "6" || t === "T1" || t === "T2" || t === "T3") isTop = false;

    var baseOffset = isTop ? spec.line_terminal_offset_mm : spec.load_terminal_offset_mm;
    var tx = comp.x_mm + spec.width_mm / 2;
    var ty = comp.y_mm + (isTop ? spec.height_mm - 5 : 5);
    var effZ = getEffectiveCompZ(comp, spec);
    var tz = effZ + (baseOffset && baseOffset[2] ? Math.min(spec.depth_mm - 8, baseOffset[2]) : spec.depth_mm * 0.45);

    // Pole X sub-offset using verified catalog pole_pitch_mm when available
    var poles = Math.max(1, spec.poles || 1);
    var pIdx = -1;
    if (t.indexOf("P4") >= 0 || t === "N" || t.indexOf("-N") >= 0) pIdx = Math.min(3, poles - 1);
    else if (t.indexOf("P3") >= 0 || t.indexOf("5") >= 0 || t.indexOf("6") >= 0 || t.indexOf("L3") >= 0 || t.indexOf("W") >= 0) pIdx = Math.min(2, poles - 1);
    else if (t.indexOf("P2") >= 0 || (t.indexOf("3") >= 0 && t.indexOf("3P") < 0) || t.indexOf("4") >= 0 || t.indexOf("L2") >= 0 || t.indexOf("V") >= 0) pIdx = Math.min(1, poles - 1);
    else if (t.indexOf("P1") >= 0 || t === "1" || t === "2" || t.indexOf("L1") >= 0 || t.indexOf("U") >= 0) pIdx = 0;

    if (poles >= 2 && pIdx >= 0) {
      if (spec.pole_pitch_mm) {
        tx = comp.x_mm + spec.width_mm / 2 + (pIdx - (poles - 1) / 2) * spec.pole_pitch_mm;
      } else {
        var step = (spec.width_mm * 0.58) / (poles - 1);
        var leftX = comp.x_mm + spec.width_mm * 0.21;
        tx = leftX + step * pIdx;
      }
    }
    return { x: Math.round(tx * 10) / 10, y: Math.round(ty * 10) / 10, z: Math.round(tz * 10) / 10, isTop: isTop };
  }

  function findNearestHorizDuct(y, preferAbove, x) {
    var best = null;
    var bestDist = Infinity;
    for (var pass = 0; pass < 2 && !best; pass++) {
      for (var i = 0; i < state.ducts.length; i++) {
        var d = state.ducts[i];
        if (d.orientation !== "H") continue;
        if (pass === 0 && typeof x === "number" && (x < d.x_mm - 35 || x > d.x_mm + d.width_mm + 35)) continue;
        var cy = d.y_mm + d.height_mm / 2;
        var diff = cy - y;
        if (pass === 0) {
          if (preferAbove && diff < -15) continue;
          if (!preferAbove && diff > 15) continue;
        }
        var absD = Math.abs(diff);
        if (absD < bestDist) { bestDist = absD; best = d; }
      }
    }
    return best;
  }

  function findNearestHorizDuctY(y, preferAbove, x) {
    var d = findNearestHorizDuct(y, preferAbove, x);
    return d ? (d.y_mm + d.height_mm / 2) : y;
  }

  function findNearestVertDuctX(x1, x2, hd1, hd2) {
    var bestX = (x1 + x2) / 2;
    var bestDist = Infinity;
    function reachesDuct(hd, vx) {
      if (!hd) return true;
      return vx >= hd.x_mm - 35 && vx <= hd.x_mm + hd.width_mm + 35;
    }
    for (var i = 0; i < state.ducts.length; i++) {
      if (state.ducts[i].orientation !== "V") continue;
      var vx = state.ducts[i].x_mm + state.ducts[i].width_mm / 2;
      var penalty = (reachesDuct(hd1, vx) ? 0 : 10000) + (reachesDuct(hd2, vx) ? 0 : 10000);
      var cost = Math.abs(x1 - vx) + Math.abs(x2 - vx) + penalty;
      if (cost < bestDist) {
        bestDist = cost;
        bestX = vx;
      }
    }
    return bestX;
  }

  function computeWireLengthMm(pts) {
    if (!pts || pts.length < 2) return 0;
    var totalLen = 0;
    var hasDoorLoom = false;
    for (var i = 0; i < pts.length - 1; i++) {
      totalLen += Math.abs(pts[i + 1].x - pts[i].x) + Math.abs(pts[i + 1].y - pts[i].y) + Math.abs((pts[i + 1].z || 0) - (pts[i].z || 0));
      if (pts[i].isLoomEnd || pts[i + 1].isLoomEnd) hasDoorLoom = true;
    }
    return Math.round(totalLen + 60 + (hasDoorLoom ? 120 : 0));
  }

  function simplifyOrthogonalPts(rawPts) {
    if (!rawPts || rawPts.length <= 2) return rawPts || [];
    var dedup = [rawPts[0]];
    for (var i = 1; i < rawPts.length - 1; i++) {
      var prev = dedup[dedup.length - 1];
      var cur = rawPts[i];
      if (cur.isLoomStart || cur.isLoomEnd || Math.hypot(cur.x - prev.x, cur.y - prev.y) >= 1.5 || Math.abs((cur.z || 0) - (prev.z || 0)) >= 4) {
        dedup.push(cur);
      }
    }
    var last = rawPts[rawPts.length - 1];
    if (dedup.length > 1 && !dedup[dedup.length - 1].isLoomEnd && Math.hypot(last.x - dedup[dedup.length - 1].x, last.y - dedup[dedup.length - 1].y) < 1.5 && Math.abs((last.z || 0) - (dedup[dedup.length - 1].z || 0)) < 4) {
      dedup.pop();
    }
    dedup.push(last);

    var clean = [dedup[0]];
    for (var j = 1; j < dedup.length - 1; j++) {
      var a = clean[clean.length - 1];
      var b = dedup[j];
      var c = dedup[j + 1];
      if (b.isLoomStart || b.isLoomEnd) { clean.push(b); continue; }
      var colX = Math.abs(a.x - b.x) < 1.0 && Math.abs(b.x - c.x) < 1.0 && Math.abs((a.z || 0) - (b.z || 0)) < 1.0 && Math.abs((b.z || 0) - (c.z || 0)) < 1.0;
      var colY = Math.abs(a.y - b.y) < 1.0 && Math.abs(b.y - c.y) < 1.0 && Math.abs((a.z || 0) - (b.z || 0)) < 1.0 && Math.abs((b.z || 0) - (c.z || 0)) < 1.0;
      if (!colX && !colY) clean.push(b);
    }
    clean.push(dedup[dedup.length - 1]);
    return clean;
  }

  function findLeftHingeDuctX() {
    var bestX = 28;
    var minX = Infinity;
    for (var i = 0; i < state.ducts.length; i++) {
      var d = state.ducts[i];
      if (d.orientation !== "V") continue;
      var vx = d.x_mm + d.width_mm / 2;
      if (vx < minX) { minX = vx; bestX = vx; }
    }
    return bestX;
  }

  function findBayDoorConfig(doorX, fallbackY) {
    var enc = state.enclosure;
    if (enc && Array.isArray(enc.bays) && enc.bays.length === 3 && enc.bays[0] === 600 && enc.bays[1] === 1200 && enc.bays[2] === 800) {
      if (doorX < 560) return { hingeDuctX: 36, doorEdgeX: -24, loomY: 1380 };      // Bay 1 Hinge (VD-B1-L)
      if (doorX < 1160) return { hingeDuctX: 606, doorEdgeX: 572, loomY: 1065 };    // Bay 2 Left Door Hinge (VD-B2-L)
      if (doorX < 1760) return { hingeDuctX: 1714, doorEdgeX: 1748, loomY: 1065 };  // Bay 2 Right Door Hinge (VD-B2-R)
      return { hingeDuctX: 1805, doorEdgeX: 1772, loomY: 1285 };                    // Bay 3 Hinge (VD-B3-L)
    }
    var hx = findLeftHingeDuctX();
    if (enc && enc.part_number === "NSYSF20840") {
      return { hingeDuctX: hx, doorEdgeX: -20, loomY: (fallbackY || 900) >= 1460 ? 1550 : 1030 };
    }
    return { hingeDuctX: hx, doorEdgeX: Math.max(8, hx - 12), loomY: Math.max(40, Math.round(fallbackY || 900)) };
  }

  function computeDuctRoute3D(p1, p2, channelJitter, routeMode, comp1, comp2) {
    var jitter = (channelJitter || 0) * 3;
    var ductZ = 52;
    var zDirect = Math.max(p1.z || 24, p2.z || 24, 36);
    var c1Door = !!(comp1 && ((comp1.mount_plane || "plate") === "inner_door" || comp1.mount_plane === "outer_door"));
    var c2Door = !!(comp2 && ((comp2.mount_plane || "plate") === "inner_door" || comp2.mount_plane === "outer_door"));
    var pts = [];

    if (routeMode !== "direct" && (c1Door || c2Door)) {
      var isOuterD = !!(c1Door ? (comp1.mount_plane === "outer_door") : (comp2 && comp2.mount_plane === "outer_door"));
      var doorPlaneTag = isOuterD ? "outer_door" : "inner_door";
      var innerZ = isOuterD ? getOuterDoorZ() : getInnerDoorZ();
      var doorBackZ = Math.max(ductZ + 8, innerZ - 14);
      if (c1Door && c2Door && comp1.mount_plane === comp2.mount_plane) {
        var dMidY = Math.round((p1.y + p2.y) / 2) + jitter;
        pts = [
          { x: p1.x, y: p1.y, z: p1.z, onDoor: true, doorPlane: doorPlaneTag },
          { x: p1.x, y: dMidY, z: doorBackZ, onDoor: true, doorPlane: doorPlaneTag },
          { x: p2.x, y: dMidY, z: doorBackZ, onDoor: true, doorPlane: doorPlaneTag },
          { x: p2.x, y: p2.y, z: p2.z, onDoor: true, doorPlane: doorPlaneTag }
        ];
      } else {
        // Plate <-> Hinged Door:
        // 1) Stay strictly inside Horizontal Duct -> Vertical Hinge Duct to consolidated bay LoomY
        // 2) Cross short hinge gap via ONE grouped Spiral Loom (مكرونة الباب)
        // 3) Run neatly along door hinge vertical channel -> horizontal to device
        var pPlate = c1Door ? p2 : p1;
        var pDoor = c1Door ? p1 : p2;
        var bayCfg = findBayDoorConfig(pDoor.x, pDoor.y);
        var hingeX = bayCfg.hingeDuctX + Math.max(-4, Math.min(4, jitter * 0.5));
        var doorEntryX = bayCfg.doorEdgeX + (bayCfg.doorEdgeX > bayCfg.hingeDuctX ? -Math.max(-3, Math.min(3, jitter * 0.4)) : Math.max(-3, Math.min(3, jitter * 0.4)));
        var dYPlate = findNearestHorizDuctY(pPlate.y, pPlate.isTop) + jitter;
        var loomY = bayCfg.loomY + Math.max(-6, Math.min(6, jitter));
        var doorDeviceY = Math.round(pDoor.y + jitter);

        pts.push({ x: pPlate.x, y: pPlate.y, z: pPlate.z });
        pts.push({ x: pPlate.x, y: dYPlate, z: ductZ });
        if (Math.abs(pPlate.x - hingeX) > 250 && Math.abs(dYPlate - loomY) > 60) {
          // Cross bays cleanly inside plate ducts BEFORE turning vertically into target bay's hinge duct
          var pBayCfg = findBayDoorConfig(pPlate.x, pPlate.y);
          var crossY = findNearestHorizDuctY(loomY, false) + jitter;
          pts.push({ x: pBayCfg.hingeDuctX, y: dYPlate, z: ductZ });
          pts.push({ x: pBayCfg.hingeDuctX, y: crossY, z: ductZ });
          pts.push({ x: hingeX, y: crossY, z: ductZ });
        } else {
          pts.push({ x: hingeX, y: dYPlate, z: ductZ });
        }
        pts.push({ x: hingeX, y: loomY, z: ductZ, isLoomStart: true, doorPlane: doorPlaneTag });
        pts.push({ x: doorEntryX, y: loomY, z: doorBackZ, onDoor: true, isLoomEnd: true, doorPlane: doorPlaneTag });
        pts.push({ x: doorEntryX, y: doorDeviceY, z: doorBackZ, onDoor: true, doorPlane: doorPlaneTag });
        pts.push({ x: pDoor.x, y: doorDeviceY, z: doorBackZ, onDoor: true, doorPlane: doorPlaneTag });
        pts.push({ x: pDoor.x, y: pDoor.y, z: pDoor.z, onDoor: true, doorPlane: doorPlaneTag });
        if (c1Door) pts.reverse();
      }
      pts = simplifyOrthogonalPts(pts);
      return { pts: pts, length_mm: computeWireLengthMm(pts), door_harness: true };
    }

    if (routeMode === "direct" || state.ducts.length === 0) {
      var midY = Math.round((p1.y + p2.y) / 2) + jitter * 0.4;
      if (Math.abs(p1.x - p2.x) <= 2.5) {
        pts = [
          { x: p1.x, y: p1.y, z: p1.z },
          { x: p1.x, y: midY, z: zDirect },
          { x: p2.x, y: p2.y, z: p2.z }
        ];
      } else {
        pts = [
          { x: p1.x, y: p1.y, z: p1.z },
          { x: p1.x, y: midY, z: zDirect },
          { x: p2.x, y: midY, z: zDirect },
          { x: p2.x, y: p2.y, z: p2.z }
        ];
      }
    } else {
      var hd1 = findNearestHorizDuct(p1.y, p1.isTop, p1.x);
      var hd2 = findNearestHorizDuct(p2.y, p2.isTop, p2.x);
      var dY1 = (hd1 ? (hd1.y_mm + hd1.height_mm / 2) : p1.y) + jitter;
      var dY2 = (hd2 ? (hd2.y_mm + hd2.height_mm / 2) : p2.y) + jitter;
      pts.push({ x: p1.x, y: p1.y, z: p1.z });
      pts.push({ x: p1.x, y: dY1, z: ductZ });

      if (Math.abs(dY1 - dY2) < 18) {
        pts.push({ x: p2.x, y: dY1, z: ductZ });
      } else {
        var vX = findNearestVertDuctX(p1.x, p2.x, hd1, hd2) + jitter;
        pts.push({ x: vX, y: dY1, z: ductZ });
        pts.push({ x: vX, y: dY2, z: ductZ });
        pts.push({ x: p2.x, y: dY2, z: ductZ });
      }
      pts.push({ x: p2.x, y: p2.y, z: p2.z });
    }

    pts = simplifyOrthogonalPts(pts);
    if (pts.length < 3) {
      pts = [
        { x: p1.x, y: p1.y, z: p1.z },
        { x: Math.round((p1.x + p2.x) / 2), y: Math.round((p1.y + p2.y) / 2), z: zDirect },
        { x: p2.x, y: p2.y, z: p2.z }
      ];
    }
    return { pts: pts, length_mm: computeWireLengthMm(pts), door_harness: false };
  }

  function generateNextWireCode(phase, fromTag, toTag, schemeOverride) {
    var scheme = schemeOverride || state.codingScheme || "circuit_phase";
    var ph = (phase || "L1").toUpperCase();
    var base = "";
    if (scheme === "numeric") {
      var num = state.numericStart || 101;
      while (true) {
        var c = String(num);
        var dup = false;
        for (var i = 0; i < state.wires.length; i++) {
          if (state.wires[i].code === c) { dup = true; break; }
        }
        if (!dup) return c;
        num++;
      }
    } else if (scheme === "iec_motor") {
      var mMap = { L1: "U", L2: "V", L3: "W", N: "N", PE: "PE", CTRL: "X" };
      base = (mMap[ph] || ph) + ((state.wires.length % 9) + 1);
    } else {
      base = (fromTag || "W") + "-" + ph;
    }
    var candidate = base;
    var suffix = 1;
    while (true) {
      var exists = false;
      for (var k = 0; k < state.wires.length; k++) {
        if (state.wires[k].code === candidate) { exists = true; break; }
      }
      if (!exists) return candidate;
      suffix++;
      candidate = base + "." + suffix;
    }
  }

  function addWireInternal(fromUid, fromTerm, toUid, toTerm, phase, sizeMm2, customCode, jitterIdx, routeMode) {
    var c1 = findCompByUid(fromUid);
    var c2 = findCompByUid(toUid);
    if (!c1 || !c2 || fromUid === toUid) return null;
    var p1 = getTerminalCoords3D(c1, fromTerm || "LOAD");
    var p2 = getTerminalCoords3D(c2, toTerm || "LINE");
    var mode = routeMode === "direct" ? "direct" : "duct";
    var routed = computeDuctRoute3D(p1, p2, jitterIdx || 0, mode, c1, c2);
    var ph = (phase || "L1").toUpperCase();
    var code = (customCode && String(customCode).trim()) ? String(customCode).trim() : generateNextWireCode(ph, c1.tag, c2.tag);
    var w = {
      uid: nextUid("wr"),
      code: code,
      from_uid: fromUid,
      from_term: fromTerm || "LOAD",
      to_uid: toUid,
      to_term: toTerm || "LINE",
      phase: ph,
      color_hex: PHASE_COLORS[ph] || "#F97316",
      size_mm2: parseFloat(sizeMm2) || 4,
      route_mode: mode,
      custom_route: false,
      route_pts: routed.pts,
      length_mm: routed.length_mm
    };
    state.wires.push(w);
    return w;
  }

  function routeWire(fromUid, fromTerm, toUid, toTerm, phase, sizeMm2, customCode, routeMode) {
    pushUndoSnapshot();
    var w = addWireInternal(fromUid, fromTerm, toUid, toTerm, phase, sizeMm2, customCode, (state.wires.length % 5) - 2, routeMode);
    if (w) {
      state.selection = { type: "wire", uid: w.uid };
      emitChange("add_wire");
    }
    return w;
  }

  function routeThreePhaseBundle(fromUid, toUid, sizeMm2) {
    var c1 = findCompByUid(fromUid);
    var c2 = findCompByUid(toUid);
    if (!c1 || !c2 || fromUid === toUid) return [];
    pushUndoSnapshot();
    var phases = [
      { ph: "L1", f: "LOAD-P1", t: "LINE-P1", j: -1 },
      { ph: "L2", f: "LOAD-P2", t: "LINE-P2", j: 0 },
      { ph: "L3", f: "LOAD-P3", t: "LINE-P3", j: 1 }
    ];
    var added = [];
    for (var i = 0; i < phases.length; i++) {
      var w = addWireInternal(fromUid, phases[i].f, toUid, phases[i].t, phases[i].ph, sizeMm2 || 6, null, phases[i].j, "duct");
      if (w) added.push(w);
    }
    if (added.length > 0) {
      state.selection = { type: "wire", uid: added[0].uid };
      emitChange("add_wire_bundle");
    }
    return added;
  }

  function recomputeWireRoutesForComponent(uid) {
    for (var i = 0; i < state.wires.length; i++) {
      var w = state.wires[i];
      if (w.from_uid === uid || w.to_uid === uid) {
        var c1 = findCompByUid(w.from_uid);
        var c2 = findCompByUid(w.to_uid);
        if (!c1 || !c2) continue;
        var p1 = getTerminalCoords3D(c1, w.from_term);
        var p2 = getTerminalCoords3D(c2, w.to_term);
        if (w.custom_route && w.route_pts && w.route_pts.length >= 2) {
          w.route_pts[0] = p1;
          w.route_pts[w.route_pts.length - 1] = p2;
          w.length_mm = computeWireLengthMm(w.route_pts);
        } else {
          var r = computeDuctRoute3D(p1, p2, (i % 5) - 2, w.route_mode || "duct", c1, c2);
          w.route_pts = r.pts;
          w.length_mm = r.length_mm;
        }
      }
    }
  }

  function recodeAllWires(scheme) {
    pushUndoSnapshot();
    state.codingScheme = scheme || state.codingScheme || "circuit_phase";
    var saved = state.wires.slice();
    state.wires = [];
    for (var i = 0; i < saved.length; i++) {
      var w = saved[i];
      var c1 = findCompByUid(w.from_uid);
      var c2 = findCompByUid(w.to_uid);
      w.code = generateNextWireCode(w.phase, c1 ? c1.tag : "W", c2 ? c2.tag : "X", state.codingScheme);
      state.wires.push(w);
    }
    emitChange("recode_wires");
  }

  var IEC_CABLE_TABLE = [
    { size: 0.75, ampacity: 10, dia: 2.8, gland: "M16", lug: "Bootlace 0.75mm²" },
    { size: 1.0, ampacity: 13, dia: 3.0, gland: "M16", lug: "Bootlace 1.0mm²" },
    { size: 1.5, ampacity: 17, dia: 3.3, gland: "M16", lug: "Bootlace 1.5mm²" },
    { size: 2.5, ampacity: 24, dia: 3.9, gland: "M20", lug: "Bootlace 2.5mm²" },
    { size: 4, ampacity: 32, dia: 4.6, gland: "M20", lug: "Bootlace 4mm²" },
    { size: 6, ampacity: 41, dia: 5.2, gland: "M20", lug: "Ring / Ferrule 6mm²" },
    { size: 10, ampacity: 57, dia: 6.5, gland: "M25", lug: "Tube Lug 10mm²" },
    { size: 16, ampacity: 76, dia: 7.6, gland: "M25", lug: "Tube Lug 16mm²" },
    { size: 25, ampacity: 101, dia: 9.6, gland: "M32", lug: "Tube Lug 25mm²" },
    { size: 35, ampacity: 125, dia: 11.2, gland: "M32", lug: "Tube Lug 35mm²" },
    { size: 50, ampacity: 151, dia: 13.0, gland: "M40", lug: "Compression Lug 50mm²" },
    { size: 70, ampacity: 192, dia: 15.0, gland: "M40", lug: "Compression Lug 70mm²" },
    { size: 95, ampacity: 232, dia: 17.5, gland: "M50", lug: "Compression Lug 95mm²" },
    { size: 120, ampacity: 269, dia: 19.6, gland: "M50", lug: "Compression Lug 120mm²" },
    { size: 150, ampacity: 309, dia: 21.8, gland: "M50", lug: "Compression Lug 150mm²" },
    { size: 185, ampacity: 353, dia: 24.4, gland: "M63", lug: "Compression Lug 185mm²" },
    { size: 240, ampacity: 415, dia: 27.6, gland: "M63", lug: "Compression Lug 240mm²" },
    { size: 300, ampacity: 477, dia: 30.8, gland: "M63", lug: "Heavy Lug 300mm²" }
  ];

  function getCableSizeInfo(sizeMm2) {
    var sz = Math.max(0.5, parseFloat(sizeMm2) || 4);
    var best = IEC_CABLE_TABLE[0];
    var bestDiff = Math.abs(best.size - sz);
    for (var i = 1; i < IEC_CABLE_TABLE.length; i++) {
      var d = Math.abs(IEC_CABLE_TABLE[i].size - sz);
      if (d < bestDiff) { best = IEC_CABLE_TABLE[i]; bestDiff = d; }
    }
    var lugName = best.lug;
    var ferruleColors = { "1": "أحمر Red", "1.5": "أسود Black", "2.5": "أزرق Blue", "4": "رمادي Grey", "6": "أصفر Yellow", "10": "أحمر Red" };
    if (sz <= 10) {
      lugName = "Bootlace Ferrule " + sz + "mm² (" + (ferruleColors[String(sz)] || "معزول") + ")";
    } else if (sz <= 25) {
      lugName = "Cu Ring/Tubular Lug " + sz + "mm² (M6)";
    } else if (sz <= 70) {
      lugName = "Cu Ring/Tubular Lug " + sz + "mm² (M8)";
    } else if (sz <= 150) {
      lugName = "Cu Ring/Tubular Lug " + sz + "mm² (M10)";
    } else {
      lugName = "Cu Compression Lug " + sz + "mm² (M12)";
    }
    return {
      size_mm2: sz,
      ampacity_a: best.size === sz ? best.ampacity : Math.round(sz * 3.1 + 18),
      outer_dia_mm: best.size === sz ? best.dia : Math.round((Math.sqrt(sz / Math.PI) * 2.9 + 1.8) * 10) / 10,
      gland: best.gland,
      lug: lugName
    };
  }

  function computeCableAndCopperBom(slackPerWireMm) {
    var slackMm = (typeof slackPerWireMm === "number" && !isNaN(slackPerWireMm)) ? Math.max(0, slackPerWireMm) : 60;
    var bySizeMap = {};
    var totalNetMm = 0;
    var totalCutMm = 0;
    var powerCutMm = 0;
    var controlCutMm = 0;
    var wireCopperKg = 0;
    var ferrulesCount = 0;
    var heavyLugsCount = 0;

    for (var i = 0; i < state.wires.length; i++) {
      var w = state.wires[i];
      var sz = Math.max(0.5, parseFloat(w.size_mm2) || 4);
      var netMm = Math.max(0, parseFloat(w.length_mm) || 0);
      var cutMm = netMm + slackMm;
      var cutM = cutMm / 1000;
      var isControl = (String(w.phase || "").toUpperCase() === "CTRL") || sz <= 1.5;
      var serviceType = isControl ? "Control" : "Power";
      var key = sz + "|" + serviceType;
      var info = getCableSizeInfo(sz);

      if (!bySizeMap[key]) {
        bySizeMap[key] = {
          size_mm2: sz,
          service_type: serviceType,
          wire_count: 0,
          net_length_m: 0,
          total_length_m: 0,
          copper_kg: 0,
          lug_name: info.lug,
          lug_qty: 0,
          gland: info.gland
        };
      }
      var row = bySizeMap[key];
      row.wire_count += 1;
      row.net_length_m += netMm / 1000;
      row.total_length_m += cutM;
      // Cu density = 8.96 g/cm3 = 0.00896 kg/(mm2*m)
      var cuKg = sz * cutM * 0.00896;
      row.copper_kg += cuKg;
      row.lug_qty += 2;

      totalNetMm += netMm;
      totalCutMm += cutMm;
      if (isControl) controlCutMm += cutMm; else powerCutMm += cutMm;
      wireCopperKg += cuKg;
      if (sz <= 10) ferrulesCount += 2; else heavyLugsCount += 2;
    }

    var busbarTotalM = 0;
    var busbarCopperKg = 0;
    var busbarsSummary = [];
    for (var b = 0; b < state.busbars.length; b++) {
      var bb = state.busbars[b];
      var bbLenMm = 0;
      for (var p = 0; p < (bb.points ? bb.points.length - 1 : 0); p++) {
        bbLenMm += Math.hypot(bb.points[p + 1].x - bb.points[p].x, bb.points[p + 1].y - bb.points[p].y);
      }
      var bbM = bbLenMm / 1000;
      var areaMm2 = (bb.width_mm || 30) * (bb.thickness_mm || 5) * (bb.runs || 1);
      var bbKg = areaMm2 * bbM * 0.00896;
      busbarTotalM += bbM;
      busbarCopperKg += bbKg;
      busbarsSummary.push({
        tag: bb.tag,
        spec: bb.spec_label || ((bb.width_mm || 30) + "x" + (bb.thickness_mm || 5)),
        length_m: Math.round(bbM * 100) / 100,
        copper_kg: Math.round(bbKg * 100) / 100
      });
    }

    var bySize = Object.keys(bySizeMap).map(function (k) {
      var r = bySizeMap[k];
      return {
        size_mm2: r.size_mm2,
        service_type: r.service_type,
        wire_count: r.wire_count,
        net_length_m: Math.round(r.net_length_m * 100) / 100,
        total_length_m: Math.round(r.total_length_m * 100) / 100,
        copper_kg: Math.round(r.copper_kg * 1000) / 1000,
        lug_name: r.lug_name,
        lug_qty: r.lug_qty,
        gland: r.gland
      };
    }).sort(function (a, b) {
      if (a.size_mm2 !== b.size_mm2) return b.size_mm2 - a.size_mm2;
      return a.service_type.localeCompare(b.service_type);
    });

    // Combined totals strictly grouped by wire cross-section (e.g. ALL 2.5mm2 together, ALL 1.5mm2 together)
    var totalsMap = {};
    var glandTotalsMap = {};
    for (var tsIdx = 0; tsIdx < bySize.length; tsIdx++) {
      var bs = bySize[tsIdx];
      var sKey = String(bs.size_mm2);
      if (!totalsMap[sKey]) {
        totalsMap[sKey] = {
          size_mm2: bs.size_mm2,
          wire_count: 0,
          net_length_m: 0,
          total_length_m: 0,
          copper_kg: 0,
          lug_name: bs.lug_name,
          lug_qty: 0,
          gland: bs.gland
        };
      }
      totalsMap[sKey].wire_count += bs.wire_count;
      totalsMap[sKey].net_length_m += bs.net_length_m;
      totalsMap[sKey].total_length_m += bs.total_length_m;
      totalsMap[sKey].copper_kg += bs.copper_kg;
      totalsMap[sKey].lug_qty += bs.lug_qty;
      glandTotalsMap[bs.gland] = (glandTotalsMap[bs.gland] || 0) + bs.wire_count;
    }
    var totalsBySize = Object.keys(totalsMap).map(function (k) {
      var t = totalsMap[k];
      return {
        size_mm2: t.size_mm2,
        wire_count: t.wire_count,
        net_length_m: Math.round(t.net_length_m * 100) / 100,
        total_length_m: Math.round(t.total_length_m * 100) / 100,
        copper_kg: Math.round(t.copper_kg * 1000) / 1000,
        lug_name: t.lug_name,
        lug_qty: t.lug_qty,
        gland: t.gland
      };
    }).sort(function (a, b) { return b.size_mm2 - a.size_mm2; });

    // Panel mechanical & termination accessories derived directly from rails, ducts, doors & fans
    var railTotalMm = 0;
    for (var ri = 0; ri < state.rails.length; ri++) {
      railTotalMm += Math.max(0, (state.rails[ri].x_end_mm || 0) - (state.rails[ri].x_start_mm || 0));
    }
    var ductTotalMm = 0;
    for (var di = 0; di < state.ducts.length; di++) {
      var dk = state.ducts[di];
      ductTotalMm += (dk.orientation === "H") ? (dk.width_mm || 0) : (dk.height_mm || 0);
    }
    var fanQty = 0;
    var fieldOutgoingGlands = 0;
    for (var ci = 0; ci < state.components.length; ci++) {
      var cmpA = state.components[ci];
      var spA = getCompSpec(cmpA);
      if (spA && (spA.airflow_m3h > 0 || (spA.visual_style || "") === "filter_louver")) fanQty++;
      if ((cmpA.tag || "").indexOf("XT-") === 0 || cmpA.tag === "QFMAIN") fieldOutgoingGlands++;
    }
    var doorLoomWiresCount = state.wires.filter(function (w) {
      return Array.isArray(w.route_pts) && w.route_pts.some(function (pt) { return pt.isLoomEnd || pt.onDoor; });
    }).length;
    var doorLoomMeters = (function () {
      var spanMm = 0;
      var seenY = [];
      for (var wi = 0; wi < state.wires.length; wi++) {
        var pts = state.wires[wi].route_pts || [];
        for (var pi = 0; pi < pts.length - 1; pi++) {
          var a = pts[pi], b = pts[pi + 1];
          if ((a.isLoomStart && b.isLoomEnd) || (a.isLoomEnd && b.isLoomStart)) {
            var yBucket = Math.round(a.y / 35);
            if (seenY.indexOf(yBucket) < 0) {
              seenY.push(yBucket);
              spanMm += Math.hypot(b.x - a.x, b.y - a.y, (b.z || 0) - (a.z || 0)) + 160;
            }
          }
        }
      }
      return Math.round((spanMm / 1000) * 100) / 100;
    })();
    var dinRailM = Math.round((railTotalMm / 1000) * 100) / 100;
    var wireDuctM = Math.round((ductTotalMm / 1000) * 100) / 100;

    return {
      slack_per_wire_mm: slackMm,
      wire_count: state.wires.length,
      net_length_m: Math.round((totalNetMm / 1000) * 100) / 100,
      total_cable_length_m: Math.round((totalCutMm / 1000) * 100) / 100,
      power_length_m: Math.round((powerCutMm / 1000) * 100) / 100,
      control_length_m: Math.round((controlCutMm / 1000) * 100) / 100,
      wire_copper_kg: Math.round(wireCopperKg * 1000) / 1000,
      busbar_length_m: Math.round(busbarTotalM * 100) / 100,
      busbar_copper_kg: Math.round(busbarCopperKg * 100) / 100,
      total_copper_kg: Math.round((wireCopperKg + busbarCopperKg) * 100) / 100,
      total_lugs_qty: ferrulesCount + heavyLugsCount,
      ferrules_qty: ferrulesCount,
      heavy_lugs_qty: heavyLugsCount,
      door_loom_wires: doorLoomWiresCount,
      door_loom_m: doorLoomMeters,
      by_size: bySize,
      totals_by_size: totalsBySize,
      accessories: {
        din_rail_m: dinRailM,
        din_rail_sticks_2m: Math.ceil(dinRailM / 2),
        wire_duct_m: wireDuctM,
        wire_duct_sticks_2m: Math.ceil(wireDuctM / 2),
        wire_markers_qty: state.wires.length * 2,
        door_tie_pads_qty: doorLoomWiresCount * 2 + Math.max(8, Math.round(wireDuctM * 3)),
        cable_ties_qty: Math.max(50, Math.ceil((state.wires.length * 2.5) / 10) * 10),
        cable_glands_qty: Math.max(fieldOutgoingGlands + 1, totalsBySize.length * 2),
        cooling_outlet_grilles_qty: fanQty,
        gland_breakdown: glandTotalsMap
      },
      busbars: busbarsSummary
    };
  }

  function applyMountModeToAllBreakers(mode) {
    if (mode !== "deadfront_flush" && mode !== "din" && mode !== "plate_direct" && mode !== "auto") return 0;
    pushUndoSnapshot();
    var count = 0;
    for (var i = 0; i < state.components.length; i++) {
      var c = state.components[i];
      if ((c.mount_plane || "plate") !== "plate") continue;
      var s = getCompSpec(c);
      if (!s) continue;
      if (s.category === "mcb" || s.category === "rccb" || s.category === "mccb" || s.category === "acb" || s.category === "overload" || s.category === "contactor") {
        c.mount_mode = (mode === "auto") ? (s.din_rail ? "din" : "plate_direct") : mode;
        c.z_offset_mm = 0;
        c.z_mm = getEffectiveCompZ(c, s);
        recomputeWireRoutesForComponent(c.uid);
        count++;
      }
    }
    if (mode === "deadfront_flush") {
      state.layers.inner_door = true;
      state.layers.inner_door_parts = true;
    }
    state.defaultMountMode = mode;
    emitChange("mount_mode_bulk");
    return count;
  }

  function updateWireProperties(uid, patch) {
    var w = findWireByUid(uid);
    if (!w || !patch || typeof patch !== "object") return false;
    pushUndoSnapshot();
    if (typeof patch.code === "string" && patch.code.trim()) w.code = patch.code.trim();
    if (typeof patch.size_mm2 !== "undefined") w.size_mm2 = Math.max(0.5, Math.min(500, parseFloat(patch.size_mm2) || 2.5));
    if (typeof patch.cable_type === "string" && patch.cable_type.trim()) w.cable_type = patch.cable_type.trim();
    if (typeof patch.phase === "string") {
      w.phase = patch.phase.toUpperCase();
      w.color_hex = PHASE_COLORS[w.phase] || "#F97316";
    }

    var endpointOrModeChanged = false;
    var nextFromUid = typeof patch.from_uid === "string" ? patch.from_uid : w.from_uid;
    var nextToUid = typeof patch.to_uid === "string" ? patch.to_uid : w.to_uid;
    var c1 = findCompByUid(nextFromUid);
    var c2 = findCompByUid(nextToUid);
    if (c1 && c2 && nextFromUid !== nextToUid) {
      if (nextFromUid !== w.from_uid || nextToUid !== w.to_uid) endpointOrModeChanged = true;
      w.from_uid = nextFromUid;
      w.to_uid = nextToUid;
    }
    if (typeof patch.from_term === "string" && patch.from_term.trim() && patch.from_term !== w.from_term) {
      w.from_term = patch.from_term.trim();
      endpointOrModeChanged = true;
    }
    if (typeof patch.to_term === "string" && patch.to_term.trim() && patch.to_term !== w.to_term) {
      w.to_term = patch.to_term.trim();
      endpointOrModeChanged = true;
    }
    if ((patch.route_mode === "duct" || patch.route_mode === "direct") && patch.route_mode !== w.route_mode) {
      w.route_mode = patch.route_mode;
      endpointOrModeChanged = true;
    }

    if (endpointOrModeChanged) {
      var sc1 = findCompByUid(w.from_uid);
      var sc2 = findCompByUid(w.to_uid);
      if (sc1 && sc2) {
        w.custom_route = false;
        var routed = computeDuctRoute3D(getTerminalCoords3D(sc1, w.from_term), getTerminalCoords3D(sc2, w.to_term), 0, w.route_mode || "duct", sc1, sc2);
        w.route_pts = routed.pts;
        w.length_mm = routed.length_mm;
      }
    }
    emitChange("update_wire");
    return true;
  }

  function moveWireWaypoint(uid, idx, newX, newY, commitUndo) {
    var w = findWireByUid(uid);
    if (!w || !w.route_pts || idx <= 0 || idx >= w.route_pts.length - 1) return false;
    if (commitUndo) pushUndoSnapshot();
    var pw = state.plate.width_mm;
    var ph = state.plate.height_mm;
    var sx = Math.max(6, Math.min(pw - 6, Math.round((newX || 0) / 5) * 5));
    var sy = Math.max(6, Math.min(ph - 6, Math.round((newY || 0) / 5) * 5));
    w.route_pts[idx] = { x: sx, y: sy, z: (w.route_pts[idx] && w.route_pts[idx].z) || 52 };
    w.custom_route = true;
    w.length_mm = computeWireLengthMm(w.route_pts);
    emitChange("move_wire_waypoint");
    return true;
  }

  function addWireWaypoint(uid, segIdxOpt) {
    var w = findWireByUid(uid);
    if (!w || !w.route_pts || w.route_pts.length < 2) return false;
    pushUndoSnapshot();
    var segCount = w.route_pts.length - 1;
    var k = (typeof segIdxOpt === "number" && segIdxOpt >= 0 && segIdxOpt < segCount)
      ? Math.floor(segIdxOpt)
      : Math.floor(segCount / 2);
    var a = w.route_pts[k];
    var b = w.route_pts[k + 1];
    var mid = {
      x: Math.round((a.x + b.x) / 2),
      y: Math.round((a.y + b.y) / 2),
      z: Math.round(((a.z || 52) + (b.z || 52)) / 2)
    };
    w.route_pts.splice(k + 1, 0, mid);
    w.custom_route = true;
    w.length_mm = computeWireLengthMm(w.route_pts);
    emitChange("add_wire_waypoint");
    return true;
  }

  function resetWireRoute(uid, routeModeOpt) {
    var w = findWireByUid(uid);
    if (!w) return false;
    var c1 = findCompByUid(w.from_uid);
    var c2 = findCompByUid(w.to_uid);
    if (!c1 || !c2) return false;
    pushUndoSnapshot();
    if (routeModeOpt === "duct" || routeModeOpt === "direct") {
      w.route_mode = routeModeOpt;
    }
    w.custom_route = false;
    var r = computeDuctRoute3D(getTerminalCoords3D(c1, w.from_term), getTerminalCoords3D(c2, w.to_term), 0, w.route_mode || "duct", c1, c2);
    w.route_pts = r.pts;
    w.length_mm = r.length_mm;
    emitChange("reset_wire_route");
    return true;
  }

  function reverseWireDirection(uid) {
    var w = findWireByUid(uid);
    if (!w) return false;
    pushUndoSnapshot();
    var tmpUid = w.from_uid;
    var tmpTerm = w.from_term;
    w.from_uid = w.to_uid;
    w.from_term = w.to_term;
    w.to_uid = tmpUid;
    w.to_term = tmpTerm;
    if (Array.isArray(w.route_pts)) w.route_pts = w.route_pts.slice().reverse();
    emitChange("reverse_wire");
    return true;
  }

  function reconnectWireEndpoint(uid, endSide, newCompUid, newTermLabel) {
    var w = findWireByUid(uid);
    var newComp = findCompByUid(newCompUid);
    if (!w || !newComp) return false;
    var isFrom = (endSide === "from");
    if (isFrom && newCompUid === w.to_uid) return false;
    if (!isFrom && newCompUid === w.from_uid) return false;
    pushUndoSnapshot();
    if (isFrom) {
      w.from_uid = newCompUid;
      w.from_term = (newTermLabel && String(newTermLabel).trim()) ? String(newTermLabel).trim() : "LOAD";
    } else {
      w.to_uid = newCompUid;
      w.to_term = (newTermLabel && String(newTermLabel).trim()) ? String(newTermLabel).trim() : "LINE";
    }
    var c1 = findCompByUid(w.from_uid);
    var c2 = findCompByUid(w.to_uid);
    if (c1 && c2) {
      w.custom_route = false;
      var routed = computeDuctRoute3D(getTerminalCoords3D(c1, w.from_term), getTerminalCoords3D(c2, w.to_term), 0, w.route_mode || "duct", c1, c2);
      w.route_pts = routed.pts;
      w.length_mm = routed.length_mm;
    }
    state.selection = { type: "wire", uid: w.uid };
    emitChange("reconnect_wire");
    return true;
  }

  function updateComponentProperties(uid, patch) {
    var c = findCompByUid(uid);
    if (!c) return false;
    var spec = getCompSpec(c);
    pushUndoSnapshot();
    if (typeof patch.tag === "string" && patch.tag.trim()) c.tag = patch.tag.trim();
    var moved = false;
    if (patch.mount_plane === "inner_door" || patch.mount_plane === "outer_door" || patch.mount_plane === "plate") {
      if ((c.mount_plane || "plate") !== patch.mount_plane) {
        c.mount_plane = patch.mount_plane;
        if (c.mount_plane === "inner_door" || c.mount_plane === "outer_door") {
          c.mount_mode = c.mount_plane;
          c.rail_id = null;
        }
        c.z_mm = getEffectiveCompZ(c, spec);
        moved = true;
      }
    }
    if (patch.mount_mode === "din" || patch.mount_mode === "plate_direct" || patch.mount_mode === "deadfront_flush") {
      c.mount_plane = "plate";
      c.mount_mode = patch.mount_mode;
      var snapped = snapComponentPosition(spec, c.x_mm, c.y_mm, c.uid, "plate", patch.mount_mode);
      c.x_mm = snapped.x_mm;
      c.y_mm = snapped.y_mm;
      c.rail_id = (patch.mount_mode === "din" || (patch.mount_mode === "deadfront_flush" && spec && spec.din_rail)) ? snapped.rail_id : null;
      c.z_mm = getEffectiveCompZ(c, spec);
      moved = true;
    }
    if (typeof patch.z_offset_mm === "number" && !isNaN(patch.z_offset_mm)) {
      c.z_offset_mm = Math.max(0, Math.min(500, Math.round(patch.z_offset_mm * 10) / 10));
      c.z_mm = getEffectiveCompZ(c, spec);
      moved = true;
    }
    if (typeof patch.x_mm === "number" && !isNaN(patch.x_mm)) { c.x_mm = patch.x_mm; moved = true; }
    if (typeof patch.y_mm === "number" && !isNaN(patch.y_mm)) { c.y_mm = patch.y_mm; moved = true; }
    if (moved) recomputeWireRoutesForComponent(uid);
    emitChange("update_component");
    return true;
  }

  function traceSelection(type, uid) {
    if (!type || !uid) {
      state.traceResult = null;
      emitChange("trace");
      return null;
    }
    var wireUids = {};
    var compUids = {};
    var summary = "";

    if (type === "wire") {
      var w = findWireByUid(uid);
      if (!w) { state.traceResult = null; emitChange("trace"); return null; }
      wireUids[w.uid] = true;
      compUids[w.from_uid] = true;
      compUids[w.to_uid] = true;
      var cFrom = findCompByUid(w.from_uid);
      var cTo = findCompByUid(w.to_uid);
      summary = "[" + w.code + "] " + (cFrom ? cFrom.tag : "?") + ":" + w.from_term + " → " + (cTo ? cTo.tag : "?") + ":" + w.to_term + " (" + w.size_mm2 + "mm², " + (w.length_mm / 1000).toFixed(2) + "m)";
    } else if (type === "component") {
      var rootC = findCompByUid(uid);
      if (!rootC) { state.traceResult = null; emitChange("trace"); return null; }
      compUids[uid] = true;
      var inTags = [], outTags = [];
      for (var i = 0; i < state.wires.length; i++) {
        var wr = state.wires[i];
        if (wr.from_uid === uid) {
          wireUids[wr.uid] = true;
          compUids[wr.to_uid] = true;
          var tComp = findCompByUid(wr.to_uid);
          outTags.push((tComp ? tComp.tag : "?") + " [" + wr.code + "]");
        } else if (wr.to_uid === uid) {
          wireUids[wr.uid] = true;
          compUids[wr.from_uid] = true;
          var fComp = findCompByUid(wr.from_uid);
          inTags.push((fComp ? fComp.tag : "?") + " [" + wr.code + "]");
        }
      }
      summary = rootC.tag + " | دخول: " + (inTags.length ? inTags.join(", ") : "Main/Busbar") + " | خروج: " + (outTags.length ? outTags.join(", ") : "—");
    }

    state.traceResult = { wireUids: wireUids, compUids: compUids, summary: summary };
    emitChange("trace");
    return state.traceResult;
  }

  function autoOrganizePanel() {
    pushUndoSnapshot();
    var pw = state.plate.width_mm;
    var ph = state.plate.height_mm;
    var railSorted = state.rails.slice().sort(function (a, b) { return b.y_mm - a.y_mm; }); // Top to bottom

    // Separate Inner Door meters vs DIN components vs Backplate heavy components
    var innerDoorItems = [];
    var terminals = [];
    var dinOthers = [];
    var plateHeavy = [];
    for (var i = 0; i < state.components.length; i++) {
      var c = state.components[i];
      var spec = getCompSpec(c);
      if (!spec) continue;
      var mMode = getEffectiveMountMode(c, spec);
      if (mMode === "inner_door") innerDoorItems.push({ c: c, s: spec });
      else if (spec.category === "terminal") terminals.push({ c: c, s: spec });
      else if (mMode === "din" && railSorted.length > 0) dinOthers.push({ c: c, s: spec });
      else plateHeavy.push({ c: c, s: spec });
    }

    var idX = Math.max(72, Math.round(pw * 0.45));
    var idY = Math.max(95, ph - 200);
    for (var ii = 0; ii < innerDoorItems.length; ii++) {
      var idIt = innerDoorItems[ii];
      if (idX + idIt.s.width_mm > pw - 60) {
        idX = 72;
        idY = Math.max(120, idY - 120);
      }
      idIt.c.x_mm = idX;
      idIt.c.y_mm = idY;
      idIt.c.rail_id = null;
      idX += idIt.s.width_mm + 24;
    }

    // Place plateHeavy cleanly in top incoming zone first, then lower power zone
    var curX = 72;
    var zoneY = ph - 280;
    for (var h = 0; h < plateHeavy.length; h++) {
      var item = plateHeavy[h];
      if (curX + item.s.width_mm > pw - 70) {
        curX = 72;
        zoneY = Math.max(350, zoneY - 320);
      }
      item.c.x_mm = curX;
      item.c.y_mm = Math.max(95, Math.min(ph - 80 - item.s.height_mm, zoneY));
      item.c.rail_id = null;
      curX += item.s.width_mm + 24;
    }

    // Place terminals on bottom-most rail
    var termRail = railSorted.length > 0 ? railSorted[railSorted.length - 1] : null;
    if (termRail) {
      var tx = termRail.x_start_mm;
      for (var t = 0; t < terminals.length; t++) {
        var tm = terminals[t];
        tm.c.x_mm = Math.min(termRail.x_end_mm - tm.s.width_mm, tx);
        tm.c.y_mm = termRail.y_mm - tm.s.height_mm / 2;
        tm.c.rail_id = termRail.id;
        tx += tm.s.width_mm + 10;
      }
    }

    // Place DIN breakers/contactors across upper DIN rails cleanly
    var rIdx = 0;
    var rx = railSorted.length > 0 ? railSorted[0].x_start_mm : 70;
    for (var d = 0; d < dinOthers.length; d++) {
      if (railSorted.length === 0) break;
      var dn = dinOthers[d];
      var maxUsableRailIdx = Math.max(0, railSorted.length - 2);
      if (rx + dn.s.width_mm > railSorted[rIdx].x_end_mm) {
        if (rIdx < maxUsableRailIdx) rIdx++;
        rx = railSorted[rIdx].x_start_mm;
      }
      dn.c.x_mm = rx;
      dn.c.y_mm = railSorted[rIdx].y_mm - dn.s.height_mm / 2;
      dn.c.rail_id = railSorted[rIdx].id;
      rx += dn.s.width_mm + 12;
    }

    for (var w = 0; w < state.components.length; w++) {
      recomputeWireRoutesForComponent(state.components[w].uid);
    }
    emitChange("auto_organize");
  }

  function changeEnclosure(encSpec) {
    pushUndoSnapshot();
    state.enclosure = cloneJson(encSpec);
    buildChassisGeometry(state.enclosure);
    // Clamp existing items into new plate bounds
    for (var i = 0; i < state.components.length; i++) {
      var c = state.components[i];
      var s = getCompSpec(c);
      if (!s) continue;
      var pos = snapComponentPosition(s, c.x_mm, c.y_mm, c.uid, c.mount_plane || "plate", getEffectiveMountMode(c, s));
      c.x_mm = pos.x_mm;
      c.y_mm = pos.y_mm;
      c.rail_id = pos.rail_id;
      c.z_mm = getEffectiveCompZ(c, s);
    }
    for (var w = 0; w < state.components.length; w++) recomputeWireRoutesForComponent(state.components[w].uid);
    emitChange("change_enclosure");
  }

  function computeThermalAndStats() {
    var totalWatts = 0;
    var totalWeightKg = 0;
    var compAreaMm2 = 0;
    var maxCompDepth = 0;
    for (var i = 0; i < state.components.length; i++) {
      var s = getCompSpec(state.components[i]);
      if (!s) continue;
      totalWatts += s.heat_loss_watts || 0;
      totalWeightKg += s.weight_kg || (s.din_rail ? 0.35 : 1.6);
      compAreaMm2 += (s.width_mm || 0) * (s.height_mm || 0);
      var effDepth = Math.max(s.depth_mm || 0, s.toggle_depth_mm || 0);
      if ((state.components[i].mount_plane || "plate") !== "outer_door") {
        var frontZ = getEffectiveCompZ(state.components[i], s) + effDepth;
        if (frontZ > maxCompDepth) maxCompDepth = frontZ;
      }
    }
    for (var b = 0; b < state.busbars.length; b++) {
      totalWatts += 8.0 * (state.busbars[b].runs || 1);
      totalWeightKg += 1.4 * (state.busbars[b].runs || 1);
    }

    var ductsAreaMm2 = 0;
    for (var d = 0; d < state.ducts.length; d++) {
      ductsAreaMm2 += (state.ducts[d].width_mm || 0) * (state.ducts[d].height_mm || 0);
    }
    var plateAreaMm2 = Math.max(1, (state.plate.width_mm || 1) * (state.plate.height_mm || 1));
    var usedAreaMm2 = Math.min(plateAreaMm2, compAreaMm2 + ductsAreaMm2 * 0.85);
    var occupiedPct = Math.min(100, Math.round((usedAreaMm2 / plateAreaMm2) * 100));
    var spareSpacePct = Math.max(0, 100 - occupiedPct);

    var enc = state.enclosure || { width_mm: 1000, height_mm: 2000, depth_mm: 600, max_power_dissipation_w: 840 };
    var wM = enc.width_mm / 1000;
    var hM = enc.height_mm / 1000;
    var dM = enc.depth_mm / 1000;
    // IEC 60890 Effective cooling surface Ae depending on enclosure installation type
    var mType = (state.environment && state.environment.mounting_type) || "free_standing";
    var ae = 1.8 * hM * (wM + dM) + 1.4 * wM * dM;
    if (mType === "wall_mounted") {
      ae = 1.4 * wM * (hM + dM) + 1.8 * dM * hM;
    } else if (mType === "bayed_end") {
      ae = 1.4 * dM * (hM + wM) + 1.8 * wM * hM;
    } else if (mType === "bayed_mid") {
      ae = 1.4 * wM * hM + 0.7 * wM * dM + 0.9 * dM * hM;
    }

    var kCoeff = 5.5;
    var naturalDeltaT = ae > 0.1 ? (totalWatts / (kCoeff * ae)) : 0;
    var ambientC = (state.environment && typeof state.environment.ambient_c === "number") ? state.environment.ambient_c : 35.0;
    var maxInternalC = (state.environment && typeof state.environment.max_internal_c === "number") ? state.environment.max_internal_c : 55.0;
    var naturalTopTempC = ambientC + naturalDeltaT * 1.15;

    // Account for forced-ventilation filter fans already installed on doors (ClimaSys NSYCVF*, ~0.72 filter/grille factor)
    var installedFanCount = 0;
    var installedAirflowM3h = 0;
    for (var fi = 0; fi < state.components.length; fi++) {
      var spF = getCompSpec(state.components[fi]);
      if (!spF) continue;
      if (spF.airflow_m3h > 0 || (spF.visual_style || "") === "filter_louver") {
        installedFanCount++;
        installedAirflowM3h += (spF.airflow_m3h || 300);
      }
    }
    var effectiveAirflowM3h = Math.round(installedAirflowM3h * 0.72);
    var effectiveCoolingK = (kCoeff * ae) + (0.335 * effectiveAirflowM3h);
    var deltaT = effectiveCoolingK > 0.1 ? (totalWatts / effectiveCoolingK) : 0;
    var midTempC = ambientC + deltaT * 0.5;
    var topTempC = ambientC + deltaT * 1.15;
    var doorClearance = Math.round((enc.depth_mm - 30 - maxCompDepth) * 10) / 10;

    // Max wire duct fill estimation
    var wireCrossSectionSum = 0;
    for (var wi = 0; wi < state.wires.length; wi++) {
      var sz = state.wires[wi].size_mm2 || 2.5;
      wireCrossSectionSum += sz * 3.1;
    }
    var ductAreaMm2 = 40 * 60;
    var ductFillPct = Math.min(99, Math.round((wireCrossSectionSum / (ductAreaMm2 * 2)) * 100));

    // Cooling airflow / cooling unit sizing (IEC 60890 forced ventilation)
    var maxAllowedRise = Math.max(2, maxInternalC - ambientC);
    var naturalCapW = Math.round(kCoeff * ae * (maxAllowedRise / 1.15));
    var effectiveCapW = Math.round(effectiveCoolingK * (maxAllowedRise / 1.15));
    var excessW = Math.max(0, totalWatts - effectiveCapW);
    var requiredAirflowM3h = 0;
    var recFan = null;
    var needsCoolingUnit = false;
    if (topTempC > maxInternalC || totalWatts > effectiveCapW) {
      if (ambientC >= maxInternalC - 3) {
        needsCoolingUnit = true;
        requiredAirflowM3h = 999;
      } else {
        requiredAirflowM3h = Math.round(3.1 * Math.max(excessW, totalWatts * 0.35) / Math.max(3, maxAllowedRise));
        if (requiredAirflowM3h > 300) {
          needsCoolingUnit = true;
        } else if (requiredAirflowM3h > 165) {
          recFan = ROOT.Catalog.FANS[2];
        } else if (requiredAirflowM3h > 85) {
          recFan = ROOT.Catalog.FANS[1];
        } else {
          recFan = ROOT.Catalog.FANS[0];
        }
      }
    }

    // Per-breaker temperature derating at topTempC
    var deratingRows = [];
    for (var di = 0; di < state.components.length; di++) {
      var cmpD = state.components[di];
      var spD = getCompSpec(cmpD);
      if (!spD || !spD.rated_amps) continue;
      if (spD.derating_by_temp_c || spD.category === "mccb" || spD.category === "acb" || (spD.category === "mcb" && spD.rated_amps >= 40)) {
        var effA = ROOT.Catalog.interpolateDeratingAmps(spD, topTempC);
        var dropPct = spD.rated_amps > 0 ? Math.max(0, Math.round((1 - effA / spD.rated_amps) * 1000) / 10) : 0;
        deratingRows.push({
          uid: cmpD.uid,
          tag: cmpD.tag,
          part_number: cmpD.part_number,
          rated_amps: spD.rated_amps,
          effective_amps: effA,
          drop_pct: dropPct,
          is_warn: effA < spD.rated_amps * 0.999
        });
      }
    }

    var busbarDeratingFactor = Math.round(Math.min(1, Math.sqrt(Math.max(5, 65 - topTempC) / 30)) * 100) / 100;

    var ambientSweep = [25, 30, 35, 40, 45, 50, 55].map(function (amb) {
      return { ambient: amb, topTemp: Math.round((amb + deltaT * 1.15) * 10) / 10, maxC: maxInternalC };
    });

    return {
      totalWatts: Math.round(totalWatts * 10) / 10,
      maxDissipationW: naturalCapW,
      effectiveDissipationW: effectiveCapW,
      effectiveSurfaceM2: Math.round(ae * 100) / 100,
      ambientC: ambientC,
      maxInternalC: maxInternalC,
      mountingType: mType,
      deltaT: Math.round(deltaT * 10) / 10,
      midTempC: Math.round(midTempC * 10) / 10,
      topTempC: Math.round(topTempC * 10) / 10,
      naturalTopTempC: Math.round(naturalTopTempC * 10) / 10,
      installedFanCount: installedFanCount,
      installedAirflowM3h: installedAirflowM3h,
      effectiveAirflowM3h: effectiveAirflowM3h,
      doorClearanceMm: doorClearance,
      ductFillPct: ductFillPct,
      plateAreaCm2: Math.round(plateAreaMm2 / 100),
      componentsAreaCm2: Math.round(compAreaMm2 / 100),
      ductsAreaCm2: Math.round(ductsAreaMm2 / 100),
      occupiedPct: occupiedPct,
      spareSpacePct: spareSpacePct,
      totalWeightKg: Math.round(totalWeightKg * 10) / 10,
      requiredAirflowM3h: requiredAirflowM3h,
      needsCoolingUnit: needsCoolingUnit,
      recommendedFan: recFan,
      busbarDeratingFactor: busbarDeratingFactor,
      deratingRows: deratingRows,
      ambientSweep: ambientSweep,
      safetyViolations: detectSafetyClearanceViolations(),
      collisions: detectCollisions()
    };
  }

  function loadPreset(presetName) {
    undoStack = [];
    redoStack = [];
    _uidSeq = 1;
    state.components = [];
    state.busbars = [];
    state.wires = [];
    state.selection = null;
    state.traceResult = null;

    if (presetName === "fe_mn_water_plant") {
      state.panelName = "FE-MN-WATER-TREATMENT-100A";
      var encFeMn = ROOT.Catalog.ENCLOSURES.filter(function (e) { return e.part_number === "NSYSF20840"; })[0] || ROOT.Catalog.ENCLOSURES[3];
      state.enclosure = cloneJson(encFeMn);
      buildChassisGeometry(state.enclosure);

      // ===== ZONE 1 (TOP): PFR1, 12x GROUPED CONTROL MCBs, MASTER SAFETY K20/R1 & 24VDC PSU + TIMERS/RELAYS =====
      var rZ1 = state.rails[0];
      var pfrFe = addDirectPresetComp("PFR1", "RM22TR33", 70, rZ1.y_mm - 45, rZ1.id);
      var fGrpTags = ["CB-PH", "F-MET", "F-24V", "F-FLT", "F-T1", "F-BLW", "F-MIX", "F-DOS", "F-T2", "F-CTW", "F-T3", "F-SPR"];
      var fGrpComps = [];
      for (var fi = 0; fi < fGrpTags.length; fi++) {
        fGrpComps.push(addDirectPresetComp(fGrpTags[fi], "A9F74106", 110 + fi * 22, rZ1.y_mm - 42.5, rZ1.id));
      }
      var k20Fe = addDirectPresetComp("K20", "RSB2A080BD", 415, rZ1.y_mm - 39.5, rZ1.id);
      var r1Fe = addDirectPresetComp("R1", "RSB2A080BD", 445, rZ1.y_mm - 39.5, rZ1.id);
      var psuFe = addDirectPresetComp("PSU-24V", "ABLS1A24050", 585, rZ1.y_mm - 62, rZ1.id);

      // ===== 19 MOTOR FEEDERS (Type-2 GV2ME + LC1E09M7, NO redundant external O.L, corrected tags 1:1) =====
      var feMotors = [
        { n: 1, sk: "SK1", k: "K1", sku: "GV2ME14", lbl: "Well Pump DUTY 2.2kW", grp: "T1", sz: 2.5 },
        { n: 2, sk: "SK2", k: "K2", sku: "GV2ME14", lbl: "Well Pump STBY 2.2kW", grp: "T1", sz: 2.5 },
        { n: 3, sk: "SK3", k: "K3", sku: "GV2ME14", lbl: "Fe/Mn Blower DUTY 1.5kW", grp: "BLW", sz: 2.5 },
        { n: 4, sk: "SK4", k: "K4", sku: "GV2ME14", lbl: "Fe/Mn Blower STBY 1.5kW", grp: "BLW", sz: 2.5 },
        { n: 5, sk: "SK5", k: "K5", sku: "GV2ME06", lbl: "Chem Mixer SLOW 0.37kW", grp: "MIX", sz: 1.5 },
        { n: 6, sk: "SK6", k: "K6", sku: "GV2ME06", lbl: "Chem Mixer FAST 0.37kW", grp: "MIX", sz: 1.5 },
        { n: 7, sk: "SK7", k: "K7", sku: "GV2ME06", lbl: "Cl2 Dosing 0.18kW", grp: "DOS", sz: 1.5 },
        { n: 8, sk: "SK8", k: "K8", sku: "GV2ME06", lbl: "Alum Dosing 0.18kW", grp: "DOS", sz: 1.5 },
        { n: 9, sk: "SK9", k: "K9", sku: "GV2ME06", lbl: "KMnO4 Dosing 0.18kW", grp: "DOS", sz: 1.5 },
        { n: 10, sk: "SK10", k: "K10", sku: "GV2ME06", lbl: "Mixer Chlorine 0.18kW", grp: "DOS", sz: 1.5 },
        { n: 11, sk: "SK11", k: "K11", sku: "GV2ME06", lbl: "Mixer Alum 0.18kW", grp: "T2", sz: 1.5 },
        { n: 12, sk: "SK12", k: "K12", sku: "GV2ME06", lbl: "Mixer KMnO4 0.18kW", grp: "T2", sz: 1.5 },
        { n: 13, sk: "SK13", k: "K13", sku: "GV2ME14", lbl: "Cooling Tower Pump1 2.2kW", grp: "CTW", sz: 2.5 },
        { n: 14, sk: "SK14", k: "K14", sku: "GV2ME14", lbl: "Cooling Tower Pump2 2.2kW", grp: "CTW", sz: 2.5 },
        { n: 15, sk: "SK15", k: "K15", sku: "GV2ME14", lbl: "Cooling Tower Fan 2.2kW", grp: "CTW", sz: 2.5 },
        { n: 16, sk: "SK16", k: "K16", sku: "GV2ME14", lbl: "Fe/Mn Outlet Pump1 2.2kW", grp: "T3", sz: 2.5 },
        { n: 17, sk: "SK17", k: "K17", sku: "GV2ME14", lbl: "Fe/Mn Outlet Pump2 2.2kW", grp: "T3", sz: 2.5 },
        { n: 18, sk: "SK18", k: "K18", sku: "GV2ME14", lbl: "Pump Spare 1", grp: "SPR", sz: 2.5 },
        { n: 19, sk: "SK19", k: "K19", sku: "GV2ME14", lbl: "Pump Spare 2", grp: "SPR", sz: 2.5 }
      ];
      var rRly1 = state.rails[1], rSk1 = state.rails[2], rK1 = state.rails[3], rSk2 = state.rails[4], rK2 = state.rails[5], rRly2 = state.rails[6];
      var skComps = [], kComps = [];
      for (var mi = 0; mi < feMotors.length; mi++) {
        var m = feMotors[mi];
        var isRow1 = mi < 10;
        var mx = isRow1 ? (70 + mi * 58) : (70 + (mi - 10) * 62);
        var rSk = isRow1 ? rSk1 : rSk2;
        var rK = isRow1 ? rK1 : rK2;
        skComps.push(addDirectPresetComp(m.sk, m.sku, mx, rSk.y_mm - 44.5, rSk.id));
        kComps.push(addDirectPresetComp(m.k, "LC1E09M7", mx, rK.y_mm - 37, rK.id));
      }

      // ===== TIMERS T1..T4 + LOGIC RELAYS R2..R36 =====
      var tTimers = [];
      for (var ti = 0; ti < 4; ti++) {
        tTimers.push(addDirectPresetComp("T" + (ti + 1), "RE17RMMW", 70 + ti * 22, rRly1.y_mm - 45, rRly1.id));
      }
      var rRelays = {};
      for (var ri1 = 2; ri1 <= 19; ri1++) {
        rRelays["R" + ri1] = addDirectPresetComp("R" + ri1, "RSB2A080BD", 175 + (ri1 - 2) * 24, rRly1.y_mm - 39.5, rRly1.id);
      }
      for (var ri2 = 20; ri2 <= 36; ri2++) {
        rRelays["R" + ri2] = addDirectPresetComp("R" + ri2, "RSB2A080BD", 70 + (ri2 - 20) * 28, rRly2.y_mm - 39.5, rRly2.id);
      }

      // ===== BOTTOM-LEFT INCOMER BAY: BOTTOM-FED Q1 (deadfront_flush -> toggle through inner door!) -> CT1..3 -> DIST-MAIN =====
      var q1Main = addDirectPresetComp("Q1", "LV510477", 76, 310, null);
      q1Main.mount_mode = "deadfront_flush";
      q1Main.z_mm = getEffectiveCompZ(q1Main, getCompSpec(q1Main));
      addPresetBusbar("BB-IN-L1", "L1", "20x5 Cu", [{ x: 93.5, y: 140, z: 58 }, { x: 93.5, y: 320, z: 58 }, { x: 93.5, y: 320, z: 228 }], 58);
      addPresetBusbar("BB-IN-L2", "L2", "20x5 Cu", [{ x: 128.5, y: 140, z: 48 }, { x: 128.5, y: 320, z: 48 }, { x: 128.5, y: 320, z: 228 }], 48);
      addPresetBusbar("BB-IN-L3", "L3", "20x5 Cu", [{ x: 163.5, y: 140, z: 38 }, { x: 163.5, y: 320, z: 38 }, { x: 163.5, y: 320, z: 228 }], 38);

      var ctFe1 = addDirectPresetComp("CT1", "METSECT5CC010", 64, 540, null, "plate");
      var ctFe2 = addDirectPresetComp("CT2", "METSECT5CC010", 110, 540, null, "plate");
      var ctFe3 = addDirectPresetComp("CT3", "METSECT5CC010", 156, 540, null, "plate");
      var distFe = addDirectPresetComp("DIST-MAIN", "LGY425048", 64, 650, null, "plate");

      addPresetBusbar("RISER-P1", "L1", "20x5 Cu", [{ x: 93.5, y: 460, z: 228 }, { x: 93.5, y: 460, z: 58 }, { x: 93.5, y: 510, z: 58 }, { x: 86, y: 510, z: 58 }, { x: 86, y: 660, z: 58 }], 58);
      addPresetBusbar("RISER-P2", "L2", "20x5 Cu", [{ x: 128.5, y: 460, z: 228 }, { x: 128.5, y: 460, z: 48 }, { x: 128.5, y: 510, z: 48 }, { x: 132, y: 510, z: 48 }, { x: 132, y: 660, z: 48 }], 48);
      addPresetBusbar("RISER-P3", "L3", "20x5 Cu", [{ x: 163.5, y: 460, z: 228 }, { x: 163.5, y: 460, z: 38 }, { x: 163.5, y: 510, z: 38 }, { x: 178, y: 510, z: 38 }, { x: 178, y: 660, z: 38 }], 38);

      // ===== BOTTOM-RIGHT FIELD TERMINALS & PE/N BARS =====
      var rXt1 = state.rails[7], rXt2 = state.rails[8], rXt3 = state.rails[9];
      var xtWell = addDirectPresetComp("XT-WELL", "NSYTRV22-25W", 242, rXt1.y_mm - 24, rXt1.id);
      var xtBlw = addDirectPresetComp("XT-BLW", "NSYTRV22-25W", 380, rXt1.y_mm - 24, rXt1.id);
      var xtMix = addDirectPresetComp("XT-MIX", "NSYTRV22-25W", 518, rXt1.y_mm - 24, rXt1.id);
      var xtDos = addDirectPresetComp("XT-DOS", "NSYTRV22-25W", 242, rXt2.y_mm - 24, rXt2.id);
      var xtCtw = addDirectPresetComp("XT-CTW", "NSYTRV22-25W", 380, rXt2.y_mm - 24, rXt2.id);
      var xtOut = addDirectPresetComp("XT-OUT", "NSYTRV22-25W", 518, rXt2.y_mm - 24, rXt2.id);
      var xtSpr = addDirectPresetComp("XT-SPR", "NSYTRV22-25W", 242, rXt3.y_mm - 24, rXt3.id);
      var xtFlt24 = addDirectPresetComp("XT-FLT-24V", "NSYTRV22-25W", 380, rXt3.y_mm - 24, rXt3.id);

      var peFe = addDirectPresetComp("PE-BAR", "LGYT-PE-12", 242, 135, null);
      var nFe = addDirectPresetComp("N-BAR", "LGYT-N-12", 460, 135, null);
      addPresetBusbar("BB-PE-MAIN", "PE", "30x5 Cu", [{ x: 240, y: 80 }, { x: 645, y: 80 }], 24);

      // ===== FRONT DOOR CONTROLS (800 x 2000mm outer_door) =====
      var dpmFe = addDirectPresetComp("DPM-1", "METSEPM2120", 95, 1660, null, "outer_door");
      var h1Fe = addDirectPresetComp("H1-L1", "XB4BVB4", 230, 1700, null, "outer_door");
      var h2Fe = addDirectPresetComp("H2-L2", "XB4BVB5", 280, 1700, null, "outer_door");
      var h3Fe = addDirectPresetComp("H3-L3", "XB4BVB6", 330, 1700, null, "outer_door");
      var estopFe = addDirectPresetComp("E-STOP", "XB4BS8442", 435, 1680, null, "outer_door");
      var muteFe = addDirectPresetComp("ALM-MUTE", "XB4BA42", 545, 1700, null, "outer_door");
      var sirenFe = addDirectPresetComp("SIREN", "XB4BVB4", 605, 1700, null, "outer_door");

      var dryLamp = addDirectPresetComp("DRY-T1", "XB4BVB4", 95, 1555, null, "outer_door");
      var fullLamp = addDirectPresetComp("FULL-T3", "XB4BVB3", 150, 1555, null, "outer_door");
      var ovfLamp = addDirectPresetComp("OVF-T3", "XB4BVB4", 205, 1555, null, "outer_door");
      var selTags = ["SEL-T1", "SEL-BLW", "SEL-CHEM", "SEL-T2", "SEL-T3"];
      var selFeList = [];
      for (var si = 0; si < selTags.length; si++) {
        selFeList.push(addDirectPresetComp(selTags[si], "XB4BD33", 310 + si * 75, 1545, null, "outer_door"));
      }

      // Organized 4-per-row Door Matrix for key motor stations (RUN + TRIP + START/STOP buttons)
      var doorMotorReps = [
        { kIdx: 0, lbl: "PMP1" }, { kIdx: 1, lbl: "PMP2" }, { kIdx: 2, lbl: "BLW1" }, { kIdx: 3, lbl: "BLW2" },
        { kIdx: 4, lbl: "MIXS" }, { kIdx: 5, lbl: "MIXF" }, { kIdx: 6, lbl: "DOS1" }, { kIdx: 7, lbl: "DOS2" },
        { kIdx: 8, lbl: "DOS3" }, { kIdx: 12, lbl: "CTW1" }, { kIdx: 13, lbl: "CTW2" }, { kIdx: 14, lbl: "CTWF" },
        { kIdx: 15, lbl: "OUT1" }, { kIdx: 16, lbl: "OUT2" }, { kIdx: 17, lbl: "SPR1" }, { kIdx: 18, lbl: "SPR2" }
      ];
      var doorRunLamps = [], doorTripLamps = [], doorStartPbs = [], doorStopPbs = [];
      for (var dmi = 0; dmi < doorMotorReps.length; dmi++) {
        var dm = doorMotorReps[dmi];
        var col = dmi % 4;
        var row = Math.floor(dmi / 4);
        var dx = 95 + col * 162;
        var dy = 1360 - row * 175;
        doorRunLamps.push(addDirectPresetComp("RUN-" + dm.lbl, "XB4BVB3", dx, dy, null, "outer_door"));
        doorTripLamps.push(addDirectPresetComp("TRP-" + dm.lbl, "XB4BVB4", dx + 45, dy, null, "outer_door"));
        doorStartPbs.push(addDirectPresetComp("S1-" + dm.lbl, "XB4BA31", dx, dy - 52, null, "outer_door"));
        doorStopPbs.push(addDirectPresetComp("S2-" + dm.lbl, "XB4BA42", dx + 45, dy - 52, null, "outer_door"));
      }

      // ===== CORRECTED POWER + CONTROL WIRING (ZERO OVER-FACE CROSSINGS, DIRECT SK->K JUMPERS) =====
      function wire3PFe(fromC, toC, sizeMm2, codePref, rMode, fromSideOpt, toSideOpt) {
        var fS = fromSideOpt || "LOAD";
        var tS = toSideOpt || "LINE";
        addWireInternal(fromC.uid, fS + "-P1", toC.uid, tS + "-P1", "L1", sizeMm2, codePref + "-L1", -1, rMode);
        addWireInternal(fromC.uid, fS + "-P2", toC.uid, tS + "-P2", "L2", sizeMm2, codePref + "-L2", 0, rMode);
        addWireInternal(fromC.uid, fS + "-P3", toC.uid, tS + "-P3", "L3", sizeMm2, codePref + "-L3", 1, rMode);
      }

      // Bottom-Fed Copper Risers pass through CT1..3 -> DIST-MAIN; CT signals exit top into HD-5 -> Door Meter
      addWireInternal(nFe.uid, "LINE", distFe.uid, "LOAD-P4", "N", 16, "MAIN-N", 0);
      addWireInternal(ctFe1.uid, "LOAD", dpmFe.uid, "LINE-P1", "L1", 2.5, "CT-DPM1", -1);
      addWireInternal(ctFe2.uid, "LOAD", dpmFe.uid, "LINE-P2", "L2", 2.5, "CT-DPM2", 0);
      addWireInternal(ctFe3.uid, "LOAD", dpmFe.uid, "LINE-P3", "L3", 2.5, "CT-DPM3", 1);

      // Phase Seq, 24VDC Safe Float Supply, Grouped Control MCBs & Safety Stop K20/R5 (exit TOP of DIST-MAIN into HD-5)
      wire3PFe(distFe, pfrFe, 1.5, "PFR", "duct", "LINE", "LINE");
      addWireInternal(distFe.uid, "LINE-P1", fGrpComps[0].uid, "LINE", "L1", 2.5, "CTRL-L1", 0);
      addWireInternal(fGrpComps[0].uid, "LOAD", h1Fe.uid, "LINE", "L1", 1.5, "H1-L1", -1);
      addWireInternal(fGrpComps[1].uid, "LOAD", h2Fe.uid, "LINE", "L2", 1.5, "H2-L2", 0);
      addWireInternal(fGrpComps[1].uid, "LOAD", h3Fe.uid, "LINE", "L3", 1.5, "H3-L3", 1);
      addWireInternal(fGrpComps[2].uid, "LOAD", psuFe.uid, "LINE", "CTRL", 2.5, "24V-IN", 0);
      addWireInternal(psuFe.uid, "LOAD", fGrpComps[3].uid, "LINE", "CTRL", 2.5, "24V-FLT", 0);
      addWireInternal(fGrpComps[3].uid, "LOAD", xtFlt24.uid, "LINE-P1", "CTRL", 1.5, "FLT-24V", 0);
      addWireInternal(xtFlt24.uid, "LINE-P1", rRelays.R2.uid, "LOAD", "CTRL", 1.0, "T1-FLT", -1);
      addWireInternal(xtFlt24.uid, "LINE-P2", rRelays.R3.uid, "LOAD", "CTRL", 1.0, "T2-FLT", 0);
      addWireInternal(xtFlt24.uid, "LINE-P3", rRelays.R4.uid, "LOAD", "CTRL", 1.0, "T3-FLT", 1);
      addWireInternal(pfrFe.uid, "LOAD", k20Fe.uid, "LOAD", "CTRL", 1.5, "PFR-K20", 0);
      addWireInternal(estopFe.uid, "LOAD", k20Fe.uid, "LINE", "CTRL", 1.5, "ESTOP-K20", 1);
      addWireInternal(k20Fe.uid, "LOAD", r1Fe.uid, "LOAD", "CTRL", 1.5, "K20-ALM", 0);
      addWireInternal(r1Fe.uid, "LOAD", sirenFe.uid, "LINE", "CTRL", 1.5, "ALM-SRN", 0);
      addWireInternal(muteFe.uid, "LOAD", r1Fe.uid, "LINE", "CTRL", 1.0, "ALM-MUT", 0);

      // Control Feeder Bus across Grouped MCBs F-T1..F-SPR -> Sub-system Relays R5..R36
      for (var fg = 4; fg < fGrpComps.length; fg++) {
        addWireInternal(fGrpComps[fg - 1].uid, "LINE", fGrpComps[fg].uid, "LINE", "L1", 1.5, "BUS-F" + fg, 0);
      }
      addWireInternal(k20Fe.uid, "LINE", rRelays.R5.uid, "LINE", "CTRL", 1.0, "K20-R5", 0);
      addWireInternal(rRelays.R5.uid, "LOAD", selFeList[0].uid, "LINE", "CTRL", 1.0, "R5-SELT1", 0);

      // Sheet 5 — Tank 1 Well Pumps Logic & Trip Relays (R6..R13, R35, T1)
      addWireInternal(fGrpComps[4].uid, "LOAD", rRelays.R10.uid, "LINE", "CTRL", 1.0, "FT1-R10", 0);
      addWireInternal(skComps[0].uid, "LINE-P1", rRelays.R6.uid, "LOAD", "CTRL", 1.0, "SK1-R6", -1);
      addWireInternal(kComps[0].uid, "LOAD-P1", rRelays.R7.uid, "LOAD", "CTRL", 1.0, "K1-R7", 0);
      addWireInternal(skComps[1].uid, "LINE-P1", rRelays.R8.uid, "LOAD", "CTRL", 1.0, "SK2-R8", 1);
      addWireInternal(kComps[1].uid, "LOAD-P1", rRelays.R9.uid, "LOAD", "CTRL", 1.0, "K2-R9", 0);
      addWireInternal(rRelays.R6.uid, "LINE", rRelays.R7.uid, "LINE", "CTRL", 1.0, "T1-TRP1", -1);
      addWireInternal(rRelays.R8.uid, "LINE", rRelays.R9.uid, "LINE", "CTRL", 1.0, "T1-TRP2", 1);
      addWireInternal(rRelays.R10.uid, "LOAD", kComps[0].uid, "LOAD-P1", "CTRL", 1.0, "R10-K1", -1);
      addWireInternal(rRelays.R10.uid, "LOAD", kComps[1].uid, "LOAD-P1", "CTRL", 1.0, "R10-K2", 1);
      addWireInternal(kComps[0].uid, "LOAD-P1", rRelays.R11.uid, "LOAD", "CTRL", 1.0, "K1-R11", -1);
      addWireInternal(kComps[1].uid, "LOAD-P1", rRelays.R12.uid, "LOAD", "CTRL", 1.0, "K2-R12", 1);
      addWireInternal(rRelays.R11.uid, "LINE", rRelays.R35.uid, "LINE", "CTRL", 1.0, "R11-R35", -1);
      addWireInternal(rRelays.R12.uid, "LINE", rRelays.R35.uid, "LINE", "CTRL", 1.0, "R12-R35", 1);
      addWireInternal(tTimers[0].uid, "LOAD", rRelays.R13.uid, "LOAD", "CTRL", 1.0, "T1-R13", 0);
      addWireInternal(rRelays.R13.uid, "LINE", kComps[1].uid, "LOAD-P1", "CTRL", 1.0, "R13-K2", 0);

      // Sheet 6 — Tank 1 Air Blowers Logic & Trip Relays (R14..R19, T2)
      addWireInternal(fGrpComps[5].uid, "LOAD", rRelays.R18.uid, "LINE", "CTRL", 1.0, "FBLW-R18", 0);
      addWireInternal(skComps[2].uid, "LINE-P1", rRelays.R14.uid, "LOAD", "CTRL", 1.0, "SK3-R14", -1);
      addWireInternal(kComps[2].uid, "LOAD-P1", rRelays.R15.uid, "LOAD", "CTRL", 1.0, "K3-R15", 0);
      addWireInternal(skComps[3].uid, "LINE-P1", rRelays.R16.uid, "LOAD", "CTRL", 1.0, "SK4-R16", 1);
      addWireInternal(kComps[3].uid, "LOAD-P1", rRelays.R17.uid, "LOAD", "CTRL", 1.0, "K4-R17", 0);
      addWireInternal(rRelays.R14.uid, "LINE", rRelays.R15.uid, "LINE", "CTRL", 1.0, "BLW-TRP1", -1);
      addWireInternal(rRelays.R16.uid, "LINE", rRelays.R17.uid, "LINE", "CTRL", 1.0, "BLW-TRP2", 1);
      addWireInternal(rRelays.R18.uid, "LOAD", kComps[2].uid, "LOAD-P1", "CTRL", 1.0, "R18-K3", 0);
      addWireInternal(rRelays.R35.uid, "LOAD", rRelays.R19.uid, "LOAD", "CTRL", 1.0, "R35-R19", 0);
      addWireInternal(tTimers[1].uid, "LOAD", rRelays.R19.uid, "LINE", "CTRL", 1.0, "T2-R19", -1);
      addWireInternal(rRelays.R19.uid, "LINE", kComps[3].uid, "LOAD-P1", "CTRL", 1.0, "R19-K4", 1);

      // Sheets 7 & 8 — Chem Mixers & Dosing Auto Interlocks (R20..R22, R36)
      addWireInternal(fGrpComps[6].uid, "LOAD", rRelays.R20.uid, "LINE", "CTRL", 1.0, "FMIX-R20", 0);
      addWireInternal(fGrpComps[7].uid, "LOAD", rRelays.R22.uid, "LINE", "CTRL", 1.0, "FDOS-R22", 0);
      addWireInternal(rRelays.R11.uid, "LOAD", rRelays.R20.uid, "LOAD", "CTRL", 1.0, "R11-R20", -1);
      addWireInternal(rRelays.R12.uid, "LOAD", rRelays.R21.uid, "LOAD", "CTRL", 1.0, "R12-R21", 1);
      addWireInternal(rRelays.R20.uid, "LINE", kComps[6].uid, "LOAD-P1", "CTRL", 1.0, "R20-K7", -1);
      addWireInternal(rRelays.R20.uid, "LINE", kComps[7].uid, "LOAD-P1", "CTRL", 1.0, "R20-K8", 0);
      addWireInternal(rRelays.R21.uid, "LINE", kComps[8].uid, "LOAD-P1", "CTRL", 1.0, "R21-K9", -1);
      addWireInternal(rRelays.R21.uid, "LINE", kComps[9].uid, "LOAD-P1", "CTRL", 1.0, "R21-K10", 0);
      addWireInternal(rRelays.R21.uid, "LINE", kComps[10].uid, "LOAD-P1", "CTRL", 1.0, "R21-K11", 1);
      addWireInternal(tTimers[1].uid, "LINE", rRelays.R22.uid, "LOAD", "CTRL", 1.0, "T2-R22", 0);
      addWireInternal(rRelays.R22.uid, "LOAD", rRelays.R36.uid, "LOAD", "CTRL", 1.0, "R22-R36", 0);
      addWireInternal(rRelays.R36.uid, "LINE", kComps[11].uid, "LOAD-P1", "CTRL", 1.0, "R36-K12", 0);

      // Sheet 13 — Tank 2 Cooling Tower Pumps Logic & Trip Relays (R23..R28, T3)
      addWireInternal(fGrpComps[8].uid, "LOAD", rRelays.R27.uid, "LINE", "CTRL", 1.0, "FT2-R27", 0);
      addWireInternal(fGrpComps[9].uid, "LOAD", tTimers[2].uid, "LINE", "CTRL", 1.0, "FCTW-T3", 0);
      addWireInternal(skComps[12].uid, "LINE-P1", rRelays.R23.uid, "LOAD", "CTRL", 1.0, "SK13-R23", -1);
      addWireInternal(kComps[12].uid, "LOAD-P1", rRelays.R24.uid, "LOAD", "CTRL", 1.0, "K13-R24", 0);
      addWireInternal(skComps[13].uid, "LINE-P1", rRelays.R25.uid, "LOAD", "CTRL", 1.0, "SK14-R25", 1);
      addWireInternal(kComps[13].uid, "LOAD-P1", rRelays.R26.uid, "LOAD", "CTRL", 1.0, "K14-R26", 0);
      addWireInternal(rRelays.R23.uid, "LINE", rRelays.R24.uid, "LINE", "CTRL", 1.0, "CTW-TRP1", -1);
      addWireInternal(rRelays.R25.uid, "LINE", rRelays.R26.uid, "LINE", "CTRL", 1.0, "CTW-TRP2", 1);
      addWireInternal(rRelays.R3.uid, "LINE", rRelays.R27.uid, "LOAD", "CTRL", 1.0, "R3-R27", 0);
      addWireInternal(tTimers[2].uid, "LOAD", rRelays.R28.uid, "LOAD", "CTRL", 1.0, "T3-R28", 0);
      addWireInternal(rRelays.R28.uid, "LINE", kComps[13].uid, "LOAD-P1", "CTRL", 1.0, "R28-K14", 0);

      // Sheet 15 — Tank 3 Fe/Mn Outlet Pumps Logic & Trip Relays (R29..R34, T4)
      addWireInternal(fGrpComps[10].uid, "LOAD", rRelays.R33.uid, "LINE", "CTRL", 1.0, "FT3-R33", 0);
      addWireInternal(fGrpComps[11].uid, "LOAD", kComps[17].uid, "LOAD-P1", "CTRL", 1.0, "FSPR-K18", 0);
      addWireInternal(skComps[15].uid, "LINE-P1", rRelays.R29.uid, "LOAD", "CTRL", 1.0, "SK16-R29", -1);
      addWireInternal(kComps[15].uid, "LOAD-P1", rRelays.R30.uid, "LOAD", "CTRL", 1.0, "K16-R30", 0);
      addWireInternal(skComps[16].uid, "LINE-P1", rRelays.R31.uid, "LOAD", "CTRL", 1.0, "SK17-R31", 1);
      addWireInternal(kComps[16].uid, "LOAD-P1", rRelays.R32.uid, "LOAD", "CTRL", 1.0, "K17-R32", 0);
      addWireInternal(rRelays.R29.uid, "LINE", rRelays.R30.uid, "LINE", "CTRL", 1.0, "OUT-TRP1", -1);
      addWireInternal(rRelays.R31.uid, "LINE", rRelays.R32.uid, "LINE", "CTRL", 1.0, "OUT-TRP2", 1);
      addWireInternal(rRelays.R4.uid, "LINE", rRelays.R33.uid, "LOAD", "CTRL", 1.0, "R4-R33", 0);
      addWireInternal(tTimers[3].uid, "LINE", rRelays.R34.uid, "LINE", "CTRL", 1.0, "T4-R34", -1);
      addWireInternal(rRelays.R35.uid, "LOAD", rRelays.R34.uid, "LOAD", "CTRL", 1.0, "R35-R34", 1);
      addWireInternal(rRelays.R34.uid, "LINE", kComps[16].uid, "LOAD-P1", "CTRL", 1.0, "R34-K17", 0);

      // All 19 Corrected Motor Feeders:
      // 1) DIST-MAIN (TOP LINE -> HD-5) -> SKn (TOP LINE -> HD-2/HD-3) [inside ducts ONLY!]
      // 2) SKn (BOTTOM LOAD) -> Kn (TOP LINE) [DIRECT inline vertical jumper in 43mm slot!]
      // 3) Kn (BOTTOM LOAD -> HD-3/HD-4) -> Field Terminal Bank [inside ducts ONLY!]
      var grpTermMap = { T1: xtWell, BLW: xtBlw, MIX: xtMix, DOS: xtDos, T2: xtMix, CTW: xtCtw, T3: xtOut, SPR: xtSpr };
      for (var wmi = 0; wmi < feMotors.length; wmi++) {
        var wm = feMotors[wmi];
        var xtTgt = grpTermMap[wm.grp] || xtSpr;
        wire3PFe(distFe, skComps[wmi], wm.sz, "IN-" + wm.sk, "duct", "LINE", "LINE");
        wire3PFe(skComps[wmi], kComps[wmi], wm.sz, wm.sk + "-" + wm.k, "direct", "LOAD", "LINE");
        wire3PFe(kComps[wmi], xtTgt, wm.sz, "OUT-M" + wm.n, "duct", "LOAD", "LINE");
      }

      // Corrected Control Links (entering K from bottom LOAD duct & SK from top LINE duct -> zero over-face crossings!):
      addWireInternal(skComps[4].uid, "LOAD-P1", kComps[4].uid, "LINE-P1", "CTRL", 1.0, "SK5-K5", 0, "direct");
      addWireInternal(skComps[5].uid, "LOAD-P1", kComps[5].uid, "LINE-P1", "CTRL", 1.0, "SK6-K6", 0, "direct");
      addWireInternal(kComps[12].uid, "LOAD-P1", kComps[14].uid, "LOAD-P1", "CTRL", 1.0, "CTW-K13-15", -1);
      addWireInternal(kComps[13].uid, "LOAD-P1", kComps[14].uid, "LOAD-P1", "CTRL", 1.0, "CTW-K14-15", 1);
      addWireInternal(skComps[15].uid, "LINE-P1", tTimers[3].uid, "LOAD", "CTRL", 1.0, "T4-ALT", 0);
      addWireInternal(tTimers[3].uid, "LOAD", kComps[15].uid, "LOAD-P1", "CTRL", 1.0, "T4-K16", -1);
      addWireInternal(tTimers[3].uid, "LOAD", kComps[16].uid, "LOAD-P1", "CTRL", 1.0, "T4-K17", 1);
      addWireInternal(tTimers[0].uid, "LOAD", kComps[0].uid, "LOAD-P1", "CTRL", 1.0, "T1-K1", 0);
      addWireInternal(tTimers[1].uid, "LOAD", kComps[2].uid, "LOAD-P1", "CTRL", 1.0, "T2-K3", 0);
      addWireInternal(selFeList[0].uid, "LOAD", kComps[0].uid, "LOAD-P1", "CTRL", 1.0, "SEL-T1", 0);
      addWireInternal(selFeList[1].uid, "LOAD", kComps[2].uid, "LOAD-P1", "CTRL", 1.0, "SEL-BLW", 0);
      addWireInternal(selFeList[2].uid, "LOAD", kComps[4].uid, "LOAD-P1", "CTRL", 1.0, "SEL-CHM", 0);
      addWireInternal(selFeList[3].uid, "LOAD", kComps[10].uid, "LOAD-P1", "CTRL", 1.0, "SEL-T2", 0);
      addWireInternal(selFeList[4].uid, "LOAD", kComps[15].uid, "LOAD-P1", "CTRL", 1.0, "SEL-T3", 0);
      addWireInternal(rRelays.R2.uid, "LOAD", dryLamp.uid, "LINE", "CTRL", 1.0, "LP-DRY1", 0);
      addWireInternal(rRelays.R4.uid, "LOAD", fullLamp.uid, "LINE", "CTRL", 1.0, "LP-FULL3", 0);
      addWireInternal(rRelays.R4.uid, "LOAD", ovfLamp.uid, "LINE", "CTRL", 1.0, "LP-OVF3", 1);
      // All 16 Motor Door Lamps + Start/Stop Pushbuttons matched 1:1 (bottom-exit K, top-exit SK)
      for (var dl = 0; dl < doorMotorReps.length; dl++) {
        var mIdx = doorMotorReps[dl].kIdx;
        addWireInternal(kComps[mIdx].uid, "LOAD-P1", doorRunLamps[dl].uid, "LINE", "CTRL", 1.0, "RUN-M" + (mIdx + 1), 0);
        addWireInternal(skComps[mIdx].uid, "LINE-P1", doorTripLamps[dl].uid, "LINE", "CTRL", 1.0, "TRP-M" + (mIdx + 1), 1);
        addWireInternal(doorStartPbs[dl].uid, "LOAD", kComps[mIdx].uid, "LOAD-P1", "CTRL", 1.0, "PB1-M" + (mIdx + 1), -1);
        addWireInternal(doorStopPbs[dl].uid, "LOAD", doorStartPbs[dl].uid, "LINE", "CTRL", 1.0, "PB2-M" + (mIdx + 1), 0);
      }
      addWireInternal(peFe.uid, "LOAD", xtWell.uid, "LINE-P1", "PE", 6, "PE-GND", 0);
    } else if (presetName === "pall_ultra_60_uf") {
      state.panelName = "PALL-ULTRA-60-UF-PLANT";
      var encPall = ROOT.Catalog.ENCLOSURES.filter(function (e) { return e.part_number === "NSYSF262060-3BAY"; })[0] || ROOT.Catalog.ENCLOSURES[ROOT.Catalog.ENCLOSURES.length - 1];
      state.enclosure = cloneJson(encPall);
      buildChassisGeometry(state.enclosure);

      // ===== BAY 1: BOTTOM-FED INCOMER + LINERGY DS 250A DISTRIBUTION BLOCK (600 x 2000 x 600 mm) =====
      // Bottom-Fed Main Incomer QFMAIN raised to Deadfront Flush (toggle handle visible through Inner Door cutout!)
      var qfMainP = addDirectPresetComp("QFMAIN", "LV525303", 222, 430, null);
      qfMainP.mount_mode = "deadfront_flush";
      qfMainP.z_mm = getEffectiveCompZ(qfMainP, getCompSpec(qfMainP));
      addPresetBusbar("BB-IN-L1", "L1", "30x5 Cu", [{ x: 240, y: 195, z: 58 }, { x: 240, y: 440, z: 58 }, { x: 240, y: 440, z: 425 }], 58);
      addPresetBusbar("BB-IN-L2", "L2", "30x5 Cu", [{ x: 275, y: 195, z: 48 }, { x: 275, y: 440, z: 48 }, { x: 275, y: 440, z: 425 }], 48);
      addPresetBusbar("BB-IN-L3", "L3", "30x5 Cu", [{ x: 310, y: 195, z: 38 }, { x: 310, y: 440, z: 38 }, { x: 310, y: 440, z: 425 }], 38);

      // 3x CTs directly above QFMAIN (>35mm D1 arc clearance) around compact local risers to Linergy DS 250A Block
      var ct1 = addDirectPresetComp("CT1", "METSECT5CC025", 190, 670, null, "plate");
      var ct2 = addDirectPresetComp("CT2", "METSECT5CC025", 255, 670, null, "plate");
      var ct3 = addDirectPresetComp("CT3", "METSECT5CC025", 320, 670, null, "plate");
      var distMain = addDirectPresetComp("DIST-MAIN", "LGY425048", 195, 1155, null, "plate");

      addPresetBusbar("RISER-P1", "L1", "30x5 Cu", [{ x: 240, y: 580, z: 425 }, { x: 240, y: 580, z: 58 }, { x: 240, y: 635, z: 58 }, { x: 220, y: 635, z: 58 }, { x: 220, y: 1165, z: 58 }], 58);
      addPresetBusbar("RISER-P2", "L2", "30x5 Cu", [{ x: 275, y: 580, z: 425 }, { x: 275, y: 580, z: 48 }, { x: 275, y: 635, z: 48 }, { x: 258, y: 635, z: 48 }, { x: 258, y: 1165, z: 48 }], 48);
      addPresetBusbar("RISER-P3", "L3", "30x5 Cu", [{ x: 310, y: 580, z: 425 }, { x: 310, y: 580, z: 38 }, { x: 310, y: 635, z: 38 }, { x: 294, y: 635, z: 38 }, { x: 294, y: 1165, z: 38 }], 38);

      var rB1 = state.rails[0];
      var spd1 = addDirectPresetComp("SPD1", "A9L40600", 75, rB1.y_mm - 42.5, rB1.id);
      var qfAux = addDirectPresetComp("QF-AUX", "A9F74320", 390, rB1.y_mm - 42.5, rB1.id);
      var kprP = addDirectPresetComp("KPR1", "RM22TR33", 456, rB1.y_mm - 45, rB1.id);

      var peBar1 = addDirectPresetComp("PE-BAR", "LGYT-PE-12", 85, 145, null);
      var nBar1 = addDirectPresetComp("N-BAR", "LGYT-N-12", 305, 145, null);
      addPresetBusbar("BB-PE-MAIN", "PE", "30x5 Cu", [{ x: 80, y: 95 }, { x: 470, y: 95 }], 24);

      // ===== BAY 2: 4x VFDs + COMP STAR-DELTA (11kW) + 2x DOSING DOL (1200 x 2000 x 600 mm) =====
      var vfd1 = addDirectPresetComp("PU9101A", "ATV340D30N4E", 655, 1145, null);
      var vfd2 = addDirectPresetComp("PU9101B", "ATV340D30N4E", 915, 1145, null);
      var vfd3 = addDirectPresetComp("PU9201A", "ATV340D22N4E", 1190, 1260, null);
      var vfd4 = addDirectPresetComp("PU9201B", "ATV340D22N4E", 1435, 1260, null);

      var rB2_1 = state.rails[1];
      var qfv1 = addDirectPresetComp("QFV1", "GV3P65", 665, rB2_1.y_mm - 66, rB2_1.id);
      var qfv2 = addDirectPresetComp("QFV2", "GV3P65", 765, rB2_1.y_mm - 66, rB2_1.id);
      var qfv3 = addDirectPresetComp("QFV3", "GV3P50", 865, rB2_1.y_mm - 66, rB2_1.id);
      var qfv4 = addDirectPresetComp("QFV4", "GV3P50", 965, rB2_1.y_mm - 66, rB2_1.id);
      var qfc1 = addDirectPresetComp("QFC1", "GV2ME22", 1175, rB2_1.y_mm - 44.5, rB2_1.id);
      var qfd1 = addDirectPresetComp("QFD1", "GV2ME06", 1420, rB2_1.y_mm - 44.5, rB2_1.id);
      var qfd2 = addDirectPresetComp("QFD2", "GV2ME06", 1515, rB2_1.y_mm - 44.5, rB2_1.id);

      var rB2_2 = state.rails[2];
      var kmV1 = addDirectPresetComp("KM-VFD1", "LC1E65M7", 655, rB2_2.y_mm - 63.5, rB2_2.id);
      var kmV2 = addDirectPresetComp("KM-VFD2", "LC1E65M7", 765, rB2_2.y_mm - 63.5, rB2_2.id);
      var kmV3 = addDirectPresetComp("KM-VFD3", "LC1E50M7", 875, rB2_2.y_mm - 63.5, rB2_2.id);
      var kmV4 = addDirectPresetComp("KM-VFD4", "LC1E50M7", 985, rB2_2.y_mm - 63.5, rB2_2.id);

      var kmM = addDirectPresetComp("KM-M", "LC1E18M7", 1120, rB2_2.y_mm - 37, rB2_2.id);
      var kmD = addDirectPresetComp("KM-D", "LC1E18M7", 1185, rB2_2.y_mm - 37, rB2_2.id);
      var kmY = addDirectPresetComp("KM-Y", "LC1E12M7", 1250, rB2_2.y_mm - 37, rB2_2.id);
      var rB2_3 = state.rails[3];
      var olComp = addDirectPresetComp("FR-COMP", "LRE16", 1145, rB2_3.y_mm - 33, rB2_3.id);
      var ktYd = addDirectPresetComp("KT-YD", "RE17RMMW", 1225, rB2_3.y_mm - 45, rB2_3.id);

      var kmDos1 = addDirectPresetComp("KM-DOS1", "LC1E09M7", 1420, rB2_2.y_mm - 37, rB2_2.id);
      var kmDos2 = addDirectPresetComp("KM-DOS2", "LC1E09M7", 1515, rB2_2.y_mm - 37, rB2_2.id);

      var rB2_4 = state.rails[4];
      var xtP1 = addDirectPresetComp("XT-PU9101A", "NSYTRV352-3W", 675, rB2_4.y_mm - 30.1, rB2_4.id);
      var xtP2 = addDirectPresetComp("XT-PU9101B", "NSYTRV352-3W", 775, rB2_4.y_mm - 30.1, rB2_4.id);
      var xtP3 = addDirectPresetComp("XT-PU9201A", "NSYTRV352-3W", 875, rB2_4.y_mm - 30.1, rB2_4.id);
      var xtP4 = addDirectPresetComp("XT-PU9201B", "NSYTRV352-3W", 975, rB2_4.y_mm - 30.1, rB2_4.id);
      var xtComp = addDirectPresetComp("XT-COMP", "NSYTRV102-3W", 1150, rB2_4.y_mm - 24, rB2_4.id);
      var xtComp2 = addDirectPresetComp("XT-COMP2", "NSYTRV102-3W", 1210, rB2_4.y_mm - 24, rB2_4.id);
      var xtDos1 = addDirectPresetComp("XT-DOS-A", "NSYTRV42-4W", 1420, rB2_4.y_mm - 24, rB2_4.id);
      var xtDos2 = addDirectPresetComp("XT-DOS-B", "NSYTRV42-4W", 1515, rB2_4.y_mm - 24, rB2_4.id);
      var peB2 = addDirectPresetComp("PE-B2", "NSYTRV42PE", 1600, rB2_4.y_mm - 24, rB2_4.id);

      // ===== BAY 3: SIEMENS S7-1500 PLC & 32 RELAYS & MARSHALLING & UPS (800 x 2000 x 600 mm) =====
      var rB3_1 = state.rails[5];
      var cMcb1 = addDirectPresetComp("Q8-220V", "A9F74216", 1850, rB3_1.y_mm - 42.5, rB3_1.id);
      var cMcb2 = addDirectPresetComp("Q8B-UPS", "A9F74216", 1890, rB3_1.y_mm - 42.5, rB3_1.id);
      var fMcbs = [];
      for (var mcbi = 0; mcbi < 8; mcbi++) {
        fMcbs.push(addDirectPresetComp("F" + (mcbi + 1), "A9F74104", 1932 + mcbi * 22, rB3_1.y_mm - 42.5, rB3_1.id));
      }
      var psuP = addDirectPresetComp("PSU1", "ABLM1A24100", 2290, rB3_1.y_mm - 62.5, rB3_1.id);

      var plcRack = addDirectPresetComp("PLC-S7-1500", "6ES7513-1AL02-0AB0", 1879, 1335, null);

      var rB3_2 = state.rails[6];
      var bank1Relays = [];
      for (var ri1 = 0; ri1 < 16; ri1++) {
        bank1Relays.push(addDirectPresetComp("M2R" + (17 + ri1), "RSB2A080BD", 1860 + ri1 * 24, rB3_2.y_mm - 39.5, rB3_2.id));
      }
      var firstRelay1 = bank1Relays[0];
      var rB3_3 = state.rails[7];
      var firstRelay2 = null;
      for (var ri2 = 0; ri2 < 16; ri2++) {
        var rr2 = addDirectPresetComp("M3R" + (1 + ri2), "RSB2A080BD", 1860 + ri2 * 24, rB3_3.y_mm - 39.5, rB3_3.id);
        if (ri2 === 0) firstRelay2 = rr2;
      }

      var rB3_4 = state.rails[8];
      var xtAi1 = addDirectPresetComp("XT-AI1", "NSYTRV42SF5-10W", 1850, rB3_4.y_mm - 28, rB3_4.id);
      var xtAi2 = addDirectPresetComp("XT-AI2", "NSYTRV42SF5-10W", 1940, rB3_4.y_mm - 28, rB3_4.id);
      var xtDi1 = addDirectPresetComp("XT-DI1", "NSYTRV22-25W", 2040, rB3_4.y_mm - 24, rB3_4.id);
      var xtDo1 = addDirectPresetComp("XT-DO1", "NSYTRV22-25W", 2178, rB3_4.y_mm - 24, rB3_4.id);
      var xtDo2 = addDirectPresetComp("XT-DO2", "NSYTRV22-25W", 2316, rB3_4.y_mm - 24, rB3_4.id);

      var upsP = addDirectPresetComp("UPS1", "BX850MI", 1865, 75, null);

      // ===== FRONT DOORS (mount_plane: "outer_door") =====
      var pmP = addDirectPresetComp("PM2110", "METSEPM2110", 212, 1450, null, "outer_door");
      var hl1 = addDirectPresetComp("HL-L1", "XB4BVB4", 175, 1320, null, "outer_door");
      var hl2 = addDirectPresetComp("HL-L2", "XB4BVB5", 245, 1320, null, "outer_door");
      var hl3 = addDirectPresetComp("HL-L3", "XB4BVB6", 315, 1320, null, "outer_door");

      var fanL = addDirectPresetComp("FAN-B2-L", "NSYCVF300M230PF_DOOR", 702, 1380, null, "outer_door");
      var fanR = addDirectPresetComp("FAN-B2-R", "NSYCVF300M230PF_DOOR", 1302, 1380, null, "outer_door");

      var doorSelectDefs = [
        { tag: "PU9101A", x: 730, y: 1080 },
        { tag: "PU9101B", x: 960, y: 1080 },
        { tag: "PU9201A", x: 1320, y: 1080 },
        { tag: "PU9201B", x: 1550, y: 1080 },
        { tag: "COMP", x: 845, y: 840 },
        { tag: "DOS-A", x: 1320, y: 840 },
        { tag: "DOS-B", x: 1550, y: 840 }
      ];
      var selComps = [];
      for (var dsi = 0; dsi < doorSelectDefs.length; dsi++) {
        var sd = doorSelectDefs[dsi];
        var sCmp = addDirectPresetComp("SEL-" + sd.tag, "XB4BD33", sd.x, sd.y, null, "outer_door");
        selComps.push(sCmp);
        addDirectPresetComp("RUN-" + sd.tag, "XB4BVB3", sd.x - 18, sd.y - 52, null, "outer_door");
        addDirectPresetComp("TRP-" + sd.tag, "XB4BVB4", sd.x + 22, sd.y - 52, null, "outer_door");
      }

      var hmiP = addDirectPresetComp("TP1500-HMI", "6AV2124-0QC02-0AX1", 1952, 1310, null, "outer_door");
      var estopP = addDirectPresetComp("E-STOP", "XB4BS8442", 2130, 1110, null, "outer_door");

      // ===== SHEET 01 POWER SLD WIRING (LINERGY DS DISTRIBUTION BLOCK + DUCTED FEEDERS) =====
      // Bay 1: CT1..3 -> PM2110; DIST-MAIN feeds SPD1 (grounded to PE-BAR), QF-AUX -> KPR1 & Door Pilot Lamps L1/L2/L3
      addWireInternal(ct1.uid, "LOAD", pmP.uid, "LINE-P1", "L1", 2.5, "CT-S1", -1);
      addWireInternal(ct2.uid, "LOAD", pmP.uid, "LINE-P2", "L2", 2.5, "CT-S2", 0);
      addWireInternal(ct3.uid, "LOAD", pmP.uid, "LINE-P3", "L3", 2.5, "CT-S3", 1);
      addWireInternal(nBar1.uid, "LINE", distMain.uid, "LOAD-P4", "N", 25, "MAIN-N", 0);
      addWireInternal(peBar1.uid, "LOAD", peB2.uid, "LINE", "PE", 16, "PE-B1-B2", 0);

      function wire3P(fromC, toC, sizeMm2, codePref) {
        addWireInternal(fromC.uid, "LOAD-P1", toC.uid, "LINE-P1", "L1", sizeMm2, codePref + "-L1", -1);
        addWireInternal(fromC.uid, "LOAD-P2", toC.uid, "LINE-P2", "L2", sizeMm2, codePref + "-L2", 0);
        addWireInternal(fromC.uid, "LOAD-P3", toC.uid, "LINE-P3", "L3", sizeMm2, codePref + "-L3", 1);
      }

      // Clean insulated cables from Linergy DS DIST-MAIN -> SPD1 (with bottom PE + N!) & QF-AUX -> KPR1 + Lamps
      wire3P(distMain, spd1, 10, "SPD");
      addWireInternal(spd1.uid, "LOAD-P4", nBar1.uid, "LINE", "N", 10, "SPD-N", 0);
      addWireInternal(spd1.uid, "LOAD-P1", peBar1.uid, "LINE", "PE", 10, "SPD-PE", 1);

      wire3P(distMain, qfAux, 4, "AUX-IN");
      wire3P(qfAux, kprP, 1.5, "PFR");
      addWireInternal(kprP.uid, "LOAD", xtDi1.uid, "LINE-P1", "CTRL", 1.0, "PFR-OK", 0);
      addWireInternal(qfAux.uid, "LOAD-P1", hl1.uid, "LINE", "L1", 1.5, "IND-L1", -1);
      addWireInternal(qfAux.uid, "LOAD-P2", hl2.uid, "LINE", "L2", 1.5, "IND-L2", 0);
      addWireInternal(qfAux.uid, "LOAD-P3", hl3.uid, "LINE", "L3", 1.5, "IND-L3", 1);

      // Linergy DS DIST-MAIN -> Bay 2 Motor Feeders (Q1..Q7) routed cleanly inside Wire Ducts!
      wire3P(distMain, qfv1, 16, "IN-Q1");
      wire3P(qfv1, kmV1, 16, "Q1-KM1");
      wire3P(kmV1, vfd1, 16, "KM1-V1");
      wire3P(vfd1, xtP1, 16, "PU9101A");

      wire3P(distMain, qfv2, 16, "IN-Q2");
      wire3P(qfv2, kmV2, 16, "Q2-KM2");
      wire3P(kmV2, vfd2, 16, "KM2-V2");
      wire3P(vfd2, xtP2, 16, "PU9101B");

      wire3P(distMain, qfv3, 10, "IN-Q3");
      wire3P(qfv3, kmV3, 10, "Q3-KM3");
      wire3P(kmV3, vfd3, 10, "KM3-V3");
      wire3P(vfd3, xtP3, 10, "PU9201A");

      wire3P(distMain, qfv4, 10, "IN-Q4");
      wire3P(qfv4, kmV4, 10, "Q4-KM4");
      wire3P(kmV4, vfd4, 10, "KM4-V4");
      wire3P(vfd4, xtP4, 10, "PU9201B");

      // Air Compressor 11kW Star-Delta (6-Wire 2x 3x4mm2): Q5 -> KM-M & KM-D -> LRE16 -> XT-COMP & XT-COMP2 (+ KM-Y bridge)
      wire3P(distMain, qfc1, 6, "IN-Q5");
      wire3P(qfc1, kmM, 6, "Q5-KMM");
      wire3P(qfc1, kmD, 4, "Q5-KMD");
      wire3P(kmM, olComp, 4, "KMM-OL");
      wire3P(olComp, xtComp, 4, "CMP-1");
      wire3P(kmD, xtComp2, 4, "CMP-2");
      wire3P(kmD, kmY, 4, "KD-KY");

      // Chlorine Dosing Pumps A & B (0.55kW DOL): Q6/Q7 -> KM6/KM7 -> XT-DOS-A/B (4x1.5mm2)
      wire3P(distMain, qfd1, 1.5, "IN-Q6");
      wire3P(qfd1, kmDos1, 1.5, "Q6-KM6");
      wire3P(kmDos1, xtDos1, 1.5, "DOS-A");

      wire3P(distMain, qfd2, 1.5, "IN-Q7");
      wire3P(qfd2, kmDos2, 1.5, "Q7-KM7");
      wire3P(kmDos2, xtDos2, 1.5, "DOS-B");

      // ===== SHEET 02 CONTROL & PLC SLD WIRING =====
      // QF-AUX -> Q8 (iC60N 2P 16A) -> APC UPS 850VA -> Q8B -> ABLM1A24100 (24VDC/10A)
      addWireInternal(qfAux.uid, "LOAD-P1", cMcb1.uid, "LINE-P1", "L1", 2.5, "Q8-220L", -1);
      addWireInternal(qfAux.uid, "LOAD-P2", cMcb1.uid, "LINE-P2", "N", 2.5, "Q8-220N", 1);
      addWireInternal(cMcb1.uid, "LOAD-P1", upsP.uid, "LINE", "CTRL", 2.5, "UPS-IN", 0);
      addWireInternal(upsP.uid, "LOAD", cMcb2.uid, "LINE-P1", "CTRL", 2.5, "UPS-OUT", 0);
      addWireInternal(cMcb2.uid, "LOAD-P1", psuP.uid, "LINE", "CTRL", 2.5, "PSU-220", 0);

      // 24VDC Branch MCBs F1..F8 -> PLC, HMI, Fused AI, 32x Relays
      addWireInternal(psuP.uid, "LOAD", fMcbs[0].uid, "LINE", "CTRL", 2.5, "24V-BUS", 0);
      addWireInternal(fMcbs[0].uid, "LINE", fMcbs[7].uid, "LINE", "CTRL", 2.5, "24V-COMB", 0);
      addWireInternal(fMcbs[0].uid, "LOAD", plcRack.uid, "LINE", "CTRL", 2.5, "F1-PLC", 0);
      addWireInternal(fMcbs[1].uid, "LOAD", hmiP.uid, "LINE", "CTRL", 1.5, "F2-HMI", 0);
      addWireInternal(fMcbs[2].uid, "LOAD", xtAi1.uid, "LINE-P1", "CTRL", 1.5, "F3-AI1", -1);
      addWireInternal(fMcbs[3].uid, "LOAD", xtAi2.uid, "LINE-P1", "CTRL", 1.5, "F4-AI2", 1);
      addWireInternal(fMcbs[4].uid, "LOAD", firstRelay1.uid, "LINE", "CTRL", 1.5, "F5-RLY1", 0);
      addWireInternal(fMcbs[5].uid, "LOAD", firstRelay2.uid, "LINE", "CTRL", 1.5, "F6-RLY2", 1);
      addWireInternal(fMcbs[6].uid, "LOAD", xtDi1.uid, "LINE-P1", "CTRL", 1.5, "F7-DI", 0);
      addWireInternal(fMcbs[7].uid, "LOAD", estopP.uid, "LINE", "CTRL", 1.5, "F8-ESTP", 0);

      // PROFINET (PLC <-> TP1500 Comfort HMI) & Analog 4-20mA (AI/AO)
      addWireInternal(plcRack.uid, "LOAD", hmiP.uid, "LOAD", "PE", 1.0, "PN-X1", 2);
      addWireInternal(xtAi1.uid, "LOAD-P1", plcRack.uid, "LINE", "CTRL", 1.0, "AI-4/20", -1);
      addWireInternal(plcRack.uid, "LOAD", vfd1.uid, "LINE-P2", "CTRL", 1.0, "AO-VFD1", 1);
      addWireInternal(plcRack.uid, "LOAD", vfd3.uid, "LINE-P2", "CTRL", 1.0, "AO-VFD3", 2);

      // DO Interface Relays -> Contactor Coils / Field DO / Star-Delta Timer
      addWireInternal(plcRack.uid, "LOAD", firstRelay1.uid, "LINE", "CTRL", 1.0, "DO-BNK1", 0);
      addWireInternal(plcRack.uid, "LOAD", firstRelay2.uid, "LINE", "CTRL", 1.0, "DO-BNK2", 1);
      addWireInternal(firstRelay1.uid, "LOAD", kmV1.uid, "LINE-P2", "CTRL", 1.0, "CMD-FP1", 0);
      addWireInternal(bank1Relays[4].uid, "LOAD", ktYd.uid, "LINE", "CTRL", 1.0, "CMD-CMP", 0);
      addWireInternal(ktYd.uid, "LOAD", kmM.uid, "LINE-P2", "CTRL", 1.0, "YD-MAIN", -1);
      addWireInternal(ktYd.uid, "LOAD", kmD.uid, "LINE-P2", "CTRL", 1.0, "YD-DLT", 0);
      addWireInternal(ktYd.uid, "LOAD", kmY.uid, "LINE-P2", "CTRL", 1.0, "YD-STR", 1);
      addWireInternal(firstRelay1.uid, "LOAD", xtDo1.uid, "LINE-P1", "CTRL", 1.0, "DO-VLV1", -1);
      addWireInternal(firstRelay2.uid, "LOAD", xtDo2.uid, "LINE-P1", "CTRL", 1.0, "DO-VLV2", 1);

      // Safety E-Stop, 7x Selectors (Bay 2 Doors) & Cooling Fans -> DI / Control
      addWireInternal(estopP.uid, "LOAD", xtDi1.uid, "LINE-P1", "CTRL", 1.5, "ESTOP", -1);
      addWireInternal(xtDi1.uid, "LOAD-P1", plcRack.uid, "LINE", "CTRL", 1.0, "DI-PLC", 0);
      addWireInternal(selComps[0].uid, "LOAD", xtDi1.uid, "LINE-P2", "CTRL", 1.0, "SEL-FP1", 0);
      addWireInternal(selComps[4].uid, "LOAD", xtDi1.uid, "LINE-P3", "CTRL", 1.0, "SEL-CMP", 1);
      addWireInternal(cMcb1.uid, "LOAD-P1", fanL.uid, "LINE", "CTRL", 1.5, "FAN-L", 0);
      addWireInternal(cMcb1.uid, "LOAD-P1", fanR.uid, "LINE", "CTRL", 1.5, "FAN-R", 1);
    } else if (presetName === "easypact_cvs_630a") {
      state.panelName = "MDB-EASYPACT-CVS-630A";
      state.enclosure = cloneJson(ROOT.Catalog.ENCLOSURES[4]); // Spacial SF 1000x2000x600
      buildChassisGeometry(state.enclosure);

      // Top Incoming Zone (y=1520..1810)
      var qfMainC = addDirectPresetComp("QFMAIN", "LV563505", 85, 1538, null);
      var qfSub400 = addDirectPresetComp("QF_SUB400", "LV540306", 265, 1538, null);
      var pmC = addDirectPresetComp("PM1", "METSEPM5350", 460, 1620, null);
      var psuC = addDirectPresetComp("PSU1", "ABLS1A24050", 600, 1600, null);
      var plcC = addDirectPresetComp("PLC1", "TM221CE24R", 680, 1620, null);

      // Main 630A Copper Busbar Chamber (60x10 Cu = 990A) + Exact 45mm Pitch Droppers to QFMAIN
      addPresetBusbar("BB-L1", "L1", "60x10 Cu", [{ x: 90, y: 1425 }, { x: 825, y: 1425 }], 58);
      addPresetBusbar("BB-L2", "L2", "60x10 Cu", [{ x: 90, y: 1365 }, { x: 825, y: 1365 }], 48);
      addPresetBusbar("BB-L3", "L3", "60x10 Cu", [{ x: 90, y: 1305 }, { x: 825, y: 1305 }], 38);
      addPresetBusbar("DROP-L1", "L1", "40x10 Cu", [{ x: 110, y: 1555 }, { x: 110, y: 1425 }], 58);
      addPresetBusbar("DROP-L2", "L2", "40x10 Cu", [{ x: 155, y: 1555 }, { x: 155, y: 1365 }], 48);
      addPresetBusbar("DROP-L3", "L3", "40x10 Cu", [{ x: 200, y: 1555 }, { x: 200, y: 1305 }], 38);

      // DIN Rail 1 (y=1155)
      var cR1y = state.rails[0].y_mm;
      var cQf1 = addDirectPresetComp("QF1", "A9F74363", 80, cR1y - 42.5, state.rails[0].id);
      var cQf2 = addDirectPresetComp("QF2", "A9F74332", 148, cR1y - 42.5, state.rails[0].id);
      var cQf3 = addDirectPresetComp("QF3", "A9F74320", 216, cR1y - 42.5, state.rails[0].id);
      var cQf4 = addDirectPresetComp("QF4", "A9F74132", 286, cR1y - 42.5, state.rails[0].id);
      var cQf5 = addDirectPresetComp("QF5", "A9F74120", 316, cR1y - 42.5, state.rails[0].id);
      var cQf6 = addDirectPresetComp("QF6", "A9F74116", 346, cR1y - 42.5, state.rails[0].id);
      var cQrd = addDirectPresetComp("QRD1", "A9R41463", 385, cR1y - 45.5, state.rails[0].id);
      var cFu1 = addDirectPresetComp("FU1", "DF103V", 475, cR1y - 39.75, state.rails[0].id);

      // DIN Rail 2 (y=965)
      var cR2y = state.rails[1].y_mm;
      var cKm1 = addDirectPresetComp("KM1", "LC1D65A", 80, cR2y - 61, state.rails[1].id);
      var cKm2 = addDirectPresetComp("KM2", "LC1D32", 155, cR2y - 42.5, state.rails[1].id);
      var cFr1 = addDirectPresetComp("FR1", "LRD32", 215, cR2y - 33, state.rails[1].id);
      var cKm3 = addDirectPresetComp("KM3", "LC1D18", 275, cR2y - 38.5, state.rails[1].id);
      var cFr2 = addDirectPresetComp("FR2", "LRD14", 335, cR2y - 33, state.rails[1].id);
      var cKpr = addDirectPresetComp("KPR1", "RM22TR33", 400, cR2y - 45, state.rails[1].id);
      var cKa1 = addDirectPresetComp("KA1", "RXM4AB2BD", 442, cR2y - 39.5, state.rails[1].id);

      // EasyPact CVS 2024 Sub-Feeder Bank (y=330..630 clear zone with D1/D2 clearance)
      var qfCvs250 = addDirectPresetComp("QF_CVS250", "LV525333", 85, 400, null);
      var qfCvs160 = addDirectPresetComp("QF_CVS160", "LV516333", 225, 400, null);
      var qfCvs100 = addDirectPresetComp("QF_CVS100", "LV510337", 365, 400, null);
      var qfCvs100e = addDirectPresetComp("QF_CVS100E", "LV510553", 505, 400, null);
      var qfBs100 = addDirectPresetComp("QF_BS100", "LV510938", 645, 415, null);
      var qfBs63 = addDirectPresetComp("QF_BS63", "LV510936", 750, 415, null);

      // Terminal Rail 4 (y=165)
      var cR4y = state.rails[3].y_mm;
      var cXt1 = addDirectPresetComp("XT1", "NSYTRV352-3W", 90, cR4y - 30.1, state.rails[3].id);
      var cXt2 = addDirectPresetComp("XT2", "NSYTRV102-3W", 165, cR4y - 24, state.rails[3].id);
      var cXt3 = addDirectPresetComp("XT3", "NSYTRV42-4W", 225, cR4y - 24, state.rails[3].id);
      var cXt4 = addDirectPresetComp("XT4", "NSYTRV42-4W", 280, cR4y - 24, state.rails[3].id);
      var cPe1 = addDirectPresetComp("PE1", "NSYTRV42PE", 340, cR4y - 24, state.rails[3].id);

      // Duct-routed Coded Wires
      addWireInternal(qfMainC.uid, "LOAD-P1", pmC.uid, "LINE-P1", "L1", 2.5, "PM-L1", -1);
      addWireInternal(qfMainC.uid, "LOAD-P2", pmC.uid, "LINE-P2", "L2", 2.5, "PM-L2", 0);
      addWireInternal(qfSub400.uid, "LOAD-P1", qfCvs250.uid, "LINE-P1", "L1", 35, "CVS250-L1", -1);
      addWireInternal(qfSub400.uid, "LOAD-P2", qfCvs250.uid, "LINE-P2", "L2", 35, "CVS250-L2", 0);
      addWireInternal(qfSub400.uid, "LOAD-P3", qfCvs250.uid, "LINE-P3", "L3", 35, "CVS250-L3", 1);
      addWireInternal(qfCvs100.uid, "LOAD-P1", cKm1.uid, "LINE-P1", "L1", 16, "M1-L1", -1);
      addWireInternal(qfCvs100.uid, "LOAD-P2", cKm1.uid, "LINE-P2", "L2", 16, "M1-L2", 0);
      addWireInternal(qfCvs100.uid, "LOAD-P3", cKm1.uid, "LINE-P3", "L3", 16, "M1-L3", 1);
      addWireInternal(cQf2.uid, "LOAD-P1", cKm2.uid, "LINE-P1", "L1", 6, "M2-L1", -1);
      addWireInternal(cKm2.uid, "LOAD-P1", cFr1.uid, "LINE-P1", "L1", 6, "M2-T1", 0);
      addWireInternal(cFr1.uid, "LOAD-P1", cXt1.uid, "LINE-P1", "L1", 6, "U1", -1);
      addWireInternal(cFr1.uid, "LOAD-P2", cXt1.uid, "LINE-P2", "L2", 6, "V1", 0);
      addWireInternal(cFr1.uid, "LOAD-P3", cXt1.uid, "LINE-P3", "L3", 6, "W1", 1);
      addWireInternal(qfBs100.uid, "LOAD-P1", cXt2.uid, "LINE-P1", "L1", 10, "BS1-L1", -1);
      addWireInternal(cFu1.uid, "LOAD", psuC.uid, "LINE", "CTRL", 1.5, "101", 0);
      addWireInternal(psuC.uid, "LOAD", plcC.uid, "LINE", "CTRL", 1.5, "24V+", 1);
      addWireInternal(plcC.uid, "LOAD", cKa1.uid, "LINE", "CTRL", 1.0, "Q0.0", 2);
      addWireInternal(cKa1.uid, "LOAD", cKm3.uid, "LINE-P1", "CTRL", 1.0, "K-3", -2);
    } else if (presetName === "compact_nsx_630a") {
      state.panelName = "MDB-COMPACT-NSX-630A";
      state.enclosure = cloneJson(ROOT.Catalog.ENCLOSURES[4]); // Spacial SF 1000x2000x600
      buildChassisGeometry(state.enclosure);

      // Top Incoming Zone: NSX630F MicroLogic 5.3 A LCD + NSX400F ML 5.3 A LCD + Metering/PLC
      var nMain = addDirectPresetComp("QFMAIN", "LV432878", 85, 1538, null);
      var nSub400 = addDirectPresetComp("QF_NSX400", "LV432678", 265, 1538, null);
      var nPm = addDirectPresetComp("PM1", "METSEPM5350", 460, 1620, null);
      var nPsu = addDirectPresetComp("PSU1", "ABLS1A24050", 600, 1600, null);
      var nPlc = addDirectPresetComp("PLC1", "TM221CE24R", 680, 1620, null);

      // Main 630A Copper Busbars + 45mm Pitch Droppers to NSX630F
      addPresetBusbar("BB-L1", "L1", "60x10 Cu", [{ x: 90, y: 1425 }, { x: 825, y: 1425 }], 58);
      addPresetBusbar("BB-L2", "L2", "60x10 Cu", [{ x: 90, y: 1365 }, { x: 825, y: 1365 }], 48);
      addPresetBusbar("BB-L3", "L3", "60x10 Cu", [{ x: 90, y: 1305 }, { x: 825, y: 1305 }], 38);
      addPresetBusbar("DROP-L1", "L1", "40x10 Cu", [{ x: 110, y: 1555 }, { x: 110, y: 1425 }], 58);
      addPresetBusbar("DROP-L2", "L2", "40x10 Cu", [{ x: 155, y: 1555 }, { x: 155, y: 1365 }], 48);
      addPresetBusbar("DROP-L3", "L3", "40x10 Cu", [{ x: 200, y: 1555 }, { x: 200, y: 1305 }], 38);

      // DIN Rail 1 (y=1155): ComPact NSXm EverLink DIN-rail Feeders + Acti9 MCBs
      var nR1y = state.rails[0].y_mm;
      var nXm1 = addDirectPresetComp("QF_XM160", "LV426309", 80, nR1y - 68.5, state.rails[0].id);
      var nXmV = addDirectPresetComp("QFV_XM100", "LV426722", 180, nR1y - 72.0, state.rails[0].id);
      var nXm2 = addDirectPresetComp("QF_XM63", "LV426305", 308, nR1y - 68.5, state.rails[0].id);
      var nXmNa = addDirectPresetComp("QS_XM100", "LV426601", 408, nR1y - 68.5, state.rails[0].id);
      var nQf1 = addDirectPresetComp("QF1", "A9F74332", 520, nR1y - 42.5, state.rails[0].id);
      var nQf2 = addDirectPresetComp("QF2", "A9F74120", 590, nR1y - 42.5, state.rails[0].id);

      // DIN Rail 2 (y=965): Control / Motor Starters
      var nR2y = state.rails[1].y_mm;
      var nKm1 = addDirectPresetComp("KM1", "LC1D65A", 80, nR2y - 61, state.rails[1].id);
      var nKm2 = addDirectPresetComp("KM2", "LC1D32", 155, nR2y - 42.5, state.rails[1].id);
      var nFr1 = addDirectPresetComp("FR1", "LRD32", 215, nR2y - 33, state.rails[1].id);
      var nKpr = addDirectPresetComp("KPR1", "RM22TR33", 295, nR2y - 45, state.rails[1].id);
      var nKa1 = addDirectPresetComp("KA1", "RXM4AB2BD", 340, nR2y - 39.5, state.rails[1].id);

      // ComPact NSX Sub-Feeder Backplate Bank (y=400 clear zone with D1/D2 clearance)
      var nNsx250V = addDirectPresetComp("QFV_NSX250", "LV433832", 85, 400, null);
      var nNsx250L = addDirectPresetComp("QF_NSX250", "LV431860", 225, 400, null);
      var nNsx160 = addDirectPresetComp("QF_NSX160", "LV430770", 365, 400, null);
      var nNsx100L = addDirectPresetComp("QF_NSX100", "LV429880", 505, 400, null);

      // Terminal Rail 4 (y=165)
      var nR4y = state.rails[3].y_mm;
      var nXt1 = addDirectPresetComp("XT1", "NSYTRV352-3W", 90, nR4y - 30.1, state.rails[3].id);
      var nXt2 = addDirectPresetComp("XT2", "NSYTRV102-3W", 165, nR4y - 24, state.rails[3].id);
      var nPe1 = addDirectPresetComp("PE1", "NSYTRV42PE", 230, nR4y - 24, state.rails[3].id);

      addWireInternal(nMain.uid, "LOAD-P1", nPm.uid, "LINE-P1", "L1", 2.5, "PM-L1", -1);
      addWireInternal(nMain.uid, "LOAD-P2", nPm.uid, "LINE-P2", "L2", 2.5, "PM-L2", 0);
      addWireInternal(nSub400.uid, "LOAD-P1", nNsx250V.uid, "LINE-P1", "L1", 35, "N250-L1", -1);
      addWireInternal(nSub400.uid, "LOAD-P2", nNsx250V.uid, "LINE-P2", "L2", 35, "N250-L2", 0);
      addWireInternal(nSub400.uid, "LOAD-P3", nNsx250V.uid, "LINE-P3", "L3", 35, "N250-L3", 1);
      addWireInternal(nXm1.uid, "LOAD-P1", nKm1.uid, "LINE-P1", "L1", 16, "M1-L1", -1);
      addWireInternal(nXm1.uid, "LOAD-P2", nKm1.uid, "LINE-P2", "L2", 16, "M1-L2", 0);
      addWireInternal(nXm1.uid, "LOAD-P3", nKm1.uid, "LINE-P3", "L3", 16, "M1-L3", 1);
      addWireInternal(nXm2.uid, "LOAD-P1", nXt1.uid, "LINE-P1", "L1", 10, "XM2-L1", -1);
      addWireInternal(nQf1.uid, "LOAD-P1", nKm2.uid, "LINE-P1", "L1", 6, "M2-L1", -1);
      addWireInternal(nKm2.uid, "LOAD-P1", nFr1.uid, "LINE-P1", "L1", 6, "M2-T1", 0);
      addWireInternal(nPsu.uid, "LOAD", nPlc.uid, "LINE", "CTRL", 1.5, "24V+", 1);
      addWireInternal(nPlc.uid, "LOAD", nKa1.uid, "LINE", "CTRL", 1.0, "Q0.0", 2);
    } else if (presetName === "smdb_250a") {
      state.panelName = "SMDB-SCH-250A";
      state.enclosure = cloneJson(ROOT.Catalog.ENCLOSURES[2]); // Spacial CRN 800x1000x300
      buildChassisGeometry(state.enclosure);

      var qfM = addDirectPresetComp("QFMAIN", "LV431630", 85, 662, null);
      var pm = addDirectPresetComp("PM1", "METSEPM5350", 230, 680, null);
      var psu = addDirectPresetComp("PSU1", "ABLS1A24050", 365, 665, null);

      addPresetBusbar("BB-L1", "L1", "30x5 Cu", [{ x: 100, y: 586 }, { x: 615, y: 586 }], 52);
      addPresetBusbar("BB-L2", "L2", "30x5 Cu", [{ x: 100, y: 553 }, { x: 615, y: 553 }], 44);
      addPresetBusbar("BB-L3", "L3", "30x5 Cu", [{ x: 100, y: 520 }, { x: 615, y: 520 }], 36);

      var r1Y = state.rails[0].y_mm;
      var q1 = addDirectPresetComp("QF1", "A9F74332", 80, r1Y - 42.5, state.rails[0].id);
      var q2 = addDirectPresetComp("QF2", "A9F74320", 150, r1Y - 42.5, state.rails[0].id);
      var rccb = addDirectPresetComp("QRD1", "A9R41463", 225, r1Y - 45.5, state.rails[0].id);
      var m1 = addDirectPresetComp("QF3", "A9F74116", 315, r1Y - 42.5, state.rails[0].id);
      var m2 = addDirectPresetComp("QF4", "A9F74116", 342, r1Y - 42.5, state.rails[0].id);
      var fu1 = addDirectPresetComp("FU1", "A9N15656", 385, r1Y - 40.5, state.rails[0].id);

      var r2Y = state.rails[1].y_mm;
      var ka1 = addDirectPresetComp("KPR1", "RM22TR33", 85, r2Y - 45, state.rails[1].id);
      var rly = addDirectPresetComp("KA1", "RXM4AB2BD", 130, r2Y - 39.5, state.rails[1].id);

      var r3Y = state.rails[2].y_mm;
      var xt1 = addDirectPresetComp("XT1", "NSYTRV102-3W", 90, r3Y - 24, state.rails[2].id);
      var xt2 = addDirectPresetComp("XT2", "NSYTRV42-4W", 150, r3Y - 24, state.rails[2].id);
      var pe1 = addDirectPresetComp("PE1", "NSYTRV42PE", 205, r3Y - 24, state.rails[2].id);

      addWireInternal(qfM.uid, "LOAD-P1", pm.uid, "LINE-P1", "L1", 2.5, "PM-V1", -1);
      addWireInternal(qfM.uid, "LOAD-P2", pm.uid, "LINE-P2", "L2", 2.5, "PM-V2", 0);
      addWireInternal(q1.uid, "LOAD-P1", xt1.uid, "LINE-P1", "L1", 6, "F1-L1", -1);
      addWireInternal(q1.uid, "LOAD-P2", xt1.uid, "LINE-P2", "L2", 6, "F1-L2", 0);
      addWireInternal(q1.uid, "LOAD-P3", xt1.uid, "LINE-P3", "L3", 6, "F1-L3", 1);
      addWireInternal(rccb.uid, "LOAD-P1", m1.uid, "LINE", "L1", 4, "L1-01", -1);
      addWireInternal(m1.uid, "LOAD", xt2.uid, "LINE-P1", "L1", 2.5, "C1-01", 0);
      addWireInternal(m2.uid, "LOAD", xt2.uid, "LINE-P2", "L2", 2.5, "C2-01", 1);
      addWireInternal(psu.uid, "LOAD", rly.uid, "LINE", "CTRL", 1.5, "DC24+", 2);
    } else if (presetName === "blank_600x800") {
      state.panelName = "PANEL-NEW-01";
      state.enclosure = cloneJson(ROOT.Catalog.ENCLOSURES[1]); // Spacial CRN 600x800x250
      buildChassisGeometry(state.enclosure);
    } else {
      // Default: Full Schneider MCC 400A
      state.panelName = "MCC-SCH-400A";
      state.enclosure = cloneJson(ROOT.Catalog.ENCLOSURES[3]); // Spacial SF 800x2000x600
      buildChassisGeometry(state.enclosure);

      // Top Incoming Zone (y = 1530..1805)
      var qfMain = addDirectPresetComp("QFMAIN", "LV432693", 80, 1540, null);
      var pm5350 = addDirectPresetComp("PM1", "METSEPM5350", 285, 1625, null);
      var psu24 = addDirectPresetComp("PSU1", "ABLS1A24050", 430, 1605, null);
      var plc1 = addDirectPresetComp("PLC1", "TM221CE24R", 495, 1620, null);

      // Main Copper Busbar Chamber (y = 1280..1470) + Droppers to QFMAIN
      addPresetBusbar("BB-L1", "L1", "50x10 Cu", [{ x: 95, y: 1425 }, { x: 625, y: 1425 }], 58);
      addPresetBusbar("BB-L2", "L2", "50x10 Cu", [{ x: 95, y: 1365 }, { x: 625, y: 1365 }], 48);
      addPresetBusbar("BB-L3", "L3", "50x10 Cu", [{ x: 95, y: 1305 }, { x: 625, y: 1305 }], 38);
      addPresetBusbar("DROP-L1", "L1", "30x5 Cu", [{ x: 112, y: 1555 }, { x: 112, y: 1425 }], 58);
      addPresetBusbar("DROP-L2", "L2", "30x5 Cu", [{ x: 150, y: 1555 }, { x: 150, y: 1365 }], 48);
      addPresetBusbar("DROP-L3", "L3", "30x5 Cu", [{ x: 188, y: 1555 }, { x: 188, y: 1305 }], 38);
      addPresetBusbar("RISER-L1", "L1", "25x5 Cu", [{ x: 560, y: 1425 }, { x: 560, y: 1295 }, { x: 615, y: 1295 }], 58);

      // DIN Rail 1 (y=1155)
      var r1y = state.rails[0].y_mm;
      var qf1 = addDirectPresetComp("QF1", "A9F74332", 80, r1y - 42.5, state.rails[0].id);
      var qf2 = addDirectPresetComp("QF2", "A9F74320", 150, r1y - 42.5, state.rails[0].id);
      var qf3 = addDirectPresetComp("QF3", "A9F74116", 220, r1y - 42.5, state.rails[0].id);
      var qf4 = addDirectPresetComp("QF4", "A9F74120", 252, r1y - 42.5, state.rails[0].id);
      var qrd1 = addDirectPresetComp("QRD1", "A9R41463", 288, r1y - 45.5, state.rails[0].id);
      var fu1 = addDirectPresetComp("FU1", "DF103V", 380, r1y - 39.75, state.rails[0].id);
      var fu2 = addDirectPresetComp("FU2", "A9N15636", 450, r1y - 40.5, state.rails[0].id);
      var gv1 = addDirectPresetComp("GV1", "GV2ME14", 490, r1y - 44.5, state.rails[0].id);
      var gv2 = addDirectPresetComp("GV2", "GV2ME20", 555, r1y - 44.5, state.rails[0].id);

      // DIN Rail 2 (y=965)
      var r2y = state.rails[1].y_mm;
      var km1 = addDirectPresetComp("KM1", "LC1D32", 80, r2y - 42.5, state.rails[1].id);
      var ol1 = addDirectPresetComp("FR1", "LRD32", 140, r2y - 33, state.rails[1].id);
      var km2 = addDirectPresetComp("KM2", "LC1D18", 205, r2y - 38.5, state.rails[1].id);
      var ol2 = addDirectPresetComp("FR2", "LRD14", 265, r2y - 33, state.rails[1].id);
      var km3 = addDirectPresetComp("KM3", "LC1D09", 330, r2y - 38.5, state.rails[1].id);
      var kpr1 = addDirectPresetComp("KPR1", "RM22TR33", 400, r2y - 45, state.rails[1].id);
      var ka1 = addDirectPresetComp("KA1", "RXM4AB2BD", 445, r2y - 39.5, state.rails[1].id);

      // Power & VFD Zone (y=335..625)
      var qfSub1 = addDirectPresetComp("QF5", "LV429630", 80, 420, null);
      var qfSub2 = addDirectPresetComp("QF6", "LV510337", 215, 420, null);
      var vfd1 = addDirectPresetComp("VFD1", "ATV320U22N4C", 355, 430, null);
      var vfd2 = addDirectPresetComp("VFD2", "ATV320U22N4C", 495, 430, null);

      // Terminal Rail 4 (y=165)
      var r4y = state.rails[3].y_mm;
      var xt1 = addDirectPresetComp("XT1", "NSYTRV352-3W", 90, r4y - 30.1, state.rails[3].id);
      var xt2 = addDirectPresetComp("XT2", "NSYTRV102-3W", 165, r4y - 24, state.rails[3].id);
      var xt3 = addDirectPresetComp("XT3", "NSYTRV42-4W", 225, r4y - 24, state.rails[3].id);
      var xt4 = addDirectPresetComp("XT4", "NSYTRV42-4W", 280, r4y - 24, state.rails[3].id);
      var pe1 = addDirectPresetComp("PE1", "NSYTRV42PE", 340, r4y - 24, state.rails[3].id);

      // Duct-routed & Ferrule-coded Power + Control Wires
      addWireInternal(qfMain.uid, "LOAD-P1", pm5350.uid, "LINE-P1", "L1", 2.5, "PM-L1", -1);
      addWireInternal(qfMain.uid, "LOAD-P2", pm5350.uid, "LINE-P2", "L2", 2.5, "PM-L2", 0);
      addWireInternal(qf1.uid, "LOAD-P1", km1.uid, "LINE-P1", "L1", 6, "M1-L1", -1);
      addWireInternal(qf1.uid, "LOAD-P2", km1.uid, "LINE-P2", "L2", 6, "M1-L2", 0);
      addWireInternal(qf1.uid, "LOAD-P3", km1.uid, "LINE-P3", "L3", 6, "M1-L3", 1);
      addWireInternal(km1.uid, "LOAD-P1", ol1.uid, "LINE-P1", "L1", 6, "M1-T1", -1);
      addWireInternal(ol1.uid, "LOAD-P1", xt1.uid, "LINE-P1", "L1", 6, "U1", -1);
      addWireInternal(ol1.uid, "LOAD-P2", xt1.uid, "LINE-P2", "L2", 6, "V1", 0);
      addWireInternal(ol1.uid, "LOAD-P3", xt1.uid, "LINE-P3", "L3", 6, "W1", 1);

      addWireInternal(gv1.uid, "LOAD-P1", km2.uid, "LINE-P1", "L1", 4, "M2-L1", -1);
      addWireInternal(gv1.uid, "LOAD-P2", km2.uid, "LINE-P2", "L2", 4, "M2-L2", 0);
      addWireInternal(km2.uid, "LOAD-P1", ol2.uid, "LINE-P1", "L1", 4, "M2-T1", 1);
      addWireInternal(ol2.uid, "LOAD-P1", xt2.uid, "LINE-P1", "L1", 4, "U2", -1);

      addWireInternal(qfSub1.uid, "LOAD-P1", vfd1.uid, "LINE-P1", "L1", 4, "VFD1-L1", -1);
      addWireInternal(qfSub1.uid, "LOAD-P2", vfd1.uid, "LINE-P2", "L2", 4, "VFD1-L2", 0);
      addWireInternal(qfSub1.uid, "LOAD-P3", vfd1.uid, "LINE-P3", "L3", 4, "VFD1-L3", 1);
      addWireInternal(vfd1.uid, "LOAD-P1", xt3.uid, "LINE-P1", "L1", 4, "VFD1-U", -1);

      addWireInternal(fu2.uid, "LOAD", psu24.uid, "LINE", "CTRL", 1.5, "101", 0);
      addWireInternal(psu24.uid, "LOAD", plc1.uid, "LINE", "CTRL", 1.5, "24V+", 1);
      addWireInternal(plc1.uid, "LOAD", ka1.uid, "LINE", "CTRL", 1.0, "Q0.0", 2);
      addWireInternal(ka1.uid, "LOAD", km3.uid, "LINE-P1", "CTRL", 1.0, "K-3", -2);
    }

    emitChange("load_preset");
  }

  function newBlankPanel() {
    pushUndoSnapshot();
    state.panelName = "PANEL-NEW-01";
    if (!state.enclosure) {
      state.enclosure = cloneJson(ROOT.Catalog.ENCLOSURES[4]);
    }
    buildChassisGeometry(state.enclosure);
    state.components = [];
    state.busbars = [];
    state.wires = [];
    state.selection = null;
    state.traceResult = null;
    emitChange("new_panel");
    return state;
  }

  function addDirectPresetComp(tag, partNumber, x_mm, y_mm, railId, mountPlaneOpt) {
    var spec = ROOT.Catalog.findComponent(partNumber);
    var mPlane = mountPlaneOpt || (isInnerDoorDefaultSpec(spec) ? "inner_door" : "plate");
    var item = {
      uid: nextUid("cmp"),
      tag: tag,
      part_number: partNumber,
      x_mm: x_mm,
      y_mm: y_mm,
      z_mm: spec && spec.din_rail ? 22 : 12,
      mount_plane: mPlane,
      rail_id: mPlane === "inner_door" ? null : (railId || null),
      notes: ""
    };
    item.z_mm = getEffectiveCompZ(item, spec);
    state.components.push(item);
    return item;
  }

  function addPresetBusbar(tag, phase, specText, pts, zMm) {
    var std = ROOT.Catalog.matchStandardBusbar(specText);
    var bb = {
      uid: nextUid("bb"),
      tag: tag,
      phase: phase,
      spec_label: std.spec,
      width_mm: std.width_mm,
      thickness_mm: std.thickness_mm,
      runs: std.runs,
      ampacity_a: std.ampacity_a,
      points: pts,
      z_mm: zMm || 48,
      is_comb: false
    };
    state.busbars.push(bb);
    return bb;
  }

  function splitCsvLine(line, delim) {
    var res = [];
    var cur = "";
    var inQ = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line.charAt(i);
      if (ch === '"') {
        if (inQ && line.charAt(i + 1) === '"') { cur += '"'; i++; }
        else inQ = !inQ;
      } else if (ch === delim && !inQ) {
        res.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    res.push(cur.trim());
    return res;
  }

  function importCatalogFromCsv(csvText) {
    if (!csvText || !String(csvText).trim()) return { added: 0, error: "Empty CSV" };
    var lines = String(csvText).replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n").filter(function (l) { return l.trim().length > 0; });
    if (lines.length < 2) return { added: 0, error: "CSV must have header + at least 1 row" };

    var first = lines[0];
    var delim = (first.split(";").length > first.split(",").length) ? ";" : ((first.split("\t").length > first.split(",").length) ? "\t" : ",");
    var headers = splitCsvLine(first, delim).map(function (h) { return h.toLowerCase().replace(/[^a-z0-9_]/g, "_"); });

    var count = 0;
    for (var i = 1; i < lines.length; i++) {
      var cols = splitCsvLine(lines[i], delim);
      if (cols.length < 2) continue;
      var row = {};
      for (var c = 0; c < headers.length && c < cols.length; c++) {
        row[headers[c]] = cols[c];
      }
      var pn = row.part_number || row.catalog || row.model || row.ref || cols[0];
      if (!pn) continue;
      ROOT.Catalog.addOrUpdateCustomComponent({
        part_number: pn,
        manufacturer: row.manufacturer || row.brand || "Schneider Electric",
        series: row.series || row.description || pn,
        category: row.category || row.type || "mcb",
        poles: row.poles || 3,
        rated_amps: row.rated_amps || row.amps || row.in || 32,
        icu_ka: row.icu_ka || row.icu || 10,
        width_mm: row.width_mm || row.w || row.width || 54,
        height_mm: row.height_mm || row.h || row.height || 85,
        depth_mm: row.depth_mm || row.d || row.depth || 78,
        din_rail: row.din_rail,
        heat_loss_watts: row.heat_loss_watts || row.watts || 4,
        datasheet_url: row.datasheet_url || row.datasheet || ""
      });
      count++;
    }
    emitChange("catalog_imported");
    return { added: count, error: null };
  }

  function importCatalogFromJson(jsonText) {
    try {
      var parsed = JSON.parse(jsonText);
      var count = 0;
      if (parsed && Array.isArray(parsed.custom_catalog)) {
        for (var j = 0; j < parsed.custom_catalog.length; j++) {
          if (ROOT.Catalog.addOrUpdateCustomComponent(parsed.custom_catalog[j])) count++;
        }
      }
      var arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.components) ? parsed.components : []);
      for (var i = 0; i < arr.length; i++) {
        if (arr[i] && arr[i].part_number && ROOT.Catalog.addOrUpdateCustomComponent(arr[i])) count++;
      }
      emitChange("catalog_imported");
      return { added: count, error: null };
    } catch (e) {
      return { added: 0, error: e.message || "Invalid JSON" };
    }
  }

  function exportProjectJson() {
    var snap = createSnapshot();
    snap.format = "schneider-panel-studio-3d-project";
    snap.version = 2;
    snap.savedAt = new Date().toISOString();
    var usedInline = [];
    var seenParts = {};
    for (var i = 0; i < snap.components.length; i++) {
      var c = snap.components[i];
      if (!seenParts[c.part_number]) {
        seenParts[c.part_number] = true;
        var sp = getCompSpec(c);
        if (sp && (sp.custom_image_data_url || sp.custom_mesh)) usedInline.push(cloneJson(sp));
      }
    }
    if (usedInline.length > 0) snap.customSpecs = usedInline;
    return snap;
  }

  function importProjectJson(rawOrObj) {
    var cleanRaw = (typeof rawOrObj === "string") ? rawOrObj.replace(/^\uFEFF/, "").trim() : rawOrObj;
    var data = (typeof cleanRaw === "string") ? JSON.parse(cleanRaw) : cloneJson(cleanRaw);
    if (data && typeof data === "object" && !Array.isArray(data) && !data.enclosure && !Array.isArray(data.components)) {
      data = data.project || data.state || data.snapshot || data.panel || data.data || data;
    }
    if (data && typeof data === "object" && Array.isArray(data.enclosures) && !data.enclosure && Array.isArray(data.components)) {
      throw new Error("هذا ملف مكتبة مكونات (Catalog JSON) وليس ملف مشروع لوحة محفوظ (.sps3d.json). لاستيراده استخدم زر (+ استيراد / موديول)، أو اختر النموذج من قائمة (نموذج جاهز) بالأعلى.");
    }
    if (data && typeof data === "object" && typeof data.enclosure === "string" && ROOT.Catalog && ROOT.Catalog.ENCLOSURES) {
      var encByStr = ROOT.Catalog.ENCLOSURES.filter(function (e) { return e.part_number === data.enclosure; })[0];
      if (encByStr) data.enclosure = cloneJson(encByStr);
    }
    if (!data || typeof data !== "object" || !data.enclosure || !Array.isArray(data.components)) {
      throw new Error("ملف المشروع غير صالح أو لا يحتوي على بيانات لوحة Schneider Panel Studio 3D (استخدم ملف .sps3d.json من زر حفظ مشروع أو ملف *_aiengpanel.json).");
    }
    pushUndoSnapshot();
    var catalogExtras = Array.isArray(data.customSpecs) ? data.customSpecs : (Array.isArray(data.custom_catalog) ? data.custom_catalog : []);
    if (catalogExtras.length > 0 && ROOT.Catalog && ROOT.Catalog.addOrUpdateCustomComponent) {
      for (var cs = 0; cs < catalogExtras.length; cs++) {
        try { ROOT.Catalog.addOrUpdateCustomComponent(catalogExtras[cs]); } catch (e) {}
      }
    }
    var resolvedEnc = cloneJson(data.enclosure);
    if (resolvedEnc.part_number && ROOT.Catalog && ROOT.Catalog.ENCLOSURES) {
      var catEnc = ROOT.Catalog.ENCLOSURES.filter(function (e) { return e.part_number === resolvedEnc.part_number; })[0];
      if (catEnc) {
        resolvedEnc = Object.assign(cloneJson(catEnc), resolvedEnc);
      }
    }
    var normComps = [];
    var tagToUid = {};
    for (var ci = 0; ci < data.components.length; ci++) {
      var srcC = cloneJson(data.components[ci]);
      if (!srcC || typeof srcC !== "object") continue;
      if (!srcC.uid) srcC.uid = nextUid("cmp");
      if (srcC.part_number && ROOT.Catalog && !ROOT.Catalog.findComponent(srcC.part_number) && ROOT.Catalog.addOrUpdateCustomComponent && (srcC.width_mm || srcC.height_mm)) {
        try {
          ROOT.Catalog.addOrUpdateCustomComponent({
            part_number: srcC.part_number,
            manufacturer: srcC.manufacturer || "Schneider Electric",
            series: srcC.series || "Imported",
            category: srcC.category || "mcb",
            poles: srcC.poles || 3,
            rated_amps: srcC.rated_amps || 32,
            width_mm: srcC.width_mm || 54,
            height_mm: srcC.height_mm || 85,
            depth_mm: srcC.depth_mm || 78,
            din_rail: srcC.din_rail !== false
          });
        } catch (e) {}
      }
      if (!srcC.mount_plane) {
        var encD = resolvedEnc.depth_mm || 600;
        if (typeof srcC.z_mm === "number" && srcC.z_mm >= encD - 110) srcC.mount_plane = "outer_door";
        else srcC.mount_plane = "plate";
      }
      if (srcC.tag) tagToUid[srcC.tag] = srcC.uid;
      normComps.push(srcC);
    }
    var normBars = [];
    var srcBars = Array.isArray(data.busbars) ? data.busbars : [];
    for (var bi = 0; bi < srcBars.length; bi++) {
      var sb = cloneJson(srcBars[bi]);
      if (!sb || typeof sb !== "object") continue;
      if (!sb.uid) sb.uid = nextUid("bb");
      if (!sb.spec_label && sb.spec) sb.spec_label = sb.spec;
      if (!Array.isArray(sb.points) && Array.isArray(sb.points_mm)) sb.points = sb.points_mm;
      if (!Array.isArray(sb.points)) sb.points = [];
      if (typeof sb.z_mm !== "number") sb.z_mm = (sb.points[0] && typeof sb.points[0].z === "number") ? sb.points[0].z : 48;
      if (typeof sb.is_comb !== "boolean") sb.is_comb = false;
      normBars.push(sb);
    }
    var normWires = [];
    var srcWires = Array.isArray(data.wires) ? data.wires : [];
    for (var wi = 0; wi < srcWires.length; wi++) {
      var sw = cloneJson(srcWires[wi]);
      if (!sw || typeof sw !== "object") continue;
      if (!sw.uid) sw.uid = nextUid("wr");
      if (!sw.code && sw.ferrule_code) sw.code = sw.ferrule_code;
      if (!sw.from_uid && sw.from_tag && tagToUid[sw.from_tag]) sw.from_uid = tagToUid[sw.from_tag];
      if (!sw.to_uid && sw.to_tag && tagToUid[sw.to_tag]) sw.to_uid = tagToUid[sw.to_tag];
      if (!sw.from_term && sw.from_terminal) sw.from_term = sw.from_terminal;
      if (!sw.to_term && sw.to_terminal) sw.to_term = sw.to_terminal;
      if (!Array.isArray(sw.route_pts) && Array.isArray(sw.route_pts_mm)) sw.route_pts = sw.route_pts_mm;
      var phKey = String(sw.phase || "L1").toUpperCase();
      if (!sw.color_hex) sw.color_hex = PHASE_COLORS[phKey] || "#F97316";
      normWires.push(sw);
    }
    var snap = {
      panelName: data.panelName || data.panel_name || "LOADED-PANEL",
      codingScheme: data.codingScheme || "IEC",
      numericStart: data.numericStart || 100,
      enclosure: resolvedEnc,
      plate: data.plate || { width_mm: Math.max(280, (resolvedEnc.width_mm || 800) - 80), height_mm: Math.max(360, (resolvedEnc.height_mm || 1000) - 120), offset_x_mm: 40, offset_y_mm: 60 },
      rails: Array.isArray(data.rails) ? data.rails : [],
      ducts: Array.isArray(data.ducts) ? data.ducts : [],
      components: normComps,
      busbars: normBars,
      wires: normWires,
      layers: data.layers || cloneJson(state.layers),
      enclosureFaces: data.enclosureFaces,
      environment: data.environment,
      defaultMountMode: data.defaultMountMode || "auto"
    };
    if (!snap.rails.length && !snap.ducts.length) {
      buildChassisGeometry(snap.enclosure);
      snap.plate = cloneJson(state.plate);
      snap.rails = cloneJson(state.rails);
      snap.ducts = cloneJson(state.ducts);
    }
    var maxIdNum = _uidSeq;
    [snap.components, snap.busbars, snap.wires].forEach(function (list) {
      for (var i = 0; i < list.length; i++) {
        var m = String((list[i] && list[i].uid) || "").match(/_(\d+)$/);
        if (m) maxIdNum = Math.max(maxIdNum, parseInt(m[1], 10) + 1);
      }
    });
    _uidSeq = maxIdNum;
    restoreSnapshot(snap);
    return state;
  }

  var FE_MN_AUDIT_FINDINGS = [
    {
      id: "ERR-1",
      sheets: "صفحة 7 مقابل 19 و20",
      severity: "خطأ حرج",
      title: "ترحيل حمايات الأوفرلود والقواطع لخلاطات ومضخات الكيماويات",
      oldDesign: "كويل K5 (Mixer Slow) واخد حماية O.L3 و SK3 بتوع البلاور! وكويل K6 على O.L4/SK4، وK7..K9 على O.L5..O.L7.",
      newDesign: "تصحيح الربط 1:1 بحيث كل محرك يأخذ حمايته الفعلية (K5←SK5، K6←SK6، K7..K9←SK7..SK9) باستخدام GV2ME Type-2.",
      highlightTag: "SK5"
    },
    {
      id: "ERR-2",
      sheets: "صفحات 9، 10، 11، 12",
      severity: "خطأ ربط لمبات",
      title: "تضارب لمبات البيان (ON / OFF / TRIP) على باب اللوحة",
      oldDesign: "لمبات Mixer Slow واخدة K3/SK3، وBlower واخد K8/K9، ومضخات Dosing واخدة K5/K6/K7، وMixer KMnO4 Trip واخد SK3 و K3 و R4!",
      newDesign: "مطابقة كل لمبة ON و TRIP مباشرة بالكونتاكتور وقاطع الـ MPCB الصحيح لها (K3/SK3 للبلاور، K5..K12 للخلاطات والجرعات).",
      highlightTag: "K3"
    },
    {
      id: "ERR-3",
      sheets: "صفحة 13 و14 مقابل 20 و21",
      severity: "خطأ تشغيل خطير",
      title: "مروحة برج التبريد ومضخات الخزان 2 و3 مربوطين على معدات خطأ",
      oldDesign: "مروحة برج التبريد K15 تشتغل مع خلاطات الشبة/البرمنجنات K11/K12 بدل مضخات البرج! وTank 3 (K16/17) واخدة SK13/SK14 بتوع برج التبريد.",
      newDesign: "ربط مروحة برج التبريد K15 بمضخات برج التبريد (K13/K14)، وفصل حمايات Tank 3 (SK16/SK17) عن Cooling Tower.",
      highlightTag: "K15"
    },
    {
      id: "ERR-4",
      sheets: "صفحة 4",
      severity: "خطر صعق كهربائي",
      title: "توصيل عوامات خزانات المياه بجهد 220V AC مباشر",
      oldDesign: "Float Switch 1, 2, 3 داخل الآبار والخزانات متوصلة مباشرة بفازة 220V (F7, F8, F9 -> L1).",
      newDesign: "إضافة باور سبلاي عزل آمن 24VDC (PSU-24V) وروزتة XT-FLT-24V لعزل العوامات بجهد أمان منخفض مع ريلاهات R2/R3/R4.",
      highlightTag: "PSU-24V"
    },
    {
      id: "ERR-5",
      sheets: "صفحة 3 و1",
      severity: "فصل متكرر",
      title: "الفاز سيكونس يفصل الـ Shunt Trip للقاطع الرئيسي Q1",
      oldDesign: "عند أي هبوط في الفازات يسقط K20 فيشغّل SHUNT OPEN ويفصل MCCB 100A نهائيًا، كما أن F6 مكرر على الشيت 2 و3.",
      newDesign: "حصر فصل K20 في دائرة الكنترول فقط مع سرينة الإنذار، وحصر SHUNT OPEN للطوارئ E-Stop عند اللزوم.",
      highlightTag: "Q1"
    },
    {
      id: "ERR-6",
      sheets: "صفحات 1..18",
      severity: "توفير مساحة 65%",
      title: "استخدام 86 قاطع 1P وتكرار F17/F18/F48/F49 + ازدواجية SK و O.L",
      oldDesign: "86 قاطع MCB للمبات LED فقط (1.55 متر DIN!) مع تكرار أسماء القواطع، وتركيب O.L خارجي رغم وجود MPCB.",
      newDesign: "تجميع قواطع الكنترول في 12 قاطعاً مرتباً فقط مع ترقيم نظيف، واعتماد بوادئ Type-2 (GV2ME + LC1E) + بلوك توزيع Linergy DS 250A بمقاس 800×2000×400.",
      highlightTag: "DIST-MAIN"
    }
  ];

  loadPreset("fe_mn_water_plant");

  ROOT.State = {
    get: function () { return state; },
    PHASE_COLORS: PHASE_COLORS,
    subscribe: subscribe,
    emitChange: emitChange,
    getCompSpec: getCompSpec,
    getInnerDoorZ: getInnerDoorZ,
    getOuterDoorZ: getOuterDoorZ,
    getEffectiveCompZ: getEffectiveCompZ,
    getInnerDoorCutouts: getInnerDoorCutouts,
    findCompByUid: findCompByUid,
    findBusbarByUid: findBusbarByUid,
    findWireByUid: findWireByUid,
    findRailById: findRailById,
    findDuctById: findDuctById,
    undo: undo,
    redo: redo,
    canUndo: function () { return undoStack.length > 0; },
    canRedo: function () { return redoStack.length > 0; },
    getUndoCount: function () { return undoStack.length; },
    getRedoCount: function () { return redoStack.length; },
    getDefaultMountMode: function () { return state.defaultMountMode || "auto"; },
    setDefaultMountMode: function (mode) {
      if (mode === "auto" || mode === "din" || mode === "plate_direct" || mode === "deadfront_flush") {
        state.defaultMountMode = mode;
        emitChange("default_mount_mode");
      }
    },
    applyMountModeToAllBreakers: applyMountModeToAllBreakers,
    computeCableAndCopperBom: computeCableAndCopperBom,
    getEffectiveMountMode: getEffectiveMountMode,
    isComponentVisibleInLayers: isComponentVisibleInLayers,
    setEnvironment: setEnvironment,
    getComponentMountingHolesPlate: getComponentMountingHolesPlate,
    detectSafetyClearanceViolations: detectSafetyClearanceViolations,
    addComponent: addComponent,
    moveComponent: moveComponent,
    snapComponentToNearestRail: snapComponentToNearestRail,
    snapComponentPosition: snapComponentPosition,
    updateComponentProperties: updateComponentProperties,
    duplicateComponent: duplicateComponent,
    deleteSelected: deleteSelected,
    addBusbar: addBusbar,
    resizeBusbarStandard: resizeBusbarStandard,
    addOrToggle90Bend: addOrToggle90Bend,
    moveBusbarVertex: moveBusbarVertex,
    moveBusbar: moveBusbar,
    rotateBusbar90: rotateBusbar90,
    updateBusbarProperties: updateBusbarProperties,
    addDinRail: addDinRail,
    moveDinRail: moveDinRail,
    updateDinRailProperties: updateDinRailProperties,
    addCableDuct: addCableDuct,
    moveCableDuct: moveCableDuct,
    rotateCableDuct90: rotateCableDuct90,
    updateCableDuctProperties: updateCableDuctProperties,
    routeWire: routeWire,
    routeThreePhaseBundle: routeThreePhaseBundle,
    recodeAllWires: recodeAllWires,
    updateWireProperties: updateWireProperties,
    moveWireWaypoint: moveWireWaypoint,
    addWireWaypoint: addWireWaypoint,
    resetWireRoute: resetWireRoute,
    reverseWireDirection: reverseWireDirection,
    reconnectWireEndpoint: reconnectWireEndpoint,
    getTerminalCoords3D: getTerminalCoords3D,
    traceSelection: traceSelection,
    autoOrganizePanel: autoOrganizePanel,
    changeEnclosure: changeEnclosure,
    detectCollisions: detectCollisions,
    computeThermalAndStats: computeThermalAndStats,
    loadPreset: loadPreset,
    newBlankPanel: newBlankPanel,
    exportProjectJson: exportProjectJson,
    importProjectJson: importProjectJson,
    getFeMnAuditFindings: function () { return cloneJson(FE_MN_AUDIT_FINDINGS); },
    importCatalogFromCsv: importCatalogFromCsv,
    importCatalogFromJson: importCatalogFromJson,
    setSelection: function (sel) {
      state.selection = sel;
      emitChange("selection");
    },
    setLayerVisible: function (layerKey, visible) {
      if (state.layers.hasOwnProperty(layerKey)) {
        var v = !!visible;
        state.layers[layerKey] = v;
        if (layerKey === "door") state.layers.outer_door_parts = v;
        if (layerKey === "inner_door") state.layers.inner_door_parts = v;
        emitChange("layer_toggle");
      }
    },
    setEnclosureFace: function (faceKey, val) {
      if (!state.enclosureFaces) state.enclosureFaces = {};
      if (state.enclosureFaces.hasOwnProperty(faceKey)) {
        pushUndoSnapshot();
        state.enclosureFaces[faceKey] = !!val;
        if (val && (faceKey === "outer_door_open" || faceKey === "outer_door_solid")) {
          state.layers.door = true;
          state.layers.outer_door_parts = true;
        }
        if (val && (faceKey === "inner_door_open" || faceKey === "inner_door_solid")) {
          state.layers.inner_door = true;
          state.layers.inner_door_parts = true;
        }
        if (val && (faceKey === "left_solid" || faceKey === "right_solid" || faceKey === "top_solid" || faceKey === "bottom_solid" || faceKey === "back_solid")) {
          state.layers.enclosure = true;
        }
        emitChange("enclosure_face");
        return true;
      }
      return false;
    },
    setEnclosureAppearancePreset: function (mode) {
      pushUndoSnapshot();
      var m = String(mode || "realistic").toLowerCase();
      if (m === "realistic" || m === "solid") {
        state.layers.enclosure = true;
        state.layers.door = true;
        state.layers.outer_door_parts = true;
        state.layers.inner_door = true;
        state.layers.inner_door_parts = true;
        state.enclosureFaces.left_solid = true;
        state.enclosureFaces.right_solid = true;
        state.enclosureFaces.top_solid = true;
        state.enclosureFaces.bottom_solid = true;
        state.enclosureFaces.back_solid = true;
        state.enclosureFaces.outer_door_solid = true;
        state.enclosureFaces.inner_door_solid = true;
      } else if (m === "xray" || m === "transparent") {
        state.layers.enclosure = true;
        state.enclosureFaces.left_solid = false;
        state.enclosureFaces.right_solid = false;
        state.enclosureFaces.top_solid = false;
        state.enclosureFaces.bottom_solid = true;
        state.enclosureFaces.back_solid = true;
        state.enclosureFaces.outer_door_solid = false;
        state.enclosureFaces.inner_door_solid = false;
        state.enclosureFaces.outer_door_open = false;
        state.enclosureFaces.inner_door_open = false;
      }
      emitChange("enclosure_preset");
      return true;
    },
    getCableSizeInfo: getCableSizeInfo
  };
})(window);
