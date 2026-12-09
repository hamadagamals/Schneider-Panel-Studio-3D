(function (global) {
  "use strict";

  var ROOT = global.PanelStudio = global.PanelStudio || {};

  function ARModeController(options) {
    this.opts = options || {};
    this.engine = options.engine || null;
    this.active = false;
    this.stream = null;
    this.sourceKind = "none"; // "camera" | "virtual_wall" | "site_photo"
    this.videoEl = document.getElementById("arVideo");
    this.wallImgEl = document.getElementById("arWallImg");
    this.hudEl = document.getElementById("arHudBar");
    this.statusEl = document.getElementById("arStatusBadge");
    this.scaleInput = document.getElementById("arScaleRange");
    this.fileInput = document.getElementById("arWallFile");
    this._bindEvents();
  }

  ARModeController.prototype._bindEvents = function () {
    var self = this;
    var btnExit = document.getElementById("btnArExit");
    var btnWall = document.getElementById("btnArVirtualWall");
    var btnUpload = document.getElementById("btnArUploadWall");
    var btnCam = document.getElementById("btnArRetryCam");
    var btnSnap = document.getElementById("btnArSnapshot");
    var btnDoor = document.getElementById("btnArToggleDoor");

    if (btnExit) btnExit.addEventListener("click", function () { self.stop(); });
    if (btnWall) btnWall.addEventListener("click", function () { self.enableVirtualWall(); });
    if (btnCam) btnCam.addEventListener("click", function () { self.startCamera(); });
    if (btnUpload && this.fileInput) {
      btnUpload.addEventListener("click", function () { self.fileInput.click(); });
      this.fileInput.addEventListener("change", function (e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function (ev) { self.enableSitePhoto(ev.target.result); };
        reader.readAsDataURL(f);
        e.target.value = "";
      });
    }
    if (this.scaleInput) {
      this.scaleInput.addEventListener("input", function () {
        var val = parseFloat(this.value) || 100;
        if (self.engine) {
          self.engine.cam.zoom = Math.max(0.25, Math.min(2.2, val / 100));
          self.engine.render();
        }
        var lbl = document.getElementById("arScaleVal");
        if (lbl) lbl.textContent = Math.round(val) + "%";
      });
    }
    if (btnDoor) {
      btnDoor.addEventListener("click", function () {
        var st = ROOT.State.get();
        var openNow = !(st.enclosureFaces && st.enclosureFaces.outer_door_open);
        ROOT.State.setEnclosureFace("outer_door_open", openNow);
        ROOT.State.setEnclosureFace("outer_door_solid", true);
        if (openNow) ROOT.State.setEnclosureFace("inner_door_open", true);
      });
    }
    if (btnSnap) {
      btnSnap.addEventListener("click", function () { self.captureSnapshotPng(); });
    }
  };

  ARModeController.prototype._setBadge = function (txt) {
    if (this.statusEl) this.statusEl.textContent = txt;
  };

  ARModeController.prototype.start = function () {
    this.active = true;
    if (this.hudEl) this.hudEl.style.display = "flex";
    if (this.engine) {
      this.engine.setArMode(true);
      this.engine.fitView();
    }
    this.startCamera();
    if (this.opts.onToggle) this.opts.onToggle(true);
  };

  ARModeController.prototype.stop = function () {
    this.active = false;
    this._stopStream();
    if (this.videoEl) this.videoEl.style.display = "none";
    if (this.wallImgEl) this.wallImgEl.style.display = "none";
    if (this.hudEl) this.hudEl.style.display = "none";
    if (this.engine) this.engine.setArMode(false);
    if (this.opts.onToggle) this.opts.onToggle(false);
    if (this.opts.onStatus) this.opts.onStatus("تم الخروج من وضع AR والعودة للعرض الهندسي");
  };

  ARModeController.prototype.toggle = function () {
    if (this.active) this.stop();
    else this.start();
  };

  ARModeController.prototype._stopStream = function () {
    if (this.stream && this.stream.getTracks) {
      this.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) { } });
    }
    this.stream = null;
    if (this.videoEl) this.videoEl.srcObject = null;
  };

  ARModeController.prototype.startCamera = function () {
    var self = this;
    this._stopStream();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.enableVirtualWall("المتصفح لا يدعم كاميرا مباشرة هنا — تم تفعيل الحائط التجريبي (أو ارفع صورة موقعك)");
      return;
    }
    this._setBadge("📷 جاري تشغيل الكاميرا...");
    navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false
    }).then(function (stream) {
      if (!self.active) {
        stream.getTracks().forEach(function (t) { t.stop(); });
        return;
      }
      self.stream = stream;
      self.sourceKind = "camera";
      if (self.wallImgEl) self.wallImgEl.style.display = "none";
      if (self.videoEl) {
        self.videoEl.srcObject = stream;
        self.videoEl.style.display = "block";
        self.videoEl.play().catch(function () { });
      }
      self._setBadge("📷 AR Live Camera نشطة — اسحب اللوحة أو غيّر الحجم");
      if (self.opts.onStatus) self.opts.onStatus("وضع AR بالكاميرا نشط: وجّه الكاميرا للحائط واسحب اللوحة لتحديد المكان");
    }).catch(function () {
      self.enableVirtualWall("لم يتم رصد كاميرا متاحة — وضع الحائط الافتراضي 1:1 جاهز (أو ارفع صورة الحائط)");
    });
  };

  ARModeController.prototype.enableVirtualWall = function (msg) {
    this._stopStream();
    this.sourceKind = "virtual_wall";
    if (this.videoEl) this.videoEl.style.display = "none";
    if (this.wallImgEl) {
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720">' +
        '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0%" stop-color="#cbd5e1"/><stop offset="78%" stop-color="#94a3b8"/>' +
        '<stop offset="78%" stop-color="#475569"/><stop offset="100%" stop-color="#334155"/>' +
        '</linearGradient>' +
        '<pattern id="grid" width="80" height="80" patternUnits="userSpaceOnUse">' +
        '<path d="M 80 0 L 0 0 0 80" fill="none" stroke="rgba(15,23,42,0.12)" stroke-width="1"/>' +
        '</pattern></defs>' +
        '<rect width="1280" height="720" fill="url(#g)"/>' +
        '<rect width="1280" height="562" fill="url(#grid)"/>' +
        '<line x1="0" y1="562" x2="1280" y2="562" stroke="#1e293b" stroke-width="4"/>' +
        '<text x="36" y="42" fill="#0f172a" font-family="Consolas,monospace" font-size="18" font-weight="bold">ELECTRICAL SWITCHROOM WALL — AR 1:1 CALIBRATION GRID (80mm Pitch)</text>' +
        '</svg>';
      this.wallImgEl.src = "data:image/svg+xml;utf8," + encodeURIComponent(svg);
      this.wallImgEl.style.display = "block";
    }
    this._setBadge("🧱 وضع حائط الغرفة الافتراضي 1:1");
    if (msg && this.opts.onStatus) this.opts.onStatus(msg);
  };

  ARModeController.prototype.enableSitePhoto = function (dataUrl) {
    this._stopStream();
    this.sourceKind = "site_photo";
    if (this.videoEl) this.videoEl.style.display = "none";
    if (this.wallImgEl) {
      this.wallImgEl.src = dataUrl;
      this.wallImgEl.style.display = "block";
    }
    this._setBadge("🖼️ معاينة AR على صورة موقعك الحقيقي");
    if (this.opts.onStatus) this.opts.onStatus("تم تحميل صورة الموقع — حرك اللوحة وضبط المقياس بالمليمتر");
  };

  ARModeController.prototype.captureSnapshotPng = function () {
    var canvas = document.getElementById("panelCanvas");
    if (!canvas) return;
    var out = document.createElement("canvas");
    out.width = canvas.width;
    out.height = canvas.height;
    var octx = out.getContext("2d");
    octx.fillStyle = "#1e293b";
    octx.fillRect(0, 0, out.width, out.height);
    try {
      if (this.sourceKind === "camera" && this.videoEl && this.videoEl.readyState >= 2) {
        octx.drawImage(this.videoEl, 0, 0, out.width, out.height);
      } else if (this.wallImgEl && this.wallImgEl.style.display !== "none" && this.wallImgEl.complete) {
        octx.drawImage(this.wallImgEl, 0, 0, out.width, out.height);
      }
    } catch (e) { }
    octx.drawImage(canvas, 0, 0);
    var url = out.toDataURL("image/png");
    var a = document.createElement("a");
    a.href = url;
    a.download = "Schneider_Panel_AR_Snapshot.png";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (this.opts.onStatus) this.opts.onStatus("📸 تم حفظ صورة المعاينة AR على الجهاز");
  };

  ROOT.ARMode = ARModeController;
})(window);
