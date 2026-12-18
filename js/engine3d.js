(function (global) {
  "use strict";

  var ROOT = global.PanelStudio = global.PanelStudio || {};

  function Engine(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.cb = callbacks || {};

    this.viewMode = "3d"; // '3d' | '2d' | 'sld'
    this.arMode = false;
    this.studioLightBg = false;
    this.toolMode = "select"; // 'select' | 'orbit' | 'wire' | 'wire3p' | 'busbar' | 'trace'
    this.wirePhase = "L1";
    this.wireSizeMm2 = 4;
    this.busbarPhase = "L1";
    this.busbarSpec = "30x5 Cu";
    this.ductSlotWidth = 40;
    this.ductDepth = 60;

    // Camera for 3D
    this.cam = {
      yawDeg: -26,
      pitchDeg: 16,
      zoom: 1.0,
      panX: 0,
      panY: 0
    };

    // Camera for 2D CAD & SLD
    this.cam2d = { zoom: 1.0, panX: 0, panY: 0 };

    // Interaction state
    this.drag = null;
    this._customImgCache = Object.create(null);
    this.spacePressed = false;
    this.hoverItem = null;
    this.snapGuides = { railY: null, snapX: null };
    this.wireSource = null; // { compUid, termLabel, x, y }
    this.busbarDraft = null; // { x1, y1, x2, y2 }
    this.ductDraft = null; // { x1, y1, x2, y2 }
    this.cursorPlateMm = { x: 0, y: 0 };
    this.mouseScreen = { x: 0, y: 0 };

    // Last projected screen hit boxes / shapes for accurate picking
    this.hitBoxes = [];
    this.busbarVertexHits = [];
    this.wireVertexHits = [];
    this.wireEndHits = [];
    this.wireHitPaths = [];
    this.terminalHits = [];
    this.floatingBtnHits = [];
    this.hoverTerminal = null;
    this.reconnectWire = null; // { uid, endSide }
    this._rafPending = false;
    this._wheelUntil = 0;
    this._wheelRestTimer = null;

    this._bindEvents();
    this.resize();
  }

  Engine.prototype.requestRender = function () {
    if (this._rafPending) return;
    var self = this;
    var raf = (typeof requestAnimationFrame === "function") ? requestAnimationFrame : function (fn) { return setTimeout(fn, 16); };
    this._rafPending = true;
    raf(function () {
      self._rafPending = false;
      self.render();
    });
  };

  Engine.prototype._shouldShowTerminals = function () {
    return this.toolMode === "wire" || this.toolMode === "wire3p" || !!this.reconnectWire || !!(this.drag && this.drag.type === "reconnect_wire_end");
  };

  Engine.prototype.startReconnectWireEnd = function (uid, endSide) {
    this.drag = null;
    this.wireSource = null;
    this.busbarDraft = null;
    this.ductDraft = null;
    this.hoverTerminal = null;
    this.toolMode = "select";
    this.reconnectWire = { uid: uid, endSide: endSide === "from" ? "from" : "to" };
    this.canvas.style.cursor = "crosshair";
    if (this.cb && this.cb.onToolChange) this.cb.onToolChange("select");
    this.render();
  };

  Engine.prototype.resize = function () {
    var rect = this.canvas.parentElement.getBoundingClientRect();
    var dpr = Math.min(2, global.devicePixelRatio || 1);
    var w = Math.max(320, Math.floor(rect.width));
    var h = Math.max(240, Math.floor(rect.height));
    if (this.canvas.width !== w * dpr || this.canvas.height !== h * dpr) {
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
    }
    this.cssW = w;
    this.cssH = h;
    this.dpr = dpr;
    this.render();
  };

  Engine.prototype.setViewMode = function (mode) {
    this.viewMode = mode || "3d";
    this.drag = null;
    this.wireSource = null;
    this.busbarDraft = null;
    this.ductDraft = null;
    this.hoverTerminal = null;
    this.reconnectWire = null;
    this.render();
  };

  Engine.prototype.setArMode = function (enabled) {
    this.arMode = !!enabled;
    if (this.arMode && this.viewMode === "sld") this.viewMode = "3d";
    this.render();
  };

  Engine.prototype.setStudioLight = function (enabled) {
    this.studioLightBg = !!enabled;
    this.render();
  };

  Engine.prototype.setToolMode = function (tool) {
    this.toolMode = tool || "select";
    this.drag = null;
    this.wireSource = null;
    this.busbarDraft = null;
    this.ductDraft = null;
    this.hoverTerminal = null;
    this.reconnectWire = null;
    if (this.toolMode !== "trace" && ROOT.State && ROOT.State.get().traceResult) {
      ROOT.State.traceSelection(null, null);
    }
    this.canvas.style.cursor = (this.toolMode === "pan" ? "grab" : (this.toolMode === "busbar" || this.toolMode === "wire" || this.toolMode === "wire3p" || this.toolMode === "rail" || this.toolMode === "duct" ? "crosshair" : "default"));
    this.render();
  };

  Engine.prototype.cancelActiveTool = function () {
    this.drag = null;
    this.wireSource = null;
    this.busbarDraft = null;
    this.ductDraft = null;
    this.hoverTerminal = null;
    this.reconnectWire = null;
    this.toolMode = "select";
    this.canvas.style.cursor = "default";
    if (ROOT.State && ROOT.State.get().traceResult) {
      ROOT.State.traceSelection(null, null);
    }
    if (this.cb && this.cb.onToolChange) this.cb.onToolChange("select");
    this.render();
  };

  Engine.prototype.fitView = function () {
    if (this.viewMode === "3d") {
      this.cam.zoom = 1.0;
      this.cam.panX = 0;
      this.cam.panY = 0;
    } else {
      this.cam2d.zoom = 1.0;
      this.cam2d.panX = 0;
      this.cam2d.panY = 0;
    }
    this.render();
  };

  Engine.prototype.zoomBy = function (factor, pivotSx, pivotSy) {
    var camObj = (this.viewMode === "3d") ? this.cam : this.cam2d;
    var oldZoom = camObj.zoom || 1.0;
    var newZoom = Math.max(0.35, Math.min(10.0, oldZoom * factor));
    var px = (typeof pivotSx === "number" ? pivotSx : this.cssW / 2) - this.cssW / 2;
    var py = (typeof pivotSy === "number" ? pivotSy : this.cssH / 2) - this.cssH / 2;
    var ratio = newZoom / oldZoom;
    camObj.panX = px - (px - camObj.panX) * ratio;
    camObj.panY = py - (py - camObj.panY) * ratio;
    camObj.zoom = newZoom;
    var self = this;
    this._wheelUntil = Date.now() + 180;
    if (this._wheelRestTimer) clearTimeout(this._wheelRestTimer);
    this._wheelRestTimer = setTimeout(function () {
      self._wheelUntil = 0;
      self._wheelRestTimer = null;
      self.requestRender();
    }, 190);
    this.requestRender();
  };

  Engine.prototype.setCameraPreset = function (preset) {
    if (preset === "iso" || preset === "reset") {
      this.cam.yawDeg = -26;
      this.cam.pitchDeg = 16;
      this.cam.zoom = 1.0;
      this.cam.panX = 0;
      this.cam.panY = 0;
    } else if (preset === "front") {
      this.cam.yawDeg = 0;
      this.cam.pitchDeg = 0;
    } else if (preset === "side" || preset === "left") {
      this.cam.yawDeg = -88;
      this.cam.pitchDeg = 4;
    } else if (preset === "right") {
      this.cam.yawDeg = 88;
      this.cam.pitchDeg = 4;
    } else if (preset === "top") {
      this.cam.yawDeg = 0;
      this.cam.pitchDeg = 82;
    } else if (preset === "back") {
      this.cam.yawDeg = 180;
      this.cam.pitchDeg = 4;
    }
    this.cam2d.zoom = 1.0;
    this.cam2d.panX = 0;
    this.cam2d.panY = 0;
    this.render();
  };

  Engine.prototype._getLocalPt = function (ev) {
    var rect = this.canvas.getBoundingClientRect();
    return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
  };

  Engine.prototype._plateToWorld3D = function (state, px, py, pz) {
    var enc = state.enclosure;
    var pl = state.plate;
    return {
      x: (pl.offset_x_mm + px) - enc.width_mm / 2,
      y: (pl.offset_y_mm + py) - enc.height_mm / 2,
      z: (18 + pz) - enc.depth_mm / 2
    };
  };

  Engine.prototype._projectWorld = function (state, wx, wy, wz) {
    var enc = state.enclosure;
    var yaw = this.cam.yawDeg * Math.PI / 180;
    var pitch = this.cam.pitchDeg * Math.PI / 180;
    var cy = Math.cos(yaw), sy = Math.sin(yaw);
    var cp = Math.cos(pitch), sp = Math.sin(pitch);

    // Yaw around Y
    var x1 = wx * cy + wz * sy;
    var z1 = -wx * sy + wz * cy;
    // Pitch around X
    var y2 = wy * cp - z1 * sp;
    var z2 = wy * sp + z1 * cp;

    var maxDim = Math.max(enc.height_mm, enc.width_mm, 800);
    var camDist = maxDim * 2.55;
    var denom = Math.max(200, camDist - z2);
    var fitScale = Math.min((this.cssW - 90) / Math.max(enc.width_mm, enc.depth_mm * 0.9), (this.cssH - 90) / Math.max(enc.height_mm, 600)) * this.cam.zoom;
    var persp = camDist / denom;

    return {
      sx: this.cssW / 2 + this.cam.panX + x1 * fitScale * persp,
      sy: this.cssH / 2 + this.cam.panY - y2 * fitScale * persp,
      z: z2,
      scale: fitScale * persp
    };
  };

  Engine.prototype._get2dTransform = function (state) {
    var enc = state.enclosure;
    var baseScale = Math.min((this.cssW - 110) / enc.width_mm, (this.cssH - 90) / enc.height_mm);
    var scale = baseScale * this.cam2d.zoom;
    var cx = this.cssW / 2 + this.cam2d.panX;
    var cy = this.cssH / 2 + this.cam2d.panY;
    var originX = cx - (enc.width_mm / 2 - state.plate.offset_x_mm) * scale;
    var originY = cy + (enc.height_mm / 2 - state.plate.offset_y_mm) * scale;
    return { scale: scale, originX: originX, originY: originY, encOriginX: cx - (enc.width_mm / 2) * scale, encOriginY: cy + (enc.height_mm / 2) * scale };
  };

  Engine.prototype._screenToPlate2D = function (state, sx, sy) {
    var tr = this._get2dTransform(state);
    return {
      x: (sx - tr.originX) / tr.scale,
      y: (tr.originY - sy) / tr.scale
    };
  };

  Engine.prototype._plateToScreen2D = function (state, px, py) {
    var tr = this._get2dTransform(state);
    return {
      sx: tr.originX + px * tr.scale,
      sy: tr.originY - py * tr.scale,
      scale: tr.scale
    };
  };

  Engine.prototype._screenToPlateApprox = function (state, sx, sy) {
    if (this.viewMode === "2d") return this._screenToPlate2D(state, sx, sy);
    // Project 3D plate corners (z=22) and linearly map if near front; else fallback proportional
    var p0 = this._plateToWorld3D(state, 0, 0, 22);
    var pX = this._plateToWorld3D(state, state.plate.width_mm, 0, 22);
    var pY = this._plateToWorld3D(state, 0, state.plate.height_mm, 22);
    var s0 = this._projectWorld(state, p0.x, p0.y, p0.z);
    var sX = this._projectWorld(state, pX.x, pX.y, pX.z);
    var sY = this._projectWorld(state, pY.x, pY.y, pY.z);
    var vx = sX.sx - s0.sx, vy = sX.sy - s0.sy;
    var ux = sY.sx - s0.sx, uy = sY.sy - s0.sy;
    var det = vx * uy - vy * ux;
    if (Math.abs(det) < 1e-3) return { x: state.plate.width_mm / 2, y: state.plate.height_mm / 2 };
    var dx = sx - s0.sx, dy = sy - s0.sy;
    var a = (dx * uy - dy * ux) / det;
    var b = (vx * dy - vy * dx) / det;
    return { x: a * state.plate.width_mm, y: b * state.plate.height_mm };
  };

  Engine.prototype._distPointToSeg = function (px, py, x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1;
    var len2 = dx * dx + dy * dy;
    if (len2 < 1e-6) return Math.hypot(px - x1, py - y1);
    var t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  };

  Engine.prototype._pickAt = function (sx, sy) {
    // 0. Check draggable wire endpoint plugs (Start/End) when a wire is selected
    if (this.toolMode !== "wire" && this.toolMode !== "wire3p" && !this.reconnectWire) {
      for (var wei = this.wireEndHits.length - 1; wei >= 0; wei--) {
        var weh = this.wireEndHits[wei];
        if (Math.hypot(sx - weh.sx, sy - weh.sy) <= 12) {
          return { kind: "wire_end", uid: weh.uid, endSide: weh.endSide };
        }
      }
    }
    // 1. Check draggable wire waypoint grips (when a wire is selected)
    for (var wvi = this.wireVertexHits.length - 1; wvi >= 0; wvi--) {
      var wvh = this.wireVertexHits[wvi];
      if (Math.hypot(sx - wvh.sx, sy - wvh.sy) <= 10) {
        return { kind: "wire_vertex", uid: wvh.uid, index: wvh.index };
      }
    }
    // 2. Check busbar vertex grips in 2D/3D select mode
    for (var vi = this.busbarVertexHits.length - 1; vi >= 0; vi--) {
      var vh = this.busbarVertexHits[vi];
      if (Math.hypot(sx - vh.sx, sy - vh.sy) <= 9) {
        return { kind: "busbar_vertex", uid: vh.uid, index: vh.index };
      }
    }
    // 3. Wiring / Reconnect-pick modes: ONLY pick terminals (priority) or components; never hijack with wires/rails/ducts
    if (this.toolMode === "wire" || this.toolMode === "wire3p" || this.reconnectWire) {
      var bestT = null, bestTDist = this.reconnectWire ? 16 : 13;
      for (var ti = this.terminalHits.length - 1; ti >= 0; ti--) {
        var th = this.terminalHits[ti];
        var dT = Math.hypot(sx - th.sx, sy - th.sy);
        if (dT <= bestTDist) {
          bestTDist = dT;
          bestT = { kind: "terminal", compUid: th.compUid, termLabel: th.termLabel, compTag: th.compTag, sx: th.sx, sy: th.sy };
        }
      }
      if (bestT) return bestT;
      for (var ci = this.hitBoxes.length - 1; ci >= 0; ci--) {
        var chb = this.hitBoxes[ci];
        if (chb.type === "component" && sx >= chb.x1 && sx <= chb.x2 && sy >= chb.y1 && sy <= chb.y2) {
          return { kind: "component", uid: chb.uid };
        }
      }
      return null;
    }
    // 4. Trace mode prioritizes wires first
    if (this.toolMode === "trace") {
      for (var twi = this.wireHitPaths.length - 1; twi >= 0; twi--) {
        var twh = this.wireHitPaths[twi];
        for (var ts = 0; ts < twh.pts.length - 1; ts++) {
          if (this._distPointToSeg(sx, sy, twh.pts[ts].sx, twh.pts[ts].sy, twh.pts[ts + 1].sx, twh.pts[ts + 1].sy) <= 7) {
            return { kind: "wire", uid: twh.uid };
          }
        }
      }
      for (var thi = this.hitBoxes.length - 1; thi >= 0; thi--) {
        var thb = this.hitBoxes[thi];
        if (sx >= thb.x1 && sx <= thb.x2 && sy >= thb.y1 && sy <= thb.y2) {
          return { kind: thb.type, uid: thb.uid };
        }
      }
      return null;
    }
    // 5. Default Select / Orbit mode: front components & busbars first -> wires -> ducts & rails behind
    for (var fi = this.hitBoxes.length - 1; fi >= 0; fi--) {
      var fhb = this.hitBoxes[fi];
      if ((fhb.type === "component" || fhb.type === "busbar") && sx >= fhb.x1 && sx <= fhb.x2 && sy >= fhb.y1 && sy <= fhb.y2) {
        return { kind: fhb.type, uid: fhb.uid };
      }
    }
    for (var wi = this.wireHitPaths.length - 1; wi >= 0; wi--) {
      var wh = this.wireHitPaths[wi];
      for (var s = 0; s < wh.pts.length - 1; s++) {
        if (this._distPointToSeg(sx, sy, wh.pts[s].sx, wh.pts[s].sy, wh.pts[s + 1].sx, wh.pts[s + 1].sy) <= 7) {
          return { kind: "wire", uid: wh.uid };
        }
      }
    }
    for (var bi = this.hitBoxes.length - 1; bi >= 0; bi--) {
      var bhb = this.hitBoxes[bi];
      if (sx >= bhb.x1 && sx <= bhb.x2 && sy >= bhb.y1 && sy <= bhb.y2) {
        return { kind: bhb.type, uid: bhb.uid };
      }
    }
    return null;
  };

  Engine.prototype._bindEvents = function () {
    var self = this;

    this.canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });

    this.canvas.addEventListener("dragover", function (e) {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
      var pt = self._getLocalPt(e);
      var state = ROOT.State.get();
      var mm = self._screenToPlateApprox(state, pt.x, pt.y);
      self.cursorPlateMm = mm;
      var part = e.dataTransfer ? e.dataTransfer.getData("text/plain") : "";
      if (!part && ROOT.dragPartNumber) part = ROOT.dragPartNumber;
      var spec = ROOT.Catalog.findComponent(part);
      if (spec) {
        var snapped = ROOT.State.snapComponentPosition(spec, mm.x - spec.width_mm / 2, mm.y - spec.height_mm / 2, null);
        self.snapGuides = snapped.guides || { railY: null, snapX: null };
        self.dragGhost = { spec: spec, x: snapped.x_mm, y: snapped.y_mm };
      }
      self.render();
    });

    this.canvas.addEventListener("dragleave", function () {
      self.dragGhost = null;
      self.snapGuides = { railY: null, snapX: null };
      self.render();
    });

    this.canvas.addEventListener("drop", function (e) {
      e.preventDefault();
      var part = (e.dataTransfer && e.dataTransfer.getData("text/plain")) || ROOT.dragPartNumber;
      self.dragGhost = null;
      self.snapGuides = { railY: null, snapX: null };
      if (!part) return;
      var pt = self._getLocalPt(e);
      var state = ROOT.State.get();
      var spec = ROOT.Catalog.findComponent(part);
      if (!spec) return;
      var mm = self._screenToPlateApprox(state, pt.x, pt.y);
      var added = ROOT.State.addComponent(part, mm.x - spec.width_mm / 2, mm.y - spec.height_mm / 2);
      ROOT.dragPartNumber = null;
      if (added && self.cb.onStatusMsg) {
        self.cb.onStatusMsg("تمت إضافة " + added.tag + " (" + spec.part_number + ")");
      }
      self.render();
    });

    this.canvas.addEventListener("mousedown", function (e) {
      var pt = self._getLocalPt(e);
      self.mouseScreen = pt;
      var state = ROOT.State.get();

      // Right-click while drawing/wiring/reconnecting cancels tool & returns to Select
      if (e.button === 2 && (self.busbarDraft || self.ductDraft || self.wireSource || self.reconnectWire || self.toolMode === "busbar" || self.toolMode === "wire" || self.toolMode === "wire3p" || self.toolMode === "rail" || self.toolMode === "duct")) {
        self.cancelActiveTool();
        if (self.cb.onStatusMsg) self.cb.onStatusMsg("تم إلغاء الرسم والعودة لوضع التحديد");
        return;
      }

      // Floating action pill above selected component (DIN | Plate | Wire | Dup | Del)
      if (e.button === 0 && self.floatingBtnHits && self.floatingBtnHits.length > 0) {
        for (var fb = 0; fb < self.floatingBtnHits.length; fb++) {
          var fh = self.floatingBtnHits[fb];
          if (pt.x >= fh.x1 && pt.x <= fh.x2 && pt.y >= fh.y1 && pt.y <= fh.y2) {
            var fc = ROOT.State.findCompByUid(fh.uid);
            if (!fc) break;
            if (fh.action === "din") {
              ROOT.State.snapComponentToNearestRail(fc.uid);
              if (self.cb.onStatusMsg) self.cb.onStatusMsg("تم تثبيت " + fc.tag + " على بارة DIN Rail");
            } else if (fh.action === "plate") {
              ROOT.State.updateComponentProperties(fc.uid, { mount_plane: "plate", mount_mode: "plate_direct" });
              if (self.cb.onStatusMsg) self.cb.onStatusMsg("تم تثبيت " + fc.tag + " مباشرة على البليتة");
            } else if (fh.action === "wire") {
              self.setToolMode("wire");
              self.wireSource = { compUid: fc.uid, termLabel: "LOAD" };
              if (self.cb.onToolChange) self.cb.onToolChange("wire");
              if (self.cb.onStatusMsg) self.cb.onStatusMsg("اختر نقطة النهاية لتوصيل السلك من " + fc.tag);
            } else if (fh.action === "dup") {
              ROOT.State.duplicateComponent(fc.uid);
            } else if (fh.action === "del") {
              ROOT.State.deleteSelected();
            }
            self.render();
            return;
          }
        }
      }
      if (e.button === 1 || e.button === 2 || (e.button === 0 && (self.toolMode === "pan" || self.spacePressed))) {
        self.drag = { type: "pan", startX: pt.x, startY: pt.y, origPanX: self.viewMode === "2d" || self.viewMode === "sld" ? self.cam2d.panX : self.cam.panX, origPanY: self.viewMode === "2d" || self.viewMode === "sld" ? self.cam2d.panY : self.cam.panY };
        return;
      }

      // DIN Rail click tool (1-click at cursor Y, snaps to 5mm grid & returns to Select)
      if (self.toolMode === "rail" && self.viewMode !== "sld") {
        var mmR = self._screenToPlateApprox(state, pt.x, pt.y);
        var syR = Math.max(25, Math.min(state.plate.height_mm - 25, Math.round(mmR.y / 5) * 5));
        ROOT.State.addDinRail(syR);
        self.toolMode = "select";
        self.canvas.style.cursor = "default";
        if (self.cb.onToolChange) self.cb.onToolChange("select");
        if (self.cb.onStatusMsg) self.cb.onStatusMsg("تمت إضافة DIN Rail عند ارتفاع " + syR + " mm — اسحبه للتعديل أو اضغط Delete لحذفه");
        self.render();
        return;
      }

      // Cable Duct 2-click ortho draw tool (same ergonomic pattern as busbar)
      if (self.toolMode === "duct" && self.viewMode !== "sld") {
        var mmD = self._screenToPlateApprox(state, pt.x, pt.y);
        var sxD = Math.max(10, Math.min(state.plate.width_mm - 10, Math.round(mmD.x / 5) * 5));
        var syD = Math.max(10, Math.min(state.plate.height_mm - 10, Math.round(mmD.y / 5) * 5));
        if (!self.ductDraft) {
          self.ductDraft = { x1: sxD, y1: syD, x2: sxD, y2: syD };
          if (self.cb.onStatusMsg) self.cb.onStatusMsg("اختر نقطة النهاية لمجرى الأسلاك (كليك يمين أو Esc للإلغاء)");
        } else {
          var dxD = Math.abs(sxD - self.ductDraft.x1);
          var dyD = Math.abs(syD - self.ductDraft.y1);
          var slotW = self.ductSlotWidth || 40;
          var slotD = self.ductDepth || 60;
          if (dxD >= dyD) {
            syD = self.ductDraft.y1;
            if (dxD >= 30) {
              ROOT.State.addCableDuct("H", Math.min(self.ductDraft.x1, sxD), syD - slotW / 2, dxD, slotW, slotD);
              if (self.cb.onStatusMsg) self.cb.onStatusMsg("تم رسم مجرى أسلاك أفقي — تم الرجوع تلقائياً للتحديد (اضغط Delete لحذفه)");
            }
          } else {
            sxD = self.ductDraft.x1;
            if (dyD >= 30) {
              ROOT.State.addCableDuct("V", sxD - slotW / 2, Math.min(self.ductDraft.y1, syD), slotW, dyD, slotD);
              if (self.cb.onStatusMsg) self.cb.onStatusMsg("تم رسم مجرى أسلاك رأسي — تم الرجوع تلقائياً للتحديد (اضغط Delete لحذفه)");
            }
          }
          self.ductDraft = null;
          self.toolMode = "select";
          self.canvas.style.cursor = "default";
          if (self.cb.onToolChange) self.cb.onToolChange("select");
        }
        self.render();
        return;
      }

      // Busbar draw tool (5mm grid + Ortho snap + auto-exit back to Select so it never keeps drawing randomly!)
      if (self.toolMode === "busbar" && self.viewMode !== "sld") {
        var mmB = self._screenToPlateApprox(state, pt.x, pt.y);
        var sxB = Math.max(15, Math.min(state.plate.width_mm - 15, Math.round(mmB.x / 5) * 5));
        var syB = Math.max(15, Math.min(state.plate.height_mm - 15, Math.round(mmB.y / 5) * 5));
        if (!self.busbarDraft) {
          self.busbarDraft = { x1: sxB, y1: syB, x2: sxB, y2: syB };
          if (self.cb.onStatusMsg) self.cb.onStatusMsg("اختر نقطة النهاية للبارة (كليك يمين أو Esc للإلغاء)");
        } else {
          if (Math.abs(sxB - self.busbarDraft.x1) >= Math.abs(syB - self.busbarDraft.y1)) {
            syB = self.busbarDraft.y1;
          } else {
            sxB = self.busbarDraft.x1;
          }
          if (Math.hypot(sxB - self.busbarDraft.x1, syB - self.busbarDraft.y1) >= 15) {
            ROOT.State.addBusbar(self.busbarPhase, self.busbarSpec, self.busbarDraft.x1, self.busbarDraft.y1, sxB, syB, false);
            if (self.cb.onStatusMsg) self.cb.onStatusMsg("تم رسم البارة " + self.busbarSpec + " — تم الرجوع تلقائياً للتحديد (اضغط Delete لحذفها)");
          }
          self.busbarDraft = null;
          self.toolMode = "select";
          self.canvas.style.cursor = "default";
          if (self.cb.onToolChange) self.cb.onToolChange("select");
        }
        self.render();
        return;
      }

      var pick = self._pickAt(pt.x, pt.y);

      // 1-click terminal pick mode triggered from Wire Inspector buttons
      if (self.reconnectWire && self.viewMode !== "sld") {
        var rTargetComp = null;
        var rTargetTerm = self.reconnectWire.endSide === "from" ? "LOAD" : "LINE";
        if (pick && pick.kind === "terminal") {
          rTargetComp = pick.compUid;
          rTargetTerm = pick.termLabel;
        } else if (pick && pick.kind === "component") {
          rTargetComp = pick.uid;
        }
        if (rTargetComp) {
          var rcCmp = ROOT.State.findCompByUid(rTargetComp);
          var okRc = ROOT.State.reconnectWireEndpoint(self.reconnectWire.uid, self.reconnectWire.endSide, rTargetComp, rTargetTerm);
          if (self.cb.onStatusMsg) {
            self.cb.onStatusMsg(okRc
              ? ("✅ تم تغيير نقطة توصيل السلك إلى " + (rcCmp ? rcCmp.tag : "") + " (" + rTargetTerm + ")")
              : "⚠️ لا يمكن توصيل طرفي السلك بنفس الجهاز — اختر جهازاً آخر");
          }
        } else if (self.cb.onStatusMsg) {
          self.cb.onStatusMsg("تم إلغاء تغيير نقطة التوصيل");
        }
        self.reconnectWire = null;
        self.hoverTerminal = null;
        self.canvas.style.cursor = "default";
        self.render();
        return;
      }

      // Wire / Wire3P tool (1st click chooses source terminal -> 2nd click creates wire & auto-exits to Select)
      if ((self.toolMode === "wire" || self.toolMode === "wire3p") && self.viewMode !== "sld") {
        var targetCompUid = null, targetTerm = "LINE";
        if (pick && pick.kind === "terminal") {
          targetCompUid = pick.compUid;
          targetTerm = pick.termLabel;
        } else if (pick && pick.kind === "component") {
          targetCompUid = pick.uid;
          targetTerm = self.wireSource ? "LINE" : "LOAD";
        }
        if (targetCompUid) {
          var tcComp = ROOT.State.findCompByUid(targetCompUid);
          if (!self.wireSource) {
            self.wireSource = { compUid: targetCompUid, termLabel: targetTerm };
            if (self.cb.onStatusMsg) {
              self.cb.onStatusMsg("بداية التوصيل: " + (tcComp ? tcComp.tag : "") + " (" + targetTerm + ") — اضغط نقطة النهاية في الجهاز الثاني (Esc للإلغاء)");
            }
          } else if (self.wireSource.compUid !== targetCompUid) {
            if (self.toolMode === "wire3p") {
              var bAdded = ROOT.State.routeThreePhaseBundle(self.wireSource.compUid, targetCompUid, self.wireSizeMm2);
              if (self.cb.onStatusMsg && bAdded.length) self.cb.onStatusMsg("تم تمرير 3 فازات + العودة للتحديد (" + bAdded.map(function (w) { return w.code; }).join(", ") + ")");
            } else {
              var wAdded = ROOT.State.routeWire(self.wireSource.compUid, self.wireSource.termLabel, targetCompUid, targetTerm, self.wirePhase, self.wireSizeMm2, "");
              if (self.cb.onStatusMsg && wAdded) self.cb.onStatusMsg("تم توصيل [" + wAdded.code + "] طول " + (wAdded.length_mm / 1000).toFixed(2) + " م — تم الرجوع تلقائياً للتحديد");
            }
            self.wireSource = null;
            self.hoverTerminal = null;
            self.toolMode = "select";
            self.canvas.style.cursor = "default";
            if (self.cb.onToolChange) self.cb.onToolChange("select");
          } else {
            // Clicked another terminal on the same component: update source terminal
            self.wireSource = { compUid: targetCompUid, termLabel: targetTerm };
            if (self.cb.onStatusMsg) self.cb.onStatusMsg("تم تغيير نقطة البداية إلى: " + (tcComp ? tcComp.tag : "") + " (" + targetTerm + ")");
          }
          self.render();
          return;
        }
        // Empty click in wire mode: cancel wireSource if started, never lock mouse or fall through
        if (self.wireSource) {
          self.wireSource = null;
          if (self.cb.onStatusMsg) self.cb.onStatusMsg("تم إلغاء نقطة البداية — اختر طرف جهاز جديد أو اضغط Esc للرجوع للتحديد");
        } else if (self.cb.onStatusMsg) {
          self.cb.onStatusMsg("اضغط على إحدى النقاط الخضراء (الأطراف) لتوصيل السلك، أو كليك يمين / Esc للرجوع للتحديد");
        }
        self.render();
        return;
      }

      // Trace tool
      if (self.toolMode === "trace") {
        if (pick && (pick.kind === "wire" || pick.kind === "component")) {
          ROOT.State.setSelection({ type: pick.kind, uid: pick.uid });
          ROOT.State.traceSelection(pick.kind, pick.uid);
        } else {
          ROOT.State.traceSelection(null, null);
        }
        self.render();
        return;
      }

      // Orbit mode forced or empty space in 3D
      if (self.toolMode === "orbit" || (self.viewMode === "3d" && !pick)) {
        if (self.viewMode === "3d") {
          self.drag = { type: "orbit", startX: pt.x, startY: pt.y, origYaw: self.cam.yawDeg, origPitch: self.cam.pitchDeg };
        } else {
          self.drag = { type: "pan", startX: pt.x, startY: pt.y, origPanX: self.cam2d.panX, origPanY: self.cam2d.panY };
        }
        return;
      }

      if (pick && pick.kind === "wire_end") {
        ROOT.State.setSelection({ type: "wire", uid: pick.uid });
        self.drag = { type: "reconnect_wire_end", uid: pick.uid, endSide: pick.endSide };
        self.canvas.style.cursor = "crosshair";
        if (self.cb.onStatusMsg) {
          self.cb.onStatusMsg("اسحب نقطة التوصيل وأفلتها على أي طرف قاطع أو جهاز على اللوحة");
        }
        self.render();
        return;
      }

      if (pick && pick.kind === "wire_vertex") {
        ROOT.State.setSelection({ type: "wire", uid: pick.uid });
        self.drag = { type: "wire_vertex", uid: pick.uid, index: pick.index, committedUndo: false };
        self.render();
        return;
      }

      if (pick && pick.kind === "busbar_vertex") {
        var bb = ROOT.State.findBusbarByUid(pick.uid);
        if (bb) {
          ROOT.State.setSelection({ type: "busbar", uid: bb.uid });
          self.drag = { type: "busbar_vertex", uid: bb.uid, index: pick.index, committedUndo: false };
          self.render();
          return;
        }
      }

      if (pick && (pick.kind === "component" || pick.kind === "busbar" || pick.kind === "wire" || pick.kind === "rail" || pick.kind === "duct")) {
        ROOT.State.setSelection({ type: pick.kind, uid: pick.uid });
        ROOT.State.traceSelection(null, null);
        var canDragInView = (self.viewMode === "2d" || (self.viewMode === "3d" && Math.abs(self.cam.yawDeg) < 70));
        if (pick.kind === "component" && canDragInView) {
          var c = ROOT.State.findCompByUid(pick.uid);
          var mmC = self._screenToPlateApprox(state, pt.x, pt.y);
          if (c) {
            self.drag = {
              type: "move_comp",
              uid: c.uid,
              offsetX: mmC.x - c.x_mm,
              offsetY: mmC.y - c.y_mm,
              committedUndo: false
            };
          }
        } else if (pick.kind === "busbar" && canDragInView) {
          var bbDrag = ROOT.State.findBusbarByUid(pick.uid);
          var mmBDrag = self._screenToPlateApprox(state, pt.x, pt.y);
          if (bbDrag) {
            self.drag = {
              type: "move_busbar",
              uid: bbDrag.uid,
              lastPlateX: mmBDrag.x,
              lastPlateY: mmBDrag.y,
              committedUndo: false
            };
          }
        } else if (pick.kind === "rail" && canDragInView) {
          var rlDrag = ROOT.State.findRailById(pick.uid);
          var mmRDrag = self._screenToPlateApprox(state, pt.x, pt.y);
          if (rlDrag) {
            self.drag = {
              type: "move_rail",
              uid: rlDrag.id,
              lastPlateX: mmRDrag.x,
              lastPlateY: mmRDrag.y,
              committedUndo: false
            };
          }
        } else if (pick.kind === "duct" && canDragInView) {
          var dkDrag = ROOT.State.findDuctById(pick.uid);
          var mmDDrag = self._screenToPlateApprox(state, pt.x, pt.y);
          if (dkDrag) {
            self.drag = {
              type: "move_duct",
              uid: dkDrag.id,
              lastPlateX: mmDDrag.x,
              lastPlateY: mmDDrag.y,
              committedUndo: false
            };
          }
        }
        self.render();
        return;
      }

      ROOT.State.setSelection(null);
      ROOT.State.traceSelection(null, null);
      if (self.viewMode === "3d") {
        self.drag = { type: "orbit", startX: pt.x, startY: pt.y, origYaw: self.cam.yawDeg, origPitch: self.cam.pitchDeg };
      } else {
        self.drag = { type: "pan", startX: pt.x, startY: pt.y, origPanX: self.cam2d.panX, origPanY: self.cam2d.panY };
      }
      self.render();
    });

    global.addEventListener("mousemove", function (e) {
      var pt = self._getLocalPt(e);
      self.mouseScreen = pt;
      var state = ROOT.State.get();
      self.cursorPlateMm = self._screenToPlateApprox(state, pt.x, pt.y);
      if (self.cb.onCursorMove) self.cb.onCursorMove(self.cursorPlateMm);

      if (!self.drag) {
        if (self.busbarDraft) {
          var ox = Math.max(15, Math.min(state.plate.width_mm - 15, Math.round(self.cursorPlateMm.x / 5) * 5));
          var oy = Math.max(15, Math.min(state.plate.height_mm - 15, Math.round(self.cursorPlateMm.y / 5) * 5));
          if (Math.abs(ox - self.busbarDraft.x1) >= Math.abs(oy - self.busbarDraft.y1)) oy = self.busbarDraft.y1;
          else ox = self.busbarDraft.x1;
          self.busbarDraft.x2 = ox;
          self.busbarDraft.y2 = oy;
          self.requestRender();
        } else if (self.ductDraft) {
          var dox = Math.max(10, Math.min(state.plate.width_mm - 10, Math.round(self.cursorPlateMm.x / 5) * 5));
          var doy = Math.max(10, Math.min(state.plate.height_mm - 10, Math.round(self.cursorPlateMm.y / 5) * 5));
          if (Math.abs(dox - self.ductDraft.x1) >= Math.abs(doy - self.ductDraft.y1)) doy = self.ductDraft.y1;
          else dox = self.ductDraft.x1;
          self.ductDraft.x2 = dox;
          self.ductDraft.y2 = doy;
          self.requestRender();
        } else if (self.wireSource || self.reconnectWire || self.toolMode === "wire" || self.toolMode === "wire3p") {
          var nextHover = null, bestHD = self.reconnectWire ? 16 : 13;
          for (var hti = 0; hti < self.terminalHits.length; hti++) {
            var hth = self.terminalHits[hti];
            var hd = Math.hypot(pt.x - hth.sx, pt.y - hth.sy);
            if (hd <= bestHD) { bestHD = hd; nextHover = hth; }
          }
          self.hoverTerminal = nextHover;
          self.requestRender();
        } else if (self.hoverTerminal) {
          self.hoverTerminal = null;
          self.requestRender();
        }
        return;
      }

      if (self.drag.type === "orbit") {
        var dyaw = (pt.x - self.drag.startX) * 0.45;
        var dpitch = (pt.y - self.drag.startY) * 0.35;
        self.cam.yawDeg = ((self.drag.origYaw + dyaw + 540) % 360) - 180;
        self.cam.pitchDeg = Math.max(-85, Math.min(85, self.drag.origPitch + dpitch));
        self.requestRender();
      } else if (self.drag.type === "pan") {
        if (self.viewMode === "3d") {
          self.cam.panX = self.drag.origPanX + (pt.x - self.drag.startX);
          self.cam.panY = self.drag.origPanY + (pt.y - self.drag.startY);
        } else {
          self.cam2d.panX = self.drag.origPanX + (pt.x - self.drag.startX);
          self.cam2d.panY = self.drag.origPanY + (pt.y - self.drag.startY);
        }
        self.requestRender();
      } else if (self.drag.type === "move_comp") {
        var mm = self._screenToPlateApprox(state, pt.x, pt.y);
        var res = ROOT.State.moveComponent(self.drag.uid, mm.x - self.drag.offsetX, mm.y - self.drag.offsetY, !self.drag.committedUndo);
        self.drag.committedUndo = true;
        self.snapGuides = (res && res.guides) ? res.guides : { railY: null, snapX: null };
        self.requestRender();
      } else if (self.drag.type === "move_busbar") {
        var mmMb = self._screenToPlateApprox(state, pt.x, pt.y);
        var dxMb = mmMb.x - self.drag.lastPlateX;
        var dyMb = mmMb.y - self.drag.lastPlateY;
        if (Math.abs(dxMb) >= 0.5 || Math.abs(dyMb) >= 0.5) {
          ROOT.State.moveBusbar(self.drag.uid, dxMb, dyMb, !self.drag.committedUndo);
          self.drag.lastPlateX = mmMb.x;
          self.drag.lastPlateY = mmMb.y;
          self.drag.committedUndo = true;
          self.requestRender();
        }
      } else if (self.drag.type === "move_rail") {
        var mmMr = self._screenToPlateApprox(state, pt.x, pt.y);
        var dxMr = Math.round(mmMr.x - self.drag.lastPlateX);
        var dyMr = Math.round(mmMr.y - self.drag.lastPlateY);
        if (Math.abs(dxMr) >= 1 || Math.abs(dyMr) >= 1) {
          ROOT.State.moveDinRail(self.drag.uid, dxMr, dyMr, !self.drag.committedUndo, true);
          self.drag.lastPlateX += dxMr;
          self.drag.lastPlateY += dyMr;
          self.drag.committedUndo = true;
          self.requestRender();
        }
      } else if (self.drag.type === "move_duct") {
        var mmMd = self._screenToPlateApprox(state, pt.x, pt.y);
        var dxMd = Math.round(mmMd.x - self.drag.lastPlateX);
        var dyMd = Math.round(mmMd.y - self.drag.lastPlateY);
        if (Math.abs(dxMd) >= 1 || Math.abs(dyMd) >= 1) {
          ROOT.State.moveCableDuct(self.drag.uid, dxMd, dyMd, !self.drag.committedUndo);
          self.drag.lastPlateX += dxMd;
          self.drag.lastPlateY += dyMd;
          self.drag.committedUndo = true;
          self.requestRender();
        }
      } else if (self.drag.type === "reconnect_wire_end") {
        var bestDrop = null, bestDropD = 16;
        for (var dti = 0; dti < self.terminalHits.length; dti++) {
          var dth = self.terminalHits[dti];
          var dd = Math.hypot(pt.x - dth.sx, pt.y - dth.sy);
          if (dd <= bestDropD) { bestDropD = dd; bestDrop = dth; }
        }
        self.hoverTerminal = bestDrop;
        self.requestRender();
      } else if (self.drag.type === "wire_vertex") {
        var mmWv = self._screenToPlateApprox(state, pt.x, pt.y);
        ROOT.State.moveWireWaypoint(self.drag.uid, self.drag.index, mmWv.x, mmWv.y, !self.drag.committedUndo);
        self.drag.committedUndo = true;
        self.requestRender();
      } else if (self.drag.type === "busbar_vertex") {
        var mmV = self._screenToPlateApprox(state, pt.x, pt.y);
        ROOT.State.moveBusbarVertex(self.drag.uid, self.drag.index, mmV.x, mmV.y, !self.drag.committedUndo);
        self.drag.committedUndo = true;
        self.requestRender();
      }
    });

    global.addEventListener("mouseup", function () {
      if (self.drag) {
        if (self.drag.type === "reconnect_wire_end") {
          var mx = self.mouseScreen.x, my = self.mouseScreen.y;
          var dropCompUid = null;
          var dropTerm = self.drag.endSide === "from" ? "LOAD" : "LINE";
          var bestT = null, bestD = 18;
          for (var ti = 0; ti < self.terminalHits.length; ti++) {
            var th = self.terminalHits[ti];
            var dt = Math.hypot(mx - th.sx, my - th.sy);
            if (dt <= bestD) { bestD = dt; bestT = th; }
          }
          if (bestT) {
            dropCompUid = bestT.compUid;
            dropTerm = bestT.termLabel;
          } else {
            for (var ci = self.hitBoxes.length - 1; ci >= 0; ci--) {
              var chb = self.hitBoxes[ci];
              if (chb.type === "component" && mx >= chb.x1 && mx <= chb.x2 && my >= chb.y1 && my <= chb.y2) {
                dropCompUid = chb.uid;
                break;
              }
            }
          }
          if (dropCompUid) {
            var dCmp = ROOT.State.findCompByUid(dropCompUid);
            var okRe = ROOT.State.reconnectWireEndpoint(self.drag.uid, self.drag.endSide, dropCompUid, dropTerm);
            if (self.cb.onStatusMsg) {
              self.cb.onStatusMsg(okRe
                ? ("✅ تم تغيير نقطة توصيل السلك إلى " + (dCmp ? dCmp.tag : "") + " (" + dropTerm + ")")
                : "⚠️ لا يمكن توصيل طرفي السلك بنفس الجهاز — اسحب إلى جهاز آخر");
            }
          }
          self.hoverTerminal = null;
          self.canvas.style.cursor = "default";
        }
        self.drag = null;
        self.snapGuides = { railY: null, snapX: null };
        self.render();
      }
    });

    this.canvas.addEventListener("wheel", function (e) {
      e.preventDefault();
      var pt = self._getLocalPt(e);
      var factor = e.deltaY < 0 ? 1.15 : (1 / 1.15);
      self.zoomBy(factor, pt.x, pt.y);
    }, { passive: false });
  };

  Engine.prototype._shadeHex = function (hex, factor) {
    var c = String(hex || "#64748B").replace("#", "");
    if (c.length !== 6) return hex;
    var r = Math.min(255, Math.max(0, Math.round(parseInt(c.slice(0, 2), 16) * factor)));
    var g = Math.min(255, Math.max(0, Math.round(parseInt(c.slice(2, 4), 16) * factor)));
    var b = Math.min(255, Math.max(0, Math.round(parseInt(c.slice(4, 6), 16) * factor)));
    return "rgb(" + r + "," + g + "," + b + ")";
  };

  Engine.prototype._getEncFaces = function (state) {
    return state.enclosureFaces || {
      left_solid: false, right_solid: false, top_solid: false, bottom_solid: true, back_solid: true,
      outer_door_solid: false, inner_door_solid: false, outer_door_open: false, inner_door_open: false
    };
  };

  Engine.prototype._getInnerDoorHinge = function (state) {
    var ef = this._getEncFaces(state);
    var enc = state.enclosure, pl = state.plate;
    return {
      hingeX: -pl.offset_x_mm + 14,
      hingeZ: ROOT.State.getInnerDoorZ(enc) + 1.5,
      angleDeg: ef.inner_door_open ? 98 : 0
    };
  };

  Engine.prototype._getInnerDoorHingeForX = function (state, plateX) {
    var ef = this._getEncFaces(state);
    var enc = state.enclosure, pl = state.plate;
    if (enc && Array.isArray(enc.bays) && enc.bays.length === 3 && enc.bays[0] === 600 && enc.bays[1] === 1200 && enc.bays[2] === 800) {
      var deg = ef.inner_door_open ? 95 : 0;
      var hz = ROOT.State.getInnerDoorZ(enc) + 1.5;
      if (plateX < 560) return { hingeX: -pl.offset_x_mm + 14, hingeZ: hz, angleDeg: deg };
      if (plateX < 1160) return { hingeX: 600 - pl.offset_x_mm + 14, hingeZ: hz, angleDeg: deg };
      if (plateX < 1760) return { hingeX: 1800 - pl.offset_x_mm - 14, hingeZ: hz, angleDeg: -deg };
      return { hingeX: 1800 - pl.offset_x_mm + 14, hingeZ: hz, angleDeg: deg };
    }
    return this._getInnerDoorHinge(state);
  };

  Engine.prototype._getOuterDoorHinge = function (state) {
    var ef = this._getEncFaces(state);
    var enc = state.enclosure, pl = state.plate;
    return {
      hingeX: -pl.offset_x_mm + 4,
      hingeZ: enc.depth_mm - 24,
      angleDeg: ef.outer_door_open ? 108 : 0
    };
  };

  Engine.prototype._getOuterDoorHingeForX = function (state, plateX) {
    var ef = this._getEncFaces(state);
    var enc = state.enclosure, pl = state.plate;
    if (enc && Array.isArray(enc.bays) && enc.bays.length === 3 && enc.bays[0] === 600 && enc.bays[1] === 1200 && enc.bays[2] === 800) {
      var deg = ef.outer_door_open ? 105 : 0;
      var hz = enc.depth_mm - 24;
      if (plateX < 560) return { hingeX: -pl.offset_x_mm + 4, hingeZ: hz, angleDeg: deg };
      if (plateX < 1160) return { hingeX: 600 - pl.offset_x_mm + 4, hingeZ: hz, angleDeg: deg };
      if (plateX < 1760) return { hingeX: 1800 - pl.offset_x_mm - 4, hingeZ: hz, angleDeg: -deg };
      return { hingeX: 1800 - pl.offset_x_mm + 4, hingeZ: hz, angleDeg: deg };
    }
    return this._getOuterDoorHinge(state);
  };

  Engine.prototype._transformPointByHinge = function (px, py, pz, hingeObj) {
    if (!hingeObj || !hingeObj.angleDeg) return { x: px, y: py, z: pz };
    var rad = hingeObj.angleDeg * Math.PI / 180;
    var c = Math.cos(rad), s = Math.sin(rad);
    var dx = px - hingeObj.hingeX;
    var dz = pz - hingeObj.hingeZ;
    return {
      x: hingeObj.hingeX + dx * c - dz * s,
      y: py,
      z: hingeObj.hingeZ + dx * s + dz * c
    };
  };

  Engine.prototype._getCableStrokePx = function (sizeMm2, isEmphasized) {
    var sz = Math.max(0.5, parseFloat(sizeMm2) || 4);
    var base = sz <= 2.5 ? 1.9 : Math.min(12.0, 1.45 + Math.sqrt(sz) * 0.62);
    return isEmphasized ? Math.max(base + 1.3, 3.4) : base;
  };

  Engine.prototype._buildBoxFaces3D = function (state, px, py, pz, w, h, d, baseColor, strokeColor, alpha, tagObj, hingeObj) {
    var tp = function (ax, ay, az) {
      return this._transformPointByHinge(ax, ay, az, hingeObj);
    }.bind(this);
    var q0 = tp(px, py, pz), q1 = tp(px + w, py, pz), q2 = tp(px + w, py + h, pz), q3 = tp(px, py + h, pz);
    var q4 = tp(px, py, pz + d), q5 = tp(px + w, py, pz + d), q6 = tp(px + w, py + h, pz + d), q7 = tp(px, py + h, pz + d);
    var p = [
      this._plateToWorld3D(state, q0.x, q0.y, q0.z),
      this._plateToWorld3D(state, q1.x, q1.y, q1.z),
      this._plateToWorld3D(state, q2.x, q2.y, q2.z),
      this._plateToWorld3D(state, q3.x, q3.y, q3.z),
      this._plateToWorld3D(state, q4.x, q4.y, q4.z),
      this._plateToWorld3D(state, q5.x, q5.y, q5.z),
      this._plateToWorld3D(state, q6.x, q6.y, q6.z),
      this._plateToWorld3D(state, q7.x, q7.y, q7.z)
    ];
    var sp = [];
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (var i = 0; i < 8; i++) {
      var pr = this._projectWorld(state, p[i].x, p[i].y, p[i].z);
      sp.push(pr);
      if (pr.sx < minX) minX = pr.sx;
      if (pr.sx > maxX) maxX = pr.sx;
      if (pr.sy < minY) minY = pr.sy;
      if (pr.sy > maxY) maxY = pr.sy;
    }

    if (tagObj && tagObj.hitType) {
      this.hitBoxes.push({ type: tagObj.hitType, uid: tagObj.uid, x1: minX, y1: minY, x2: maxX, y2: maxY, z: sp[4].z });
    }

    // 6 faces with shade factors
    var faceDefs = [
      { idx: [3, 2, 1, 0], shade: 0.58, name: "back" },
      { idx: [4, 5, 6, 7], shade: 1.00, name: "front" },
      { idx: [0, 4, 7, 3], shade: 0.72, name: "left" },
      { idx: [1, 2, 6, 5], shade: 0.80, name: "right" },
      { idx: [3, 7, 6, 2], shade: 1.08, name: "top" },
      { idx: [0, 1, 5, 4], shade: 0.65, name: "bottom" }
    ];

    var out = [];
    for (var f = 0; f < faceDefs.length; f++) {
      var fd = faceDefs[f];
      var pts = [sp[fd.idx[0]], sp[fd.idx[1]], sp[fd.idx[2]], sp[fd.idx[3]]];
      var zAvg = (pts[0].z + pts[1].z + pts[2].z + pts[3].z) * 0.25;
      // Backface check in screen space (CCW winding or skip backface when solid opaque)
      var cross = (pts[1].sx - pts[0].sx) * (pts[2].sy - pts[0].sy) - (pts[1].sy - pts[0].sy) * (pts[2].sx - pts[0].sx);
      if (alpha >= 0.99 && cross > 0) continue; // CW in screen Y-down = front-facing depends on vertex order; check!
      out.push({
        type: "poly",
        pts: pts,
        z: zAvg + (tagObj && tagObj.zBias ? tagObj.zBias : 0),
        fill: this._shadeHex(baseColor, fd.shade),
        stroke: tagObj && tagObj.noSeamStroke ? this._shadeHex(baseColor, fd.shade) : (strokeColor || "#0F172A"),
        alpha: alpha,
        frontDetail: fd.name === "front" ? tagObj : null,
        compBounds: tagObj ? { px: px, py: py, pz: pz, w: w, h: h, d: d } : null
      });
    }
    return out;
  };

  Engine.prototype._strokeSmoothWireAndCaps = function (ctx, pts, cableW, strokeHex, isSelected, sizeMm2) {
    if (!pts || pts.length < 2) return;
    var strokePath = function () {
      ctx.beginPath();
      ctx.moveTo(pts[0].sx, pts[0].sy);
      for (var i = 1; i < pts.length - 1; i++) {
        var prev = pts[i - 1], cur = pts[i], next = pts[i + 1];
        var dx1 = cur.sx - prev.sx, dy1 = cur.sy - prev.sy;
        var dx2 = next.sx - cur.sx, dy2 = next.sy - cur.sy;
        var l1 = Math.hypot(dx1, dy1), l2 = Math.hypot(dx2, dy2);
        var rad = Math.min(11, l1 * 0.34, l2 * 0.34);
        if (rad >= 1.5 && l1 > 0.1 && l2 > 0.1) {
          var pInX = cur.sx - (dx1 / l1) * rad, pInY = cur.sy - (dy1 / l1) * rad;
          var pOutX = cur.sx + (dx2 / l2) * rad, pOutY = cur.sy + (dy2 / l2) * rad;
          ctx.lineTo(pInX, pInY);
          ctx.quadraticCurveTo(cur.sx, cur.sy, pOutX, pOutY);
        } else {
          ctx.lineTo(cur.sx, cur.sy);
        }
      }
      ctx.lineTo(pts[pts.length - 1].sx, pts[pts.length - 1].sy);
      ctx.stroke();
    };
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    // Subtle dark outer insulation edge so cables read sharply against light steel/white backgrounds
    ctx.strokeStyle = isSelected ? "#0284C7" : "rgba(15, 23, 42, 0.72)";
    ctx.lineWidth = cableW + (sizeMm2 >= 25 ? 2.8 : 1.6);
    strokePath();

    ctx.strokeStyle = isSelected ? "#FFFFFF" : strokeHex;
    ctx.lineWidth = cableW;
    strokePath();

    // Subtle specular sheen along wire spine
    if (cableW >= 2.2) {
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = Math.max(0.8, cableW * 0.28);
      strokePath();
      ctx.restore();
    }

    // Bootlace ferrule / crimped lug caps on start & end terminals
    var drawEndCap = function (pEnd, pAdj) {
      var dx = pAdj.sx - pEnd.sx, dy = pAdj.sy - pEnd.sy;
      var len = Math.hypot(dx, dy);
      if (sizeMm2 >= 25 || len < 4) {
        var rLug = Math.max(2.6, cableW * 0.62);
        ctx.fillStyle = "#E2E8F0";
        ctx.strokeStyle = "#0F172A";
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(pEnd.sx, pEnd.sy, rLug, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        return;
      }
      var ux = dx / len, uy = dy / len;
      var sleeveLen = Math.min(7.5, Math.max(4, len * 0.45));
      ctx.save();
      ctx.strokeStyle = "#CBD5E1";
      ctx.lineWidth = cableW + 1.4;
      ctx.lineCap = "butt";
      ctx.beginPath();
      ctx.moveTo(pEnd.sx, pEnd.sy);
      ctx.lineTo(pEnd.sx + ux * (sleeveLen * 0.48), pEnd.sy + uy * (sleeveLen * 0.48));
      ctx.stroke();
      ctx.strokeStyle = isSelected ? "#38BDF8" : strokeHex;
      ctx.lineWidth = cableW + 1.8;
      ctx.beginPath();
      ctx.moveTo(pEnd.sx + ux * (sleeveLen * 0.48), pEnd.sy + uy * (sleeveLen * 0.48));
      ctx.lineTo(pEnd.sx + ux * sleeveLen, pEnd.sy + uy * sleeveLen);
      ctx.stroke();
      ctx.restore();
    };
    drawEndCap(pts[0], pts[1]);
    drawEndCap(pts[pts.length - 1], pts[pts.length - 2]);
  };

  Engine.prototype._buildSteppedCompFaces3D = function (state, comp, spec, colors, effZ, isSel, isCol, dim, hingeObj) {
    var px = comp.x_mm, py = comp.y_mm, w = spec.width_mm, h = spec.height_mm, d = spec.depth_mm;
    var stroke = isCol ? "#EF4444" : (isSel ? "#38BDF8" : "#0F172A");
    var tagBase = { hitType: "component", uid: comp.uid, comp: comp, spec: spec, isSel: isSel, isCol: isCol, dim: dim };
    var cat = spec.category;
    var vs = spec.visual_style || "";

    if (vs === "brass_bar_n" || vs === "brass_bar_pe") {
      var capHex = vs === "brass_bar_pe" ? "#22C55E" : "#2563EB";
      var capW = Math.max(8, w * 0.11);
      var out = this._buildBoxFaces3D(state, px, py, effZ, capW, h, d, capHex, stroke, dim, tagBase, hingeObj);
      out = out.concat(this._buildBoxFaces3D(state, px + w - capW, py, effZ, capW, h, d, capHex, stroke, dim, tagBase, hingeObj));
      out = out.concat(this._buildBoxFaces3D(state, px + capW, py + h * 0.12, effZ + 2, Math.max(8, w - capW * 2), h * 0.76, Math.max(6, d * 0.72), "#D97706", "#78350F", dim, tagBase, hingeObj));
      for (var bi = 0; bi < 6; bi++) {
        var bx = px + capW + (w - capW * 2) * (0.1 + bi * 0.16);
        out = out.concat(this._buildBoxFaces3D(state, bx - 2.2, py + h * 0.36, effZ + d * 0.74, 4.4, h * 0.28, 3.5, "#FEF3C7", "#78350F", dim, null, hingeObj));
      }
      return out;
    }

    if (vs === "dist_block_linergy") {
      var lOut = this._buildBoxFaces3D(state, px, py, effZ, w, h, d * 0.74, "#CBD5E1", stroke, dim, tagBase, hingeObj);
      var barCols = ["#DC2626", "#D97706", "#1E293B", "#2563EB"];
      var barH = (h - 14) / 4;
      for (var li = 0; li < 4; li++) {
        var by = py + h - 7 - (li + 1) * barH + barH * 0.14;
        lOut = lOut.concat(this._buildBoxFaces3D(state, px + 6, by, effZ + d * 0.74, w - 12, barH * 0.72, d * 0.22, barCols[li], "#0F172A", dim, tagBase, hingeObj));
        for (var si = 0; si < 8; si++) {
          var sx = px + 14 + (w - 28) * (si / 7);
          lOut = lOut.concat(this._buildBoxFaces3D(state, sx - 2, by + barH * 0.16, effZ + d * 0.96, 4, barH * 0.4, 2.5, "#FDE68A", "#78350F", dim, null, hingeObj));
        }
      }
      return lOut;
    }

    if (vs === "comb_busbar") {
      var eCap = Math.max(6, w * 0.06);
      var cOut = this._buildBoxFaces3D(state, px, py, effZ, eCap, h, d, "#F97316", stroke, dim, tagBase, hingeObj);
      cOut = cOut.concat(this._buildBoxFaces3D(state, px + w - eCap, py, effZ, eCap, h, d, "#F97316", stroke, dim, tagBase, hingeObj));
      cOut = cOut.concat(this._buildBoxFaces3D(state, px + eCap, py + h * 0.08, effZ, w - eCap * 2, h * 0.84, d * 0.88, "#E2E8F0", stroke, dim, tagBase, hingeObj));
      var toothCount = Math.min(12, Math.max(4, Math.round(w / 18)));
      for (var ti = 0; ti < toothCount; ti++) {
        var tx = px + eCap + (w - eCap * 2) * ((ti + 0.5) / toothCount);
        cOut = cOut.concat(this._buildBoxFaces3D(state, tx - 2, py + h * 0.88, effZ + d * 0.35, 4, 7, 3, "#D97736", "#78350F", dim, null, hingeObj));
      }
      return cOut;
    }

    if (vs === "wago_lever") {
      var wOut = this._buildBoxFaces3D(state, px, py, effZ, w, h * 0.86, d * 0.78, "#94A3B8", stroke, dim, tagBase, hingeObj);
      for (var wi = 0; wi < 3; wi++) {
        var wx = px + w * (0.10 + wi * 0.29);
        wOut = wOut.concat(this._buildBoxFaces3D(state, wx, py + h * 0.28, effZ + d * 0.78, w * 0.22, h * 0.58, d * 0.22, "#F97316", "#7C2D12", dim, null, hingeObj));
      }
      return wOut;
    }

    if (vs === "flex_conduit") {
      var fOut = [];
      var ribs = 7;
      var ribH = h / ribs;
      for (var fi = 0; fi < ribs; fi++) {
        var isPeak = (fi % 2) === 0;
        fOut = fOut.concat(this._buildBoxFaces3D(
          state,
          px + (isPeak ? 0 : 1.5),
          py + fi * ribH,
          effZ + (isPeak ? 0 : 1.5),
          Math.max(6, w - (isPeak ? 0 : 3)),
          ribH * 0.96,
          Math.max(8, d - (isPeak ? 0 : 3)),
          isPeak ? "#EA580C" : "#C2410C",
          "#7C2D12",
          dim,
          tagBase,
          hingeObj
        ));
      }
      return fOut;
    }

    // Stepped molded DIN-rail housing for MCB / RCCB / VPR / Contactors / Rotary MPCB
    if (cat === "mcb" || cat === "rccb" || vs === "led_vpr_80a" || cat === "contactor" || cat === "overload") {
      var rearD = d * 0.56;
      var shelfD = d * 0.76;
      var hoodMinY = py + h * 0.20;
      var hoodH = h * 0.60;
      var rearCol = (cat === "mcb" || cat === "rccb" || vs === "led_vpr_80a") ? "#CBD5E1" : "#1E293B";
      var shelfCol = (cat === "mcb" || cat === "rccb" || vs === "led_vpr_80a") ? "#E2E8F0" : "#334155";
      var sOut = this._buildBoxFaces3D(state, px, py, effZ, w, h, rearD, rearCol, stroke, dim, tagBase, hingeObj);
      // Recessed upper & lower terminal decks + raised central escutcheon body
      sOut = sOut.concat(this._buildBoxFaces3D(state, px + 0.4, py + h * 0.80, effZ + rearD, w - 0.8, h * 0.19, shelfD - rearD, shelfCol, stroke, dim, tagBase, hingeObj));
      sOut = sOut.concat(this._buildBoxFaces3D(state, px + 0.4, py + 0.4, effZ + rearD, w - 0.8, h * 0.20, shelfD - rearD, shelfCol, stroke, dim, tagBase, hingeObj));
      sOut = sOut.concat(this._buildBoxFaces3D(state, px, hoodMinY, effZ + rearD, w, hoodH, d - rearD, colors.body, stroke, dim, tagBase, hingeObj));
      // 3D metallic brass/chrome terminal screws on top & bottom shelves
      var pCount = Math.min(4, Math.max(1, spec.poles || 1));
      var scHex = (cat === "mcb" || cat === "rccb" || vs === "led_vpr_80a") ? "#D97706" : "#CBD5E1";
      var scStroke = (cat === "mcb" || cat === "rccb" || vs === "led_vpr_80a") ? "#78350F" : "#0F172A";
      for (var pi = 0; pi < pCount; pi++) {
        var cx = px + w * ((pi + 0.5) / pCount);
        var scW = Math.min(7, Math.max(3.5, (w / pCount) * 0.36));
        sOut = sOut.concat(this._buildBoxFaces3D(state, cx - scW * 0.5, py + h * 0.88 - scW * 0.5, effZ + shelfD, scW, scW, 2.5, scHex, scStroke, dim, null, hingeObj));
        sOut = sOut.concat(this._buildBoxFaces3D(state, cx - scW * 0.5, py + h * 0.11 - scW * 0.5, effZ + shelfD, scW, scW, 2.5, scHex, scStroke, dim, null, hingeObj));
      }
      return sOut;
    }

    return this._buildBoxFaces3D(state, px, py, effZ, w, h, d, colors.body, stroke, dim, tagBase, hingeObj);
  };

  Engine.prototype._buildBoxFaces3DGrid = function (state, px, py, pz, w, h, d, baseColor, strokeColor, alpha, rows, hingeObj, depthCols, tagObj) {
    var rCount = Math.max(1, rows || 1);
    var dCount = Math.max(1, depthCols || 1);
    if (rCount === 1 && dCount === 1) {
      return this._buildBoxFaces3D(state, px, py, pz, w, h, d, baseColor, strokeColor, alpha, tagObj || null, hingeObj);
    }
    var out = [];
    var stepH = h / rCount;
    var stepD = d / dCount;
    for (var ri = 0; ri < rCount; ri++) {
      var segTag = (alpha >= 0.99 || (tagObj && (tagObj.noSeamStroke || tagObj.zBias))) ? {
        noSeamStroke: alpha >= 0.99,
        zBias: (tagObj && typeof tagObj.zBias === "number") ? tagObj.zBias : 0
      } : null;
      for (var di = 0; di < dCount; di++) {
        out = out.concat(this._buildBoxFaces3D(
          state, px, py + ri * stepH, pz + di * stepD, w, stepH, stepD,
          baseColor, strokeColor, alpha, segTag, hingeObj
        ));
      }
    }
    return out;
  };

  Engine.prototype._buildMeshFaces3D = function (state, mesh, px, py, pz, w, h, d, baseColor, isSel, isCol, alpha, tagObj, hingeObj) {
    var verts = mesh.v;
    var faces = mesh.f;
    var vCount = Math.floor(verts.length / 3);
    var sp = new Array(vCount);
    var wp = new Array(vCount);
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

    for (var i = 0; i < vCount; i++) {
      var lx = px + verts[i * 3] * w;
      var ly = py + verts[i * 3 + 1] * h;
      var lz = pz + verts[i * 3 + 2] * d;
      if (hingeObj) {
        var hp = this._transformPointByHinge(lx, ly, lz, hingeObj);
        lx = hp.x; ly = hp.y; lz = hp.z;
      }
      var wpt = this._plateToWorld3D(state, lx, ly, lz);
      wp[i] = wpt;
      var pr = this._projectWorld(state, wpt.x, wpt.y, wpt.z);
      sp[i] = pr;
      if (pr.sx < minX) minX = pr.sx;
      if (pr.sx > maxX) maxX = pr.sx;
      if (pr.sy < minY) minY = pr.sy;
      if (pr.sy > maxY) maxY = pr.sy;
    }

    if (tagObj && tagObj.hitType && vCount > 0) {
      var midPr = sp[Math.floor(vCount / 2)] || sp[0];
      this.hitBoxes.push({ type: tagObj.hitType, uid: tagObj.uid, x1: minX, y1: minY, x2: maxX, y2: maxY, z: midPr.z });
    }

    var bodyHex = isCol ? "#FCA5A5" : (isSel ? "#BAE6FD" : baseColor);
    var toggleHex = isCol ? "#EF4444" : (isSel ? "#0284C7" : "#1E293B");
    var isFastDrag = !!(this.drag && (this.drag.type === "orbit" || this.drag.type === "pan" || this.drag.type === "move_comp" || this.drag.type === "move_rail" || this.drag.type === "move_duct"));
    var minAreaCross = isFastDrag ? 2.5 : 0.45;
    var out = [];
    for (var t = 0; t < faces.length; t += 3) {
      var i0 = faces[t], i1 = faces[t + 1], i2 = faces[t + 2];
      var s0 = sp[i0], s1 = sp[i1], s2 = sp[i2];
      if (!s0 || !s1 || !s2) continue;
      var cross = (s1.sx - s0.sx) * (s2.sy - s0.sy) - (s1.sy - s0.sy) * (s2.sx - s0.sx);
      if (Math.abs(cross) < minAreaCross) continue;

      var w0 = wp[i0], w1 = wp[i1], w2 = wp[i2];
      var e1x = w1.x - w0.x, e1y = w1.y - w0.y, e1z = w1.z - w0.z;
      var e2x = w2.x - w0.x, e2y = w2.y - w0.y, e2z = w2.z - w0.z;
      var nx = e1y * e2z - e1z * e2y;
      var ny = e1z * e2x - e1x * e2z;
      var nz = e1x * e2y - e1y * e2x;
      if (cross > 0) { nx = -nx; ny = -ny; nz = -nz; }
      var nLen = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= nLen; ny /= nLen; nz /= nLen;

      var dotL = nx * 0.30 + ny * 0.56 + nz * 0.77;
      var shade = Math.max(0.45, Math.min(1.15, 0.54 + Math.max(0, dotL) * 0.62));
      var zNormAvg = (verts[i0 * 3 + 2] + verts[i1 * 3 + 2] + verts[i2 * 3 + 2]) / 3;
      var triBase = zNormAvg > 0.84 ? toggleHex : bodyHex;
      var colHex = this._shadeHex(triBase, shade);

      out.push({
        type: "poly",
        pts: [s0, s1, s2],
        z: (s0.z + s1.z + s2.z) / 3,
        fill: colHex,
        noStroke: true,
        alpha: alpha
      });
    }
    return out;
  };

  Engine.prototype._getComponentVisualColors = function (spec) {
    var sch = (spec.manufacturer || "").toLowerCase().indexOf("schneider") >= 0;
    var vs = spec.visual_style || "";
    var ser = spec.series || "";
    var isNsxm = vs.indexOf("nsxm_") === 0 || ser.indexOf("NSXm") >= 0;
    var isCvs = (spec.catalog_source === "LVED210011EN-2024") || ser.indexOf("EasyPact CVS") >= 0;
    var isNsx = !isNsxm && !isCvs && (spec.catalog_source === "LVPED217032EN" || ser.indexOf("ComPact NSX") >= 0);
    var accent = sch ? "#3DCD58" : ((spec.manufacturer || "").toLowerCase().indexOf("abb") >= 0 ? "#EF4444" : "#06B6D4");
    var bodyMap = {
      mcb: vs === "spd_iprd" ? "#F8FAFC" : "#F1F5F9",
      rccb: "#F1F5F9",
      mccb: isCvs ? "#CBD5E1" : (isNsxm ? "#3B3E44" : (isNsx ? "#373B42" : "#2D3748")),
      acb: "#1E293B",
      contactor: "#334155",
      overload: vs === "rotary_mpcb" ? "#374151" : "#475569",
      fuse: "#CBD5E1",
      vfd: vs === "vfd_atv340" ? "#334155" : "#1E293B",
      relay_plc: vs === "siemens_s7_1500" ? "#009999" : (vs === "apc_ups" ? "#1E293B" : (vs === "timer_re17" ? "#CBD5E1" : "#334155")),
      meter: vs === "ct_din" || vs === "led_vpr_80a" ? "#F1F5F9"
        : (vs === "hmi_tp1500" ? "#475569"
          : (vs === "estop_xb4" ? "#FACC15"
            : (vs === "filter_louver" ? "#94A3B8"
              : (vs === "selector_xb4" || vs.indexOf("pilot_") === 0 ? "#1E293B" : "#1F2937")))),
      terminal: vs === "brass_bar_n" || vs === "brass_bar_pe" ? "#D97706"
        : (vs === "comb_busbar" ? "#F1F5F9"
          : (vs === "flex_conduit" ? "#EA580C"
            : (vs === "wago_lever" ? "#94A3B8"
              : ((spec.part_number || "").indexOf("PE") >= 0 ? "#22C55E" : "#94A3B8"))))
    };
    return { body: bodyMap[spec.category] || "#475569", accent: accent, isCvs: isCvs, isNsxm: isNsxm, isNsx: isNsx, isCt: vs === "ct_din", isPm2120: vs === "pm2120_led", isVpr: vs === "led_vpr_80a", isRotaryMpcb: vs === "rotary_mpcb" };
  };

  Engine.prototype._drawComponentFaceplate = function (ctx, state, comp, spec, isSelected, isColliding, dimFactor, hasRealMesh, isFastDrag) {
    // Draws Schneider stripe, badge, model part number, toggle/dial, LCD, and label on the front face in 3D
    var effZ = ROOT.State.getEffectiveCompZ(comp, spec);
    var mPlaneFc = comp.mount_plane || "plate";
    var idHinge = mPlaneFc === "outer_door"
      ? this._getOuterDoorHingeForX(state, comp.x_mm)
      : (mPlaneFc === "inner_door" ? this._getInnerDoorHinge(state) : null);
    var faceZ = hasRealMesh ? (effZ + Math.max(spec.depth_mm, spec.toggle_depth_mm || spec.depth_mm) + 1.0) : (effZ + spec.depth_mm + 0.5);
    var t0 = this._transformPointByHinge(comp.x_mm, comp.y_mm + spec.height_mm, faceZ, idHinge);
    var t1 = this._transformPointByHinge(comp.x_mm + spec.width_mm, comp.y_mm + spec.height_mm, faceZ, idHinge);
    var t2 = this._transformPointByHinge(comp.x_mm, comp.y_mm, faceZ, idHinge);
    var t3 = this._transformPointByHinge(comp.x_mm + spec.width_mm, comp.y_mm, faceZ, idHinge);
    var pTL = this._plateToWorld3D(state, t0.x, t0.y, t0.z);
    var pTR = this._plateToWorld3D(state, t1.x, t1.y, t1.z);
    var pBL = this._plateToWorld3D(state, t2.x, t2.y, t2.z);
    var pBR = this._plateToWorld3D(state, t3.x, t3.y, t3.z);

    var sTL = this._projectWorld(state, pTL.x, pTL.y, pTL.z);
    var sTR = this._projectWorld(state, pTR.x, pTR.y, pTR.z);
    var sBL = this._projectWorld(state, pBL.x, pBL.y, pBL.z);
    var sBR = this._projectWorld(state, pBR.x, pBR.y, pBR.z);

    // Check facing camera: cross product in screen coords
    var vx = sTR.sx - sTL.sx, vy = sTR.sy - sTL.sy;
    var ux = sBL.sx - sTL.sx, uy = sBL.sy - sTL.sy;
    if ((vx * uy - vy * ux) <= 0) return; // facing away

    ctx.save();
    ctx.globalAlpha = dimFactor;
    var mapPt = function (u, v) {
      return {
        x: sTL.sx + u * vx + v * ux,
        y: sTL.sy + u * vy + v * uy
      };
    };
    var quad = function (u0, v0, u1, v1, fill, stroke) {
      var a = mapPt(u0, v0), b = mapPt(u1, v0), c = mapPt(u1, v1), d = mapPt(u0, v1);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
    };

    var colors = this._getComponentVisualColors(spec);
    var boxW = Math.hypot(vx, vy);
    var boxH = Math.hypot(ux, uy);
    var dot = function (u, v, rFrac, fill, stroke) {
      var p = mapPt(u, v);
      var rad = Math.max(1.2, boxW * rFrac);
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 0.8; ctx.stroke(); }
    };
    var txtAt = function (u, v, str, color, sizePx, align) {
      var p = mapPt(u, v);
      ctx.fillStyle = color;
      ctx.font = "bold " + sizePx + "px sans-serif";
      ctx.textAlign = align || "center";
      ctx.textBaseline = "middle";
      ctx.fillText(str, p.x, p.y);
    };

    if (hasRealMesh || isFastDrag) {
      if (isSelected || isColliding) {
        quad(0, 0, 1, 1, null, isColliding ? "#EF4444" : "#38BDF8");
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
      if (isFastDrag && !hasRealMesh) {
        quad(0.03, 0.08, 0.97, 0.14, colors.accent, null);
      }
      if (hasRealMesh && boxW >= 24) {
        quad(0.06, 0.04, 0.94, 0.12, colors.accent, null);
        if (boxW >= 36) {
          txtAt(0.50, 0.08, String(spec.part_number || "").slice(0, 10), "#052E16", Math.max(6, Math.min(8.5, Math.round(boxW * 0.11))));
        }
      }
      if (boxW >= 18) {
        var cenM = mapPt(0.5, 0.88);
        var fSz = Math.max(8, Math.min(11, Math.round(boxW * 0.20)));
        ctx.font = "bold " + fSz + "px sans-serif";
        var tw = ctx.measureText(comp.tag).width + 8;
        ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
        ctx.fillRect(cenM.x - tw / 2, cenM.y - (fSz / 2 + 2), tw, fSz + 4);
        ctx.fillStyle = "#F8FAFC";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(comp.tag, cenM.x, cenM.y);
      }
      ctx.restore();
      return;
    }

    var tVs0 = spec.visual_style || "";
    var isSteppedDin = spec.category === "mcb" || spec.category === "rccb" || colors.isVpr || spec.category === "contactor" || spec.category === "overload";
    var isCustom3DTerm = tVs0 === "brass_bar_n" || tVs0 === "brass_bar_pe" || tVs0 === "comb_busbar" || tVs0 === "dist_block_linergy" || tVs0 === "wago_lever" || tVs0 === "flex_conduit";
    var borderCol = isColliding ? "#EF4444" : (isSelected ? "#38BDF8" : "#0F172A");

    if (spec.custom_image_data_url && typeof Image !== "undefined") {
      var imgC = this._customImgCache[spec.custom_image_data_url];
      if (!imgC) {
        imgC = new Image();
        imgC.onload = function () { if (this._render) this._render(); }.bind(this);
        imgC.src = spec.custom_image_data_url;
        this._customImgCache[spec.custom_image_data_url] = imgC;
      }
      if (imgC.complete && imgC.naturalWidth > 0) {
        ctx.save();
        ctx.transform(vx / imgC.naturalWidth, vy / imgC.naturalWidth, ux / imgC.naturalHeight, uy / imgC.naturalHeight, sTL.sx, sTL.sy);
        ctx.drawImage(imgC, 0, 0);
        ctx.restore();
        quad(0, 0, 1, 1, null, borderCol);
        ctx.restore();
        return;
      }
    }

    if (!isSteppedDin && !isCustom3DTerm) {
      // Crisp outer perimeter border separating adjacent breakers cleanly
      quad(0.0, 0.0, 1.0, 1.0, null, borderCol);
      // Schneider brand green header bar + compact brand badge
      quad(0.02, 0.04, 0.98, 0.13, colors.accent, null);
      if (boxW >= 24) {
        var brandShort = (spec.manufacturer || "").toLowerCase().indexOf("schneider") >= 0 ? "Schneider" : (spec.manufacturer || "CAD").slice(0, 8);
        txtAt(0.50, 0.085, boxW >= 54 ? brandShort : "SE", "#052E16", Math.max(6, Math.min(9, Math.round(boxW * 0.11))));
      }
    } else if (isSteppedDin) {
      quad(0.0, 0.20, 1.0, 0.80, null, borderCol);
    }

    if (spec.category === "mcb" || spec.category === "rccb") {
      var mPoles = Math.min(4, Math.max(1, spec.poles || 1));
      // Molded 2-tone Acti9 central escutcheon with header stripe
      quad(0.02, 0.205, 0.98, 0.27, colors.accent, null);
      if (boxW >= 22) {
        var mBrand = (spec.manufacturer || "").toLowerCase().indexOf("schneider") >= 0 ? "Schneider" : (spec.manufacturer || "SE").slice(0, 6);
        txtAt(0.50, 0.237, mBrand, "#052E16", Math.max(6, Math.min(8.5, Math.round(boxW * 0.11))));
      }
      for (var mp = 0; mp < mPoles; mp++) {
        var mu0 = mp / mPoles;
        var muMid = (mp + 0.5) / mPoles;
        var muW = 1 / mPoles;
        if (mp > 0 && boxW >= 18) quad(mu0 - 0.012, 0.205, mu0 + 0.012, 0.795, "#94A3B8", null);
        // Individual recessed toggle socket
        quad(mu0 + muW * 0.16, 0.40, mu0 + muW * 0.84, 0.60, "#0F172A", "#64748B");
        quad(mu0 + muW * 0.22, 0.44, mu0 + muW * 0.78, 0.56, "#1E293B", "#475569");
        if (boxW >= 26) {
          txtAt(muMid, 0.64, "I-ON", "#16A34A", Math.max(5.5, Math.min(7.5, Math.round(boxW * 0.08))));
        }
      }
      // Label holder clip
      quad(0.08, 0.285, 0.92, 0.335, "#F1F5F9", "#94A3B8");
      if (spec.category === "rccb") {
        quad(0.10, 0.34, 0.44, 0.388, "#F59E0B", "#78350F");
        quad(0.56, 0.34, 0.88, 0.388, "#22C55E", "#14532D");
        if (boxW >= 22) txtAt(0.27, 0.364, "T", "#0F172A", 7);
      } else {
        // VisiTrip red fault flag + VisiSafe green contact indicator
        quad(0.14, 0.34, 0.42, 0.388, "#EF4444", "#7F1D1D");
        quad(0.56, 0.34, 0.84, 0.388, "#22C55E", "#14532D");
      }
      if (boxW >= 22) {
        txtAt(0.5, 0.715, (spec.category === "rccb" ? (spec.rated_amps + "A 30mA") : ("iC60N C" + spec.rated_amps)), "#0F172A", Math.max(6.5, Math.min(9.5, Math.round(boxW * 0.15))));
      }
    } else if (spec.category === "mccb" || spec.category === "acb") {
      var vs = spec.visual_style || "";
      var ser = spec.series || "";
      var polesC = Math.min(4, Math.max(3, spec.poles || 3));
      if (colors.isNsxm) {
        var isVigiM = vs === "nsxm_vigi" || ser.indexOf("Vigi") >= 0;
        // Bright Schneider Green EverLink top & bottom terminal collars with metallic hex sockets
        quad(0.03, 0.02, 0.97, 0.15, "#16A34A", "#14532D");
        quad(0.03, 0.85, 0.97, 0.98, "#16A34A", "#14532D");
        for (var mk = 0; mk < polesC; mk++) {
          var mu = 0.08 + mk * (0.84 / polesC) + 0.05;
          quad(mu, 0.04, mu + 0.10, 0.12, "#0F172A", "#86EFAC");
          quad(mu, 0.88, mu + 0.10, 0.96, "#0F172A", "#86EFAC");
          if (boxW >= 32) {
            dot(mu + 0.05, 0.08, 0.03, "#94A3B8", null);
            dot(mu + 0.05, 0.92, 0.03, "#94A3B8", null);
          }
        }
        // Left nameplate + Right toggle & green ON flag
        quad(0.08, 0.21, 0.46, 0.56, "#1E293B", "#475569");
        quad(0.50, 0.21, 0.90, 0.56, "#111827", "#64748B");
        quad(0.56, 0.31, 0.84, 0.46, "#090D16", "#CBD5E1");
        quad(0.58, 0.23, 0.82, 0.29, "#22C55E", null);
        if (boxW >= 34) {
          txtAt(0.27, 0.31, "NSXm", "#F8FAFC", Math.max(7, Math.min(9, Math.round(boxW * 0.11))));
          txtAt(0.27, 0.44, spec.rated_amps + "A", "#4ADE80", Math.max(7, Math.min(10, Math.round(boxW * 0.12))));
        }
        if (isVigiM) {
          quad(0.08, 0.61, 0.28, 0.72, "#FACC15", "#78350F");
          quad(0.30, 0.59, 0.78, 0.81, "#22C55E", "#14532D");
          quad(0.81, 0.65, 0.91, 0.77, "#FACC15", "#0F172A");
          if (boxW >= 32) {
            txtAt(0.18, 0.665, "Vigi", "#0F172A", Math.max(6, Math.min(8, Math.round(boxW * 0.08))));
            dot(0.42, 0.70, 0.032, "#0F172A", "#DCFCE7");
            dot(0.62, 0.70, 0.032, "#0F172A", "#DCFCE7");
          }
        } else {
          quad(0.08, 0.60, 0.90, 0.79, "#1F2937", "#475569");
          if (boxW >= 30) {
            dot(0.30, 0.695, 0.035, "#0F172A", "#CBD5E1");
            dot(0.50, 0.695, 0.035, "#0F172A", "#CBD5E1");
          }
          quad(0.70, 0.65, 0.83, 0.74, "#EF4444", null);
        }
      } else if (colors.isNsx) {
        var isLcd = vs === "nsx_ml5" || ser.indexOf("5.2") >= 0 || ser.indexOf("5.3") >= 0;
        var isMl2 = vs === "nsx_ml2" || ser.indexOf("2.2") >= 0 || ser.indexOf("2.3") >= 0;
        var isVigiX = vs === "nsx_vigi" || ser.indexOf("Vigi") >= 0;
        for (var pk = 0; pk < polesC; pk++) {
          var u0 = 0.08 + pk * (0.84 / polesC) + 0.04;
          quad(u0, -0.03, u0 + 0.09, 0.03, "#D97736", null);
          quad(u0, 0.97, u0 + 0.09, 1.03, "#D97736", null);
          if (boxW >= 40) {
            dot(u0 + 0.045, 0.0, 0.018, "#0F172A", null);
            dot(u0 + 0.045, 1.0, 0.018, "#0F172A", null);
          }
        }
        if (boxW >= 36) {
          quad(0.10, 0.15, 0.90, 0.25, "#1E293B", "#475569");
          txtAt(0.50, 0.20, (spec.part_number || "NSX") + " · " + spec.rated_amps + "A", "#F8FAFC", Math.max(6, Math.min(9, Math.round(boxW * 0.095))));
        }
        // Central toggle window + green indicator + yellow trip dot
        quad(0.16, 0.28, 0.84, 0.56, "#1F242D", "#475569");
        quad(0.32, 0.34, 0.68, 0.50, "#090D16", "#CBD5E1");
        quad(0.38, 0.29, 0.62, 0.33, "#22C55E", null);
        quad(0.71, 0.44, 0.80, 0.52, "#FACC15", null);
        // Trip Unit Faceplate matching catalog photo
        if (isLcd) {
          quad(0.14, 0.59, 0.86, 0.82, "#E2E8F0", "#475569");
          quad(0.24, 0.62, 0.78, 0.74, "#A3B18A", "#334155");
          if (boxW >= 34) txtAt(0.51, 0.68, spec.rated_amps + " A", "#0F172A", Math.max(7, Math.min(11, Math.round(boxW * 0.13))));
          quad(0.18, 0.76, 0.36, 0.80, "#0F172A", null);
          quad(0.64, 0.76, 0.82, 0.80, "#0F172A", null);
        } else if (isVigiX) {
          quad(0.14, 0.59, 0.86, 0.82, "#1E293B", "#475569");
          quad(0.28, 0.61, 0.72, 0.80, "#22C55E", "#14532D");
          if (boxW >= 32) {
            dot(0.41, 0.70, 0.032, "#0F172A", "#DCFCE7");
            dot(0.59, 0.70, 0.032, "#0F172A", "#DCFCE7");
          }
          quad(0.75, 0.67, 0.84, 0.76, "#FACC15", null);
        } else if (isMl2) {
          quad(0.14, 0.59, 0.86, 0.82, "#E2E8F0", "#475569");
          quad(0.20, 0.66, 0.29, 0.75, "#334155", null);
          quad(0.34, 0.65, 0.46, 0.76, "#2563EB", "#0F172A");
          quad(0.50, 0.65, 0.62, 0.76, "#2563EB", "#0F172A");
          quad(0.66, 0.65, 0.78, 0.76, "#2563EB", "#0F172A");
        } else {
          quad(0.14, 0.59, 0.86, 0.82, "#CBD5E1", "#475569");
          quad(0.28, 0.65, 0.44, 0.76, "#0F172A", "#64748B");
          quad(0.56, 0.65, 0.72, 0.76, "#0F172A", "#64748B");
        }
      } else {
        var isCvsF = colors.isCvs;
        quad(0.14, 0.25, 0.86, 0.72, isCvsF ? "#94A3B8" : "#1E293B", "#475569");
        quad(0.32, 0.38, 0.68, 0.56, "#090D16", "#CBD5E1");
        if (isCvsF) {
          var isEts = ser.indexOf("ETS") >= 0;
          quad(0.18, 0.62, 0.54, 0.70, "#0F172A", isEts ? "#3DCD58" : "#64748B");
          for (var pk2 = 0; pk2 < polesC; pk2++) {
            var u02 = 0.08 + pk2 * (0.84 / polesC) + 0.04;
            quad(u02, -0.03, u02 + 0.09, 0.03, "#D97736", null);
            quad(u02, 0.97, u02 + 0.09, 1.03, "#D97736", null);
          }
          if (boxW >= 36) {
            quad(0.10, 0.15, 0.90, 0.24, "#E2E8F0", "#64748B");
            txtAt(0.50, 0.195, (spec.part_number || "CVS") + " · " + spec.rated_amps + "A", "#0F172A", Math.max(6, Math.min(9, Math.round(boxW * 0.095))));
          }
        }
        quad(0.64, 0.62, 0.78, 0.70, "#EF4444", null);
      }
    } else if (spec.category === "vfd") {
      quad(0.14, 0.18, 0.86, 0.44, "#020617", "#475569");
      quad(0.22, 0.23, 0.78, 0.37, "#450A0A", "#EF4444");
      if (boxW >= 32) txtAt(0.5, 0.30, "50.0 Hz", "#EF4444", Math.max(7, Math.min(11, Math.round(boxW * 0.14))));
      for (var hv = 0; hv < 4; hv++) quad(0.18, 0.62 + hv * 0.05, 0.82, 0.64 + hv * 0.05, "#475569", null);
    } else if (spec.category === "meter") {
      if (colors.isCt) {
        quad(0.06, 0.03, 0.94, 0.22, "#CBD5E1", "#64748B");
        if (boxW >= 22) {
          dot(0.28, 0.125, 0.05, "#475569", "#0F172A");
          dot(0.72, 0.125, 0.05, "#475569", "#0F172A");
        }
        dot(0.50, 0.50, 0.24, "#0F172A", "#94A3B8");
        dot(0.50, 0.50, 0.16, "#1E293B", null);
        if (boxW >= 28) txtAt(0.50, 0.77, "CT " + spec.rated_amps + "/5", "#0F172A", Math.max(6, Math.min(9, Math.round(boxW * 0.16))));
      } else if (colors.isPm2120) {
        quad(0.10, 0.17, 0.90, 0.66, "#090D16", "#475569");
        if (boxW >= 32) {
          txtAt(0.56, 0.27, "400", "#EF4444", Math.max(7, Math.min(11, Math.round(boxW * 0.14))));
          txtAt(0.56, 0.42, "100", "#EF4444", Math.max(7, Math.min(11, Math.round(boxW * 0.14))));
          txtAt(0.56, 0.56, "50.0", "#EF4444", Math.max(7, Math.min(11, Math.round(boxW * 0.14))));
        }
        quad(0.16, 0.70, 0.84, 0.74, "#3DCD58", null);
        if (boxW >= 28) {
          dot(0.30, 0.80, 0.035, "#94A3B8", null);
          dot(0.50, 0.80, 0.035, "#94A3B8", null);
          dot(0.70, 0.80, 0.035, "#94A3B8", null);
        }
      } else if (colors.isVpr) {
        // Digital Dual-LED Volt/Amp Protector Relay (230V Red / 80.0A Green) on raised hood (0.20..0.80)
        quad(0.03, 0.205, 0.97, 0.255, "#EF4444", null);
        if (boxW >= 22) txtAt(0.50, 0.23, "VPR 80A", "#FFFFFF", Math.max(6, Math.min(8, Math.round(boxW * 0.11))));
        quad(0.12, 0.275, 0.88, 0.455, "#090D16", "#334155");
        quad(0.12, 0.475, 0.88, 0.655, "#090D16", "#334155");
        if (boxW >= 24) {
          txtAt(0.50, 0.365, "230", "#EF4444", Math.max(8, Math.min(13, Math.round(boxW * 0.28))));
          txtAt(0.50, 0.565, "80.0", "#22C55E", Math.max(8, Math.min(13, Math.round(boxW * 0.24))));
        }
        dot(0.24, 0.69, 0.038, "#EF4444", null);
        dot(0.50, 0.69, 0.038, "#22C55E", null);
        dot(0.76, 0.69, 0.038, "#F59E0B", null);
        quad(0.14, 0.725, 0.86, 0.785, "#334155", "#64748B");
      } else if (tVs0 === "hmi_tp1500") {
        quad(0.06, 0.08, 0.94, 0.92, "#0284C7", "#0F172A");
        quad(0.10, 0.14, 0.90, 0.78, "#0369A1", "#38BDF8");
        if (boxW >= 40) {
          txtAt(0.50, 0.42, "TP1500 Comfort", "#FFFFFF", Math.max(8, Math.min(13, Math.round(boxW * 0.08))));
          txtAt(0.50, 0.56, "Pall Ultra 60 UF HMI", "#BAE6FD", Math.max(6, Math.min(10, Math.round(boxW * 0.06))));
        }
      } else if (tVs0 === "estop_xb4") {
        quad(0.05, 0.05, 0.95, 0.95, "#FACC15", "#CA8A04");
        dot(0.50, 0.50, 0.34, "#EF4444", "#7F1D1D");
      } else if (tVs0 === "selector_xb4") {
        dot(0.50, 0.50, 0.38, "#0F172A", "#64748B");
        quad(0.42, 0.20, 0.58, 0.80, "#E2E8F0", "#0F172A");
      } else if (tVs0.indexOf("pilot_") === 0) {
        var pCol = tVs0 === "pilot_green" ? "#22C55E" : (tVs0 === "pilot_red" ? "#EF4444" : (tVs0 === "pilot_yellow" ? "#EAB308" : "#3B82F6"));
        dot(0.50, 0.50, 0.36, pCol, "#0F172A");
      } else if (tVs0 === "filter_louver") {
        quad(0.05, 0.05, 0.95, 0.95, "#CBD5E1", "#475569");
        for (var sl = 0.14; sl <= 0.84; sl += 0.10) {
          quad(0.12, sl, 0.88, sl + 0.04, "#475569", null);
        }
      } else {
        quad(0.14, 0.18, 0.86, 0.62, "#0EA5E9", "#7DD3FC");
        if (boxW >= 32) txtAt(0.5, 0.39, "400 V", "#082F49", Math.max(8, Math.min(12, Math.round(boxW * 0.15))));
      }
    } else if (tVs0 === "vfd_atv340") {
      var vHdrCol = (spec.rated_amps >= 55) ? "#16A34A" : "#0284C7";
      quad(0.04, 0.04, 0.96, 0.20, vHdrCol, "#0F172A");
      quad(0.28, 0.07, 0.72, 0.17, "#0F172A", "#94A3B8");
      quad(0.12, 0.24, 0.88, 0.68, "#1E293B", "#475569");
      if (boxW >= 24) {
        txtAt(0.50, 0.40, "ATV340", "#FFFFFF", Math.max(7, Math.min(11, Math.round(boxW * 0.18))));
        txtAt(0.50, 0.52, (spec.rated_amps >= 55 ? "30 kW" : "22 kW"), "#4ADE80", Math.max(6, Math.min(9, Math.round(boxW * 0.14))));
      }
    } else if (spec.category === "fuse") {
      quad(0.16, 0.24, 0.84, 0.74, "#475569", "#94A3B8");
      quad(0.24, 0.42, 0.76, 0.56, "#F59E0B", null);
    } else if (colors.isRotaryMpcb) {
      // Rotary Motor Protection Circuit Breaker (GV2ME / MS132) on raised hood (0.20..0.80)
      quad(0.02, 0.205, 0.98, 0.255, colors.accent, null);
      if (boxW >= 24) {
        var rBrand = (spec.manufacturer || "").toLowerCase().indexOf("schneider") >= 0 ? "Schneider" : (spec.manufacturer || "ABB").slice(0, 6);
        txtAt(0.50, 0.23, rBrand, "#052E16", Math.max(6, Math.min(8, Math.round(boxW * 0.10))));
      }
      quad(0.14, 0.30, 0.86, 0.68, "#1F2937", "#64748B");
      dot(0.50, 0.49, 0.25, "#0F172A", "#94A3B8");
      quad(0.42, 0.34, 0.58, 0.64, "#334155", "#E2E8F0");
      if (boxW >= 26) txtAt(0.50, 0.74, (spec.part_number || "GV2ME").slice(0, 8), "#E2E8F0", Math.max(6, Math.min(8.5, Math.round(boxW * 0.12))));
    } else if (spec.category === "terminal") {
      if (!isCustom3DTerm) {
        quad(0.16, 0.25, 0.84, 0.75, "#475569", "#94A3B8");
      }
    } else if (spec.category === "contactor" || spec.category === "overload") {
      // TeSys Deca central armature flag + rating badge + protective window on raised hood (0.20..0.80)
      quad(0.02, 0.205, 0.98, 0.255, colors.accent, null);
      if (boxW >= 24) {
        var cBrand = (spec.manufacturer || "").toLowerCase().indexOf("schneider") >= 0 ? "Schneider" : (spec.manufacturer || "SE").slice(0, 6);
        txtAt(0.50, 0.23, cBrand, "#052E16", Math.max(6, Math.min(8, Math.round(boxW * 0.10))));
      }
      quad(0.12, 0.27, 0.88, 0.74, "#0F172A", "#64748B");
      quad(0.24, 0.34, 0.76, 0.56, "#1E293B", "#94A3B8");
      quad(0.36, 0.39, 0.64, 0.50, "#3DCD58", "#052E16");
      if (boxW >= 26) txtAt(0.5, 0.65, (spec.part_number || "LC1D").slice(0, 8), "#E2E8F0", Math.max(6, Math.min(8.5, Math.round(boxW * 0.11))));
    } else if (spec.category === "relay_plc") {
      if (tVs0 === "siemens_s7_1500") {
        quad(0.03, 0.08, 0.16, 0.90, "#1E293B", "#0F172A");
        quad(0.18, 0.08, 0.97, 0.90, "#334155", "#0F172A");
        for (var modX = 0.24; modX < 0.94; modX += 0.065) {
          quad(modX, 0.12, modX + 0.005, 0.86, "#0F172A", null);
        }
        dot(0.09, 0.22, 0.025, "#22C55E", null);
        if (boxW >= 40) txtAt(0.56, 0.46, "SIEMENS SIMATIC S7-1500", "#FFFFFF", Math.max(7, Math.min(11, Math.round(boxW * 0.05))));
      } else if (tVs0 === "apc_ups") {
        quad(0.14, 0.20, 0.86, 0.78, "#0F172A", "#334155");
        dot(0.50, 0.35, 0.09, "#22C55E", null);
        if (boxW >= 28) txtAt(0.50, 0.56, "APC 850VA", "#38BDF8", Math.max(6, Math.min(9, Math.round(boxW * 0.15))));
      } else if (tVs0 === "timer_re17") {
        dot(0.50, 0.36, 0.26, "#FACC15", "#0F172A");
        dot(0.50, 0.62, 0.26, "#F8FAFC", "#0F172A");
      } else {
        quad(0.14, 0.26, 0.86, 0.40, "#0F172A", null);
        quad(0.20, 0.30, 0.32, 0.36, "#3DCD58", null);
        quad(0.40, 0.30, 0.52, 0.36, "#F59E0B", null);
        if (boxW >= 32) txtAt(0.5, 0.56, spec.part_number.slice(0, 9), "#E2E8F0", Math.max(6, Math.min(9, Math.round(boxW * 0.10))));
      }
    }

    if (isSelected || isColliding) {
      quad(0, 0, 1, 1, null, isColliding ? "#EF4444" : "#38BDF8");
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }

    if (boxW >= 16) {
      var cen = mapPt(0.5, 0.865);
      var tagFont = Math.max(7, Math.min(11, Math.round(boxW * 0.19)));
      ctx.font = "bold " + tagFont + "px sans-serif";
      var tagW = ctx.measureText(comp.tag).width + 8;
      ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
      ctx.fillRect(cen.x - tagW / 2, cen.y - (tagFont * 0.55 + 2), tagW, tagFont * 1.1 + 4);
      ctx.strokeStyle = isColliding ? "#EF4444" : (isSelected ? "#38BDF8" : "#475569");
      ctx.lineWidth = 0.8;
      ctx.strokeRect(cen.x - tagW / 2, cen.y - (tagFont * 0.55 + 2), tagW, tagFont * 1.1 + 4);
      ctx.fillStyle = "#F8FAFC";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(comp.tag, cen.x, cen.y);

      if (boxW >= 24 && boxH >= 38 && spec.category !== "mccb" && spec.category !== "acb") {
        var modP = mapPt(0.5, 0.755);
        var modStr = String(spec.part_number || "").slice(0, 11);
        ctx.fillStyle = (spec.category === "mcb" || spec.category === "rccb" || spec.category === "fuse" || colors.isCt) ? "#1E293B" : "#CBD5E1";
        ctx.font = "bold " + Math.max(6, Math.min(8, Math.round(boxW * 0.12))) + "px Consolas,monospace";
        ctx.fillText(modStr, modP.x, modP.y);
      }

      if (boxW >= 62 && boxH >= 48) {
        var dimP = mapPt(0.5, 0.955);
        ctx.fillStyle = colors.isCvs ? "#1E293B" : "#CBD5E1";
        ctx.font = "bold 8.5px Consolas,monospace";
        ctx.fillText(spec.width_mm + "×" + spec.height_mm + " mm", dimP.x, dimP.y);
      }
    }
    ctx.restore();
  };

  Engine.prototype._drawDeadfrontCutoutHandleOnly = function (ctx, state, comp, spec, isSel, isCol, dimFactor, innerZ) {
    // Draws ONLY the toggle/handle cutout aperture bezel, ON/OFF/TRIP micro-flag, and engraved tag on the closed solid deadfront door
    var cat = spec.category;
    var isMod = (cat === "mcb" || cat === "rccb");
    var isRotary = (spec.visual_style || "") === "rotary_mpcb";
    var cx, cw, cy, ch;
    if (isMod) {
      cx = comp.x_mm + 1.5; cw = Math.max(13, spec.width_mm - 3);
      cy = comp.y_mm + spec.height_mm * 0.34; ch = Math.max(18, spec.height_mm * 0.30);
    } else if (isRotary) {
      cx = comp.x_mm + spec.width_mm * 0.18; cw = Math.max(20, spec.width_mm * 0.64);
      cy = comp.y_mm + spec.height_mm * 0.31; ch = Math.max(22, spec.height_mm * 0.38);
    } else if (cat === "mccb" || cat === "acb") {
      cx = comp.x_mm + spec.width_mm * 0.22; cw = Math.max(22, spec.width_mm * 0.56);
      cy = comp.y_mm + spec.height_mm * 0.31; ch = Math.max(24, spec.height_mm * 0.28);
    } else {
      cx = comp.x_mm + spec.width_mm * 0.24; cw = Math.max(18, spec.width_mm * 0.52);
      cy = comp.y_mm + spec.height_mm * 0.36; ch = Math.max(18, spec.height_mm * 0.26);
    }
    var cz = innerZ + 3.4;
    var proj = function (x, y) {
      var wpt = this._plateToWorld3D(state, x, y, cz);
      return this._projectWorld(state, wpt.x, wpt.y, wpt.z);
    }.bind(this);
    var pTL = proj(cx, cy + ch), pTR = proj(cx + cw, cy + ch);
    var pBL = proj(cx, cy), pBR = proj(cx + cw, cy);
    var vx = pTR.sx - pTL.sx, vy = pTR.sy - pTL.sy;
    var ux = pBL.sx - pTL.sx, uy = pBL.sy - pTL.sy;
    if ((vx * uy - vy * ux) <= 0) return;
    var boxW = Math.hypot(vx, vy);

    ctx.save();
    ctx.globalAlpha = dimFactor;
    // Recessed dark handle-only aperture
    ctx.beginPath();
    ctx.moveTo(pTL.sx, pTL.sy); ctx.lineTo(pTR.sx, pTR.sy); ctx.lineTo(pBR.sx, pBR.sy); ctx.lineTo(pBL.sx, pBL.sy);
    ctx.closePath();
    ctx.fillStyle = "#0B1220";
    ctx.fill();
    ctx.strokeStyle = isCol ? "#EF4444" : (isSel ? "#38BDF8" : "#475569");
    ctx.lineWidth = isCol || isSel ? 2.0 : 1.2;
    ctx.stroke();

    // Small VisiSafe green / trip indicator inside the cutout bezel only
    var mPt = function (u, v) { return { x: pTL.sx + u * vx + v * ux, y: pTL.sy + u * vy + v * uy }; };
    if (isMod) {
      var g0 = mPt(0.54, 0.10), g1 = mPt(0.84, 0.10), g2 = mPt(0.84, 0.24), g3 = mPt(0.54, 0.24);
      ctx.beginPath(); ctx.moveTo(g0.x, g0.y); ctx.lineTo(g1.x, g1.y); ctx.lineTo(g2.x, g2.y); ctx.lineTo(g3.x, g3.y); ctx.closePath();
      ctx.fillStyle = "#22C55E"; ctx.fill();
    } else if (cat === "mccb" || cat === "acb") {
      var m0 = mPt(0.32, 0.10), m1 = mPt(0.68, 0.10), m2 = mPt(0.68, 0.24), m3 = mPt(0.32, 0.24);
      ctx.beginPath(); ctx.moveTo(m0.x, m0.y); ctx.lineTo(m1.x, m1.y); ctx.lineTo(m2.x, m2.y); ctx.lineTo(m3.x, m3.y); ctx.closePath();
      ctx.fillStyle = "#22C55E"; ctx.fill();
      var trC = mPt(0.84, 0.72);
      ctx.beginPath(); ctx.arc(trC.x, trC.y, Math.max(1.8, boxW * 0.06), 0, Math.PI * 2);
      ctx.fillStyle = "#FACC15"; ctx.fill();
    }

    // Compact engraved tag nameplate cleanly mounted below the slot on the deadfront door
    if (boxW >= 12) {
      var lblP = proj(cx + cw * 0.5, cy - 8);
      var fSz = Math.max(7, Math.min(9.5, Math.round(boxW * 0.18)));
      ctx.font = "bold " + fSz + "px Consolas,monospace";
      var tw = ctx.measureText(comp.tag).width + 6;
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.fillRect(lblP.sx - tw / 2, lblP.sy - fSz * 0.6, tw, fSz * 1.2 + 2);
      ctx.fillStyle = "#F8FAFC";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(comp.tag, lblP.sx, lblP.sy);
    }
    ctx.restore();
  };

  Engine.prototype._drawExtrudedToggle3D = function (ctx, state, comp, spec, dimFactor, hingeObj, handleOnly) {
    // Draws realistic 3D extruded toggle collar, angled dolly handle, DIN clip / plate mounting bolts, and lugs
    var cat = spec.category;
    var effZ = ROOT.State.getEffectiveCompZ(comp, spec);
    var mMode = ROOT.State.getEffectiveMountMode ? ROOT.State.getEffectiveMountMode(comp, spec) : (spec.din_rail ? "din" : "plate_direct");
    var innerDoorFrontZ = (ROOT.State.getInnerDoorZ ? ROOT.State.getInnerDoorZ(state.enclosure) : 495) + 3.0;
    var allT = [];

    // Plate direct mounting hex bolts (4 corners) vs DIN rail rear release latch clip (hidden behind closed deadfront)
    if (!handleOnly) {
      if (mMode === "plate_direct" && (comp.mount_plane || "plate") === "plate") {
        var bx = Math.min(10, Math.max(4, spec.width_mm * 0.14));
        var by = Math.min(12, Math.max(5, spec.height_mm * 0.10));
        var boltPts = [
          [comp.x_mm + bx, comp.y_mm + by],
          [comp.x_mm + spec.width_mm - bx, comp.y_mm + by],
          [comp.x_mm + bx, comp.y_mm + spec.height_mm - by],
          [comp.x_mm + spec.width_mm - bx, comp.y_mm + spec.height_mm - by]
        ];
        for (var bi = 0; bi < boltPts.length; bi++) {
          allT = allT.concat(this._buildBoxFaces3D(state, boltPts[bi][0] - 2.5, boltPts[bi][1] - 2.5, effZ + spec.depth_mm, 5, 5, 3, "#94A3B8", "#1E293B", dimFactor, null, hingeObj));
        }
      } else if (mMode === "din" && (comp.mount_plane || "plate") === "plate") {
        // Bottom white/grey DIN release clip tab + top hook resting cleanly onto TS35 rail
        var clipW = Math.min(14, Math.max(8, spec.width_mm * 0.25));
        allT = allT.concat(this._buildBoxFaces3D(state, comp.x_mm + (spec.width_mm - clipW) * 0.5, comp.y_mm - 5, effZ - 4, clipW, 7, 10, "#CBD5E1", "#334155", dimFactor, null, hingeObj));
      }
    }

    if (cat === "overload" && (spec.visual_style || "") === "rotary_mpcb") {
      // 3D Octagonal Rotary Dial Collar + Vertical Ergonomic Selector Lever (GV2ME / MS132)
      var tzRot = handleOnly ? Math.max(effZ + spec.depth_mm, innerDoorFrontZ) : (effZ + spec.depth_mm);
      var dialD = Math.min(spec.width_mm, spec.height_mm) * 0.42;
      var dialX = comp.x_mm + (spec.width_mm - dialD) * 0.5;
      var dialY = comp.y_mm + spec.height_mm * 0.51 - dialD * 0.5;
      allT = allT.concat(this._buildBoxFaces3D(state, dialX, dialY, tzRot, dialD, dialD, 6, "#1F2937", "#64748B", dimFactor, null, hingeObj));
      var knobW = dialD * 0.36;
      allT = allT.concat(this._buildBoxFaces3D(state, comp.x_mm + (spec.width_mm - knobW) * 0.5, dialY + dialD * 0.08, tzRot + 6, knobW, dialD * 0.84, 8, "#0F172A", "#E2E8F0", dimFactor, null, hingeObj));
    } else if (cat === "mcb" || cat === "rccb") {
      // Per-pole individual 3D toggle levers + common handle tie-bar (1P..4P)
      var pToggle = Math.min(4, Math.max(1, spec.poles || 1));
      var protrudeM = Math.max(11, Math.min(20, (spec.toggle_depth_mm || (spec.depth_mm + 16)) - spec.depth_mm));
      var tzM = handleOnly ? Math.max(effZ + spec.depth_mm, innerDoorFrontZ) : (effZ + spec.depth_mm);
      var tyM = comp.y_mm + spec.height_mm * 0.47;
      var thM = spec.height_mm * 0.095;
      for (var tp = 0; tp < pToggle; tp++) {
        var pw = spec.width_mm / pToggle;
        var twM = pw * 0.58;
        var txM = comp.x_mm + tp * pw + (pw - twM) * 0.5;
        allT = allT.concat(this._buildBoxFaces3D(state, txM, tyM, tzM, twM, thM, protrudeM * 0.72, "#1E293B", "#475569", dimFactor, null, hingeObj));
        allT = allT.concat(this._buildBoxFaces3D(state, txM - twM * 0.08, tyM + thM * 0.14, tzM + protrudeM * 0.65, twM * 1.16, thM * 1.25, protrudeM * 0.35, "#090D16", "#64748B", dimFactor, null, hingeObj));
      }
      if (pToggle >= 2) {
        var barX0 = comp.x_mm + (spec.width_mm / pToggle) * 0.25;
        var barW = spec.width_mm - (spec.width_mm / pToggle) * 0.50;
        allT = allT.concat(this._buildBoxFaces3D(state, barX0, tyM + thM * 0.28, tzM + protrudeM * 0.72, barW, thM * 0.85, protrudeM * 0.28, "#090D16", "#94A3B8", dimFactor, null, hingeObj));
      }
    } else if (cat !== "mccb" && cat !== "acb" && cat !== "contactor") {
      if (allT.length === 0) return;
    } else {
      var protrude = Math.max(10, Math.min(58, (spec.toggle_depth_mm || (spec.depth_mm + 18)) - spec.depth_mm));
      var tw = spec.width_mm * 0.34;
      var th = spec.height_mm * 0.09;
      var tx = comp.x_mm + (spec.width_mm - tw) * 0.5;
      var ty = comp.y_mm + (cat === "contactor" ? spec.height_mm * 0.44 : spec.height_mm * 0.47);
      var tz = handleOnly ? Math.max(effZ + spec.depth_mm, innerDoorFrontZ) : (effZ + spec.depth_mm);
      var handleLen = handleOnly ? Math.min(protrude, 24) : protrude;

      // Escutcheon stepped bezel + angled lever shaft + ergonomic paddle cap
      if ((cat === "mccb" || cat === "acb") && !handleOnly) {
        allT = allT.concat(this._buildBoxFaces3D(state, tx - tw * 0.16, ty - th * 0.45, tz, tw * 1.32, th * 1.9, handleLen * 0.28, "#1F2937", "#475569", dimFactor, null, hingeObj));
      }
      allT = allT.concat(this._buildBoxFaces3D(state, tx, ty, tz, tw, th, handleLen * 0.76, "#1E293B", "#475569", dimFactor, null, hingeObj));
      allT = allT.concat(this._buildBoxFaces3D(state, tx - tw * 0.08, ty + th * 0.15, tz + handleLen * 0.68, tw * 1.16, th * 1.25, handleLen * 0.32, "#090D16", "#64748B", dimFactor, null, hingeObj));
      // Copper/brass terminal lugs protruding top & bottom on MCCB (ONLY when deadfront door is open/transparent)
      if (!handleOnly && (cat === "mccb" || cat === "acb")) {
        var lugPoles = Math.min(4, Math.max(3, spec.poles || 3));
        var lugW = Math.max(8, (spec.width_mm * 0.72) / lugPoles * 0.55);
        for (var li = 0; li < lugPoles; li++) {
          var lx = comp.x_mm + spec.width_mm * (0.12 + li * (0.76 / lugPoles));
          allT = allT.concat(this._buildBoxFaces3D(state, lx, comp.y_mm + spec.height_mm - 3, effZ + spec.depth_mm * 0.32, lugW, 8, 12, "#D97736", "#78350F", dimFactor, null, hingeObj));
          allT = allT.concat(this._buildBoxFaces3D(state, lx, comp.y_mm - 5, effZ + spec.depth_mm * 0.32, lugW, 8, 12, "#D97736", "#78350F", dimFactor, null, hingeObj));
        }
      }
    }

    if (allT.length === 0) return;
    allT.sort(function (a, b) { return a.z - b.z; });
    ctx.save();
    ctx.globalAlpha = dimFactor;
    for (var i = 0; i < allT.length; i++) {
      var pr = allT[i];
      ctx.beginPath();
      ctx.moveTo(pr.pts[0].sx, pr.pts[0].sy);
      for (var k = 1; k < pr.pts.length; k++) ctx.lineTo(pr.pts[k].sx, pr.pts[k].sy);
      ctx.closePath();
      ctx.fillStyle = pr.fill;
      ctx.fill();
      ctx.strokeStyle = pr.stroke;
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
    ctx.restore();
  };

  Engine.prototype._getCompTerminals = function (spec) {
    var poles = spec ? (spec.poles || 1) : 1;
    if (poles >= 4) return ["LINE-P1", "LINE-P2", "LINE-P3", "LINE-P4", "LOAD-P1", "LOAD-P2", "LOAD-P3", "LOAD-P4"];
    if (poles === 3) return ["LINE-P1", "LINE-P2", "LINE-P3", "LOAD-P1", "LOAD-P2", "LOAD-P3"];
    if (poles === 2) return ["LINE-P1", "LINE-P2", "LOAD-P1", "LOAD-P2"];
    return ["LINE", "LOAD"];
  };

  Engine.prototype._render3D = function (state, collisions) {
    var ctx = this.ctx;
    var prims = [];
    var enc = state.enclosure;
    var pl = state.plate;
    var trace = state.traceResult;

    var ef = this._getEncFaces(state);
    var innerHinge = this._getInnerDoorHinge(state);
    var outerHinge = this._getOuterDoorHinge(state);

    // 0. Enclosure Box (per-side selectable Solid RAL-7035 Steel vs X-Ray Transparent, exact 1:1 exterior depth ed mm)
    if (state.layers.enclosure) {
      var ew = enc.width_mm, eh = enc.height_mm, ed = enc.depth_mm;
      // Back wall (z = -18..-12, leaving realistic 10mm rear stud clearance behind mounting plate z=-2)
      prims = prims.concat(this._buildBoxFaces3DGrid(
        state, -pl.offset_x_mm, -pl.offset_y_mm, -18, ew, eh, 6,
        ef.back_solid ? "#94A3B8" : "#334155", "#475569",
        ef.back_solid ? 1 : 0.14, 5, null, 1,
        (ef.back_solid && Math.abs(this.cam.yawDeg) > 95) ? { zBias: 180 } : null
      ));
      // Left steel wall (-12 .. ed-30)
      prims = prims.concat(this._buildBoxFaces3DGrid(
        state, -pl.offset_x_mm, -pl.offset_y_mm, -12, 12, eh, Math.max(40, ed - 18),
        ef.left_solid ? "#C2CBD6" : "#475569", ef.left_solid ? "#475569" : "#64748B",
        ef.left_solid ? 1 : 0.12, ef.left_solid ? 5 : 1, null, ef.left_solid ? 4 : 1,
        (ef.left_solid && this.cam.yawDeg > 4) ? { zBias: 160 } : null
      ));
      // Right steel wall (-12 .. ed-30)
      prims = prims.concat(this._buildBoxFaces3DGrid(
        state, ew - pl.offset_x_mm - 12, -pl.offset_y_mm, -12, 12, eh, Math.max(40, ed - 18),
        ef.right_solid ? "#C2CBD6" : "#475569", ef.right_solid ? "#475569" : "#64748B",
        ef.right_solid ? 1 : 0.12, ef.right_solid ? 5 : 1, null, ef.right_solid ? 4 : 1,
        (ef.right_solid && this.cam.yawDeg < -4) ? { zBias: 160 } : null
      ));
      // Top roof panel
      prims = prims.concat(this._buildBoxFaces3DGrid(
        state, -pl.offset_x_mm, eh - pl.offset_y_mm - 12, -12, ew, 12, Math.max(40, ed - 18),
        ef.top_solid ? "#CBD5E1" : "#64748B",
        ef.top_solid ? "#475569" : "#94A3B8",
        ef.top_solid ? 1 : 0.12, 1, null, ef.top_solid ? 4 : 1,
        (ef.top_solid && this.cam.pitchDeg > 4) ? { zBias: 140 } : null
      ));
      // Bottom floor + dark plinth base (100mm for floor-standing multi-bay)
      var plinthH = enc.plinth_mm ? Math.min(100, enc.plinth_mm) : (ef.bottom_solid ? 24 : 10);
      prims = prims.concat(this._buildBoxFaces3D(
        state, -pl.offset_x_mm, -pl.offset_y_mm - (enc.plinth_mm ? Math.max(0, plinthH - 24) : 0), -12, ew, plinthH, Math.max(40, ed - 18),
        ef.bottom_solid || enc.plinth_mm ? "#1E293B" : "#475569",
        ef.bottom_solid || enc.plinth_mm ? "#475569" : "#64748B",
        ef.bottom_solid || enc.plinth_mm ? 1 : 0.16, null
      ));
      // Coupled Multi-Bay Vertical Dividers (e.g. Bay 1: 600mm | Bay 2: 1200mm | Bay 3: 800mm)
      if (Array.isArray(enc.bays) && enc.bays.length > 1) {
        var bayAccX = -pl.offset_x_mm;
        for (var bi3 = 0; bi3 < enc.bays.length - 1; bi3++) {
          bayAccX += enc.bays[bi3];
          prims = prims.concat(this._buildBoxFaces3DGrid(
            state, bayAccX - 5, -pl.offset_y_mm, -12, 10, eh, Math.max(40, ed - 18),
            "#64748B", "#334155", ef.left_solid ? 0.92 : 0.28, 4, null, 1, null
          ));
        }
      }
    }

    // 1. Galvanized Steel Mounting Plate (per-bay when multi-bay, subdivided X×Y grid + zBias)
    if (state.layers.plate) {
      var plateBias = Math.abs(this.cam.yawDeg) < 88 ? -160 : 120;
      if (Array.isArray(enc.bays) && enc.bays.length > 1) {
        var bPxAcc = 0;
        for (var bpi = 0; bpi < enc.bays.length; bpi++) {
          var bayEncW = enc.bays[bpi];
          var bLeft = (bpi === 0) ? 0 : (bPxAcc - pl.offset_x_mm + 12);
          var bRight = (bpi === enc.bays.length - 1) ? pl.width_mm : (bPxAcc + bayEncW - pl.offset_x_mm - 12);
          var bSpanW = Math.max(80, bRight - bLeft);
          var bCols = Math.max(2, Math.round(bSpanW / 240));
          var bRows = 8;
          var cwB = bSpanW / bCols, chB = pl.height_mm / bRows;
          for (var bci = 0; bci < bCols; bci++) {
            for (var bri = 0; bri < bRows; bri++) {
              prims = prims.concat(this._buildBoxFaces3D(
                state, bLeft + bci * cwB, bri * chB, -2, cwB, chB, 4,
                "#94A3B8", "#64748B", 1, { noSeamStroke: true, zBias: plateBias }
              ));
            }
          }
          bPxAcc += bayEncW;
        }
      } else {
        var pCols = 6, pRows = 8;
        var pwCell = pl.width_mm / pCols;
        var phCell = pl.height_mm / pRows;
        for (var pci = 0; pci < pCols; pci++) {
          for (var pri = 0; pri < pRows; pri++) {
            prims = prims.concat(this._buildBoxFaces3D(
              state, pci * pwCell, pri * phCell, -2, pwCell, phCell, 4,
              "#94A3B8", "#64748B", 1, { noSeamStroke: true, zBias: plateBias }
            ));
          }
        }
      }
    }

    // 2. Realistic Industrial Slotted TS35 Omega DIN Rails (3-step profile + punched oblong slots + M5 bolts + EW35 clamps)
    if (state.layers.rails) {
      var isDragRailMove = !!(this.drag && (this.drag.type === "orbit" || this.drag.type === "pan" || this.drag.type === "move_comp" || this.drag.type === "move_rail" || this.drag.type === "move_duct")) || (Date.now() < this._wheelUntil);
      for (var r = 0; r < state.rails.length; r++) {
        var rl = state.rails[r];
        var isSelR = state.selection && state.selection.type === "rail" && state.selection.uid === rl.id;
        var rLen = Math.max(40, rl.x_end_mm - rl.x_start_mm);
        var flangeCol = isSelR ? "#0284C7" : "#94A3B8";
        var hatCol = isSelR ? "#38BDF8" : "#CBD5E1";
        var edgeCol = isSelR ? "#E0F2FE" : "#475569";
        // Top & Bottom mounting flanges (5mm lips at back z=2..4.5)
        prims = prims.concat(this._buildBoxFaces3D(state, rl.x_start_mm, rl.y_mm + 12.5, 2, rLen, 5, 2.5, flangeCol, edgeCol, 1, { hitType: "rail", uid: rl.id }));
        prims = prims.concat(this._buildBoxFaces3D(state, rl.x_start_mm, rl.y_mm - 17.5, 2, rLen, 5, 2.5, flangeCol, edgeCol, 1, { hitType: "rail", uid: rl.id }));
        // Raised central Omega Hat bridge (25mm tall, z=4..11.5)
        prims = prims.concat(this._buildBoxFaces3D(state, rl.x_start_mm, rl.y_mm - 12.5, 4, rLen, 25, 7.5, hatCol, edgeCol, 1, { hitType: "rail", uid: rl.id }));

        // Slotted oblong punch cutouts (14x6 mm at 25mm pitch) & M5 mounting bolts along spine (sorted before breakers!)
        if (!isDragRailMove) {
          var firstSlotX = rl.x_start_mm + 14;
          var lastSlotX = rl.x_end_mm - 28;
          var totalSlots = Math.floor((lastSlotX - firstSlotX) / 25) + 1;
          var midIdx = Math.floor(totalSlots / 2);
          var sIdx = 0;
          for (var sxMm = firstSlotX; sxMm <= lastSlotX; sxMm += 25) {
            var sp0 = this._plateToWorld3D(state, sxMm, rl.y_mm - 3.2, 11.7);
            var sp1 = this._plateToWorld3D(state, sxMm + 14, rl.y_mm - 3.2, 11.7);
            var sp2 = this._plateToWorld3D(state, sxMm + 14, rl.y_mm + 3.2, 11.7);
            var sp3 = this._plateToWorld3D(state, sxMm, rl.y_mm + 3.2, 11.7);
            var sq = [
              this._projectWorld(state, sp0.x, sp0.y, sp0.z),
              this._projectWorld(state, sp1.x, sp1.y, sp1.z),
              this._projectWorld(state, sp2.x, sp2.y, sp2.z),
              this._projectWorld(state, sp3.x, sp3.y, sp3.z)
            ];
            prims.push({ pts: sq, z: (sq[0].z + sq[2].z) * 0.5 + 0.3, fill: "#1E293B", stroke: "#475569", alpha: 1, lineWidth: 0.75, hitType: "rail", uid: rl.id });

            // M5 Steel Mounting Bolt + Washer at left, center, and right slots
            if (sIdx === 0 || sIdx === midIdx || sIdx === totalSlots - 1) {
              prims = prims.concat(this._buildBoxFaces3D(state, sxMm + 4, rl.y_mm - 3, 11.7, 6, 6, 2.2, "#E2E8F0", "#0F172A", 1, { hitType: "rail", uid: rl.id }));
            }
            sIdx++;
          }
          // EW35 End Clamps on Left & Right ends of DIN rail
          prims = prims.concat(this._buildBoxFaces3D(state, rl.x_start_mm + 1, rl.y_mm - 21, 11.5, 9, 42, 12, "#94A3B8", "#1E293B", 1, { hitType: "rail", uid: rl.id }));
          prims = prims.concat(this._buildBoxFaces3D(state, rl.x_end_mm - 10, rl.y_mm - 21, 11.5, 9, 42, 12, "#94A3B8", "#1E293B", 1, { hitType: "rail", uid: rl.id }));
        }
      }
    }

    // 3. Slotted Wire Ducts Body + Separate Cover (z = 4..64)
    if (state.layers.ducts_body) {
      for (var d = 0; d < state.ducts.length; d++) {
        var dk = state.ducts[d];
        var isSelD = state.selection && state.selection.type === "duct" && state.selection.uid === dk.id;
        prims = prims.concat(this._buildBoxFaces3D(
          state, dk.x_mm, dk.y_mm, 4, dk.width_mm, dk.height_mm, dk.depth_mm - 6,
          isSelD ? "#0EA5E9" : "#475569", isSelD ? "#E0F2FE" : "#334155", 0.95,
          { hitType: "duct", uid: dk.id }
        ));
        if (state.layers.ducts_cover) {
          prims = prims.concat(this._buildBoxFaces3D(
            state, dk.x_mm, dk.y_mm, dk.depth_mm - 2, dk.width_mm, dk.height_mm, 5,
            isSelD ? "#38BDF8" : "#64748B", isSelD ? "#E0F2FE" : "#94A3B8", 0.85,
            null
          ));
        }
      }
    }

    // 4. Switchgear Components
    var visibleComps = [];
    var isInteractiveDrag = !!(this.drag && (this.drag.type === "orbit" || this.drag.type === "pan" || this.drag.type === "move_comp" || this.drag.type === "move_rail" || this.drag.type === "move_duct")) || (Date.now() < this._wheelUntil);
    if (state.layers.components) {
      for (var c = 0; c < state.components.length; c++) {
        var comp = state.components[c];
        var spec = ROOT.State.getCompSpec(comp);
        if (!spec) continue;
        if (ROOT.State.isComponentVisibleInLayers && !ROOT.State.isComponentVisibleInLayers(comp, state.layers)) continue;
        var isSel = state.selection && state.selection.type === "component" && state.selection.uid === comp.uid;
        var isCol = !!collisions.uids[comp.uid];
        var dim = trace ? (trace.compUids[comp.uid] ? 1.0 : 0.25) : 1.0;
        var colors = this._getComponentVisualColors(spec);
        var effZ = ROOT.State.getEffectiveCompZ(comp, spec);
        var effFrontToggle = effZ + Math.max(spec.depth_mm || 0, spec.toggle_depth_mm || ((spec.depth_mm || 60) + 14));
        var innerDoorZNow = ROOT.State.getInnerDoorZ ? ROOT.State.getInnerDoorZ(enc) : 495;
        var compMode = ROOT.State.getEffectiveMountMode ? ROOT.State.getEffectiveMountMode(comp, spec) : "din";
        var mPlaneComp = comp.mount_plane || "plate";
        var protrudesInner = mPlaneComp === "inner_door" || mPlaneComp === "outer_door" || compMode === "deadfront_flush" || (effFrontToggle >= innerDoorZNow + 2);
        var compHinge = mPlaneComp === "outer_door" ? this._getOuterDoorHingeForX(state, comp.x_mm) : (mPlaneComp === "inner_door" ? innerHinge : null);
        // Draw 4 metallic threaded Z-spacer standoffs from backplate when elevated forward (Z-Spacer > 26mm or Deadfront Flush)
        if (!isInteractiveDrag && (comp.mount_plane || "plate") === "plate" && effZ > 26) {
          var spInsetX = Math.min(10, Math.max(4, spec.width_mm * 0.14));
          var spInsetY = Math.min(12, Math.max(5, spec.height_mm * 0.12));
          var spH = effZ - 2;
          var spPts = [
            [comp.x_mm + spInsetX, comp.y_mm + spInsetY],
            [comp.x_mm + spec.width_mm - spInsetX, comp.y_mm + spInsetY],
            [comp.x_mm + spInsetX, comp.y_mm + spec.height_mm - spInsetY],
            [comp.x_mm + spec.width_mm - spInsetX, comp.y_mm + spec.height_mm - spInsetY]
          ];
          for (var spi = 0; spi < spPts.length; spi++) {
            prims = prims.concat(this._buildBoxFaces3D(state, spPts[spi][0] - 2.2, spPts[spi][1] - 2.2, 2, 4.4, 4.4, spH, "#CBD5E1", "#475569", dim, null, null));
          }
        }
        var hasCustomStl = !!(spec.custom_mesh && Array.isArray(spec.custom_mesh.v) && Array.isArray(spec.custom_mesh.f));
        var realMesh = ((hasCustomStl || state.layers.real_meshes === true) && !isInteractiveDrag && ROOT.Meshes && ROOT.Meshes.getMeshForSpec)
          ? ROOT.Meshes.getMeshForSpec(spec)
          : null;
        var faces;
        if (realMesh) {
          var meshDepth = Math.max(spec.depth_mm, spec.toggle_depth_mm || (realMesh.raw_dims_mm ? realMesh.raw_dims_mm[2] : spec.depth_mm));
          faces = this._buildMeshFaces3D(
            state, realMesh, comp.x_mm, comp.y_mm, effZ,
            spec.width_mm, spec.height_mm, meshDepth,
            colors.body, isSel, isCol, dim,
            { hitType: "component", uid: comp.uid, comp: comp, spec: spec, isSel: isSel, isCol: isCol, dim: dim },
            compHinge
          );
        } else if (!isInteractiveDrag) {
          faces = this._buildSteppedCompFaces3D(state, comp, spec, colors, effZ, isSel, isCol, dim, compHinge);
        } else {
          faces = this._buildBoxFaces3D(
            state, comp.x_mm, comp.y_mm, effZ,
            spec.width_mm, spec.height_mm, spec.depth_mm,
            colors.body, isCol ? "#EF4444" : (isSel ? "#38BDF8" : "#0F172A"), dim,
            { hitType: "component", uid: comp.uid, comp: comp, spec: spec, isSel: isSel, isCol: isCol, dim: dim },
            compHinge
          );
        }
        for (var fi = 0; fi < faces.length; fi++) prims.push(faces[fi]);
        visibleComps.push({ comp: comp, spec: spec, isSel: isSel, isCol: isCol, dim: dim, hasRealMesh: !!(realMesh && !isInteractiveDrag), protrudesInnerDoor: protrudesInner });
      }
    }

    // 5. Copper Busbars (with 90° bend segments!)
    if (state.layers.busbars) {
      for (var b = 0; b < state.busbars.length; b++) {
        var bb = state.busbars[b];
        var isSelB = state.selection && state.selection.type === "busbar" && state.selection.uid === bb.uid;
        var bw = bb.width_mm || 30;
        var bt = (bb.thickness_mm || 5) * (bb.runs || 1);
        for (var p = 0; p < bb.points.length - 1; p++) {
          var p1 = bb.points[p], p2 = bb.points[p + 1];
          var z1 = (typeof p1.z === "number") ? p1.z : (bb.z_mm || 48);
          var z2 = (typeof p2.z === "number") ? p2.z : (bb.z_mm || 48);
          var rz = Math.min(z1, z2);
          var rd = bt + 6;
          var rx, ry, rw, rh;
          if (Math.abs(p2.x - p1.x) < 2 && Math.abs(p2.y - p1.y) < 2 && Math.abs(z2 - z1) >= 2) {
            rx = ((p1.x + p2.x) / 2) - bw / 2;
            ry = ((p1.y + p2.y) / 2) - (bt + 4) / 2;
            rw = bw;
            rh = bt + 4;
            rd = Math.abs(z2 - z1) + bt + 4;
          } else if (Math.abs(p2.x - p1.x) >= Math.abs(p2.y - p1.y)) {
            ry = ((p1.y + p2.y) / 2) - bw / 2;
            rh = bw;
            rx = Math.min(p1.x, p2.x);
            rw = Math.max(12, Math.abs(p2.x - p1.x));
          } else {
            rx = ((p1.x + p2.x) / 2) - bw / 2;
            rw = bw;
            ry = Math.min(p1.y, p2.y);
            rh = Math.max(12, Math.abs(p2.y - p1.y));
          }
          prims = prims.concat(this._buildBoxFaces3D(
            state, rx, ry, rz, rw, rh, rd,
            isSelB ? "#FBBF24" : "#D97736", isSelB ? "#FEF08A" : "#78350F", 1,
            { hitType: "busbar", uid: bb.uid }
          ));
        }
      }
    }

    // 6c. Inner Hinged Door / Deadfront Escutcheon (per-bay panels when coupled multi-bay)
    if (state.layers.inner_door !== false) {
      var innerZ = ROOT.State.getInnerDoorZ(enc);
      if (Array.isArray(enc.bays) && enc.bays.length > 1) {
        var iOffX = -pl.offset_x_mm + 14;
        for (var ibi = 0; ibi < enc.bays.length; ibi++) {
          var bwInner = enc.bays[ibi];
          var iLeaves = bwInner >= 1000 ? [bwInner / 2, bwInner / 2] : [bwInner];
          for (var ili = 0; ili < iLeaves.length; ili++) {
            var lwInner = iLeaves[ili] - 28;
            var iMidX = iOffX + lwInner * 0.5;
            var iHinge = this._getInnerDoorHingeForX(state, iMidX);
            prims = prims.concat(this._buildBoxFaces3DGrid(
              state, iOffX, -pl.offset_y_mm + 14, innerZ,
              lwInner, enc.height_mm - 28, 3,
              "#CBD5E1", ef.inner_door_solid ? "#475569" : "#64748B",
              ef.inner_door_solid ? 0.995 : 0.24, ef.inner_door_solid ? 6 : 1, iHinge
            ));
            iOffX += iLeaves[ili];
          }
        }
      } else {
        prims = prims.concat(this._buildBoxFaces3DGrid(
          state, -pl.offset_x_mm + 14, -pl.offset_y_mm + 14, innerZ,
          enc.width_mm - 28, enc.height_mm - 28, 3,
          "#CBD5E1", ef.inner_door_solid ? "#475569" : "#64748B",
          ef.inner_door_solid ? 0.995 : 0.24, ef.inner_door_solid ? 6 : 1, innerHinge
        ));
      }
    }

    // 7. Outer Front Door Frame & Glass / Solid Steel RAL-7035 (per-bay doors with own hinges & swing handles when multi-bay)
    if (state.layers.door) {
      var doorZ = enc.depth_mm - 30;
      if (Array.isArray(enc.bays) && enc.bays.length > 1) {
        var dOffX = -pl.offset_x_mm + 4;
        for (var dbi = 0; dbi < enc.bays.length; dbi++) {
          var bwDoor = enc.bays[dbi];
          var leaves = bwDoor >= 1000 ? [bwDoor / 2, bwDoor / 2] : [bwDoor];
          for (var li = 0; li < leaves.length; li++) {
            var lwDoor = leaves[li] - 6;
            var leafMidX = dOffX + lwDoor * 0.5;
            var leafHinge = this._getOuterDoorHingeForX(state, leafMidX);
            prims = prims.concat(this._buildBoxFaces3DGrid(
              state, dOffX, -pl.offset_y_mm + 4, doorZ,
              lwDoor, enc.height_mm - 8, 12,
              ef.outer_door_solid ? "#C8D1DC" : "#94A3B8",
              ef.outer_door_solid ? "#334155" : "#38BDF8",
              ef.outer_door_solid ? 0.995 : 0.14, ef.outer_door_solid ? 6 : 1, leafHinge, 1,
              (ef.outer_door_solid && !ef.outer_door_open && Math.abs(this.cam.yawDeg) < 82) ? { zBias: 220 } : null
            ));
            // Door swing handle lock on latch side of each door leaf
            var isRightLeaf = (leaves.length === 2 && li === 1);
            var hdlX = isRightLeaf ? (dOffX + 18) : (dOffX + lwDoor - 36);
            prims = prims.concat(this._buildBoxFaces3D(
              state, hdlX, pl.height_mm * 0.44, doorZ + 12, 18, 120, 10,
              "#1E293B", "#0F172A", ef.outer_door_solid ? 1 : 0.55, null, leafHinge
            ));
            dOffX += leaves[li];
          }
        }
      } else {
        prims = prims.concat(this._buildBoxFaces3DGrid(
          state, -pl.offset_x_mm + 4, -pl.offset_y_mm + 4, doorZ,
          enc.width_mm - 8, enc.height_mm - 8, 12,
          ef.outer_door_solid ? "#C8D1DC" : "#94A3B8",
          ef.outer_door_solid ? "#334155" : "#38BDF8",
          ef.outer_door_solid ? 0.995 : 0.14, ef.outer_door_solid ? 6 : 1, outerHinge, 1,
          (ef.outer_door_solid && !ef.outer_door_open && Math.abs(this.cam.yawDeg) < 82) ? { zBias: 220 } : null
        ));
      }
    }

    // Painter's sort back-to-front
    prims.sort(function (a, b) { return a.z - b.z; });

    ctx.save();
    var lastAlpha = -1;
    var lastLw = -1;
    for (var i = 0; i < prims.length; i++) {
      var pr = prims[i];
      if (pr.alpha !== lastAlpha) {
        ctx.globalAlpha = pr.alpha;
        lastAlpha = pr.alpha;
      }
      ctx.beginPath();
      ctx.moveTo(pr.pts[0].sx, pr.pts[0].sy);
      for (var k = 1; k < pr.pts.length; k++) ctx.lineTo(pr.pts[k].sx, pr.pts[k].sy);
      ctx.closePath();
      ctx.fillStyle = pr.fill;
      ctx.fill();
      if (!pr.noStroke) {
        var lw = pr.lineWidth || 0.85;
        if (lw !== lastLw) { ctx.lineWidth = lw; lastLw = lw; }
        ctx.strokeStyle = pr.stroke;
        ctx.stroke();
      }
    }
    ctx.restore();

    var frontViewBlocked = Math.abs(this.cam.yawDeg) < 76 && this.cam.pitchDeg < 65;
    var blockedByOuterDoor = frontViewBlocked && state.layers.door && ef.outer_door_solid && !ef.outer_door_open;
    var blockedByInnerDoor = !blockedByOuterDoor && frontViewBlocked && (state.layers.inner_door !== false) && ef.inner_door_solid && !ef.inner_door_open;

    // Draw dark recessed cutout windows onto solid closed Inner Door BEFORE protruding flush breakers render
    if (!blockedByOuterDoor && (state.layers.inner_door !== false) && ef.inner_door_solid && !ef.inner_door_open) {
      var idCutZ = ROOT.State.getInnerDoorZ(enc) + 3.1;
      var cutsSolid = ROOT.State.getInnerDoorCutouts();
      ctx.save();
      for (var csi = 0; csi < cutsSolid.length; csi++) {
        var cso = cutsSolid[csi];
        if (!cso.is_flush_protruding && cso.kind !== "meter_cutout") continue;
        var cp0 = this._plateToWorld3D(state, cso.x_mm, cso.y_mm, idCutZ);
        var cp1 = this._plateToWorld3D(state, cso.x_mm + cso.w_mm, cso.y_mm, idCutZ);
        var cp2 = this._plateToWorld3D(state, cso.x_mm + cso.w_mm, cso.y_mm + cso.h_mm, idCutZ);
        var cp3 = this._plateToWorld3D(state, cso.x_mm, cso.y_mm + cso.h_mm, idCutZ);
        var q0 = this._projectWorld(state, cp0.x, cp0.y, cp0.z);
        var q1 = this._projectWorld(state, cp1.x, cp1.y, cp1.z);
        var q2 = this._projectWorld(state, cp2.x, cp2.y, cp2.z);
        var q3 = this._projectWorld(state, cp3.x, cp3.y, cp3.z);
        ctx.beginPath();
        ctx.moveTo(q0.sx, q0.sy); ctx.lineTo(q1.sx, q1.sy); ctx.lineTo(q2.sx, q2.sy); ctx.lineTo(q3.sx, q3.sy);
        ctx.closePath();
        ctx.fillStyle = "#0B1220";
        ctx.fill();
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Component Front Faceplates + 3D Extruded Toggle Handles (when deadfront door closed, show ONLY toggle handles through cutouts; outer_door items render on closed outer door too!)
    var innerDoorZCut = ROOT.State.getInnerDoorZ(enc);
    for (var vc = 0; vc < visibleComps.length; vc++) {
      var item = visibleComps[vc];
      var cPlane = item.comp.mount_plane || "plate";
      var isOnOuterDoor = (cPlane === "outer_door");
      var isOnDoor = (cPlane === "inner_door" || isOnOuterDoor);
      if (blockedByOuterDoor && !isOnOuterDoor) continue;
      if (!isOnOuterDoor && blockedByInnerDoor && !item.protrudesInnerDoor) continue;
      if (!isOnOuterDoor && blockedByInnerDoor && !isOnDoor) {
        this._drawDeadfrontCutoutHandleOnly(ctx, state, item.comp, item.spec, item.isSel, item.isCol, item.dim, innerDoorZCut);
        if (!isInteractiveDrag) {
          this._drawExtrudedToggle3D(ctx, state, item.comp, item.spec, item.dim, null, true);
        }
      } else {
        this._drawComponentFaceplate(ctx, state, item.comp, item.spec, item.isSel, item.isCol, item.dim, item.hasRealMesh, isInteractiveDrag);
        if (!isInteractiveDrag && !item.hasRealMesh) {
          var tHinge = isOnOuterDoor ? this._getOuterDoorHingeForX(state, item.comp.x_mm) : (cPlane === "inner_door" ? innerHinge : null);
          this._drawExtrudedToggle3D(ctx, state, item.comp, item.spec, item.dim, tHinge, false);
        }
      }
    }

    // 5b. 3D Copper Busbar Vertex Grips (draggable in 3D just like 2D!)
    if (!blockedByOuterDoor && !blockedByInnerDoor && state.layers.busbars && (this.toolMode === "select" || (state.selection && state.selection.type === "busbar"))) {
      for (var bg = 0; bg < state.busbars.length; bg++) {
        var bbg = state.busbars[bg];
        var isSelBg = state.selection && state.selection.type === "busbar" && state.selection.uid === bbg.uid;
        if (!isSelBg && this.toolMode !== "select") continue;
        var gz = (bbg.z_mm || 48) + 8;
        for (var gv = 0; gv < bbg.points.length; gv++) {
          var gp = bbg.points[gv];
          var gw3 = this._plateToWorld3D(state, gp.x, gp.y, gz);
          var gss = this._projectWorld(state, gw3.x, gw3.y, gw3.z);
          this.busbarVertexHits.push({ uid: bbg.uid, index: gv, sx: gss.sx, sy: gss.sy });
          var gHalf = isSelBg ? 4.5 : 3;
          ctx.save();
          ctx.fillStyle = isSelBg ? "#FACC15" : "#F59E0B";
          ctx.strokeStyle = "#0F172A";
          ctx.lineWidth = 1;
          ctx.fillRect(gss.sx - gHalf, gss.sy - gHalf, gHalf * 2, gHalf * 2);
          ctx.strokeRect(gss.sx - gHalf, gss.sy - gHalf, gHalf * 2, gHalf * 2);
          ctx.restore();
        }
      }
    }

    // 6. Routed 3D Wires + Ferrule Coding Tags + Door Hinge Spiral Loom ("مكرونة الباب")
    if (state.layers.wires && !blockedByOuterDoor && !blockedByInnerDoor) {
      var doorLoomSpans = [];
      for (var wi = 0; wi < state.wires.length; wi++) {
        var wr = state.wires[wi];
        if (!wr.route_pts || wr.route_pts.length < 2) continue;
        if (ROOT.State.isComponentVisibleInLayers) {
          var fc2 = ROOT.State.findCompByUid(wr.from_uid);
          var tc2 = ROOT.State.findCompByUid(wr.to_uid);
          if ((fc2 && !ROOT.State.isComponentVisibleInLayers(fc2, state.layers)) ||
              (tc2 && !ROOT.State.isComponentVisibleInLayers(tc2, state.layers))) {
            continue;
          }
        }
        var isSelW = state.selection && state.selection.type === "wire" && state.selection.uid === wr.uid;
        var isTracedW = trace ? !!trace.wireUids[wr.uid] : true;
        var fromC = ROOT.State.findCompByUid(wr.from_uid);
        var toC = ROOT.State.findCompByUid(wr.to_uid);
        if (ROOT.State.isComponentVisibleInLayers) {
          if ((fromC && !ROOT.State.isComponentVisibleInLayers(fromC, state.layers)) ||
              (toC && !ROOT.State.isComponentVisibleInLayers(toC, state.layers))) {
            continue;
          }
        }
        var sPts = [];
        var loomStart3D = null;
        var loomEnd3D = null;
        var doorTiePads = [];
        var pPlaneFrom = fromC ? (fromC.mount_plane || "plate") : "plate";
        var pPlaneTo = toC ? (toC.mount_plane || "plate") : "plate";
        var wireHasOuterDoor = (pPlaneFrom === "outer_door" || pPlaneTo === "outer_door");
        var wireHasInnerDoor = (pPlaneFrom === "inner_door" || pPlaneTo === "inner_door");
        var bayDoorRefX = (pPlaneFrom === "outer_door" || pPlaneFrom === "inner_door")
          ? fromC.x_mm
          : ((pPlaneTo === "outer_door" || pPlaneTo === "inner_door") ? toC.x_mm : 0);
        for (var pi = 0; pi < wr.route_pts.length; pi++) {
          var rp = wr.route_pts[pi];
          var rpX = rp.x, rpY = rp.y, rpZ = rp.z;
          var isOuterPt = wireHasOuterDoor || rp.doorPlane === "outer_door" ||
            (pi === 0 && pPlaneFrom === "outer_door") || (pi === wr.route_pts.length - 1 && pPlaneTo === "outer_door");
          var isOnDoorPt = !!(rp.onDoor || wireHasOuterDoor && (pi === 0 && pPlaneFrom === "outer_door" || pi === wr.route_pts.length - 1 && pPlaneTo === "outer_door") ||
            (wireHasInnerDoor && ((pi === 0 && pPlaneFrom === "inner_door") || (pi === wr.route_pts.length - 1 && pPlaneTo === "inner_door"))));
          if (isOnDoorPt && ((isOuterPt && ef.outer_door_open) || (!isOuterPt && ef.inner_door_open))) {
            var refX = (bayDoorRefX || rpX);
            var hObj = isOuterPt ? this._getOuterDoorHingeForX(state, refX) : this._getInnerDoorHingeForX(state, refX);
            var trPt = this._transformPointByHinge(rpX, rpY, rpZ, hObj);
            rpX = trPt.x; rpY = trPt.y; rpZ = trPt.z;
          }
          if (rp.isLoomStart) loomStart3D = { x: rpX, y: rpY, z: rpZ };
          if (rp.isLoomEnd) loomEnd3D = { x: rpX, y: rpY, z: rpZ };
          var w3 = this._plateToWorld3D(state, rpX, rpY, rpZ);
          var sp = this._projectWorld(state, w3.x, w3.y, w3.z);
          sPts.push(sp);
          if (rp.onDoor && !rp.isLoomEnd && pi > 0 && pi < wr.route_pts.length - 1) {
            doorTiePads.push(sp);
          }
        }
        if (loomStart3D && loomEnd3D) {
          var spanKey = Math.round(loomStart3D.x / 40) + "_" + Math.round(loomStart3D.y / 30);
          var existingSpan = null;
          for (var dsi = 0; dsi < doorLoomSpans.length; dsi++) {
            if (doorLoomSpans[dsi].key === spanKey) { existingSpan = doorLoomSpans[dsi]; break; }
          }
          if (!existingSpan) {
            doorLoomSpans.push({ key: spanKey, start: loomStart3D, end: loomEnd3D, count: 1, highlighted: isSelW || (trace && isTracedW) });
          } else {
            existingSpan.count++;
            if (isSelW || (trace && isTracedW)) existingSpan.highlighted = true;
          }
        }
        this.wireHitPaths.push({ uid: wr.uid, pts: sPts });

        ctx.save();
        ctx.globalAlpha = trace ? (isTracedW ? 1.0 : 0.16) : 0.96;
        var cableW = this._getCableStrokePx(wr.size_mm2, isSelW || (trace && isTracedW));
        this._strokeSmoothWireAndCaps(ctx, sPts, cableW, wr.color_hex || "#F97316", isSelW, parseFloat(wr.size_mm2) || 4);

        // Adhesive cable-tie saddle bases along door interior orthogonal run
        for (var tpi = 0; tpi < doorTiePads.length; tpi++) {
          var tp = doorTiePads[tpi];
          ctx.fillStyle = "#1E293B";
          ctx.fillRect(tp.sx - 3.5, tp.sy - 3.5, 7, 7);
          ctx.strokeStyle = "#CBD5E1";
          ctx.lineWidth = 1;
          ctx.strokeRect(tp.sx - 3.5, tp.sy - 3.5, 7, 7);
        }

        if (isSelW && sPts.length >= 2) {
          var ep0 = sPts[0], ep1 = sPts[sPts.length - 1];
          this.wireEndHits.push({ uid: wr.uid, endSide: "from", sx: ep0.sx, sy: ep0.sy });
          this.wireEndHits.push({ uid: wr.uid, endSide: "to", sx: ep1.sx, sy: ep1.sy });
          ctx.save();
          ctx.beginPath(); ctx.arc(ep0.sx, ep0.sy, 6, 0, Math.PI * 2);
          ctx.fillStyle = "#22C55E"; ctx.fill();
          ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.beginPath(); ctx.arc(ep1.sx, ep1.sy, 6, 0, Math.PI * 2);
          ctx.fillStyle = "#38BDF8"; ctx.fill();
          ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.restore();
        }
        if (isSelW && sPts.length >= 3) {
          for (var wvi3 = 1; wvi3 < sPts.length - 1; wvi3++) {
            var wp3 = sPts[wvi3];
            this.wireVertexHits.push({ uid: wr.uid, index: wvi3, sx: wp3.sx, sy: wp3.sy });
            ctx.save();
            ctx.fillStyle = "#FACC15";
            ctx.strokeStyle = "#0F172A";
            ctx.lineWidth = 1.2;
            ctx.fillRect(wp3.sx - 4.5, wp3.sy - 4.5, 9, 9);
            ctx.strokeRect(wp3.sx - 4.5, wp3.sy - 4.5, 9, 9);
            ctx.restore();
          }
        }

        // Ferrule sleeve badge near start terminal or mid-segment
        if ((isSelW || (trace && isTracedW) || state.wires.length <= 28) && sPts.length >= 2) {
          var fx = (sPts[0].sx + sPts[1].sx) / 2;
          var fy = (sPts[0].sy + sPts[1].sy) / 2;
          var bdgLbl = (parseFloat(wr.size_mm2) || 4) >= 10 ? (wr.code + " (" + wr.size_mm2 + "mm²)") : wr.code;
          ctx.font = "bold 9px monospace";
          var tw = ctx.measureText(bdgLbl).width + 6;
          ctx.fillStyle = "#FACC15";
          ctx.fillRect(fx - tw / 2, fy - 6.5, tw, 13);
          ctx.strokeStyle = "#854D0E";
          ctx.lineWidth = 0.8;
          ctx.strokeRect(fx - tw / 2, fy - 6.5, tw, 13);
          ctx.fillStyle = "#0F172A";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(bdgLbl, fx, fy);
        }
        ctx.restore();
      }

      // 6a. 3D Corrugated Flexible Spiral Door Loom ("مكرونة الباب") across hinge boundary
      for (var lsi = 0; lsi < doorLoomSpans.length; lsi++) {
        var span = doorLoomSpans[lsi];
        var pA = span.start;
        var pB = span.end;
        var ctrlPt = {
          x: Math.min(pA.x, pB.x) - 18,
          y: (pA.y + pB.y) * 0.5 + 24,
          z: (pA.z + pB.z) * 0.5 + (ef.inner_door_open ? 20 : 10)
        };
        var loomScreenPts = [];
        var loomSteps = 18;
        for (var st = 0; st <= loomSteps; st++) {
          var t = st / loomSteps;
          var omt = 1 - t;
          var bx = omt * omt * pA.x + 2 * omt * t * ctrlPt.x + t * t * pB.x;
          var by = omt * omt * pA.y + 2 * omt * t * ctrlPt.y + t * t * pB.y;
          var bz = omt * omt * pA.z + 2 * omt * t * ctrlPt.z + t * t * pB.z;
          var lw3 = this._plateToWorld3D(state, bx, by, bz);
          loomScreenPts.push(this._projectWorld(state, lw3.x, lw3.y, lw3.z));
        }

        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        // Outer shadow + corrugated sleeve body
        ctx.beginPath();
        for (var li = 0; li < loomScreenPts.length; li++) {
          if (li === 0) ctx.moveTo(loomScreenPts[li].sx, loomScreenPts[li].sy);
          else ctx.lineTo(loomScreenPts[li].sx, loomScreenPts[li].sy);
        }
        ctx.strokeStyle = "rgba(2, 6, 23, 0.55)";
        ctx.lineWidth = 11.5;
        ctx.stroke();

        ctx.strokeStyle = span.highlighted ? "#334155" : "#1E293B";
        ctx.lineWidth = 9.0;
        ctx.stroke();

        // Spiral / corrugated ribs along sleeve tangent
        ctx.strokeStyle = span.highlighted ? "#94A3B8" : "#475569";
        ctx.lineWidth = 2.0;
        for (var ri = 1; ri < loomScreenPts.length - 1; ri++) {
          var prevP = loomScreenPts[ri - 1];
          var curP = loomScreenPts[ri];
          var nextP = loomScreenPts[ri + 1];
          var dx = nextP.sx - prevP.sx;
          var dy = nextP.sy - prevP.sy;
          var len = Math.hypot(dx, dy) || 1;
          var nx = (-dy / len) * 4.2;
          var ny = (dx / len) * 4.2;
          ctx.beginPath();
          ctx.moveTo(curP.sx - nx, curP.sy - ny);
          ctx.lineTo(curP.sx + nx, curP.sy + ny);
          ctx.stroke();
        }

        // Clamp saddles at duct exit (start) and door interior entry (end)
        var clampEndpoints = [loomScreenPts[0], loomScreenPts[loomScreenPts.length - 1]];
        for (var ci = 0; ci < clampEndpoints.length; ci++) {
          var cp = clampEndpoints[ci];
          ctx.fillStyle = "#0F172A";
          ctx.strokeStyle = "#CBD5E1";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(cp.sx, cp.sy, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Compact label on the spiral loom
        var midL = loomScreenPts[Math.floor(loomScreenPts.length / 2)];
        var loomLbl = "مكرونة الباب (" + span.count + ")";
        ctx.font = "bold 9px Cairo, sans-serif";
        var ltw = ctx.measureText(loomLbl).width + 10;
        ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
        ctx.fillRect(midL.sx - ltw / 2, midL.sy - 17, ltw, 13);
        ctx.strokeStyle = "#38BDF8";
        ctx.lineWidth = 0.9;
        ctx.strokeRect(midL.sx - ltw / 2, midL.sy - 17, ltw, 13);
        ctx.fillStyle = "#E0F2FE";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(loomLbl, midL.sx, midL.sy - 10.5);
        ctx.restore();
      }
    }

    // 6b. 3D Clickable Component Terminals (Wire / Reconnect tools OR when a component is Selected for clear terminal visibility)
    var showTerminalsAny = this._shouldShowTerminals();
    var selCompUid = (state.selection && state.selection.type === "component") ? state.selection.uid : null;
    if (!blockedByOuterDoor && (showTerminalsAny || selCompUid) && state.layers.components) {
      for (var tc3 = 0; tc3 < state.components.length; tc3++) {
        var cmp3 = state.components[tc3];
        var isSelComp3 = (cmp3.uid === selCompUid);
        if (!showTerminalsAny && !isSelComp3) continue;
        var sp3 = ROOT.State.getCompSpec(cmp3);
        if (!sp3) continue;
        if (ROOT.State.isComponentVisibleInLayers && !ROOT.State.isComponentVisibleInLayers(cmp3, state.layers)) continue;
        var cmp3Plane = cmp3.mount_plane || "plate";
        if (blockedByInnerDoor && cmp3Plane !== "inner_door" && cmp3Plane !== "outer_door") continue;
        var cmp3Hinge = cmp3Plane === "outer_door" ? this._getOuterDoorHingeForX(state, cmp3.x_mm) : (cmp3Plane === "inner_door" ? innerHinge : null);
        var terms3 = this._getCompTerminals(sp3);
        for (var tt3 = 0; tt3 < terms3.length; tt3++) {
          var tLbl3 = terms3[tt3];
          var tc3D = ROOT.State.getTerminalCoords3D(cmp3, tLbl3);
          var tc3Rot = this._transformPointByHinge(tc3D.x, tc3D.y, tc3D.z + 6, cmp3Hinge);
          var wPt3 = this._plateToWorld3D(state, tc3Rot.x, tc3Rot.y, tc3Rot.z);
          var sPt3 = this._projectWorld(state, wPt3.x, wPt3.y, wPt3.z);
          if (showTerminalsAny) {
            this.terminalHits.push({ compUid: cmp3.uid, termLabel: tLbl3, compTag: cmp3.tag, sx: sPt3.sx, sy: sPt3.sy });
          }
          var isSrc3 = this.wireSource && this.wireSource.compUid === cmp3.uid && this.wireSource.termLabel === tLbl3;
          var isHov3 = this.hoverTerminal && this.hoverTerminal.compUid === cmp3.uid && this.hoverTerminal.termLabel === tLbl3;
          ctx.save();
          ctx.beginPath();
          ctx.arc(sPt3.sx, sPt3.sy, isSrc3 || isHov3 ? 6.2 : 4.6, 0, Math.PI * 2);
          ctx.fillStyle = isSrc3 || isHov3 ? "#FACC15" : (isSelComp3 && !showTerminalsAny ? "#F59E0B" : "#4ADE80");
          ctx.fill();
          ctx.strokeStyle = "#0F172A";
          ctx.lineWidth = 1.3;
          ctx.stroke();
          if (isSelComp3 || isHov3 || isSrc3) {
            var shortT = tLbl3.replace("LINE-", "L:").replace("LOAD-", "T:").replace("P1", "1").replace("P2", "2").replace("P3", "3").replace("P4", "N");
            ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
            ctx.fillRect(sPt3.sx - 12, sPt3.sy + (tc3D.isTop ? -18 : 7), 24, 11);
            ctx.fillStyle = "#F8FAFC";
            ctx.font = "bold 7.5px Consolas,monospace";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(shortT, sPt3.sx, sPt3.sy + (tc3D.isTop ? -12.5 : 12.5));
          }
          ctx.restore();
        }
      }
    }

    // Exact CNC Drilling Crosshairs Layer (2xØ6, 4xØ6, 2xØ3.65 M4 from datasheet)
    if (!blockedByOuterDoor && !blockedByInnerDoor && state.layers.cnc_holes) {
      ctx.save();
      ctx.strokeStyle = "#22D3EE";
      ctx.lineWidth = 1.2;
      for (var c2 = 0; c2 < state.components.length; c2++) {
        var cmp = state.components[c2];
        if (ROOT.State.isComponentVisibleInLayers && !ROOT.State.isComponentVisibleInLayers(cmp, state.layers)) continue;
        var holes = ROOT.State.getComponentMountingHolesPlate(cmp);
        for (var hi = 0; hi < holes.length; hi++) {
          var hw = this._plateToWorld3D(state, holes[hi].x, holes[hi].y, 6);
          var hs = this._projectWorld(state, hw.x, hw.y, hw.z);
          var rad = Math.max(2.6, (holes[hi].dia_mm / 2) * hs.scale);
          ctx.beginPath();
          ctx.arc(hs.sx, hs.sy, rad, 0, Math.PI * 2);
          ctx.moveTo(hs.sx - rad - 2, hs.sy); ctx.lineTo(hs.sx + rad + 2, hs.sy);
          ctx.moveTo(hs.sx, hs.sy - rad - 2); ctx.lineTo(hs.sx, hs.sy + rad + 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Safety / Arc Clearance Zones (D1/D2 top & bottom from Schneider B-6)
    if (!blockedByOuterDoor && !blockedByInnerDoor && state.layers.safety_zones) {
      var safety = ROOT.State.detectSafetyClearanceViolations();
      ctx.save();
      for (var cs = 0; cs < state.components.length; cs++) {
        var cmpS = state.components[cs];
        var spS = ROOT.State.getCompSpec(cmpS);
        if (!spS) continue;
        var scS = spS.safety_clearance_mm;
        var topC = scS ? (scS.top || 0) : (spS.category === "mccb" || spS.category === "acb" ? (spS.arc_clearance_top_mm || 0) : 0);
        var botC = scS ? (scS.bottom || 0) : (spS.category === "mccb" || spS.category === "acb" ? (spS.arc_clearance_top_mm || 0) * 0.7 : 0);
        if (topC <= 0 && botC <= 0) continue;
        var isViol = !!safety.uids[cmpS.uid];
        var zPlanes = [];
        if (topC > 0) zPlanes.push({ x: cmpS.x_mm, y: cmpS.y_mm + spS.height_mm, w: spS.width_mm, h: topC });
        if (botC > 0) zPlanes.push({ x: cmpS.x_mm, y: cmpS.y_mm - botC, w: spS.width_mm, h: botC });
        for (var zp = 0; zp < zPlanes.length; zp++) {
          var zq = zPlanes[zp];
          var p0 = this._plateToWorld3D(state, zq.x, zq.y, 12);
          var p1 = this._plateToWorld3D(state, zq.x + zq.w, zq.y, 12);
          var p2 = this._plateToWorld3D(state, zq.x + zq.w, zq.y + zq.h, 12);
          var p3 = this._plateToWorld3D(state, zq.x, zq.y + zq.h, 12);
          var q0 = this._projectWorld(state, p0.x, p0.y, p0.z);
          var q1 = this._projectWorld(state, p1.x, p1.y, p1.z);
          var q2 = this._projectWorld(state, p2.x, p2.y, p2.z);
          var q3 = this._projectWorld(state, p3.x, p3.y, p3.z);
          ctx.beginPath();
          ctx.moveTo(q0.sx, q0.sy); ctx.lineTo(q1.sx, q1.sy); ctx.lineTo(q2.sx, q2.sy); ctx.lineTo(q3.sx, q3.sy);
          ctx.closePath();
          ctx.fillStyle = isViol ? "rgba(239, 68, 68, 0.28)" : "rgba(245, 158, 11, 0.16)";
          ctx.strokeStyle = isViol ? "#EF4444" : "#F59E0B";
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 3]);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Inner Hinged Door / Deadfront Cutouts, Hinges & Quarter-Turn Latches in 3D
    if (!blockedByOuterDoor && state.layers.inner_door !== false) {
      var innerZ3 = ROOT.State.getInnerDoorZ(enc) + 3.2;
      var projInnerAt = function (px, py, pz, refX) {
        var ihObj = this._getInnerDoorHingeForX(state, typeof refX === "number" ? refX : px);
        var t = this._transformPointByHinge(px, py, pz, ihObj);
        var w = this._plateToWorld3D(state, t.x, t.y, t.z);
        return this._projectWorld(state, w.x, w.y, w.z);
      }.bind(this);
      var innerLeafDefs = [];
      if (Array.isArray(enc.bays) && enc.bays.length > 1) {
        var fOffX = -pl.offset_x_mm + 14;
        for (var fbi = 0; fbi < enc.bays.length; fbi++) {
          var fbw = enc.bays[fbi];
          var fLvs = fbw >= 1000 ? [fbw / 2, fbw / 2] : [fbw];
          for (var fli = 0; fli < fLvs.length; fli++) {
            innerLeafDefs.push({ x0: fOffX, w: fLvs[fli] - 28, rightHinge: (fLvs.length === 2 && fli === 1) });
            fOffX += fLvs[fli];
          }
        }
      } else {
        innerLeafDefs.push({ x0: -pl.offset_x_mm + 14, w: enc.width_mm - 28, rightHinge: false });
      }
      var iy0 = -pl.offset_y_mm + 14;
      var ih = enc.height_mm - 28;
      ctx.save();
      for (var ild = 0; ild < innerLeafDefs.length; ild++) {
        var ld = innerLeafDefs[ild];
        var lRefX = ld.x0 + ld.w * 0.5;
        var idQ = [
          projInnerAt(ld.x0, iy0, innerZ3, lRefX),
          projInnerAt(ld.x0 + ld.w, iy0, innerZ3, lRefX),
          projInnerAt(ld.x0 + ld.w, iy0 + ih, innerZ3, lRefX),
          projInnerAt(ld.x0, iy0 + ih, innerZ3, lRefX)
        ];
        ctx.strokeStyle = ef.inner_door_solid ? "rgba(71, 85, 105, 0.9)" : "rgba(226, 232, 240, 0.72)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(idQ[0].sx, idQ[0].sy); ctx.lineTo(idQ[1].sx, idQ[1].sy); ctx.lineTo(idQ[2].sx, idQ[2].sy); ctx.lineTo(idQ[3].sx, idQ[3].sy);
        ctx.closePath();
        ctx.stroke();

        var hingeEdgeX = ld.rightHinge ? (ld.x0 + ld.w + 4) : (ld.x0 - 4);
        var latchEdgeX = ld.rightHinge ? (ld.x0 + 12) : (ld.x0 + ld.w - 12);
        var hingeFracs = [0.18, 0.5, 0.82];
        for (var hf = 0; hf < hingeFracs.length; hf++) {
          var hS = projInnerAt(hingeEdgeX, iy0 + ih * hingeFracs[hf], innerZ3, lRefX);
          ctx.fillStyle = "#CBD5E1"; ctx.strokeStyle = "#0F172A"; ctx.lineWidth = 1;
          ctx.fillRect(hS.sx - 3, hS.sy - 6, 6, 12); ctx.strokeRect(hS.sx - 3, hS.sy - 6, 6, 12);
        }
        var latchFracs = [0.32, 0.68];
        for (var lf = 0; lf < latchFracs.length; lf++) {
          var lS = projInnerAt(latchEdgeX, iy0 + ih * latchFracs[lf], innerZ3, lRefX);
          ctx.fillStyle = "#0F172A"; ctx.strokeStyle = "#38BDF8"; ctx.lineWidth = 1.1;
          ctx.fillRect(lS.sx - 4, lS.sy - 4, 8, 8); ctx.strokeRect(lS.sx - 4, lS.sy - 4, 8, 8);
        }
        if (ild === 0) {
          var hdrS = projInnerAt(ld.x0 + ld.w * 0.5, iy0 + ih - 18, innerZ3, lRefX);
          ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
          ctx.fillRect(hdrS.sx - 92, hdrS.sy - 8, 184, 15);
          ctx.fillStyle = "#38BDF8";
          ctx.font = "bold 9px Consolas,monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("INNER DOOR Z=" + Math.round(innerZ3 - 3) + "mm" + (ef.inner_door_open ? " [OPEN]" : ""), hdrS.sx, hdrS.sy);
        }
      }

      // CNC Meter Cutouts & Deadfront Breaker Toggle Windows
      var idCutouts = ROOT.State.getInnerDoorCutouts();
      for (var ic = 0; ic < idCutouts.length; ic++) {
        var ct = idCutouts[ic];
        var s0 = projInnerAt(ct.x_mm, ct.y_mm, innerZ3, ct.x_mm);
        var s1 = projInnerAt(ct.x_mm + ct.w_mm, ct.y_mm, innerZ3, ct.x_mm);
        var s2 = projInnerAt(ct.x_mm + ct.w_mm, ct.y_mm + ct.h_mm, innerZ3, ct.x_mm);
        var s3 = projInnerAt(ct.x_mm, ct.y_mm + ct.h_mm, innerZ3, ct.x_mm);
        ctx.beginPath();
        ctx.moveTo(s0.sx, s0.sy); ctx.lineTo(s1.sx, s1.sy); ctx.lineTo(s2.sx, s2.sy); ctx.lineTo(s3.sx, s3.sy);
        ctx.closePath();
        if (ct.kind === "meter_cutout" || ct.is_flush_protruding) {
          ctx.setLineDash([]);
          ctx.strokeStyle = ef.inner_door_solid ? "#0EA5E9" : "#38BDF8";
          ctx.lineWidth = 2.0;
          ctx.stroke();
          ctx.fillStyle = ef.inner_door_solid ? "#0284C7" : "#38BDF8";
          ctx.font = "bold 8px Consolas,monospace";
          ctx.textAlign = "center";
          ctx.fillText((ct.kind === "meter_cutout" ? "Cutout " : (ct.tag + " Handle ")) + ct.w_mm + "×" + ct.h_mm, (s0.sx + s1.sx) / 2, s3.sy - 8);
        } else {
          ctx.setLineDash([4, 3]);
          ctx.strokeStyle = ef.inner_door_solid ? "rgba(71, 85, 105, 0.72)" : "rgba(203, 213, 225, 0.55)";
          ctx.lineWidth = 1.0;
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Outer Door Realistic Details (Schneider Stripe, Swing-Handle Lock & Gasket)
    if (state.layers.door) {
      var odZ = enc.depth_mm - 17.5;
      var ox0 = -pl.offset_x_mm + 4;
      var oy0 = -pl.offset_y_mm + 4;
      var ow = enc.width_mm - 8;
      var oh = enc.height_mm - 8;
      var projOuter = function (px, py, pz) {
        var t = this._transformPointByHinge(px, py, pz, outerHinge);
        var w = this._plateToWorld3D(state, t.x, t.y, t.z);
        return this._projectWorld(state, w.x, w.y, w.z);
      }.bind(this);
      var odQ = [
        projOuter(ox0, oy0, odZ),
        projOuter(ox0 + ow, oy0, odZ),
        projOuter(ox0 + ow, oy0 + oh, odZ),
        projOuter(ox0, oy0 + oh, odZ)
      ];
      ctx.save();
      ctx.strokeStyle = ef.outer_door_solid ? "#1E293B" : "rgba(56, 189, 248, 0.65)";
      ctx.lineWidth = ef.outer_door_solid ? 2.2 : 1.2;
      ctx.beginPath();
      ctx.moveTo(odQ[0].sx, odQ[0].sy); ctx.lineTo(odQ[1].sx, odQ[1].sy); ctx.lineTo(odQ[2].sx, odQ[2].sy); ctx.lineTo(odQ[3].sx, odQ[3].sy);
      ctx.closePath();
      ctx.stroke();

      // Right Swing Handle Lock & Top Schneider Brand Band when solid or open
      var hndTop = projOuter(ox0 + ow - 34, oy0 + oh * 0.54, odZ + 2);
      var hndBot = projOuter(ox0 + ow - 34, oy0 + oh * 0.44, odZ + 2);
      ctx.strokeStyle = "#0F172A";
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(hndTop.sx, hndTop.sy); ctx.lineTo(hndBot.sx, hndBot.sy); ctx.stroke();
      ctx.strokeStyle = "#3DCD58";
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(hndTop.sx, hndTop.sy); ctx.lineTo(hndBot.sx, hndBot.sy); ctx.stroke();

      if (ef.outer_door_solid) {
        var schL = projOuter(ox0 + 28, oy0 + oh - 36, odZ + 1);
        var schR = projOuter(ox0 + Math.min(260, ow - 28), oy0 + oh - 36, odZ + 1);
        ctx.strokeStyle = "#3DCD58";
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(schL.sx, schL.sy); ctx.lineTo(schR.sx, schR.sy); ctx.stroke();
        var lblP = projOuter(ox0 + ow * 0.5, oy0 + oh - 75, odZ + 1);
        ctx.fillStyle = "#1E293B";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(state.panelName + (ef.outer_door_open ? " [OPEN]" : ""), lblP.sx, lblP.sy);
      }
      ctx.restore();
    }

    // Side section Z-depth Door Clearance annotation when near -90 or +90 yaw
    if (Math.abs(Math.abs(this.cam.yawDeg) - 90) <= 18) {
      var stats = ROOT.State.computeThermalAndStats();
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.fillRect(14, 14, 340, 44);
      ctx.strokeStyle = "#3DCD58";
      ctx.strokeRect(14, 14, 340, 44);
      ctx.fillStyle = "#F8FAFC";
      ctx.font = "bold 12px sans-serif";
      ctx.fillText("Side Section | Z-Depth: Plate -> Inner Door -> Door", 24, 32);
      ctx.fillStyle = stats.doorClearanceMm >= 25 ? "#4ADE80" : "#EF4444";
      ctx.font = "11px monospace";
      ctx.fillText("Inner Door: Z=" + ROOT.State.getInnerDoorZ(enc) + "mm | Door Clr: " + stats.doorClearanceMm + "mm", 24, 49);
      ctx.restore();
    }
  };

  Engine.prototype._render2D = function (state, collisions) {
    var ctx = this.ctx;
    var enc = state.enclosure;
    var pl = state.plate;
    var tr = this._get2dTransform(state);
    var trace = state.traceResult;

    // 1. Millimeter Background Grid (50mm minor)
    ctx.save();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
    ctx.lineWidth = 1;
    var stepPx = 50 * tr.scale;
    if (stepPx >= 8) {
      for (var gx = 0; gx <= pl.width_mm; gx += 50) {
        var sx = tr.originX + gx * tr.scale;
        ctx.beginPath(); ctx.moveTo(sx, tr.originY); ctx.lineTo(sx, tr.originY - pl.height_mm * tr.scale); ctx.stroke();
      }
      for (var gy = 0; gy <= pl.height_mm; gy += 50) {
        var sy = tr.originY - gy * tr.scale;
        ctx.beginPath(); ctx.moveTo(tr.originX, sy); ctx.lineTo(tr.originX + pl.width_mm * tr.scale, sy); ctx.stroke();
      }
    }
    ctx.restore();

    // 2. Enclosure Outline & Mounting Plate + 1:1 mm Dimension Rulers
    if (state.layers.enclosure) {
      ctx.save();
      ctx.strokeStyle = "#64748B";
      ctx.lineWidth = 2;
      var ex = tr.encOriginX, ey = tr.encOriginY - enc.height_mm * tr.scale;
      var ew = enc.width_mm * tr.scale, eh = enc.height_mm * tr.scale;
      ctx.strokeRect(ex, ey, ew, eh);
      ctx.fillStyle = "#94A3B8";
      ctx.font = "bold 10px Consolas,monospace";
      ctx.textAlign = "center";
      ctx.fillText("◀  " + enc.width_mm + " mm (1:1 Real)  ▶", ex + ew / 2, ey - 8);
      ctx.save();
      ctx.translate(ex - 10, ey + eh / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText("◀  " + enc.height_mm + " mm  ▶", 0, 0);
      ctx.restore();
      ctx.restore();
    }
    if (state.layers.plate) {
      ctx.save();
      ctx.fillStyle = "#1E293B";
      ctx.strokeStyle = "#94A3B8";
      ctx.lineWidth = 1.4;
      var plx = tr.originX, ply = tr.originY - pl.height_mm * tr.scale;
      var plw = pl.width_mm * tr.scale, plh = pl.height_mm * tr.scale;
      ctx.fillRect(plx, ply, plw, plh);
      ctx.strokeRect(plx, ply, plw, plh);
      ctx.fillStyle = "#64748B";
      ctx.font = "9px Consolas,monospace";
      ctx.textAlign = "left";
      ctx.fillText("Plate: " + pl.width_mm + "×" + pl.height_mm + " mm", plx + 4, ply + 11);
      ctx.restore();
    }

    // 3. Realistic Slotted TS35 Omega DIN Rails (2D CAD with punched oblong holes, flanges, bolts & EW35 clamps)
    if (state.layers.rails) {
      for (var r = 0; r < state.rails.length; r++) {
        var rl = state.rails[r];
        var isSelR2 = state.selection && state.selection.type === "rail" && state.selection.uid === rl.id;
        var rPt = this._plateToScreen2D(state, rl.x_start_mm, rl.y_mm + 17.5);
        var rw = (rl.x_end_mm - rl.x_start_mm) * tr.scale;
        var rh = 35 * tr.scale;
        var lipH = 5 * tr.scale;
        this.hitBoxes.push({ type: "rail", uid: rl.id, x1: rPt.sx, y1: rPt.sy, x2: rPt.sx + rw, y2: rPt.sy + rh });
        ctx.save();
        // Top & bottom Omega flanges
        ctx.fillStyle = isSelR2 ? "#0284C7" : "#475569";
        ctx.fillRect(rPt.sx, rPt.sy, rw, rh);
        // Brushed galvanized central bridge
        ctx.fillStyle = isSelR2 ? "#1D4ED8" : "#64748B";
        ctx.fillRect(rPt.sx, rPt.sy + lipH, rw, rh - 2 * lipH);
        ctx.strokeStyle = isSelR2 ? "#38BDF8" : "#CBD5E1";
        ctx.lineWidth = isSelR2 ? 2.5 : 1;
        ctx.strokeRect(rPt.sx, rPt.sy, rw, rh);
        ctx.beginPath();
        ctx.moveTo(rPt.sx, rPt.sy + lipH);
        ctx.lineTo(rPt.sx + rw, rPt.sy + lipH);
        ctx.moveTo(rPt.sx, rPt.sy + rh - lipH);
        ctx.lineTo(rPt.sx + rw, rPt.sy + rh - lipH);
        ctx.stroke();

        // Oblong punch slots every 25 mm + M5 fixing bolts + EW35 end clamps
        var railLenMm = rl.x_end_mm - rl.x_start_mm;
        var slotWpx = 14 * tr.scale;
        var slotHpx = 6 * tr.scale;
        if (slotWpx >= 3 && slotHpx >= 2) {
          var sFirst = rl.x_start_mm + 14;
          var sLast = rl.x_end_mm - 28;
          var nSlots = Math.floor((sLast - sFirst) / 25) + 1;
          var midS = Math.floor(nSlots / 2);
          var idxS = 0;
          for (var xm = sFirst; xm <= sLast; xm += 25) {
            var slPt = this._plateToScreen2D(state, xm, rl.y_mm + 3);
            var rxSl = slotWpx, rySl = slotHpx, rad = Math.min(rySl / 2, rxSl / 2);
            ctx.beginPath();
            if (ctx.roundRect) {
              ctx.roundRect(slPt.sx, slPt.sy, rxSl, rySl, rad);
            } else {
              ctx.rect(slPt.sx, slPt.sy, rxSl, rySl);
            }
            ctx.fillStyle = "#0F172A";
            ctx.fill();
            ctx.strokeStyle = "#CBD5E1";
            ctx.lineWidth = 0.7;
            ctx.stroke();

            if (idxS === 0 || idxS === midS || idxS === nSlots - 1) {
              ctx.beginPath();
              ctx.arc(slPt.sx + rxSl / 2, slPt.sy + rySl / 2, Math.max(2, rySl * 0.62), 0, Math.PI * 2);
              ctx.fillStyle = "#E2E8F0";
              ctx.fill();
              ctx.strokeStyle = "#0F172A";
              ctx.stroke();
            }
            idxS++;
          }
        }
        // EW35 End clamps in 2D
        var ewW = Math.max(2, 9 * tr.scale);
        ctx.fillStyle = "#94A3B8";
        ctx.fillRect(rPt.sx + 1 * tr.scale, rPt.sy - 3 * tr.scale, ewW, rh + 6 * tr.scale);
        ctx.fillRect(rPt.sx + rw - ewW - 1 * tr.scale, rPt.sy - 3 * tr.scale, ewW, rh + 6 * tr.scale);

        if (rw >= 65 && rh >= 10) {
          ctx.fillStyle = isSelR2 ? "#E0F2FE" : "#F8FAFC";
          ctx.font = "bold 9px Consolas,monospace";
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(rl.id + " TS35 (" + Math.round(railLenMm) + "mm)", rPt.sx + ewW + 6, rPt.sy + rh / 2);
        }
        ctx.restore();
      }
    }

    // 4. Wire Ducts
    if (state.layers.ducts_body) {
      for (var d = 0; d < state.ducts.length; d++) {
        var dk = state.ducts[d];
        var isSelD2 = state.selection && state.selection.type === "duct" && state.selection.uid === dk.id;
        var dp = this._plateToScreen2D(state, dk.x_mm, dk.y_mm + dk.height_mm);
        var dw2 = dk.width_mm * tr.scale;
        var dh2 = dk.height_mm * tr.scale;
        this.hitBoxes.push({ type: "duct", uid: dk.id, x1: dp.sx, y1: dp.sy, x2: dp.sx + dw2, y2: dp.sy + dh2 });
        ctx.save();
        ctx.fillStyle = isSelD2 ? "rgba(14, 165, 233, 0.45)" : (state.layers.ducts_cover ? "rgba(71, 85, 105, 0.78)" : "rgba(51, 65, 85, 0.45)");
        ctx.strokeStyle = isSelD2 ? "#38BDF8" : "#64748B";
        ctx.lineWidth = isSelD2 ? 2.5 : 1;
        ctx.fillRect(dp.sx, dp.sy, dw2, dh2);
        ctx.strokeRect(dp.sx, dp.sy, dw2, dh2);
        if ((dw2 >= 42 && dh2 >= 12) || (dh2 >= 42 && dw2 >= 12)) {
          ctx.fillStyle = isSelD2 ? "#E0F2FE" : "#94A3B8";
          ctx.font = "bold 8px Consolas,monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(dk.id, dp.sx + dw2 / 2, dp.sy + dh2 / 2);
        }
        ctx.restore();
      }
    }

    // 5. Components + Terminals
    if (state.layers.components) {
      for (var c = 0; c < state.components.length; c++) {
        var comp = state.components[c];
        var spec = ROOT.State.getCompSpec(comp);
        if (!spec) continue;
        if (ROOT.State.isComponentVisibleInLayers && !ROOT.State.isComponentVisibleInLayers(comp, state.layers)) continue;
        var isSel = state.selection && state.selection.type === "component" && state.selection.uid === comp.uid;
        var isCol = !!collisions.uids[comp.uid];
        var isTr = trace ? !!trace.compUids[comp.uid] : true;
        var cp = this._plateToScreen2D(state, comp.x_mm, comp.y_mm + spec.height_mm);
        var cw = spec.width_mm * tr.scale;
        var ch = spec.height_mm * tr.scale;
        this.hitBoxes.push({ type: "component", uid: comp.uid, x1: cp.sx, y1: cp.sy, x2: cp.sx + cw, y2: cp.sy + ch });

        var colors = this._getComponentVisualColors(spec);
        ctx.save();
        ctx.globalAlpha = trace ? (isTr ? 1.0 : 0.22) : 1.0;
        ctx.fillStyle = colors.body;
        ctx.fillRect(cp.sx, cp.sy, cw, ch);
        if (spec.custom_image_data_url && typeof Image !== "undefined") {
          var img2d = this._customImgCache[spec.custom_image_data_url];
          if (!img2d) {
            img2d = new Image();
            img2d.onload = function () { if (this._render) this._render(); }.bind(this);
            img2d.src = spec.custom_image_data_url;
            this._customImgCache[spec.custom_image_data_url] = img2d;
          }
          if (img2d.complete && img2d.naturalWidth > 0) {
            ctx.drawImage(img2d, cp.sx, cp.sy, cw, ch);
          }
        } else if (colors.isNsxm) {
          ctx.fillStyle = "#16A34A";
          ctx.fillRect(cp.sx + cw * 0.04, cp.sy + ch * 0.02, cw * 0.92, ch * 0.12);
          ctx.fillRect(cp.sx + cw * 0.04, cp.sy + ch * 0.86, cw * 0.92, ch * 0.12);
          var mp2 = Math.min(4, Math.max(3, spec.poles || 3));
          for (var mk2 = 0; mk2 < mp2; mk2++) {
            var lx2 = cp.sx + cw * (0.12 + mk2 * (0.76 / mp2)) + (cw * 0.76 / mp2) * 0.35;
            ctx.fillStyle = "#0F172A";
            ctx.fillRect(lx2 - 2, cp.sy + ch * 0.04, 4, ch * 0.08);
            ctx.fillRect(lx2 - 2, cp.sy + ch * 0.88, 4, ch * 0.08);
          }
          if ((spec.visual_style || "") === "nsxm_vigi" || (spec.series || "").indexOf("Vigi") >= 0) {
            ctx.fillStyle = "#22C55E";
            ctx.fillRect(cp.sx + cw * 0.26, cp.sy + ch * 0.62, cw * 0.52, ch * 0.20);
            ctx.fillStyle = "#FACC15";
            ctx.fillRect(cp.sx + cw * 0.08, cp.sy + ch * 0.64, cw * 0.15, ch * 0.10);
          }
          ctx.fillStyle = "#0F172A";
          ctx.fillRect(cp.sx + cw * 0.52, cp.sy + ch * 0.28, cw * 0.34, ch * 0.22);
          ctx.fillStyle = "#22C55E";
          ctx.fillRect(cp.sx + cw * 0.55, cp.sy + ch * 0.24, cw * 0.28, ch * 0.04);
        } else if (colors.isNsx) {
          ctx.fillStyle = colors.accent;
          ctx.fillRect(cp.sx, cp.sy + ch * 0.06, cw, Math.max(2, ch * 0.05));
          ctx.fillStyle = "#0F172A";
          ctx.fillRect(cp.sx + cw * 0.28, cp.sy + ch * 0.34, cw * 0.44, ch * 0.18);
          ctx.fillStyle = "#22C55E";
          ctx.fillRect(cp.sx + cw * 0.36, cp.sy + ch * 0.30, cw * 0.28, ch * 0.04);
          var nVs = spec.visual_style || "";
          if (nVs === "nsx_ml5") {
            ctx.fillStyle = "#A3B18A";
            ctx.fillRect(cp.sx + cw * 0.22, cp.sy + ch * 0.61, cw * 0.56, ch * 0.16);
            if (cw >= 38) {
              ctx.fillStyle = "#0F172A";
              ctx.font = "bold " + Math.max(7, Math.min(10, Math.round(cw * 0.14))) + "px monospace";
              ctx.textAlign = "center";
              ctx.fillText(spec.rated_amps + "A", cp.sx + cw * 0.50, cp.sy + ch * 0.70);
            }
          } else if (nVs === "nsx_vigi") {
            ctx.fillStyle = "#22C55E";
            ctx.fillRect(cp.sx + cw * 0.24, cp.sy + ch * 0.61, cw * 0.48, ch * 0.18);
          } else {
            ctx.fillStyle = "#E2E8F0";
            ctx.fillRect(cp.sx + cw * 0.18, cp.sy + ch * 0.61, cw * 0.64, ch * 0.18);
          }
        } else {
          ctx.fillStyle = colors.accent;
          ctx.fillRect(cp.sx, cp.sy + ch * 0.06, cw, Math.max(2, ch * 0.08));
          if (spec.category === "mcb" || spec.category === "rccb") {
            var p2d = Math.min(4, Math.max(1, spec.poles || 1));
            for (var mp2 = 0; mp2 < p2d; mp2++) {
              if (mp2 > 0) {
                ctx.fillStyle = "#94A3B8";
                ctx.fillRect(cp.sx + (cw * mp2) / p2d - 0.5, cp.sy + 2, 1, ch - 4);
              }
              if (cw >= 12) {
                var sx2d = cp.sx + cw * ((mp2 + 0.5) / p2d);
                ctx.beginPath();
                ctx.arc(sx2d, cp.sy + ch * 0.16, Math.max(1.5, cw * 0.07 / p2d), 0, Math.PI * 2);
                ctx.arc(sx2d, cp.sy + ch * 0.84, Math.max(1.5, cw * 0.07 / p2d), 0, Math.PI * 2);
                ctx.fillStyle = "#B45309";
                ctx.fill();
              }
            }
            ctx.fillStyle = "#EF4444";
            ctx.fillRect(cp.sx + cw * 0.16, cp.sy + ch * 0.31, cw * 0.25, Math.max(2, ch * 0.05));
            ctx.fillStyle = "#22C55E";
            ctx.fillRect(cp.sx + cw * 0.56, cp.sy + ch * 0.31, cw * 0.25, Math.max(2, ch * 0.05));
            ctx.fillStyle = "#0F172A";
            ctx.fillRect(cp.sx + cw * 0.16, cp.sy + ch * 0.42, cw * 0.68, ch * 0.16);
          } else if (colors.isCt) {
            ctx.fillStyle = "#CBD5E1";
            ctx.fillRect(cp.sx + cw * 0.08, cp.sy + ch * 0.03, cw * 0.84, ch * 0.16);
            ctx.beginPath();
            ctx.arc(cp.sx + cw * 0.5, cp.sy + ch * 0.5, Math.max(3, Math.min(cw, ch) * 0.24), 0, Math.PI * 2);
            ctx.fillStyle = "#0F172A";
            ctx.fill();
            ctx.strokeStyle = "#94A3B8";
            ctx.lineWidth = 1.5;
            ctx.stroke();
          } else if (colors.isPm2120) {
            ctx.fillStyle = "#090D16";
            ctx.fillRect(cp.sx + cw * 0.12, cp.sy + ch * 0.18, cw * 0.76, ch * 0.48);
            ctx.fillStyle = "#EF4444";
            for (var mr = 0; mr < 3; mr++) {
              ctx.fillRect(cp.sx + cw * 0.38, cp.sy + ch * (0.24 + mr * 0.13), cw * 0.40, Math.max(2, ch * 0.06));
            }
          }
        }
        ctx.strokeStyle = isCol ? "#EF4444" : (isSel ? "#38BDF8" : "#0F172A");
        ctx.lineWidth = isCol || isSel ? 2.4 : 1.1;
        ctx.strokeRect(cp.sx, cp.sy, cw, ch);

        if (cw >= 14) {
          ctx.fillStyle = (spec.category === "mcb" || spec.category === "rccb" || spec.category === "fuse" || colors.isCvs || colors.isCt) ? "#0F172A" : "#F8FAFC";
          ctx.font = "bold " + Math.max(8, Math.min(11, Math.round(cw * 0.23))) + "px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(comp.tag, cp.sx + cw / 2, cp.sy + (colors.isNsxm || colors.isNsx ? ch * 0.21 : ch * 0.68));
          if (cw >= 58 && ch >= 36) {
            ctx.fillStyle = colors.isCvs || spec.category === "mcb" ? "#334155" : "#94A3B8";
            ctx.font = "9px Consolas,monospace";
            ctx.fillText(spec.width_mm + "×" + spec.height_mm + "mm", cp.sx + cw / 2, cp.sy + ch * 0.92);
          }
          if ((comp.mount_plane || "plate") === "inner_door" && cw >= 24) {
            ctx.fillStyle = "#0EA5E9";
            ctx.fillRect(cp.sx + 2, cp.sy + 2, Math.min(cw - 4, 32), 10);
            ctx.fillStyle = "#FFFFFF";
            ctx.font = "bold 7px monospace";
            ctx.fillText("DOOR", cp.sx + 18, cp.sy + 7);
          }
        }
        ctx.restore();

        // Safety / Arc Clearance Zones in 2D CAD (D1/D2 top/bottom)
        if (state.layers.safety_zones) {
          var sc2 = spec.safety_clearance_mm;
          var topC2 = sc2 ? (sc2.top || 0) : (spec.category === "mccb" || spec.category === "acb" ? (spec.arc_clearance_top_mm || 0) : 0);
          var botC2 = sc2 ? (sc2.bottom || 0) : (spec.category === "mccb" || spec.category === "acb" ? (spec.arc_clearance_top_mm || 0) * 0.7 : 0);
          if (topC2 > 0 || botC2 > 0) {
            var safety2 = ROOT.State.detectSafetyClearanceViolations();
            var viol2 = !!safety2.uids[comp.uid];
            ctx.save();
            ctx.fillStyle = viol2 ? "rgba(239, 68, 68, 0.25)" : "rgba(245, 158, 11, 0.14)";
            ctx.strokeStyle = viol2 ? "#EF4444" : "#F59E0B";
            ctx.lineWidth = 1.1;
            ctx.setLineDash([4, 3]);
            if (topC2 > 0) {
              var thPx = topC2 * tr.scale;
              ctx.fillRect(cp.sx, cp.sy - thPx, cw, thPx);
              ctx.strokeRect(cp.sx, cp.sy - thPx, cw, thPx);
              if (thPx >= 11 && cw >= 28) {
                ctx.fillStyle = viol2 ? "#FCA5A5" : "#FDE68A";
                ctx.font = "9px monospace";
                ctx.textAlign = "center";
                ctx.fillText("D1=" + topC2, cp.sx + cw / 2, cp.sy - thPx / 2 + 3);
              }
            }
            if (botC2 > 0) {
              var bhPx = botC2 * tr.scale;
              ctx.fillStyle = viol2 ? "rgba(239, 68, 68, 0.25)" : "rgba(245, 158, 11, 0.14)";
              ctx.fillRect(cp.sx, cp.sy + ch, cw, bhPx);
              ctx.strokeRect(cp.sx, cp.sy + ch, cw, bhPx);
            }
            ctx.restore();
          }
        }

        // Exact CNC Backplate Drilling Holes in 2D CAD
        if (state.layers.cnc_holes) {
          var holes2 = ROOT.State.getComponentMountingHolesPlate(comp);
          ctx.save();
          ctx.strokeStyle = "#22D3EE";
          ctx.fillStyle = "#22D3EE";
          ctx.lineWidth = 1.2;
          for (var hi2 = 0; hi2 < holes2.length; hi2++) {
            var hp2 = this._plateToScreen2D(state, holes2[hi2].x, holes2[hi2].y);
            var rad2 = Math.max(2.5, (holes2[hi2].dia_mm / 2) * tr.scale);
            ctx.beginPath();
            ctx.arc(hp2.sx, hp2.sy, rad2, 0, Math.PI * 2);
            ctx.moveTo(hp2.sx - rad2 - 3, hp2.sy); ctx.lineTo(hp2.sx + rad2 + 3, hp2.sy);
            ctx.moveTo(hp2.sx, hp2.sy - rad2 - 3); ctx.lineTo(hp2.sx, hp2.sy + rad2 + 3);
            ctx.stroke();
            if (hi2 === 0 && tr.scale >= 0.4 && !spec.din_rail) {
              ctx.font = "8px monospace";
              ctx.fillText("Ø" + holes2[hi2].dia_mm, hp2.sx + rad2 + 3, hp2.sy - 2);
            }
          }
          ctx.restore();
        }

        // Clickable terminals when wiring / reconnecting tool active
        if (this._shouldShowTerminals()) {
          var tTerms = this._getCompTerminals(spec);
          for (var tt = 0; tt < tTerms.length; tt++) {
            var tc = ROOT.State.getTerminalCoords3D(comp, tTerms[tt]);
            var ts = this._plateToScreen2D(state, tc.x, tc.y);
            this.terminalHits.push({ compUid: comp.uid, termLabel: tTerms[tt], compTag: comp.tag, sx: ts.sx, sy: ts.sy });
            var isSrc2 = this.wireSource && this.wireSource.compUid === comp.uid && this.wireSource.termLabel === tTerms[tt];
            var isHov2 = this.hoverTerminal && this.hoverTerminal.compUid === comp.uid && this.hoverTerminal.termLabel === tTerms[tt];
            ctx.save();
            ctx.beginPath();
            ctx.arc(ts.sx, ts.sy, isSrc2 || isHov2 ? 6 : 4.5, 0, Math.PI * 2);
            ctx.fillStyle = isSrc2 || isHov2 ? "#FACC15" : "#4ADE80";
            ctx.fill();
            ctx.strokeStyle = "#0F172A";
            ctx.lineWidth = 1.1;
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    }

    // 6. Copper Busbars + Draggable Vertex Grips
    if (state.layers.busbars) {
      for (var b = 0; b < state.busbars.length; b++) {
        var bb = state.busbars[b];
        if (!bb.points || bb.points.length < 2) continue;
        var isSelB = state.selection && state.selection.type === "busbar" && state.selection.uid === bb.uid;
        var sPts = bb.points.map(function (pt) { return this._plateToScreen2D(state, pt.x, pt.y); }.bind(this));
        var lw = Math.max(4, (bb.width_mm || 25) * tr.scale * 0.55);

        ctx.save();
        ctx.strokeStyle = isSelB ? "#FBBF24" : "#D97736";
        ctx.lineWidth = lw;
        ctx.lineCap = "butt";
        ctx.lineJoin = "miter";
        ctx.beginPath();
        ctx.moveTo(sPts[0].sx, sPts[0].sy);
        for (var k = 1; k < sPts.length; k++) ctx.lineTo(sPts[k].sx, sPts[k].sy);
        ctx.stroke();
        ctx.strokeStyle = "#FEF08A";
        ctx.lineWidth = 1;
        ctx.stroke();
        if (sPts.length >= 2 && Math.hypot(sPts[1].sx - sPts[0].sx, sPts[1].sy - sPts[0].sy) >= 65) {
          ctx.fillStyle = "#FEF3C7";
          ctx.font = "bold 9px Consolas,monospace";
          ctx.textAlign = "center";
          ctx.fillText(bb.tag + " (" + bb.spec_label + " • " + bb.ampacity_a + "A)", (sPts[0].sx + sPts[1].sx) / 2, (sPts[0].sy + sPts[1].sy) / 2 - lw * 0.7 - 3);
        }
        ctx.restore();

        // Hit box & vertex grips
        for (var s = 0; s < sPts.length - 1; s++) {
          this.hitBoxes.push({
            type: "busbar", uid: bb.uid,
            x1: Math.min(sPts[s].sx, sPts[s + 1].sx) - lw, y1: Math.min(sPts[s].sy, sPts[s + 1].sy) - lw,
            x2: Math.max(sPts[s].sx, sPts[s + 1].sx) + lw, y2: Math.max(sPts[s].sy, sPts[s + 1].sy) + lw
          });
        }
        if (isSelB || this.toolMode === "select") {
          for (var g = 0; g < sPts.length; g++) {
            this.busbarVertexHits.push({ uid: bb.uid, index: g, sx: sPts[g].sx, sy: sPts[g].sy });
            ctx.save();
            ctx.fillStyle = isSelB ? "#FACC15" : "#F59E0B";
            ctx.strokeStyle = "#0F172A";
            ctx.fillRect(sPts[g].sx - 4, sPts[g].sy - 4, 8, 8);
            ctx.strokeRect(sPts[g].sx - 4, sPts[g].sy - 4, 8, 8);
            ctx.restore();
          }
        }
      }
    }

    // 7. Routed Wires + Ferrule Coding Tags
    if (state.layers.wires) {
      for (var wi = 0; wi < state.wires.length; wi++) {
        var wr = state.wires[wi];
        if (!wr.route_pts || wr.route_pts.length < 2) continue;
        if (ROOT.State.isComponentVisibleInLayers) {
          var fc2 = ROOT.State.findCompByUid(wr.from_uid);
          var tc2 = ROOT.State.findCompByUid(wr.to_uid);
          if ((fc2 && !ROOT.State.isComponentVisibleInLayers(fc2, state.layers)) ||
              (tc2 && !ROOT.State.isComponentVisibleInLayers(tc2, state.layers))) {
            continue;
          }
        }
        var isSelW = state.selection && state.selection.type === "wire" && state.selection.uid === wr.uid;
        var isTrW = trace ? !!trace.wireUids[wr.uid] : true;
        var wPts = wr.route_pts.map(function (pt) { return this._plateToScreen2D(state, pt.x, pt.y); }.bind(this));
        this.wireHitPaths.push({ uid: wr.uid, pts: wPts });

        ctx.save();
        ctx.globalAlpha = trace ? (isTrW ? 1.0 : 0.16) : 0.96;
        var cableW2 = this._getCableStrokePx(wr.size_mm2, isSelW || (trace && isTrW));
        this._strokeSmoothWireAndCaps(ctx, wPts, cableW2, wr.color_hex || "#F97316", isSelW, parseFloat(wr.size_mm2) || 4);

        if (isSelW && wPts.length >= 2) {
          var we0 = wPts[0], we1 = wPts[wPts.length - 1];
          this.wireEndHits.push({ uid: wr.uid, endSide: "from", sx: we0.sx, sy: we0.sy });
          this.wireEndHits.push({ uid: wr.uid, endSide: "to", sx: we1.sx, sy: we1.sy });
          ctx.save();
          ctx.beginPath(); ctx.arc(we0.sx, we0.sy, 6, 0, Math.PI * 2);
          ctx.fillStyle = "#22C55E"; ctx.fill();
          ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.beginPath(); ctx.arc(we1.sx, we1.sy, 6, 0, Math.PI * 2);
          ctx.fillStyle = "#38BDF8"; ctx.fill();
          ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.restore();
        }
        if (isSelW && wPts.length >= 3) {
          for (var wvi2 = 1; wvi2 < wPts.length - 1; wvi2++) {
            var wp2 = wPts[wvi2];
            this.wireVertexHits.push({ uid: wr.uid, index: wvi2, sx: wp2.sx, sy: wp2.sy });
            ctx.save();
            ctx.fillStyle = "#FACC15";
            ctx.strokeStyle = "#0F172A";
            ctx.lineWidth = 1.2;
            ctx.fillRect(wp2.sx - 4.5, wp2.sy - 4.5, 9, 9);
            ctx.strokeRect(wp2.sx - 4.5, wp2.sy - 4.5, 9, 9);
            ctx.restore();
          }
        }

        var mid = wPts[0];
        ctx.font = "bold 9px monospace";
        var bw2 = ctx.measureText(wr.code).width + 6;
        ctx.fillStyle = "#FACC15";
        ctx.fillRect(mid.sx - bw2 / 2, mid.sy - 6, bw2, 12);
        ctx.fillStyle = "#0F172A";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(wr.code, mid.sx, mid.sy);
        ctx.restore();
      }
    }

    // 7b. Inner Hinged Door / Deadfront Cutouts in 2D CAD
    if (state.layers.inner_door !== false) {
      ctx.save();
      var id2Pt = this._plateToScreen2D(state, -pl.offset_x_mm + 14, -pl.offset_y_mm + enc.height_mm - 14);
      var id2W = (enc.width_mm - 28) * tr.scale;
      var id2H = (enc.height_mm - 28) * tr.scale;
      ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([8, 4]);
      ctx.strokeRect(id2Pt.sx, id2Pt.sy, id2W, id2H);
      var cuts2 = ROOT.State.getInnerDoorCutouts();
      for (var c2i = 0; c2i < cuts2.length; c2i++) {
        var ct2 = cuts2[c2i];
        var cp2 = this._plateToScreen2D(state, ct2.x_mm, ct2.y_mm + ct2.h_mm);
        if (ct2.kind === "meter_cutout") {
          ctx.setLineDash([]);
          ctx.strokeStyle = "#22D3EE";
          ctx.lineWidth = 1.8;
          ctx.strokeRect(cp2.sx, cp2.sy, ct2.w_mm * tr.scale, ct2.h_mm * tr.scale);
          ctx.fillStyle = "#22D3EE";
          ctx.font = "bold 8px Consolas,monospace";
          ctx.textAlign = "center";
          ctx.fillText("Cutout " + ct2.w_mm + "×" + ct2.h_mm, cp2.sx + (ct2.w_mm * tr.scale) / 2, cp2.sy - 6);
        } else {
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = "rgba(203, 213, 225, 0.45)";
          ctx.lineWidth = 0.9;
          ctx.strokeRect(cp2.sx, cp2.sy, ct2.w_mm * tr.scale, ct2.h_mm * tr.scale);
        }
      }
      ctx.restore();
    }

    // 8. Cyan Alignment Snap Guides during Drag / Drop
    if (this.snapGuides.railY !== null) {
      var sg = this._plateToScreen2D(state, 0, this.snapGuides.railY);
      ctx.save();
      ctx.strokeStyle = "#22D3EE";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(tr.originX, sg.sy);
      ctx.lineTo(tr.originX + pl.width_mm * tr.scale, sg.sy);
      ctx.stroke();
      ctx.restore();
    }
    if (this.snapGuides.snapX !== null) {
      var sxG = this._plateToScreen2D(state, this.snapGuides.snapX, 0);
      ctx.save();
      ctx.strokeStyle = "#3DCD58";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(sxG.sx, tr.originY);
      ctx.lineTo(sxG.sx, tr.originY - pl.height_mm * tr.scale);
      ctx.stroke();
      ctx.restore();
    }
  };

  Engine.prototype._renderSLD = function (state) {
    var ctx = this.ctx;
    var cx = this.cssW / 2 + this.cam2d.panX;
    var topY = 58 + this.cam2d.panY;

    // Find incoming main breaker (ACB / highest MCCB)
    var mains = [], feeders = [], downstream = [];
    for (var i = 0; i < state.components.length; i++) {
      var c = state.components[i];
      var s = ROOT.State.getCompSpec(c);
      if (!s) continue;
      if (c.tag.indexOf("MAIN") >= 0 || s.category === "acb") mains.push({ c: c, s: s });
      else if (s.category === "mccb" || s.category === "mcb" || s.category === "rccb" || s.category === "fuse" || s.category === "overload") feeders.push({ c: c, s: s });
      else downstream.push({ c: c, s: s });
    }
    if (mains.length === 0 && feeders.length > 0) mains.push(feeders.shift());

    // Header
    ctx.save();
    ctx.fillStyle = "#94A3B8";
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SINGLE LINE DIAGRAM (SLD) — " + state.panelName + " (" + state.enclosure.series + ")", cx, topY - 26);

    // Main Incomer
    var mainBusY = topY + 125;
    if (mains.length > 0) {
      var m = mains[0];
      ctx.strokeStyle = "#3DCD58";
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(cx, topY); ctx.lineTo(cx, mainBusY); ctx.stroke();
      ctx.fillStyle = "#1E293B";
      ctx.strokeStyle = "#3DCD58";
      ctx.fillRect(cx - 56, topY + 26, 112, 46);
      ctx.strokeRect(cx - 56, topY + 26, 112, 46);
      this.hitBoxes.push({ type: "component", uid: m.c.uid, x1: cx - 56, y1: topY + 26, x2: cx + 56, y2: topY + 72 });
      ctx.fillStyle = "#F8FAFC";
      ctx.font = "bold 12px monospace";
      ctx.fillText(m.c.tag + " (" + m.s.rated_amps + "A)", cx, topY + 46);
      ctx.fillStyle = "#94A3B8";
      ctx.font = "10px monospace";
      ctx.fillText(m.s.part_number, cx, topY + 62);
    }

    // Main Copper Busbar Line
    var items = feeders.slice(0, 12);
    var spacing = Math.max(78, Math.min(120, (this.cssW - 100) / Math.max(1, items.length)));
    var busW = Math.max(260, (items.length - 1) * spacing + 90);
    ctx.strokeStyle = "#D97736";
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(cx - busW / 2, mainBusY); ctx.lineTo(cx + busW / 2, mainBusY); ctx.stroke();

    var busLabel = state.busbars.length > 0 ? state.busbars[0].spec_label + " (" + state.busbars[0].ampacity_a + "A)" : "Main Copper Busbar";
    ctx.fillStyle = "#FBBF24";
    ctx.font = "bold 11px monospace";
    ctx.fillText(busLabel, cx, mainBusY - 12);

    // Branch Feeders + Downstream Linked Loads
    var startX = cx - ((items.length - 1) * spacing) / 2;
    for (var fi = 0; fi < items.length; fi++) {
      var fd = items[fi];
      var fx = items.length === 1 ? cx : (startX + fi * spacing);
      var by = mainBusY + 55;
      ctx.strokeStyle = "#38BDF8";
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(fx, mainBusY); ctx.lineTo(fx, by + 95); ctx.stroke();

      var isSelF = state.selection && state.selection.type === "component" && state.selection.uid === fd.c.uid;
      ctx.fillStyle = "#1E293B";
      ctx.strokeStyle = isSelF ? "#FACC15" : "#38BDF8";
      ctx.fillRect(fx - 34, by, 68, 42);
      ctx.strokeRect(fx - 34, by, 68, 42);
      this.hitBoxes.push({ type: "component", uid: fd.c.uid, x1: fx - 34, y1: by, x2: fx + 34, y2: by + 42 });

      ctx.fillStyle = "#F8FAFC";
      ctx.font = "bold 10px monospace";
      ctx.fillText(fd.c.tag, fx, by + 16);
      ctx.fillStyle = "#4ADE80";
      ctx.font = "9px monospace";
      ctx.fillText(fd.s.rated_amps + "A " + fd.s.category.toUpperCase(), fx, by + 31);

      // Find first connected downstream device via wires
      var linked = null, wireCode = "";
      for (var w = 0; w < state.wires.length; w++) {
        if (state.wires[w].from_uid === fd.c.uid) {
          linked = ROOT.State.findCompByUid(state.wires[w].to_uid);
          wireCode = state.wires[w].code;
          break;
        }
      }
      if (linked) {
        var ls = ROOT.State.getCompSpec(linked);
        var dy = by + 95;
        ctx.fillStyle = "#0F172A";
        ctx.strokeStyle = "#F97316";
        ctx.fillRect(fx - 34, dy, 68, 36);
        ctx.strokeRect(fx - 34, dy, 68, 36);
        this.hitBoxes.push({ type: "component", uid: linked.uid, x1: fx - 34, y1: dy, x2: fx + 34, y2: dy + 36 });
        ctx.fillStyle = "#FACC15";
        ctx.font = "9px monospace";
        ctx.fillText("[" + wireCode + "]", fx, by + 68);
        ctx.fillStyle = "#F8FAFC";
        ctx.font = "bold 10px monospace";
        ctx.fillText(linked.tag, fx, dy + 14);
        if (ls) {
          ctx.fillStyle = "#94A3B8";
          ctx.font = "8px monospace";
          ctx.fillText(ls.part_number.slice(0, 10), fx, dy + 27);
        }
      }
    }
    ctx.restore();
  };

  Engine.prototype.render = function () {
    var ctx = this.ctx;
    var state = ROOT.State.get();
    var collisions = ROOT.State.detectCollisions();

    this.hitBoxes = [];
    this.busbarVertexHits = [];
    this.wireVertexHits = [];
    this.wireEndHits = [];
    this.wireHitPaths = [];
    this.terminalHits = [];
    this.floatingBtnHits = [];

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.direction = "ltr";

    if (this.arMode) {
      // Transparent canvas so live webcam / site wall photo shows behind 3D cabinet!
      ctx.clearRect(0, 0, this.cssW, this.cssH);
    } else if (this.studioLightBg) {
      var lgrad = ctx.createLinearGradient(0, 0, 0, this.cssH);
      lgrad.addColorStop(0, "#E2E8F0");
      lgrad.addColorStop(1, "#F8FAFC");
      ctx.fillStyle = lgrad;
      ctx.fillRect(0, 0, this.cssW, this.cssH);
    } else {
      // Dark CAD gradient backdrop
      var grad = ctx.createLinearGradient(0, 0, 0, this.cssH);
      grad.addColorStop(0, "#090E1A");
      grad.addColorStop(1, "#111A2E");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.cssW, this.cssH);
    }

    if (this.viewMode === "sld") {
      this._renderSLD(state);
    } else if (this.viewMode === "2d") {
      this._render2D(state, collisions);
    } else {
      this._render3D(state, collisions);
    }

    // Live Drag Ghost Preview from Catalog
    if (this.dragGhost && this.viewMode !== "sld") {
      var gs = this._plateToScreen2D(state, this.dragGhost.x, this.dragGhost.y + this.dragGhost.spec.height_mm);
      if (this.viewMode === "2d") {
        ctx.save();
        ctx.fillStyle = "rgba(61, 205, 88, 0.35)";
        ctx.strokeStyle = "#3DCD58";
        ctx.lineWidth = 2;
        ctx.fillRect(gs.sx, gs.sy, this.dragGhost.spec.width_mm * gs.scale, this.dragGhost.spec.height_mm * gs.scale);
        ctx.strokeRect(gs.sx, gs.sy, this.dragGhost.spec.width_mm * gs.scale, this.dragGhost.spec.height_mm * gs.scale);
        ctx.restore();
      }
    }

    // Live Rubberband Wire / Busbar Draft
    if (this.wireSource && this.viewMode !== "sld") {
      var srcC = ROOT.State.findCompByUid(this.wireSource.compUid);
      if (srcC) {
        var tc = ROOT.State.getTerminalCoords3D(srcC, this.wireSource.termLabel);
        var ss;
        if (this.viewMode === "2d") ss = this._plateToScreen2D(state, tc.x, tc.y);
        else {
          var w3 = this._plateToWorld3D(state, tc.x, tc.y, tc.z);
          ss = this._projectWorld(state, w3.x, w3.y, w3.z);
        }
        ctx.save();
        ctx.strokeStyle = ROOT.State.PHASE_COLORS[this.wirePhase] || "#FACC15";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(ss.sx, ss.sy);
        ctx.lineTo(this.mouseScreen.x, this.mouseScreen.y);
        ctx.stroke();
        ctx.restore();
      }
    }
    if (this.busbarDraft && this.viewMode !== "sld") {
      var b1, b2;
      if (this.viewMode === "2d") {
        b1 = this._plateToScreen2D(state, this.busbarDraft.x1, this.busbarDraft.y1);
        b2 = this._plateToScreen2D(state, this.busbarDraft.x2, this.busbarDraft.y2);
      } else {
        var bw1 = this._plateToWorld3D(state, this.busbarDraft.x1, this.busbarDraft.y1, 48);
        var bw2 = this._plateToWorld3D(state, this.busbarDraft.x2, this.busbarDraft.y2, 48);
        b1 = this._projectWorld(state, bw1.x, bw1.y, bw1.z);
        b2 = this._projectWorld(state, bw2.x, bw2.y, bw2.z);
      }
      ctx.save();
      ctx.strokeStyle = "#F59E0B";
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(b1.sx, b1.sy); ctx.lineTo(b2.sx, b2.sy); ctx.stroke();
      ctx.restore();
    }
    if (this.ductDraft && this.viewMode !== "sld") {
      var d1, d2;
      if (this.viewMode === "2d") {
        d1 = this._plateToScreen2D(state, this.ductDraft.x1, this.ductDraft.y1);
        d2 = this._plateToScreen2D(state, this.ductDraft.x2, this.ductDraft.y2);
      } else {
        var dw1 = this._plateToWorld3D(state, this.ductDraft.x1, this.ductDraft.y1, 32);
        var dw2 = this._plateToWorld3D(state, this.ductDraft.x2, this.ductDraft.y2, 32);
        d1 = this._projectWorld(state, dw1.x, dw1.y, dw1.z);
        d2 = this._projectWorld(state, dw2.x, dw2.y, dw2.z);
      }
      ctx.save();
      ctx.strokeStyle = "#38BDF8";
      ctx.lineWidth = 10;
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(d1.sx, d1.sy); ctx.lineTo(d2.sx, d2.sy); ctx.stroke();
      ctx.restore();
    }

    var activeRc = this.reconnectWire || (this.drag && this.drag.type === "reconnect_wire_end" ? this.drag : null);
    if (activeRc && this.viewMode !== "sld") {
      var rcWire = ROOT.State.findWireByUid(activeRc.uid);
      if (rcWire) {
        var anchorUid = activeRc.endSide === "from" ? rcWire.to_uid : rcWire.from_uid;
        var anchorTerm = activeRc.endSide === "from" ? rcWire.to_term : rcWire.from_term;
        var anchorComp = ROOT.State.findCompByUid(anchorUid);
        if (anchorComp) {
          var ac = ROOT.State.getTerminalCoords3D(anchorComp, anchorTerm);
          var asPt;
          if (this.viewMode === "2d") asPt = this._plateToScreen2D(state, ac.x, ac.y);
          else {
            var aw3 = this._plateToWorld3D(state, ac.x, ac.y, ac.z);
            asPt = this._projectWorld(state, aw3.x, aw3.y, aw3.z);
          }
          var destPt = this.hoverTerminal ? { x: this.hoverTerminal.sx, y: this.hoverTerminal.sy } : this.mouseScreen;
          ctx.save();
          ctx.strokeStyle = activeRc.endSide === "from" ? "#22C55E" : "#38BDF8";
          ctx.lineWidth = 2.6;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(asPt.sx, asPt.sy);
          ctx.lineTo(destPt.x, destPt.y);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    if (this._shouldShowTerminals() && this.hoverTerminal && this.viewMode !== "sld") {
      var ht = this.hoverTerminal;
      var htTxt = (ht.compTag || "") + " : " + ht.termLabel;
      ctx.save();
      ctx.font = "bold 10px Consolas,monospace";
      var htw = ctx.measureText(htTxt).width + 12;
      var htx = Math.min(this.cssW - htw - 6, Math.max(6, ht.sx - htw / 2));
      var hty = Math.max(6, ht.sy - 24);
      ctx.fillStyle = "#0F172A";
      ctx.strokeStyle = "#FACC15";
      ctx.lineWidth = 1.2;
      ctx.fillRect(htx, hty, htw, 17);
      ctx.strokeRect(htx, hty, htw, 17);
      ctx.fillStyle = "#FACC15";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(htTxt, htx + htw / 2, hty + 8.5);
      ctx.restore();
    }

    // Floating quick-action toolbar above selected component (DIN | Plate | Wire | Dup | Del)
    if (!this.drag && this.viewMode !== "sld" && state.selection && state.selection.type === "component") {
      this._drawFloatingActionBar(ctx, state);
    }

    // AR Mode real-world laser framing overlay
    if (this.arMode && state.enclosure) {
      this._drawArHudOverlay(ctx, state);
    }

    ctx.restore();
  };

  Engine.prototype._traceRoundedWirePath = function (ctx, pts, maxRadius, ox, oy) {
    if (!pts || pts.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].sx + ox, pts[0].sy + oy);
    if (pts.length === 2) {
      ctx.lineTo(pts[1].sx + ox, pts[1].sy + oy);
      return;
    }
    for (var i = 1; i < pts.length - 1; i++) {
      var prev = pts[i - 1], cur = pts[i], nxt = pts[i + 1];
      var d1 = Math.hypot(cur.sx - prev.sx, cur.sy - prev.sy);
      var d2 = Math.hypot(nxt.sx - cur.sx, nxt.sy - cur.sy);
      var r = Math.max(0, Math.min(maxRadius, d1 * 0.42, d2 * 0.42));
      if (r < 1.5) ctx.lineTo(cur.sx + ox, cur.sy + oy);
      else ctx.arcTo(cur.sx + ox, cur.sy + oy, nxt.sx + ox, nxt.sy + oy, r);
    }
    var last = pts[pts.length - 1];
    ctx.lineTo(last.sx + ox, last.sy + oy);
  };

  Engine.prototype._drawFloatingActionBar = function (ctx, state) {
    var sel = state.selection;
    var hb = null;
    for (var i = 0; i < this.hitBoxes.length; i++) {
      if (this.hitBoxes[i].type === "component" && this.hitBoxes[i].uid === sel.uid) { hb = this.hitBoxes[i]; break; }
    }
    if (!hb) return;
    var btns = [
      { action: "din", label: "DIN" },
      { action: "plate", label: "Plate" },
      { action: "wire", label: "🔌" },
      { action: "dup", label: "⧉" },
      { action: "del", label: "🗑" }
    ];
    var bw = 38, bh = 22, gap = 3;
    var totalW = btns.length * bw + (btns.length - 1) * gap + 10;
    var barX = Math.max(8, Math.min(this.cssW - totalW - 8, ((hb.x1 + hb.x2) / 2) - totalW / 2));
    var barY = Math.max(8, hb.y1 - 32);

    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.strokeStyle = "#38BDF8";
    ctx.lineWidth = 1.2;
    if (ctx.roundRect) {
      ctx.beginPath(); ctx.roundRect(barX, barY, totalW, bh + 6, 7); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillRect(barX, barY, totalW, bh + 6); ctx.strokeRect(barX, barY, totalW, bh + 6);
    }
    var curX = barX + 5;
    for (var b = 0; b < btns.length; b++) {
      var bx1 = curX, by1 = barY + 3, bx2 = bx1 + bw, by2 = by1 + bh;
      this.floatingBtnHits.push({ uid: sel.uid, action: btns[b].action, x1: bx1, y1: by1, x2: bx2, y2: by2 });
      ctx.fillStyle = btns[b].action === "del" ? "#7F1D1D" : "#1E293B";
      ctx.fillRect(bx1, by1, bw, bh);
      ctx.fillStyle = "#F8FAFC";
      ctx.font = "bold 10px Segoe UI,sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(btns[b].label, (bx1 + bx2) / 2, (by1 + by2) / 2);
      curX += bw + gap;
    }
    ctx.restore();
  };

  Engine.prototype._drawArHudOverlay = function (ctx, state) {
    var enc = state.enclosure;
    ctx.save();
    ctx.strokeStyle = "rgba(61, 205, 88, 0.72)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 6]);
    var m = 22;
    ctx.strokeRect(m, m, this.cssW - m * 2, this.cssH - m * 2);
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
    ctx.fillRect(m + 8, m + 8, 305, 26);
    ctx.fillStyle = "#4ADE80";
    ctx.font = "bold 11.5px Consolas,monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("AR 1:1 WALL SCALE | " + enc.width_mm + "x" + enc.height_mm + "x" + enc.depth_mm + " mm", m + 16, m + 21);
    ctx.restore();
  };

  Engine.prototype.getStandardViewSpecs = function () {
    return [
      { key: "front", label: "الواجهة الأمامية (Front Elevation)", shortLabel: "FRONT ELEVATION", viewMode: "3d", yawDeg: 0, pitchDeg: 0, zoom: 0.80, panX: 0, panY: -18 },
      { key: "iso_right", label: "منظور 3D أيزومترك يمين (Iso 3D Right)", shortLabel: "ISO 3D (FRONT-RIGHT)", viewMode: "3d", yawDeg: -28, pitchDeg: 16, zoom: 0.80, panX: 0, panY: -18 },
      { key: "iso_left", label: "منظور 3D أيزومترك يسار (Iso 3D Left)", shortLabel: "ISO 3D (FRONT-LEFT)", viewMode: "3d", yawDeg: 28, pitchDeg: 16, zoom: 0.80, panX: 0, panY: -18 },
      { key: "realistic_closed", label: "الشكل الخارجي الواقعي مغلق (RAL-7035 Closed)", shortLabel: "EXTERNAL CABINET (CLOSED)", viewMode: "3d", yawDeg: -26, pitchDeg: 14, zoom: 0.80, panX: 0, panY: -18, facesOverride: { left_solid: true, right_solid: true, top_solid: true, bottom_solid: true, back_solid: true, outer_door_solid: true, inner_door_solid: true, outer_door_open: false, inner_door_open: false } },
      { key: "realistic_open", label: "أبواب مفتوحة مع التقفيلة (Doors Open)", shortLabel: "DOORS OPEN (INTERNAL ACCESS)", viewMode: "3d", yawDeg: -26, pitchDeg: 14, zoom: 0.78, panX: 46, panY: -18, facesOverride: { left_solid: true, right_solid: false, top_solid: true, bottom_solid: true, back_solid: true, outer_door_solid: true, inner_door_solid: true, outer_door_open: true, inner_door_open: true } },
      { key: "side", label: "قطاع جانبي للأعماق (Side Section Depth)", shortLabel: "SIDE SECTION (Z-DEPTH)", viewMode: "3d", yawDeg: -88, pitchDeg: 4, zoom: 0.80, panX: 0, panY: -18, facesOverride: { left_solid: false, right_solid: false, top_solid: false, bottom_solid: true, back_solid: true, outer_door_solid: false, inner_door_solid: false, outer_door_open: false, inner_door_open: false } },
      { key: "top", label: "مسقط علوي (Top Plan View)", shortLabel: "TOP PLAN (W x D)", viewMode: "3d", yawDeg: 0, pitchDeg: 84, zoom: 0.80, panX: 0, panY: -14, facesOverride: { top_solid: false } },
      { key: "cad_2d", label: "المسقط الهندسي الداخلي (2D CAD 1:1)", shortLabel: "2D INTERNAL LAYOUT", viewMode: "2d", zoom: 0.88, panX: 0, panY: -12 },
      { key: "sld", label: "المخطط الكهربائي الأحادي (SLD)", shortLabel: "SINGLE LINE DIAGRAM (SLD)", viewMode: "sld", zoom: 0.94, panX: 0, panY: -10 }
    ];
  };

  Engine.prototype._drawDimSegment = function (c, x1, y1, x2, y2, nx, ny, label) {
    var ox1 = x1 + nx * 24, oy1 = y1 + ny * 24;
    var ox2 = x2 + nx * 24, oy2 = y2 + ny * 24;
    if (Math.hypot(ox2 - ox1, oy2 - oy1) < 28) return;
    c.save();
    c.strokeStyle = "rgba(56, 189, 248, 0.72)";
    c.lineWidth = 1.0;
    c.setLineDash([3, 3]);
    c.beginPath();
    c.moveTo(x1, y1); c.lineTo(ox1 + nx * 5, oy1 + ny * 5);
    c.moveTo(x2, y2); c.lineTo(ox2 + nx * 5, oy2 + ny * 5);
    c.stroke();

    c.setLineDash([]);
    c.strokeStyle = "#3DCD58";
    c.lineWidth = 1.7;
    c.beginPath(); c.moveTo(ox1, oy1); c.lineTo(ox2, oy2); c.stroke();

    var ang = Math.atan2(oy2 - oy1, ox2 - ox1);
    var drawArrow = function (ax, ay, dir) {
      c.beginPath();
      c.moveTo(ax, ay);
      c.lineTo(ax + Math.cos(ang + dir * 2.75) * 8, ay + Math.sin(ang + dir * 2.75) * 8);
      c.lineTo(ax + Math.cos(ang - dir * 2.75) * 8, ay + Math.sin(ang - dir * 2.75) * 8);
      c.closePath();
      c.fillStyle = "#3DCD58";
      c.fill();
    };
    drawArrow(ox1, oy1, -1);
    drawArrow(ox2, oy2, 1);

    var mx = (ox1 + ox2) / 2, my = (oy1 + oy2) / 2;
    c.font = "bold 12px Consolas,monospace";
    var tw = c.measureText(label).width + 12;
    c.fillStyle = "#0F172A";
    c.strokeStyle = "#3DCD58";
    c.lineWidth = 1.2;
    c.fillRect(mx - tw / 2, my - 10, tw, 20);
    c.strokeRect(mx - tw / 2, my - 10, tw, 20);
    c.fillStyle = "#4ADE80";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(label, mx, my);
    c.restore();
  };

  Engine.prototype._drawExportOverlay = function (outCanvas, state, spec, showDimensions) {
    var c = outCanvas.getContext("2d");
    var w = outCanvas.width, h = outCanvas.height;
    var enc = state.enclosure, pl = state.plate;

    if (showDimensions && spec.viewMode !== "sld" && spec.viewMode !== "2d") {
      var x0 = -pl.offset_x_mm, y0 = -pl.offset_y_mm;
      var x1 = x0 + enc.width_mm, y1 = y0 + enc.height_mm;
      var zF = enc.depth_mm - 45, zB = -45;
      var isSideView = Math.abs(Math.abs(this.cam.yawDeg) - 90) <= 18;
      var wBL = this._plateToWorld3D(state, x0, y0, zF);
      var wBR = this._plateToWorld3D(state, x1, y0, zF);
      var wTR = this._plateToWorld3D(state, x1, y1, zF);
      var wBRB = this._plateToWorld3D(state, x1, y0, zB);
      var pBL = this._projectWorld(state, wBL.x, wBL.y, wBL.z);
      var pBR = this._projectWorld(state, wBR.x, wBR.y, wBR.z);
      var pTR = this._projectWorld(state, wTR.x, wTR.y, wTR.z);
      var pBRB = this._projectWorld(state, wBRB.x, wBRB.y, wBRB.z);
      if (isSideView) {
        this._drawDimSegment(c, pBRB.sx, pBRB.sy, pBR.sx, pBR.sy, 0, 1, "D = " + enc.depth_mm + " mm");
        this._drawDimSegment(c, pBR.sx, pBR.sy, pTR.sx, pTR.sy, 1, 0, "H = " + enc.height_mm + " mm");
      } else {
        if (Math.hypot(pBR.sx - pBL.sx, pBR.sy - pBL.sy) >= 40) {
          this._drawDimSegment(c, pBL.sx, pBL.sy, pBR.sx, pBR.sy, 0, 1, "W = " + enc.width_mm + " mm");
        }
        if (Math.hypot(pTR.sx - pBR.sx, pTR.sy - pBR.sy) >= 40) {
          this._drawDimSegment(c, pBR.sx, pBR.sy, pTR.sx, pTR.sy, 1, 0, "H = " + enc.height_mm + " mm");
        }
        if (Math.hypot(pBRB.sx - pBR.sx, pBRB.sy - pBR.sy) >= 28) {
          this._drawDimSegment(c, pBR.sx, pBR.sy, pBRB.sx, pBRB.sy, 0.4, 0.9, "D = " + enc.depth_mm + " mm");
        }
      }
    }

    // Crisp Corner View Tag
    c.save();
    var tagTitle = (spec.shortLabel || spec.key || "VIEW") + "  |  " + state.panelName + " (" + enc.width_mm + "x" + enc.height_mm + "x" + enc.depth_mm + " mm)";
    c.font = "bold 12px Consolas,monospace";
    var bw = Math.min(w - 20, c.measureText(tagTitle).width + 20);
    c.fillStyle = "rgba(15, 23, 42, 0.90)";
    c.strokeStyle = "#3DCD58";
    c.lineWidth = 1.4;
    c.fillRect(10, h - 34, bw, 24);
    c.strokeRect(10, h - 34, bw, 24);
    c.fillStyle = "#F8FAFC";
    c.textAlign = "left";
    c.textBaseline = "middle";
    c.fillText(tagTitle, 20, h - 22);
    c.restore();
  };

  Engine.prototype.captureViewSnapshots = function (specs, widthPx, heightPx, showDimensions) {
    var st = ROOT.State.get();
    var wPx = widthPx || 1200;
    var hPx = heightPx || 860;
    var savedViewMode = this.viewMode;
    var savedCam = { yawDeg: this.cam.yawDeg, pitchDeg: this.cam.pitchDeg, zoom: this.cam.zoom, panX: this.cam.panX, panY: this.cam.panY };
    var savedCam2d = { zoom: this.cam2d.zoom, panX: this.cam2d.panX, panY: this.cam2d.panY };
    var savedCanvasW = this.canvas.width, savedCanvasH = this.canvas.height;
    var savedCssW = this.cssW, savedCssH = this.cssH, savedDpr = this.dpr;
    var savedSel = st.selection;
    var savedFaces = JSON.parse(JSON.stringify(this._getEncFaces(st)));
    var savedLayers = JSON.parse(JSON.stringify(st.layers));
    var results = [];

    try {
      st.selection = null;
      this.canvas.width = wPx;
      this.canvas.height = hPx;
      this.cssW = wPx;
      this.cssH = hPx;
      this.dpr = 1;

      var list = Array.isArray(specs) && specs.length > 0 ? specs : this.getStandardViewSpecs().slice(0, 6);
      for (var i = 0; i < list.length; i++) {
        var sp = list[i];
        st.enclosureFaces = JSON.parse(JSON.stringify(savedFaces));
        st.layers = JSON.parse(JSON.stringify(savedLayers));
        if (sp.facesOverride) {
          for (var fk in sp.facesOverride) {
            if (sp.facesOverride.hasOwnProperty(fk)) st.enclosureFaces[fk] = sp.facesOverride[fk];
          }
          if (sp.facesOverride.outer_door_open || sp.facesOverride.outer_door_solid) st.layers.door = true;
          if (sp.facesOverride.inner_door_open || sp.facesOverride.inner_door_solid) st.layers.inner_door = true;
        }
        this.viewMode = sp.viewMode || "3d";
        if (this.viewMode === "3d") {
          this.cam.yawDeg = typeof sp.yawDeg === "number" ? sp.yawDeg : -26;
          this.cam.pitchDeg = typeof sp.pitchDeg === "number" ? sp.pitchDeg : 16;
          this.cam.zoom = typeof sp.zoom === "number" ? sp.zoom : 0.88;
          this.cam.panX = typeof sp.panX === "number" ? sp.panX : 0;
          this.cam.panY = typeof sp.panY === "number" ? sp.panY : 0;
        } else {
          this.cam2d.zoom = typeof sp.zoom === "number" ? sp.zoom : 0.9;
          this.cam2d.panX = typeof sp.panX === "number" ? sp.panX : 0;
          this.cam2d.panY = typeof sp.panY === "number" ? sp.panY : 0;
        }

        this.render();
        this._drawExportOverlay(this.canvas, st, sp, showDimensions !== false);
        var copyCanvas = document.createElement("canvas");
        copyCanvas.width = wPx;
        copyCanvas.height = hPx;
        copyCanvas.getContext("2d").drawImage(this.canvas, 0, 0);
        results.push({
          key: sp.key,
          label: sp.label,
          shortLabel: sp.shortLabel || sp.key,
          canvas: copyCanvas,
          dataUrl: this.canvas.toDataURL("image/png"),
          width: wPx,
          height: hPx
        });
      }
    } finally {
      st.selection = savedSel;
      st.enclosureFaces = savedFaces;
      st.layers = savedLayers;
      this.viewMode = savedViewMode;
      this.cam = savedCam;
      this.cam2d = savedCam2d;
      this.canvas.width = savedCanvasW;
      this.canvas.height = savedCanvasH;
      this.cssW = savedCssW;
      this.cssH = savedCssH;
      this.dpr = savedDpr;
      this.render();
    }
    return results;
  };

  ROOT.ViewportEngine = Engine;
})(window);
