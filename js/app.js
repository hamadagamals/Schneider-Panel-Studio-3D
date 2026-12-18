(function (global) {
  "use strict";

  var ROOT = global.PanelStudio = global.PanelStudio || {};

  var CATEGORIES = [
    { id: "ALL", ar: "الكل", en: "All" },
    { id: "cvs2024", ar: "EasyPact CVS 2024", en: "EasyPact CVS 2024" },
    { id: "nsx2019", ar: "ComPact NSX/NSXm", en: "ComPact NSX/NSXm" },
    { id: "mcb", ar: "MCB قواطع فرعية", en: "MCB" },
    { id: "mccb", ar: "MCCB قواطع رئيسية", en: "MCCB" },
    { id: "acb", ar: "ACB قواطع هواء", en: "ACB" },
    { id: "rccb", ar: "RCCB أمان", en: "RCCB" },
    { id: "contactor", ar: "كونتاكتور", en: "Contactor" },
    { id: "fuse", ar: "فيوزات", en: "Fuse" },
    { id: "overload", ar: "أوفرلود", en: "Overload" },
    { id: "vfd", ar: "إنفرتر VFD", en: "VFD" },
    { id: "relay_plc", ar: "PLC / ريلاي", en: "PLC / Relay" },
    { id: "meter", ar: "عداد قياس", en: "Meter" },
    { id: "terminal", ar: "روزتات", en: "Terminals" }
  ];

  var uiState = {
    lang: "ar",
    activeCategory: "ALL",
    activeBrand: "Schneider Electric",
    searchText: "",
    activeDsPart: null
  };

  var engine = null;

  function $(id) { return document.getElementById(id); }

  function setStatus(msg) {
    var el = $("statusMsg");
    if (el) el.textContent = msg;
  }

  function populateDropdowns() {
    var encSel = $("encSelect");
    encSel.innerHTML = "";
    var encs = ROOT.Catalog.ENCLOSURES;
    for (var i = 0; i < encs.length; i++) {
      var opt = document.createElement("option");
      opt.value = encs[i].part_number;
      opt.textContent = encs[i].manufacturer.split(" ")[0] + " " + encs[i].series;
      encSel.appendChild(opt);
    }

    var bbSel = $("newBbSpec");
    bbSel.innerHTML = "";
    var bars = ROOT.Catalog.COPPER_BUSBARS;
    for (var b = 0; b < bars.length; b++) {
      var optB = document.createElement("option");
      optB.value = bars[b].spec;
      optB.textContent = bars[b].spec + " (" + bars[b].ampacity_a + "A)";
      bbSel.appendChild(optB);
    }
    bbSel.value = "30x5 Cu";
  }

  function renderCategoryPills() {
    var wrap = $("catPills");
    wrap.innerHTML = "";
    for (var i = 0; i < CATEGORIES.length; i++) {
      (function (cat) {
        var btn = document.createElement("button");
        btn.className = "pill" + (uiState.activeCategory === cat.id ? " active" : "");
        btn.textContent = uiState.lang === "ar" ? cat.ar : cat.en;
        btn.setAttribute("data-cat", cat.id);
        btn.addEventListener("click", function () {
          uiState.activeCategory = cat.id;
          renderCategoryPills();
          renderCatalog();
        });
        wrap.appendChild(btn);
      })(CATEGORIES[i]);
    }
  }

  function renderCatalog() {
    var list = $("catalogList");
    list.innerHTML = "";
    var all = ROOT.Catalog.getAllComponents();
    var q = uiState.searchText.trim().toLowerCase();

    var filtered = all.filter(function (c) {
      if (uiState.activeBrand !== "ALL" && c.manufacturer !== uiState.activeBrand) return false;
      if (uiState.activeCategory === "cvs2024") {
        if (c.catalog_source !== "LVED210011EN-2024") return false;
      } else if (uiState.activeCategory === "nsx2019") {
        if (c.catalog_source !== "LVPED217032EN") return false;
      } else if (uiState.activeCategory !== "ALL" && c.category !== uiState.activeCategory) {
        return false;
      }
      if (q) {
        var hay = (c.part_number + " " + c.series + " " + c.category + " " + c.manufacturer + " " + c.rated_amps + "a").toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      list.innerHTML = '<div style="padding:18px; color:var(--muted); text-align:center;">لا توجد موديلات مطابقة للبحث.</div>';
      return;
    }

    for (var i = 0; i < filtered.length; i++) {
      (function (comp) {
        var card = document.createElement("div");
        card.className = "cat-card";
        card.draggable = true;
        card.setAttribute("data-pn", comp.part_number);

        card.addEventListener("dragstart", function (e) {
          ROOT.dragPartNumber = comp.part_number;
          if (e.dataTransfer) {
            e.dataTransfer.setData("text/plain", comp.part_number);
            e.dataTransfer.effectAllowed = "copy";
          }
        });

        var img = document.createElement("img");
        img.className = "cat-thumb";
        img.src = ROOT.Catalog.generateComponentSvgDataUri(comp);
        img.alt = comp.part_number;

        var meta = document.createElement("div");
        meta.className = "cat-meta";

        var pnRow = document.createElement("div");
        pnRow.className = "cat-pn";
        var cvsTag = comp.catalog_source === "LVED210011EN-2024"
          ? '<span class="cvs-badge">CVS 2024</span>'
          : (comp.catalog_source === "LVPED217032EN"
            ? '<span class="cvs-badge" style="background:' + ((comp.series || "").indexOf("NSXm") >= 0 ? '#0f766e' : '#1d4ed8') + ';color:#f8fafc;">' + ((comp.series || "").indexOf("NSXm") >= 0 ? 'NSXm' : 'NSX') + '</span>'
            : '');
        pnRow.innerHTML = '<span>' + escapeHtml(comp.part_number) + '</span>' +
          '<span style="display:flex;gap:4px;align-items:center;">' + cvsTag +
          '<span style="color:var(--accent-blue); font-size:10.5px;">' + comp.rated_amps + 'A ' + comp.poles + 'P</span></span>';

        var ser = document.createElement("div");
        ser.className = "cat-series";
        ser.title = comp.series;
        ser.textContent = comp.series;

        var dims = document.createElement("div");
        dims.className = "cat-dims";
        dims.textContent = comp.width_mm + "×" + comp.height_mm + "×" + comp.depth_mm + " mm | " + (comp.din_rail ? "DIN" : "Plate");

        var acts = document.createElement("div");
        acts.className = "cat-actions";

        var btnAdd = document.createElement("button");
        btnAdd.className = "btn btn-sm btn-schneider";
        btnAdd.textContent = uiState.lang === "ar" ? "+ ضع باللوحة" : "+ Place";
        btnAdd.addEventListener("click", function (ev) {
          ev.stopPropagation();
          var item = ROOT.State.addComponent(comp.part_number);
          if (item) setStatus((uiState.lang === "ar" ? "تمت إضافة " : "Placed ") + item.tag + " (" + comp.part_number + ")");
        });

        var btnDs = document.createElement("button");
        btnDs.className = "btn btn-sm";
        btnDs.textContent = uiState.lang === "ar" ? "📄 داتا شيت" : "📄 Datasheet";
        btnDs.addEventListener("click", function (ev) {
          ev.stopPropagation();
          openDatasheetModal(comp);
        });

        acts.appendChild(btnAdd);
        acts.appendChild(btnDs);
        meta.appendChild(pnRow);
        meta.appendChild(ser);
        meta.appendChild(dims);
        meta.appendChild(acts);

        card.appendChild(img);
        card.appendChild(meta);
        list.appendChild(card);
      })(filtered[i]);
    }
  }

  function escapeHtml(s) {
    return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function openDatasheetModal(comp) {
    uiState.activeDsPart = comp.part_number;
    $("dsTitle").textContent = comp.manufacturer + " — " + comp.part_number;
    $("dsImg").src = ROOT.Catalog.generateComponentSvgDataUri(comp);
    $("dsSeries").textContent = comp.series;

    var holesStr = (Array.isArray(comp.mounting_holes_mm) && comp.mounting_holes_mm.length)
      ? (comp.mounting_holes_mm.length + "×Ø" + comp.mounting_holes_mm[0].dia_mm + " mm (" + (comp.mounting_holes_mm[0].screw || "CNC") + ")")
      : (comp.din_rail ? "35mm DIN Rail (Snap)" : "Mounting Plate M4/M6");
    var clearanceStr = comp.safety_clearance_mm
      ? ("D1=" + comp.safety_clearance_mm.top + " / D2=" + comp.safety_clearance_mm.bottom + " / C1=" + comp.safety_clearance_mm.side + " mm")
      : ((comp.arc_clearance_top_mm || 35) + " mm Top");
    var depthStr = comp.toggle_depth_mm
      ? (comp.width_mm + " × " + comp.height_mm + " × " + comp.depth_mm + " mm (مقبض C3: " + comp.toggle_depth_mm + " mm)")
      : (comp.width_mm + " × " + comp.height_mm + " × " + comp.depth_mm + " mm");

    var specs = [
      ["الفئة Category", comp.category.toUpperCase() + (comp.catalog_source ? " — " + comp.catalog_source : "")],
      ["الأقطاب Poles", comp.poles + "P" + (comp.pole_pitch_mm ? " (Pitch " + comp.pole_pitch_mm + "mm)" : "")],
      ["التيار المقنن In", comp.rated_amps + " A"],
      ["قدرة القطع Icu", (comp.icu_ka || "—") + " kA"],
      ["الأبعاد الحقيقية (W×H×D)", depthStr],
      ["التثبيت وثقوب CNC", holesStr],
      ["الفقد الحراري Heat Loss", comp.heat_loss_watts + " W" + (comp.weight_kg ? " | الوزن: " + comp.weight_kg + " kg" : "")],
      ["خلوص الأمان Safety", clearanceStr],
      ["مسافة انحناء الكابل Min Bend", comp.min_cable_bend_mm + " mm"],
      ["الجهد ومنحنى الفصل", (comp.rated_voltage_v || "400V AC") + " | " + (comp.breaking_curve || "")]
    ];
    if (comp.derating_by_temp_c) {
      var dKeys = Object.keys(comp.derating_by_temp_c);
      var dStr = dKeys.map(function (t) { return t + "°=" + comp.derating_by_temp_c[t] + "A"; }).join(", ");
      specs.push(["جدول تخفيض الحرارة Derating", dStr]);
    }
    $("dsSpecs").innerHTML = specs.map(function (kv) {
      return "<div><strong>" + escapeHtml(kv[0]) + ":</strong><br/><span>" + escapeHtml(kv[1]) + "</span></div>";
    }).join("");

    var link = $("dsExtLink");
    if (comp.datasheet_url) {
      link.href = comp.datasheet_url;
      link.style.display = "inline-flex";
    } else {
      link.style.display = "none";
    }
    $("datasheetModal").classList.add("open");
  }

  function getTerminalOptionsForComp(comp, currentVal) {
    var spec = comp ? ROOT.State.getCompSpec(comp) : null;
    var poles = spec ? (spec.poles || 1) : 1;
    var opts = ["LOAD", "LINE"];
    if (poles >= 2) {
      for (var p = 1; p <= Math.min(4, poles); p++) {
        opts.push("LOAD-P" + p);
      }
      for (var p2 = 1; p2 <= Math.min(4, poles); p2++) {
        opts.push("LINE-P" + p2);
      }
    }
    if (currentVal && opts.indexOf(currentVal) < 0) opts.push(currentVal);
    return opts;
  }

  var TERM_LABELS_MAP = {
    "LINE": "LINE (دخول علوي — وسط)",
    "LOAD": "LOAD (خروج سفلي — وسط)",
    "LINE-P1": "LINE-P1 (دخول علوي L1)",
    "LINE-P2": "LINE-P2 (دخول علوي L2)",
    "LINE-P3": "LINE-P3 (دخول علوي L3)",
    "LINE-P4": "LINE-P4 (دخول علوي N/P4)",
    "LOAD-P1": "LOAD-P1 (خروج سفلي L1)",
    "LOAD-P2": "LOAD-P2 (خروج سفلي L2)",
    "LOAD-P3": "LOAD-P3 (خروج سفلي L3)",
    "LOAD-P4": "LOAD-P4 (خروج سفلي N/P4)"
  };

  function fillTerminalSelect(selEl, comp, selectedVal) {
    if (!selEl) return;
    var opts = getTerminalOptionsForComp(comp, selectedVal);
    selEl.innerHTML = "";
    for (var i = 0; i < opts.length; i++) {
      var o = document.createElement("option");
      o.value = opts[i];
      o.textContent = TERM_LABELS_MAP[opts[i]] || opts[i];
      selEl.appendChild(o);
    }
    if (selectedVal && opts.indexOf(selectedVal) >= 0) selEl.value = selectedVal;
  }

  function renderInspector(state) {
    var body = $("inspectorBody");
    var sel = state.selection;
    if (!sel) {
      body.innerHTML = '<div class="form-box"><h4>ℹ️ خصائص العنصر المحدد</h4>' +
        '<div style="color:var(--muted); font-size:11.5px;">اضغط على أي قاطع أو بارة نحاس أو سلك أو قضيب DIN Rail أو مجرى أسلاك في اللوحة لتعديل مقاسه أو مكانه بالمليمتر، أو اسحب موديل جديد من مكتبة شنايدر.</div></div>';
      return;
    }

    if (sel.type === "component") {
      var c = ROOT.State.findCompByUid(sel.uid);
      var s = c ? ROOT.State.getCompSpec(c) : null;
      if (!c || !s) return;
      var curMount = ROOT.State.getEffectiveMountMode(c, s);
      var mountVal = (c.mount_plane || "plate") === "inner_door" ? "inner_door" : (curMount === "deadfront_flush" ? "deadfront_flush" : (curMount === "plate_direct" ? "plate_direct" : "din"));
      var curZOff = typeof c.z_offset_mm === "number" ? c.z_offset_mm : 0;
      var effZNow = ROOT.State.getEffectiveCompZ(c, s);
      var innerDoorZNow = ROOT.State.getInnerDoorZ ? ROOT.State.getInnerDoorZ() : 495;
      body.innerHTML =
        '<div class="form-box"><h4>🎛️ الجهاز: ' + escapeHtml(c.tag) + ' (' + escapeHtml(s.part_number) + ')</h4>' +
        '<div style="display:flex; gap:8px; align-items:center; margin-bottom:8px;">' +
        '<img src="' + ROOT.Catalog.generateComponentSvgDataUri(s) + '" style="width:46px;height:46px;border-radius:6px;background:#090e1a;border:1px solid var(--border);object-fit:contain;" />' +
        '<div style="font-size:11px; color:var(--muted);">' + escapeHtml(s.series) + '<br/><b>' + s.width_mm + '×' + s.height_mm + '×' + s.depth_mm + ' mm</b> | ' + s.rated_amps + 'A</div></div>' +
        '<div class="field-row"><span>الرمز Tag:</span><input type="text" id="insTag" value="' + escapeHtml(c.tag) + '"/></div>' +
        '<div class="field-row"><span>مستوى ونوع التثبيت:</span><select id="insMountMode">' +
        '<option value="din"' + (mountVal === "din" ? ' selected' : '') + '>على بارة DIN Rail (بليتة)</option>' +
        '<option value="plate_direct"' + (mountVal === "plate_direct" ? ' selected' : '') + '>على البليتة مباشرة (M4/M6)</option>' +
        '<option value="deadfront_flush"' + (mountVal === "deadfront_flush" ? ' selected' : '') + '>📐 وش المراية (المراية مقصوصة للـ ON/OFF)</option>' +
        '<option value="inner_door"' + (mountVal === "inner_door" ? ' selected' : '') + '>على باب المراية (العدادات والأزرار)</option>' +
        '</select></div>' +
        '<div class="field-row"><span>رفع عن البليتة Z-Spacer (mm):</span><div style="display:flex;gap:4px;width:54%;align-items:center;">' +
        '<input type="range" id="insZRange" min="0" max="420" step="5" value="' + curZOff + '" style="flex:1;" />' +
        '<input type="number" id="insZOffset" min="0" max="500" step="5" value="' + curZOff + '" style="width:54px;" />' +
        '</div></div>' +
        '<div style="font-size:10.5px; color:var(--accent-blue); margin-bottom:6px;">عمق التركيب الفعلي: <b>Z=' + effZNow + ' mm</b> → الواجهة: <b>' + Math.round((effZNow + s.depth_mm) * 10) / 10 + ' mm</b> | المراية: <b>' + innerDoorZNow + ' mm</b></div>' +
        '<div style="display:flex; gap:4px; flex-wrap:wrap; margin-bottom:6px;">' +
        '<button class="btn btn-sm ins-z-chip" data-z="0">بليتة (0)</button>' +
        '<button class="btn btn-sm ins-z-chip" data-z="50">+50 mm</button>' +
        '<button class="btn btn-sm ins-z-chip" data-z="120">+120 mm</button>' +
        '<button class="btn btn-sm ins-z-chip" data-z="200">+200 mm</button>' +
        '<button class="btn btn-sm btn-schneider" id="btnInsFlush">📐 وش المراية</button>' +
        '</div>' +
        '<div class="field-row"><span>X (mm):</span><input type="number" id="insX" value="' + c.x_mm + '"/></div>' +
        '<div class="field-row"><span>Y (mm):</span><input type="number" id="insY" value="' + c.y_mm + '"/></div>' +
        '<div style="display:flex; gap:5px; flex-wrap:wrap; margin-top:8px;">' +
        '<button class="btn btn-sm btn-schneider" id="btnInsApply">✓ حفظ</button>' +
        '<button class="btn btn-sm" id="btnInsSnap">🧲 تثبيت على DIN</button>' +
        '<button class="btn btn-sm" id="btnInsPlate">🪧 على البليتة</button>' +
        '<button class="btn btn-sm" id="btnInsTrace">🔍 تتبع أسلاكه</button>' +
        '<button class="btn btn-sm" id="btnInsDup">⧉ تكرار</button>' +
        '<button class="btn btn-sm btn-danger" id="btnInsDel">🗑 حذف</button>' +
        '</div></div>';

      function applyMountChoice(val) {
        if (val === "inner_door") {
          ROOT.State.updateComponentProperties(c.uid, { mount_plane: "inner_door", z_offset_mm: 0 });
          setStatus("تم نقل " + c.tag + " إلى الباب الداخلي (التقفيلة)");
        } else if (val === "deadfront_flush") {
          ROOT.State.updateComponentProperties(c.uid, { mount_plane: "plate", mount_mode: "deadfront_flush", z_offset_mm: 0 });
          setStatus("📐 تم ضبط " + c.tag + " قياسياً على وش المراية المقصوصة ليظهر زر ON/OFF والـ Trip");
        } else if (val === "plate_direct") {
          ROOT.State.updateComponentProperties(c.uid, { mount_plane: "plate", mount_mode: "plate_direct", z_offset_mm: parseFloat($("insZOffset").value) || 0 });
          setStatus("تم تثبيت " + c.tag + " مباشرة على البليتة بمسامير (M4/M6)");
        } else {
          ROOT.State.updateComponentProperties(c.uid, { mount_plane: "plate", mount_mode: "din", z_offset_mm: parseFloat($("insZOffset").value) || 0 });
          setStatus("تم تثبيت " + c.tag + " على بارة DIN Rail 35mm");
        }
      }
      $("insMountMode").onchange = function () { applyMountChoice($("insMountMode").value); };
      $("insZRange").oninput = function () { $("insZOffset").value = this.value; };
      $("insZRange").onchange = function () { ROOT.State.updateComponentProperties(c.uid, { z_offset_mm: parseFloat(this.value) || 0 }); };
      $("insZOffset").onchange = function () { ROOT.State.updateComponentProperties(c.uid, { z_offset_mm: parseFloat(this.value) || 0 }); };
      body.querySelectorAll(".ins-z-chip").forEach(function (btnZ) {
        btnZ.onclick = function () {
          var zv = parseFloat(btnZ.getAttribute("data-z")) || 0;
          ROOT.State.updateComponentProperties(c.uid, { mount_plane: "plate", mount_mode: s.din_rail ? "din" : "plate_direct", z_offset_mm: zv });
          setStatus("تم رفع " + c.tag + " بـ Spacer +" + zv + " mm عن البليتة");
        };
      });
      $("btnInsFlush").onclick = function () { applyMountChoice("deadfront_flush"); };
      $("btnInsApply").onclick = function () {
        var mv = $("insMountMode").value;
        ROOT.State.updateComponentProperties(c.uid, {
          tag: $("insTag").value,
          x_mm: parseFloat($("insX").value),
          y_mm: parseFloat($("insY").value),
          z_offset_mm: parseFloat($("insZOffset").value) || 0,
          mount_plane: mv === "inner_door" ? "inner_door" : "plate",
          mount_mode: mv === "inner_door" ? undefined : mv
        });
      };
      $("btnInsSnap").onclick = function () {
        ROOT.State.snapComponentToNearestRail(c.uid);
        setStatus("تم محاذاة " + c.tag + " على سنتر بارة DIN Rail بالملي");
      };
      $("btnInsPlate").onclick = function () { applyMountChoice("plate_direct"); };
      $("btnInsTrace").onclick = function () { ROOT.State.traceSelection("component", c.uid); };
      $("btnInsDup").onclick = function () { ROOT.State.duplicateComponent(c.uid); };
      $("btnInsDel").onclick = function () { ROOT.State.deleteSelected(); };
    } else if (sel.type === "busbar") {
      var b = ROOT.State.findBusbarByUid(sel.uid);
      if (!b) return;
      var lenMm = 0;
      for (var i = 0; i < b.points.length - 1; i++) {
        lenMm += Math.hypot(b.points[i + 1].x - b.points[i].x, b.points[i + 1].y - b.points[i].y);
      }
      var pStart = b.points[0] || { x: 0, y: 0 };
      var pEnd = b.points[b.points.length - 1] || pStart;
      body.innerHTML =
        '<div class="form-box"><h4>🟧 البارة النحاس: ' + escapeHtml(b.tag) + ' (' + escapeHtml(b.spec_label) + ')</h4>' +
        '<div style="font-size:11px; color:var(--muted); margin-bottom:7px;">السعة: <b style="color:#fbbf24;">' + b.ampacity_a + ' A</b> | الطول: <b>' + Math.round(lenMm) + ' mm</b> | نقاط الثني: <b>' + b.points.length + '</b></div>' +
        '<div class="field-row"><span>الفازة:</span><select id="insBbPhase"><option value="L1">L1</option><option value="L2">L2</option><option value="L3">L3</option><option value="N">N</option><option value="PE">PE</option></select></div>' +
        '<div class="field-row"><span>العمق Z (mm):</span><input type="number" id="insBbZ" value="' + Math.round(b.z_mm || 48) + '"/></div>' +
        '<div class="field-row"><span>البداية X1 / Y1:</span><div style="display:flex;gap:4px;"><input type="number" id="insBbX1" style="width:64px" value="' + Math.round(pStart.x) + '"/><input type="number" id="insBbY1" style="width:64px" value="' + Math.round(pStart.y) + '"/></div></div>' +
        '<div class="field-row"><span>النهاية X2 / Y2:</span><div style="display:flex;gap:4px;"><input type="number" id="insBbX2" style="width:64px" value="' + Math.round(pEnd.x) + '"/><input type="number" id="insBbY2" style="width:64px" value="' + Math.round(pEnd.y) + '"/></div></div>' +
        '<div class="field-row"><span>أدخل مقاس (أو 28x6):</span><input type="text" id="insBbInput" value="' + escapeHtml(b.spec_label) + '"/></div>' +
        '<div style="display:flex; gap:4px; flex-wrap:wrap; margin-top:7px;">' +
        '<button class="btn btn-sm btn-schneider" id="btnBbApplyPos">✓ تطبيق الإحداثيات</button>' +
        '<button class="btn btn-sm" id="btnBbUp" title="تحريك لأعلى 20mm">↑</button>' +
        '<button class="btn btn-sm" id="btnBbDown" title="تحريك لأسفل 20mm">↓</button>' +
        '<button class="btn btn-sm" id="btnBbRight" title="تحريك لليمين 20mm">→</button>' +
        '<button class="btn btn-sm" id="btnBbLeft" title="تحريك لليسار 20mm">←</button>' +
        '</div>' +
        '<div style="display:flex; gap:5px; flex-wrap:wrap; margin-top:6px;">' +
        '<button class="btn btn-sm btn-copper" id="btnBbResize">📏 ضبط لأقرب مقاس DIN</button>' +
        '<button class="btn btn-sm" id="btnBbRotate">🔄 تدوير 90° (أفقي/رأسي)</button>' +
        '<button class="btn btn-sm" id="btnBbBend">📐 ' + (b.points.length > 2 ? "إزالة زاوية 90°" : "إضافة زاوية 90°") + '</button>' +
        '<button class="btn btn-sm btn-danger" id="btnBbDel">🗑 حذف البارة</button>' +
        '</div>' +
        '<div style="font-size:10.5px; color:var(--muted); margin-top:6px;">تلميح: اسحب البارة مباشرة بالماوس (في وضع 3D و2D)، أو اسحب المربعات الصفراء عند طرفيها لتطويلها، أو استخدم أسهم الكيبورد.</div></div>';

      $("insBbPhase").value = b.phase || "L1";
      $("btnBbApplyPos").onclick = function () {
        ROOT.State.updateBusbarProperties(b.uid, {
          phase: $("insBbPhase").value,
          z_mm: parseFloat($("insBbZ").value),
          x1: parseFloat($("insBbX1").value),
          y1: parseFloat($("insBbY1").value),
          x2: parseFloat($("insBbX2").value),
          y2: parseFloat($("insBbY2").value)
        });
        setStatus("تم تحديث إحداثيات وعمق البارة " + b.tag);
      };
      $("btnBbUp").onclick = function () { ROOT.State.moveBusbar(b.uid, 0, 20, true); };
      $("btnBbDown").onclick = function () { ROOT.State.moveBusbar(b.uid, 0, -20, true); };
      $("btnBbRight").onclick = function () { ROOT.State.moveBusbar(b.uid, 20, 0, true); };
      $("btnBbLeft").onclick = function () { ROOT.State.moveBusbar(b.uid, -20, 0, true); };
      $("btnBbResize").onclick = function () {
        var matched = ROOT.State.resizeBusbarStandard(b.uid, $("insBbInput").value);
        if (matched) setStatus("تم ضبط البارة لأقرب مقاس قياسي DIN 43671: " + matched.spec + " (" + matched.ampacity_a + "A)");
      };
      $("btnBbRotate").onclick = function () { ROOT.State.rotateBusbar90(b.uid); };
      $("btnBbBend").onclick = function () { ROOT.State.addOrToggle90Bend(b.uid); };
      $("btnBbDel").onclick = function () { ROOT.State.deleteSelected(); };
    } else if (sel.type === "wire") {
      var w = ROOT.State.findWireByUid(sel.uid);
      if (!w) return;
      var c1 = ROOT.State.findCompByUid(w.from_uid);
      var c2 = ROOT.State.findCompByUid(w.to_uid);
      var compOptsHtml = "";
      for (var ci = 0; ci < state.components.length; ci++) {
        var cmpI = state.components[ci];
        compOptsHtml += '<option value="' + escapeHtml(cmpI.uid) + '">' + escapeHtml(cmpI.tag + " (" + cmpI.part_number + ")") + '</option>';
      }
      var bendsCnt = Math.max(0, (w.route_pts ? w.route_pts.length : 2) - 2);
      var cInfoW = ROOT.State.getCableSizeInfo ? ROOT.State.getCableSizeInfo(w.size_mm2) : { ampacity_a: 32, outer_dia_mm: 4.6, gland: "M20", lug: "" };
      body.innerHTML =
        '<div class="form-box"><h4>🔌 السلك والترميز: [' + escapeHtml(w.code) + ']</h4>' +
        '<div style="font-size:11px; color:var(--accent-blue); margin-bottom:4px;">' + escapeHtml((c1 ? c1.tag : "?") + ":" + w.from_term + " → " + (c2 ? c2.tag : "?") + ":" + w.to_term) + ' | الطول: <b>' + w.length_mm + ' mm</b> | الانحناءات: <b>' + bendsCnt + '</b></div>' +
        '<div id="insWSpecBadge" style="font-size:10.5px; color:var(--muted); margin-bottom:7px;">' + w.size_mm2 + 'mm² | سعة ~' + cInfoW.ampacity_a + 'A | قطر ~' + cInfoW.outer_dia_mm + 'mm | جلاند ' + cInfoW.gland + '</div>' +
        '<div class="field-row"><span>الترميز Ferrule:</span><input type="text" id="insWCode" value="' + escapeHtml(w.code) + '"/></div>' +
        '<div class="field-row"><span>الفازة:</span><select id="insWPhase">' +
        '<option value="L1">L1</option><option value="L2">L2</option><option value="L3">L3</option><option value="N">N</option><option value="PE">PE</option><option value="CTRL">CTRL</option>' +
        '</select></div>' +
        '<div class="field-row"><span>مقاس الكابل (mm²):</span><div style="display:flex;gap:4px;width:56%;"><select id="insWSizePreset" style="flex:1;">' +
        '<option value="1.5">1.5</option><option value="2.5">2.5</option><option value="4">4</option><option value="6">6</option><option value="10">10</option><option value="16">16</option><option value="25">25</option><option value="35">35</option><option value="50">50</option><option value="70">70</option><option value="95">95</option><option value="120">120</option><option value="150">150</option><option value="185">185</option><option value="240">240</option><option value="300">300</option>' +
        '</select><input type="number" step="0.5" min="0.5" max="500" id="insWSize" style="width:54px;" value="' + w.size_mm2 + '"/></div></div>' +
        '<div class="field-row"><span>من جهاز:</span><select id="insWFrom">' + compOptsHtml + '</select></div>' +
        '<div class="field-row"><span>نقطة البداية:</span><select id="insWFromTerm"></select></div>' +
        '<div class="field-row"><span>إلى جهاز:</span><select id="insWTo">' + compOptsHtml + '</select></div>' +
        '<div class="field-row"><span>نقطة النهاية:</span><select id="insWToTerm"></select></div>' +
        '<div class="field-row"><span>نمط المسار:</span><select id="insWRouteMode"><option value="duct">داخل المجاري القياسية (Duct)</option><option value="direct">مسار مباشر مختصر (Direct)</option></select></div>' +
        '<div style="display:flex; gap:5px; flex-wrap:wrap; margin-top:7px;">' +
        '<button class="btn btn-sm btn-schneider" id="btnWReconnFrom" style="flex:1; justify-content:center;">🎯 تغيير البداية بالماوس</button>' +
        '<button class="btn btn-sm" id="btnWReconnTo" style="flex:1; justify-content:center;">🎯 تغيير النهاية بالماوس</button>' +
        '</div>' +
        '<div style="display:flex; gap:5px; flex-wrap:wrap; margin-top:6px;">' +
        '<button class="btn btn-sm btn-schneider" id="btnWApply">✓ حفظ الترميز والمقطع</button>' +
        '<button class="btn btn-sm" id="btnWAddBend">➕ نقطة انحناء</button>' +
        '<button class="btn btn-sm" id="btnWResetRoute">🔄 إعادة ضبط المسار</button>' +
        '<button class="btn btn-sm" id="btnWReverse">⇄ عكس الاتجاه</button>' +
        '<button class="btn btn-sm" id="btnWTrace">🔍 تتبع المسار</button>' +
        '<button class="btn btn-sm btn-danger" id="btnWDel">🗑 حذف</button>' +
        '</div>' +
        '<div style="font-size:10.5px; color:var(--muted); margin-top:6px;">اسحب الدائرة الخضراء (البداية) أو الزرقاء (النهاية) وأفلتها على أي طرف قاطع لتغيير التوصيل، أو اسحب المربعات الصفراء لتغيير المسار.</div></div>';
      $("insWPhase").value = w.phase;
      if ($("insWSizePreset")) $("insWSizePreset").value = String(w.size_mm2);
      $("insWFrom").value = w.from_uid;
      $("insWTo").value = w.to_uid;
      $("insWRouteMode").value = w.route_mode === "direct" ? "direct" : "duct";
      fillTerminalSelect($("insWFromTerm"), c1, w.from_term);
      fillTerminalSelect($("insWToTerm"), c2, w.to_term);
      if ($("insWSizePreset")) {
        $("insWSizePreset").onchange = function () {
          $("insWSize").value = this.value;
          ROOT.State.updateWireProperties(w.uid, { size_mm2: parseFloat(this.value) });
        };
      }
      $("insWSize").onchange = function () {
        var nv = parseFloat(this.value);
        if (!isNaN(nv) && nv >= 0.5) {
          ROOT.State.updateWireProperties(w.uid, { size_mm2: nv });
        }
      };
      $("insWFrom").onchange = function () {
        if (this.value === $("insWTo").value) {
          this.value = w.from_uid;
          setStatus("⚠️ لا يمكن توصيل طرفي السلك بنفس الجهاز");
          return;
        }
        var nc1 = ROOT.State.findCompByUid(this.value);
        var nc1Spec = nc1 ? ROOT.State.getCompSpec(nc1) : null;
        var defTerm1 = (nc1Spec && nc1Spec.poles >= 2) ? "LOAD-P1" : "LOAD";
        ROOT.State.updateWireProperties(w.uid, { from_uid: this.value, from_term: defTerm1 });
        setStatus("تم تغيير بداية السلك [" + w.code + "] فوراً");
      };
      $("insWTo").onchange = function () {
        if (this.value === $("insWFrom").value) {
          this.value = w.to_uid;
          setStatus("⚠️ لا يمكن توصيل طرفي السلك بنفس الجهاز");
          return;
        }
        var nc2 = ROOT.State.findCompByUid(this.value);
        var nc2Spec = nc2 ? ROOT.State.getCompSpec(nc2) : null;
        var defTerm2 = (nc2Spec && nc2Spec.poles >= 2) ? "LINE-P1" : "LINE";
        ROOT.State.updateWireProperties(w.uid, { to_uid: this.value, to_term: defTerm2 });
        setStatus("تم تغيير نهاية السلك [" + w.code + "] فوراً");
      };
      $("insWFromTerm").onchange = function () {
        ROOT.State.updateWireProperties(w.uid, { from_term: this.value });
        setStatus("تم تغيير نقطة البداية إلى " + this.value);
      };
      $("insWToTerm").onchange = function () {
        ROOT.State.updateWireProperties(w.uid, { to_term: this.value });
        setStatus("تم تغيير نقطة النهاية إلى " + this.value);
      };
      $("insWRouteMode").onchange = function () {
        ROOT.State.updateWireProperties(w.uid, { route_mode: this.value });
        setStatus("تم تحديث نمط مسار السلك (" + this.value + ")");
      };
      $("btnWReconnFrom").onclick = function () {
        if (engine) engine.startReconnectWireEnd(w.uid, "from");
        setStatus("اضغط على أي نقطة توصيل خضراء على اللوحة لتوصيل بداية السلك بها (Esc للإلغاء)");
      };
      $("btnWReconnTo").onclick = function () {
        if (engine) engine.startReconnectWireEnd(w.uid, "to");
        setStatus("اضغط على أي نقطة توصيل خضراء على اللوحة لتوصيل نهاية السلك بها (Esc للإلغاء)");
      };
      $("btnWApply").onclick = function () {
        ROOT.State.updateWireProperties(w.uid, {
          code: $("insWCode").value,
          phase: $("insWPhase").value,
          size_mm2: parseFloat($("insWSize").value),
          from_uid: $("insWFrom").value,
          from_term: $("insWFromTerm").value,
          to_uid: $("insWTo").value,
          to_term: $("insWToTerm").value,
          route_mode: $("insWRouteMode").value
        });
        setStatus("تم حفظ وتحديث السلك [" + w.code + "]");
      };
      $("btnWAddBend").onclick = function () {
        ROOT.State.addWireWaypoint(w.uid);
        setStatus("تمت إضافة نقطة انحناء جديدة — اسحب المربع الأصفر لتعديل المسار");
      };
      $("btnWResetRoute").onclick = function () {
        ROOT.State.resetWireRoute(w.uid, $("insWRouteMode").value);
        setStatus("تمت إعادة حساب المسار التلقائي للسلك [" + w.code + "]");
      };
      $("btnWReverse").onclick = function () {
        ROOT.State.reverseWireDirection(w.uid);
        setStatus("تم عكس اتجاه توصيل السلك [" + w.code + "]");
      };
      $("btnWTrace").onclick = function () { ROOT.State.traceSelection("wire", w.uid); };
      $("btnWDel").onclick = function () { ROOT.State.deleteSelected(); };
    } else if (sel.type === "rail") {
      var rl = ROOT.State.findRailById(sel.uid);
      if (!rl) return;
      var mountedCnt = 0;
      for (var mc = 0; mc < state.components.length; mc++) {
        if (state.components[mc].rail_id === rl.id) mountedCnt++;
      }
      var rlLen = Math.round(rl.x_end_mm - rl.x_start_mm);
      body.innerHTML =
        '<div class="form-box"><h4>📏 قضيب التثبيت: ' + escapeHtml(rl.id) + '</h4>' +
        '<div style="font-size:11px; color:var(--muted); margin-bottom:7px;">الطول: <b style="color:#38bdf8;">' + rlLen + ' mm</b> | الارتفاع Y: <b>' + Math.round(rl.y_mm) + ' mm</b> | الأجهزة المركبة: <b>' + mountedCnt + '</b></div>' +
        '<div class="field-row"><span>الوصف Label:</span><input type="text" id="insRailLabel" value="' + escapeHtml(rl.label || rl.id) + '"/></div>' +
        '<div class="field-row"><span>الارتفاع Y (mm):</span><input type="number" id="insRailY" value="' + Math.round(rl.y_mm) + '"/></div>' +
        '<div class="field-row"><span>البداية X1 / النهاية X2:</span><div style="display:flex;gap:4px;"><input type="number" id="insRailX1" style="width:64px" value="' + Math.round(rl.x_start_mm) + '"/><input type="number" id="insRailX2" style="width:64px" value="' + Math.round(rl.x_end_mm) + '"/></div></div>' +
        '<div style="display:flex; gap:4px; flex-wrap:wrap; margin-top:7px;">' +
        '<button class="btn btn-sm btn-schneider" id="btnRailApply">✓ حفظ</button>' +
        '<button class="btn btn-sm" id="btnRailUp" title="رفع 20mm (مع الأجهزة المركبة)">↑</button>' +
        '<button class="btn btn-sm" id="btnRailDown" title="إنزال 20mm (مع الأجهزة المركبة)">↓</button>' +
        '<button class="btn btn-sm" id="btnRailRight" title="يمين 20mm">→</button>' +
        '<button class="btn btn-sm" id="btnRailLeft" title="يسار 20mm">←</button>' +
        '<button class="btn btn-sm btn-danger" id="btnRailDel">🗑 حذف</button>' +
        '</div>' +
        '<div style="font-size:10.5px; color:var(--muted); margin-top:6px;">تلميح: تحريك الـ DIN Rail يحرك معه كل القواطع والكونتاكتورات المركبة عليه تلقائياً.</div></div>';

      $("btnRailApply").onclick = function () {
        ROOT.State.updateDinRailProperties(rl.id, {
          label: $("insRailLabel").value,
          y_mm: parseFloat($("insRailY").value),
          x_start_mm: parseFloat($("insRailX1").value),
          x_end_mm: parseFloat($("insRailX2").value)
        });
        setStatus("تم تحديث مقاس ومكان " + rl.id);
      };
      $("btnRailUp").onclick = function () { ROOT.State.moveDinRail(rl.id, 0, 20, true, true); };
      $("btnRailDown").onclick = function () { ROOT.State.moveDinRail(rl.id, 0, -20, true, true); };
      $("btnRailRight").onclick = function () { ROOT.State.moveDinRail(rl.id, 20, 0, true, true); };
      $("btnRailLeft").onclick = function () { ROOT.State.moveDinRail(rl.id, -20, 0, true, true); };
      $("btnRailDel").onclick = function () { ROOT.State.deleteSelected(); };
    } else if (sel.type === "duct") {
      var dk = ROOT.State.findDuctById(sel.uid);
      if (!dk) return;
      body.innerHTML =
        '<div class="form-box"><h4>🗂 مجرى الأسلاك: ' + escapeHtml(dk.id) + '</h4>' +
        '<div style="font-size:11px; color:var(--muted); margin-bottom:7px;">الاتجاه: <b style="color:#38bdf8;">' + (dk.orientation === "V" ? "رأسي (Vertical)" : "أفقي (Horizontal)") + '</b> | المقاس: <b>' + dk.width_mm + '×' + dk.height_mm + '×' + dk.depth_mm + ' mm</b></div>' +
        '<div class="field-row"><span>الاتجاه:</span><select id="insDuctOri"><option value="H">أفقي (H)</option><option value="V">رأسي (V)</option></select></div>' +
        '<div class="field-row"><span>X / Y (mm):</span><div style="display:flex;gap:4px;"><input type="number" id="insDuctX" style="width:64px" value="' + Math.round(dk.x_mm) + '"/><input type="number" id="insDuctY" style="width:64px" value="' + Math.round(dk.y_mm) + '"/></div></div>' +
        '<div class="field-row"><span>العرض W / الارتفاع H:</span><div style="display:flex;gap:4px;"><input type="number" id="insDuctW" style="width:64px" value="' + Math.round(dk.width_mm) + '"/><input type="number" id="insDuctH" style="width:64px" value="' + Math.round(dk.height_mm) + '"/></div></div>' +
        '<div class="field-row"><span>العمق Depth (mm):</span><input type="number" id="insDuctD" value="' + Math.round(dk.depth_mm || 60) + '"/></div>' +
        '<div style="display:flex; gap:4px; flex-wrap:wrap; margin-top:7px;">' +
        '<button class="btn btn-sm btn-schneider" id="btnDuctApply">✓ حفظ</button>' +
        '<button class="btn btn-sm" id="btnDuctUp" title="رفع 20mm">↑</button>' +
        '<button class="btn btn-sm" id="btnDuctDown" title="إنزال 20mm">↓</button>' +
        '<button class="btn btn-sm" id="btnDuctRight" title="يمين 20mm">→</button>' +
        '<button class="btn btn-sm" id="btnDuctLeft" title="يسار 20mm">←</button>' +
        '<button class="btn btn-sm" id="btnDuctRotate">🔄 تدوير 90°</button>' +
        '<button class="btn btn-sm btn-danger" id="btnDuctDel">🗑 حذف</button>' +
        '</div></div>';
      $("insDuctOri").value = dk.orientation || "H";
      $("btnDuctApply").onclick = function () {
        ROOT.State.updateCableDuctProperties(dk.id, {
          orientation: $("insDuctOri").value,
          x_mm: parseFloat($("insDuctX").value),
          y_mm: parseFloat($("insDuctY").value),
          width_mm: parseFloat($("insDuctW").value),
          height_mm: parseFloat($("insDuctH").value),
          depth_mm: parseFloat($("insDuctD").value)
        });
        setStatus("تم تحديث مقاس ومكان مجرى الأسلاك " + dk.id);
      };
      $("btnDuctUp").onclick = function () { ROOT.State.moveCableDuct(dk.id, 0, 20, true); };
      $("btnDuctDown").onclick = function () { ROOT.State.moveCableDuct(dk.id, 0, -20, true); };
      $("btnDuctRight").onclick = function () { ROOT.State.moveCableDuct(dk.id, 20, 0, true); };
      $("btnDuctLeft").onclick = function () { ROOT.State.moveCableDuct(dk.id, -20, 0, true); };
      $("btnDuctRotate").onclick = function () { ROOT.State.rotateCableDuct90(dk.id); };
      $("btnDuctDel").onclick = function () { ROOT.State.deleteSelected(); };
    }
  }

  var wireSlackMm = 60;

  function renderWireTable(state) {
    var wrap = $("wireTableWrap");
    var cbom = ROOT.State.computeCableAndCopperBom ? ROOT.State.computeCableAndCopperBom(wireSlackMm) : null;
    if (state.wires.length === 0 && (!cbom || cbom.busbar_copper_kg === 0)) {
      wrap.innerHTML = '<div style="color:var(--muted); padding:10px; text-align:center;">لا توجد أسلاك ممررة بعد. استخدم أداة "سلك + ترميز".</div>';
      return;
    }
    var summaryHtml = "";
    if (cbom) {
      summaryHtml += '<div class="form-box" style="margin-bottom:8px;">' +
        '<h4>📦 حصر الكابلات، النحاس، والترامل (باور + كنترول)</h4>' +
        '<div class="field-row" style="margin-bottom:6px;"><span>زيادة التقشير والترامل لكل وصلة:</span>' +
        '<select id="wireSlackSelect">' +
        '<option value="0"' + (wireSlackMm === 0 ? ' selected' : '') + '>0 mm (طول هندسي صافي)</option>' +
        '<option value="60"' + (wireSlackMm === 60 ? ' selected' : '') + '>+60 mm (قياسي للترامل)</option>' +
        '<option value="100"' + (wireSlackMm === 100 ? ' selected' : '') + '>+100 mm (أمان ومرونة)</option>' +
        '</select></div>' +
        '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;font-size:11px;margin-bottom:8px;">' +
        '<div style="background:#090e1a;border:1px solid var(--border);border-radius:5px;padding:5px;">⚡ باور<br/><b style="color:#f87171;">' + cbom.power_length_m + ' m</b></div>' +
        '<div style="background:#090e1a;border:1px solid var(--border);border-radius:5px;padding:5px;">🎛️ كنترول<br/><b style="color:#fb923c;">' + cbom.control_length_m + ' m</b></div>' +
        '<div style="background:#090e1a;border:1px solid var(--border);border-radius:5px;padding:5px;">🔩 إجمالي الترامل<br/><b style="color:#38bdf8;">' + cbom.total_lugs_qty + ' pcs</b></div>' +
        '<div style="background:#090e1a;border:1px solid var(--border);border-radius:5px;padding:5px;">🟠 نحاس الكابلات<br/><b style="color:#fbbf24;">' + cbom.wire_copper_kg + ' kg</b></div>' +
        '<div style="background:#090e1a;border:1px solid var(--border);border-radius:5px;padding:5px;">🟧 نحاس البارات<br/><b style="color:#f59e0b;">' + cbom.busbar_copper_kg + ' kg</b></div>' +
        '<div style="background:#090e1a;border:1px solid var(--border);border-radius:5px;padding:5px;">⚖️ إجمالي النحاس<br/><b style="color:#4ade80;">' + cbom.total_copper_kg + ' kg</b></div>' +
        '</div>' +
        (cbom.door_loom_wires > 0
          ? '<div style="font-size:11px; color:#93c5fd; margin-bottom:6px;">🌀 <b>مكرونة الباب (Spiral Door Loom):</b> ' + cbom.door_loom_m + ' m (' + cbom.door_loom_wires + ' سلك على الباب)</div>'
          : '');
      var totalsRows = (cbom.totals_by_size && cbom.totals_by_size.length) ? cbom.totals_by_size : cbom.by_size;
      if (totalsRows.length > 0) {
        summaryHtml += '<table class="data-table" style="margin-bottom:6px;"><thead><tr><th>المقاس</th><th>العدد</th><th>الطول الصافي</th><th>إجمالي (+ترامل)</th><th>نحاس</th><th>الترامل / اللقم</th></tr></thead><tbody>';
        for (var si = 0; si < totalsRows.length; si++) {
          var rowS = totalsRows[si];
          summaryHtml += '<tr>' +
            '<td><b>' + rowS.size_mm2 + 'mm²</b></td>' +
            '<td>' + rowS.wire_count + '</td>' +
            '<td>' + rowS.net_length_m + 'm</td>' +
            '<td><b style="color:#4ade80;">' + rowS.total_length_m + 'm</b></td>' +
            '<td style="color:#fbbf24;">' + rowS.copper_kg + 'kg</td>' +
            '<td style="font-size:10px;"><b>' + rowS.lug_qty + '×</b> ' + escapeHtml(rowS.lug_name.replace("Bootlace Ferrule ", "ترملة ").replace("Cu Ring/Tubular Lug ", "كبس ").replace("Cu Compression Lug ", "كبس ")) + '</td>' +
            '</tr>';
        }
        summaryHtml += '<tr style="background:#0f172a;font-weight:700;"><td>الإجمالي</td><td>' + cbom.wire_count + '</td><td>' + cbom.net_length_m + 'm</td><td style="color:#4ade80;">' + cbom.total_cable_length_m + 'm</td><td style="color:#fbbf24;">' + cbom.wire_copper_kg + 'kg</td><td>' + cbom.total_lugs_qty + ' قطعة</td></tr>';
        summaryHtml += '</tbody></table>';
      }
      if (cbom.accessories) {
        var acc = cbom.accessories;
        summaryHtml += '<div style="font-size:10.5px;color:#cbd5e1;background:#090e1a;border:1px solid var(--border);border-radius:5px;padding:6px;line-height:1.55;">' +
          '🧰 <b>الإكسسوارات والترمينيشن:</b> بار DIN: <b>' + acc.din_rail_m + 'm</b> (' + acc.din_rail_sticks_2m + ' عود 2م) | مجرى: <b>' + acc.wire_duct_m + 'm</b> (' + acc.wire_duct_sticks_2m + ' عود) | ' +
          'أرقام ترميز: <b>' + acc.wire_markers_qty + '</b> | أفيز/قواعد: <b>' + acc.cable_ties_qty + '/' + acc.door_tie_pads_qty + '</b> | جلاندات: <b>' + acc.cable_glands_qty + '</b>' +
          (acc.cooling_outlet_grilles_qty > 0 ? ' | فلاتر خروج: <b>' + acc.cooling_outlet_grilles_qty + '</b>' : '') +
          '</div>';
      }
      summaryHtml += '</div>';
    }

    var html = summaryHtml;
    if (state.wires.length > 0) {
      html += '<table class="data-table"><thead><tr><th>الترميز</th><th>من → إلى</th><th>mm²</th><th>الطول</th><th>Cu</th></tr></thead><tbody>';
      for (var i = 0; i < state.wires.length; i++) {
        var w = state.wires[i];
        var c1 = ROOT.State.findCompByUid(w.from_uid);
        var c2 = ROOT.State.findCompByUid(w.to_uid);
        var isSel = state.selection && state.selection.type === "wire" && state.selection.uid === w.uid;
        var cutLenM = ((w.length_mm || 0) + wireSlackMm) / 1000;
        var cuW = Math.round((parseFloat(w.size_mm2) || 4) * cutLenM * 0.00896 * 1000) / 1000;
        html += '<tr data-wuid="' + w.uid + '" class="' + (isSel ? "selected" : "") + '">' +
          '<td><span style="display:inline-block;padding:1px 5px;border-radius:3px;background:#facc15;color:#0f172a;font-weight:700;font-family:Consolas,monospace;">' + escapeHtml(w.code) + '</span></td>' +
          '<td>' + escapeHtml((c1 ? c1.tag : "?") + "→" + (c2 ? c2.tag : "?")) + '</td>' +
          '<td>' + w.size_mm2 + '</td>' +
          '<td>' + cutLenM.toFixed(2) + 'm</td>' +
          '<td>' + cuW + 'kg</td>' +
          '</tr>';
      }
      html += "</tbody></table>";
    }
    wrap.innerHTML = html;

    if ($("wireSlackSelect")) {
      $("wireSlackSelect").addEventListener("change", function () {
        wireSlackMm = parseFloat(this.value) || 0;
        renderWireTable(ROOT.State.get());
      });
    }

    var rows = wrap.querySelectorAll("tr[data-wuid]");
    for (var r = 0; r < rows.length; r++) {
      rows[r].addEventListener("click", function () {
        var uid = this.getAttribute("data-wuid");
        ROOT.State.traceSelection(null, null);
        ROOT.State.setSelection({ type: "wire", uid: uid });
        var tabIns = $("tabBtnInspector");
        if (tabIns) tabIns.click();
        setStatus("تم فتح خصائص السلك — اسحب الدائرة الخضراء/الزرقاء أو استخدم قوائم البداية والنهاية لتغيير التوصيل");
      });
    }
  }

  function buildThermalCurveSvg(stats) {
    var sw = stats.ambientSweep || [];
    if (sw.length < 2) return "";
    var w = 290, h = 92, padL = 28, padR = 10, padT = 10, padB = 18;
    var minX = 25, maxX = 55, minY = 25, maxY = Math.max(75, stats.topTempC + 6, stats.maxInternalC + 10);
    var mapX = function (v) { return padL + ((v - minX) / (maxX - minX)) * (w - padL - padR); };
    var mapY = function (v) { return (h - padB) - ((Math.max(minY, Math.min(maxY, v)) - minY) / (maxY - minY)) * (h - padT - padB); };
    var limitY = mapY(stats.maxInternalC);
    var pts = sw.map(function (pt) { return mapX(pt.ambient).toFixed(1) + "," + mapY(pt.topTemp).toFixed(1); }).join(" ");
    var curX = mapX(Math.max(minX, Math.min(maxX, stats.ambientC))).toFixed(1);
    var curY = mapY(stats.topTempC).toFixed(1);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" style="width:100%;height:92px;background:#090e1a;border:1px solid var(--border);border-radius:6px;margin-top:6px;">' +
      '<line x1="' + padL + '" y1="' + limitY.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + limitY.toFixed(1) + '" stroke="#ef4444" stroke-dasharray="4 3" stroke-width="1.2"/>' +
      '<text x="' + (w - padR - 2) + '" y="' + (limitY - 3).toFixed(1) + '" text-anchor="end" font-size="8.5" fill="#f87171">حد السقف ' + stats.maxInternalC + '°C</text>' +
      '<polyline fill="none" stroke="#3dcd58" stroke-width="2" points="' + pts + '"/>' +
      '<circle cx="' + curX + '" cy="' + curY + '" r="4.2" fill="' + (stats.topTempC > stats.maxInternalC ? "#ef4444" : "#38bdf8") + '" stroke="#fff" stroke-width="1"/>' +
      '<text x="' + padL + '" y="' + (h - 4) + '" font-size="8" fill="#94a3b8">خارجي 25°C</text>' +
      '<text x="' + (w - padR) + '" y="' + (h - 4) + '" text-anchor="end" font-size="8" fill="#94a3b8">55°C</text>' +
      '<text x="3" y="' + (padT + 5) + '" font-size="8" fill="#94a3b8">' + Math.round(maxY) + '°</text>' +
      '<text x="3" y="' + (h - padB) + '" font-size="8" fill="#94a3b8">' + minY + '°</text>' +
      '</svg>';
  }

  function renderBomAndThermal(state, stats) {
    var env = state.environment || { ambient_c: 35, mounting_type: "free_standing", max_internal_c: 55 };
    var fanHtml = stats.needsCoolingUnit
      ? ('<div style="color:#f87171; margin-top:4px; font-weight:700;">🔴 يلزم وحدة تكييف إضافية للوحة: ClimaSys CU 800-1500W</div>')
      : (stats.recommendedFan
        ? ('<div style="color:#facc15; margin-top:4px;">💨 مروحة مقترحة (' + stats.requiredAirflowM3h + ' m³/h): <b>' + escapeHtml(stats.recommendedFan.series) + ' (' + escapeHtml(stats.recommendedFan.part_number) + ')</b></div>')
        : (stats.installedFanCount > 0
          ? ('<div style="color:#4ade80; margin-top:4px;">💨 تبريد قسري نشط (' + stats.installedFanCount + ' مروحة = ' + stats.installedAirflowM3h + ' m³/h): خفض الحرارة من <b>' + stats.naturalTopTempC + '°C</b> إلى <b style="color:#4ade80;">' + stats.topTempC + '°C ✅</b></div>')
          : '<div style="color:#4ade80; margin-top:4px;">✓ التهوية الطبيعية كافية (Natural Convection OK)</div>'));

    var safeHtml = stats.safetyViolations && stats.safetyViolations.count > 0
      ? '<span style="color:#f87171;font-weight:700;">⚠️ ' + stats.safetyViolations.count + ' تداخل في D1/D2</span>'
      : '<span style="color:#4ade80;font-weight:700;">✓ 0 مخالفات (Schneider B-6)</span>';

    $("thermalCard").innerHTML =
      '<h4>🌡️ الحرارة IEC 60890 والحيز الخارجي والمساحات</h4>' +
      '<div class="field-row"><span>حرارة الجو الخارجي: <b id="lblAmbVal" style="color:#38bdf8;">' + env.ambient_c + '°C</b></span>' +
      '<input type="range" id="envAmbientRange" min="25" max="55" step="1" value="' + env.ambient_c + '" style="width:52%;" /></div>' +
      '<div class="field-row"><span>وضع تركيب الدولاب:</span>' +
      '<select id="envMountSelect">' +
      '<option value="free_standing">حر من كل الجوانب (Free-Standing)</option>' +
      '<option value="wall_mounted">ملاصق للحائط (Wall-Mounted)</option>' +
      '<option value="bayed_end">طرف صف لوحات (Bayed End)</option>' +
      '<option value="bayed_mid">وسط صف لوحات (Bayed Mid)</option>' +
      '</select></div>' +
      '<div class="field-row"><span>أقصى حرارة داخلية مسموحة (°C):</span>' +
      '<input type="number" id="envMaxTempInput" min="40" max="70" step="1" value="' + env.max_internal_c + '" /></div>' +
      '<div style="font-size:11.5px; line-height:1.58; margin-top:4px;">' +
      'سطح التبريد الفعّال Ae: <b>' + stats.effectiveSurfaceM2 + ' m²</b><br/>' +
      'الفقد الكلي: <b>' + stats.totalWatts + ' W</b> / حد التبريد الطبيعي: <b>' + stats.maxDissipationW + ' W</b>' +
      (stats.installedFanCount > 0 ? (' (مغلق بدون مراوح: <b style="color:#f87171;">' + stats.naturalTopTempC + '°C</b>)') : '') + '<br/>' +
      'الارتفاع ΔT: <b>+' + stats.deltaT + '°C</b> | منتصف: <b>' + stats.midTempC + '°C</b> | سقف: <b style="color:' + (stats.topTempC > env.max_internal_c ? "#ef4444" : "#4ade80") + ';">' + stats.topTempC + '°C</b><br/>' +
      'خلوص الباب (مع المقبض C3): <b style="color:' + (stats.doorClearanceMm < 25 ? "#ef4444" : "#4ade80") + ';">' + stats.doorClearanceMm + ' mm</b> | امتلاء المجاري: <b>' + stats.ductFillPct + '%</b><br/>' +
      'خلوص القوس والأمان: ' + safeHtml + '<br/>' +
      'كفاءة البارات بالحرارة: <b>' + Math.round(stats.busbarDeratingFactor * 100) + '%</b> | الوزن التقديري: <b>' + stats.totalWeightKg + ' kg</b>' +
      fanHtml +
      '<div style="margin-top:6px;">📐 استغلال البليتة: <b>' + stats.occupiedPct + '%</b> | مساحة احتياطية Spare: <b style="color:#38bdf8;">' + stats.spareSpacePct + '%</b>' +
      '<div class="progress-track"><div class="progress-fill" style="width:' + stats.occupiedPct + '%;"></div></div></div>' +
      buildThermalCurveSvg(stats) +
      '</div>';

    $("envMountSelect").value = env.mounting_type;
    $("envAmbientRange").addEventListener("input", function () {
      var lbl = $("lblAmbVal");
      if (lbl) lbl.textContent = this.value + "°C";
    });
    $("envAmbientRange").addEventListener("change", function () {
      ROOT.State.setEnvironment({ ambient_c: parseFloat(this.value) });
    });
    $("envMountSelect").addEventListener("change", function () {
      ROOT.State.setEnvironment({ mounting_type: this.value });
    });
    $("envMaxTempInput").addEventListener("change", function () {
      ROOT.State.setEnvironment({ max_internal_c: parseFloat(this.value) || 55 });
    });

    var counts = {};
    for (var i = 0; i < state.components.length; i++) {
      var c = state.components[i];
      var s = ROOT.State.getCompSpec(c) || {};
      if (!counts[c.part_number]) counts[c.part_number] = { spec: s, qty: 0 };
      counts[c.part_number].qty++;
    }

    var derHtml = "";
    if (stats.deratingRows && stats.deratingRows.length > 0) {
      derHtml += '<div class="form-box"><h4>📉 معامل تخفيض القواطع بالحرارة (Derating @ ' + stats.topTempC + '°C)</h4>' +
        '<table class="data-table"><thead><tr><th>القاطع</th><th>المقنن In</th><th>الفعلي Ir</th><th>النقص</th></tr></thead><tbody>';
      for (var dr = 0; dr < stats.deratingRows.length; dr++) {
        var rowD = stats.deratingRows[dr];
        derHtml += '<tr><td><b>' + escapeHtml(rowD.tag) + '</b> <span style="color:var(--muted);font-size:10px;">' + escapeHtml(rowD.part_number) + '</span></td>' +
          '<td>' + rowD.rated_amps + 'A</td>' +
          '<td style="color:' + (rowD.is_warn ? "#facc15" : "#4ade80") + ';font-weight:700;">' + rowD.effective_amps + 'A</td>' +
          '<td style="color:' + (rowD.is_warn ? "#f87171" : "#94a3b8") + ';">' + (rowD.drop_pct > 0 ? ("-" + rowD.drop_pct + "%") : "0%") + '</td></tr>';
      }
      derHtml += '</tbody></table></div>';
    }

    var cbom2 = ROOT.State.computeCableAndCopperBom ? ROOT.State.computeCableAndCopperBom(wireSlackMm) : null;
    var cuBoxHtml = "";
    if (cbom2) {
      var bySzChips = (cbom2.totals_by_size || []).map(function (t) {
        return '<span style="display:inline-block;margin:1px 3px 1px 0;padding:1px 5px;border-radius:4px;background:#0f172a;border:1px solid #334155;"><b>' + t.size_mm2 + 'mm²:</b> <span style="color:#4ade80;">' + t.total_length_m + 'm</span> (' + t.lug_qty + ' ترملة)</span>';
      }).join("");
      cuBoxHtml = '<div class="form-box"><h4>⚖️ إجمالي النحاس والكابلات والترامل</h4>' +
        '<div style="font-size:11.5px;line-height:1.6;">' +
        'إجمالي الكابلات: <b style="color:#4ade80;">' + cbom2.total_cable_length_m + ' m</b> (باور: <b>' + cbom2.power_length_m + ' m</b> | كنترول: <b>' + cbom2.control_length_m + ' m</b>)<br/>' +
        'نحاس الأسلاك: <b style="color:#fbbf24;">' + cbom2.wire_copper_kg + ' kg</b> | نحاس البارات: <b style="color:#f59e0b;">' + cbom2.busbar_copper_kg + ' kg</b> | الإجمالي: <b style="color:#4ade80;">' + cbom2.total_copper_kg + ' kg</b><br/>' +
        'الترامل والـ Ferrules: <b style="color:#38bdf8;">' + cbom2.total_lugs_qty + ' قطعة</b> (صغيرة: ' + cbom2.ferrules_qty + ' + كبس: ' + cbom2.heavy_lugs_qty + ')' +
        (bySzChips ? '<div style="margin-top:4px;font-size:10.5px;">' + bySzChips + '</div>' : '') +
        '</div></div>';
    }

    var html = derHtml + cuBoxHtml + '<table class="data-table"><thead><tr><th>الموديل</th><th>الكمية</th><th>التيار</th><th>الأبعاد mm</th></tr></thead><tbody>';
    for (var pn in counts) {
      if (!counts.hasOwnProperty(pn)) continue;
      var it = counts[pn];
      html += '<tr><td style="font-family:Consolas,monospace;color:var(--schneider);">' + escapeHtml(pn) + '</td>' +
        '<td><b>' + it.qty + '</b></td>' +
        '<td>' + (it.spec.rated_amps || 0) + 'A</td>' +
        '<td>' + it.spec.width_mm + '×' + it.spec.height_mm + '</td></tr>';
    }
    html += "</tbody></table>";
    $("bomTableWrap").innerHTML = html;
  }

  function refreshAllUI(state) {
    var stats = ROOT.State.computeThermalAndStats();
    var colEl = $("badgeCollisions");
    if (stats.collisions.count === 0) {
      colEl.className = "badge badge-ok";
      colEl.textContent = "0 Collisions";
    } else {
      colEl.className = "badge badge-err";
      colEl.textContent = stats.collisions.count + " Collision(s)";
    }
    $("badgeThermal").textContent = stats.totalWatts + " W | " + stats.topTempC + "°C";
    $("badgeCounts").textContent = state.components.length + " Devices | " + state.busbars.length + " Bars | " + state.wires.length + " Wires";

    var tb = $("traceBanner");
    if (state.traceResult && state.traceResult.summary) {
      tb.textContent = "🔍 TRACE: " + state.traceResult.summary;
      tb.classList.add("visible");
    } else {
      tb.classList.remove("visible");
    }

    var encSel = $("encSelect");
    if (encSel && state.enclosure) {
      var prevCustomOpt = encSel.querySelector("option[data-custom-enc='1']");
      if (prevCustomOpt) encSel.removeChild(prevCustomOpt);
      var existsInStd = false;
      for (var eo = 0; eo < encSel.options.length; eo++) {
        if (encSel.options[eo].value === state.enclosure.part_number) { existsInStd = true; break; }
      }
      if (!existsInStd) {
        var cOpt = document.createElement("option");
        cOpt.value = state.enclosure.part_number;
        cOpt.setAttribute("data-custom-enc", "1");
        cOpt.textContent = "مخصص: " + state.enclosure.width_mm + "×" + state.enclosure.height_mm + "×" + state.enclosure.depth_mm + " mm";
        encSel.appendChild(cOpt);
      }
      encSel.value = state.enclosure.part_number;
      if ($("btnCustomEnc")) {
        $("btnCustomEnc").textContent = "📐 تفصيل (" + state.enclosure.width_mm + "×" + state.enclosure.height_mm + "×" + state.enclosure.depth_mm + ")";
      }
    }
    if ($("defaultMountSelect") && ROOT.State.getDefaultMountMode) {
      $("defaultMountSelect").value = ROOT.State.getDefaultMountMode();
    }
    $("codingSchemeSelect").value = state.codingScheme;
    var uCnt = ROOT.State.getUndoCount ? ROOT.State.getUndoCount() : 0;
    var rCnt = ROOT.State.getRedoCount ? ROOT.State.getRedoCount() : 0;
    $("btnUndo").disabled = !ROOT.State.canUndo();
    $("btnRedo").disabled = !ROOT.State.canRedo();
    $("btnUndo").textContent = "↶ تراجع" + (uCnt > 0 ? " (" + uCnt + ")" : "");
    $("btnRedo").textContent = "↷ إعادة" + (rCnt > 0 ? " (" + rCnt + ")" : "");
    var visibleLayersCnt = 0;
    var layerChks = document.querySelectorAll("[data-layer]");
    layerChks.forEach(function (chk) {
      var k = chk.getAttribute("data-layer");
      if (state.layers.hasOwnProperty(k)) chk.checked = !!state.layers[k];
      if (chk.checked) visibleLayersCnt++;
    });
    if ($("lblLayersCount")) $("lblLayersCount").textContent = visibleLayersCnt + "/" + layerChks.length;
    if (state.enclosureFaces) {
      document.querySelectorAll("[data-enc-face]").forEach(function (chk) {
        var fk = chk.getAttribute("data-enc-face");
        if (state.enclosureFaces.hasOwnProperty(fk)) chk.checked = !!state.enclosureFaces[fk];
      });
      if ($("lblEncCount")) {
        var doorsOpenTxt = (state.enclosureFaces.outer_door_open || state.enclosureFaces.inner_door_open) ? "مفتوح" : (state.enclosureFaces.outer_door_solid || state.enclosureFaces.inner_door_solid ? "صاج" : "شفاف");
        $("lblEncCount").textContent = doorsOpenTxt;
      }
    }

    renderInspector(state);
    renderWireTable(state);
    renderBomAndThermal(state, stats);
    if (engine) engine.render();
  }

  function populateQuickWireModal(state) {
    var fromSel = $("qwFrom"), toSel = $("qwTo");
    fromSel.innerHTML = ""; toSel.innerHTML = "";
    for (var i = 0; i < state.components.length; i++) {
      var c = state.components[i];
      var s = ROOT.State.getCompSpec(c);
      var lbl = c.tag + " (" + c.part_number + (s ? ", " + s.poles + "P" : "") + ")";
      var o1 = document.createElement("option"); o1.value = c.uid; o1.textContent = lbl; fromSel.appendChild(o1);
      var o2 = document.createElement("option"); o2.value = c.uid; o2.textContent = lbl; toSel.appendChild(o2);
    }
    if (state.components.length >= 2) toSel.selectedIndex = 1;
    fillTerminalSelect($("qwFromTerm"), ROOT.State.findCompByUid(fromSel.value), "LOAD");
    fillTerminalSelect($("qwToTerm"), ROOT.State.findCompByUid(toSel.value), "LINE");
    fromSel.onchange = function () {
      fillTerminalSelect($("qwFromTerm"), ROOT.State.findCompByUid(this.value), "LOAD");
    };
    toSel.onchange = function () {
      fillTerminalSelect($("qwToTerm"), ROOT.State.findCompByUid(this.value), "LINE");
    };
  }

  function applyLanguage(lang) {
    uiState.lang = lang;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    $("btnLang").textContent = lang === "ar" ? "EN" : "عربي";
    $("uiTitle").textContent = lang === "ar"
      ? "أستوديو تصنيع اللوحات الكهربائية 3D — Schneider Electric"
      : "Schneider Electric 3D Switchgear Panel Studio";
    $("lblCatalogTitle").textContent = lang === "ar" ? "📦 مكتبة شنايدر بالصور والأبعاد" : "📦 Schneider Visual Library";
    renderCategoryPills();
    renderCatalog();
  }

  function syncActiveToolButton(toolName) {
    document.querySelectorAll("[data-tool]").forEach(function (b) {
      if (b.getAttribute("data-tool") === toolName) b.classList.add("active");
      else b.classList.remove("active");
    });
  }

  function init() {
    populateDropdowns();
    renderCategoryPills();
    renderCatalog();

    engine = new ROOT.ViewportEngine($("panelCanvas"), {
      onCursorMove: function (mm) {
        $("statusCoord").textContent = "X: " + Math.round(mm.x) + " mm | Y: " + Math.round(mm.y) + " mm";
      },
      onStatusMsg: setStatus,
      onToolChange: syncActiveToolButton
    });

    var arController = ROOT.ARMode ? new ROOT.ARMode({
      engine: engine,
      onStatus: setStatus,
      onToggle: function (isOn) {
        if ($("btnViewAR")) {
          if (isOn) $("btnViewAR").classList.add("active");
          else $("btnViewAR").classList.remove("active");
        }
      }
    }) : null;

    if ($("btnViewAR") && arController) {
      $("btnViewAR").addEventListener("click", function () { arController.toggle(); });
    }
    if ($("btnStudioLight")) {
      $("btnStudioLight").addEventListener("click", function () {
        engine.setStudioLight(!engine.studioLightBg);
        this.classList.toggle("active", engine.studioLightBg);
        setStatus(engine.studioLightBg ? "تم تفعيل خلفية الاستوديو الفاتحة (وضوح عالي)" : "تم العودة للخلفية الهندسية الداكنة");
      });
    }

    global.addEventListener("resize", function () { engine.resize(); });

    ROOT.State.subscribe(function (st, reason) {
      refreshAllUI(st);
      if (reason === "change_enclosure" && engine) engine.fitView();
    });
    refreshAllUI(ROOT.State.get());

    // View mode buttons
    document.querySelectorAll("[data-view]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (arController && arController.active && btn.getAttribute("data-view") === "sld") arController.stop();
        document.querySelectorAll("[data-view]").forEach(function (b) { b.classList.remove("active"); });
        btn.classList.add("active");
        engine.setViewMode(btn.getAttribute("data-view"));
      });
    });

    // Tool buttons
    document.querySelectorAll("[data-tool]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var t = btn.getAttribute("data-tool");
        syncActiveToolButton(t);
        engine.setToolMode(t);
        if (t === "pan") setStatus("اسحب للتحريك في أي اتجاه (أو اضغط مسافة Space + سحب بالماوس)");
        else if (t === "wire" || t === "wire3p") setStatus("اضغط على نقطة التوصيل الخضراء (أو الجهاز) الأول ثم الثاني — ويعود تلقائياً للتحديد (كليك يمين أو Esc للإلغاء)");
        else if (t === "busbar") setStatus("اضغط نقطتين (البداية والنهاية) لرسم بارة — ثم يعود تلقائياً للتحديد (كليك يمين أو Esc للإلغاء)");
        else if (t === "rail") setStatus("اضغط على اللوحة في المكان المطلوب لإضافة DIN Rail (كليك يمين أو Esc للإلغاء)");
        else if (t === "duct") setStatus("اضغط نقطتين (البداية والنهاية) لرسم مجرى أسلاك أفقي أو رأسي (كليك يمين أو Esc للإلغاء)");
        else if (t === "trace") setStatus("اضغط على أي سلك أو قاطع لتتبعه من البداية للنهاية");
        else setStatus("وضع التحديد والنقل: اسحب أي قاطع أو بارة أو DIN Rail أو مجرى أسلاك مباشرة");
      });
    });

    $("btnNewPanel").addEventListener("click", function () {
      ROOT.State.newBlankPanel();
      engine.cancelActiveTool();
      engine.fitView();
      setStatus("تم فتح لوحة جديدة فارغة — اسحب المكونات من المكتبة أو اضغط Ctrl+Z للتراجع");
    });

    $("btnDeleteSelected").addEventListener("click", function () {
      var cur = ROOT.State.get();
      if (!cur.selection) {
        setStatus("حدد أي قاطع أو بارة أو سلك أولاً ثم اضغط حذف (أو Delete)");
        return;
      }
      ROOT.State.deleteSelected();
      setStatus("تم حذف العنصر المحدد (Ctrl+Z للتراجع)");
    });

    $("btnZoomIn").addEventListener("click", function () { engine.zoomBy(1.25); });
    $("btnZoomOut").addEventListener("click", function () { engine.zoomBy(0.8); });
    $("btnZoomFit").addEventListener("click", function () { engine.fitView(); });

    // Camera presets
    document.querySelectorAll("[data-cam]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        document.querySelectorAll("[data-view]").forEach(function (b) { b.classList.remove("active"); });
        $("btnView3D").classList.add("active");
        engine.setViewMode("3d");
        engine.setCameraPreset(btn.getAttribute("data-cam"));
      });
    });

    // 13 Layer checkboxes + Collapsible Menu Popovers
    document.querySelectorAll(".menu-trigger").forEach(function (trig) {
      trig.addEventListener("click", function (ev) {
        ev.stopPropagation();
        var wrap = trig.closest(".menu-dropdown");
        if (!wrap) return;
        var willOpen = !wrap.classList.contains("open");
        document.querySelectorAll(".menu-dropdown.open").forEach(function (d) { d.classList.remove("open"); });
        if (willOpen) wrap.classList.add("open");
      });
    });
    document.querySelectorAll(".menu-popover").forEach(function (pop) {
      pop.addEventListener("click", function (ev) {
        if (ev.target && ev.target.closest && ev.target.closest("[data-tool],[data-cam]")) {
          document.querySelectorAll(".menu-dropdown.open").forEach(function (d) { d.classList.remove("open"); });
          return;
        }
        ev.stopPropagation();
      });
    });
    document.addEventListener("click", function () {
      document.querySelectorAll(".menu-dropdown.open").forEach(function (d) { d.classList.remove("open"); });
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") {
        document.querySelectorAll(".menu-dropdown.open").forEach(function (d) { d.classList.remove("open"); });
      }
    });
    if ($("btnLayersAll")) {
      $("btnLayersAll").addEventListener("click", function () {
        ["door", "outer_door_parts", "inner_door", "inner_door_parts", "components", "busbars", "wires", "ducts_cover", "rails", "plate"].forEach(function (lk) {
          ROOT.State.setLayerVisible(lk, true);
        });
      });
    }
    if ($("btnLayersInterior")) {
      $("btnLayersInterior").addEventListener("click", function () {
        ROOT.State.setLayerVisible("door", false);
        ROOT.State.setLayerVisible("inner_door", false);
        ["components", "busbars", "wires", "rails", "plate"].forEach(function (lk) {
          ROOT.State.setLayerVisible(lk, true);
        });
      });
    }
    document.querySelectorAll("[data-layer]").forEach(function (chk) {
      chk.addEventListener("change", function () {
        ROOT.State.setLayerVisible(chk.getAttribute("data-layer"), chk.checked);
      });
    });

    // Enclosure Per-Side Solid/Transparent & Door Open/Close Checkboxes
    document.querySelectorAll("[data-enc-face]").forEach(function (chk) {
      chk.addEventListener("change", function () {
        var fk = chk.getAttribute("data-enc-face");
        ROOT.State.setEnclosureFace(fk, chk.checked);
      });
    });
    if ($("btnEncRealistic")) {
      $("btnEncRealistic").addEventListener("click", function () {
        ROOT.State.setEnclosureAppearancePreset("realistic");
        setStatus("تم تحويل جميع جوانب اللوحة والأبواب إلى معدن RAL-7035 حقيقي صلب.");
      });
    }
    if ($("btnEncXray")) {
      $("btnEncXray").addEventListener("click", function () {
        ROOT.State.setEnclosureAppearancePreset("xray");
        setStatus("تم تفعيل الوضع الهندسي الشفاف لجميع جوانب اللوحة وأبوابها.");
      });
    }
    if ($("btnDeadfrontAll")) {
      $("btnDeadfrontAll").addEventListener("click", function () {
        var curDef = ROOT.State.getDefaultMountMode ? ROOT.State.getDefaultMountMode() : "auto";
        var nextM = (curDef === "deadfront_flush") ? "auto" : "deadfront_flush";
        var n = ROOT.State.applyMountModeToAllBreakers ? ROOT.State.applyMountModeToAllBreakers(nextM) : 0;
        if (nextM === "deadfront_flush") {
          ROOT.State.setEnclosureFace("inner_door_solid", true);
          ROOT.State.setEnclosureFace("inner_door_open", false);
          ROOT.State.setEnclosureFace("outer_door_open", true);
          setStatus("📐 تم رفع " + n + " قاطع لوش المراية المقصوصة وإظهار التقفيلة المقصوصة للـ ON/OFF والـ Trip!");
        } else {
          setStatus("تم إرجاع " + n + " قاطع للتثبيت القياسي على البليتة وبارة DIN Rail.");
        }
      });
    }

    // Right pane tabs
    document.querySelectorAll(".tab-btn").forEach(function (tb) {
      tb.addEventListener("click", function () {
        var target = tb.getAttribute("data-tab");
        document.querySelectorAll(".tab-btn").forEach(function (b) { b.classList.remove("active"); });
        document.querySelectorAll(".tab-content").forEach(function (tc) { tc.classList.remove("active"); });
        tb.classList.add("active");
        $("tab-" + target).classList.add("active");
      });
    });

    // Topbar actions
    $("presetSelect").addEventListener("change", function () { ROOT.State.loadPreset(this.value); this.blur(); });
    $("encSelect").addEventListener("change", function () {
      var pn = this.value;
      var enc = ROOT.Catalog.ENCLOSURES.filter(function (e) { return e.part_number === pn; })[0];
      if (enc) {
        ROOT.State.changeEnclosure(enc);
        setStatus("تم تغيير الدولاب إلى " + enc.series + " (Ctrl+Z للتراجع)");
      }
      this.blur();
    });
    if ($("defaultMountSelect")) {
      $("defaultMountSelect").addEventListener("change", function () {
        if (ROOT.State.setDefaultMountMode) ROOT.State.setDefaultMountMode(this.value);
        setStatus(this.value === "plate_direct"
          ? "تم تفعيل التثبيت المباشر على البليتة (بدون أوميجا DIN) للقطع الجديدة"
          : (this.value === "deadfront_flush"
            ? "📐 تم تفعيل التثبيت القياسي على وش المراية المقصوصة (يظهر البنز والـ ON/OFF)"
            : (this.value === "din" ? "تم تفعيل التثبيت على بارة DIN Rail للقطع الجديدة" : "التثبيت التلقائي حسب مواصفة القطعة")));
        this.blur();
      });
    }
    $("btnUndo").addEventListener("click", function () {
      if (ROOT.State.undo()) setStatus("↶ تم التراجع خطوة للخلف (متبقي " + ROOT.State.getUndoCount() + " خطوة)");
    });
    $("btnRedo").addEventListener("click", function () {
      if (ROOT.State.redo()) setStatus("↷ تمت إعادة الخطوة (متبقي " + ROOT.State.getRedoCount() + " خطوة)");
    });
    $("btnAutoOrg").addEventListener("click", function () {
      ROOT.State.autoOrganizePanel();
      setStatus("تم إعادة ترتيب اللوحة تلقائياً ومنع التصادمات بالكامل.");
    });
    $("btnLang").addEventListener("click", function () { applyLanguage(uiState.lang === "ar" ? "en" : "ar"); });

    function renderAuditCompareModal() {
      var body = $("auditCompareBody");
      if (!body) return;
      var findings = ROOT.State.getFeMnAuditFindings ? ROOT.State.getFeMnAuditFindings() : [];
      var rowsHtml = findings.map(function (f) {
        return '<tr>' +
          '<td><b>' + escapeHtml(f.id) + '</b><br/><span style="color:#94a3b8;font-size:10px;">' + escapeHtml(f.sheets) + '</span></td>' +
          '<td><span style="display:inline-block;padding:2px 6px;border-radius:4px;background:#7f1d1d;color:#fecaca;font-size:10.5px;font-weight:700;">' + escapeHtml(f.severity) + '</span><br/><b style="color:#f8fafc;">' + escapeHtml(f.title) + '</b></td>' +
          '<td style="color:#fca5a5;">❌ ' + escapeHtml(f.oldDesign) + '</td>' +
          '<td style="color:#86efac;">✅ ' + escapeHtml(f.newDesign) + '</td>' +
          '<td><button type="button" class="btn btn-sm btn-schneider btn-audit-locate" data-tag="' + escapeHtml(f.highlightTag) + '">🔍 حدد بالـ 3D</button></td>' +
          '</tr>';
      }).join("");

      body.innerHTML =
        '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px;">' +
        '<div class="form-box" style="margin:0;border-color:#ef4444;"><h4>❌ المخطط القديم (PDF الأصلي)</h4><div style="font-size:11.5px;color:#fca5a5;">• 6 أخطاء ربط وحمايات متضاربة (Sheets 3,4,7,9–15)<br/>• 86 قاطع فيوز لللمبات + تكرار F6/F17/F18/F48/F49<br/>• عوامات الخزانات على 220V AC مباشر</div></div>' +
        '<div class="form-box" style="margin:0;border-color:#3dcd58;"><h4>✅ التصميم الاحترافي المصحح (800×2000×400)</h4><div style="font-size:11.5px;color:#86efac;">• 19 بادئ حركة Type-2 (GV2ME + LC1E) بربط 1:1 سليم<br/>• بلوك توزيع Linergy DS 250A + 12 قاطع كنترول مجمّع<br/>• عزل أمان 24VDC للعوامات + برج التبريد مربوط بمضخاته</div></div>' +
        '<div class="form-box" style="margin:0;border-color:#38bdf8;"><h4>📐 إثبات المقاس الهندسي (80 × 200 × 40 cm)</h4><div style="font-size:11.5px;color:#bae6fd;">• العرض 800mm (صافي سكة DIN 610mm): 10 بوادئ بالصف<br/>• العمق 400mm (أقصى عمق قطع 105mm + باب 68mm): كافي<br/>• الارتفاع 2000mm + قاعدة 100mm: يستوعب 7 صفوف + ~100 قطعة باب</div></div>' +
        '</div>' +
        '<div class="form-box" style="margin-bottom:10px;">' +
        '<h4>🗺️ مخطط مقارنة التوصيلات (القديم المتضارب ❌ مقابل التعديل الصحيح ✅)</h4>' +
        '<svg viewBox="0 0 900 220" style="width:100%;height:auto;background:#070b14;border:1px solid #28354f;border-radius:6px;">' +
        '<text x="450" y="18" fill="#facc15" font-size="11" font-weight="bold" text-anchor="middle">مقارنة المسارات الحرجة: ترحيل الحمايات + مروحة برج التبريد + عزل 24VDC للعوامات</text>' +
        '<rect x="18" y="32" width="415" height="175" rx="6" fill="#1b0f14" stroke="#ef4444" stroke-width="1.4"/>' +
        '<text x="225" y="48" fill="#fca5a5" font-size="11" font-weight="bold" text-anchor="middle">❌ الربط القديم في الـ PDF (يسبب أعطال وحريق/تريب خطأ)</text>' +
        '<rect x="30" y="60" width="120" height="26" rx="4" fill="#0f172a" stroke="#ef4444"/><text x="90" y="77" fill="#f8fafc" font-size="9.5" text-anchor="middle">O.L3 / SK3 (Blower)</text>' +
        '<line x1="150" y1="73" x2="255" y2="73" stroke="#ef4444" stroke-width="2" stroke-dasharray="4 3"/>' +
        '<rect x="255" y="60" width="160" height="26" rx="4" fill="#0f172a" stroke="#ef4444"/><text x="335" y="77" fill="#fca5a5" font-size="9.5" text-anchor="middle">K5 Mixer Slow (شيت 7)</text>' +
        '<rect x="30" y="98" width="120" height="26" rx="4" fill="#0f172a" stroke="#ef4444"/><text x="90" y="115" fill="#f8fafc" font-size="9.5" text-anchor="middle">K11/K12 (Mixers)</text>' +
        '<line x1="150" y1="111" x2="255" y2="111" stroke="#ef4444" stroke-width="2" stroke-dasharray="4 3"/>' +
        '<rect x="255" y="98" width="160" height="26" rx="4" fill="#0f172a" stroke="#ef4444"/><text x="335" y="115" fill="#fca5a5" font-size="9.5" text-anchor="middle">K15 Cooling Fan (شيت 14)</text>' +
        '<rect x="30" y="136" width="120" height="26" rx="4" fill="#0f172a" stroke="#ef4444"/><text x="90" y="153" fill="#f8fafc" font-size="9.5" text-anchor="middle">L1 220V AC مباشر</text>' +
        '<line x1="150" y1="149" x2="255" y2="149" stroke="#ef4444" stroke-width="2" stroke-dasharray="4 3"/>' +
        '<rect x="255" y="136" width="160" height="26" rx="4" fill="#0f172a" stroke="#ef4444"/><text x="335" y="153" fill="#fca5a5" font-size="9.5" text-anchor="middle">عوامات الخزانات (شيت 4)</text>' +
        '<text x="225" y="192" fill="#f87171" font-size="9.5" text-anchor="middle">+ لمبات K3↔K5↔K8 متداخلة + 86 فيوز + Shunt يفصل Q1 مع الفازات</text>' +
        '<rect x="467" y="32" width="415" height="175" rx="6" fill="#091a12" stroke="#3dcd58" stroke-width="1.4"/>' +
        '<text x="675" y="48" fill="#86efac" font-size="11" font-weight="bold" text-anchor="middle">✅ التصميم المصحح في اللوحة الـ 3D (IEC Type-2)</text>' +
        '<rect x="480" y="60" width="125" height="26" rx="4" fill="#0f172a" stroke="#3dcd58"/><text x="542" y="77" fill="#f8fafc" font-size="9.5" text-anchor="middle">SK5 (GV2ME06)</text>' +
        '<line x1="605" y1="73" x2="705" y2="73" stroke="#3dcd58" stroke-width="2.2"/>' +
        '<rect x="705" y="60" width="160" height="26" rx="4" fill="#0f172a" stroke="#3dcd58"/><text x="785" y="77" fill="#86efac" font-size="9.5" text-anchor="middle">K5 Mixer Slow (1:1)</text>' +
        '<rect x="480" y="98" width="125" height="26" rx="4" fill="#0f172a" stroke="#3dcd58"/><text x="542" y="115" fill="#f8fafc" font-size="9.5" text-anchor="middle">K13 / K14 CTW Pumps</text>' +
        '<line x1="605" y1="111" x2="705" y2="111" stroke="#3dcd58" stroke-width="2.2"/>' +
        '<rect x="705" y="98" width="160" height="26" rx="4" fill="#0f172a" stroke="#3dcd58"/><text x="785" y="115" fill="#86efac" font-size="9.5" text-anchor="middle">K15 Cooling Fan</text>' +
        '<rect x="480" y="136" width="125" height="26" rx="4" fill="#0f172a" stroke="#38bdf8"/><text x="542" y="153" fill="#bae6fd" font-size="9.5" text-anchor="middle">PSU-24V (24VDC)</text>' +
        '<line x1="605" y1="149" x2="705" y2="149" stroke="#38bdf8" stroke-width="2.2"/>' +
        '<rect x="705" y="136" width="160" height="26" rx="4" fill="#0f172a" stroke="#38bdf8"/><text x="785" y="153" fill="#bae6fd" font-size="9.5" text-anchor="middle">XT-FLT-24V → R2/R3/R4</text>' +
        '<text x="675" y="192" fill="#4ade80" font-size="9.5" text-anchor="middle">+ Linergy DS 250A + 12 قاطع مجمّع + K20 تحكم فقط + قص ذراع Q1</text>' +
        '</svg></div>' +
        '<table class="data-table"><thead><tr><th>البند / الصفحات</th><th>التشخيص</th><th>المخطط القديم ❌</th><th>التعديل الهندسي المعتمد ✅</th><th>معاينة</th></tr></thead><tbody>' +
        rowsHtml +
        '</tbody></table>';

      body.querySelectorAll(".btn-audit-locate").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var tag = btn.getAttribute("data-tag");
          if (ROOT.State.get().panelName !== "FE-MN-WATER-TREATMENT-100A") {
            ROOT.State.loadPreset("fe_mn_water_plant");
          }
          var cmp = ROOT.State.get().components.filter(function (c) { return c.tag === tag; })[0];
          if (cmp) {
            ROOT.State.traceSelection(cmp.uid, null);
            ROOT.State.setSelection({ type: "component", uid: cmp.uid });
            if ($("auditCompareModal")) $("auditCompareModal").classList.remove("open");
            setStatus("🔍 تم تحديد وتتبع " + cmp.tag + " (" + cmp.part_number + ") داخل اللوحة المصححة.");
          }
        });
      });
    }

    if ($("btnAuditCompare") && $("auditCompareModal")) {
      $("btnAuditCompare").addEventListener("click", function () {
        renderAuditCompareModal();
        $("auditCompareModal").classList.add("open");
      });
    }
    if ($("btnCloseAuditCompare") && $("auditCompareModal")) {
      $("btnCloseAuditCompare").addEventListener("click", function () {
        $("auditCompareModal").classList.remove("open");
      });
    }

    if ($("btnSaveProject")) {
      $("btnSaveProject").addEventListener("click", async function () {
        var projObj = ROOT.State.exportProjectJson();
        var jsonText = JSON.stringify(projObj, null, 2);
        var defaultName = (projObj.panelName || "panel").replace(/[^a-zA-Z0-9_-]/g, "_") + ".sps3d.json";
        if (typeof window.showSaveFilePicker === "function") {
          try {
            var handle = await window.showSaveFilePicker({
              suggestedName: defaultName,
              types: [{ description: "Schneider Panel Studio 3D Project (.json)", accept: { "application/json": [".json"] } }]
            });
            var writable = await handle.createWritable();
            await writable.write(jsonText);
            await writable.close();
            setStatus("💾 تم حفظ المشروع بنجاح في الملف: " + (handle.name || defaultName));
            return;
          } catch (err) {
            if (err && err.name === "AbortError") return;
          }
        }
        var blob = new Blob([jsonText], { type: "application/json" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = defaultName;
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 350);
        setStatus("💾 تم تنزيل ملف المشروع (" + defaultName + ") في مجلد Downloads — يمكنك نسخه وفتحه في أي جهاز.");
      });
    }
    if ($("btnOpenProject") && $("projectFileInput")) {
      $("btnOpenProject").addEventListener("click", function () {
        $("projectFileInput").value = "";
        $("projectFileInput").click();
      });
      $("projectFileInput").addEventListener("change", function (ev) {
        var file = ev.target.files && ev.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var loaded = ROOT.State.importProjectJson(String(reader.result || ""));
            if (engine) engine.fitView();
            setStatus("📂 تم فتح المشروع بنجاح: " + loaded.panelName + " (" + loaded.components.length + " قطعة، " + loaded.wires.length + " سلك)");
          } catch (err) {
            setStatus("تعذر فتح ملف المشروع: " + (err && err.message ? err.message : err), true);
          }
        };
        reader.readAsText(file);
      });
    }

    $("exportSelect").addEventListener("change", function () {
      var st = ROOT.State.get();
      var kind = this.value;
      this.value = "";
      if (!kind) return;
      var fn = "";
      if (kind === "submittal_sheet") fn = ROOT.Exporters.exportMultiViewSheetPng(engine, st, null, true);
      else if (kind === "submittal_html") fn = ROOT.Exporters.exportProjectSubmittalHtml(engine, st, null, true, true);
      else if (kind === "multi_angles") {
        var cnt = ROOT.Exporters.exportMultiAnglePngBundle(engine, st, null, true);
        setStatus("تم بدء تحميل " + cnt + " صور بزوايا وأبعاد اللوحة كاملة.");
        return;
      } else if (kind === "dxf") fn = ROOT.Exporters.exportDxf(st);
      else if (kind === "cnc") fn = ROOT.Exporters.exportCncDrillingCsv(st);
      else if (kind === "aieng") fn = ROOT.Exporters.exportAiEngPanelJson(st);
      else if (kind === "catalog") fn = ROOT.Exporters.exportUnifiedCatalogJson();
      else if (kind === "bom") fn = ROOT.Exporters.exportBomCsv(st);
      else if (kind === "wires") fn = ROOT.Exporters.exportWireCutListCsv(st);
      else if (kind === "png") fn = ROOT.Exporters.exportPng($("panelCanvas"), st);
      if (fn) setStatus("تم تصدير الملف بنجاح: " + fn);
    });

    // Project Submittal & Multi-Angle Modal
    function getSelectedSubmittalKeys() {
      var keys = [];
      document.querySelectorAll("#subAngleChecks input[type='checkbox']:checked").forEach(function (chk) {
        keys.push(chk.value);
      });
      return keys;
    }
    function refreshSubmittalPreview() {
      if (!engine || !$("subSheetPreviewImg")) return;
      try {
        var keys = getSelectedSubmittalKeys();
        var showDims = !$("subShowDims") || $("subShowDims").checked;
        var sheet = ROOT.Exporters.buildMultiViewSheetCanvas(engine, ROOT.State.get(), keys, showDims);
        $("subSheetPreviewImg").src = sheet.toDataURL("image/png");
        $("subSheetPreviewImg").style.display = "block";
        if ($("subSheetPreviewMsg")) $("subSheetPreviewMsg").style.display = "none";
      } catch (err) {
        if ($("subSheetPreviewMsg")) $("subSheetPreviewMsg").textContent = "تعذر توليد المعاينة: " + err.message;
      }
    }
    function openSubmittalModal() {
      var wrap = $("subAngleChecks");
      if (wrap && wrap.children.length === 0 && engine && engine.getStandardViewSpecs) {
        var defOn = { realistic_closed: true, realistic_open: true, front: true, side: true, cad_2d: true, sld: true };
        var specs = engine.getStandardViewSpecs();
        for (var i = 0; i < specs.length; i++) {
          var sp = specs[i];
          var lbl = document.createElement("label");
          lbl.style.cssText = "display:flex;align-items:center;gap:6px;background:#111c33;padding:5px 8px;border-radius:5px;border:1px solid var(--border);cursor:pointer;";
          lbl.innerHTML = '<input type="checkbox" value="' + escapeHtml(sp.key) + '"' + (defOn[sp.key] ? ' checked' : '') + ' /> <span>' + escapeHtml(sp.label) + '</span>';
          wrap.appendChild(lbl);
        }
        wrap.addEventListener("change", refreshSubmittalPreview);
      }
      if ($("subExportStatus")) $("subExportStatus").textContent = "";
      $("submittalModal").classList.add("open");
      setTimeout(refreshSubmittalPreview, 40);
    }
    ROOT.openSubmittalModal = openSubmittalModal;
    if ($("btnOpenSubmittal")) $("btnOpenSubmittal").addEventListener("click", openSubmittalModal);
    if ($("btnCloseSubmittal")) $("btnCloseSubmittal").addEventListener("click", function () { $("submittalModal").classList.remove("open"); });
    if ($("subShowDims")) $("subShowDims").addEventListener("change", refreshSubmittalPreview);
    if ($("btnSubSheet6")) {
      $("btnSubSheet6").addEventListener("click", function () {
        var fn = ROOT.Exporters.exportMultiViewSheetPng(engine, ROOT.State.get(), getSelectedSubmittalKeys(), $("subShowDims").checked);
        if ($("subExportStatus")) $("subExportStatus").textContent = "✅ تم تحميل اللوحة المجمعة: " + fn;
        setStatus("تم تصدير لوحة 6 زوايا مع الأبعاد: " + fn);
      });
    }
    if ($("btnSubReportHtml")) {
      $("btnSubReportHtml").addEventListener("click", function () {
        var fn = ROOT.Exporters.exportProjectSubmittalHtml(engine, ROOT.State.get(), getSelectedSubmittalKeys(), $("subShowDims").checked, true);
        if ($("subExportStatus")) $("subExportStatus").textContent = "✅ تم فتح ملف الاعتماد للطباعة PDF وتحميل: " + fn;
        setStatus("تم استخراج ملف اعتماد المشروع (Print/PDF): " + fn);
      });
    }
    if ($("btnSubBundlePng")) {
      $("btnSubBundlePng").addEventListener("click", function () {
        var cnt = ROOT.Exporters.exportMultiAnglePngBundle(engine, ROOT.State.get(), getSelectedSubmittalKeys(), $("subShowDims").checked);
        if ($("subExportStatus")) $("subExportStatus").textContent = "✅ تم تصدير " + cnt + " صور منفصلة بجميع الزوايا والأبعاد.";
        setStatus("تم تصدير " + cnt + " صور منفصلة بزوايا اللوحة.");
      });
    }
    if ($("btnSubCadBom")) {
      $("btnSubCadBom").addEventListener("click", function () {
        var st = ROOT.State.get();
        var dxf = ROOT.Exporters.exportDxf(st);
        setTimeout(function () { ROOT.Exporters.exportBomCsv(st); }, 250);
        if ($("subExportStatus")) $("subExportStatus").textContent = "✅ تم تصدير ملف الأوتوكاد " + dxf + " وجدول الكميات BOM CSV.";
      });
    }

    // Catalog filters
    $("brandFilter").addEventListener("change", function () { uiState.activeBrand = this.value; renderCatalog(); });
    $("catalogSearch").addEventListener("input", function () { uiState.searchText = this.value; renderCatalog(); });

    // Wire tool settings & IEC cable sizing
    function syncWireSizeBadge(sz) {
      engine.wireSizeMm2 = Math.max(0.5, parseFloat(sz) || 4);
      if ($("wireSizeCustom")) $("wireSizeCustom").value = engine.wireSizeMm2;
      if ($("wireSizeSelect") && $("wireSizeSelect").querySelector('option[value="' + engine.wireSizeMm2 + '"]')) {
        $("wireSizeSelect").value = String(engine.wireSizeMm2);
      }
      if ($("wireSizeSpecInfo") && ROOT.State.getCableSizeInfo) {
        var ci = ROOT.State.getCableSizeInfo(engine.wireSizeMm2);
        $("wireSizeSpecInfo").textContent = "سعة تقديرية: " + ci.ampacity_a + "A | القطر: " + ci.outer_dia_mm + "mm | جلاند: " + ci.gland;
      }
    }
    $("wirePhaseSelect").addEventListener("change", function () { engine.wirePhase = this.value; });
    $("wireSizeSelect").addEventListener("change", function () { syncWireSizeBadge(this.value); });
    if ($("wireSizeCustom")) {
      $("wireSizeCustom").addEventListener("input", function () { syncWireSizeBadge(this.value); });
    }
    if ($("qwSizePreset") && $("qwSize")) {
      var syncQwBadge = function (sz) {
        var val = Math.max(0.5, parseFloat(sz) || 4);
        if ($("qwSizeInfo") && ROOT.State.getCableSizeInfo) {
          var qi = ROOT.State.getCableSizeInfo(val);
          $("qwSizeInfo").textContent = "سعة " + qi.ampacity_a + "A | القطر " + qi.outer_dia_mm + "mm | جلاند " + qi.gland + " | " + qi.lug;
        }
      };
      $("qwSizePreset").addEventListener("change", function () {
        $("qwSize").value = this.value;
        syncQwBadge(this.value);
      });
      $("qwSize").addEventListener("input", function () { syncQwBadge(this.value); });
    }

    // Quick add busbar
    $("btnQuickAddBusbar").addEventListener("click", function () {
      var st = ROOT.State.get();
      var y = Math.round(st.plate.height_mm * 0.68);
      ROOT.State.addBusbar($("newBbPhase").value, $("newBbSpec").value, 85, y, Math.max(200, st.plate.width_mm - 90), y, false);
      setStatus("تمت إضافة بارة نحاس قياسية DIN 43671.");
    });

    // Quick add DIN Rail & Cable Ducts
    function parseSelectedDuctSize() {
      var raw = $("newDuctSize") ? String($("newDuctSize").value || "40x60") : "40x60";
      var pts = raw.split("x");
      return { slotW: parseInt(pts[0], 10) || 40, depth: parseInt(pts[1], 10) || 60 };
    }
    if ($("newDuctSize")) {
      $("newDuctSize").addEventListener("change", function () {
        var szD = parseSelectedDuctSize();
        engine.ductSlotWidth = szD.slotW;
        engine.ductDepth = szD.depth;
      });
    }
    if ($("btnQuickAddRail")) {
      $("btnQuickAddRail").addEventListener("click", function () {
        var rawY = $("newRailY") ? parseFloat($("newRailY").value) : NaN;
        var addedR = ROOT.State.addDinRail(isNaN(rawY) ? undefined : rawY);
        if (addedR) setStatus("تمت إضافة " + addedR.id + " عند ارتفاع " + addedR.y_mm + " mm (اسحبه للتعديل أو Delete للحذف)");
      });
    }
    if ($("btnQuickAddDuctH")) {
      $("btnQuickAddDuctH").addEventListener("click", function () {
        var szH = parseSelectedDuctSize();
        var pwH = ROOT.State.get().plate.width_mm;
        var phH = ROOT.State.get().plate.height_mm;
        var addedDH = ROOT.State.addCableDuct("H", 60, Math.round(phH * 0.52), Math.max(120, pwH - 120), szH.slotW, szH.depth);
        if (addedDH) setStatus("تمت إضافة مجرى أسلاك أفقي " + addedDH.id + " (" + szH.slotW + "×" + szH.depth + " mm)");
      });
    }
    if ($("btnQuickAddDuctV")) {
      $("btnQuickAddDuctV").addEventListener("click", function () {
        var szV = parseSelectedDuctSize();
        var pwV = ROOT.State.get().plate.width_mm;
        var phV = ROOT.State.get().plate.height_mm;
        var addedDV = ROOT.State.addCableDuct("V", Math.round(pwV * 0.5 - szV.slotW / 2), 40, szV.slotW, Math.max(160, phV - 80), szV.depth);
        if (addedDV) setStatus("تمت إضافة مجرى أسلاك رأسي " + addedDV.id + " (" + szV.slotW + "×" + szV.depth + " mm)");
      });
    }

    // Wire coding scheme recode all
    $("btnRecodeAll").addEventListener("click", function () {
      ROOT.State.recodeAllWires($("codingSchemeSelect").value);
      setStatus("تم إعادة ترقيم جميع الأسلاك حسب النمط المختار.");
    });

    // Datasheet modal
    $("btnCloseDs").addEventListener("click", function () { $("datasheetModal").classList.remove("open"); });
    $("btnDsPlace").addEventListener("click", function () {
      if (uiState.activeDsPart) {
        ROOT.State.addComponent(uiState.activeDsPart);
        $("datasheetModal").classList.remove("open");
      }
    });

    // Import / Custom Module modal
    $("btnOpenImport").addEventListener("click", function () { $("importResultMsg").textContent = ""; $("importModal").classList.add("open"); });
    $("btnCloseImport").addEventListener("click", function () { $("importModal").classList.remove("open"); });
    $("btnDownloadCsvTpl").addEventListener("click", function () { ROOT.Exporters.exportCsvTemplate(); });
    $("importFileInput").addEventListener("change", function () {
      var f = this.files && this.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        var text = String(reader.result || "");
        var res = f.name.toLowerCase().endsWith(".json")
          ? ROOT.State.importCatalogFromJson(text)
          : ROOT.State.importCatalogFromCsv(text);
        if (res.error) {
          $("importResultMsg").style.color = "#f87171";
          $("importResultMsg").textContent = "خطأ: " + res.error;
        } else {
          $("importResultMsg").style.color = "#3dcd58";
          $("importResultMsg").textContent = "تم استيراد " + res.added + " موديل بنجاح إلى مكتبة البرنامج!";
          renderCatalog();
        }
      };
      reader.readAsText(f, "utf-8");
    });

    var pendingCustomMesh = null;
    $("custStlInput").addEventListener("change", function () {
      var f = this.files && this.files[0];
      var stEl = $("custStlStatus");
      pendingCustomMesh = null;
      if (!f) { stEl.textContent = ""; return; }
      if (!ROOT.Meshes || !ROOT.Meshes.parseStlBuffer) {
        stEl.style.color = "#f87171";
        stEl.textContent = "محلل STL غير متاح.";
        return;
      }
      stEl.style.color = "#38BDF8";
      stEl.textContent = "جاري تحليل ملف 3D...";
      f.arrayBuffer().then(function (buf) {
        if (/\.zip$/i.test(f.name) && ROOT.Meshes.extractStlFromZipBuffer) {
          return ROOT.Meshes.extractStlFromZipBuffer(buf).then(function (res) {
            return ROOT.Meshes.parseStlBuffer(res.buffer, res.fileName, 650);
          });
        }
        return ROOT.Meshes.parseStlBuffer(buf, f.name, 650);
      }).then(function (mesh) {
        pendingCustomMesh = { source_stl: mesh.source_stl, raw_dims_mm: mesh.raw_dims_mm, v: mesh.v, f: mesh.f };
        if (mesh.raw_dims_mm && mesh.raw_dims_mm[0] > 2 && mesh.raw_dims_mm[1] > 2 && mesh.raw_dims_mm[2] > 2) {
          $("custW").value = Math.round(mesh.raw_dims_mm[0]);
          $("custH").value = Math.round(mesh.raw_dims_mm[1]);
          $("custD").value = Math.round(mesh.raw_dims_mm[2]);
        }
        if (!$("custPn").value.trim()) {
          $("custPn").value = String(mesh.source_stl || f.name).replace(/\.(stl|zip)$/i, "").toUpperCase();
        }
        stEl.style.color = "#4ADE80";
        stEl.textContent = "✓ جاهز للعرض 3D (" + mesh.tri_count_lod + " مثلث من " + mesh.tri_count_raw + ") | المقاس: " +
          mesh.raw_dims_mm[0] + "×" + mesh.raw_dims_mm[1] + "×" + mesh.raw_dims_mm[2] + " mm";
      }).catch(function (err) {
        pendingCustomMesh = null;
        stEl.style.color = "#f87171";
        stEl.textContent = "تعذّر قراءة STL/ZIP: " + (err && err.message ? err.message : err);
      });
    });

    $("btnSaveCustomComp").addEventListener("click", function () {
      var pn = $("custPn").value.trim();
      if (!pn) { $("importResultMsg").textContent = "أدخل رقم الموديل أولاً."; return; }
      var buildAndSave = function (imgDataUrl) {
        ROOT.Catalog.addOrUpdateCustomComponent({
          part_number: pn,
          manufacturer: $("custMfg").value,
          series: $("custSeries").value || pn,
          category: $("custCat").value,
          poles: $("custPoles").value,
          rated_amps: $("custA").value,
          width_mm: $("custW").value,
          height_mm: $("custH").value,
          depth_mm: $("custD").value,
          din_rail: $("custDin").value === "true",
          custom_image_data_url: imgDataUrl || "",
          custom_mesh: pendingCustomMesh || undefined
        });
        pendingCustomMesh = null;
        $("custStlInput").value = "";
        $("custStlStatus").textContent = "";
        $("importResultMsg").style.color = "#3dcd58";
        $("importResultMsg").textContent = "تم حفظ الموديول " + pn + " في مكتبة البرنامج (وتقدر تحفظه مع المشروع)!";
        uiState.activeBrand = "ALL";
        $("brandFilter").value = "ALL";
        uiState.activeCategory = "ALL";
        renderCategoryPills();
        renderCatalog();
      };
      var imgFile = $("custImgInput").files && $("custImgInput").files[0];
      if (imgFile) {
        var fr = new FileReader();
        fr.onload = function () { buildAndSave(fr.result); };
        fr.readAsDataURL(imgFile);
      } else {
        buildAndSave("");
      }
    });

    $("btnResetCustomCatalog").addEventListener("click", function () {
      ROOT.Catalog.clearCustomComponents();
      renderCatalog();
      $("importResultMsg").textContent = "تم مسح الموديلات المخصصة.";
    });

    // Custom enclosure modal (supports mm or cm + auto-detects cm values like 30 -> 300mm & checks breaker fit!)
    function parseEncDimsMm() {
      var unit = ($("encUnitSelect") && $("encUnitSelect").value) || "mm";
      var rw = parseFloat($("encW").value) || 800;
      var rh = parseFloat($("encH").value) || 1600;
      var rd = parseFloat($("encD").value) || 500;
      var autoConverted = false;
      if (unit === "cm") {
        rw *= 10; rh *= 10; rd *= 10;
      } else {
        // Guard against entering cm (e.g. 30 instead of 300) when unit=mm
        if (rd > 0 && rd <= 120) { rd *= 10; autoConverted = true; }
        if (rw > 0 && rw <= 240) { rw *= 10; autoConverted = true; }
        if (rh > 0 && rh <= 240) { rh *= 10; autoConverted = true; }
      }
      return {
        w: Math.max(350, Math.round(rw)),
        h: Math.max(450, Math.round(rh)),
        d: Math.max(180, Math.round(rd)),
        autoConverted: autoConverted
      };
    }
    function refreshEncFitPreview() {
      var el = $("encFitStatus");
      if (!el) return;
      var dims = parseEncDimsMm();
      var stNow = ROOT.State.get();
      var maxReqZ = 0, maxTag = "";
      for (var i = 0; i < stNow.components.length; i++) {
        var c = stNow.components[i];
        var s = ROOT.State.getCompSpec(c);
        if (!s) continue;
        var frontZ = ((c.mount_plane || "plate") === "inner_door" ? 0 : (ROOT.State.getEffectiveCompZ(c, s) + Math.max(s.depth_mm || 0, s.toggle_depth_mm || 0)));
        if (frontZ > maxReqZ) { maxReqZ = frontZ; maxTag = c.tag + " (" + c.part_number + ")"; }
      }
      var clrMm = Math.round((dims.d - 30 - maxReqZ) * 10) / 10;
      var minRecD = Math.max(200, Math.ceil((maxReqZ + 55) / 50) * 50);
      var msg = "المقاس الفعلي: <b>" + dims.w + "×" + dims.h + "×" + dims.d + " mm</b> (" + (dims.w / 10) + "×" + (dims.h / 10) + "×" + (dims.d / 10) + " سم)";
      if (dims.autoConverted) msg += " <span style='color:#facc15;'>(تم تفسير القيم ≤120/240 كـ سم)</span>";
      if (maxReqZ > 0) {
        if (clrMm < 25) {
          el.style.color = "#f87171";
          msg += "<br/>⚠️ غير مناسب للعمق: القاطع <b>" + escapeHtml(maxTag) + "</b> يصل لـ " + Math.round(maxReqZ) + " mm — يحتاج عمق ≥ <b>" + minRecD + " mm</b>";
        } else {
          el.style.color = "#4ade80";
          msg += "<br/>✓ متناسب مع القواطع (أكبر قاطع: " + Math.round(maxReqZ) + " mm | خلوص الباب: +" + clrMm + " mm)";
        }
      } else {
        el.style.color = "#38bdf8";
      }
      el.innerHTML = msg;
    }
    document.querySelectorAll(".enc-quick-btn").forEach(function (qb) {
      qb.addEventListener("click", function () {
        if ($("encUnitSelect")) $("encUnitSelect").value = "mm";
        document.querySelectorAll(".enc-unit-lbl").forEach(function (l) { l.textContent = "mm"; });
        $("encW").value = qb.getAttribute("data-w");
        $("encH").value = qb.getAttribute("data-h");
        $("encD").value = qb.getAttribute("data-d");
        refreshEncFitPreview();
      });
    });
    if ($("encUnitSelect")) {
      $("encUnitSelect").addEventListener("change", function () {
        var u = this.value;
        document.querySelectorAll(".enc-unit-lbl").forEach(function (l) { l.textContent = u; });
        var curW = parseFloat($("encW").value) || 800;
        var curH = parseFloat($("encH").value) || 1600;
        var curD = parseFloat($("encD").value) || 500;
        if (u === "cm" && curW >= 300) {
          $("encW").value = curW / 10; $("encH").value = curH / 10; $("encD").value = curD / 10;
        } else if (u === "mm" && curW < 300) {
          $("encW").value = curW * 10; $("encH").value = curH * 10; $("encD").value = curD * 10;
        }
        refreshEncFitPreview();
      });
    }
    ["encW", "encH", "encD"].forEach(function (id) {
      if ($(id)) $(id).addEventListener("input", refreshEncFitPreview);
    });
    $("btnCustomEnc").addEventListener("click", function () {
      var cur = ROOT.State.get().enclosure;
      var u = ($("encUnitSelect") && $("encUnitSelect").value) || "mm";
      $("encW").value = u === "cm" ? (cur.width_mm / 10) : cur.width_mm;
      $("encH").value = u === "cm" ? (cur.height_mm / 10) : cur.height_mm;
      $("encD").value = u === "cm" ? (cur.depth_mm / 10) : cur.depth_mm;
      refreshEncFitPreview();
      $("customEncModal").classList.add("open");
    });
    $("btnCloseEnc").addEventListener("click", function () { $("customEncModal").classList.remove("open"); });
    $("btnApplyEnc").addEventListener("click", function () {
      var dims = parseEncDimsMm();
      var w = dims.w, h = dims.h, d = dims.d;
      ROOT.State.changeEnclosure({
        part_number: "CUSTOM_" + w + "x" + h + "x" + d,
        manufacturer: "Custom",
        series: "Custom " + w + "x" + h + "x" + d,
        width_mm: w, height_mm: h, depth_mm: d, ip_rating: "IP55", custom: true
      });
      setStatus("تم تعديل مقاس اللوحة إلى " + w + "×" + h + "×" + d + " mm (Ctrl+Z للتراجع)");
      $("customEncModal").classList.remove("open");
    });

    // Quick wire modal
    $("btnOpenQuickWire").addEventListener("click", function () {
      populateQuickWireModal(ROOT.State.get());
      $("quickWireModal").classList.add("open");
    });
    $("btnCloseQuickWire").addEventListener("click", function () { $("quickWireModal").classList.remove("open"); });
    $("btnRunQuickWire").addEventListener("click", function () {
      var fUid = $("qwFrom").value;
      var tUid = $("qwTo").value;
      var mode = $("qwMode").value;
      var sz = parseFloat($("qwSize").value) || 4;
      if (fUid && tUid && fUid !== tUid) {
        if (mode === "3p") {
          ROOT.State.routeThreePhaseBundle(fUid, tUid, sz);
        } else {
          var fTerm = $("qwFromTerm") ? ($("qwFromTerm").value || "LOAD") : "LOAD";
          var tTerm = $("qwToTerm") ? ($("qwToTerm").value || "LINE") : "LINE";
          ROOT.State.routeWire(fUid, fTerm, tUid, tTerm, $("qwPhase").value, sz, $("qwCode").value);
        }
        $("quickWireModal").classList.remove("open");
      }
    });

    // AI Panel Copilot wiring
    var aiChatLog = $("aiChatLog");
    function appendAiMsg(role, text) {
      if (!aiChatLog) return;
      var div = document.createElement("div");
      div.className = "ai-msg " + (role === "user" ? "ai-msg-user" : "ai-msg-bot");
      div.textContent = text;
      aiChatLog.appendChild(div);
      aiChatLog.scrollTop = aiChatLog.scrollHeight;
    }
    if (ROOT.AICopilot && aiChatLog) {
      var initSt = ROOT.State.get();
      appendAiMsg("bot", "مرحباً! أنا مساعد اللوحات الذكي.\nأرى الآن: " + initSt.panelName + " (" + initSt.components.length + " جهاز، " + initSt.enclosure.series + ").\nجرب الأزرار السريعة أو اكتب طلبك (مثال: «أضف قاطع CVS100BS 40A» أو «فحص الأخطاء والحرارة»).");
      var aiCfg = ROOT.AICopilot.getSettings();
      if ($("aiProviderSelect")) $("aiProviderSelect").value = aiCfg.provider || "local";
      if ($("aiApiKeyInput")) $("aiApiKeyInput").value = aiCfg.apiKey || "";
      if ($("aiModelInput")) $("aiModelInput").value = aiCfg.model || "";
      if ($("aiVisionCheck")) $("aiVisionCheck").checked = aiCfg.includeVision !== false;

      var submitAiPrompt = function (txt) {
        var clean = String(txt || "").trim();
        if (!clean) return;
        appendAiMsg("user", clean);
        $("aiPromptInput").value = "";
        ROOT.AICopilot.sendPrompt(clean, $("panelCanvas")).then(function (res) {
          appendAiMsg("bot", res.text);
          if (res.appliedCount > 0) setStatus("🤖 المساعد نفذ " + res.appliedCount + " إجراء على اللوحة.");
        });
      };

      $("btnAiSend").addEventListener("click", function () { submitAiPrompt($("aiPromptInput").value); });
      $("aiPromptInput").addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" && !ev.shiftKey) {
          ev.preventDefault();
          submitAiPrompt($("aiPromptInput").value);
        }
      });
      document.querySelectorAll("[data-ai-quick]").forEach(function (btn) {
        btn.addEventListener("click", function () { submitAiPrompt(btn.getAttribute("data-ai-quick")); });
      });
      $("btnAiCopyTwin").addEventListener("click", function () {
        var jsonStr = ROOT.AICopilot.buildDigitalTwinPrompt();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(jsonStr).then(function () {
            appendAiMsg("bot", "📋 تم نسخ الـ Digital Twin JSON الكامل (" + jsonStr.length + " حرف) للحافظة!");
          }).catch(function () {
            appendAiMsg("bot", jsonStr.slice(0, 800) + "\n...");
          });
        } else {
          appendAiMsg("bot", jsonStr.slice(0, 800) + "\n...");
        }
      });
      $("btnSaveAiSettings").addEventListener("click", function () {
        var provider = $("aiProviderSelect").value;
        var apiKey = ($("aiApiKeyInput").value || "").trim();
        if (provider === "local" && apiKey) {
          if (/^AIza/i.test(apiKey)) provider = "gemini";
          else if (/^sk-/i.test(apiKey)) provider = "openai";
          $("aiProviderSelect").value = provider;
        }
        ROOT.AICopilot.saveSettings({
          provider: provider,
          apiKey: apiKey,
          model: $("aiModelInput").value,
          includeVision: $("aiVisionCheck").checked
        });
        if (provider !== "local" && !apiKey) {
          appendAiMsg("bot", "⚠️ تم حفظ المحرك (" + provider + ") لكن بدون API Key — سيعمل الوضع المحلي حتى تُدخل المفتاح.");
        } else if (provider !== "local") {
          appendAiMsg("bot", "☁️ الوضع السحابي الأونلاين مفعّل الآن (" + provider + ") — يمكنك طرح أي سؤال هندسي حر مع تحليل صورة اللوحة 3D.");
        } else {
          appendAiMsg("bot", "⚡ الوضع الهندسي المحلي Offline مفعّل (يشمل الحسابات الهندسية لبارات النحاس والكابلات والأحمال والحرارة بدون إنترنت).");
        }
      });
    }

    // Global Delete / Backspace / Esc / Space-Pan / Ctrl+Z / Ctrl+Y / Arrow nudge shortcuts
    global.addEventListener("keydown", function (e) {
      var ae = e.target;
      var isTextTyping = ae && (ae.tagName === "TEXTAREA" || ae.isContentEditable || (ae.tagName === "INPUT" && ae.type !== "checkbox" && ae.type !== "button" && ae.type !== "range"));
      var isCtrl = e.ctrlKey || e.metaKey;
      var keyCode = e.code || "";
      var keyChar = (e.key || "").toLowerCase();

      if (isCtrl && !e.altKey && !isTextTyping) {
        if (!e.shiftKey && (keyCode === "KeyZ" || keyChar === "z")) {
          e.preventDefault();
          if (ROOT.State.undo()) setStatus("↶ تم التراجع خطوة للخلف (متبقي " + ROOT.State.getUndoCount() + " خطوة)");
          return;
        }
        if (keyCode === "KeyY" || keyChar === "y" || (e.shiftKey && (keyCode === "KeyZ" || keyChar === "z"))) {
          e.preventDefault();
          if (ROOT.State.redo()) setStatus("↷ تمت إعادة الخطوة (متبقي " + ROOT.State.getRedoCount() + " خطوة)");
          return;
        }
      }

      if (isTextTyping || (ae && ae.tagName === "SELECT")) return;
      if (e.key === "Escape") {
        engine.cancelActiveTool();
        ROOT.State.setSelection(null);
        setStatus("تم الخروج من أداة الرسم والعودة لوضع التحديد");
      } else if (e.key === " " || e.code === "Space") {
        e.preventDefault();
        engine.spacePressed = true;
        engine.canvas.style.cursor = "grab";
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        ROOT.State.deleteSelected();
      } else if (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "ArrowRight") {
        var curSt = ROOT.State.get();
        if (!curSt.selection) return;
        e.preventDefault();
        var step = e.shiftKey ? 2 : 15;
        var dx = e.key === "ArrowRight" ? step : (e.key === "ArrowLeft" ? -step : 0);
        var dy = e.key === "ArrowUp" ? step : (e.key === "ArrowDown" ? -step : 0);
        if (curSt.selection.type === "busbar") {
          ROOT.State.moveBusbar(curSt.selection.uid, dx, dy, true);
        } else if (curSt.selection.type === "component") {
          var selC = ROOT.State.findCompByUid(curSt.selection.uid);
          if (selC) ROOT.State.moveComponent(selC.uid, selC.x_mm + dx, selC.y_mm + dy, true);
        } else if (curSt.selection.type === "rail") {
          ROOT.State.moveDinRail(curSt.selection.uid, dx, dy, true, true);
        } else if (curSt.selection.type === "duct") {
          ROOT.State.moveCableDuct(curSt.selection.uid, dx, dy, true);
        }
      }
    });

    global.addEventListener("keyup", function (e) {
      if (e.key === " " || e.code === "Space") {
        engine.spacePressed = false;
        engine.canvas.style.cursor = (engine.toolMode === "pan" ? "grab" : (engine.toolMode === "busbar" || engine.toolMode === "wire" || engine.toolMode === "wire3p" || engine.toolMode === "rail" || engine.toolMode === "duct" ? "crosshair" : "default"));
      }
    });

    ROOT.UI = {
      getEngine: function () { return engine; },
      openDatasheetByPn: function (pn) {
        var c = ROOT.Catalog.findComponent(pn);
        if (c) openDatasheetModal(c);
      },
      setStatus: setStatus
    };
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
