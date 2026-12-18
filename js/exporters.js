(function (global) {
  "use strict";

  var ROOT = global.PanelStudio = global.PanelStudio || {};

  function triggerDownload(filename, mimeType, content) {
    var blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 300);
    return filename;
  }

  function dxfNum(v, dec) {
    var n = Number(v);
    if (!isFinite(n)) n = 0;
    return n.toFixed(dec == null ? 2 : dec);
  }

  function dxfPolylinePts(layer, colorIndex, pts, closed) {
    if (!pts || pts.length < 2) return "";
    var safeLayer = String(layer || "0").replace(/[\r\n]/g, "_");
    var col = Math.max(1, Math.min(255, parseInt(colorIndex, 10) || 7));
    var out = [
      "0", "POLYLINE",
      "8", safeLayer,
      "62", String(col),
      "66", "1",
      "70", closed ? "1" : "0",
      "10", "0.0", "20", "0.0", "30", "0.0"
    ];
    for (var i = 0; i < pts.length; i++) {
      out.push("0", "VERTEX", "8", safeLayer, "10", dxfNum(pts[i].x), "20", dxfNum(pts[i].y), "30", "0.0");
    }
    out.push("0", "SEQEND", "8", safeLayer);
    return out.join("\r\n");
  }

  function dxfRect(layer, colorIndex, x, y, w, h) {
    var nx = Number(x) || 0, ny = Number(y) || 0;
    var nw = Number(w) || 0, nh = Number(h) || 0;
    return dxfPolylinePts(layer, colorIndex, [
      { x: nx, y: ny },
      { x: nx + nw, y: ny },
      { x: nx + nw, y: ny + nh },
      { x: nx, y: ny + nh }
    ], true);
  }

  function dxfText(layer, colorIndex, x, y, height, text) {
    var safeLayer = String(layer || "0").replace(/[\r\n]/g, "_");
    var col = Math.max(1, Math.min(255, parseInt(colorIndex, 10) || 7));
    var h = Math.max(2, Number(height) || 6);
    var txt = String(text || "").replace(/[\r\n]+/g, " ").trim() || " ";
    return [
      "0", "TEXT",
      "8", safeLayer,
      "62", String(col),
      "10", dxfNum(x), "20", dxfNum(y), "30", "0.0",
      "40", dxfNum(h),
      "1", txt
    ].join("\r\n");
  }

  function buildDxfString(state) {
    var dxfLayers = [
      { name: "_AI_3D_00_ENCLOSURE", color: 7 },
      { name: "_AI_3D_01_MOUNTING_PLATE", color: 8 },
      { name: "_AI_3D_02_RAILS_INSULATORS", color: 9 },
      { name: "_AI_3D_03_DUCTS_BODY", color: 252 },
      { name: "_AI_3D_04_COMPONENTS", color: 3 },
      { name: "_AI_CNC_DRILLING", color: 4 },
      { name: "_AI_SAFETY_CLEARANCE", color: 1 },
      { name: "_AI_3D_05_BUSBARS_COPPER", color: 30 },
      { name: "_AI_3D_06_WIRING", color: 7 },
      { name: "_AI_3D_07_INNER_DOOR", color: 9 },
      { name: "_AI_INNER_DOOR_CUTOUTS", color: 4 }
    ];
    // Pure AutoCAD R12 (AC1009) DXF with HEADER + TABLES (LTYPE/LAYER) + POLYLINE/VERTEX/SEQEND
    // Avoids R2000-only $INSUNITS / LWPOLYLINE group code 90 rejections in AutoCAD.
    var parts = [
      "0", "SECTION",
      "2", "HEADER",
      "9", "$ACADVER", "1", "AC1009",
      "9", "$LUNITS", "70", "2",
      "0", "ENDSEC",
      "0", "SECTION",
      "2", "TABLES",
      "0", "TABLE", "2", "LTYPE", "70", "1",
      "0", "LTYPE", "2", "CONTINUOUS", "70", "0", "3", "Solid line", "72", "65", "73", "0", "40", "0.0",
      "0", "ENDTAB",
      "0", "TABLE", "2", "LAYER", "70", String(dxfLayers.length)
    ];
    for (var li = 0; li < dxfLayers.length; li++) {
      parts.push("0", "LAYER", "2", dxfLayers[li].name, "70", "0", "62", String(dxfLayers[li].color), "6", "CONTINUOUS");
    }
    parts.push("0", "ENDTAB", "0", "ENDSEC", "0", "SECTION", "2", "ENTITIES");

    function pushEnt(seg) {
      if (seg) parts.push(seg);
    }

    var enc = state.enclosure || {};
    var pl = state.plate || {};
    // Enclosure & Mounting Plate
    pushEnt(dxfRect("_AI_3D_00_ENCLOSURE", 7, -(pl.offset_x_mm || 0), -(pl.offset_y_mm || 0), enc.width_mm || 800, enc.height_mm || 1200));
    pushEnt(dxfRect("_AI_3D_01_MOUNTING_PLATE", 8, 0, 0, pl.width_mm || 720, pl.height_mm || 1100));

    // DIN Rails
    for (var r = 0; r < state.rails.length; r++) {
      var rl = state.rails[r];
      pushEnt(dxfRect("_AI_3D_02_RAILS_INSULATORS", 9, rl.x_start_mm, rl.y_mm - 17.5, rl.x_end_mm - rl.x_start_mm, 35));
    }
    // Wire Ducts
    for (var d = 0; d < state.ducts.length; d++) {
      var dk = state.ducts[d];
      pushEnt(dxfRect("_AI_3D_03_DUCTS_BODY", 252, dk.x_mm, dk.y_mm, dk.width_mm, dk.height_mm));
    }
    // Components + Exact CNC Holes + Safety Clearances
    for (var c = 0; c < state.components.length; c++) {
      var cmp = state.components[c];
      var spec = ROOT.State.getCompSpec(cmp);
      if (!spec) continue;
      pushEnt(dxfRect("_AI_3D_04_COMPONENTS", 3, cmp.x_mm, cmp.y_mm, spec.width_mm, spec.height_mm));
      pushEnt(dxfText("_AI_3D_04_COMPONENTS", 7, cmp.x_mm + 4, cmp.y_mm + spec.height_mm / 2, Math.max(4, Math.min(12, spec.width_mm * 0.25)), cmp.tag + " [" + spec.part_number + "]"));
      var holes = ROOT.State.getComponentMountingHolesPlate(cmp);
      for (var hi = 0; hi < holes.length; hi++) {
        var hl = holes[hi];
        parts.push(["0", "CIRCLE", "8", "_AI_CNC_DRILLING", "62", "4", "10", dxfNum(hl.x), "20", dxfNum(hl.y), "30", "0.0", "40", dxfNum(Math.max(0.5, (Number(hl.dia_mm) || 4) / 2))].join("\r\n"));
      }
      if (spec.safety_clearance_mm) {
        var sc = spec.safety_clearance_mm;
        if (sc.top > 0) pushEnt(dxfRect("_AI_SAFETY_CLEARANCE", 1, cmp.x_mm, cmp.y_mm + spec.height_mm, spec.width_mm, sc.top));
        if (sc.bottom > 0) pushEnt(dxfRect("_AI_SAFETY_CLEARANCE", 1, cmp.x_mm, cmp.y_mm - sc.bottom, spec.width_mm, sc.bottom));
      }
    }
    // Copper Busbars
    for (var b = 0; b < state.busbars.length; b++) {
      var bb = state.busbars[b];
      if (bb.points && bb.points.length >= 2) {
        pushEnt(dxfPolylinePts("_AI_3D_05_BUSBARS_COPPER", 30, bb.points, false));
        pushEnt(dxfText("_AI_3D_05_BUSBARS_COPPER", 30, bb.points[0].x + 5, bb.points[0].y + 8, 9, bb.tag + " " + bb.spec_label));
      }
    }
    // Coded Wires
    var phAci = { L1: 1, L2: 2, L3: 5, N: 4, PE: 3, CTRL: 30 };
    for (var w = 0; w < state.wires.length; w++) {
      var wr = state.wires[w];
      if (wr.route_pts && wr.route_pts.length >= 2) {
        pushEnt(dxfPolylinePts("_AI_3D_06_WIRING", phAci[wr.phase] || 7, wr.route_pts, false));
        pushEnt(dxfText("_AI_3D_06_WIRING", 2, wr.route_pts[0].x + 2, wr.route_pts[0].y + 4, 6, wr.code));
      }
    }

    // Inner Hinged Door / Deadfront Panel & CNC Cutouts (v2.9.0)
    if (!state.layers || state.layers.inner_door !== false) {
      var idM = 18;
      var idW = Math.max(100, (enc.width_mm || 1000) - idM * 2);
      var idH = Math.max(100, (enc.height_mm || 2000) - idM * 2);
      pushEnt(dxfRect("_AI_3D_07_INNER_DOOR", 9, idM, idM, idW, idH));
      var cutouts = ROOT.State.getInnerDoorCutouts ? ROOT.State.getInnerDoorCutouts() : [];
      for (var k = 0; k < cutouts.length; k++) {
        var cut = cutouts[k];
        var col = cut.kind === "meter_cutout" ? 4 : 8;
        pushEnt(dxfRect("_AI_INNER_DOOR_CUTOUTS", col, cut.x_mm, cut.y_mm, cut.w_mm, cut.h_mm));
        pushEnt(dxfText("_AI_INNER_DOOR_CUTOUTS", col, cut.x_mm + 2, cut.y_mm + cut.h_mm + 3, 7,
          cut.tag + " CUTOUT " + Math.round(cut.w_mm) + "x" + Math.round(cut.h_mm)));
      }
    }

    parts.push("0", "ENDSEC", "0", "EOF", "");
    return parts.join("\r\n");
  }

  function buildAiEngPanelJson(state) {
    var payload = {
      schema_version: 2,
      tool: "design_panel_manufacturing_layout",
      panel_name: state.panelName,
      environment: state.environment,
      enclosure: {
        part_number: state.enclosure.part_number,
        manufacturer: state.enclosure.manufacturer,
        series: state.enclosure.series,
        width_mm: state.enclosure.width_mm,
        height_mm: state.enclosure.height_mm,
        depth_mm: state.enclosure.depth_mm
      },
      components: state.components.map(function (c) {
        var s = ROOT.State.getCompSpec(c) || {};
        return {
          tag: c.tag,
          part_number: c.part_number,
          manufacturer: s.manufacturer || "Schneider Electric",
          series: s.series || "",
          category: s.category || "mcb",
          poles: s.poles || 3,
          rated_amps: s.rated_amps || 32,
          x_mm: c.x_mm,
          y_mm: c.y_mm,
          z_mm: c.z_mm,
          mount_plane: c.mount_plane || "plate",
          mount_mode: c.mount_mode || "auto",
          rail_id: c.rail_id || null,
          width_mm: s.width_mm || 54,
          height_mm: s.height_mm || 85,
          depth_mm: s.depth_mm || 78,
          toggle_depth_mm: s.toggle_depth_mm || s.depth_mm || 78,
          weight_kg: s.weight_kg || null,
          pole_pitch_mm: s.pole_pitch_mm || null,
          mounting_holes_mm: s.mounting_holes_mm || null,
          safety_clearance_mm: s.safety_clearance_mm || null,
          derating_by_temp_c: s.derating_by_temp_c || null,
          catalog_source: s.catalog_source || null
        };
      }),
      busbars: state.busbars.map(function (b) {
        return {
          tag: b.tag,
          phase: b.phase,
          spec: b.spec_label,
          width_mm: b.width_mm,
          thickness_mm: b.thickness_mm,
          runs: b.runs,
          ampacity_a: b.ampacity_a,
          points_mm: b.points
        };
      }),
      wires: state.wires.map(function (w) {
        var c1 = ROOT.State.findCompByUid(w.from_uid);
        var c2 = ROOT.State.findCompByUid(w.to_uid);
        return {
          ferrule_code: w.code,
          from_tag: c1 ? c1.tag : "",
          from_terminal: w.from_term,
          to_tag: c2 ? c2.tag : "",
          to_terminal: w.to_term,
          phase: w.phase,
          size_mm2: w.size_mm2,
          length_mm: w.length_mm,
          route_pts_mm: w.route_pts
        };
      }),
      custom_catalog: ROOT.Catalog.getCustomComponents ? ROOT.Catalog.getCustomComponents() : []
    };
    return JSON.stringify(payload, null, 2);
  }

  function buildUnifiedCatalogJson() {
    var payload = {
      schema_version: 1,
      standard: "IEC 61439-1 / IEC 60890 / DIN 43671 / ACADE",
      components: ROOT.Catalog.getAllComponents().map(function (c) {
        return {
          part_number: c.part_number,
          manufacturer: c.manufacturer,
          series: c.series,
          category: c.category,
          poles: c.poles,
          rated_amps: c.rated_amps,
          icu_ka: c.icu_ka,
          width_mm: c.width_mm,
          height_mm: c.height_mm,
          depth_mm: c.depth_mm,
          din_rail: !!c.din_rail,
          heat_loss_watts: c.heat_loss_watts,
          arc_clearance_top_mm: c.arc_clearance_top_mm,
          min_cable_bend_mm: c.min_cable_bend_mm,
          line_terminal_offset_mm: c.line_terminal_offset_mm,
          load_terminal_offset_mm: c.load_terminal_offset_mm,
          toggle_depth_mm: c.toggle_depth_mm || null,
          weight_kg: c.weight_kg || null,
          pole_pitch_mm: c.pole_pitch_mm || null,
          mounting_holes_mm: c.mounting_holes_mm || null,
          safety_clearance_mm: c.safety_clearance_mm || null,
          derating_by_temp_c: c.derating_by_temp_c || null,
          catalog_source: c.catalog_source || null
        };
      }),
      copper_busbars: ROOT.Catalog.COPPER_BUSBARS,
      enclosures: ROOT.Catalog.ENCLOSURES,
      cooling_fans: ROOT.Catalog.FANS
    };
    return JSON.stringify(payload, null, 2);
  }

  function buildBomCsv(state) {
    var counts = {};
    var rows = [["#", "Part Number", "Manufacturer", "Description", "Category", "Qty", "In (A)", "Dimensions (WxHxD mm)", "Heat/Unit (W)", "Tags"]];
    for (var i = 0; i < state.components.length; i++) {
      var c = state.components[i];
      var s = ROOT.State.getCompSpec(c) || {};
      var key = c.part_number;
      if (!counts[key]) counts[key] = { spec: s, qty: 0, tags: [] };
      counts[key].qty++;
      counts[key].tags.push(c.tag);
    }
    var idx = 1;
    for (var pn in counts) {
      if (!counts.hasOwnProperty(pn)) continue;
      var item = counts[pn];
      var sp = item.spec;
      rows.push([
        idx++, pn, sp.manufacturer || "", sp.series || pn, sp.category || "", item.qty,
        sp.rated_amps || 0, (sp.width_mm || 0) + "x" + (sp.height_mm || 0) + "x" + (sp.depth_mm || 0),
        sp.heat_loss_watts || 0, item.tags.join("; ")
      ]);
    }
    if (ROOT.State && ROOT.State.computeCableAndCopperBom) {
      var cbom = ROOT.State.computeCableAndCopperBom(60);
      for (var cbi = 0; cbi < cbom.by_size.length; cbi++) {
        var r = cbom.by_size[cbi];
        rows.push([idx++, "CAB-" + r.size_mm2 + "MM2", "IEC Cable", r.service_type + " Cable " + r.size_mm2 + "mm2 (Cut w/ +60mm slack)", "cable", r.total_length_m + " m", r.size_mm2 + "mm2", r.wire_count + " wires", "Cu " + r.copper_kg + " kg", r.gland]);
        rows.push([idx++, "LUG-" + r.size_mm2 + "MM2", "Terminal Lug/Ferrule", r.lug_name, "lug", r.lug_qty + " pcs", r.size_mm2 + "mm2", r.gland, "-", r.service_type]);
      }
      if (cbom.busbar_copper_kg > 0) {
        rows.push([idx++, "CU-BUSBAR", "DIN 43671", "Total Copper Busbars Mass", "copper_busbar", cbom.busbar_length_m + " m", "-", "-", "Cu " + cbom.busbar_copper_kg + " kg", "Total Panel Cu: " + cbom.total_copper_kg + " kg"]);
      }
      if (cbom.accessories) {
        var ac = cbom.accessories;
        rows.push([idx++, "DIN-TS35", "Schneider", "TS35x7.5 Slotted DIN Rail (" + ac.din_rail_sticks_2m + "x 2m sticks)", "accessory", ac.din_rail_m + " m", "-", ac.din_rail_sticks_2m + " sticks", "-", "-"]);
        rows.push([idx++, "DUCT-40X60", "Schneider", "Slotted PVC Wire Duct (" + ac.wire_duct_sticks_2m + "x 2m sticks)", "accessory", ac.wire_duct_m + " m", "-", ac.wire_duct_sticks_2m + " sticks", "-", "-"]);
        rows.push([idx++, "SPIRAL-LOOM-25", "Accessory", "Flexible Spiral Door Loom", "accessory", cbom.door_loom_m + " m", "-", cbom.door_loom_wires + " door wires", "-", "-"]);
        rows.push([idx++, "WIRE-MARKERS", "Accessory", "Pre-printed Ferrule Sleeves / Wire Markers", "accessory", ac.wire_markers_qty + " pcs", "-", "-", "-", "-"]);
        rows.push([idx++, "TIE-KIT", "Accessory", "Adhesive Door Tie Pads + Nylon Cable Ties", "accessory", ac.cable_ties_qty + " ties", "-", ac.door_tie_pads_qty + " pads", "-", "-"]);
        rows.push([idx++, "CABLE-GLANDS", "Accessory", "IP54 Compression Cable Glands Set", "accessory", ac.cable_glands_qty + " pcs", "-", "-", "-", "-"]);
        if (ac.cooling_outlet_grilles_qty > 0) {
          rows.push([idx++, "NSYCVF-OUTLET", "Schneider", "ClimaSys IP54 Exhaust Filter Grille", "accessory", ac.cooling_outlet_grilles_qty + " pcs", "-", "-", "-", "-"]);
        }
      }
    }
    return "\uFEFF" + rows.map(function (r) {
      return r.map(function (cell) { return '"' + String(cell).replace(/"/g, '""') + '"'; }).join(",");
    }).join("\r\n");
  }

  function buildWireCutListCsv(state) {
    var rows = [["#", "Ferrule Code", "Phase", "Service", "From Device", "From Term", "To Device", "To Term", "Size (mm2)", "Net Length (mm)", "Cut Length w/ Slack (m)", "Copper (kg)", "Lugs/Ferrules"]];
    for (var i = 0; i < state.wires.length; i++) {
      var w = state.wires[i];
      var c1 = ROOT.State.findCompByUid(w.from_uid);
      var c2 = ROOT.State.findCompByUid(w.to_uid);
      var sz = Math.max(0.5, parseFloat(w.size_mm2) || 4);
      var isCtrl = (String(w.phase || "").toUpperCase() === "CTRL") || sz <= 1.5;
      var cutM = (Math.max(0, parseFloat(w.length_mm) || 0) + 60) / 1000;
      var cuKg = Math.round(sz * cutM * 0.00896 * 1000) / 1000;
      var lugInfo = ROOT.State.getCableSizeInfo ? ROOT.State.getCableSizeInfo(sz).lug : (sz + "mm2 Terminal");
      rows.push([
        i + 1, w.code, w.phase, isCtrl ? "Control" : "Power", c1 ? c1.tag : "", w.from_term, c2 ? c2.tag : "", w.to_term,
        sz, w.length_mm, cutM.toFixed(2), cuKg, "2 x " + lugInfo
      ]);
    }
    if (ROOT.State && ROOT.State.computeCableAndCopperBom) {
      var sum = ROOT.State.computeCableAndCopperBom(60);
      rows.push([]);
      rows.push(["SUMMARY", "Total Cable Cut (m)", sum.total_cable_length_m, "Power (m)", sum.power_length_m, "Control (m)", sum.control_length_m, "Wire Cu (kg)", sum.wire_copper_kg, "Busbar Cu (kg)", sum.busbar_copper_kg, "Total Panel Cu (kg)", sum.total_copper_kg, "Total Lugs/Ferrules", sum.total_lugs_qty]);
      var totList = sum.totals_by_size || sum.by_size;
      for (var ts = 0; ts < totList.length; ts++) {
        var tRow = totList[ts];
        rows.push(["TOTAL_BY_SIZE", tRow.size_mm2 + " mm2", "Combined Power+Control", tRow.wire_count + " wires", "Net: " + tRow.net_length_m + " m", "Cut (+60mm): " + tRow.total_length_m + " m", "Cu: " + tRow.copper_kg + " kg", "Terminals: " + tRow.lug_qty + " x " + tRow.lug_name]);
      }
      if (sum.accessories) {
        rows.push(["ACCESSORIES", "DIN Rail (m)", sum.accessories.din_rail_m, "Duct (m)", sum.accessories.wire_duct_m, "Door Loom (m)", sum.door_loom_m, "Wire Markers", sum.accessories.wire_markers_qty, "Cable Ties", sum.accessories.cable_ties_qty, "Glands", sum.accessories.cable_glands_qty]);
      }
    }
    return "\uFEFF" + rows.map(function (r) {
      return r.map(function (cell) { return '"' + String(cell).replace(/"/g, '""') + '"'; }).join(",");
    }).join("\r\n");
  }

  function buildCncDrillingCsv(state) {
    var rows = [["#", "Tag", "Part Number", "Hole #", "X_mm", "Y_mm", "Dia_mm", "Screw"]];
    var idx = 1;
    for (var i = 0; i < state.components.length; i++) {
      var c = state.components[i];
      var holes = ROOT.State.getComponentMountingHolesPlate(c);
      for (var h = 0; h < holes.length; h++) {
        rows.push([idx++, c.tag, c.part_number, h + 1, holes[h].x, holes[h].y, holes[h].dia_mm, holes[h].screw]);
      }
    }
    return "\uFEFF" + rows.map(function (r) {
      return r.map(function (cell) { return '"' + String(cell).replace(/"/g, '""') + '"'; }).join(",");
    }).join("\r\n");
  }

  function buildCsvImportTemplate() {
    return "\uFEFF" + [
      "part_number,manufacturer,series,category,poles,rated_amps,icu_ka,width_mm,height_mm,depth_mm,din_rail,heat_loss_watts,datasheet_url",
      "A9F74340,Schneider Electric,Acti9 iC60N C40 3P,mcb,3,40,6,54,85,78.5,true,11.2,https://www.se.com/ww/en/product/A9F74340/",
      "LC1D50A,Schneider Electric,TeSys Deca LC1D50A 50A Contactor,contactor,3,50,0,55,122,120,true,9.5,https://www.se.com/ww/en/product/LC1D50A/"
    ].join("\r\n");
  }

  function escapeHtmlExp(s) {
    return String(s || "").replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
    });
  }

  function buildMultiViewSheetCanvas(engine, state, viewKeysOpt, showDims) {
    var allSpecs = engine.getStandardViewSpecs ? engine.getStandardViewSpecs() : [];
    var defaultKeys = ["realistic_closed", "realistic_open", "front", "side", "cad_2d", "sld"];
    var keys = (Array.isArray(viewKeysOpt) && viewKeysOpt.length > 0) ? viewKeysOpt.slice(0, 6) : defaultKeys;
    var chosen = [];
    for (var i = 0; i < keys.length; i++) {
      var found = allSpecs.filter(function (s) { return s.key === keys[i]; })[0];
      if (found) chosen.push(found);
    }
    if (chosen.length === 0) chosen = allSpecs.slice(0, 6);

    var snaps = engine.captureViewSnapshots(chosen, 780, 540, showDims !== false);
    var cols = 3, rows = Math.ceil(snaps.length / 3);
    var pad = 22, gap = 16, cellW = 780, cellH = 540;
    var headerH = 66, footerH = 154;
    var sheetW = pad * 2 + cols * cellW + (cols - 1) * gap;
    var sheetH = pad * 2 + headerH + rows * cellH + Math.max(0, rows - 1) * gap + footerH;

    var sheet = document.createElement("canvas");
    sheet.width = sheetW;
    sheet.height = sheetH;
    var c = sheet.getContext("2d");

    // Clean Engineering Title Sheet Background
    c.fillStyle = "#0B1220";
    c.fillRect(0, 0, sheetW, sheetH);
    c.strokeStyle = "#3DCD58";
    c.lineWidth = 4;
    c.strokeRect(10, 10, sheetW - 20, sheetH - 20);

    var enc = state.enclosure || {};
    var pl = state.plate || {};
    var stats = ROOT.State.computeThermalAndStats ? ROOT.State.computeThermalAndStats() : {};
    var innerZ = ROOT.State.getInnerDoorZ ? ROOT.State.getInnerDoorZ(enc) : 0;

    // Header Banner
    c.fillStyle = "#111C33";
    c.fillRect(pad, pad, sheetW - pad * 2, headerH - 10);
    c.strokeStyle = "#28354F";
    c.lineWidth = 1.5;
    c.strokeRect(pad, pad, sheetW - pad * 2, headerH - 10);
    c.fillStyle = "#3DCD58";
    c.fillRect(pad, pad, 10, headerH - 10);

    c.fillStyle = "#F8FAFC";
    c.font = "bold 24px Segoe UI, sans-serif";
    c.textAlign = "left";
    c.textBaseline = "middle";
    c.fillText("SHOP DRAWING PACKAGE — " + state.panelName + " (" + (enc.series || "") + ")", pad + 26, pad + 28);

    c.fillStyle = "#38BDF8";
    c.font = "bold 17px Consolas, monospace";
    c.textAlign = "right";
    c.fillText("OVERALL DIMENSIONS: W=" + enc.width_mm + " x H=" + enc.height_mm + " x D=" + enc.depth_mm + " mm  |  IEC 61439-1", sheetW - pad - 18, pad + 28);

    // Draw 6-View Grid
    var gridTop = pad + headerH;
    for (var s = 0; s < snaps.length; s++) {
      var colIdx = s % cols;
      var rowIdx = Math.floor(s / cols);
      var cx = pad + colIdx * (cellW + gap);
      var cy = gridTop + rowIdx * (cellH + gap);
      c.drawImage(snaps[s].canvas, cx, cy, cellW, cellH);
      c.strokeStyle = "#334155";
      c.lineWidth = 2;
      c.strokeRect(cx, cy, cellW, cellH);
    }

    // Bottom Cartouche / Title Block
    var tbY = gridTop + rows * cellH + Math.max(0, rows - 1) * gap + 14;
    var tbH = footerH - 22;
    var tbW = sheetW - pad * 2;
    c.fillStyle = "#111C33";
    c.fillRect(pad, tbY, tbW, tbH);
    c.strokeStyle = "#3DCD58";
    c.lineWidth = 2;
    c.strokeRect(pad, tbY, tbW, tbH);

    var cutouts = ROOT.State.getInnerDoorCutouts ? ROOT.State.getInnerDoorCutouts().filter(function (k) { return k.kind === "meter_cutout"; }).length : 0;
    var blocks = [
      { title: "PANEL & ENCLOSURE", lines: ["Panel: " + state.panelName, "Enclosure: " + (enc.part_number || "") + " (" + (enc.ip_rating || "IP55") + ")", "External (W×H×D): " + enc.width_mm + " × " + enc.height_mm + " × " + enc.depth_mm + " mm"] },
      { title: "MOUNTING & CLEARANCE", lines: ["Mounting Plate: " + pl.width_mm + " × " + pl.height_mm + " mm", "Inner Door Plane: Z = " + innerZ + " mm (" + cutouts + " × 92×92 Cutouts)", "Outer Door Clearance: " + (stats.doorClearanceMm || 0) + " mm  |  Spare: " + (stats.spareSpacePct || 0) + "%"] },
      { title: "ELECTRICAL & THERMAL (IEC 60890)", lines: ["Devices: " + state.components.length + "  |  Busbars: " + state.busbars.length + "  |  Cables/Wires: " + state.wires.length, "Ambient: " + ((state.environment && state.environment.ambient_c) || 35) + "°C  |  Est. Top Hotspot: " + (stats.topTempC || 0) + "°C", "Total Heat Loss: " + (stats.totalWatts || stats.totalHeatWatts || 0) + " W  |  Date: " + new Date().toISOString().slice(0, 10)] }
    ];
    var colW = tbW / blocks.length;
    for (var bi = 0; bi < blocks.length; bi++) {
      var bx = pad + bi * colW;
      if (bi > 0) {
        c.strokeStyle = "#28354F";
        c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(bx, tbY); c.lineTo(bx, tbY + tbH); c.stroke();
      }
      c.fillStyle = "#3DCD58";
      c.font = "bold 14px Consolas, monospace";
      c.textAlign = "left";
      c.fillText(blocks[bi].title, bx + 18, tbY + 26);
      c.fillStyle = "#E2E8F0";
      c.font = "15px Segoe UI, sans-serif";
      for (var li = 0; li < blocks[bi].lines.length; li++) {
        c.fillText(blocks[bi].lines[li], bx + 18, tbY + 58 + li * 26);
      }
    }

    return sheet;
  }

  function buildProjectSubmittalHtml(state, snapsOpt) {
    var enc = state.enclosure || {};
    var pl = state.plate || {};
    var stats = ROOT.State.computeThermalAndStats ? ROOT.State.computeThermalAndStats() : {};
    var innerZ = ROOT.State.getInnerDoorZ ? ROOT.State.getInnerDoorZ(enc) : 0;
    var snaps = Array.isArray(snapsOpt) ? snapsOpt : [];

    // Aggregate BOM
    var counts = {};
    for (var i = 0; i < state.components.length; i++) {
      var comp = state.components[i];
      var sp = ROOT.State.getCompSpec ? (ROOT.State.getCompSpec(comp) || {}) : {};
      if (!counts[comp.part_number]) counts[comp.part_number] = { spec: sp, qty: 0, tags: [] };
      counts[comp.part_number].qty++;
      counts[comp.part_number].tags.push(comp.tag);
    }
    var bomRowsHtml = "";
    var idx = 1;
    for (var pn in counts) {
      if (!counts.hasOwnProperty(pn)) continue;
      var it = counts[pn], s = it.spec;
      bomRowsHtml += "<tr><td>" + (idx++) + "</td><td><b>" + escapeHtmlExp(pn) + "</b></td><td>" +
        escapeHtmlExp(s.series || pn) + "</td><td>" + it.qty + "</td><td>" + (s.rated_amps || 0) + "A</td><td>" +
        (s.width_mm || 0) + "×" + (s.height_mm || 0) + "×" + (s.depth_mm || 0) + " mm</td><td>" +
        escapeHtmlExp(it.tags.join(", ")) + "</td></tr>";
    }

    var cbomRep = ROOT.State.computeCableAndCopperBom ? ROOT.State.computeCableAndCopperBom(60) : null;
    var wireRowsHtml = "";
    for (var w = 0; w < state.wires.length; w++) {
      var wr = state.wires[w];
      var c1 = ROOT.State.findCompByUid ? ROOT.State.findCompByUid(wr.from_uid) : null;
      var c2 = ROOT.State.findCompByUid ? ROOT.State.findCompByUid(wr.to_uid) : null;
      var cutLenM = ((parseFloat(wr.length_mm) || 0) + 60) / 1000;
      wireRowsHtml += "<tr><td>" + (w + 1) + "</td><td><b>" + escapeHtmlExp(wr.code) + "</b></td><td>" +
        escapeHtmlExp(wr.phase) + "</td><td>" + escapeHtmlExp((c1 ? c1.tag : "") + ":" + wr.from_term) +
        " &rarr; " + escapeHtmlExp((c2 ? c2.tag : "") + ":" + wr.to_term) + "</td><td>" + wr.size_mm2 +
        " mm²</td><td>" + (wr.length_mm / 1000).toFixed(2) + " m (" + cutLenM.toFixed(2) + " m مع +60mm)</td></tr>";
    }
    if (cbomRep) {
      wireRowsHtml += '<tr style="background:#e2e8f0;font-weight:700;"><td colspan="4">الإجمالي الكلي لجميع الأسلاك (' + cbomRep.wire_count + ' سلك)</td><td>كل المقاسات</td><td>صافي: ' + cbomRep.net_length_m + ' m | بالترملة: ' + cbomRep.total_cable_length_m + ' m</td></tr>';
    }

    var cableTotalsHtml = "";
    var accRowsHtml = "";
    if (cbomRep) {
      var tSizes = cbomRep.totals_by_size || cbomRep.by_size || [];
      for (var ts = 0; ts < tSizes.length; ts++) {
        var rTs = tSizes[ts];
        cableTotalsHtml += "<tr><td><b>" + rTs.size_mm2 + " mm²</b></td><td>" + rTs.wire_count + " سلك</td><td>" +
          rTs.net_length_m + " m</td><td><b>" + rTs.total_length_m + " m</b></td><td>" + rTs.copper_kg + " kg</td><td><b>" +
          rTs.lug_qty + " قطعة</b> — " + escapeHtmlExp(rTs.lug_name) + "</td><td>" + escapeHtmlExp(rTs.gland) + "</td></tr>";
      }
      cableTotalsHtml += '<tr style="background:#e2e8f0;font-weight:700;"><td>الإجمالي العام</td><td>' + cbomRep.wire_count + '</td><td>' +
        cbomRep.net_length_m + ' m</td><td>' + cbomRep.total_cable_length_m + ' m</td><td>' + cbomRep.wire_copper_kg + ' kg</td><td>' +
        cbomRep.total_lugs_qty + ' قطعة (صغيرة: ' + cbomRep.ferrules_qty + ' + كبس: ' + cbomRep.heavy_lugs_qty + ')</td><td>-</td></tr>';

      var accR = cbomRep.accessories || {};
      var accList = [
        ["بار تثبيت أوميجا DIN Rail TS35", (accR.din_rail_m || 0) + " m (" + (accR.din_rail_sticks_2m || 0) + " عود بطول 2م)", "متر / عود"],
        ["مجاري أسلاك مخرّمة PVC Wire Ducts", (accR.wire_duct_m || 0) + " m (" + (accR.wire_duct_sticks_2m || 0) + " عود بطول 2م)", "متر / عود"],
        ["مكرونة باب مرنة Spiral Door Loom", (cbomRep.door_loom_m || 0) + " m (" + (cbomRep.door_loom_wires || 0) + " سلك باب)", "متر"],
        ["بارات نحاس التوصيل Copper Busbars", (cbomRep.busbar_length_m || 0) + " m (وزن النحاس: " + (cbomRep.busbar_copper_kg || 0) + " kg)", "متر / كجم"],
        ["ترامل سلك معزولة Bootlace Ferrules (<=10mm²)", cbomRep.ferrules_qty, "قطعة"],
        ["ترامل كبس نحاس Heavy Cu Lugs (>=16mm²)", cbomRep.heavy_lugs_qty, "قطعة"],
        ["أرقام ودبل ترميز الأسلاك Ferrule Markers", accR.wire_markers_qty || 0, "قطعة"],
        ["قواعد أفيز لاصقة للباب + أفيز ربط Cable Ties", (accR.door_tie_pads_qty || 0) + " قاعدة + " + (accR.cable_ties_qty || 0) + " أفيز", "طقم"],
        ["جلاندات دخول وخروج الكابلات Cable Glands", accR.cable_glands_qty || 0, "قطعة"]
      ];
      if ((accR.cooling_outlet_grilles_qty || 0) > 0) {
        accList.push(["طقم فلاتر مخرج هواء ClimaSys IP54 Outlet Grille", accR.cooling_outlet_grilles_qty, "طقم"]);
      }
      for (var ai = 0; ai < accList.length; ai++) {
        accRowsHtml += "<tr><td>" + (ai + 1) + "</td><td><b>" + escapeHtmlExp(accList[ai][0]) + "</b></td><td>" +
          escapeHtmlExp(String(accList[ai][1])) + "</td><td>" + escapeHtmlExp(accList[ai][2]) + "</td></tr>";
      }
    }

    var viewsHtml = "";
    for (var v = 0; v < snaps.length; v++) {
      viewsHtml += '<div class="view-card"><div class="view-title">' + escapeHtmlExp(snaps[v].label || snaps[v].shortLabel) +
        '</div><img src="' + snaps[v].dataUrl + '" alt="' + escapeHtmlExp(snaps[v].key) + '"/></div>';
    }

    return '<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n<meta charset="UTF-8"/>\n' +
      '<title>Submittal Package — ' + escapeHtmlExp(state.panelName) + '</title>\n<style>\n' +
      'body{font-family:"Segoe UI",Tahoma,Arial,sans-serif;background:#f1f5f9;color:#0f172a;margin:0;padding:24px;}\n' +
      '.toolbar{display:flex;justify-content:space-between;align-items:center;background:#0f172a;color:#fff;padding:12px 18px;border-radius:8px;margin-bottom:18px;border-bottom:3px solid #3dcd58;}\n' +
      '.btn-print{background:#16a34a;color:#fff;border:none;border-radius:6px;padding:8px 16px;font-weight:700;cursor:pointer;font-size:14px;}\n' +
      '.sheet{background:#fff;padding:22px;border-radius:8px;box-shadow:0 2px 10px rgba(0,0,0,0.08);margin-bottom:20px;border:1px solid #cbd5e1;}\n' +
      'h1,h2{margin:0 0 12px 0;color:#0f172a;} h2{font-size:16px;border-right:4px solid #3dcd58;padding-right:10px;margin-top:18px;}\n' +
      '.meta-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px;}\n' +
      '.meta-box{background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;padding:8px 10px;font-size:12px;}\n' +
      '.meta-box b{display:block;font-size:14px;color:#0369a1;margin-top:2px;}\n' +
      '.views-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:14px;}\n' +
      '.view-card{border:1px solid #94a3b8;border-radius:6px;overflow:hidden;background:#0b1220;page-break-inside:avoid;}\n' +
      '.view-title{background:#111c33;color:#f8fafc;font-size:12px;font-weight:700;padding:6px 10px;border-bottom:2px solid #3dcd58;}\n' +
      '.view-card img{width:100%;display:block;}\n' +
      'table{width:100%;border-collapse:collapse;font-size:12px;margin-top:8px;}\n' +
      'th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:right;} th{background:#e2e8f0;font-weight:700;}\n' +
      '@media print{.toolbar{display:none;} body{background:#fff;padding:0;} .sheet{box-shadow:none;border:none;page-break-after:always;}}\n' +
      '</style>\n</head>\n<body>\n' +
      '<div class="toolbar"><div><b>📑 ملف اعتماد المشروع والمقاسات — ' + escapeHtmlExp(state.panelName) + '</b></div>' +
      '<button class="btn-print" onclick="window.print()">🖨️ طباعة / حفظ PDF جاهز للمشروع</button></div>\n' +
      '<div class="sheet"><h1>' + escapeHtmlExp(state.panelName) + ' — Shop Drawing & Technical Submittal (IEC 61439-1)</h1>\n' +
      '<div class="meta-grid">' +
      '<div class="meta-box">الدولاب والمقاس الخارجي<b>' + escapeHtmlExp(enc.width_mm + " × " + enc.height_mm + " × " + enc.depth_mm + " mm") + '</b></div>' +
      '<div class="meta-box">البليتة والتقفيلة الداخلية<b>' + pl.width_mm + '×' + pl.height_mm + ' mm | Door Z=' + innerZ + ' mm</b></div>' +
      '<div class="meta-box">الأجهزة / البارات / الكابلات<b>' + state.components.length + ' / ' + state.busbars.length + ' / ' + state.wires.length + '</b></div>' +
      '<div class="meta-box">الحرارة القصوى وخلوص الباب<b>' + (stats.topTempC || 0) + '°C' + (stats.installedFanCount > 0 ? (' (مغلق: ' + stats.naturalTopTempC + '°C)') : '') + ' | Clr: ' + (stats.doorClearanceMm || 0) + ' mm</b></div>' +
      '</div>\n<h2>1) صور اللوحة من زوايا متعددة مع الأبعاد</h2><div class="views-grid">' + viewsHtml + '</div></div>\n' +
      '<div class="sheet"><h2>2) جدول الكميات BOM Equipment Schedule</h2><table><thead><tr><th>#</th><th>الموديل</th><th>الوصف</th><th>الكمية</th><th>التيار</th><th>الأبعاد</th><th>الرموز Tags</th></tr></thead><tbody>' + bomRowsHtml + '</tbody></table>\n' +
      '<h2>3) جدول الكابلات والأسلاك التفصيلي Wire & Cable Schedule</h2><table><thead><tr><th>#</th><th>الترميز</th><th>الفازة</th><th>المسار</th><th>المقطع</th><th>الطول</th></tr></thead><tbody>' + wireRowsHtml + '</tbody></table>' +
      (cableTotalsHtml ? ('\n<h2>4) إجمالي أطوال الكابلات حسب المقاس والترامل Cable Totals by Size & Terminations</h2><table><thead><tr><th>المقاس</th><th>عدد الأسلاك</th><th>صافي المسار</th><th>الطول بالترملة (+60mm)</th><th>وزن النحاس</th><th>الترامل / اللقم المطلوبة</th><th>مقاس الجلاند</th></tr></thead><tbody>' + cableTotalsHtml + '</tbody></table>') : '') +
      (accRowsHtml ? ('\n<h2>5) حصر الإكسسوارات والبيانات الميكانيكية Panel Accessories & Hardware Schedule</h2><table><thead><tr><th>#</th><th>البند / الإكسسوار</th><th>الكمية الإجمالية</th><th>الوحدة</th></tr></thead><tbody>' + accRowsHtml + '</tbody></table>') : '') +
      '</div>\n' +
      '</body>\n</html>';
  }

  ROOT.Exporters = {
    buildDxfString: buildDxfString,
    buildAiEngPanelJson: buildAiEngPanelJson,
    buildUnifiedCatalogJson: buildUnifiedCatalogJson,
    buildBomCsv: buildBomCsv,
    buildWireCutListCsv: buildWireCutListCsv,
    buildCncDrillingCsv: buildCncDrillingCsv,
    buildCsvImportTemplate: buildCsvImportTemplate,
    buildMultiViewSheetCanvas: buildMultiViewSheetCanvas,
    buildProjectSubmittalHtml: buildProjectSubmittalHtml,
    exportDxf: function (state) { return triggerDownload(state.panelName + ".dxf", "application/dxf", buildDxfString(state)); },
    exportAiEngPanelJson: function (state) { return triggerDownload(state.panelName + "_aiengpanel.json", "application/json", buildAiEngPanelJson(state)); },
    exportUnifiedCatalogJson: function () { return triggerDownload("switchgear_3d_catalog.json", "application/json", buildUnifiedCatalogJson()); },
    exportBomCsv: function (state) { return triggerDownload(state.panelName + "_BOM.csv", "text/csv;charset=utf-8", buildBomCsv(state)); },
    exportWireCutListCsv: function (state) { return triggerDownload(state.panelName + "_WireCutList.csv", "text/csv;charset=utf-8", buildWireCutListCsv(state)); },
    exportCncDrillingCsv: function (state) { return triggerDownload(state.panelName + "_CNC_Drilling.csv", "text/csv;charset=utf-8", buildCncDrillingCsv(state)); },
    exportCsvTemplate: function () { return triggerDownload("schneider_catalog_template.csv", "text/csv;charset=utf-8", buildCsvImportTemplate()); },
    exportMultiViewSheetPng: function (engine, state, viewKeysOpt, showDims) {
      var sheet = buildMultiViewSheetCanvas(engine, state, viewKeysOpt, showDims);
      var dataUrl = sheet.toDataURL("image/png");
      var a = document.createElement("a");
      a.href = dataUrl;
      a.download = state.panelName + "_ShopDrawing_6Views.png";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { document.body.removeChild(a); }, 300);
      return a.download;
    },
    exportMultiAnglePngBundle: function (engine, state, viewKeysOpt, showDims) {
      var allSpecs = engine.getStandardViewSpecs ? engine.getStandardViewSpecs() : [];
      var keys = (Array.isArray(viewKeysOpt) && viewKeysOpt.length > 0) ? viewKeysOpt : ["front", "iso_right", "iso_left", "realistic_closed", "side", "cad_2d"];
      var chosen = [];
      for (var i = 0; i < keys.length; i++) {
        var found = allSpecs.filter(function (s) { return s.key === keys[i]; })[0];
        if (found) chosen.push(found);
      }
      var snaps = engine.captureViewSnapshots(chosen, 1280, 900, showDims !== false);
      snaps.forEach(function (sn, idx) {
        setTimeout(function () {
          var a = document.createElement("a");
          a.href = sn.dataUrl;
          a.download = state.panelName + "_" + (idx + 1) + "_" + sn.key + ".png";
          document.body.appendChild(a);
          a.click();
          setTimeout(function () { document.body.removeChild(a); }, 300);
        }, idx * 260);
      });
      return snaps.length;
    },
    exportProjectSubmittalHtml: function (engine, state, viewKeysOpt, showDims, openPrintTab) {
      var allSpecs = engine.getStandardViewSpecs ? engine.getStandardViewSpecs() : [];
      var keys = (Array.isArray(viewKeysOpt) && viewKeysOpt.length > 0) ? viewKeysOpt : ["realistic_closed", "realistic_open", "front", "side", "cad_2d", "sld"];
      var chosen = [];
      for (var i = 0; i < keys.length; i++) {
        var found = allSpecs.filter(function (s) { return s.key === keys[i]; })[0];
        if (found) chosen.push(found);
      }
      var snaps = engine.captureViewSnapshots(chosen, 1100, 760, showDims !== false);
      var html = buildProjectSubmittalHtml(state, snaps);
      if (openPrintTab) {
        var w = global.open("", "_blank");
        if (w) { w.document.open(); w.document.write(html); w.document.close(); }
      }
      return triggerDownload(state.panelName + "_Submittal_Package.html", "text/html;charset=utf-8", html);
    },
    exportPng: function (canvas, state) {
      var dataUrl = canvas.toDataURL("image/png");
      var a = document.createElement("a");
      a.href = dataUrl;
      a.download = state.panelName + "_3D.png";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { document.body.removeChild(a); }, 300);
      return a.download;
    }
  };
})(window);
