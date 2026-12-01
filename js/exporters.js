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

  function dxfRect(layer, colorIndex, x, y, w, h) {
    return [
      "0", "LWPOLYLINE",
      "8", layer,
      "62", String(colorIndex),
      "90", "4",
      "70", "1",
      "10", x.toFixed(2), "20", y.toFixed(2),
      "10", (x + w).toFixed(2), "20", y.toFixed(2),
      "10", (x + w).toFixed(2), "20", (y + h).toFixed(2),
      "10", x.toFixed(2), "20", (y + h).toFixed(2)
    ].join("\r\n");
  }

  function dxfText(layer, colorIndex, x, y, height, text) {
    return [
      "0", "TEXT",
      "8", layer,
      "62", String(colorIndex),
      "10", x.toFixed(2), "20", y.toFixed(2), "30", "0.0",
      "40", height.toFixed(2),
      "1", String(text || "").replace(/\r?\n/g, " ")
    ].join("\r\n");
  }

  function dxfPolylinePts(layer, colorIndex, pts, closed) {
    var out = ["0", "LWPOLYLINE", "8", layer, "62", String(colorIndex), "90", String(pts.length), "70", closed ? "1" : "0"];
    for (var i = 0; i < pts.length; i++) {
      out.push("10", pts[i].x.toFixed(2), "20", pts[i].y.toFixed(2));
    }
    return out.join("\r\n");
  }

  function buildDxfString(state) {
    var parts = [
      "0", "SECTION",
      "2", "HEADER",
      "9", "$INSUNITS",
      "70", "4", // Millimeters
      "0", "ENDSEC",
      "0", "SECTION",
      "2", "ENTITIES"
    ];

    var enc = state.enclosure;
    var pl = state.plate;
    // Enclosure & Mounting Plate
    parts.push(dxfRect("_AI_3D_00_ENCLOSURE", 7, -pl.offset_x_mm, -pl.offset_y_mm, enc.width_mm, enc.height_mm));
    parts.push(dxfRect("_AI_3D_01_MOUNTING_PLATE", 8, 0, 0, pl.width_mm, pl.height_mm));

    // DIN Rails
    for (var r = 0; r < state.rails.length; r++) {
      var rl = state.rails[r];
      parts.push(dxfRect("_AI_3D_02_RAILS_INSULATORS", 9, rl.x_start_mm, rl.y_mm - 17.5, rl.x_end_mm - rl.x_start_mm, 35));
    }
    // Wire Ducts
    for (var d = 0; d < state.ducts.length; d++) {
      var dk = state.ducts[d];
      parts.push(dxfRect("_AI_3D_03_DUCTS_BODY", 252, dk.x_mm, dk.y_mm, dk.width_mm, dk.height_mm));
    }
    // Components + Exact CNC Holes + Safety Clearances
    for (var c = 0; c < state.components.length; c++) {
      var cmp = state.components[c];
      var spec = ROOT.State.getCompSpec(cmp);
      if (!spec) continue;
      parts.push(dxfRect("_AI_3D_04_COMPONENTS", 3, cmp.x_mm, cmp.y_mm, spec.width_mm, spec.height_mm));
      parts.push(dxfText("_AI_3D_04_COMPONENTS", 7, cmp.x_mm + 4, cmp.y_mm + spec.height_mm / 2, Math.min(12, spec.width_mm * 0.25), cmp.tag + " [" + spec.part_number + "]"));
      var holes = ROOT.State.getComponentMountingHolesPlate(cmp);
      for (var hi = 0; hi < holes.length; hi++) {
        var hl = holes[hi];
        parts.push(["0", "CIRCLE", "8", "_AI_CNC_DRILLING", "62", "4", "10", hl.x.toFixed(2), "20", hl.y.toFixed(2), "30", "0.0", "40", (hl.dia_mm / 2).toFixed(2)].join("\r\n"));
      }
      if (spec.safety_clearance_mm) {
        var sc = spec.safety_clearance_mm;
        if (sc.top > 0) parts.push(dxfRect("_AI_SAFETY_CLEARANCE", 1, cmp.x_mm, cmp.y_mm + spec.height_mm, spec.width_mm, sc.top));
        if (sc.bottom > 0) parts.push(dxfRect("_AI_SAFETY_CLEARANCE", 1, cmp.x_mm, cmp.y_mm - sc.bottom, spec.width_mm, sc.bottom));
      }
    }
    // Copper Busbars
    for (var b = 0; b < state.busbars.length; b++) {
      var bb = state.busbars[b];
      if (bb.points && bb.points.length >= 2) {
        parts.push(dxfPolylinePts("_AI_3D_05_BUSBARS_COPPER", 30, bb.points, false));
        parts.push(dxfText("_AI_3D_05_BUSBARS_COPPER", 30, bb.points[0].x + 5, bb.points[0].y + 8, 9, bb.tag + " " + bb.spec_label));
      }
    }
    // Coded Wires
    var phAci = { L1: 1, L2: 2, L3: 5, N: 4, PE: 3, CTRL: 30 };
    for (var w = 0; w < state.wires.length; w++) {
      var wr = state.wires[w];
      if (wr.route_pts && wr.route_pts.length >= 2) {
        parts.push(dxfPolylinePts("_AI_3D_06_WIRING", phAci[wr.phase] || 7, wr.route_pts, false));
        parts.push(dxfText("_AI_3D_06_WIRING", 2, wr.route_pts[0].x + 2, wr.route_pts[0].y + 4, 6, wr.code));
      }
    }

    // Inner Hinged Door / Deadfront Panel & CNC Cutouts (v2.9.0)
    if (!state.layers || state.layers.inner_door !== false) {
      var idM = 18;
      var idW = Math.max(100, (enc.width_mm || 1000) - idM * 2);
      var idH = Math.max(100, (enc.height_mm || 2000) - idM * 2);
      parts.push(dxfRect("_AI_3D_07_INNER_DOOR", 9, idM, idM, idW, idH));
      var cutouts = ROOT.State.getInnerDoorCutouts ? ROOT.State.getInnerDoorCutouts() : [];
      for (var k = 0; k < cutouts.length; k++) {
        var cut = cutouts[k];
        var col = cut.kind === "meter_cutout" ? 4 : 8;
        parts.push(dxfRect("_AI_INNER_DOOR_CUTOUTS", col, cut.x_mm, cut.y_mm, cut.w_mm, cut.h_mm));
        parts.push(dxfText("_AI_INNER_DOOR_CUTOUTS", col, cut.x_mm + 2, cut.y_mm + cut.h_mm + 3, 7,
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
      })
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
    return "\uFEFF" + rows.map(function (r) {
      return r.map(function (cell) { return '"' + String(cell).replace(/"/g, '""') + '"'; }).join(",");
    }).join("\r\n");
  }

  function buildWireCutListCsv(state) {
    var rows = [["#", "Ferrule Code", "Phase", "From Device", "From Term", "To Device", "To Term", "Size (mm2)", "Length (mm)", "Length (m)"]];
    for (var i = 0; i < state.wires.length; i++) {
      var w = state.wires[i];
      var c1 = ROOT.State.findCompByUid(w.from_uid);
      var c2 = ROOT.State.findCompByUid(w.to_uid);
      rows.push([
        i + 1, w.code, w.phase, c1 ? c1.tag : "", w.from_term, c2 ? c2.tag : "", w.to_term,
        w.size_mm2, w.length_mm, (w.length_mm / 1000).toFixed(2)
      ]);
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

  ROOT.Exporters = {
    buildDxfString: buildDxfString,
    buildAiEngPanelJson: buildAiEngPanelJson,
    buildUnifiedCatalogJson: buildUnifiedCatalogJson,
    buildBomCsv: buildBomCsv,
    buildWireCutListCsv: buildWireCutListCsv,
    buildCncDrillingCsv: buildCncDrillingCsv,
    buildCsvImportTemplate: buildCsvImportTemplate,
    exportDxf: function (state) { return triggerDownload(state.panelName + ".dxf", "application/dxf", buildDxfString(state)); },
    exportAiEngPanelJson: function (state) { return triggerDownload(state.panelName + "_aiengpanel.json", "application/json", buildAiEngPanelJson(state)); },
    exportUnifiedCatalogJson: function () { return triggerDownload("switchgear_3d_catalog.json", "application/json", buildUnifiedCatalogJson()); },
    exportBomCsv: function (state) { return triggerDownload(state.panelName + "_BOM.csv", "text/csv;charset=utf-8", buildBomCsv(state)); },
    exportWireCutListCsv: function (state) { return triggerDownload(state.panelName + "_WireCutList.csv", "text/csv;charset=utf-8", buildWireCutListCsv(state)); },
    exportCncDrillingCsv: function (state) { return triggerDownload(state.panelName + "_CNC_Drilling.csv", "text/csv;charset=utf-8", buildCncDrillingCsv(state)); },
    exportCsvTemplate: function () { return triggerDownload("schneider_catalog_template.csv", "text/csv;charset=utf-8", buildCsvImportTemplate()); },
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
