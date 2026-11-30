# Schneider 3D Switchgear Panel Studio (v2.0.0)
### أستوديو تصميم وتصنيع اللوحات الكهربائية 3D — متوافق مع **IEC 61439 / IEC 60890 / DIN 43671** وكتالوج **Schneider EasyPact CVS 2024**

An **offline-first, zero-dependency** interactive **3D / 2D CAD / Single-Line Diagram (SLD)** electrical panelboard and switchgear layout studio built with exact 1:1 millimeter manufacturing geometry, real CNC mounting hole drilling coordinates, Arc Safety Clearances (`D1/D2/C1`), live **IEC 60890** thermal & ambient temperature derating, copper busbar bending, duct-routed ferrule-coded wiring, a built-in **AI Panel Copilot**, and direct interoperability with AutoCAD (`DXF` & `AIENGPANEL JSON`).

---

## Key Capabilities / المميزات الرئيسية

1. **Official 2024 Schneider Electric EasyPact CVS Library (29 Verified SKUs):**
   - Extracted directly from `LVED210011EN-EasyPact CVS Catalog-2024.pdf`:
     - **EasyPact CVS100BS** (`LV510934..LV510958`, 40A–100A, 3P/4P, `75/100 × 130 × 60 mm`, toggle `C3=81 mm`, `2×Ø3.65 / 4×Ø3.65 M4` CNC plate holes, `50°C` nominal rating).
     - **EasyPact CVS100 / 160 / 250 (B 25kA / F 36kA / N 50kA — TM-D & ETS 2.2)** (`105/140 × 161 × 86 mm`, toggle `C3=126 mm`, `35 mm` pole pitch, `2×Ø6 / 4×Ø6` CNC holes, safety zones `D1=35 / D2=35 / C1=5 mm`).
     - **EasyPact CVS400 / 630 (F 36kA / N 50kA / H 70kA — TM-D & ETS 2.3)** (`140/185 × 255 × 110 mm`, toggle `C3=168 mm`, `45 mm` pole pitch, `4×Ø6` CNC holes, safety zones `D1=60 / D2=60 / C1=5 mm`).
   - Plus Schneider **Acti9** (`iC60N`, `iID`, `STI`), **ComPact NSX**, **MasterPact NW/MTZ**, **TeSys Deca** (`LC1D`, `GV2ME`, `LRD`), **Altivar** (`ATV320`, `ATV630`), **Modicon M221 / ABLS**, **PowerLogic PM5350**, **Linergy TRV**, and reference **ABB / Siemens** modules.
2. **Interactive 3D Orbit, 2D CAD & Live SLD Engine (`js/engine3d.js`):**
   - Drag-and-drop components with magnetic 35mm DIN rail snapping, collision detection, and auto-organization (`Auto Organize`).
   - 9 independent CAD/Depth layers (`Door`, `Ducts Cover`, `Wires`, `Busbars`, `Components`, `DIN Rails`, `Mounting Plate`, `CNC Drilling`, `Arc Safety Zones`).
   - Exact backplate CNC crosshairs (`Ø6`, `Ø3.65 M4`) and dashed amber/red `D1/D2` safety envelopes.
3. **Copper Busbars (DIN 43671) & Duct-Aware Ferrule Wiring:**
   - 14 standard copper busbar specs (`15x3 Cu` to `2x(100x10) Cu`) with interactive endpoint stretching and 90° bend toggling.
   - 1P and 3-phase wire bundle routing through slotted trunking ducts with auto/manual ferrule recoding (`QF1-L1`, `101..`, `U1/V1/W1`), wire tracing, and cut-list calculation.
4. **IEC 60890 Thermal, External Ambient, Derating & Space Calculator (`js/panel_state.js`):**
   - Interactive external ambient temperature (`25..55°C`), installation configuration (`Free-Standing`, `Wall-Mounted`, `Bayed End`, `Bayed Mid`), and max internal ceiling temp limit.
   - Computes effective cooling surface `Ae`, `ΔT`, ceiling temp, live SVG Ambient-vs-Internal curve, automatic **ClimaSys** fan / cooling unit sizing, per-breaker **EasyPact CVS temperature derating table (`40°C..70°C`)**, busbar thermal derating, door clearance including protruding toggles (`C3`), plate utilization `%`, spare space `%`, and weight `kg`.
5. **Direct AI Panel Copilot (`🤖 AI المساعد`, `js/ai_copilot.js`):**
   - Instant **100% offline engineering agent** supporting Arabic & English commands (`فحص الأخطاء والحرارة`, `أضف قاطع CVS100BS 40A`, `حرارة خارجية 50`, `تنظيم تلقائي`, `تفعيل تخريم CNC`).
   - Optional cloud **Gemini / OpenAI Vision API** mode sending the live Digital Twin JSON + 3D canvas screenshot to inspect and edit the panel directly.
6. **Production Exports (`js/exporters.js`) & Large PDF Catalog Indexer (`EXTRACT-PDF-CATALOG.ps1`):**
   - Exports AutoCAD `.DXF` (layered CAD + CNC circles + safety zones), `CNC Drilling Table (.CSV)`, `AIENGPANEL (.JSON)`, `switchgear_3d_catalog.json`, `BOM (.CSV)`, `Wire Cut List (.CSV)`, and `3D PNG`.
   - Includes `EXTRACT-PDF-CATALOG.ps1` using built-in Windows 10/11 WinRT `Windows.Data.Pdf` + `Windows.Media.Ocr` to extract datasheets from multi-megabyte Schneider/ABB/Siemens PDF catalogs directly from disk.

---

## Quick Start (Zero Dependencies)

### Windows Local Server (Recommended)
Double-click [`START-PANEL-STUDIO-3D.bat`](START-PANEL-STUDIO-3D.bat) or run:
```powershell
powershell -ExecutionPolicy Bypass -File .\START-PANEL-STUDIO-3D.ps1 -Port 8780
```
Open `http://127.0.0.1:8780/` in Chrome or Edge. No Node.js, Python, or internet connection required.

### Static / GitHub Pages
Serve the repository root statically (all assets are relative and zero-CDN).

---

## Repository Structure

| File | Purpose |
| :--- | :--- |
| `index.html` | Main 3-column Arabic/English studio shell, view/layer controls, modals, and AI Copilot tab |
| `styles.css` | Dark industrial CAD styling with RTL/LTR bidi isolation |
| `js/catalog_schneider.js` | Component library (Acti9, NSX, MasterPact, TeSys, Altivar + 29 verified EasyPact CVS 2024 SKUs), DIN 43671 busbars, enclosures, fans, SVG generator, derating interpolation |
| `js/panel_state.js` | Single source of truth state, Undo/Redo, DIN snap, collisions, `D1/D2` safety clearances, CNC holes, duct wire router, IEC 60890 thermal & presets (`easypact_cvs_630a`, `mcc_400a`, `smdb_250a`) |
| `js/engine3d.js` | 60 FPS HTML5 Canvas 3D Orbit, 2D CAD, SLD, Side Z-depth view, CNC hole & Arc zone overlays |
| `js/exporters.js` | DXF, CNC Drilling CSV, AIENGPANEL JSON, Unified Catalog JSON, BOM CSV, Wire Cut List CSV, PNG |
| `js/ai_copilot.js` | Offline engineering audit/command parser + optional Gemini/OpenAI Vision API executor |
| `js/app.js` | UI controller, Datasheet modal, SVG thermal curve, CSV/JSON catalog importer |
| `START-PANEL-STUDIO-3D.ps1` / `.bat` | Lightweight offline `System.Net.HttpListener` launcher |
| `EXTRACT-PDF-CATALOG.ps1` | WinRT `Windows.Data.Pdf` + `Windows.Media.Ocr` local PDF catalog indexer |
| `VERIFY-AND-PUBLISH-GITHUB.ps1` | Integrity verifier (`SHA256SUMS.txt`), AST/syntax checker, and automated GitHub publisher |
