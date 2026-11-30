# Changelog

All notable changes to **Schneider 3D Switchgear Panel Studio** are documented in this file.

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
