# Changelog

All notable changes to **Schneider 3D Switchgear Panel Studio** are documented in this file.

## [2.1.0] — 2026-11-30 (Full 3D/2D Busbar Control & Smarter AI Copilot)
### Added
- **Direct 3D & 2D Busbar Manipulation (`js/panel_state.js`, `js/engine3d.js`):**
  - Drag copper busbars directly by body in both **3D Isometric** (widened drag threshold to `|yaw| < 70°`) and **2D CAD** views via new `moveBusbar(uid, dx, dy, commitUndo)`.
  - Added 3D projected yellow endpoint grips (`busbarVertexHits`) so busbar ends can be stretched/shortened in **3D** just like 2D, plus fixed 3D live preview while drawing new busbars.
  - Added `rotateBusbar90(uid)` and `updateBusbarProperties(uid, patch)` (phase, depth `Z`, start/end `X1/Y1/X2/Y2`).
- **Upgraded Busbar Inspector & Keyboard Nudging (`js/app.js`):**
  - Added Phase selector, `Z` depth input, `X1/Y1/X2/Y2` coordinate inputs, quick directional nudge buttons (`↑ ↓ ← →` 20 mm), `Rotate 90°`, and global `ArrowUp/Down/Left/Right` (`15 mm` / `Shift+Arrow` `2 mm`) nudging for selected busbars and components.
- **Smarter AI Panel Copilot (`js/ai_copilot.js`):**
  - Recognizes Arabic help/how-to questions (e.g. `"لية مش عارف اتحكم في بارت النحاس"`) and gives exact control guidance without accidentally mutating the panel or dumping the full audit report.
  - Added offline & cloud actions for `move_busbar` and `rotate_busbar` (`"ارفع البارة 40"`, `"اقلب البارة رأسي"`, `"احذف البارة"`), and restricted `"add_busbar"` strictly to explicit add/draw commands.

## [2.0.1] — 2026-11-30 (Hardening, Clearance Tuning & CI Automation)
### Fixed
- **PowerShell 5.1 Native Command Guard (`VERIFY-AND-PUBLISH-GITHUB.ps1`):** Added `Invoke-NativeQuiet` so external CLI stderr output under `$ErrorActionPreference = "Stop"` does not abort `gh repo view`, `git rev-parse`, or GitHub Pages checks.
- **Zero HTTP 404 Favicon (`index.html`):** Embedded an offline `data:image/svg+xml;base64,...` SVG favicon to eliminate local server `/favicon.ico` 404 network log errors while preserving `OFFLINE_ZERO_CDN=OK`.
- **Zero-Violation `smdb_250a` Safety Clearance (`js/panel_state.js`):** Adjusted `QFMAIN` (`y=662 mm`) and busbars `BB-L1/L2/L3` (`y=586/553/520 mm`) so all 4 built-in presets pass with `0` collisions and `0` IEC safety clearance violations.

### Added
- **Offline Smoke Suite & CI Workflow Template (`tests/smoke_test.js`, `docs/ci-workflow.template.yml`):** Automated Node `vm` verification covering 76 catalog SKUs (29 EasyPact CVS 2024), 0-collision / 0-clearance across all 4 presets, 48°C `bayed_mid` thermal & ClimaSys fan sizing, Arabic AI Copilot command execution, and all 6 exporters (plus ready-to-activate GitHub Actions workflow template).

## [2.0.0] — 2026-11-29 (EasyPact CVS 2024, IEC 60890 & AI Copilot Release)
### Added
- **Verified 2024 Schneider Electric EasyPact CVS Library (`29` SKUs)** extracted directly from `LVED210011EN-EasyPact CVS Catalog-2024.pdf`:
  - `CVS100BS` (`LV510934..LV510958`, 40A–100A, 3P/4P, `75/100×130×60 mm`, `2×Ø3.65 / 4×Ø3.65 M4` backplate holes).
  - `CVS100 / 160 / 250 B/F/N` TM-D & ETS 2.2 (`LV510305..LV525506`, `105/140×161×86 mm`, toggle `C3=126 mm`, `2×Ø6 / 4×Ø6` CNC holes).
  - `CVS400 / 630 F/N/H` TM-D & ETS 2.3 (`LV540306..LV563515`, `140/185×255×110 mm`, toggle `C3=168 mm`, `4×Ø6` CNC holes).
- **Exact CNC Backplate Drilling Coordinates & Export:**
  - Precise `mounting_holes_mm` rendered in 2D CAD and 3D Viewport, exported to AutoCAD `_AI_CNC_DRILLING` DXF circles and new **`CNC Drilling Table (.CSV)`** exporter.
- **Safety / Arc Clearance Zones (`D1/D2/C1`):**
  - Interactive `safety_zones` layer and `detectSafetyClearanceViolations()` checks against nearby components and unrelated bare busbars.
- **Interactive IEC 60890 Environment, Derating & Space Calculator:**
  - External ambient temp (`25..55°C`), enclosure mounting configuration (`Free-Standing`, `Wall-Mounted`, `Bayed End`, `Bayed Mid`), max internal ceiling temp, inline SVG thermal curve, space utilization & spare area `%`, ClimaSys fan / cooling unit sizing, total weight `kg`, and per-breaker EasyPact CVS temperature derating table (`40°C..70°C`).
- **Direct AI Panel Copilot (`js/ai_copilot.js`):**
  - Built-in `🤖 AI المساعد` tab with instant offline engineering audit & natural Arabic/English modification commands, Digital Twin JSON copy, and optional Gemini / OpenAI Vision API integration.
- **Flagship Default Preset (`easypact_cvs_630a`):**
  - `MDB-EASYPACT-CVS-630A` inside `Spacial SF 1000x2000x600` showcasing 630A/400A/250A/160A/100A/CVS100BS feeders with `0 Collisions` and `0` safety clearance violations.
- **Offline PDF Catalog Indexer (`EXTRACT-PDF-CATALOG.ps1`) & GitHub Publisher (`VERIFY-AND-PUBLISH-GITHUB.ps1`).**

### Fixed
- Corrected `LV510337` specs from `CVS100B 25kA 21W` to official `EasyPact CVS100F TM100D 3P 36kA 41.1W`.
- Added Unicode LTR isolate (`\u2066...\u2069`) and CSS `unicode-bidi: isolate` guards for dimensions and badges inside RTL Arabic layouts.

## [1.0.0] — 2026-11-29 (Initial Offline 3D Studio Baseline)
- Created offline 3D/2D/SLD switchgear panelboard studio with `Acti9`, `ComPact NSX`, `MasterPact`, `TeSys`, `Altivar`, `Linergy`, DIN 43671 busbars with 90° bends, slotted duct wire routing & ferrule coding, DXF/AIENGPANEL/BOM/Cut-List exporters, and custom CSV/JSON/image module importer.
