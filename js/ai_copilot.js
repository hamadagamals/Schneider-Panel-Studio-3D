(function (global) {
  "use strict";

  var ROOT = global.PanelStudio = global.PanelStudio || {};
  var SETTINGS_KEY = "schneider_panel_studio_ai_settings_v1";

  var settings = {
    provider: "local", // local | gemini | openai
    apiKey: "",
    model: "",
    includeVision: true
  };

  function loadSettings() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          settings.provider = parsed.provider || "local";
          settings.apiKey = parsed.apiKey || "";
          settings.model = parsed.model || "";
          settings.includeVision = parsed.includeVision !== false;
        }
      }
    } catch (e) { }
    return settings;
  }

  function saveSettings(patch) {
    if (patch && typeof patch === "object") {
      if (typeof patch.provider === "string") settings.provider = patch.provider;
      if (typeof patch.apiKey === "string") settings.apiKey = patch.apiKey.trim();
      if (typeof patch.model === "string") settings.model = patch.model.trim();
      if (typeof patch.includeVision === "boolean") settings.includeVision = patch.includeVision;
    }
    try {
      if (global.localStorage) {
        global.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      }
    } catch (e) { }
    return settings;
  }

  function buildDigitalTwinPrompt() {
    var st = ROOT.State.get();
    var stats = ROOT.State.computeThermalAndStats();
    var twin = JSON.parse(ROOT.Exporters.buildAiEngPanelJson(st));
    twin.thermal_iec60890 = {
      ambient_c: stats.ambientC,
      mounting_type: stats.mountingType,
      total_watts: stats.totalWatts,
      delta_t_c: stats.deltaT,
      top_internal_temp_c: stats.topTempC,
      max_internal_c: stats.maxInternalC,
      door_clearance_mm: stats.doorClearanceMm,
      spare_space_pct: stats.spareSpacePct,
      total_weight_kg: stats.totalWeightKg,
      collisions: stats.collisions.details,
      safety_violations: stats.safetyViolations.details,
      derating_warnings: stats.deratingRows.filter(function (r) { return r.is_warn; })
    };
    return JSON.stringify(twin, null, 2);
  }

  function runFullEngineeringAudit() {
    var st = ROOT.State.get();
    var stats = ROOT.State.computeThermalAndStats();
    var safety = stats.safetyViolations || { count: 0, details: [] };
    var lines = [];

    lines.push("📋 تقرير الفحص الهندسي الذكي — " + st.panelName + " (" + st.enclosure.series + ")");
    lines.push("━━━━━━━━━━━━━━━━━━━━━━");

    // 1. Collisions
    if (stats.collisions.count === 0) {
      lines.push("✅ التصادمات الميكانيكية: 0 تصادمات (كل القواطع والمجاري متباعدة بسلاسة).");
    } else {
      lines.push("❌ التصادمات (" + stats.collisions.count + "): " + stats.collisions.details.join(" | "));
    }

    // 2. Safety Arc Clearances (D1/D2)
    if (safety.count === 0) {
      lines.push("✅ خلوص القوس والأمان (Schneider B-6): مطابق للمواصفة (0 مخالفات).");
    } else {
      lines.push("⚠️ خلوص الأمان D1/D2 (" + safety.count + "): " + safety.details.join(" | "));
    }

    // 3. Door Clearance including Toggle C3
    if (stats.doorClearanceMm >= 25) {
      lines.push("✅ خلوص الباب (بشاملة مقبض القاطع C3): +" + stats.doorClearanceMm + " mm.");
    } else {
      lines.push("❌ خلوص الباب ضيق جداً: " + stats.doorClearanceMm + " mm (عمق القاطع/المقبض C3 قريب أو يصطدم بالباب!).");
    }

    // 4. Thermal IEC 60890
    var fanTxt = stats.needsCoolingUnit
      ? "🔴 يلزم وحدة تكييف للوحة (ClimaSys CU 800-1500W)"
      : (stats.recommendedFan ? "💨 مقترح مروحة " + stats.recommendedFan.series + " (" + stats.requiredAirflowM3h + " m³/h)" : "التهوية الطبيعية كافية ✓");
    lines.push((stats.topTempC > stats.maxInternalC ? "⚠️" : "✅") + " الحرارة IEC 60890: خارجية " + stats.ambientC + "°C → سقف اللوحة " + stats.topTempC + "°C (ΔT +" + stats.deltaT + "°C) | الفقد " + stats.totalWatts + "W / حد طبيعي " + stats.maxDissipationW + "W | " + fanTxt);

    // 5. EasyPact CVS / Breaker Derating
    var warns = stats.deratingRows.filter(function (r) { return r.is_warn; });
    if (warns.length === 0) {
      lines.push("✅ مقنن القواطع الحراري (Derating @ " + stats.topTempC + "°C): القواطع تعمل بكامل سعتها بدون هبوط.");
    } else {
      var wList = warns.map(function (w) { return w.tag + ": " + w.rated_amps + "A→" + w.effective_amps + "A (-" + w.drop_pct + "%)"; }).join("، ");
      lines.push("⚠️ هبوط السعة بالحرارة (Derating @ " + stats.topTempC + "°C): " + wList);
    }

    // 6. Busbar Ampacity Check
    var mainIn = null;
    for (var i = 0; i < st.components.length; i++) {
      var c = st.components[i];
      var sp = ROOT.State.getCompSpec(c);
      if (sp && (c.tag === "QFMAIN" || sp.category === "acb" || sp.category === "mccb")) {
        if (!mainIn || sp.rated_amps > mainIn.amps) mainIn = { tag: c.tag, amps: sp.rated_amps };
      }
    }
    if (st.busbars.length > 0 && mainIn) {
      var mainBars = st.busbars.filter(function (b) { return b.tag.indexOf("BB-") === 0; });
      if (mainBars.length === 0) mainBars = st.busbars;
      var minBarA = Math.min.apply(null, mainBars.map(function (b) { return Math.round(b.ampacity_a * stats.busbarDeratingFactor); }));
      if (minBarA >= mainIn.amps) {
        lines.push("✅ البارات النحاس: السعة المصححة بالحرارة " + minBarA + "A تغطي الرئيسي " + mainIn.tag + " (" + mainIn.amps + "A).");
      } else {
        lines.push("❌ تحذير بارات النحاس: السعة المصححة " + minBarA + "A أقل من القاطع الرئيسي " + mainIn.amps + "A!");
      }
    }

    // 7. Space & Weight
    lines.push("📐 استغلال اللوحة: " + stats.occupiedPct + "% مستخدم | " + stats.spareSpacePct + "% مساحة احتياطية (Spare) | الوزن التقديري للأجهزة: " + stats.totalWeightKg + " kg.");
    return lines.join("\n");
  }

  function findBestComponentMatch(queryText) {
    var all = ROOT.Catalog.getAllComponents();
    var q = String(queryText || "").toUpperCase();

    // Exact part number match first
    for (var i = 0; i < all.length; i++) {
      var pn = all[i].part_number.toUpperCase();
      if (q.indexOf(pn) >= 0) return all[i];
    }

    var want4P = /\b4\s*P\b|4\s*أقطاب|رباعي/i.test(q);
    var wantBS = /100BS|\bBS\b/i.test(q);
    var wantETS = /\bETS\b|ELECTRONIC|إلكتروني|الكتروني/i.test(q);
    var wantCVS = /\bCVS/i.test(q) || /EASYPACT/i.test(q);
    var wantNsxm = /NSXM/i.test(q);
    var wantNsx = /\bNSX/i.test(q);
    var wantVigi = /VIGI|تسريب|4\.1|4\.2|4\.3/i.test(q);
    var wantLcd = /\bLCD\b|5\.2|5\.3|MICROLOGIC\s*5/i.test(q);
    var wantContactor = /CONTACTOR|كونتاكتور|LC1D/i.test(q);
    var wantMcb = /\bMCB\b|فرعي|ACTI9|IC60/i.test(q);
    var wantVfd = /\bVFD\b|إنفرتر|انفرتر|ATV/i.test(q);
    var wantCt = /\bCT\b|METSECT|محول\s*تيار/i.test(q);
    var wantMeter = /METER|PM2120|PM5350|METSEPM|عداد|قياس/i.test(q);
    var ampMatch = q.match(/(?:CVS|NSXM|NSX)?\s*(6|10|16|20|25|32|40|50|63|80|100|125|160|200|250|320|400|500|570|630|800|1600)\s*(?:[BFNH])?\s*A?\b/);
    var wantAmps = ampMatch ? parseInt(ampMatch[1], 10) : 0;

    var best = null;
    var bestScore = -1;
    for (var j = 0; j < all.length; j++) {
      var sp = all[j];
      var hay = (sp.part_number + " " + sp.series + " " + sp.category).toUpperCase();
      var score = 0;
      if (sp.catalog_source === "LVED210011EN-2024" || sp.catalog_source === "LVPED217032EN") score += 12;
      if (wantCVS && hay.indexOf("EASYPACT CVS") >= 0) score += 45;
      if (wantNsxm && hay.indexOf("NSXM") >= 0) score += 55;
      else if (wantNsxm && hay.indexOf("NSXM") < 0) score -= 25;
      if (wantNsx && !wantNsxm && hay.indexOf("COMPACT NSX") >= 0 && hay.indexOf("NSXM") < 0) score += 45;
      if (wantVigi && hay.indexOf("VIGI") >= 0) score += 45;
      else if (wantVigi && hay.indexOf("VIGI") < 0) score -= 15;
      else if (!wantVigi && hay.indexOf("VIGI") >= 0) score -= 12;
      if (wantLcd && (hay.indexOf("5.2") >= 0 || hay.indexOf("5.3") >= 0 || hay.indexOf("LCD") >= 0)) score += 40;
      if (/\d+F\b/i.test(q) && sp.icu_ka === 36) score += 12;
      if (/\d+N\b/i.test(q) && sp.icu_ka === 50) score += 12;
      if (/\d+H\b/i.test(q) && sp.icu_ka === 70) score += 12;
      if (wantBS && hay.indexOf("CVS100BS") >= 0) score += 60;
      else if (wantBS && hay.indexOf("CVS100BS") < 0) score -= 25;
      if (wantETS && hay.indexOf("ETS") >= 0) score += 35;
      if (want4P && sp.poles === 4) score += 25;
      else if (!want4P && sp.poles === 3) score += 8;
      if (wantContactor && sp.category === "contactor") score += 50;
      if (wantMcb && sp.category === "mcb") score += 45;
      if (wantVfd && sp.category === "vfd") score += 50;
      if (wantCt && sp.visual_style === "ct_din") score += 60;
      if (wantMeter && sp.category === "meter") score += 50;
      if (/PM2120/i.test(q) && hay.indexOf("PM2120") >= 0) score += 65;
      if (/PM5350/i.test(q) && hay.indexOf("PM5350") >= 0) score += 65;
      if (wantAmps > 0) {
        if (sp.rated_amps === wantAmps) score += 45;
        else score -= Math.min(20, Math.abs(sp.rated_amps - wantAmps) / 10);
      }
      if (score > bestScore) {
        bestScore = score;
        best = sp;
      }
    }
    return bestScore > 15 ? best : null;
  }

  function ltrIso(s) {
    return "\u2066" + String(s || "") + "\u2069";
  }

  function executeActions(actions) {
    if (!Array.isArray(actions) || actions.length === 0) return [];
    var log = [];
    for (var i = 0; i < actions.length; i++) {
      var act = actions[i];
      if (!act || !act.action) continue;
      var type = String(act.action).toLowerCase();
      if (type === "add_component") {
        var sp = ROOT.Catalog.findComponent(act.part_number) || findBestComponentMatch(act.part_number || act.query || "");
        if (sp) {
          var added = ROOT.State.addComponent(sp.part_number, typeof act.x_mm === "number" ? act.x_mm : undefined, typeof act.y_mm === "number" ? act.y_mm : undefined, act.tag);
          if (added && (act.mount_plane === "inner_door" || act.mount_plane === "plate")) {
            ROOT.State.updateComponentProperties(added.uid, { mount_plane: act.mount_plane });
          }
          if (added) log.push("تمت إضافة " + added.tag + " (" + sp.part_number + " — " + ltrIso(sp.width_mm + "×" + sp.height_mm + "×" + sp.depth_mm + " mm") + ")");
        }
      } else if (type === "set_mount_plane" && act.tag) {
        var mpSt = ROOT.State.get();
        var mpPlane = act.mount_plane === "inner_door" ? "inner_door" : "plate";
        for (var mc = 0; mc < mpSt.components.length; mc++) {
          if (mpSt.components[mc].tag.toUpperCase() === String(act.tag).toUpperCase()) {
            ROOT.State.updateComponentProperties(mpSt.components[mc].uid, { mount_plane: mpPlane });
            log.push("تم نقل " + mpSt.components[mc].tag + " إلى " + (mpPlane === "inner_door" ? "الباب الداخلي (التقفيلة)" : "البليتة"));
            break;
          }
        }
      } else if (type === "move_component" && act.tag) {
        var st = ROOT.State.get();
        for (var c = 0; c < st.components.length; c++) {
          if (st.components[c].tag.toUpperCase() === String(act.tag).toUpperCase()) {
            ROOT.State.moveComponent(st.components[c].uid, act.x_mm, act.y_mm, true);
            log.push("تم تحريك " + act.tag + " إلى (" + act.x_mm + ", " + act.y_mm + ")");
            break;
          }
        }
      } else if (type === "set_environment") {
        ROOT.State.setEnvironment(act);
        log.push("تم تحديث بيئة التشغيل (درجة حرارة خارجية: " + ROOT.State.get().environment.ambient_c + "°C)");
      } else if (type === "change_enclosure") {
        var enc = null;
        if (act.part_number) {
          enc = ROOT.Catalog.ENCLOSURES.filter(function (e) { return e.part_number.toUpperCase() === String(act.part_number).toUpperCase(); })[0];
        }
        if (!enc && act.width_mm && act.height_mm) {
          enc = {
            part_number: "CUSTOM_" + act.width_mm + "x" + act.height_mm + "x" + (act.depth_mm || 400),
            manufacturer: "Custom",
            series: "Custom " + act.width_mm + "x" + act.height_mm + "x" + (act.depth_mm || 400),
            width_mm: act.width_mm,
            height_mm: act.height_mm,
            depth_mm: act.depth_mm || 400,
            ip_rating: "IP55"
          };
        }
        if (enc) {
          ROOT.State.changeEnclosure(enc);
          log.push("تم تغيير الدولاب إلى " + enc.series);
        }
      } else if (type === "add_busbar") {
        var pl = ROOT.State.get().plate;
        ROOT.State.addBusbar(act.phase || "L1", act.spec || "40x5 Cu", act.x1_mm || 90, act.y1_mm || Math.round(pl.height_mm * 0.65), act.x2_mm || (pl.width_mm - 90), act.y2_mm || Math.round(pl.height_mm * 0.65), !!act.bent);
        log.push("تمت إضافة بارة " + (act.phase || "L1") + " (" + (act.spec || "40x5 Cu") + ")");
      } else if (type === "move_busbar") {
        var bSt = ROOT.State.get();
        var tb = null;
        if (act.uid) tb = ROOT.State.findBusbarByUid(act.uid);
        if (!tb && act.tag) tb = bSt.busbars.filter(function (x) { return String(x.tag).toUpperCase() === String(act.tag).toUpperCase(); })[0];
        if (!tb && bSt.selection && bSt.selection.type === "busbar") tb = ROOT.State.findBusbarByUid(bSt.selection.uid);
        if (!tb && bSt.busbars.length > 0) tb = bSt.busbars[0];
        if (tb && ROOT.State.moveBusbar(tb.uid, act.dx_mm || 0, act.dy_mm || 0, true)) {
          log.push("تم تحريك البارة " + tb.tag + " (" + (act.dx_mm || 0) + ", " + (act.dy_mm || 0) + " mm)");
        }
      } else if (type === "rotate_busbar") {
        var rSt = ROOT.State.get();
        var rb = null;
        if (act.uid) rb = ROOT.State.findBusbarByUid(act.uid);
        if (!rb && act.tag) rb = rSt.busbars.filter(function (x) { return String(x.tag).toUpperCase() === String(act.tag).toUpperCase(); })[0];
        if (!rb && rSt.selection && rSt.selection.type === "busbar") rb = ROOT.State.findBusbarByUid(rSt.selection.uid);
        if (!rb && rSt.busbars.length > 0) rb = rSt.busbars[0];
        if (rb && ROOT.State.rotateBusbar90(rb.uid)) {
          log.push("تم تدوير البارة " + rb.tag + " 90°");
        }
      } else if (type === "add_rail") {
        var addedR = ROOT.State.addDinRail(
          typeof act.y_mm === "number" ? act.y_mm : undefined,
          typeof act.x_start_mm === "number" ? act.x_start_mm : undefined,
          typeof act.x_end_mm === "number" ? act.x_end_mm : undefined,
          act.label
        );
        if (addedR) log.push("تمت إضافة قضيب " + addedR.id + " عند ارتفاع " + addedR.y_mm + " mm");
      } else if (type === "add_duct") {
        var addedD = ROOT.State.addCableDuct(
          act.orientation || "H",
          typeof act.x_mm === "number" ? act.x_mm : undefined,
          typeof act.y_mm === "number" ? act.y_mm : undefined,
          typeof act.width_mm === "number" ? act.width_mm : undefined,
          typeof act.height_mm === "number" ? act.height_mm : undefined,
          typeof act.depth_mm === "number" ? act.depth_mm : undefined
        );
        if (addedD) log.push("تمت إضافة مجرى الأسلاك " + addedD.id + " (" + addedD.width_mm + "×" + addedD.height_mm + "×" + addedD.depth_mm + " mm)");
      } else if (type === "auto_organize") {
        ROOT.State.autoOrganizePanel();
        log.push("تم تنظيم جميع مكونات اللوحة تلقائياً.");
      } else if (type === "toggle_layer" && act.layer) {
        ROOT.State.setLayerVisible(act.layer, act.visible !== false);
        log.push("تم تحديث طبقة " + act.layer);
      } else if (type === "recode_wires") {
        ROOT.State.recodeAllWires(act.scheme || "circuit_phase");
        log.push("تم إعادة ترميز الأسلاك بنظام " + (act.scheme || "circuit_phase"));
      }
    }
    return log;
  }

  function resolveEngineeringTarget(txt) {
    var s = String(txt || "");
    var st = ROOT.State.get();
    var ampM = s.match(/(\d+(?:\.\d+)?)\s*(?:a\b|amp|أمبير|امبير)/i);
    if (ampM) {
      var aVal = Math.round(parseFloat(ampM[1]));
      return { amps: aVal, loadKw: 0, label: aVal + "A (المحدد في سؤالك)", comp: null, spec: null, source: "explicit_amps" };
    }
    var kwM = s.match(/(\d+(?:\.\d+)?)\s*(?:kw\b|كيلو\s*وات|ك\.?\s*و)/i);
    if (kwM) {
      var kw = parseFloat(kwM[1]);
      var kwAmps = Math.ceil((kw * 1000) / (Math.sqrt(3) * 400 * 0.85));
      return { amps: kwAmps, loadKw: kw, label: kw + " kW (~" + kwAmps + "A @ 400V, PF 0.85)", comp: null, spec: null, source: "explicit_kw" };
    }
    var kvaM = s.match(/(\d+(?:\.\d+)?)\s*(?:kva\b|كيلو\s*فولت\s*أمبير)/i);
    if (kvaM) {
      var kva = parseFloat(kvaM[1]);
      var kvaAmps = Math.ceil((kva * 1000) / (Math.sqrt(3) * 400));
      return { amps: kvaAmps, loadKw: Math.round(kva * 0.85 * 10) / 10, label: kva + " kVA (~" + kvaAmps + "A @ 400V)", comp: null, spec: null, source: "explicit_kva" };
    }
    var hpM = s.match(/(\d+(?:\.\d+)?)\s*(?:hp\b|حصان)/i);
    if (hpM) {
      var hp = parseFloat(hpM[1]);
      var hpKw = Math.round(hp * 0.746 * 10) / 10;
      var hpAmps = Math.ceil((hpKw * 1000) / (Math.sqrt(3) * 400 * 0.85));
      return { amps: hpAmps, loadKw: hpKw, label: hp + " HP (" + hpKw + " kW ~" + hpAmps + "A)", comp: null, spec: null, source: "explicit_hp" };
    }

    if (st.selection && st.selection.type === "component") {
      for (var i = 0; i < st.components.length; i++) {
        if (st.components[i].uid === st.selection.uid) {
          var selC = st.components[i];
          var selSp = ROOT.State.getCompSpec(selC);
          if (selSp && selSp.rated_amps > 0) {
            return {
              amps: selSp.rated_amps,
              loadKw: 0,
              label: selC.tag + " (" + selSp.series + " — " + selSp.rated_amps + "A)",
              comp: selC,
              spec: selSp,
              source: "selected"
            };
          }
        }
      }
    }

    var bestC = null, bestSp = null;
    for (var j = 0; j < st.components.length; j++) {
      var c = st.components[j];
      var sp = ROOT.State.getCompSpec(c);
      if (!sp || !sp.rated_amps) continue;
      if (sp.category === "acb" || sp.category === "mccb" || sp.category === "mcb") {
        if (c.tag === "QFMAIN" && !bestC) {
          bestC = c; bestSp = sp;
        } else if (!bestSp || (bestC.tag !== "QFMAIN" && sp.rated_amps > bestSp.rated_amps)) {
          bestC = c; bestSp = sp;
        } else if (c.tag === "QFMAIN" && bestSp && sp.rated_amps >= bestSp.rated_amps) {
          bestC = c; bestSp = sp;
        }
      }
    }
    if (bestC && bestSp) {
      return {
        amps: bestSp.rated_amps,
        loadKw: 0,
        label: bestC.tag + " (" + bestSp.series + " — " + bestSp.rated_amps + "A)",
        comp: bestC,
        spec: bestSp,
        source: "main"
      };
    }
    return { amps: 0, loadKw: 0, label: "اللوحة الحالية فارغة", comp: null, spec: null, source: "none" };
  }

  function pickBusbarsForAmps(targetAmps, deratingFactor) {
    var bars = ROOT.Catalog.COPPER_BUSBARS || [];
    var k = Math.max(0.4, Math.min(1, parseFloat(deratingFactor) || 1));
    var deratedCap = function (b) { return Math.round(b.ampacity_a * k); };
    var exact = bars[bars.length - 1] || null;
    var nominal35 = bars[bars.length - 1] || null;
    var spare25 = bars[bars.length - 1] || null;

    for (var i = 0; i < bars.length; i++) {
      if (bars[i].ampacity_a >= targetAmps) { nominal35 = bars[i]; break; }
    }
    for (var j = 0; j < bars.length; j++) {
      if (deratedCap(bars[j]) >= targetAmps) { exact = bars[j]; break; }
    }
    var target25 = Math.ceil(targetAmps * 1.25);
    for (var s = 0; s < bars.length; s++) {
      if (deratedCap(bars[s]) >= target25) { spare25 = bars[s]; break; }
    }

    var sPhase = exact ? exact.area_mm2 : 0;
    var peMinArea = sPhase <= 16 ? sPhase : (sPhase <= 35 ? 16 : sPhase / 2);
    var peBar = bars[bars.length - 1] || null;
    for (var p = 0; p < bars.length; p++) {
      if (bars[p].area_mm2 >= peMinArea) { peBar = bars[p]; break; }
    }
    return {
      exact: exact,
      nominal35: nominal35,
      spare25: spare25,
      peMinArea: Math.round(peMinArea * 10) / 10,
      peBar: peBar,
      deratedCap: deratedCap
    };
  }

  function pickCableForAmps(targetAmps, ambientC) {
    var tbl = [
      [1.5, 22], [2.5, 30], [4, 40], [6, 51], [10, 70], [16, 94],
      [25, 119], [35, 148], [50, 180], [70, 232], [95, 282], [120, 328],
      [150, 379], [185, 434], [240, 514], [300, 593]
    ];
    var amb = parseFloat(ambientC);
    if (isNaN(amb)) amb = 35;
    var kTemp = amb <= 30 ? 1.0 : (amb <= 35 ? 0.96 : (amb <= 40 ? 0.91 : (amb <= 45 ? 0.87 : (amb <= 50 ? 0.82 : 0.76))));
    var maxRuns = targetAmps > 400 ? 4 : 2;
    var limitIdx = targetAmps > 400 ? tbl.length - 2 : tbl.length - 1; // prefer <= 240mm² for parallel runs > 400A
    for (var runs = 1; runs <= maxRuns; runs++) {
      for (var i = 0; i <= limitIdx; i++) {
        var cap = Math.round(runs * tbl[i][1] * kTemp);
        if (cap >= targetAmps) {
          var size = tbl[i][0];
          var peSize = size <= 16 ? size : (size <= 35 ? 16 : Math.max(16, Math.round(size / 2)));
          return { runs: runs, sizeMm2: size, peSizeMm2: peSize, effectiveCapA: cap, kTemp: kTemp, ambientC: amb };
        }
      }
    }
    var last = tbl[tbl.length - 1];
    return {
      runs: 4,
      sizeMm2: last[0],
      peSizeMm2: 150,
      effectiveCapA: Math.round(4 * last[1] * kTemp),
      kTemp: kTemp,
      ambientC: amb
    };
  }

  function answerEngineeringQuestion(txt, low) {
    // Never intercept explicit state-mutating commands
    if (/^(?:أضف|اضف|ضف|ضع|ركب|ارسم|حرك|ارفع|نزل|اقلب|دور|احذف|امسح|تنظيم|رتب|تفعيل|add|insert|move|rotate|delete|remove|draw)\b/i.test(low)) {
      return null;
    }
    // Never intercept UI control / troubleshooting help questions ("لية مش عارف اتحكم...")
    if (/(?:مش عارف|اتحكم|أتحكم|مقدرش|ما بقدرش)/i.test(low) && !/مساحة|مقطع|كابل|كيلو|حصان|حرارة|مروحة/i.test(low)) {
      return null;
    }
    var isSizingOrCalc = /مساحة|مقطع|مقاس|حجم|مطلوب|مطلوبة|توصيل|توصيلة|سعة|يتحمل|يناسب|مناسب|اختار|اختر|حساب|احسب|أحسب|تقدير|توصية|مواصفات|معلومات|(?:^|[\s،؟?!])(?:كم|كام|قد\s*إيه|قد\s*ايه|ما\s*هو|ما\s*هي|ايه|إيه|هل)(?=$|[\s،؟?!])|\b(?:size|sizing|area|cross|calc|calculate|recommend|what|which|how much|ampacity)\b/i.test(low);
    if (!isSizingOrCalc) return null;

    var st = ROOT.State.get();
    var stats = ROOT.State.computeThermalAndStats();

    // Branch 1: Copper Busbar Sizing
    if (/نحاس|بارة|بارات|بارت|البار|نحاسية|busbar|copper|\bcu\b/i.test(low)) {
      var target = resolveEngineeringTarget(txt);
      if (target.amps <= 0) {
        return {
          text: "ℹ️ " + target.label + "، ولا يوجد قاطع محدد لحساب مساحة النحاس له.\nأضف قاطعاً على اللوحة أو اسأل بالتيار مباشرة مثل: «كم مساحة النحاس لـ 630 أمبير؟».",
          appliedCount: 0,
          mode: "local"
        };
      }
      var res = pickBusbarsForAmps(target.amps, stats.busbarDeratingFactor);
      var ex = res.exact;
      var exCap = res.deratedCap(ex);
      var curDensity = Math.round((target.amps / Math.max(1, ex.area_mm2)) * 100) / 100;
      var sp = res.spare25;
      var spCap = res.deratedCap(sp);

      var out = [];
      out.push("🟧 الحساب الهندسي لمقطع بارات النحاس (DIN 43671 / IEC 61439):");
      out.push("• القاطع / الحمل المرجعي: " + ltrIso(target.label));
      out.push("• ظروف اللوحة الحالية: حرارة خارجية " + stats.ambientC + "°C → سقف اللوحة " + stats.topTempC + "°C (معامل خفض النحاس: " + stats.busbarDeratingFactor + ")");
      out.push("");
      out.push("✅ المقاس المطلوب والمعتمد حرارياً لكل فاز (L1, L2, L3):");
      out.push("• البارة القياسية: " + ltrIso(ex.spec) + " ← مساحة المقطع " + ltrIso(ex.area_mm2 + " mm²"));
      out.push("• التحمل الاسمي عند 35°C: " + ex.ampacity_a + "A | المصحح عند " + stats.topTempC + "°C: " + exCap + "A (كثافة التيار " + curDensity + " A/mm²)");
      if (res.nominal35 && res.nominal35.spec !== ex.spec) {
        out.push("• ملاحظة حرارية: عند 35°C نظرياً يكفي " + ltrIso(res.nominal35.spec) + " (" + res.nominal35.area_mm2 + " mm² / " + res.nominal35.ampacity_a + "A)، لكن بعد التصحيح لحرارة السقف يُلزم الترقية إلى " + ltrIso(ex.spec) + ".");
      }
      if (sp && sp.spec !== ex.spec) {
        out.push("• خيار بمعامل أمان/توسعة +25%: " + ltrIso(sp.spec) + " (" + sp.area_mm2 + " mm² — يتحمل " + spCap + "A بعد التصحيح).");
      }
      out.push("• بارة النيوترال (N): " + ltrIso(ex.spec) + " (100% للأحمال غير الخطية) أو ≥50% للأحمال المتزنة.");
      out.push("• بارة الأرضي (PE حسب IEC 61439): حد أدنى " + res.peMinArea + " mm² ← أقرب قياسي بالكتالوج " + ltrIso(res.peBar.spec) + " (" + res.peBar.area_mm2 + " mm²).");

      if (st.busbars && st.busbars.length > 0) {
        var mainBars = st.busbars.filter(function (b) { return b.tag.indexOf("BB-") === 0; });
        if (mainBars.length === 0) mainBars = st.busbars;
        var minBar = mainBars[0];
        for (var bi = 1; bi < mainBars.length; bi++) {
          if (mainBars[bi].ampacity_a < minBar.ampacity_a) minBar = mainBars[bi];
        }
        var curDerated = Math.round(minBar.ampacity_a * stats.busbarDeratingFactor);
        out.push("");
        out.push("🔎 مقارنة مع البارات المرسومة حالياً باللوحة (" + st.busbars.length + " بارات):");
        out.push("• البارة الرئيسية الحالية: " + minBar.tag + " (" + ltrIso(minBar.spec_label) + " — مصححة " + curDerated + "A) ← " + (curDerated >= target.amps ? "✅ كافية وتغطي المطلوب." : "⚠️ أقل من " + target.amps + "A وتحتاج ترقية إلى " + ltrIso(ex.spec) + "!"));
      }
      out.push("\n💡 لإضافة البارة المقترحة فوراً اكتب: «أضف بارة " + ex.spec.replace(/\s*Cu$/i, "") + "»");
      return { text: out.join("\n"), appliedCount: 0, mode: "local" };
    }

    // Branch 2: Cable Sizing
    if (/كابل|كابلات|سلك|أسلاك|اسلاك|cable|wire|conductor/i.test(low)) {
      var targetCbl = resolveEngineeringTarget(txt);
      if (targetCbl.amps <= 0) {
        return {
          text: "ℹ️ اللوحة الحالية فارغة. أضف قاطعاً أو اكتب سؤالك بالتيار مثلاً: «ما مقاس الكابل المطلوب لـ 250 أمبير؟».",
          appliedCount: 0,
          mode: "local"
        };
      }
      var cbl = pickCableForAmps(targetCbl.amps, stats.ambientC);
      var cfgTxt = cbl.runs + "×(3×" + cbl.sizeMm2 + " + " + cbl.sizeMm2 + "N) + " + cbl.runs + "×" + cbl.peSizeMm2 + "mm² PE";
      var linesC = [
        "🔌 حساب مقاس الكابل المطلوب (نحاس XLPE 90°C — IEC 60364-5-52):",
        "• المرجع: " + ltrIso(targetCbl.label) + " | حرارة الجو: " + cbl.ambientC + "°C (معامل التصحيح: " + cbl.kTemp + ")",
        "• الكابل الموصى به (رباعي + أرضي): " + ltrIso(cfgTxt),
        "• السعة الفعالة بعد التصحيح الحراري: " + cbl.effectiveCapA + "A"
      ];
      if (targetCbl.spec && targetCbl.spec.min_cable_bend_mm) {
        linesC.push("• أقل مسافة ثني أمام أطراف القاطع حسب الكتالوج: " + targetCbl.spec.min_cable_bend_mm + " mm");
      }
      return { text: linesC.join("\n"), appliedCount: 0, mode: "local" };
    }

    // Branch 3: Load conversion (kW / HP / kVA) & Schneider Breaker Selection
    if (/كيلو|حصان|\bkw\b|\bkva\b|\bhp\b|حمل|موتور|محرك|قاطع|قاع|مفتاح|breaker|mccb|mcb|nsx|cvs/i.test(low)) {
      var targetBr = resolveEngineeringTarget(txt);
      if (targetBr.amps <= 0) {
        return {
          text: "ℹ️ حدد قيمة الحمل أو الأمبير في سؤالك مثلاً: «ما القاطع المناسب لحمل 100 كيلو وات؟» أو «ما القاطع المناسب لـ 250 أمبير؟».",
          appliedCount: 0,
          mode: "local"
        };
      }
      var designAmps = targetBr.source.indexOf("explicit_k") === 0 || targetBr.source === "explicit_hp"
        ? Math.ceil(targetBr.amps * 1.25)
        : targetBr.amps;
      var allComp = ROOT.Catalog.getAllComponents();
      var candidates = allComp.filter(function (sp) {
        return (sp.category === "mccb" || sp.category === "mcb" || sp.category === "acb") && sp.rated_amps >= designAmps;
      }).sort(function (a, b) {
        if (a.rated_amps !== b.rated_amps) return a.rated_amps - b.rated_amps;
        var aPref = (a.catalog_source === "LVED210011EN-2024" || a.catalog_source === "LVPED217032EN") ? 0 : 1;
        var bPref = (b.catalog_source === "LVED210011EN-2024" || b.catalog_source === "LVPED217032EN") ? 0 : 1;
        if (aPref !== bPref) return aPref - bPref;
        return (a.poles || 3) - (b.poles || 3);
      });
      var pick = candidates[0] || null;
      var busPick = pickBusbarsForAmps(pick ? pick.rated_amps : designAmps, stats.busbarDeratingFactor);
      var cblPick = pickCableForAmps(pick ? pick.rated_amps : designAmps, stats.ambientC);

      var brLines = [
        "⚡ اختيار القاطع والتوصيل من كتالوج شنايدر الرسمي:",
        "• الحمل المرجعي: " + ltrIso(targetBr.label) + (designAmps !== targetBr.amps ? " → تيار التصميم (×1.25): " + designAmps + "A" : "")
      ];
      if (pick) {
        brLines.push("• القاطع الأنسب: " + pick.series + " (" + ltrIso(pick.part_number) + ")");
        brLines.push("• المواصفات الحقيقية: " + pick.rated_amps + "A | " + pick.poles + "P | Icu=" + pick.icu_ka + "kA | المقاس 1:1 = " + ltrIso(pick.width_mm + "×" + pick.height_mm + "×" + pick.depth_mm + " mm"));
      } else {
        brLines.push("• التيار المطلوب (" + designAmps + "A) أكبر من قواطع الموديولات الفردية — يلزم قاطع هوائي ACB (MasterPact).");
      }
      brLines.push("• بارة النحاس المقترحة: " + ltrIso(busPick.exact.spec) + " (" + busPick.exact.area_mm2 + " mm²)");
      brLines.push("• الكابل المقترح (XLPE @ " + stats.ambientC + "°C): " + ltrIso(cblPick.runs + "×" + cblPick.sizeMm2 + " mm²"));
      if (pick) brLines.push("\n💡 لإضافته مباشرة على اللوحة اكتب: «أضف قاطع " + pick.part_number + "»");
      return { text: brLines.join("\n"), appliedCount: 0, mode: "local" };
    }

    // Branch 4: Thermal / Cooling / Fan / Derating Q&A
    if (/حرارة|تبريد|مروحة|تهوية|فقد|واط|وات|derating|thermal|cooling|fan|heat/i.test(low) && !/(?:حرارة|ambient|temp|temperature|جو)[^\d]*(\d{2})/.test(low)) {
      var warnList = stats.deratingRows.filter(function (r) { return r.is_warn; });
      var fanStatus = stats.needsCoolingUnit
        ? "🔴 يلزم وحدة تكييف للوحة (ClimaSys CU)"
        : (stats.recommendedFan ? "💨 نحتاج مروحة: " + stats.recommendedFan.series + " (" + stats.requiredAirflowM3h + " m³/h)" : "✅ التهوية الطبيعية كافية ولا تحتاج مروحة حالياً");
      var tLines = [
        "🌡️ التحليل الحراري المباشر للوحة (IEC 60890):",
        "• حرارة الجو الخارجية: " + stats.ambientC + "°C | منتصف اللوحة: " + stats.midTempC + "°C | سقف اللوحة: " + stats.topTempC + "°C (ΔT +" + stats.deltaT + "°C)",
        "• الفقد الحراري الكلي: " + stats.totalWatts + "W / حد التبديد الطبيعي للدولاب: " + stats.maxDissipationW + "W",
        "• حالة التبريد: " + fanStatus,
        "• معامل تصحيح النحاس: " + stats.busbarDeratingFactor + (warnList.length ? " | قواطع متأثرة بالخفض: " + warnList.map(function (w) { return w.tag + "→" + w.effective_amps + "A"; }).join("، ") : " | ✅ كل القواطع تعمل بكامل مقننها بدون هبوط.")
      ];
      return { text: tLines.join("\n"), appliedCount: 0, mode: "local" };
    }

    // Branch 5: Panel Overview / Dimensions / Weight / Space / Standards Q&A
    if (/أبعاد|ابعاد|وزن|عدد|مكونات|أجهزة|اجهزة|فراغ|احتياطي|دولاب|خزانة|لوحة|selectivity|انتقائية|61439|60890|مواصفة/i.test(low)) {
      var enc = st.enclosure || {};
      var tgtO = resolveEngineeringTarget(txt);
      var ovLines = [
        "📐 ملخص المواصفات والأبعاد الحقيقية (1:1) للوحة " + st.panelName + ":",
        "• الدولاب: " + (enc.series || "-") + " | المقاس: " + ltrIso((enc.width_mm || 0) + "×" + (enc.height_mm || 0) + "×" + (enc.depth_mm || 0) + " mm") + " | الحماية: " + (enc.ip_rating || "IP55"),
        "• لوحة التثبيت (Mounting Plate): " + ltrIso(Math.round(st.plate.width_mm) + "×" + Math.round(st.plate.height_mm) + " mm") + " | خلوص الباب C3: +" + stats.doorClearanceMm + " mm",
        "• المكونات: " + st.components.length + " جهاز | " + st.busbars.length + " بارة نحاس | " + st.wires.length + " سلك | الوزن التقديري: " + stats.totalWeightKg + " kg",
        "• استغلال المساحة: " + stats.occupiedPct + "% مستخدم | " + stats.spareSpacePct + "% احتياطي (Spare)",
        "• المرجع القياسي: IEC 61439-1/2 + خلوص القوس Schneider B-6" + (tgtO.amps > 0 ? " | القاطع الرئيسي: " + ltrIso(tgtO.label) : "")
      ];
      return { text: ovLines.join("\n"), appliedCount: 0, mode: "local" };
    }

    return null;
  }

  function executeLocalCommand(promptText) {
    var txt = String(promptText || "").trim();
    var low = txt.toLowerCase();
    if (!txt) {
      return { text: runFullEngineeringAudit(), appliedCount: 0, mode: "local" };
    }

    // 1. Audit / Check / Debug request
    if (/فحص|أخطاء|اخطاء|مشاكل|مراجعة|تقرير|audit|check|debug|inspect|status/i.test(low) && !/أضف|اضف|ضف|ضع|حط|add\b/i.test(low)) {
      return { text: runFullEngineeringAudit(), appliedCount: 0, mode: "local" };
    }

    // 2. Auto organize
    if (/تنظيم|رتب|تنسيق|organize|arrange|cleanup/i.test(low)) {
      ROOT.State.autoOrganizePanel();
      return { text: "⚡ تم إعادة ترتيب وتنظيم جميع القواطع والمجاري بدون أي تصادمات.\n\n" + runFullEngineeringAudit(), appliedCount: 1, mode: "local" };
    }

    // 3. Ambient Temperature / Mounting environment change
    var tempMatch = low.match(/(?:حرارة|ambient|temp|temperature|جو)[^\d]*(\d{2})/);
    if (tempMatch) {
      var deg = parseInt(tempMatch[1], 10);
      ROOT.State.setEnvironment({ ambient_c: deg });
      var stAfter = ROOT.State.computeThermalAndStats();
      var warnTxt = stAfter.deratingRows.filter(function (r) { return r.is_warn; })
        .map(function (r) { return "• " + r.tag + " (" + r.part_number + "): " + r.rated_amps + "A → " + r.effective_amps + "A (-" + r.drop_pct + "%)"; })
        .join("\n");
      return {
        text: "🌡️ تم ضبط درجة الحرارة الخارجية على " + stAfter.ambientC + "°C → حرارة سقف اللوحة: " + stAfter.topTempC + "°C (ΔT +" + stAfter.deltaT + "°C).\n" +
          (warnTxt ? "\n📉 هبوط مقنن قواطع EasyPact CVS (Derating):\n" + warnTxt : "\n✅ كل القواطع تعمل بكامل مقننها بدون هبوط."),
        appliedCount: 1,
        mode: "local"
      };
    }

    // 4. CNC holes layer
    if (/تخريم|ثقوب|cnc|holes|drill/i.test(low)) {
      ROOT.State.setLayerVisible("cnc_holes", true);
      var st = ROOT.State.get();
      var holeCount = 0;
      for (var i = 0; i < st.components.length; i++) holeCount += ROOT.State.getComponentMountingHolesPlate(st.components[i]).length;
      return { text: "🕳️ تم تفعيل طبقة تخريم CNC في الرسم الهندسي! إجمالي الثقوب الدقيقة من الكتالوج: " + holeCount + " ثقب (يمكنك تصدير CNC Drilling CSV أو DXF).", appliedCount: 1, mode: "local" };
    }

    // 5. Safety clearance overlay
    if (/خلوص|أمان|امان|clearance|arc/i.test(low)) {
      ROOT.State.setLayerVisible("safety_zones", true);
      var saf = ROOT.State.detectSafetyClearanceViolations();
      return {
        text: saf.count === 0
          ? "🛡️ تم إظهار مناطق الأمان D1/D2 فوق وأسفل القواطع — 0 مخالفات للمواصفة."
          : "⚠️ تم إظهار مناطق الأمان D1/D2 — يوجد " + saf.count + " تداخل: " + saf.details.join(" | "),
        appliedCount: 1,
        mode: "local"
      };
    }

    // 5b. Inner & Outer Door Open/Close + Deadfront + Realistic Enclosure Checkboxes (v2.9.0 - v2.10.0)
    if (/واقعي|معدن صلب|جوانب|الجنب/i.test(low) || (/حقيقي|صلب|شفاف/i.test(low) && /لوح[ةه]|دولاب|جنب|باب|تقفيل/i.test(low))) {
      if (/شفاف|xray|x-ray/i.test(low)) {
        ROOT.State.setEnclosureAppearancePreset("xray");
        return { text: "🧊 تم تفعيل الوضع الهندسي الشفاف لجميع جوانب الدولاب والأبواب.", appliedCount: 1, mode: "local" };
      }
      if (/جنب|جوانب|يسار|أيسر|يمين|أيمن|سقف|قاع|ظهر/i.test(low)) {
        var makeSolid = !/ازل|إزالة|شيل|الغاء|إلغاء|اخف|شفاف/i.test(low);
        var changed = [];
        if (/أيسر|ايسر|شمال|left/i.test(low)) { ROOT.State.setEnclosureFace("left_solid", makeSolid); changed.push("الجنب الأيسر"); }
        if (/أيمن|ايمن|يمين|right/i.test(low)) { ROOT.State.setEnclosureFace("right_solid", makeSolid); changed.push("الجنب الأيمن"); }
        if (/سقف|أعلى|اعلى|top/i.test(low)) { ROOT.State.setEnclosureFace("top_solid", makeSolid); changed.push("السقف"); }
        if (/قاع|أسفل|اسفل|bottom/i.test(low)) { ROOT.State.setEnclosureFace("bottom_solid", makeSolid); changed.push("القاع"); }
        if (/ظهر|خلفي|خلف|back/i.test(low)) { ROOT.State.setEnclosureFace("back_solid", makeSolid); changed.push("الظهر"); }
        if (changed.length > 0) {
          return { text: (makeSolid ? "🏭 تم تحويل " : "🧊 تم جعل ") + changed.join(" و") + (makeSolid ? " إلى معدن RAL-7035 صلب حقيقي." : " شفافاً."), appliedCount: changed.length, mode: "local" };
        }
      }
      ROOT.State.setEnclosureAppearancePreset("realistic");
      return { text: "🏭 تم تحويل جميع جوانب اللوحة والأبواب إلى معدن RAL-7035 حقيقي صلب.", appliedCount: 1, mode: "local" };
    }

    if (/باب خارجي|الباب الخارجي|outer.?door/i.test(low) && /افتح|فتح|open|اقفل|اغلق|غلق|close|صاج|معتم|شفاف/i.test(low)) {
      if (/افتح|فتح|open/i.test(low)) {
        ROOT.State.setEnclosureFace("outer_door_open", true);
        return { text: "🔓 تم فتح الباب الخارجي (زاوية 108° على المفصلات اليسرى).", appliedCount: 1, mode: "local" };
      }
      if (/اقفل|اغلق|غلق|close/i.test(low)) {
        ROOT.State.setEnclosureFace("outer_door_open", false);
        return { text: "🔒 تم إغلاق الباب الخارجي.", appliedCount: 1, mode: "local" };
      }
      if (/صاج|معتم|صلب|solid/i.test(low)) {
        ROOT.State.setEnclosureFace("outer_door_solid", true);
        return { text: "🏭 تم تحويل الباب الخارجي إلى صاج RAL-7035 معتم بمقبض قفل.", appliedCount: 1, mode: "local" };
      }
      ROOT.State.setEnclosureFace("outer_door_solid", false);
      return { text: "🧊 تم تحويل الباب الخارجي إلى زجاج شفاف.", appliedCount: 1, mode: "local" };
    }

    if (/باب داخلي|الباب الداخلي|تقفيل[ةه]|التقفيل[ةه]|inner.?door|dead.?front/i.test(low) && !/أضف|اضف|add/i.test(low)) {
      var idSt = ROOT.State.get();
      if (/افتح|فتح|open/i.test(low)) {
        ROOT.State.setEnclosureFace("inner_door_open", true);
        return { text: "🔓 تم فتح الباب الداخلي (التقفيلة 98°) مع عدادات القياس المثبتة عليه لكشف القواطع الداخلية.", appliedCount: 1, mode: "local" };
      }
      if (/اقفل|اغلق|غلق|close/i.test(low)) {
        ROOT.State.setEnclosureFace("inner_door_open", false);
        return { text: "🔒 تم إغلاق الباب الداخلي (التقفيلة) أمام القواطع.", appliedCount: 1, mode: "local" };
      }
      if (/صاج|معتم|صلب|solid/i.test(low)) {
        ROOT.State.setEnclosureFace("inner_door_solid", true);
        return { text: "🏭 تم تحويل التقفيلة الداخلية إلى صاج معتم RAL-7035.", appliedCount: 1, mode: "local" };
      }
      if (/اخفاء|إخفاء|اخفِ|hide|off/i.test(low)) {
        ROOT.State.setLayerVisible("inner_door", false);
        return { text: "🚪 تم إخفاء طبقة الباب الداخلي (التقفيلة) مؤقتاً لرؤية القواطع والبارات الداخلية بوضوح.", appliedCount: 1, mode: "local" };
      }
      if (/انقل|ثبت|حط|ضع|move|mount/i.test(low)) {
        var movedTags = [];
        var idTagM = txt.match(/\b([A-Z]{1,4}\d{1,3}[A-Z0-9_-]*)\b/i);
        for (var ic = 0; ic < idSt.components.length; ic++) {
          var compIc = idSt.components[ic];
          var spIc = ROOT.State.getCompSpec(compIc);
          var matchTag = idTagM && compIc.tag.toUpperCase() === idTagM[1].toUpperCase();
          var matchMeter = !idTagM && /عداد|شاش|meter/i.test(low) && spIc && spIc.category === "meter" && !spIc.din_rail;
          if (matchTag || matchMeter) {
            ROOT.State.updateComponentProperties(compIc.uid, { mount_plane: "inner_door" });
            movedTags.push(compIc.tag);
          }
        }
        ROOT.State.setLayerVisible("inner_door", true);
        if (movedTags.length > 0) {
          return { text: "🎛️ تم تثبيت " + movedTags.join(", ") + " على الباب الداخلي (التقفيلة Z=" + ROOT.State.getInnerDoorZ() + "mm) مع قص فتحة 92×92 mm تلقائياً.", appliedCount: movedTags.length, mode: "local" };
        }
      }
      ROOT.State.setLayerVisible("inner_door", true);
      var idCuts = ROOT.State.getInnerDoorCutouts();
      var mCuts = idCuts.filter(function (c) { return c.kind === "meter_cutout"; }).length;
      return {
        text: "🚪 طبقة الباب الداخلي (التقفيلة) مفعلة عند العمق " + ltrIso("Z=" + ROOT.State.getInnerDoorZ() + " mm") + " — فتحات العدادات المربعة: " + mCuts + " | فتحات القواطع: " + (idCuts.length - mCuts) + " (مع خلوص أمان للباب الخارجي ≥ 25mm).",
        appliedCount: 1,
        mode: "local"
      };
    }

    // 5c. Quick Add Power/Control Cable by Cross-Section (mm2)
    if ((/كابل|سلك|cable|wire/i.test(low)) && (/أضف|اضف|وصل|اربط|connect|add/i.test(low))) {
      var cwSt = ROOT.State.get();
      var szM = txt.match(/(\d+(?:\.\d+)?)\s*(?:mm2|mm²|مم2|مم²|مم|mm)/i);
      var cSize = szM ? parseFloat(szM[1]) : 16;
      var tagPair = txt.match(/\b([A-Z][A-Z0-9_-]{1,12})\b/g) || [];
      var matchedComps = [];
      for (var tp = 0; tp < tagPair.length; tp++) {
        var foundC = cwSt.components.filter(function (x) { return x.tag.toUpperCase() === tagPair[tp].toUpperCase(); })[0];
        if (foundC && matchedComps.indexOf(foundC) < 0) matchedComps.push(foundC);
      }
      if (matchedComps.length >= 2) {
        var c1 = matchedComps[0], c2 = matchedComps[1];
        var is3pC = /3\s*فاز|ثلاثي|3p/i.test(low) || (cSize >= 10 && !/فازة واحدة|1p/i.test(low));
        if (is3pC) {
          var b3 = ROOT.State.routeThreePhaseBundle(c1.uid, c2.uid, cSize);
          var ci3 = ROOT.State.getCableSizeInfo ? ROOT.State.getCableSizeInfo(cSize) : null;
          return {
            text: "⚡ تم تمرير كابل 3 فاز بمقاس " + cSize + " mm² بين " + c1.tag + " و " + c2.tag + " (" + b3.length + " أطراف" + (ci3 ? "، جلاند " + ci3.gland + "، سعة " + ci3.ampacity_a + "A" : "") + ").",
            appliedCount: b3.length,
            mode: "local"
          };
        }
        var sp1 = ROOT.State.getCompSpec(c1), sp2 = ROOT.State.getCompSpec(c2);
        var wAdded = ROOT.State.routeWire(c1.uid, (sp1 && sp1.poles >= 2) ? "LOAD-P1" : "LOAD", c2.uid, (sp2 && sp2.poles >= 2) ? "LINE-P1" : "LINE", "L1", cSize);
        if (wAdded) {
          return { text: "🔌 تم توصيل سلك " + wAdded.code + " بمقاس " + cSize + " mm² بين " + c1.tag + " و " + c2.tag + ".", appliedCount: 1, mode: "local" };
        }
      }
    }

    // 5d. Project Submittal & Multi-Angle Export Help / Modal Trigger
    if (/استخراج|تصدير|زوايا|زاوية|صور|ملف.*مشروع|submittal|export/i.test(low) && !/dxf|csv|json/i.test(low)) {
      if (typeof ROOT.openSubmittalModal === "function") {
        setTimeout(function () { try { ROOT.openSubmittalModal(); } catch (e) { } }, 50);
      }
      return {
        text:
          "📑 طرق استخراج اللوحة لإضافتها إلى ملفات المشروع (تم فتح نافذة الاستخراج المتقدم لك الآن):\n" +
          "1️⃣ لوحة هندسية مجمعة 6 زوايا + الأبعاد (.PNG): صورة واحدة عالية الدقة (2460×1380) تضم اللوحة مغلقة + أبواب مفتوحة + الواجهة الأمامية + قطاع الأعماق الجانبي + المسقط الداخلي 2D + المخطط الكهربائي SLD مع جدول البيانات والأبعاد الكاملة W×H×D mm.\n" +
          "2️⃣ ملف اعتماد المشروع الكامل PDF/Print (.HTML): تقرير شامل جاهز للطباعة أو الحفظ PDF يضم جميع الصور متعددة الزوايا + جدول الكميات BOM + جدول الكابلات + حسابات الحرارة IEC 60890.\n" +
          "3️⃣ حزمة صور منفصلة (.PNG Bundle): تحميل كل زاوية محددة في صورة مستقلة بخطوط الأبعاد W×H×D mm.\n" +
          "4️⃣ ملف أوتوكاد (.DXF) بـ 9 طبقات تشمل التقفيلة الداخلية وفتحات العدادات 92×92 mm.",
        appliedCount: 0,
        mode: "local"
      };
    }

    // 6. Enclosure dimension change (WxHxD)
    var encMatch = low.match(/(\d{3,4})\s*[x×*]\s*(\d{3,4})(?:\s*[x×*]\s*(\d{3,4}))?/);
    if ((/دولاب|خزانة|لوحة|enclosure|cabinet/i.test(low)) && encMatch) {
      var ew = parseInt(encMatch[1], 10), eh = parseInt(encMatch[2], 10), ed = encMatch[3] ? parseInt(encMatch[3], 10) : 500;
      ROOT.State.changeEnclosure({ part_number: "CUSTOM_" + ew + "x" + eh + "x" + ed, manufacturer: "Custom", series: "Custom " + ew + "x" + eh + "x" + ed, width_mm: ew, height_mm: eh, depth_mm: ed, ip_rating: "IP55" });
      return { text: "📐 تم تعديل مقاس الدولاب وتحديث الـ DIN Rails والمجاري إلى " + ltrIso(ew + "×" + eh + "×" + ed + " mm") + ".", appliedCount: 1, mode: "local" };
    }

    // 7. Recode wires
    if (/ترميز|ترقيم|recode|ferrule/i.test(low)) {
      var scheme = /رقم|numeric/i.test(low) ? "numeric" : (/محرك|motor|uvw/i.test(low) ? "iec_motor" : "circuit_phase");
      ROOT.State.recodeAllWires(scheme);
      return { text: "🏷️ تم إعادة ترميز جميع الأسلاك تلقائياً بنظام (" + scheme + ").", appliedCount: 1, mode: "local" };
    }

    // 7a. Direct Offline Switchgear Engineering Consultant Q&A (never mutates state)
    var engAns = answerEngineeringQuestion(txt, low);
    if (engAns) return engAns;

    // 7a-bis. DIN Rail & Cable Duct Commands (Add / Move / Rotate / Delete)
    if (/din\s*rail|دين\s*ريل|قضيب\s*تثبيت|ريل\b/i.test(low)) {
      var railCurSt = ROOT.State.get();
      var targetRail = null;
      var railIdMatch = txt.match(/\b(RAIL-\d+)\b/i);
      if (railIdMatch) targetRail = ROOT.State.findRailById(railIdMatch[1].toUpperCase());
      if (!targetRail && railCurSt.selection && railCurSt.selection.type === "rail") targetRail = ROOT.State.findRailById(railCurSt.selection.uid);
      if (!targetRail && railCurSt.rails.length > 0) targetRail = railCurSt.rails[railCurSt.rails.length - 1];

      if (/أضف|اضف|ضف|ضع|ارسم|جديد|إضافة|اضافة|add|create|insert/i.test(low)) {
        var ym = txt.match(/(?:ارتفاع|على|عند|y\s*=|@)\s*(\d{2,4})/i) || txt.match(/(\d{3,4})/);
        var yVal = ym ? parseInt(ym[1], 10) : undefined;
        var nr = ROOT.State.addDinRail(yVal);
        return {
          text: "📏 تمت إضافة قضيب " + nr.id + " عند ارتفاع Y=" + nr.y_mm + " mm (الطول " + (nr.x_end_mm - nr.x_start_mm) + " mm).",
          appliedCount: 1,
          mode: "local"
        };
      }
      if (/حرك|ارفع|نزل|يمين|شمال|يسار|فوق|تحت|move/i.test(low) && targetRail) {
        var rmDist = low.match(/(\d+(?:\.\d+)?)/);
        var rmStep = rmDist ? Math.round(parseFloat(rmDist[1])) : 40;
        var rdx = 0, rdy = 0;
        if (/يمين|right/i.test(low)) rdx = rmStep;
        else if (/شمال|يسار|left/i.test(low)) rdx = -rmStep;
        else if (/نزل|تحت|أسفل|اسفل|down/i.test(low)) rdy = -rmStep;
        else rdy = rmStep;
        ROOT.State.moveDinRail(targetRail.id, rdx, rdy, true, true);
        ROOT.State.setSelection({ type: "rail", uid: targetRail.id });
        return { text: "📏 تم تحريك " + targetRail.id + " إلى ارتفاع Y=" + targetRail.y_mm + " mm (مع الأجهزة المركبة عليه).", appliedCount: 1, mode: "local" };
      }
      if (/احذف|امسح|شيل|delete|remove/i.test(low) && targetRail) {
        var delRId = targetRail.id;
        ROOT.State.setSelection({ type: "rail", uid: delRId });
        ROOT.State.deleteSelected();
        return { text: "🗑️ تم حذف قضيب " + delRId + " من اللوحة (Ctrl+Z للتراجع).", appliedCount: 1, mode: "local" };
      }
    }

    if (/مجرى|مجاري|ضكت|دكت|duct|trunking/i.test(low)) {
      var ductCurSt = ROOT.State.get();
      var targetDuct = null;
      var ductIdMatch = txt.match(/\b([HV]D-\d+)\b/i);
      if (ductIdMatch) targetDuct = ROOT.State.findDuctById(ductIdMatch[1].toUpperCase());
      if (!targetDuct && ductCurSt.selection && ductCurSt.selection.type === "duct") targetDuct = ROOT.State.findDuctById(ductCurSt.selection.uid);
      if (!targetDuct && ductCurSt.ducts.length > 0) targetDuct = ductCurSt.ducts[ductCurSt.ducts.length - 1];

      if (/أضف|اضف|ضف|ضع|ارسم|جديد|إضافة|اضافة|add|create|insert/i.test(low)) {
        var oriD = /رأسي|راسي|عمودي|vertical/i.test(low) ? "V" : "H";
        var szMatch = txt.match(/(\d{2,3})\s*[x×*]\s*(\d{2,3})/i);
        var slotW = szMatch ? parseInt(szMatch[1], 10) : 40;
        var slotD = szMatch ? parseInt(szMatch[2], 10) : 60;
        var pwD = ductCurSt.plate.width_mm;
        var phD = ductCurSt.plate.height_mm;
        var nd = oriD === "V"
          ? ROOT.State.addCableDuct("V", Math.round(pwD * 0.5 - slotW / 2), 40, slotW, Math.max(160, phD - 80), slotD)
          : ROOT.State.addCableDuct("H", 60, Math.round(phD * 0.52), Math.max(120, pwD - 120), slotW, slotD);
        return {
          text: "🗂 تمت إضافة مجرى الأسلاك " + nd.id + " (" + (nd.orientation === "V" ? "رأسي" : "أفقي") + " " + nd.width_mm + "×" + nd.height_mm + "×" + nd.depth_mm + " mm).",
          appliedCount: 1,
          mode: "local"
        };
      }
      if (/اقلب|دور|لف|rotate/i.test(low) && targetDuct) {
        ROOT.State.rotateCableDuct90(targetDuct.id);
        ROOT.State.setSelection({ type: "duct", uid: targetDuct.id });
        return { text: "🔄 تم تدوير المجرى " + targetDuct.id + " بزاوية 90° (" + targetDuct.width_mm + "×" + targetDuct.height_mm + " mm).", appliedCount: 1, mode: "local" };
      }
      if (/حرك|ارفع|نزل|يمين|شمال|يسار|فوق|تحت|move/i.test(low) && targetDuct) {
        var dmDist = low.match(/(\d+(?:\.\d+)?)/);
        var dmStep = dmDist ? Math.round(parseFloat(dmDist[1])) : 40;
        var ddx = 0, ddy = 0;
        if (/يمين|right/i.test(low)) ddx = dmStep;
        else if (/شمال|يسار|left/i.test(low)) ddx = -dmStep;
        else if (/نزل|تحت|أسفل|اسفل|down/i.test(low)) ddy = -dmStep;
        else ddy = dmStep;
        ROOT.State.moveCableDuct(targetDuct.id, ddx, ddy, true);
        ROOT.State.setSelection({ type: "duct", uid: targetDuct.id });
        return { text: "🗂 تم تحريك المجرى " + targetDuct.id + " إلى (" + targetDuct.x_mm + ", " + targetDuct.y_mm + " mm).", appliedCount: 1, mode: "local" };
      }
      if (/احذف|امسح|شيل|delete|remove/i.test(low) && targetDuct) {
        var delDId = targetDuct.id;
        ROOT.State.setSelection({ type: "duct", uid: delDId });
        ROOT.State.deleteSelected();
        return { text: "🗑️ تم حذف المجرى " + delDId + " من اللوحة (Ctrl+Z للتراجع).", appliedCount: 1, mode: "local" };
      }
    }

    var busbarWord = /بارة|بارت|بارات|البارة|البار|نحاس|busbar/i.test(low);
    var isHelpQuestion = /ليه|لية|ازاي|إزاي|كيف|مش عارف|اتحكم|أتحكم|مقدرش|ما بقدرش|الطريقة|شرح|why|how|help/i.test(low);

    // 0. Interactive Help / Q&A (Busbar control & AI mode explanation)
    if (isHelpQuestion && busbarWord) {
      return {
        text:
          "🟧 طرق التحكم الكاملة في بارات النحاس باللوحة:\n" +
          "1️⃣ السحب المباشر بالماوس (3D و2D): اضغط على أداة «🖱️ تحديد / نقل»، ثم اسحب أي بارة نحاس أو اسحب المربعات الصفراء عند طرفيها لتطويلها أو تقصيرها.\n" +
          "2️⃣ لوحة الخصائص والأسهم: عند تحديد أي بارة، يمكنك تعديل الفازة والعمق Z والإحداثيات X1/Y1/X2/Y2، أو استخدام أزرار الاتجاه (↑ ↓ ← →) أو أسهم الكيبورد، وتدويرها 90° (أفقي/رأسي) أو إضافة زاوية ثني 90°.\n" +
          "3️⃣ عبر أوامر المساعد هنا: اكتب مثلاً «ارفع البارة 50» أو «نزل البارة 30» أو «اقلب البارة رأسي» أو «اضف بارة 60x10».\n" +
          "4️⃣ لرسم بارة حرة: اختر «🟧 سحب بارة» من الشريط العلوي واضغط نقطتين على اللوحة.",
        appliedCount: 0,
        mode: "local"
      };
    }

    if (/رد جاهز|سحابي|api|gemini|openai|ذكاء/i.test(low) && !/أضف|اضف|add/i.test(low)) {
      return {
        text:
          "ℹ️ الوضع الحالي هو «المحرك الهندسي الفوري Offline» (يعمل بدون إنترنت عبر قواعد هندسية سريعة لتعديل اللوحة وفحص الحرارة والخلوص، ولا يملك محادثة حرة كاملة).\n" +
          "🔌 لتفعيل المحادثة الحرة بالذكاء الاصطناعي مع رؤية صورة اللوحة، افتح «⚙️ إعدادات الربط السحابي (Gemini / OpenAI)» بالأسفل وأدخل API Key الخاص بك.",
        appliedCount: 0,
        mode: "local"
      };
    }

    // 7b. Manipulate existing Busbar (Move / Rotate / Bend / Delete)
    var stCur = ROOT.State.get();
    var targetBb = null;
    var tagBbMatch = txt.match(/\b(BB-[A-Z0-9_-]+|DROP-[A-Z0-9_-]+|RISER-[A-Z0-9_-]+)\b/i);
    if (tagBbMatch) {
      targetBb = stCur.busbars.filter(function (x) { return String(x.tag).toUpperCase() === tagBbMatch[1].toUpperCase(); })[0];
    }
    if (!targetBb && stCur.selection && stCur.selection.type === "busbar") {
      targetBb = ROOT.State.findBusbarByUid(stCur.selection.uid);
    }
    if (!targetBb && stCur.busbars.length > 0) targetBb = stCur.busbars[0];

    if (busbarWord || (stCur.selection && stCur.selection.type === "busbar")) {
      if (/اقلب|دور|لف|رأسي|راسي|أفقي|افقي|rotate/i.test(low) && targetBb) {
        ROOT.State.rotateBusbar90(targetBb.uid);
        ROOT.State.setSelection({ type: "busbar", uid: targetBb.uid });
        return { text: "🔄 تم تدوير البارة " + targetBb.tag + " بزاوية 90° وتحديث اتجاهها على اللوحة.", appliedCount: 1, mode: "local" };
      }
      if (/ثني|زاوية|كوع|bend/i.test(low) && targetBb) {
        ROOT.State.addOrToggle90Bend(targetBb.uid);
        ROOT.State.setSelection({ type: "busbar", uid: targetBb.uid });
        return { text: "📐 تم تبديل زاوية الثني 90° للبارة " + targetBb.tag + ".", appliedCount: 1, mode: "local" };
      }
      if ((/حرك|ارفع|نزل|يمين|شمال|يسار|فوق|تحت|move/i.test(low)) && targetBb) {
        var distM = low.match(/(\d+(?:\.\d+)?)/);
        var stepMm = distM ? Math.round(parseFloat(distM[1])) : 40;
        var dx = 0, dy = 0;
        if (/يمين|right/i.test(low)) dx = stepMm;
        else if (/شمال|يسار|left/i.test(low)) dx = -stepMm;
        else if (/نزل|تحت|أسفل|اسفل|down/i.test(low)) dy = -stepMm;
        else dy = stepMm; // ارفع / فوق / move default up
        ROOT.State.moveBusbar(targetBb.uid, dx, dy, true);
        ROOT.State.setSelection({ type: "busbar", uid: targetBb.uid });
        var p0 = targetBb.points[0] || { x: 0, y: 0 };
        return {
          text: "🟧 تم تحريك البارة " + targetBb.tag + " بمقدار (" + dx + ", " + dy + " mm) — الموضع الحالي: X=" + p0.x + ", Y=" + p0.y + " mm.",
          appliedCount: 1,
          mode: "local"
        };
      }
      if (/احذف|امسح|شيل|delete|remove/i.test(low) && busbarWord && targetBb) {
        var delTag = targetBb.tag;
        ROOT.State.setSelection({ type: "busbar", uid: targetBb.uid });
        ROOT.State.deleteSelected();
        return { text: "🗑️ تم حذف البارة " + delTag + " من اللوحة (Ctrl+Z للتراجع).", appliedCount: 1, mode: "local" };
      }
    }

    // 8. Add Busbar (explicit add/draw intent only)
    if (busbarWord && /أضف|اضف|ضف|إضافة|اضافة|ارسم|ضع|جديد|جديدة|add|create|draw|insert/i.test(low)) {
      var bbSpecMatch = txt.match(/(\d+\s*[x×]\s*\(\s*\d+(?:\.\d+)?\s*[x×]\s*\d+(?:\.\d+)?\s*\)|\d+(?:\.\d+)?\s*[x×]\s*\d+(?:\.\d+)?|\d+\s*A)/i);
      var bbSpec = bbSpecMatch ? bbSpecMatch[1] : "40x5 Cu";
      var plB = ROOT.State.get().plate;
      var addedBb = ROOT.State.addBusbar("L1", bbSpec, 90, Math.round(plB.height_mm * 0.66), plB.width_mm - 90, Math.round(plB.height_mm * 0.66), false);
      return { text: "🟧 تمت إضافة بارة نحاس قياسية DIN 43671: " + addedBb.tag + " (" + addedBb.spec_label + " — " + addedBb.ampacity_a + "A).", appliedCount: 1, mode: "local" };
    }

    // 9. Add Component (EasyPact CVS / Acti9 / TeSys / Metering / Part Number)
    if (/أضف|اضف|ضف|ضع|ركب|حط|هات|عايز|add|place|insert|LV\d{6}|CVS|NSX|VIGI|MICROLOGIC|LC1D|ATV|A9F|METSEC|METSEPM|PM2120|PM5350/i.test(txt)) {
      var matchedSpec = findBestComponentMatch(txt);
      if (matchedSpec) {
        var addedC = ROOT.State.addComponent(matchedSpec.part_number);
        var holesInfo = matchedSpec.mounting_holes_mm ? ltrIso(matchedSpec.mounting_holes_mm.length + "×Ø" + matchedSpec.mounting_holes_mm[0].dia_mm + " CNC") : (matchedSpec.din_rail ? "DIN Rail" : "Plate");
        return {
          text: "✅ تمت إضافة القاطع تلقائياً على اللوحة بدون تصادم:\n• الرمز: " + addedC.tag + " | الكود: " + matchedSpec.part_number + "\n• الوصف: " + matchedSpec.series + "\n• المقاس: " + ltrIso(matchedSpec.width_mm + "×" + matchedSpec.height_mm + "×" + matchedSpec.depth_mm + " mm") + " | التثبيت: " + holesInfo + " | الفقد: " + ltrIso(matchedSpec.heat_loss_watts + "W"),
          appliedCount: 1,
          mode: "local"
        };
      }
      return { text: "❓ لم أتمكن من تحديد الموديل بدقة. جرب كتابة الكود (مثل LV525333 أو LV510934) أو الاسم (مثل: أضف قاطع CVS100BS 40A أو CVS400F 3P).", appliedCount: 0, mode: "local" };
    }

    // Fallback: Concise guidance instead of blindly dumping the full audit report
    return {
      text:
        "💬 لم أفهم هذا الطلب كأمر هندسي مباشر في وضع Offline المحلي.\n" +
        "يمكنك تجربة أسئلة وأوامر مثل:\n" +
        "• «كم مساحة النحاس للقاطع الحالي؟» | «ما الكابل المناسب لـ 250 أمبير؟»\n" +
        "• «ما القاطع المناسب لحمل 100 كيلو وات؟» | «كم درجة الحرارة وهل نحتاج مروحة؟»\n" +
        "• «فحص الأخطاء والحرارة» | «أضف قاطع CVS100BS 40A» | «ارفع البارة 40»\n\n" +
        "🔌 وللمحادثة الحرة الكاملة بالذكاء الاصطناعي مع رؤية صورة اللوحة، اربط Gemini / OpenAI API Key من «⚙️ إعدادات الربط السحابي» بالأسفل.",
      appliedCount: 0,
      mode: "local"
    };
  }

  function extractJsonActions(replyText) {
    var m = String(replyText || "").match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (!m) return null;
    try {
      var parsed = JSON.parse(m[1].trim());
      if (parsed && Array.isArray(parsed.actions)) return parsed.actions;
    } catch (e) { }
    return null;
  }

  function callCloudVisionLLM(promptText, canvasEl) {
    var twinJson = buildDigitalTwinPrompt();
    var sysPrompt = "You are a senior Schneider Electric switchgear & panel design AI integrated directly inside Schneider 3D Switchgear Panel Studio.\n" +
      "Analyze the live Digital Twin JSON and panel image. Reply concisely in Arabic (with exact numbers/catalog SKUs).\n" +
      "If structural edits are requested, include a single ```json code block at the end: {\"actions\":[{\"action\":\"add_component\",\"part_number\":\"LV510934\"},{\"action\":\"set_environment\",\"ambient_c\":50}]}.\n" +
      "Available actions: add_component, move_component, set_environment, change_enclosure, add_busbar, move_busbar, rotate_busbar, add_rail, add_duct, auto_organize, toggle_layer, recode_wires.\n\nLIVE DIGITAL TWIN JSON:\n" + twinJson;

    var imgBase64 = "";
    if (settings.includeVision && canvasEl) {
      try {
        var dataUrl = canvasEl.toDataURL("image/png");
        imgBase64 = dataUrl.split(",")[1] || "";
      } catch (e) { }
    }

    if (settings.provider === "gemini") {
      var model = settings.model || "gemini-2.5-flash";
      var url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(settings.apiKey);
      var parts = [{ text: sysPrompt + "\n\nUSER REQUEST: " + promptText }];
      if (imgBase64) parts.push({ inline_data: { mime_type: "image/png", data: imgBase64 } });
      return fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ role: "user", parts: parts }] })
      }).then(function (r) {
        if (!r.ok) throw new Error("Gemini HTTP " + r.status);
        return r.json();
      }).then(function (data) {
        var text = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts)
          ? data.candidates[0].content.parts.map(function (p) { return p.text || ""; }).join("\n")
          : "لم يرد النموذج بنص.";
        var acts = extractJsonActions(text);
        var logs = acts ? executeActions(acts) : [];
        return { text: text.replace(/```(?:json)?[\s\S]*?```/gi, "").trim() + (logs.length ? "\n\n⚙️ تم التنفيذ باللوحة:\n• " + logs.join("\n• ") : ""), appliedCount: logs.length, mode: "gemini" };
      });
    }

    // OpenAI compatible chat/completions
    var oaModel = settings.model || "gpt-4o-mini";
    var userContent = [{ type: "text", text: promptText }];
    if (imgBase64) userContent.push({ type: "image_url", image_url: { url: "data:image/png;base64," + imgBase64 } });
    return fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + settings.apiKey },
      body: JSON.stringify({
        model: oaModel,
        messages: [
          { role: "system", content: sysPrompt },
          { role: "user", content: userContent }
        ]
      })
    }).then(function (r) {
      if (!r.ok) throw new Error("OpenAI HTTP " + r.status);
      return r.json();
    }).then(function (data) {
      var text = (data.choices && data.choices[0] && data.choices[0].message) ? data.choices[0].message.content : "لم يرد النموذج بنص.";
      var acts = extractJsonActions(text);
      var logs = acts ? executeActions(acts) : [];
      return { text: text.replace(/```(?:json)?[\s\S]*?```/gi, "").trim() + (logs.length ? "\n\n⚙️ تم التنفيذ باللوحة:\n• " + logs.join("\n• ") : ""), appliedCount: logs.length, mode: "openai" };
    });
  }

  function sendPrompt(promptText, canvasEl) {
    if (settings.provider !== "local" && settings.apiKey) {
      return callCloudVisionLLM(promptText, canvasEl).catch(function (err) {
        var localRes = executeLocalCommand(promptText);
        localRes.text = "⚠️ تعذر الاتصال بالسحابة (" + err.message + ") — تم التنفيذ محلياً:\n\n" + localRes.text;
        return localRes;
      });
    }
    return Promise.resolve(executeLocalCommand(promptText));
  }

  loadSettings();

  ROOT.AICopilot = {
    getSettings: function () { return settings; },
    saveSettings: saveSettings,
    runFullEngineeringAudit: runFullEngineeringAudit,
    executeLocalCommand: executeLocalCommand,
    executeActions: executeActions,
    buildDigitalTwinPrompt: buildDigitalTwinPrompt,
    sendPrompt: sendPrompt
  };
})(window);
