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
          if (added) log.push("تمت إضافة " + added.tag + " (" + sp.part_number + " — " + ltrIso(sp.width_mm + "×" + sp.height_mm + "×" + sp.depth_mm + " mm") + ")");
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
      var bbSpecMatch = txt.match(/(\d+(?:\.\d+)?\s*[x×]\s*\d+(?:\.\d+)?|\d+\s*A)/i);
      var bbSpec = bbSpecMatch ? bbSpecMatch[1] : "40x5 Cu";
      var plB = ROOT.State.get().plate;
      var addedBb = ROOT.State.addBusbar("L1", bbSpec, 90, Math.round(plB.height_mm * 0.66), plB.width_mm - 90, Math.round(plB.height_mm * 0.66), false);
      return { text: "🟧 تمت إضافة بارة نحاس قياسية DIN 43671: " + addedBb.tag + " (" + addedBb.spec_label + " — " + addedBb.ampacity_a + "A).", appliedCount: 1, mode: "local" };
    }

    // 9. Add Component (EasyPact CVS / Acti9 / TeSys / Part Number)
    if (/أضف|اضف|ضف|ضع|ركب|حط|هات|عايز|add|place|insert|LV\d{6}|CVS|NSX|VIGI|MICROLOGIC|LC1D|ATV|A9F/i.test(txt)) {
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
        "يمكنك تجربة أوامر مثل:\n" +
        "• «فحص الأخطاء والحرارة» أو «تنظيم تلقائي»\n" +
        "• «أضف قاطع CVS100BS 40A» | «حرارة خارجية 50»\n" +
        "• «ارفع البارة 40» | «اقلب البارة رأسي» | «أضف بارة 60x10»\n\n" +
        "🔌 أو اربط Gemini / OpenAI API Key من «⚙️ إعدادات الربط السحابي» بالأسفل للمحادثة الحرة مع رؤية اللوحة.",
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
      "Available actions: add_component, move_component, set_environment, change_enclosure, add_busbar, move_busbar, rotate_busbar, auto_organize, toggle_layer, recode_wires.\n\nLIVE DIGITAL TWIN JSON:\n" + twinJson;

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
