# Changelog

All notable changes to **Schneider 3D Switchgear Panel Studio** are documented in this file.

## [2.11.0] — 2026-12-01 (Multi-Angle Project Submittal Pack, 6-View Engineering Sheet & Dimensions Export)
### Added
- **Multi-Angle Snapshot & Dimension Overlay Engine (`js/engine3d.js`):**
  - Added `getStandardViewSpecs()` (9 views: `front`, `iso_right`, `iso_left`, `realistic_closed`, `realistic_open`, `side`, `top`, `cad_2d`, `sld`), `_drawExportOverlay()` with W/H/D millimeter dimension arrows, and non-destructive `captureViewSnapshots()`.
- **Engineering Title-Block Sheet & Print-to-PDF Submittal Package (`js/exporters.js`, `index.html`, `js/app.js`):**
  - Added **`📑 استخراج للمشروع`** modal (`#submittalModal`) with live preview + angle selector + dimension overlay toggle (`#subShowDims`).
  - **`exportMultiViewSheetPng`**: generates a high-res `2400×1380 px` 6-view shop drawing sheet with architectural dimensions and an IEC 61439-1 / IEC 60890 Title Block.
  - **`exportProjectSubmittalHtml`**: builds a standalone printable PDF/HTML submittal package containing multi-angle views, enclosure & clearance metrics, Equipment BOM, and Wire/Cable Cut List.
  - **`exportMultiAnglePngBundle`**: downloads individual high-res PNG captures with dimension lines for every selected camera angle.
- **Offline Copilot Integration & Tests (`js/ai_copilot.js`, `tests/smoke_test.js`):**
  - Added AI copilot export guidance + auto-open modal trigger and verified multi-angle submittal HTML & 6-view sheet canvas rendering.

## [2.10.0] — 2026-12-01 (Realistic Per-Side Steel Enclosure Panels, Hinged Doors Open/Close & IEC Sized Power Cables)
### Added
- **Per-Side Realistic Solid/Transparent Enclosure Checkboxes (`js/panel_state.js`, `js/engine3d.js`, `index.html`, `js/app.js`):**
  - Added `state.enclosureFaces` (`left_solid`, `right_solid`, `top_solid`, `bottom_solid`, `back_solid`, `outer_door_solid`, `inner_door_solid`, `outer_door_open`, `inner_door_open`) with full undo/redo support, `setEnclosureFace()`, and `setEnclosureAppearancePreset("realistic" | "xray")`.
  - Added 9 compact UI checkboxes under `#enclosureFacesStrip` (`جنب أيسر`, `جنب أيمن`, `سقف`, `قاع`, `ظهر`, `باب خارجي صاج`, `تقفيلة صاج`, `🔓 فتح الباب الخارجي`, `🔓 فتح الباب الداخلي`) plus **`🏭 واقعي صلب`** & **`🧊 شفاف`** presets.
  - Upgraded 3D enclosure rendering (`_buildBoxFaces3DGrid` with camera-facing occlusion depth ordering) to authentic solid RAL-7035 steel panels with Schneider green trim and swing-handle lock when checked, or translucent X-ray when unchecked.
- **Openable Hinged Outer Door (`108°`) & Inner Hinged Door (`98°`):**
  - Opening the Inner Hinged Door smoothly rotates the door panel, hinges, latches, CNC cutouts, and all `"inner_door"` meters + attached wire endpoints around the left hinge axis in true 3D.
- **Add & Scale Cables by Exact Cross-Section (`1.0 .. 300 mm²` IEC + Custom `mm²`):**
  - Added `getCableSizeInfo(sizeMm2)` (ampacity, OD mm, recommended gland `M16..M63`, lug type) across `0.75..300 mm²` IEC cables in sidebar tools, Quick Wire modal, and Wire Inspector, plus proportional 3D/2D cable diameter + outer black jacket + silver lugs for `>= 25 mm²` power cables.
- **Offline AI Copilot Rules (`js/ai_copilot.js`, `tests/smoke_test.js`):**
  - Added local Arabic/English commands for opening/closing Outer & Inner doors, toggling per-side solid steel vs transparent walls, and routing sized cables by `mm²`.

## [2.9.0] — 2026-12-01 (Inner Hinged Door / Deadfront Panel & Flush Meter Cutouts)
### Added
- **Inner Hinged Door / Deadfront Plane (`js/panel_state.js`):**
  - Added independent `"inner_door"` mounting plane at depth `Z = max(115, enclosure.depth_mm - 105)` with automatic placement for flush panel meters (`METSEPM2120`, `METSEPM5350`, non-DIN `meter` SKUs).
  - Implemented `getInnerDoorZ()`, `getEffectiveCompZ()`, and `getInnerDoorCutouts()` generating precision `92×92 mm` meter cutouts (`kind: "meter_cutout"`) and internal breaker toggle escutcheons (`kind: "breaker_escutcheon"`).
  - Isolated collision detection and snap/placement across `"plate"` vs `"inner_door"`, routed meter wires across Z-depth from backplate to inner door, and preserved `≥ 25 mm` outer door clearance across all presets (`35.5 mm` in `600 mm` enclosure).
- **3D & 2D Architectural Rendering (`js/engine3d.js`, `index.html`):**
  - Added translucent RAL-7035 steel Inner Door sheet in 3D with 3 left hinges, 2 right quarter-turn latches, `INNER DOOR Z=...mm` tag, cyan meter cutouts, dashed breaker escutcheons, and updated Side Section callout (`Plate -> Inner Door -> Door`).
  - Added 2D Inner Door dashed perimeter, cutout overlays, cyan `DOOR` badge on flush meters, and top **`الباب الداخلي (التقفيلة)`** visibility checkbox (`layers.inner_door`) in `#layerStrip` (`9 Layers`).
- **Component Inspector, DXF CNC Layers & Copilot (`js/app.js`, `js/exporters.js`, `js/ai_copilot.js`, `tests/smoke_test.js`):**
  - Added **`مستوى التركيب`** (`plate` ↔ `inner_door`) live selector in Component Inspector.
  - Exported `_AI_3D_07_INNER_DOOR` and `_AI_INNER_DOOR_CUTOUTS` layers (with `CUTOUT 92x92` annotations) to AutoCAD DXF.
  - Added Arabic/English AI Copilot commands to toggle the inner door and mount meters onto it.

## [2.8.0] — 2026-12-01 (Official PowerLogic CT METSECT5CC010/020 & EasyLogic PM2120 Datasheets)
### Added
- **3 New Official Schneider Electric Metering & CT Datasheets (`js/catalog_schneider.js` — Total Catalog: 127 SKUs):**
  - **`METSECT5CC010`** — PowerLogic Current Transformer Tropicalised DIN `100/5 A` (`44×65×37 mm`, `Ø21 mm` cable aperture, `0.19 kg`, `Cl 0.5 @ 2VA`, `Ith 6 kA`, `< 720V AC`, `DIN Rail Clip-on + Mounting Plate`, `IP20`, `IEC 61869-2`).
  - **`METSECT5CC020`** — PowerLogic Current Transformer Tropicalised DIN `200/5 A` (`44×65×37 mm`, `Ø21 mm` cable aperture, `0.175 kg`, `Cl 0.5 @ 4VA`, `Ith 12 kA`, `< 720V AC`, `DIN Rail Clip-on + Mounting Plate`, `IP20`, `IEC 61869-2`).
  - **`METSEPM2120`** — EasyLogic PM2120 Power & Energy Meter (`96×96×76.09 mm`, Embedded `61.64 mm`, `0.3 kg`, `3.3 W` max AC, `35..480V AC`, `Class 1 IEC 62053-21`, 15th Harmonic, Red 7-segment LED 3×4, `RS485 Modbus RTU`, `IP54` front).
- **Authentic Exterior Visuals in Catalog SVG, 3D & 2D Views (`js/catalog_schneider.js`, `js/engine3d.js`, `js/app.js`, `js/ai_copilot.js`):**
  - Rendered translucent top terminal block + central `Ø21 mm` bore + rating on `ct_din` CTs, and dark `96×96` faceplate with 3 red 7-segment LED rows & tactile buttons on `pm2120_led`.
  - Fixed Datasheet Modal source display (`comp.catalog_source`) and added Arabic/English AI Copilot matching for CTs & `PM2120`.

## [2.7.0] — 2026-12-01 (Direct Mouse Drag & Instant Terminal Reconnection for Wires)
### Added
- **Direct Mouse Endpoint Dragging (`js/panel_state.js`, `js/engine3d.js`):**
  - Added `reconnectWireEndpoint(uid, endSide, newCompUid, newTermLabel)` on `PanelStudio.State`.
  - Selecting any wire draws glowing circular endpoint plugs (`#22C55E` Start `from`, `#38BDF8` End `to`) in both **3D & 2D**; dragging either plug lights up all 166+ per-pole terminals on the panel, snaps magnetically with live tooltip, and dropping onto any terminal/component reconnects the wire immediately.
- **1-Click Terminal Pick Mode & Instant Wire Inspector (`js/engine3d.js`, `js/app.js`):**
  - Added **`🎯 تغيير البداية بالماوس`** (`btnWReconnFrom`) and **`🎯 تغيير النهاية بالماوس`** (`btnWReconnTo`) in the Wire Inspector, lighting up every component terminal via `engine.startReconnectWireEnd()`.
  - Changed `insWFrom`, `insWFromTerm`, `insWTo`, `insWToTerm`, and `insWRouteMode` dropdowns to apply changes **instantly on selection** with descriptive Arabic+English terminal labels (`LINE-P1 (دخول علوي L1)`, `LOAD-P1 (خروج سفلي L1)`, etc.).
  - Clicking any wire row in the Wires tab now switches directly to the Wire Inspector (`tabBtnInspector`).

## [2.6.0] — 2026-11-30 (Smart Wire Routing, Editable 3D/2D Waypoints, Terminals & Tool Lock Fix)
### Fixed & Added
- **Fixed Wire Tool Mouse/Selection Lock (`js/engine3d.js`, `js/app.js`):**
  - Fixed `_pickAt()` hit priority so clicking components or busbars in `select` mode is never hijacked by nearby wires; wiring mode now exclusively prioritizes per-pole terminals & components and auto-exits back to `select` cleanly after completing a wire.
  - Added full reset of `drag`, `wireSource`, `hoverTerminal`, `busbarDraft`, `ductDraft`, and dimmed `traceResult` in `setToolMode()` and `cancelActiveTool()` so returning from the Wires tab or Wire tool always restores full mouse interaction immediately.
  - Empty clicks while wiring cancel the pending `wireSource` without locking the canvas; clicking rows in the Wires table selects wires cleanly without dimming the canvas.
- **Smart Orthogonal Wire Routing (`js/panel_state.js`):**
  - Updated `findNearestVertDuctX()` to pick the shortest vertical duct across all ducts instead of only the outermost left/right ducts.
  - Updated `computeDuctRoute3D()` to route adjacent vertical devices directly without unnecessary detours, collapse redundant/collinear points (`simplifyOrthogonalPts`), and support `"duct"` vs `"direct"` routing modes.
- **Interactive 3D/2D Wire Waypoints & Terminal Reassignment (`js/panel_state.js`, `js/engine3d.js`, `js/app.js`, `index.html`):**
  - Rendered per-pole clickable green/gold terminal dots (`LINE-P1..P4`, `LOAD-P1..P4`, `LINE`, `LOAD`) with hover badges in **both 3D and 2D**.
  - Added draggable yellow waypoint handles on selected wires in **both 3D and 2D** via `moveWireWaypoint()` (preserved via `custom_route` when connected components move), plus `addWireWaypoint()`, `resetWireRoute()`, and `reverseWireDirection()`.
  - Upgraded the Wire Inspector & Quick Wire Modal to change source/destination components and terminals (`from_uid`, `from_term`, `to_uid`, `to_term`, `route_mode`) directly.

## [2.5.0] — 2026-11-30 (Full Interactive DIN Rail & Cable Duct Control)
### Added
- **Full CRUD, Direct Dragging & Inspector for DIN Rails & Cable Ducts (`js/panel_state.js`, `js/engine3d.js`, `index.html`, `js/app.js`):**
  - Added `addDinRail()`, `moveDinRail()` (automatically shifts mounted components & reroutes wires), `updateDinRailProperties()`, `addCableDuct()`, `moveCableDuct()`, `rotateCableDuct90()`, `updateCableDuctProperties()`, and delete + `Ctrl+Z` undo support in `deleteSelected()`.
  - Added **3D & 2D interactive selection, highlight & dragging** for both DIN Rails and Cable Ducts (pushed to hitboxes before components so front breakers always take click priority).
  - Added viewport tools **`📏 + DIN Rail`** (`tool="rail"`, 1-click Y placement + auto-exit to Select) and **`🗂 + مجرى أسلاك`** (`tool="duct"`, 2-click 5 mm Ortho draw + auto-exit to Select), plus Right-Click / `Esc` cancellation.
  - Added Quick-Add panel box in **الخصائص (`#tab-inspector`)**: `btnQuickAddRail`, `newRailY`, `newDuctSize` (`25x40`..`80x80`), `btnQuickAddDuctH`, `btnQuickAddDuctV`, plus rich Rail & Duct Property Inspectors (`±20 mm` directional buttons, `🔄 تدوير 90°` for ducts, and keyboard Arrow nudging).
- **AI Copilot Commands (`js/ai_copilot.js`):**
  - Added offline Arabic/English commands to add/move/rotate/delete DIN Rails and Cable Ducts (e.g., `«أضف DIN Rail على ارتفاع 520»`, `«أضف مجرى أسلاك أفقي 60x60»`) and `add_rail` / `add_duct` cloud vision JSON actions.

## [2.4.0] — 2026-11-30 (Offline Switchgear Engineering Consultant & Smart AI Auto-Detect)
### Added
- **Offline Switchgear Engineering Consultant (`js/ai_copilot.js`):**
  - Added deterministic, panel- and catalog-aware engineering Q&A in `answerEngineeringQuestion()` covering 5 engineering domains without requiring internet or API keys:
    1. **DIN 43671 / IEC 61439 Copper Busbar Sizing:** Automatically detects explicit amps/kW/kVA/HP, the currently selected breaker, or the panel's main breaker (`QFMAIN`), applies live IEC 60890 busbar thermal derating at `topTempC`, computes recommended Phase (`L1–L3`), Neutral (`N`), and Protective Earth (`PE`) copper busbars, +25% spare sizing, current density (`A/mm²`), and compares directly against the existing copper busbars drawn on the panel.
    2. **IEC 60364-5-52 XLPE Cable Sizing:** Recommends single or multi-run Cu 90°C cable cross-sections derated for live `ambientC`, plus PE conductor sizing and breaker bending clearance (`min_cable_bend_mm`).
    3. **Load Conversion & Schneider Breaker Selection:** Converts `kW` / `kVA` / `HP` to 400V 3-phase full-load and design current (`×1.25`), and picks matching Schneider `EasyPact CVS` / `ComPact NSX` / `Acti9` SKUs with `1:1 mm` dimensions and Icu ratings.
    4. **Thermal / Cooling / Fan Q&A:** Reports live `ambientC`, `midTempC`, `topTempC`, `ΔT`, dissipation vs limit, `ClimaSys` fan sizing, and derating warnings.
    5. **Panel 1:1 Overview & Standards Q&A:** Reports cabinet & mounting plate `1:1 mm` sizes, door clearance `C3`, component/busbar/wire counts, weight, and spare space percentage.
  - Supports multi-run busbar parsing (`أضف بارة 2x(60x10)`) and guards against UI control help questions (`"لية مش عارف اتحكم..."`).
- **Cloud AI Key Auto-Detection & Quick Prompt Chip (`index.html`, `js/app.js`):**
  - Pasting a Gemini (`AIza...`) or OpenAI (`sk-...`) key and clicking Save automatically switches `provider` away from `"local"` if forgotten, and displays clear Online vs Offline mode feedback.
  - Added quick chip `🟧 مساحة النحاس` and updated chat placeholder with engineering Q&A examples.

## [2.3.0] — 2026-11-30 (Cursor-Centered Zoom, Pan Tool, Clean Busbar Exit, New Drawing & HD Visuals)
### Added
- **Smart Zoom-to-Cursor, Dedicated Pan & Fit View (`js/engine3d.js`, `index.html`, `js/app.js`):**
  - Mouse-wheel zoom now pivots directly around the cursor position (`zoomBy(factor, pivotSx, pivotSy)` up to `10×` zoom) so top/bottom/corner areas stay centered in view.
  - Added dedicated `✋ تحريك` (`btnToolPan`) tool + hold `Space` + drag panning, plus toolbar zoom controls `➕ / ➖ / ⛶ احتواء` (`btnZoomIn`, `btnZoomOut`, `btnZoomFit`).
- **Auto-Exit Busbar Drawing, Ortho Snap & Quick Delete (`js/engine3d.js`, `index.html`, `js/app.js`):**
  - Busbar draw tool now snaps to a 5 mm grid & Ortho horizontal/vertical alignment, then **automatically returns to `🖱️ تحديد / نقل`** after finishing a bar (and cancels cleanly anytime via **Right-Click** or **`Esc`**).
  - Added `🗑 حذف` (`btnDeleteSelected`) toolbar button plus `Delete` / `Backspace` shortcuts.
- **New Drawing Button (`📄 رسم جديد` — `js/panel_state.js`, `index.html`, `js/app.js`):**
  - Added `newBlankPanel()` (`btnNewPanel`) preserving the active cabinet size, clearing all devices/bars/wires cleanly with full `Ctrl+Z` Undo support.
- **High-Detail 3D & 2D CAD Component Rendering (`js/engine3d.js`):**
  - Level-of-detail (LOD) faceplates: metallic terminal screws, ComPact NSXm `NSXm 160A` markings & Vigi rotary dials, ComPact NSX `5.2/5.3` backlit LCD amp readouts (`630 A`) & `NSX 630A 36kA` badges, Acti9 per-pole seams & rating labels, VFD `50.0 Hz`, PM5350 `400 V`, component `W×H mm` dimension labels when zoomed in, copper busbar spec labels, and real `1:1 mm` enclosure/plate rulers in 2D CAD.

## [2.2.0] — 2026-11-30 (ComPact NSX & NSXm Official Catalog LVPED217032EN + Authentic Exterior Visuals)
### Added
- **53 Verified Schneider Electric ComPact NSX & NSXm SKUs (`LVPED217032EN`):**
  - Added 48 new SKUs + upgraded 5 core NSX SKUs (`LV429630`..`LV432893`) with verbatim catalog dimensions (`81×137×80`, `108×137×80`, `108×144×80`, `105×161×86`, `140×161×86`, `140×255×110`, `185×255×110 mm`), toggle depths (`C3 = 101.9 / 126 / 168 mm`), official IEC power loss (`P/pole`), `40°C..70°C` derating tables, `D1/D2` safety clearances, and exact backplate CNC mounting holes (`2×Ø4.5 M4`, `2×Ø6`, `4×Ø6`).
  - Covers `ComPact NSXm TM-D EverLink` (16A–160A 3P/4P), `NSXm MicroLogic Vigi 4.1` (25A–160A integrated earth-leakage), `NSXm NA` switch-disconnectors, `NSX100–250 TM-D / MicroLogic 2.2 / 5.2 A LCD / Vigi 4.2`, and `NSX400–630 MicroLogic 2.3 / 5.3 A LCD / Vigi 4.3`.
- **Authentic Exterior Visuals in Catalog SVG, 3D Viewport & 2D CAD (`js/catalog_schneider.js`, `js/engine3d.js`):**
  - **ComPact NSXm:** Charcoal body with bright Schneider Green EverLink top/bottom terminal blocks, dark hex sockets, right-side toggle, and green `MicroLogic Vigi 4.1` dial strip + yellow `Vigi`/`Test` indicators.
  - **ComPact NSX100–630:** Dark slate-charcoal casing, top/bottom copper pole lugs, central toggle with green indicator & yellow trip dot, plus distinct lower trip-unit faceplates (`MicroLogic 5.2/5.3 A` backlit LCD, `MicroLogic 2.2/2.3` 3-dial, `Vigi 4.2/4.3` green earth-leakage block, and `TM-D`).
- **UI Filter Pill, Badges, AI Matching & Preset (`index.html`, `js/app.js`, `js/panel_state.js`, `js/ai_copilot.js`):**
  - Added `ComPact NSX/NSXm` filter pill, crisp `NSXm`/`NSX` badges, and new **`compact_nsx_630a`** flagship preset (`MDB-COMPACT-NSX-630A`, `23` devices, `0` collisions, `0` safety violations).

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
