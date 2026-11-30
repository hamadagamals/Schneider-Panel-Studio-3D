# Autonomous Agent Handoff Instructions — `Schneider-Panel-Studio-3D` (v2.0.0)

> **CRITICAL DIRECTIVE FOR THE RECEIVING ANTIGRAVITY (GEMINI) AGENT:**
>
> 1. **Act Autonomously:** Do **NOT** ask the owner (**Hamada Gamal**) to run terminal or Git commands manually. Verify checksums, review the codebase, run available syntax/browser checks, initialize/commit the Git repository, create or push the GitHub repository (`Schneider-Panel-Studio-3D`), and verify the push end-to-end yourself.
> 2. **100% Zero-Error Handoff State:** All files in this bundle match `SHA256SUMS.txt` and `PROJECT_MANIFEST.json`, have been live-tested in Chromium (`0` console errors, `0` uncaught page errors), and have PowerShell AST `0` errors.
> 3. **Keep Offline Invariant Intact:** Never introduce external CDN `<script>`, CSS font links, or mandatory backend dependencies. Every core feature (3D/2D/SLD rendering, EasyPact CVS 2024 library, IEC 60890 thermal & derating, CNC/DXF/CSV exports, and offline AI Copilot) MUST work offline out-of-the-box.

---

## 1. Mission Overview & Repository Identity

- **Project Name:** `Schneider-Panel-Studio-3D` (`v2.0.0`)
- **Owner:** Hamada Gamal
- **Purpose:** Offline interactive 3D / 2D CAD / SLD low-voltage switchgear panelboard engineering and manufacturing studio — built around verified 2024 **Schneider Electric EasyPact CVS** datasheets (`LVED210011EN`), IEC 61439 / IEC 60890 / DIN 43671 calculations, CNC drilling coordinates, AutoCAD DXF/JSON interop (`AI-Engineer-AutoCAD`), and a live AI Panel Copilot.
- **Suggested GitHub Repo Name:** `Schneider-Panel-Studio-3D` (under owner's authenticated GitHub account via `gh`).

---

## 2. Architecture & Complete File Inventory

Plain ES5/ES6 browser scripts under shared namespace `window.PanelStudio` (loaded via `<script defer>` in strict order, zero bundler required):

1. [`index.html`](index.html): 3-column Arabic/English studio shell (`300px` Catalog | Flex 2D/3D/SLD Viewport | `345px` 4-Tab Right Pane: Inspector, Wires, BOM/Thermal, `🤖 AI المساعد`) + Datasheet, Catalog Importer, Custom Enclosure, and Quick-Wire modals.
2. [`styles.css`](styles.css): Dark industrial CAD theme with explicit `direction: ltr; unicode-bidi: isolate` guards for part numbers, dimensions (`W×H×D mm`), badges, and cursor coordinates inside RTL Arabic UI.
3. [`js/catalog_schneider.js`](js/catalog_schneider.js) (`PanelStudio.Catalog`):
   - **Base switchgear catalog** (`COMPONENTS`): Acti9 MCB/RCCB/STI, ComPact NSX, MasterPact NW/MTZ, TeSys Deca/GV2/LRD/DF10, Altivar ATV320/ATV630, Modicon ABLS/TM221, PowerLogic PM5350, Linergy TRV, ABB/Siemens reference models, PLUS **29 verified 2024 EasyPact CVS SKUs** (`catalog_source: "LVED210011EN-2024"`).
   - `COPPER_BUSBARS` (14 DIN 43671 sizes from `15x3 Cu` to `2x(100x10) Cu`), `ENCLOSURES` (Schneider Spacial CRN/SF, PrismaSeT G, Rittal AE/AX/VX25), `FANS` (`ClimaSys 85/165/300 m³/h`).
   - `interpolateDeratingAmps(spec, tempC)` and `generateComponentSvgDataUri(comp)`.
4. [`js/panel_state.js`](js/panel_state.js) (`PanelStudio.State`):
   - Reactive panel Digital Twin (`enclosure`, `plate`, `rails`, `ducts`, `components`, `busbars`, `wires`, `layers`, `environment`).
   - Magnetic 35mm DIN rail snap, collision detector (`detectCollisions`), Arc Safety Zone detector (`detectSafetyClearanceViolations`), `getComponentMountingHolesPlate`, pole-pitch aware `getTerminalCoords3D`, duct wire router & 3 ferrule schemes, IEC 60890 thermal + airflow + breaker/busbar derating + plate utilization (`computeThermalAndStats`), CSV/JSON custom importer, Undo/Redo stack (`40` steps), and 4 presets (`easypact_cvs_630a`, `mcc_400a`, `smdb_250a`, `blank_600x800`).
5. [`js/engine3d.js`](js/engine3d.js) (`PanelStudio.ViewportEngine`):
   - Pure HTML5 Canvas 2D engine doing Painter's sorted perspective **3D Orbit** (with front/side/top/back/iso presets + Z-depth Door Clearance overlay), orthogonal **2D CAD** (with grid, snap guides, terminal dots, vertex grips, CNC crosshairs, and `D1/D2` safety zones), and automatic **Single Line Diagram (SLD)**.
   - Renders `EasyPact CVS` in authentic light-grey `#CBD5E1` housing with green Schneider bar, black toggle pocket, copper lugs, and trip-unit dial/ETS LCD.
6. [`js/exporters.js`](js/exporters.js) (`PanelStudio.Exporters`):
   - AutoCAD `.DXF` (`$INSUNITS = 4` mm, `_AI_3D_00..06`, exact CNC `CIRCLE` radiuses on `_AI_CNC_DRILLING`, and `_AI_SAFETY_CLEARANCE` boxes).
   - `CNC Drilling Table (.CSV)` (`buildCncDrillingCsv`).
   - `AIENGPANEL (.JSON)` schema v2 (includes `environment`, `mounting_holes_mm`, `toggle_depth_mm`, `weight_kg`, `pole_pitch_mm`, `safety_clearance_mm`, `derating_by_temp_c`).
   - `switchgear_3d_catalog.json`, `BOM (.CSV)`, `Wire Cut List (.CSV)`, CSV Import Template, and Canvas `.PNG`.
7. [`js/ai_copilot.js`](js/ai_copilot.js) (`PanelStudio.AICopilot`):
   - Built-in offline engineering auditor (`runFullEngineeringAudit`) and Arabic/English command executor (`executeLocalCommand`).
   - Live Gemini (`generativelanguage.googleapis.com`) and OpenAI (`api.openai.com/v1/chat/completions`) Vision API integration sending live Digital Twin JSON + PNG canvas snapshot and applying ```json { "actions": [...] } ``` patches to the live panel.
8. [`js/app.js`](js/app.js) (`PanelStudio.UI`): DOM controller, `EasyPact CVS 2024` filter pill, Datasheet modal, inline thermal curve SVG builder, BOM & Derating tables, and AI Copilot tab bindings.
9. [`START-PANEL-STUDIO-3D.ps1`](START-PANEL-STUDIO-3D.ps1) & [`START-PANEL-STUDIO-3D.bat`](START-PANEL-STUDIO-3D.bat): Zero-dependency local HTTP server (`System.Net.HttpListener` on `http://127.0.0.1:8780/`).
10. [`EXTRACT-PDF-CATALOG.ps1`](EXTRACT-PDF-CATALOG.ps1): Offline WinRT `Windows.Data.Pdf` + `Windows.Media.Ocr` scanner/renderer for multi-megabyte vendor PDFs on disk (`D:\...`).
11. [`VERIFY-AND-PUBLISH-GITHUB.ps1`](VERIFY-AND-PUBLISH-GITHUB.ps1): Integrity verifier, PowerShell AST + Node syntax checker, and automated Git/GitHub CLI publisher.
12. [`SHA256SUMS.txt`](SHA256SUMS.txt) & [`PROJECT_MANIFEST.json`](PROJECT_MANIFEST.json): Complete file inventory, hashes, and verification metadata.

---

## 3. Verified 2024 EasyPact CVS Engineering Dataset (`LVED210011EN`)

Every value in `js/catalog_schneider.js` was verified directly against `D:\LVED210011EN-EasyPact CVS Catalog-2024.pdf` (162 pages):

- **EasyPact CVS100BS (Pages `F-5`, `F-11`, `F-14`, `F-18`):**
  - 3P: `75×130×60 mm` (`C3=81 mm`, `0.78 kg`), `2×Ø3.65 (M4)` diagonal (`[25, 120.5]` & `[50, 9.5]`).
  - 4P: `100×130×60 mm` (`C3=81 mm`, `1.0 kg`), `4×Ø3.65 (M4)` (`[25, 120.5]`, `[75, 120.5]`, `[25, 9.5]`, `[75, 9.5]`).
  - `25 kA @ 380/415V`, calibrated at `50°C`; SKUs: `LV510934` (40A, `19.8W`), `LV510936` (63A, `22.9W`), `LV510938` (100A 3P, `33.0W`), `LV510958` (100A 4P, `33.0W`).
- **EasyPact CVS100 / 160 / 250 (Pages `A-5`, `B-2`, `B-3`, `B-6`, `B-8`, `B-10`, `C-2`, `C-3`, `C-16`, `E-3`, `E-6`):**
  - 3P: `105×161×86 mm` (`C3=126 mm`, `35 mm` pole pitch, `2×Ø6` diagonal `[70, 143]` & `[35, 18]`).
  - 4P: `140×161×86 mm` (`C3=126 mm`, `35 mm` pole pitch, `4×Ø6` `[35, 143]`, `[105, 143]`, `[35, 18]`, `[105, 18]`).
  - Clearances: `D1=35`, `D2=35`, `C1=5 mm`.
  - SKUs: `LV510305`, `LV510307`, `LV510337` (`36kA`, `41.1W`), `LV510347`, `LV510477`, `LV510553` (`ETS 2.2`, `13.1W`), `LV516303`, `LV516333`, `LV516343`, `LV516506` (`ETS 2.2`, `27.9W`), `LV525303`, `LV525333`, `LV525343`, `LV525453`, `LV525506` (`ETS 2.2`, `57.0W`).
- **EasyPact CVS400 / 630 (Pages `A-5`, `B-2`, `B-3`, `B-6`, `B-8`, `B-10`, `C-2`, `C-3`, `C-16`, `E-15`, `E-17`):**
  - 3P: `140×255×110 mm` (`C3=168 mm`, `45 mm` pole pitch, `4×Ø6` `[47.5, 227.5]`, `[92.5, 227.5]`, `[47.5, 27.5]`, `[92.5, 27.5]`).
  - 4P: `185×255×110 mm` (`C3=168 mm`, `45 mm` pole pitch, `4×Ø6` `[47.5, 227.5]`, `[137.5, 227.5]`, `[47.5, 27.5]`, `[137.5, 27.5]`).
  - Clearances: `D1=60`, `D2=60`, `C1=5 mm`.
  - SKUs: `LV540306` (`400F TM400D`, `90.0W`), `LV540309`, `LV540316`, `LV540505` (`400F ETS 2.3`, `72.0W`), `LV540510`, `LV563307` (`630F TM630D`, `178.5W`), `LV563310`, `LV563317`, `LV563505` (`630F ETS 2.3`, `142.9W`), `LV563515`.

---

## 4. What Is Completed vs. What Is Next (Status & Backlog)

### Completed & Live-Verified on Build Host (`v2.0.0`)
- All 17 core & repo files implemented and SHA-256 checksummed (`0` mismatches).
- PowerShell AST verified (`0` errors) on `START-PANEL-STUDIO-3D.ps1`, `EXTRACT-PDF-CATALOG.ps1`, and `VERIFY-AND-PUBLISH-GITHUB.ps1`.
- Smoke-tested `EXTRACT-PDF-CATALOG.ps1` against `D:\LVED210011EN-EasyPact CVS Catalog-2024.pdf` page 15 (`93,609` bytes crisp PNG, exit code `0`).
- Live Chromium QA on `http://127.0.0.1:8780/`:
  - `0` console errors, `0` uncaught page errors across the full workflow.
  - Default `easypact_cvs_630a` preset loaded `31 Devices | 6 Bars | 18 Wires`, `0 Collisions`, `0` safety clearance violations.
  - `EasyPact CVS 2024` pill displayed all `29` verified SKUs; Datasheets `LV563505` & `LV510938` verified.
  - 2D CAD with `cnc_holes` + `safety_zones` layers checked rendered crisp cyan drilling targets and amber `D1/D2` zones.
  - Setting Ambient Temp `48°C` + `bayed_mid` raised top temp to `78°C`, updated inline SVG thermal curve, recommended `NSYCVF300M230PF`, showed `66%` Spare Space, and computed exact derating (`QFMAIN: 630A→535A`, `QF_SUB400: 400A→334A`, `QF_BS100: 100A→93A`).
  - `🤖 AI المساعد` audit passed (`0` collisions, `0` safety violations) and live command `"أضف قاطع CVS100BS 40A"` placed `QF7` (`LV510934`) -> `32 Devices`, `0 Collisions`.
  - Exports verified: `MDB-EASYPACT-CVS-630A_CNC_Drilling.csv` (`70` drilling holes across `71` CSV lines) and `MDB-EASYPACT-CVS-630A.dxf`.

### Pending / Roadmap Tasks for the Receiving Agent & Future Releases
1. **Immediate (Required Now):**
   - Run full integrity + syntax checks (`VERIFY-AND-PUBLISH-GITHUB.ps1 -VerifyOnly`, plus `node --check js/*.js` and optional headless browser smoke test if Playwright/Puppeteer is installed on workstation).
   - Initialize Git repository, commit all verified files on `main`, create GitHub repo `Schneider-Panel-Studio-3D`, push to `origin main`, and optionally enable GitHub Pages (`-EnablePages`) so the studio runs directly at `https://<user>.github.io/Schneider-Panel-Studio-3D/`.
2. **Phase 3 — Deeper Interop with `AI-Engineer-AutoCAD`:**
   - Sync exported `switchgear_3d_catalog.json` & `AIENGPANEL` schema v2 (`mounting_holes_mm`, `toggle_depth_mm`, `safety_clearance_mm`) into Hamada Gamal's `AI-Engineer-AutoCAD` repo so the AutoCAD C# `.NET` plugin (`netload`) consumes the exact 2024 EasyPact CVS holes & clearances directly.
   - Add a `localhost` bridge / file-watch sync button between `Schneider-Panel-Studio-3D` and the running AutoCAD session.
3. **Phase 4 — Additional Manufacturer 2024 PDF Catalogs:**
   - Use `EXTRACT-PDF-CATALOG.ps1` to ingest user's **ABB Tmax XT**, **Schneider ComPact NSX New Generation**, **Schneider Acti9**, and **Siemens 3VA** PDFs into dedicated JS catalog packs.
4. **Phase 5 — Multi-Column Coupled Switchboards & Automated Tests:**
   - Add multi-bay coupled Spacial SF sections with inter-section copper busbar splicing and add a committed `tests/` Playwright E2E CI workflow (`.github/workflows/ci.yml`).

---

## 5. Exact Autonomous Verification & GitHub Publish Commands

Run inside the extracted project directory (without asking the user):

```powershell
# 1. Verify SHA-256 integrity, PowerShell AST, JS syntax (node --check), and offline zero-CDN invariant
powershell -NoProfile -ExecutionPolicy Bypass -File .\VERIFY-AND-PUBLISH-GITHUB.ps1 -VerifyOnly

# 2. Review codebase or run headless browser smoke test if Playwright is present
# (Optional quick serve test on port 8781)

# 3. Publish cleanly to GitHub (creates public repo & enables GitHub Pages if desired)
powershell -NoProfile -ExecutionPolicy Bypass -File .\VERIFY-AND-PUBLISH-GITHUB.ps1 -RepoName "Schneider-Panel-Studio-3D" -Visibility public -EnablePages
```

If `gh` is not installed or needs remote fallback:
```powershell
git init -b main
git add -A
git commit -m "Release Schneider Panel Studio 3D v2.0.0 (EasyPact CVS 2024 + IEC 60890 + CNC + AI Copilot)"
gh repo create Schneider-Panel-Studio-3D --public --source=. --remote=origin --push
```
