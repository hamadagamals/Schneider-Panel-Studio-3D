(function (global) {
  "use strict";

  var ROOT = global.PanelStudio = global.PanelStudio || {};

  var COMPONENTS = [
    // --- Schneider Acti9 MCB ---
    {
      part_number: "A9F74106",
      manufacturer: "Schneider Electric",
      series: "Acti9 iC60N C6 1P",
      category: "mcb",
      poles: 1,
      rated_amps: 6,
      icu_ka: 6,
      width_mm: 18,
      height_mm: 85,
      depth_mm: 78.5,
      din_rail: true,
      heat_loss_watts: 1.4,
      arc_clearance_top_mm: 35,
      min_cable_bend_mm: 45,
      line_terminal_offset_mm: [9.0, 77.0, 24.0],
      load_terminal_offset_mm: [9.0, 8.0, 24.0],
      rated_voltage_v: "230/400V AC",
      breaking_curve: "Curve C",
      mounting_note: "35mm DIN Rail, VisiTrip + VisiSafe"
    },
    {
      part_number: "A9F74110",
      manufacturer: "Schneider Electric",
      series: "Acti9 iC60N C10 1P",
      category: "mcb",
      poles: 1,
      rated_amps: 10,
      icu_ka: 6,
      width_mm: 18,
      height_mm: 85,
      depth_mm: 78.5,
      din_rail: true,
      heat_loss_watts: 1.8,
      arc_clearance_top_mm: 35,
      min_cable_bend_mm: 50,
      line_terminal_offset_mm: [9.0, 77.0, 24.0],
      load_terminal_offset_mm: [9.0, 8.0, 24.0],
      rated_voltage_v: "230/400V AC",
      breaking_curve: "Curve C",
      mounting_note: "35mm DIN Rail, IEC/EN 60898-1"
    },
    {
      part_number: "A9F74116",
      manufacturer: "Schneider Electric",
      series: "Acti9 iC60N C16 1P",
      category: "mcb",
      poles: 1,
      rated_amps: 16,
      icu_ka: 6,
      width_mm: 18,
      height_mm: 85,
      depth_mm: 78.5,
      din_rail: true,
      heat_loss_watts: 2.3,
      arc_clearance_top_mm: 35,
      min_cable_bend_mm: 50,
      line_terminal_offset_mm: [9.0, 77.0, 24.0],
      load_terminal_offset_mm: [9.0, 8.0, 24.0],
      rated_voltage_v: "230/400V AC",
      breaking_curve: "Curve C",
      mounting_note: "35mm DIN Rail, IEC/EN 60898-1"
    },
    {
      part_number: "A9F74120",
      manufacturer: "Schneider Electric",
      series: "Acti9 iC60N C20 1P",
      category: "mcb",
      poles: 1,
      rated_amps: 20,
      icu_ka: 6,
      width_mm: 18,
      height_mm: 85,
      depth_mm: 78.5,
      din_rail: true,
      heat_loss_watts: 2.8,
      arc_clearance_top_mm: 35,
      min_cable_bend_mm: 55,
      line_terminal_offset_mm: [9.0, 77.0, 24.0],
      load_terminal_offset_mm: [9.0, 8.0, 24.0],
      rated_voltage_v: "230/400V AC",
      breaking_curve: "Curve C",
      mounting_note: "35mm DIN Rail, IEC/EN 60898-1"
    },
    {
      part_number: "A9F74132",
      manufacturer: "Schneider Electric",
      series: "Acti9 iC60N C32 1P",
      category: "mcb",
      poles: 1,
      rated_amps: 32,
      icu_ka: 6,
      width_mm: 18,
      height_mm: 85,
      depth_mm: 78.5,
      din_rail: true,
      heat_loss_watts: 3.7,
      arc_clearance_top_mm: 35,
      min_cable_bend_mm: 65,
      line_terminal_offset_mm: [9.0, 77.0, 24.0],
      load_terminal_offset_mm: [9.0, 8.0, 24.0],
      rated_voltage_v: "230/400V AC",
      breaking_curve: "Curve C",
      mounting_note: "35mm DIN Rail, IP20 terminals"
    },
    {
      part_number: "A9F74216",
      manufacturer: "Schneider Electric",
      series: "Acti9 iC60N C16 2P",
      category: "mcb",
      poles: 2,
      rated_amps: 16,
      icu_ka: 6,
      width_mm: 36,
      height_mm: 85,
      depth_mm: 78.5,
      din_rail: true,
      heat_loss_watts: 4.4,
      arc_clearance_top_mm: 35,
      min_cable_bend_mm: 60,
      line_terminal_offset_mm: [18.0, 77.0, 24.0],
      load_terminal_offset_mm: [18.0, 8.0, 24.0],
      rated_voltage_v: "400V AC",
      breaking_curve: "Curve C",
      mounting_note: "35mm DIN Rail, 2-Module 36mm"
    },
    {
      part_number: "A9F74320",
      manufacturer: "Schneider Electric",
      series: "Acti9 iC60N C20 3P",
      category: "mcb",
      poles: 3,
      rated_amps: 20,
      icu_ka: 6,
      width_mm: 54,
      height_mm: 85,
      depth_mm: 78.5,
      din_rail: true,
      heat_loss_watts: 7.5,
      arc_clearance_top_mm: 35,
      min_cable_bend_mm: 75,
      line_terminal_offset_mm: [27.0, 77.0, 24.0],
      load_terminal_offset_mm: [27.0, 8.0, 24.0],
      rated_voltage_v: "400V AC",
      breaking_curve: "Curve C",
      mounting_note: "35mm DIN Rail, 3-Module 54mm"
    },
    {
      part_number: "A9F74332",
      manufacturer: "Schneider Electric",
      series: "Acti9 iC60N C32 3P",
      category: "mcb",
      poles: 3,
      rated_amps: 32,
      icu_ka: 6,
      width_mm: 54,
      height_mm: 85,
      depth_mm: 78.5,
      din_rail: true,
      heat_loss_watts: 9.6,
      arc_clearance_top_mm: 35,
      min_cable_bend_mm: 85,
      line_terminal_offset_mm: [27.0, 77.0, 24.0],
      load_terminal_offset_mm: [27.0, 8.0, 24.0],
      rated_voltage_v: "400V AC",
      breaking_curve: "Curve C",
      mounting_note: "35mm DIN Rail, 3-Module 54mm"
    },
    {
      part_number: "A9F74363",
      manufacturer: "Schneider Electric",
      series: "Acti9 iC60N C63 3P",
      category: "mcb",
      poles: 3,
      rated_amps: 63,
      icu_ka: 10,
      width_mm: 54,
      height_mm: 85,
      depth_mm: 78.5,
      din_rail: true,
      heat_loss_watts: 15.6,
      arc_clearance_top_mm: 40,
      min_cable_bend_mm: 105,
      line_terminal_offset_mm: [27.0, 77.0, 24.0],
      load_terminal_offset_mm: [27.0, 8.0, 24.0],
      rated_voltage_v: "400V AC",
      breaking_curve: "Curve C",
      mounting_note: "35mm DIN Rail, 35mm² cage terminals"
    },
    {
      part_number: "A9F74440",
      manufacturer: "Schneider Electric",
      series: "Acti9 iC60N C40 4P",
      category: "mcb",
      poles: 4,
      rated_amps: 40,
      icu_ka: 10,
      width_mm: 72,
      height_mm: 85,
      depth_mm: 78.5,
      din_rail: true,
      heat_loss_watts: 13.8,
      arc_clearance_top_mm: 35,
      min_cable_bend_mm: 90,
      line_terminal_offset_mm: [36.0, 77.0, 24.0],
      load_terminal_offset_mm: [36.0, 8.0, 24.0],
      rated_voltage_v: "400V AC",
      breaking_curve: "Curve C",
      mounting_note: "35mm DIN Rail, 4-Module 72mm"
    },

    // --- Schneider Acti9 iID RCCB ---
    {
      part_number: "A9R41240",
      manufacturer: "Schneider Electric",
      series: "Acti9 iID 2P 40A 30mA AC",
      category: "rccb",
      poles: 2,
      rated_amps: 40,
      icu_ka: 10,
      width_mm: 36,
      height_mm: 91,
      depth_mm: 73.5,
      din_rail: true,
      heat_loss_watts: 5.2,
      arc_clearance_top_mm: 35,
      min_cable_bend_mm: 70,
      line_terminal_offset_mm: [18.0, 83.0, 24.0],
      load_terminal_offset_mm: [18.0, 8.0, 24.0],
      rated_voltage_v: "230V AC",
      breaking_curve: "30mA Type AC",
      mounting_note: "Earth Leakage Protection, Test button"
    },
    {
      part_number: "A9R41463",
      manufacturer: "Schneider Electric",
      series: "Acti9 iID 4P 63A 30mA A",
      category: "rccb",
      poles: 4,
      rated_amps: 63,
      icu_ka: 10,
      width_mm: 72,
      height_mm: 91,
      depth_mm: 73.5,
      din_rail: true,
      heat_loss_watts: 9.8,
      arc_clearance_top_mm: 35,
      min_cable_bend_mm: 90,
      line_terminal_offset_mm: [36.0, 83.0, 24.0],
      load_terminal_offset_mm: [36.0, 8.0, 24.0],
      rated_voltage_v: "400V AC",
      breaking_curve: "30mA Type A",
      mounting_note: "4-Pole Residual Current Breaker"
    },

    // --- Schneider ComPact NSX & NSXm (LVPED217032EN Official Core SKUs) ---
    {
      part_number: "LV429630",
      manufacturer: "Schneider Electric",
      series: "ComPact NSX100F TM100D 3P (36kA)",
      category: "mccb",
      poles: 3,
      rated_amps: 100,
      icu_ka: 36,
      width_mm: 105,
      height_mm: 161,
      depth_mm: 86,
      toggle_depth_mm: 126,
      weight_kg: 2.05,
      pole_pitch_mm: 35,
      din_rail: false,
      heat_loss_watts: 26.4,
      arc_clearance_top_mm: 40,
      safety_clearance_mm: { top: 40, bottom: 40, side: 5 },
      min_cable_bend_mm: 150,
      line_terminal_offset_mm: [52.5, 148.0, 22.0],
      load_terminal_offset_mm: [52.5, 13.0, 22.0],
      mounting_holes_mm: [{ x: 70.0, y: 143.0, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 35.0, y: 18.0, dia_mm: 6.0, screw: "M5/Ø6" }],
      derating_by_temp_c: { 40: 100, 45: 97.5, 50: 95, 55: 92.5, 60: 90, 65: 87.5, 70: 85 },
      catalog_source: "LVPED217032EN",
      visual_style: "nsx_tmd",
      rated_voltage_v: "690V AC (Ics=100% Icu)",
      breaking_curve: "TM-D Thermal-Mag 0.7..1xIn",
      mounting_note: "Backplate 2x Ø6 (35mm pole pitch)"
    },
    {
      part_number: "LV430630",
      manufacturer: "Schneider Electric",
      series: "ComPact NSX160F TM160D 3P (36kA)",
      category: "mccb",
      poles: 3,
      rated_amps: 160,
      icu_ka: 36,
      width_mm: 105,
      height_mm: 161,
      depth_mm: 86,
      toggle_depth_mm: 126,
      weight_kg: 2.2,
      pole_pitch_mm: 35,
      din_rail: false,
      heat_loss_watts: 41.9,
      arc_clearance_top_mm: 40,
      safety_clearance_mm: { top: 40, bottom: 40, side: 5 },
      min_cable_bend_mm: 180,
      line_terminal_offset_mm: [52.5, 148.0, 22.0],
      load_terminal_offset_mm: [52.5, 13.0, 22.0],
      mounting_holes_mm: [{ x: 70.0, y: 143.0, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 35.0, y: 18.0, dia_mm: 6.0, screw: "M5/Ø6" }],
      derating_by_temp_c: { 40: 160, 45: 156, 50: 152, 55: 148, 60: 144, 65: 140, 70: 136 },
      catalog_source: "LVPED217032EN",
      visual_style: "nsx_tmd",
      rated_voltage_v: "690V AC (Ics=100% Icu)",
      breaking_curve: "TM-D Thermal-Mag 0.7..1xIn",
      mounting_note: "Backplate 2x Ø6 (35mm pole pitch)"
    },
    {
      part_number: "LV431630",
      manufacturer: "Schneider Electric",
      series: "ComPact NSX250F TM250D 3P (36kA)",
      category: "mccb",
      poles: 3,
      rated_amps: 250,
      icu_ka: 36,
      width_mm: 105,
      height_mm: 161,
      depth_mm: 86,
      toggle_depth_mm: 126,
      weight_kg: 2.4,
      pole_pitch_mm: 35,
      din_rail: false,
      heat_loss_watts: 56.3,
      arc_clearance_top_mm: 40,
      safety_clearance_mm: { top: 40, bottom: 40, side: 5 },
      min_cable_bend_mm: 220,
      line_terminal_offset_mm: [52.5, 148.0, 22.0],
      load_terminal_offset_mm: [52.5, 13.0, 22.0],
      mounting_holes_mm: [{ x: 70.0, y: 143.0, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 35.0, y: 18.0, dia_mm: 6.0, screw: "M5/Ø6" }],
      derating_by_temp_c: { 40: 250, 45: 244, 50: 238, 55: 231, 60: 225, 65: 219, 70: 213 },
      catalog_source: "LVPED217032EN",
      visual_style: "nsx_tmd",
      rated_voltage_v: "690V AC (Ics=100% Icu)",
      breaking_curve: "TM-D Thermal-Mag 0.7..1xIn",
      mounting_note: "Backplate 2x Ø6 + Busbar lug ready"
    },
    {
      part_number: "LV432693",
      manufacturer: "Schneider Electric",
      series: "ComPact NSX400N MicroLogic 2.3 3P (50kA)",
      category: "mccb",
      poles: 3,
      rated_amps: 400,
      icu_ka: 50,
      width_mm: 140,
      height_mm: 255,
      depth_mm: 110,
      toggle_depth_mm: 168,
      weight_kg: 6.05,
      pole_pitch_mm: 45,
      din_rail: false,
      heat_loss_watts: 57.6,
      arc_clearance_top_mm: 40,
      safety_clearance_mm: { top: 40, bottom: 40, side: 5 },
      min_cable_bend_mm: 300,
      line_terminal_offset_mm: [70.0, 236.0, 26.0],
      load_terminal_offset_mm: [70.0, 19.0, 26.0],
      mounting_holes_mm: [
        { x: 47.5, y: 227.5, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 92.5, y: 227.5, dia_mm: 6.0, screw: "M5/Ø6" },
        { x: 47.5, y: 27.5, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 92.5, y: 27.5, dia_mm: 6.0, screw: "M5/Ø6" }
      ],
      derating_by_temp_c: { 40: 400, 45: 400, 50: 400, 55: 390, 60: 380, 65: 370, 70: 360 },
      catalog_source: "LVPED217032EN",
      visual_style: "nsx_ml2",
      rated_voltage_v: "690V AC (Ics=100% Icu)",
      breaking_curve: "Electronic MicroLogic 2.3 LSOI",
      mounting_note: "Backplate 4x Ø6, 45mm Pole Pitch, M10 Busbar Studs"
    },
    {
      part_number: "LV432893",
      manufacturer: "Schneider Electric",
      series: "ComPact NSX630N MicroLogic 2.3 3P (50kA)",
      category: "mccb",
      poles: 3,
      rated_amps: 630,
      icu_ka: 50,
      width_mm: 140,
      height_mm: 255,
      depth_mm: 110,
      toggle_depth_mm: 168,
      weight_kg: 6.2,
      pole_pitch_mm: 45,
      din_rail: false,
      heat_loss_watts: 119.1,
      arc_clearance_top_mm: 40,
      safety_clearance_mm: { top: 40, bottom: 40, side: 5 },
      min_cable_bend_mm: 340,
      line_terminal_offset_mm: [70.0, 236.0, 26.0],
      load_terminal_offset_mm: [70.0, 19.0, 26.0],
      mounting_holes_mm: [
        { x: 47.5, y: 227.5, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 92.5, y: 227.5, dia_mm: 6.0, screw: "M5/Ø6" },
        { x: 47.5, y: 27.5, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 92.5, y: 27.5, dia_mm: 6.0, screw: "M5/Ø6" }
      ],
      derating_by_temp_c: { 40: 630, 45: 615, 50: 600, 55: 585, 60: 570, 65: 550, 70: 535 },
      catalog_source: "LVPED217032EN",
      visual_style: "nsx_ml2",
      rated_voltage_v: "690V AC (Ics=100% Icu)",
      breaking_curve: "Electronic MicroLogic 2.3 250-630A LSOI",
      mounting_note: "Backplate 4x Ø6, 45mm Pole Pitch, M10 Busbar Studs"
    },

    // --- Schneider MasterPact ACB ---
    {
      part_number: "NW08H1",
      manufacturer: "Schneider Electric",
      series: "MasterPact NW08 H1 Drawout",
      category: "acb",
      poles: 3,
      rated_amps: 800,
      icu_ka: 65,
      width_mm: 441,
      height_mm: 352,
      depth_mm: 297,
      din_rail: false,
      heat_loss_watts: 95.0,
      arc_clearance_top_mm: 120,
      min_cable_bend_mm: 380,
      line_terminal_offset_mm: [220.5, 322.0, 120.0],
      load_terminal_offset_mm: [220.5, 30.0, 120.0],
      rated_voltage_v: "690V AC",
      breaking_curve: "MicroLogic 5.0E LSI",
      mounting_note: "Drawout Chassis + Rear Cu Bars"
    },
    {
      part_number: "LV847290",
      manufacturer: "Schneider Electric",
      series: "MasterPact MTZ1 16H1 Drawout",
      category: "acb",
      poles: 3,
      rated_amps: 1600,
      icu_ka: 66,
      width_mm: 441,
      height_mm: 352,
      depth_mm: 297,
      din_rail: false,
      heat_loss_watts: 145.0,
      arc_clearance_top_mm: 140,
      min_cable_bend_mm: 420,
      line_terminal_offset_mm: [220.5, 322.0, 120.0],
      load_terminal_offset_mm: [220.5, 30.0, 120.0],
      rated_voltage_v: "690V AC",
      breaking_curve: "MicroLogic X 5.0 Smart ACB",
      mounting_note: "Modbus/Bluetooth chassis, rear flat Cu"
    },

    // --- Schneider TeSys Deca Contactors ---
    {
      part_number: "LC1D09",
      manufacturer: "Schneider Electric",
      series: "TeSys Deca LC1D09 AC-3 9A",
      category: "contactor",
      poles: 3,
      rated_amps: 9,
      icu_ka: 0,
      width_mm: 45,
      height_mm: 77,
      depth_mm: 86,
      din_rail: true,
      heat_loss_watts: 3.1,
      arc_clearance_top_mm: 20,
      min_cable_bend_mm: 50,
      line_terminal_offset_mm: [22.5, 70.0, 32.0],
      load_terminal_offset_mm: [22.5, 7.0, 32.0],
      rated_voltage_v: "440V AC-3 (4 kW)",
      breaking_curve: "Coil 220V/24V + 1NO+1NC",
      mounting_note: "35mm DIN Rail or M4 screws"
    },
    {
      part_number: "LC1D18",
      manufacturer: "Schneider Electric",
      series: "TeSys Deca LC1D18 AC-3 18A",
      category: "contactor",
      poles: 3,
      rated_amps: 18,
      icu_ka: 0,
      width_mm: 45,
      height_mm: 77,
      depth_mm: 86,
      din_rail: true,
      heat_loss_watts: 4.5,
      arc_clearance_top_mm: 20,
      min_cable_bend_mm: 55,
      line_terminal_offset_mm: [22.5, 70.0, 32.0],
      load_terminal_offset_mm: [22.5, 7.0, 32.0],
      rated_voltage_v: "440V AC-3 (7.5 kW)",
      breaking_curve: "Coil 220V/24V + 1NO+1NC",
      mounting_note: "35mm DIN Rail or M4 screws"
    },
    {
      part_number: "LC1D32",
      manufacturer: "Schneider Electric",
      series: "TeSys Deca LC1D32 AC-3 32A",
      category: "contactor",
      poles: 3,
      rated_amps: 32,
      icu_ka: 0,
      width_mm: 45,
      height_mm: 85,
      depth_mm: 92,
      din_rail: true,
      heat_loss_watts: 6.2,
      arc_clearance_top_mm: 25,
      min_cable_bend_mm: 70,
      line_terminal_offset_mm: [22.5, 77.0, 34.0],
      load_terminal_offset_mm: [22.5, 8.0, 34.0],
      rated_voltage_v: "440V AC-3 (15 kW)",
      breaking_curve: "EverLink BTR Terminals + 1NO+1NC",
      mounting_note: "35mm DIN Rail, Direct LRD32 mount"
    },
    {
      part_number: "LC1D65A",
      manufacturer: "Schneider Electric",
      series: "TeSys Deca LC1D65A AC-3 65A",
      category: "contactor",
      poles: 3,
      rated_amps: 65,
      icu_ka: 0,
      width_mm: 55,
      height_mm: 122,
      depth_mm: 120,
      din_rail: true,
      heat_loss_watts: 11.4,
      arc_clearance_top_mm: 30,
      min_cable_bend_mm: 110,
      line_terminal_offset_mm: [27.5, 112.0, 44.0],
      load_terminal_offset_mm: [27.5, 10.0, 44.0],
      rated_voltage_v: "440V AC-3 (30 kW)",
      breaking_curve: "EverLink Creep-Free + 1NO+1NC",
      mounting_note: "35mm DIN Rail or Plate M4"
    },
    {
      part_number: "LC1D115",
      manufacturer: "Schneider Electric",
      series: "TeSys Deca LC1D115 AC-3 115A",
      category: "contactor",
      poles: 3,
      rated_amps: 115,
      icu_ka: 0,
      width_mm: 120,
      height_mm: 158,
      depth_mm: 136,
      din_rail: false,
      heat_loss_watts: 22.0,
      arc_clearance_top_mm: 40,
      min_cable_bend_mm: 150,
      line_terminal_offset_mm: [60.0, 145.0, 56.0],
      load_terminal_offset_mm: [60.0, 13.0, 56.0],
      rated_voltage_v: "440V AC-3 (55 kW)",
      breaking_curve: "Heavy Duty Lug / Busbar",
      mounting_note: "Backplate Screw M5"
    },

    // --- Schneider Motor Breakers & Thermal Overloads ---
    {
      part_number: "GV2ME14",
      manufacturer: "Schneider Electric",
      series: "TeSys GV2ME14 6-10A Motor CB",
      category: "overload",
      visual_style: "rotary_mpcb",
      poles: 3,
      rated_amps: 10,
      icu_ka: 100,
      width_mm: 45,
      height_mm: 89,
      depth_mm: 78.5,
      din_rail: true,
      heat_loss_watts: 5.4,
      arc_clearance_top_mm: 25,
      min_cable_bend_mm: 55,
      line_terminal_offset_mm: [22.5, 81.0, 26.0],
      load_terminal_offset_mm: [22.5, 8.0, 26.0],
      rated_voltage_v: "400V AC (4 kW)",
      breaking_curve: "Class 10 Pushbutton Start/Stop",
      mounting_note: "35mm DIN Rail, Pairs with LC1D09/18"
    },
    {
      part_number: "GV2ME20",
      manufacturer: "Schneider Electric",
      series: "TeSys GV2ME20 13-18A Motor CB",
      category: "overload",
      visual_style: "rotary_mpcb",
      poles: 3,
      rated_amps: 18,
      icu_ka: 15,
      width_mm: 45,
      height_mm: 89,
      depth_mm: 78.5,
      din_rail: true,
      heat_loss_watts: 6.5,
      arc_clearance_top_mm: 25,
      min_cable_bend_mm: 60,
      line_terminal_offset_mm: [22.5, 81.0, 26.0],
      load_terminal_offset_mm: [22.5, 8.0, 26.0],
      rated_voltage_v: "400V AC (7.5 kW)",
      breaking_curve: "Class 10 Pushbutton Start/Stop",
      mounting_note: "35mm DIN Rail, Pairs with LC1D18"
    },
    {
      part_number: "LRD14",
      manufacturer: "Schneider Electric",
      series: "TeSys LRD14 7-10A Thermal Relay",
      category: "overload",
      poles: 3,
      rated_amps: 10,
      icu_ka: 0,
      width_mm: 45,
      height_mm: 66,
      depth_mm: 70,
      din_rail: true,
      heat_loss_watts: 3.4,
      arc_clearance_top_mm: 15,
      min_cable_bend_mm: 50,
      line_terminal_offset_mm: [22.5, 60.0, 24.0],
      load_terminal_offset_mm: [22.5, 6.0, 24.0],
      rated_voltage_v: "690V AC",
      breaking_curve: "Class 10A + 95-98 Aux",
      mounting_note: "Mounts under LC1D09..32 or LAD7B106"
    },
    {
      part_number: "LRD32",
      manufacturer: "Schneider Electric",
      series: "TeSys LRD32 23-32A Thermal Relay",
      category: "overload",
      poles: 3,
      rated_amps: 32,
      icu_ka: 0,
      width_mm: 45,
      height_mm: 66,
      depth_mm: 70,
      din_rail: true,
      heat_loss_watts: 5.8,
      arc_clearance_top_mm: 15,
      min_cable_bend_mm: 65,
      line_terminal_offset_mm: [22.5, 60.0, 24.0],
      load_terminal_offset_mm: [22.5, 6.0, 24.0],
      rated_voltage_v: "690V AC",
      breaking_curve: "Class 10A Phase-Failure Comp.",
      mounting_note: "Direct EverLink / DIN Rail"
    },

    // --- Schneider Fuses & Fuse Switch-Disconnectors ---
    {
      part_number: "A9N15636",
      manufacturer: "Schneider Electric",
      series: "Acti9 STI 1P 25A 10x38 Fuse Holder",
      category: "fuse",
      poles: 1,
      rated_amps: 25,
      icu_ka: 20,
      width_mm: 18,
      height_mm: 81,
      depth_mm: 75,
      din_rail: true,
      heat_loss_watts: 1.9,
      arc_clearance_top_mm: 20,
      min_cable_bend_mm: 45,
      line_terminal_offset_mm: [9.0, 74.0, 24.0],
      load_terminal_offset_mm: [9.0, 7.0, 24.0],
      rated_voltage_v: "500V AC gG/aM",
      breaking_curve: "Cylindrical 10x38mm Cartridge",
      mounting_note: "35mm DIN Rail, Captive Fuse Drawer"
    },
    {
      part_number: "A9N15656",
      manufacturer: "Schneider Electric",
      series: "Acti9 STI 3P 25A 10x38 Fuse Holder",
      category: "fuse",
      poles: 3,
      rated_amps: 25,
      icu_ka: 20,
      width_mm: 54,
      height_mm: 81,
      depth_mm: 75,
      din_rail: true,
      heat_loss_watts: 4.8,
      arc_clearance_top_mm: 20,
      min_cable_bend_mm: 55,
      line_terminal_offset_mm: [27.0, 74.0, 24.0],
      load_terminal_offset_mm: [27.0, 7.0, 24.0],
      rated_voltage_v: "500V AC gG/aM",
      breaking_curve: "3x 10x38mm Linked Drawer",
      mounting_note: "35mm DIN Rail, Blown-fuse neon opt."
    },
    {
      part_number: "DF103V",
      manufacturer: "Schneider Electric",
      series: "TeSys DF10 3P 32A Fuse Disconnector",
      category: "fuse",
      poles: 3,
      rated_amps: 32,
      icu_ka: 120,
      width_mm: 52.5,
      height_mm: 79.5,
      depth_mm: 61,
      din_rail: true,
      heat_loss_watts: 6.0,
      arc_clearance_top_mm: 25,
      min_cable_bend_mm: 60,
      line_terminal_offset_mm: [26.25, 72.0, 24.0],
      load_terminal_offset_mm: [26.25, 7.5, 24.0],
      rated_voltage_v: "690V AC (10x38mm)",
      breaking_curve: "Built-in Blown Fuse Indicator LED",
      mounting_note: "35mm DIN Rail, IEC 60947-3"
    },
    {
      part_number: "31102",
      manufacturer: "Schneider Electric",
      series: "Fupact ISFT160 3P NH00 Fuse Switch",
      category: "fuse",
      poles: 3,
      rated_amps: 160,
      icu_ka: 80,
      width_mm: 106,
      height_mm: 195,
      depth_mm: 95,
      din_rail: false,
      heat_loss_watts: 18.0,
      arc_clearance_top_mm: 40,
      min_cable_bend_mm: 140,
      line_terminal_offset_mm: [53.0, 178.0, 38.0],
      load_terminal_offset_mm: [53.0, 17.0, 38.0],
      rated_voltage_v: "690V AC (NH00)",
      breaking_curve: "Knife Fuse Blade NH00 gG",
      mounting_note: "Plate M6 or 60mm Busbar Mount"
    },

    // --- Schneider Altivar VFD ---
    {
      part_number: "ATV320U22N4C",
      manufacturer: "Schneider Electric",
      series: "Altivar Machine ATV320 2.2kW",
      category: "vfd",
      poles: 3,
      rated_amps: 5.6,
      icu_ka: 5,
      width_mm: 105,
      height_mm: 143,
      depth_mm: 158,
      din_rail: true,
      heat_loss_watts: 76.0,
      arc_clearance_top_mm: 50,
      min_cable_bend_mm: 100,
      line_terminal_offset_mm: [52.5, 134.0, 48.0],
      load_terminal_offset_mm: [52.5, 10.0, 48.0],
      rated_voltage_v: "380-500V 3P",
      breaking_curve: "STO SIL3 + CANopen/Modbus",
      mounting_note: "50mm top/bottom air clearance req."
    },
    {
      part_number: "ATV320U75N4B",
      manufacturer: "Schneider Electric",
      series: "Altivar Machine ATV320 7.5kW",
      category: "vfd",
      poles: 3,
      rated_amps: 17.0,
      icu_ka: 5,
      width_mm: 150,
      height_mm: 308,
      depth_mm: 232,
      din_rail: false,
      heat_loss_watts: 195.0,
      arc_clearance_top_mm: 80,
      min_cable_bend_mm: 160,
      line_terminal_offset_mm: [75.0, 290.0, 62.0],
      load_terminal_offset_mm: [75.0, 16.0, 62.0],
      rated_voltage_v: "380-500V 3P",
      breaking_curve: "Book Format Forced Fan",
      mounting_note: "Backplate Screw M5, 50mm top/bottom"
    },
    {
      part_number: "ATV630D15N4",
      manufacturer: "Schneider Electric",
      series: "Altivar Process ATV630 15kW",
      category: "vfd",
      poles: 3,
      rated_amps: 31.7,
      icu_ka: 50,
      width_mm: 211,
      height_mm: 546,
      depth_mm: 232,
      din_rail: false,
      heat_loss_watts: 375.0,
      arc_clearance_top_mm: 100,
      min_cable_bend_mm: 220,
      line_terminal_offset_mm: [105.5, 520.0, 70.0],
      load_terminal_offset_mm: [105.5, 24.0, 70.0],
      rated_voltage_v: "380-480V 3P",
      breaking_curve: "Pump/Fan Process Drive + DC Choke",
      mounting_note: "Backplate M6, Dedicated Fan Airflow"
    },

    // --- Schneider Control, PLC, PSU, Relay, Metering ---
    {
      part_number: "RXM4AB2BD",
      manufacturer: "Schneider Electric",
      series: "Harmony RXM 4CO 24VDC Plug Relay",
      category: "relay_plc",
      poles: 1,
      rated_amps: 6,
      icu_ka: 0,
      width_mm: 27,
      height_mm: 79,
      depth_mm: 79,
      din_rail: true,
      heat_loss_watts: 1.2,
      arc_clearance_top_mm: 15,
      min_cable_bend_mm: 40,
      line_terminal_offset_mm: [13.5, 72.0, 20.0],
      load_terminal_offset_mm: [13.5, 7.0, 20.0],
      rated_voltage_v: "24V DC Coil / 250V",
      breaking_curve: "4 C/O + LED + Lock Test Lever",
      mounting_note: "35mm DIN Rail w/ RXZE2S114M Socket"
    },
    {
      part_number: "RM22TR33",
      manufacturer: "Schneider Electric",
      series: "Harmony Control Phase Sequence Relay",
      category: "relay_plc",
      poles: 3,
      rated_amps: 8,
      icu_ka: 0,
      width_mm: 22.5,
      height_mm: 90,
      depth_mm: 73,
      din_rail: true,
      heat_loss_watts: 2.0,
      arc_clearance_top_mm: 15,
      min_cable_bend_mm: 45,
      line_terminal_offset_mm: [11.25, 82.0, 22.0],
      load_terminal_offset_mm: [11.25, 8.0, 22.0],
      rated_voltage_v: "380-480V AC 3P",
      breaking_curve: "Under/Overvoltage + Phase Loss",
      mounting_note: "35mm DIN Rail"
    },
    {
      part_number: "ABLS1A24050",
      manufacturer: "Schneider Electric",
      series: "Modicon ABLS 24VDC 5A 120W PSU",
      category: "relay_plc",
      poles: 1,
      rated_amps: 5,
      icu_ka: 0,
      width_mm: 40,
      height_mm: 124,
      depth_mm: 117,
      din_rail: true,
      heat_loss_watts: 14.0,
      arc_clearance_top_mm: 40,
      min_cable_bend_mm: 60,
      line_terminal_offset_mm: [20.0, 114.0, 30.0],
      load_terminal_offset_mm: [20.0, 10.0, 30.0],
      rated_voltage_v: "100-240VAC -> 24VDC",
      breaking_curve: "90% Efficiency, Boost 150%",
      mounting_note: "35mm DIN Rail (Top/Bottom Airflow)"
    },
    {
      part_number: "TM221CE24R",
      manufacturer: "Schneider Electric",
      series: "Modicon M221 24-I/O Ethernet PLC",
      category: "relay_plc",
      poles: 1,
      rated_amps: 2,
      icu_ka: 0,
      width_mm: 110,
      height_mm: 90,
      depth_mm: 70,
      din_rail: true,
      heat_loss_watts: 9.0,
      arc_clearance_top_mm: 25,
      min_cable_bend_mm: 50,
      line_terminal_offset_mm: [55.0, 82.0, 22.0],
      load_terminal_offset_mm: [55.0, 8.0, 22.0],
      rated_voltage_v: "24VDC / 14DI+10RO",
      breaking_curve: "RJ45 Modbus TCP + Serial",
      mounting_note: "35mm DIN Rail, Spring/Screw Plug"
    },
    {
      part_number: "METSEPM5350",
      manufacturer: "Schneider Electric",
      series: "PowerLogic PM5350 Panel Power Meter",
      category: "meter",
      poles: 3,
      rated_amps: 5,
      icu_ka: 0,
      width_mm: 96,
      height_mm: 96,
      depth_mm: 72,
      din_rail: false,
      heat_loss_watts: 5.5,
      arc_clearance_top_mm: 20,
      min_cable_bend_mm: 60,
      line_terminal_offset_mm: [48.0, 86.0, 30.0],
      load_terminal_offset_mm: [48.0, 10.0, 30.0],
      rated_voltage_v: "480V L-L / 5A CT",
      breaking_curve: "Class 0.5S Accuracy + RS485/Eth",
      mounting_note: "92x92mm Door Cutout or Plate Kit"
    },
    {
      part_number: "METSEPM2120",
      manufacturer: "Schneider Electric",
      series: "EasyLogic PM2120 Power & Energy Meter (LED, RS485, Cl.1)",
      category: "meter",
      poles: 3,
      rated_amps: 5,
      icu_ka: 0,
      width_mm: 96,
      height_mm: 96,
      depth_mm: 76.09,
      weight_kg: 0.3,
      din_rail: false,
      heat_loss_watts: 3.3,
      arc_clearance_top_mm: 20,
      min_cable_bend_mm: 60,
      line_terminal_offset_mm: [48.0, 88.0, 26.0],
      load_terminal_offset_mm: [48.0, 8.0, 26.0],
      rated_voltage_v: "35..480V AC L-L (Aux 44..277V AC/DC)",
      breaking_curve: "Class 1 IEC 62053-21 | 15th Harmonic | RS485 Modbus RTU",
      mounting_note: "Clip-on Framework (Emb 61.64mm) | Bot 6 CT + Top 4 V | IP54",
      visual_style: "pm2120_led",
      catalog_source: "METSEPM2120"
    },
    {
      part_number: "METSECT5CC010",
      manufacturer: "Schneider Electric",
      series: "PowerLogic CT 100/5A Tropicalised DIN (Ø21mm)",
      category: "meter",
      poles: 1,
      rated_amps: 100,
      icu_ka: 6,
      width_mm: 44,
      height_mm: 65,
      depth_mm: 37,
      weight_kg: 0.19,
      din_rail: true,
      heat_loss_watts: 2.0,
      arc_clearance_top_mm: 15,
      min_cable_bend_mm: 40,
      line_terminal_offset_mm: [22.0, 58.0, 22.0],
      load_terminal_offset_mm: [22.0, 32.5, 18.5],
      rated_voltage_v: "< 720V AC 50/60Hz (Ui 3kV / Uimp 3kV)",
      breaking_curve: "100/5A | Cl 0.5 @ 2VA, Cl 1 @ 2.5VA, Cl 3 @ 3.5VA | Ith 6kA",
      mounting_note: "DIN Rail Clip-on + Screw Plate | Cable Ø21mm | IP20 | IEC 61869-2",
      visual_style: "ct_din",
      catalog_source: "METSECT5CC010"
    },
    {
      part_number: "METSECT5CC020",
      manufacturer: "Schneider Electric",
      series: "PowerLogic CT 200/5A Tropicalised DIN (Ø21mm)",
      category: "meter",
      poles: 1,
      rated_amps: 200,
      icu_ka: 12,
      width_mm: 44,
      height_mm: 65,
      depth_mm: 37,
      weight_kg: 0.175,
      din_rail: true,
      heat_loss_watts: 4.0,
      arc_clearance_top_mm: 15,
      min_cable_bend_mm: 40,
      line_terminal_offset_mm: [22.0, 58.0, 22.0],
      load_terminal_offset_mm: [22.0, 32.5, 18.5],
      rated_voltage_v: "< 720V AC 50/60Hz (Ui 3kV / Uimp 3kV)",
      breaking_curve: "200/5A | Cl 0.5 @ 4VA, Cl 1 @ 5.5VA, Cl 3 @ 6VA | Ith 12kA",
      mounting_note: "DIN Rail Clip-on + Screw Plate | Cable Ø21mm | IP20 | IEC 61869-2",
      visual_style: "ct_din",
      catalog_source: "METSECT5CC020"
    },

    // --- Schneider Linergy Terminals ---
    {
      part_number: "NSYTRV42-4W",
      manufacturer: "Schneider Electric",
      series: "Linergy TRV42 (4-Way 4mm² Bank)",
      category: "terminal",
      poles: 4,
      rated_amps: 32,
      icu_ka: 0,
      width_mm: 25,
      height_mm: 48,
      depth_mm: 47.5,
      din_rail: true,
      heat_loss_watts: 1.0,
      arc_clearance_top_mm: 10,
      min_cable_bend_mm: 35,
      line_terminal_offset_mm: [12.5, 42.0, 18.0],
      load_terminal_offset_mm: [12.5, 6.0, 18.0],
      rated_voltage_v: "1000V AC/DC",
      breaking_curve: "4x 6.2mm Screw Feed-Through",
      mounting_note: "35mm DIN Rail, Grey Marking Tags"
    },
    {
      part_number: "NSYTRV102-3W",
      manufacturer: "Schneider Electric",
      series: "Linergy TRV102 (3-Way 10mm² Bank)",
      category: "terminal",
      poles: 3,
      rated_amps: 57,
      icu_ka: 0,
      width_mm: 31,
      height_mm: 48,
      depth_mm: 47.5,
      din_rail: true,
      heat_loss_watts: 1.6,
      arc_clearance_top_mm: 10,
      min_cable_bend_mm: 45,
      line_terminal_offset_mm: [15.5, 42.0, 18.0],
      load_terminal_offset_mm: [15.5, 6.0, 18.0],
      rated_voltage_v: "1000V AC/DC",
      breaking_curve: "3x 10.2mm Screw Feed-Through",
      mounting_note: "35mm DIN Rail, End Cover Incl."
    },
    {
      part_number: "NSYTRV352-3W",
      manufacturer: "Schneider Electric",
      series: "Linergy TRV352 (3-Way 35mm² Bank)",
      category: "terminal",
      poles: 3,
      rated_amps: 125,
      icu_ka: 0,
      width_mm: 48,
      height_mm: 60.2,
      depth_mm: 65.7,
      din_rail: true,
      heat_loss_watts: 2.8,
      arc_clearance_top_mm: 15,
      min_cable_bend_mm: 80,
      line_terminal_offset_mm: [24.0, 54.0, 24.0],
      load_terminal_offset_mm: [24.0, 6.0, 24.0],
      rated_voltage_v: "1000V AC/DC",
      breaking_curve: "3x 16mm Heavy Power Terminal",
      mounting_note: "35mm DIN Rail"
    },
    {
      part_number: "NSYTRV42PE",
      manufacturer: "Schneider Electric",
      series: "Linergy TRV42PE Earth Ground Block",
      category: "terminal",
      poles: 2,
      rated_amps: 32,
      icu_ka: 0,
      width_mm: 12.5,
      height_mm: 48,
      depth_mm: 47.5,
      din_rail: true,
      heat_loss_watts: 0.2,
      arc_clearance_top_mm: 10,
      min_cable_bend_mm: 35,
      line_terminal_offset_mm: [6.25, 42.0, 18.0],
      load_terminal_offset_mm: [6.25, 6.0, 18.0],
      rated_voltage_v: "PE DIN Rail Grounded",
      breaking_curve: "Green/Yellow Protective Earth",
      mounting_note: "Snap-clamps directly to DIN Rail PE"
    },
    {
      part_number: "VPR-2P-80A",
      manufacturer: "Schneider Electric",
      series: "Dual LED Volt/Amp Protector 230V 80A",
      category: "meter",
      visual_style: "led_vpr_80a",
      poles: 2,
      rated_amps: 80,
      icu_ka: 10,
      width_mm: 36,
      height_mm: 85,
      depth_mm: 66,
      din_rail: true,
      heat_loss_watts: 1.8,
      arc_clearance_top_mm: 20,
      min_cable_bend_mm: 50,
      line_terminal_offset_mm: [18.0, 77.0, 22.0],
      load_terminal_offset_mm: [18.0, 8.0, 22.0],
      rated_voltage_v: "230V AC 50/60Hz",
      breaking_curve: "Over/Under Voltage & Current Relay",
      mounting_note: "35mm DIN Rail, 2-Module 36mm"
    },
    {
      part_number: "LGYT-N-12",
      manufacturer: "Schneider Electric",
      series: "Neutral Brass Terminal Bar 12-Way (N)",
      category: "terminal",
      visual_style: "brass_bar_n",
      poles: 1,
      rated_amps: 100,
      icu_ka: 0,
      width_mm: 160,
      height_mm: 22,
      depth_mm: 22,
      din_rail: false,
      heat_loss_watts: 0.5,
      arc_clearance_top_mm: 10,
      min_cable_bend_mm: 35,
      line_terminal_offset_mm: [80.0, 11.0, 18.0],
      load_terminal_offset_mm: [80.0, 11.0, 18.0],
      rated_voltage_v: "400V AC Neutral",
      breaking_curve: "Machined Brass Busbar + 12 Screws",
      mounting_note: "Backplate Top/Bottom Screw Mount"
    },
    {
      part_number: "LGYT-PE-12",
      manufacturer: "Schneider Electric",
      series: "Earth Brass Terminal Bar 12-Way (PE)",
      category: "terminal",
      visual_style: "brass_bar_pe",
      poles: 1,
      rated_amps: 100,
      icu_ka: 0,
      width_mm: 160,
      height_mm: 22,
      depth_mm: 22,
      din_rail: false,
      heat_loss_watts: 0.2,
      arc_clearance_top_mm: 10,
      min_cable_bend_mm: 35,
      line_terminal_offset_mm: [80.0, 11.0, 18.0],
      load_terminal_offset_mm: [80.0, 11.0, 18.0],
      rated_voltage_v: "PE Protective Earth",
      breaking_curve: "Machined Brass Busbar + 12 Screws",
      mounting_note: "Backplate Top/Bottom Screw Mount"
    },
    {
      part_number: "LGY425048",
      manufacturer: "Schneider Electric",
      series: "Linergy DS 4P 250A Distribution Block (12-Way/Phase)",
      category: "terminal",
      visual_style: "dist_block_linergy",
      poles: 4,
      rated_amps: 250,
      icu_ka: 35,
      width_mm: 162,
      height_mm: 100,
      depth_mm: 50.5,
      pole_pitch_mm: 36,
      din_rail: false,
      heat_loss_watts: 4.2,
      weight_kg: 0.72,
      arc_clearance_top_mm: 15,
      min_cable_bend_mm: 45,
      line_terminal_offset_mm: [81.0, 90.0, 26.0],
      load_terminal_offset_mm: [81.0, 10.0, 26.0],
      rated_voltage_v: "690V AC (4x12 Outputs)",
      breaking_curve: "Brass Phase Bars L1/L2/L3/N + IP20 Cover",
      mounting_note: "DIN Rail or Backplate Screw Mount (4x Ø5)"
    },
    {
      part_number: "A9XPH312",
      manufacturer: "Schneider Electric",
      series: "Acti9 3P Comb Busbar 12-Mod (100A)",
      category: "terminal",
      visual_style: "comb_busbar",
      poles: 3,
      rated_amps: 100,
      icu_ka: 0,
      width_mm: 216,
      height_mm: 20,
      depth_mm: 16,
      din_rail: false,
      heat_loss_watts: 0.9,
      arc_clearance_top_mm: 10,
      min_cable_bend_mm: 25,
      line_terminal_offset_mm: [108.0, 10.0, 14.0],
      load_terminal_offset_mm: [108.0, 10.0, 14.0],
      rated_voltage_v: "415V AC Comb Bridge",
      breaking_curve: "Orange End-Cap Insulated Copper Comb",
      mounting_note: "Direct Terminal Bridge over MCBs"
    },
    {
      part_number: "WAGO-221-413",
      manufacturer: "Schneider Electric",
      series: "Compact 3-Way Lever Connector (32A)",
      category: "terminal",
      visual_style: "wago_lever",
      poles: 3,
      rated_amps: 32,
      icu_ka: 0,
      width_mm: 24,
      height_mm: 22,
      depth_mm: 12,
      din_rail: false,
      heat_loss_watts: 0.2,
      arc_clearance_top_mm: 8,
      min_cable_bend_mm: 20,
      line_terminal_offset_mm: [12.0, 18.0, 10.0],
      load_terminal_offset_mm: [12.0, 4.0, 10.0],
      rated_voltage_v: "450V AC",
      breaking_curve: "Orange Lever Cage Clamp",
      mounting_note: "Free/Plate Splicing Block"
    },
    {
      part_number: "FLEX-CONDUIT-25",
      manufacturer: "Schneider Electric",
      series: "Corrugated Conduit Sleeve Ø25mm",
      category: "terminal",
      visual_style: "flex_conduit",
      poles: 1,
      rated_amps: 0,
      icu_ka: 0,
      width_mm: 28,
      height_mm: 80,
      depth_mm: 28,
      din_rail: false,
      heat_loss_watts: 0,
      arc_clearance_top_mm: 5,
      min_cable_bend_mm: 30,
      line_terminal_offset_mm: [14.0, 72.0, 18.0],
      load_terminal_offset_mm: [14.0, 8.0, 18.0],
      rated_voltage_v: "Cable Entry Conduit",
      breaking_curve: "Ribbed PVC Orange Conduit",
      mounting_note: "Top/Bottom Enclosure Entry"
    },
    {
      part_number: "MS132-16",
      manufacturer: "ABB",
      series: "MS132-16 Rotary Motor Starter (10-16A)",
      category: "overload",
      visual_style: "rotary_mpcb",
      poles: 3,
      rated_amps: 16,
      icu_ka: 100,
      width_mm: 45,
      height_mm: 90,
      depth_mm: 86.75,
      din_rail: true,
      heat_loss_watts: 5.8,
      arc_clearance_top_mm: 25,
      min_cable_bend_mm: 60,
      line_terminal_offset_mm: [22.5, 81.0, 26.0],
      load_terminal_offset_mm: [22.5, 9.0, 26.0],
      rated_voltage_v: "690V AC",
      breaking_curve: "Rotary ON/OFF Class 10",
      mounting_note: "35mm DIN Rail, Rotary Handle"
    },

    // --- Reference Multi-Brand (ABB / Siemens) for compatibility with AIENGPANEL ---
    {
      part_number: "XT2N 160",
      manufacturer: "ABB",
      series: "Tmax XT2N 160 TMA160",
      category: "mccb",
      poles: 3,
      rated_amps: 160,
      icu_ka: 36,
      width_mm: 90,
      height_mm: 130,
      depth_mm: 82.5,
      din_rail: false,
      heat_loss_watts: 24.0,
      arc_clearance_top_mm: 60,
      min_cable_bend_mm: 160,
      line_terminal_offset_mm: [45.0, 120.0, 40.0],
      load_terminal_offset_mm: [45.0, 10.0, 40.0],
      rated_voltage_v: "690V AC",
      breaking_curve: "TMA Adjustable",
      mounting_note: "Backplate Screw M4"
    },
    {
      part_number: "S201-C16",
      manufacturer: "ABB",
      series: "System pro M S201 C16 1P",
      category: "mcb",
      poles: 1,
      rated_amps: 16,
      icu_ka: 6,
      width_mm: 17.5,
      height_mm: 88,
      depth_mm: 69,
      din_rail: true,
      heat_loss_watts: 2.5,
      arc_clearance_top_mm: 35,
      min_cable_bend_mm: 50,
      line_terminal_offset_mm: [8.75, 80.0, 22.0],
      load_terminal_offset_mm: [8.75, 8.0, 22.0],
      rated_voltage_v: "230/400V AC",
      breaking_curve: "Curve C",
      mounting_note: "35mm DIN Rail"
    },
    {
      part_number: "3VA1110-4ED32-0AA0",
      manufacturer: "Siemens",
      series: "SENTRON 3VA1 100A 3P",
      category: "mccb",
      poles: 3,
      rated_amps: 100,
      icu_ka: 36,
      width_mm: 76.2,
      height_mm: 130,
      depth_mm: 70,
      din_rail: false,
      heat_loss_watts: 18.0,
      arc_clearance_top_mm: 55,
      min_cable_bend_mm: 145,
      line_terminal_offset_mm: [38.1, 120.0, 35.0],
      load_terminal_offset_mm: [38.1, 10.0, 35.0],
      rated_voltage_v: "690V AC",
      breaking_curve: "TM210 Fixed-Mag",
      mounting_note: "Backplate M4"
    }
  ];

  // Official Schneider Electric EasyPact CVS 2024 (LVED210011EN) frames, CNC holes (C-2/C-3/F-18), & derating (B-2/B-3/F-11)
  var CVS_FRAMES = {
    BS_3P: {
      poles: 3, width_mm: 75, height_mm: 130, depth_mm: 60, toggle_depth_mm: 81, pole_pitch_mm: 25, weight_kg: 0.78,
      safety: { top: 35, bottom: 35, side: 5 }, line: [37.5, 122.5, 24], load: [37.5, 7.5, 24], bend: 120,
      holes: [{ x: 25.0, y: 120.5, dia_mm: 3.65, screw: "M4" }, { x: 50.0, y: 9.5, dia_mm: 3.65, screw: "M4" }],
      note: "Backplate 2x Ø3.65 (M4) or DIN EZADINR (F-18)"
    },
    BS_4P: {
      poles: 4, width_mm: 100, height_mm: 130, depth_mm: 60, toggle_depth_mm: 81, pole_pitch_mm: 25, weight_kg: 1.0,
      safety: { top: 35, bottom: 35, side: 5 }, line: [50.0, 122.5, 24], load: [50.0, 7.5, 24], bend: 120,
      holes: [
        { x: 25.0, y: 120.5, dia_mm: 3.65, screw: "M4" }, { x: 75.0, y: 120.5, dia_mm: 3.65, screw: "M4" },
        { x: 25.0, y: 9.5, dia_mm: 3.65, screw: "M4" }, { x: 75.0, y: 9.5, dia_mm: 3.65, screw: "M4" }
      ],
      note: "Backplate 4x Ø3.65 (M4) (F-18)"
    },
    S_3P: {
      poles: 3, width_mm: 105, height_mm: 161, depth_mm: 86, toggle_depth_mm: 126, pole_pitch_mm: 35, weight_kg: 1.8,
      safety: { top: 35, bottom: 35, side: 5 }, line: [52.5, 150.5, 21.5], load: [52.5, 10.5, 21.5], bend: 165,
      holes: [{ x: 70.0, y: 143.0, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 35.0, y: 18.0, dia_mm: 6.0, screw: "M5/Ø6" }],
      note: "Backplate 2x Ø6 (C-2/C-3) or DIN Adaptor"
    },
    S_4P: {
      poles: 4, width_mm: 140, height_mm: 161, depth_mm: 86, toggle_depth_mm: 126, pole_pitch_mm: 35, weight_kg: 2.2,
      safety: { top: 35, bottom: 35, side: 5 }, line: [70.0, 150.5, 21.5], load: [70.0, 10.5, 21.5], bend: 165,
      holes: [
        { x: 35.0, y: 143.0, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 105.0, y: 143.0, dia_mm: 6.0, screw: "M5/Ø6" },
        { x: 35.0, y: 18.0, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 105.0, y: 18.0, dia_mm: 6.0, screw: "M5/Ø6" }
      ],
      note: "Backplate 4x Ø6 (C-2/C-3)"
    },
    L_3P: {
      poles: 3, width_mm: 140, height_mm: 255, depth_mm: 110, toggle_depth_mm: 168, pole_pitch_mm: 45, weight_kg: 4.7,
      safety: { top: 60, bottom: 60, side: 5 }, line: [70.0, 241.0, 26.0], load: [70.0, 14.0, 26.0], bend: 300,
      holes: [
        { x: 47.5, y: 227.5, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 92.5, y: 227.5, dia_mm: 6.0, screw: "M5/Ø6" },
        { x: 47.5, y: 27.5, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 92.5, y: 27.5, dia_mm: 6.0, screw: "M5/Ø6" }
      ],
      note: "Backplate 4x Ø6 (C-2/C-3), 45mm Pitch, Ø13 Studs"
    },
    L_4P: {
      poles: 4, width_mm: 185, height_mm: 255, depth_mm: 110, toggle_depth_mm: 168, pole_pitch_mm: 45, weight_kg: 6.3,
      safety: { top: 60, bottom: 60, side: 5 }, line: [92.5, 241.0, 26.0], load: [92.5, 14.0, 26.0], bend: 300,
      holes: [
        { x: 47.5, y: 227.5, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 137.5, y: 227.5, dia_mm: 6.0, screw: "M5/Ø6" },
        { x: 47.5, y: 27.5, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 137.5, y: 27.5, dia_mm: 6.0, screw: "M5/Ø6" }
      ],
      note: "Backplate 4x Ø6 (C-2/C-3), 45mm Pitch, Ø13 Studs"
    }
  };

  var CVS_DERATING = {
    BS40: { 40: 40.9, 45: 40.4, 50: 40.0, 55: 39.5, 60: 38.0, 65: 37.6, 70: 37.1 },
    BS63: { 40: 64.9, 45: 63.9, 50: 63.0, 55: 62.0, 60: 60.4, 65: 59.4, 70: 58.5 },
    BS100: { 40: 103.0, 45: 101.0, 50: 100.0, 55: 99.0, 60: 94.0, 65: 94.0, 70: 93.0 },
    TM63: { 40: 63, 45: 61, 50: 59, 55: 57, 60: 55, 65: 53, 70: 50 },
    TM100: { 40: 100, 45: 97, 50: 95, 55: 92, 60: 89, 65: 86, 70: 83 },
    TM160: { 40: 160, 45: 156, 50: 152, 55: 148, 60: 144, 65: 140, 70: 136 },
    TM250: { 40: 250, 45: 244, 50: 238, 55: 231, 60: 225, 65: 219, 70: 213 },
    TM400: { 40: 400, 45: 390, 50: 379.3, 55: 368.5, 60: 357.3, 65: 345.8, 70: 334 },
    TM630: { 40: 630, 45: 615.5, 50: 600.7, 55: 585.5, 60: 569.9, 65: 553.8, 70: 537.3 },
    ETS100: { 40: 100, 45: 100, 50: 100, 55: 100, 60: 100, 65: 100, 70: 100 },
    ETS160: { 40: 160, 45: 160, 50: 160, 55: 160, 60: 160, 65: 160, 70: 160 },
    ETS250: { 40: 250, 45: 250, 50: 250, 55: 245, 60: 237, 65: 230, 70: 225 },
    ETS400: { 40: 400, 45: 400, 50: 400, 55: 390, 60: 380, 65: 370, 70: 360 },
    ETS630: { 40: 630, 45: 615, 50: 600, 55: 585, 60: 570, 65: 550, 70: 535 }
  };

  var CVS_2024_SPECS = [
    ["LV510934", "EasyPact CVS100BS TM40D 3P (25kA)", 40, 25, 19.8, 0.78, "BS_3P", "BS40", "TM40D Fixed Front (50°C Rated)"],
    ["LV510936", "EasyPact CVS100BS TM63D 3P (25kA)", 63, 25, 22.9, 0.78, "BS_3P", "BS63", "TM63D Fixed Front (50°C Rated)"],
    ["LV510938", "EasyPact CVS100BS TM100D 3P (25kA)", 100, 25, 33.0, 0.78, "BS_3P", "BS100", "TM100D Fixed Front (50°C Rated)"],
    ["LV510958", "EasyPact CVS100BS TM100D 4P (25kA)", 100, 25, 33.0, 1.0, "BS_4P", "BS100", "TM100D 4P3d Fixed Front (50°C Rated)"],
    ["LV510305", "EasyPact CVS100B TM63D 3P (25kA)", 63, 25, 22.9, 1.8, "S_3P", "TM63", "TM63D Thermal-Mag 0.7..1xIn"],
    ["LV510307", "EasyPact CVS100B TM100D 3P (25kA)", 100, 25, 41.1, 1.8, "S_3P", "TM100", "TM100D Thermal-Mag 0.7..1xIn"],
    ["LV510337", "EasyPact CVS100F TM100D 3P (36kA)", 100, 36, 41.1, 1.8, "S_3P", "TM100", "TM100D Thermal-Mag 0.7..1xIn"],
    ["LV510347", "EasyPact CVS100F TM100D 4P (36kA)", 100, 36, 41.1, 2.2, "S_4P", "TM100", "TM100D 4P3d Thermal-Mag"],
    ["LV510477", "EasyPact CVS100N TM100D 3P (50kA)", 100, 50, 41.1, 1.8, "S_3P", "TM100", "TM100D Thermal-Mag 50kA"],
    ["LV510553", "EasyPact CVS100F ETS 2.2 100A 3P (36kA)", 100, 36, 13.1, 1.8, "S_3P", "ETS100", "Electronic ETS 2.2 LSoI (40..100A)"],
    ["LV516303", "EasyPact CVS160B TM160D 3P (25kA)", 160, 25, 42.2, 1.8, "S_3P", "TM160", "TM160D Thermal-Mag 0.7..1xIn"],
    ["LV516333", "EasyPact CVS160F TM160D 3P (36kA)", 160, 36, 42.2, 1.8, "S_3P", "TM160", "TM160D Thermal-Mag 0.7..1xIn"],
    ["LV516343", "EasyPact CVS160F TM160D 4P (36kA)", 160, 36, 42.2, 2.3, "S_4P", "TM160", "TM160D 4P3d Thermal-Mag"],
    ["LV516506", "EasyPact CVS160F ETS 2.2 160A 3P (36kA)", 160, 36, 27.9, 1.8, "S_3P", "ETS160", "Electronic ETS 2.2 LSoI (63..160A)"],
    ["LV525303", "EasyPact CVS250B TM250D 3P (25kA)", 250, 25, 56.3, 2.0, "S_3P", "TM250", "TM250D Thermal-Mag 0.7..1xIn"],
    ["LV525333", "EasyPact CVS250F TM250D 3P (36kA)", 250, 36, 56.3, 2.0, "S_3P", "TM250", "TM250D Thermal-Mag 0.7..1xIn"],
    ["LV525343", "EasyPact CVS250F TM250D 4P (36kA)", 250, 36, 56.3, 2.6, "S_4P", "TM250", "TM250D 4P3d Thermal-Mag"],
    ["LV525453", "EasyPact CVS250N TM250D 3P (50kA)", 250, 50, 56.3, 2.0, "S_3P", "TM250", "TM250D Thermal-Mag 50kA"],
    ["LV525506", "EasyPact CVS250F ETS 2.2 250A 3P (36kA)", 250, 36, 57.0, 2.0, "S_3P", "ETS250", "Electronic ETS 2.2 LSoI (100..250A)"],
    ["LV540306", "EasyPact CVS400F TM400D 3P (36kA)", 400, 36, 90.0, 4.7, "L_3P", "TM400", "TM400D Thermal-Mag 0.7..1xIn"],
    ["LV540309", "EasyPact CVS400F TM400D 4P (36kA)", 400, 36, 90.0, 6.3, "L_4P", "TM400", "TM400D 4P3d Thermal-Mag"],
    ["LV540316", "EasyPact CVS400N TM400D 3P (50kA)", 400, 50, 90.0, 4.7, "L_3P", "TM400", "TM400D Thermal-Mag 50kA"],
    ["LV540505", "EasyPact CVS400F ETS 2.3 400A 3P (36kA)", 400, 36, 72.0, 4.7, "L_3P", "ETS400", "Electronic ETS 2.3 LSoI (160..400A)"],
    ["LV540510", "EasyPact CVS400N ETS 2.3 400A 3P (50kA)", 400, 50, 72.0, 4.7, "L_3P", "ETS400", "Electronic ETS 2.3 LSoI 50kA"],
    ["LV563307", "EasyPact CVS630F TM630D 3P (36kA)", 630, 36, 178.5, 5.2, "L_3P", "TM630", "TM630D Thermal-Mag 0.7..1xIn"],
    ["LV563310", "EasyPact CVS630F TM630D 4P (36kA)", 630, 36, 178.5, 7.1, "L_4P", "TM630", "TM630D 4P3d Thermal-Mag"],
    ["LV563317", "EasyPact CVS630N TM630D 3P (50kA)", 630, 50, 178.5, 5.2, "L_3P", "TM630", "TM630D Thermal-Mag 50kA"],
    ["LV563505", "EasyPact CVS630F ETS 2.3 630A 3P (36kA)", 630, 36, 142.9, 5.2, "L_3P", "ETS630", "Electronic ETS 2.3 LSoI (250..630A)"],
    ["LV563515", "EasyPact CVS630H ETS 2.3 630A 3P (70kA)", 630, 70, 142.9, 5.2, "L_3P", "ETS630", "Electronic ETS 2.3 LSoI 70kA"]
  ];

  CVS_2024_SPECS.forEach(function (r) {
    var fr = CVS_FRAMES[r[6]];
    COMPONENTS.push({
      part_number: r[0],
      manufacturer: "Schneider Electric",
      series: r[1],
      category: "mccb",
      poles: fr.poles,
      rated_amps: r[2],
      icu_ka: r[3],
      width_mm: fr.width_mm,
      height_mm: fr.height_mm,
      depth_mm: fr.depth_mm,
      toggle_depth_mm: fr.toggle_depth_mm,
      weight_kg: r[5] || fr.weight_kg,
      pole_pitch_mm: fr.pole_pitch_mm,
      din_rail: false,
      heat_loss_watts: r[4],
      arc_clearance_top_mm: fr.safety.top,
      safety_clearance_mm: { top: fr.safety.top, bottom: fr.safety.bottom, side: fr.safety.side },
      min_cable_bend_mm: fr.bend,
      line_terminal_offset_mm: fr.line.slice(),
      load_terminal_offset_mm: fr.load.slice(),
      mounting_holes_mm: fr.holes.map(function (h) { return { x: h.x, y: h.y, dia_mm: h.dia_mm, screw: h.screw }; }),
      derating_by_temp_c: CVS_DERATING[r[7]],
      catalog_source: "LVED210011EN-2024",
      rated_voltage_v: r[6].indexOf("BS") === 0 ? "415V AC (Ics 17kA)" : "440V AC (Ics=100% Icu)",
      breaking_curve: r[8],
      mounting_note: fr.note
    });
  });

  // Official Schneider Electric ComPact NSX & NSXm (Catalogue LVPED217032EN) frames, CNC holes (p.189/193/200-201), & derating (p.178)
  var NSX_FRAMES = {
    NSXM_3P: {
      poles: 3, width_mm: 81, height_mm: 137, depth_mm: 80, toggle_depth_mm: 101.9, pole_pitch_mm: 27, weight_kg: 1.06, din_rail: true,
      safety: { top: 40, bottom: 30, side: 5 }, line: [40.5, 128.0, 24.0], load: [40.5, 9.0, 24.0], bend: 120,
      holes: [{ x: 27.0, y: 125.5, dia_mm: 4.5, screw: "M4" }, { x: 54.0, y: 11.5, dia_mm: 4.5, screw: "M4" }],
      note: "35mm DIN Rail (integrated) or Backplate 2x Ø4.5 M4 (LVPED217032EN p.193)"
    },
    NSXM_4P: {
      poles: 4, width_mm: 108, height_mm: 137, depth_mm: 80, toggle_depth_mm: 101.9, pole_pitch_mm: 27, weight_kg: 1.42, din_rail: true,
      safety: { top: 40, bottom: 30, side: 5 }, line: [54.0, 128.0, 24.0], load: [54.0, 9.0, 24.0], bend: 120,
      holes: [{ x: 27.0, y: 125.5, dia_mm: 4.5, screw: "M4" }, { x: 81.0, y: 11.5, dia_mm: 4.5, screw: "M4" }],
      note: "35mm DIN Rail (integrated) or Backplate 2x Ø4.5 M4 (p.193)"
    },
    NSXM_VIGI_3P: {
      poles: 3, width_mm: 108, height_mm: 144, depth_mm: 80, toggle_depth_mm: 101.9, pole_pitch_mm: 27, weight_kg: 1.63, din_rail: true,
      safety: { top: 40, bottom: 30, side: 5 }, line: [54.0, 135.0, 24.0], load: [54.0, 9.0, 24.0], bend: 120,
      holes: [{ x: 27.0, y: 132.5, dia_mm: 4.5, screw: "M4" }, { x: 81.0, y: 11.5, dia_mm: 4.5, screw: "M4" }],
      note: "DIN Rail or Backplate 2x Ø4.5 M4, MicroLogic Vigi 4.1 Earth Leakage (p.189/193)"
    },
    NSXM_VIGI_4P: {
      poles: 4, width_mm: 108, height_mm: 144, depth_mm: 80, toggle_depth_mm: 101.9, pole_pitch_mm: 27, weight_kg: 1.75, din_rail: true,
      safety: { top: 40, bottom: 30, side: 5 }, line: [54.0, 135.0, 24.0], load: [54.0, 9.0, 24.0], bend: 120,
      holes: [{ x: 27.0, y: 132.5, dia_mm: 4.5, screw: "M4" }, { x: 81.0, y: 11.5, dia_mm: 4.5, screw: "M4" }],
      note: "DIN Rail or Backplate 2x Ø4.5 M4, 4P MicroLogic Vigi 4.1 (p.189/193)"
    },
    NSX_S_3P: {
      poles: 3, width_mm: 105, height_mm: 161, depth_mm: 86, toggle_depth_mm: 126, pole_pitch_mm: 35, weight_kg: 2.05, din_rail: false,
      safety: { top: 40, bottom: 40, side: 5 }, line: [52.5, 148.0, 22.0], load: [52.5, 13.0, 22.0], bend: 165,
      holes: [{ x: 70.0, y: 143.0, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 35.0, y: 18.0, dia_mm: 6.0, screw: "M5/Ø6" }],
      note: "Backplate 2x Ø6 (p.200) or DIN Adapter"
    },
    NSX_S_4P: {
      poles: 4, width_mm: 140, height_mm: 161, depth_mm: 86, toggle_depth_mm: 126, pole_pitch_mm: 35, weight_kg: 2.6, din_rail: false,
      safety: { top: 40, bottom: 40, side: 5 }, line: [70.0, 148.0, 22.0], load: [70.0, 13.0, 22.0], bend: 165,
      holes: [
        { x: 35.0, y: 143.0, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 105.0, y: 143.0, dia_mm: 6.0, screw: "M5/Ø6" },
        { x: 35.0, y: 18.0, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 105.0, y: 18.0, dia_mm: 6.0, screw: "M5/Ø6" }
      ],
      note: "Backplate 4x Ø6 (p.200), 35mm Pole Pitch"
    },
    NSX_L_3P: {
      poles: 3, width_mm: 140, height_mm: 255, depth_mm: 110, toggle_depth_mm: 168, pole_pitch_mm: 45, weight_kg: 6.05, din_rail: false,
      safety: { top: 40, bottom: 40, side: 5 }, line: [70.0, 236.0, 26.0], load: [70.0, 19.0, 26.0], bend: 300,
      holes: [
        { x: 47.5, y: 227.5, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 92.5, y: 227.5, dia_mm: 6.0, screw: "M5/Ø6" },
        { x: 47.5, y: 27.5, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 92.5, y: 27.5, dia_mm: 6.0, screw: "M5/Ø6" }
      ],
      note: "Backplate 4x Ø6 (p.200), 45mm Pitch, M10 Studs"
    },
    NSX_L_4P: {
      poles: 4, width_mm: 185, height_mm: 255, depth_mm: 110, toggle_depth_mm: 168, pole_pitch_mm: 45, weight_kg: 7.9, din_rail: false,
      safety: { top: 40, bottom: 40, side: 5 }, line: [92.5, 236.0, 26.0], load: [92.5, 19.0, 26.0], bend: 300,
      holes: [
        { x: 47.5, y: 227.5, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 137.5, y: 227.5, dia_mm: 6.0, screw: "M5/Ø6" },
        { x: 47.5, y: 27.5, dia_mm: 6.0, screw: "M5/Ø6" }, { x: 137.5, y: 27.5, dia_mm: 6.0, screw: "M5/Ø6" }
      ],
      note: "Backplate 4x Ø6 (p.200), 45mm Pitch, M10 Studs"
    }
  };

  var NSX_DERATING = {
    TM16: { 40: 16, 45: 15.6, 50: 15.2, 55: 14.8, 60: 14.5, 65: 14, 70: 13.8 },
    TM25: { 40: 25, 45: 24.5, 50: 24, 55: 23.5, 60: 23, 65: 22, 70: 21 },
    TM32: { 40: 32, 45: 31.3, 50: 30.5, 55: 30, 60: 29.5, 65: 29, 70: 28.5 },
    TM40: { 40: 40, 45: 39, 50: 38, 55: 37, 60: 36, 65: 35, 70: 34 },
    TM50: { 40: 50, 45: 49, 50: 48, 55: 47, 60: 46, 65: 45, 70: 44 },
    TM63: { 40: 63, 45: 61.5, 50: 60, 55: 58, 60: 57, 65: 55, 70: 54 },
    TM80: { 40: 80, 45: 78, 50: 76, 55: 74, 60: 72, 65: 70, 70: 68 },
    TM100: { 40: 100, 45: 97.5, 50: 95, 55: 92.5, 60: 90, 65: 87.5, 70: 85 },
    TM125: { 40: 125, 45: 122, 50: 119, 55: 116, 60: 113, 65: 109, 70: 106 },
    TM160: { 40: 160, 45: 156, 50: 152, 55: 148, 60: 144, 65: 140, 70: 136 },
    TM250: { 40: 250, 45: 244, 50: 238, 55: 231, 60: 225, 65: 219, 70: 213 },
    EL100: { 40: 100, 45: 100, 50: 100, 55: 100, 60: 100, 65: 100, 70: 100 },
    EL160: { 40: 160, 45: 160, 50: 160, 55: 160, 60: 160, 65: 160, 70: 160 },
    EL250: { 40: 250, 45: 250, 50: 250, 55: 245, 60: 237, 65: 230, 70: 225 },
    EL400: { 40: 400, 45: 400, 50: 400, 55: 390, 60: 380, 65: 370, 70: 360 },
    EL570: { 40: 570, 45: 570, 50: 570, 55: 555, 60: 540, 65: 525, 70: 510 },
    EL630: { 40: 630, 45: 615, 50: 600, 55: 585, 60: 570, 65: 550, 70: 535 }
  };

  // [part_number, series, rated_amps, icu_ka, heat_loss_watts, weight_kg, frameKey, deratingKey, breaking_curve, visual_style]
  var NSX_2019_SPECS = [
    // ComPact NSXm TM-D EverLink (p.177, p.189, p.261-262)
    ["LV426300", "ComPact NSXm 16F TM16D 3P EverLink (36kA)", 16, 36, 6.9, 1.06, "NSXM_3P", "TM16", "TM16D Thermal-Mag EverLink", "nsxm_tmd"],
    ["LV426301", "ComPact NSXm 25F TM25D 3P EverLink (36kA)", 25, 36, 8.4, 1.06, "NSXM_3P", "TM25", "TM25D Thermal-Mag EverLink", "nsxm_tmd"],
    ["LV426302", "ComPact NSXm 32F TM32D 3P EverLink (36kA)", 32, 36, 9.9, 1.06, "NSXM_3P", "TM32", "TM32D Thermal-Mag EverLink", "nsxm_tmd"],
    ["LV426303", "ComPact NSXm 40F TM40D 3P EverLink (36kA)", 40, 36, 11.4, 1.06, "NSXM_3P", "TM40", "TM40D Thermal-Mag EverLink", "nsxm_tmd"],
    ["LV426304", "ComPact NSXm 50F TM50D 3P EverLink (36kA)", 50, 36, 13.8, 1.06, "NSXM_3P", "TM50", "TM50D Thermal-Mag EverLink", "nsxm_tmd"],
    ["LV426305", "ComPact NSXm 63F TM63D 3P EverLink (36kA)", 63, 36, 17.1, 1.06, "NSXM_3P", "TM63", "TM63D Thermal-Mag EverLink", "nsxm_tmd"],
    ["LV426306", "ComPact NSXm 80F TM80D 3P EverLink (36kA)", 80, 36, 17.4, 1.06, "NSXM_3P", "TM80", "TM80D Thermal-Mag EverLink", "nsxm_tmd"],
    ["LV426307", "ComPact NSXm 100F TM100D 3P EverLink (36kA)", 100, 36, 22.5, 1.06, "NSXM_3P", "TM100", "TM100D Thermal-Mag EverLink", "nsxm_tmd"],
    ["LV426308", "ComPact NSXm 125F TM125D 3P EverLink (36kA)", 125, 36, 27.9, 1.06, "NSXM_3P", "TM125", "TM125D Thermal-Mag EverLink", "nsxm_tmd"],
    ["LV426309", "ComPact NSXm 160F TM160D 3P EverLink (36kA)", 160, 36, 41.1, 1.06, "NSXM_3P", "TM160", "TM160D Thermal-Mag EverLink", "nsxm_tmd"],
    ["LV426325", "ComPact NSXm 63F TM63D 4P4d EverLink (36kA)", 63, 36, 22.8, 1.42, "NSXM_4P", "TM63", "TM63D 4P4d Thermal-Mag EverLink", "nsxm_tmd"],
    ["LV426327", "ComPact NSXm 100F TM100D 4P4d EverLink (36kA)", 100, 36, 30.0, 1.42, "NSXM_4P", "TM100", "TM100D 4P4d Thermal-Mag EverLink", "nsxm_tmd"],
    ["LV426329", "ComPact NSXm 160F TM160D 4P4d EverLink (36kA)", 160, 36, 54.8, 1.42, "NSXM_4P", "TM160", "TM160D 4P4d Thermal-Mag EverLink", "nsxm_tmd"],
    ["LV426407", "ComPact NSXm 100N TM100D 3P EverLink (50kA)", 100, 50, 22.5, 1.06, "NSXM_3P", "TM100", "TM100D Thermal-Mag 50kA EverLink", "nsxm_tmd"],
    ["LV426409", "ComPact NSXm 160N TM160D 3P EverLink (50kA)", 160, 50, 41.1, 1.06, "NSXM_3P", "TM160", "TM160D Thermal-Mag 50kA EverLink", "nsxm_tmd"],
    ["LV426509", "ComPact NSXm 160H TM160D 3P EverLink (70kA)", 160, 70, 41.1, 1.06, "NSXM_3P", "TM160", "TM160D Thermal-Mag 70kA EverLink", "nsxm_tmd"],

    // ComPact NSXm MicroLogic Vigi 4.1 Integrated Earth Leakage (p.50, p.177, p.189, p.263-264)
    ["LV426720", "ComPact NSXm 25F MicroLogic Vigi 4.1 3P (36kA)", 25, 36, 4.5, 1.63, "NSXM_VIGI_3P", "EL100", "MicroLogic Vigi 4.1 (30mA..5A ELR)", "nsxm_vigi"],
    ["LV426721", "ComPact NSXm 50F MicroLogic Vigi 4.1 3P (36kA)", 50, 36, 3.6, 1.63, "NSXM_VIGI_3P", "EL100", "MicroLogic Vigi 4.1 (30mA..5A ELR)", "nsxm_vigi"],
    ["LV426722", "ComPact NSXm 100F MicroLogic Vigi 4.1 3P (36kA)", 100, 36, 14.4, 1.63, "NSXM_VIGI_3P", "EL100", "MicroLogic Vigi 4.1 (30mA..5A ELR)", "nsxm_vigi"],
    ["LV426723", "ComPact NSXm 160F MicroLogic Vigi 4.1 3P (36kA)", 160, 36, 36.9, 1.63, "NSXM_VIGI_3P", "EL160", "MicroLogic Vigi 4.1 (30mA..5A ELR)", "nsxm_vigi"],
    ["LV426727", "ComPact NSXm 100F MicroLogic Vigi 4.1 4P (36kA)", 100, 36, 19.2, 1.75, "NSXM_VIGI_4P", "EL100", "MicroLogic Vigi 4.1 4P (30mA..5A ELR)", "nsxm_vigi"],
    ["LV426728", "ComPact NSXm 160F MicroLogic Vigi 4.1 4P (36kA)", 160, 36, 49.2, 1.75, "NSXM_VIGI_4P", "EL160", "MicroLogic Vigi 4.1 4P (30mA..5A ELR)", "nsxm_vigi"],
    ["LV426743", "ComPact NSXm 160H MicroLogic Vigi 4.1 3P (70kA)", 160, 70, 36.9, 1.63, "NSXM_VIGI_3P", "EL160", "MicroLogic Vigi 4.1 70kA ELR", "nsxm_vigi"],

    // ComPact NSXm NA Switch-Disconnectors (p.265)
    ["LV426601", "ComPact NSXm 100NA Switch-Disconnector 3P", 100, 0, 22.5, 1.06, "NSXM_3P", "TM100", "IEC 60947-3 Isolator (AC-22A/23A)", "nsxm_na"],
    ["LV426602", "ComPact NSXm 160NA Switch-Disconnector 3P", 160, 0, 41.1, 1.06, "NSXM_3P", "TM160", "IEC 60947-3 Isolator (AC-22A/23A)", "nsxm_na"],

    // ComPact NSX100/160/250 Complete Fixed (p.187-188, p.275, p.278)
    ["LV429634", "ComPact NSX100F TM40D 3P (36kA)", 40, 36, 16.4, 2.05, "NSX_S_3P", "TM40", "TM40D Thermal-Mag 0.7..1xIn", "nsx_tmd"],
    ["LV429632", "ComPact NSX100F TM63D 3P (36kA)", 63, 36, 25.8, 2.05, "NSX_S_3P", "TM63", "TM63D Thermal-Mag 0.7..1xIn", "nsx_tmd"],
    ["LV429650", "ComPact NSX100F TM100D 4P4d (36kA)", 100, 36, 35.2, 2.4, "NSX_S_4P", "TM100", "TM100D 4P4d Thermal-Mag", "nsx_tmd"],
    ["LV429770", "ComPact NSX100F MicroLogic 2.2 100A 3P (36kA)", 100, 36, 14.1, 2.05, "NSX_S_3P", "EL100", "Electronic MicroLogic 2.2 LSOI (40..100A)", "nsx_ml2"],
    ["LV429880", "ComPact NSX100F MicroLogic 5.2 A 100A LCD 3P (36kA)", 100, 36, 14.1, 2.05, "NSX_S_3P", "EL100", "MicroLogic 5.2 A LSI + LCD Ammeter", "nsx_ml5"],
    ["LV430650", "ComPact NSX160F TM160D 4P4d (36kA)", 160, 36, 55.8, 2.6, "NSX_S_4P", "TM160", "TM160D 4P4d Thermal-Mag", "nsx_tmd"],
    ["LV430770", "ComPact NSX160F MicroLogic 2.2 160A 3P (36kA)", 160, 36, 27.6, 2.2, "NSX_S_3P", "EL160", "Electronic MicroLogic 2.2 LSOI (63..160A)", "nsx_ml2"],
    ["LV430880", "ComPact NSX160F MicroLogic 5.2 A 160A LCD 3P (36kA)", 160, 36, 27.6, 2.2, "NSX_S_3P", "EL160", "MicroLogic 5.2 A LSI + LCD Ammeter", "nsx_ml5"],
    ["LV431650", "ComPact NSX250F TM250D 4P4d (36kA)", 250, 36, 75.0, 2.8, "NSX_S_4P", "TM250", "TM250D 4P4d Thermal-Mag", "nsx_tmd"],
    ["LV431770", "ComPact NSX250F MicroLogic 2.2 250A 3P (36kA)", 250, 36, 52.8, 2.4, "NSX_S_3P", "EL250", "Electronic MicroLogic 2.2 LSOI (100..250A)", "nsx_ml2"],
    ["LV431860", "ComPact NSX250F MicroLogic 5.2 A 250A LCD 3P (36kA)", 250, 36, 52.8, 2.4, "NSX_S_3P", "EL250", "MicroLogic 5.2 A LSI + LCD Ammeter", "nsx_ml5"],
    ["LV431870", "ComPact NSX250N MicroLogic 2.2 250A 3P (50kA)", 250, 50, 52.8, 2.4, "NSX_S_3P", "EL250", "Electronic MicroLogic 2.2 LSOI 50kA", "nsx_ml2"],
    ["LV433832", "ComPact NSX250F MicroLogic Vigi 4.2 250A 3P (36kA)", 250, 36, 70.6, 2.6, "NSX_S_3P", "EL250", "MicroLogic Vigi 4.2 LSOIR Integrated ELR", "nsx_vigi"],

    // ComPact NSX400/630 Complete Fixed (p.188, p.308, p.310, p.312)
    ["LV432676", "ComPact NSX400F MicroLogic 2.3 400A 3P (36kA)", 400, 36, 57.6, 6.05, "NSX_L_3P", "EL400", "Electronic MicroLogic 2.3 LSOI (160..400A)", "nsx_ml2"],
    ["LV432677", "ComPact NSX400F MicroLogic 2.3 400A 4P (36kA)", 400, 36, 76.8, 7.9, "NSX_L_4P", "EL400", "Electronic MicroLogic 2.3 4P LSOI", "nsx_ml2"],
    ["LV432678", "ComPact NSX400F MicroLogic 5.3 A 400A LCD 3P (36kA)", 400, 36, 57.6, 6.05, "NSX_L_3P", "EL400", "MicroLogic 5.3 A LSI + LCD Ammeter", "nsx_ml5"],
    ["LV432695", "ComPact NSX400H MicroLogic 2.3 400A 3P (70kA)", 400, 70, 57.6, 6.05, "NSX_L_3P", "EL400", "Electronic MicroLogic 2.3 LSOI 70kA", "nsx_ml2"],
    ["LV433934", "ComPact NSX400F MicroLogic Vigi 4.3 400A 3P (36kA)", 400, 36, 73.6, 6.3, "NSX_L_3P", "EL400", "MicroLogic Vigi 4.3 LSOIR Integrated ELR", "nsx_vigi"],
    ["LV432876", "ComPact NSX630F MicroLogic 2.3 630A 3P (36kA)", 630, 36, 119.1, 6.2, "NSX_L_3P", "EL630", "Electronic MicroLogic 2.3 LSOI (250..630A)", "nsx_ml2"],
    ["LV432877", "ComPact NSX630F MicroLogic 2.3 630A 4P (36kA)", 630, 36, 158.8, 8.1, "NSX_L_4P", "EL630", "Electronic MicroLogic 2.3 4P LSOI", "nsx_ml2"],
    ["LV432878", "ComPact NSX630F MicroLogic 5.3 A 630A LCD 3P (36kA)", 630, 36, 119.1, 6.2, "NSX_L_3P", "EL630", "MicroLogic 5.3 A LSI + LCD Ammeter", "nsx_ml5"],
    ["LV432895", "ComPact NSX630H MicroLogic 2.3 630A 3P (70kA)", 630, 70, 119.1, 6.2, "NSX_L_3P", "EL630", "Electronic MicroLogic 2.3 LSOI 70kA", "nsx_ml2"],
    ["LV433935", "ComPact NSX630F MicroLogic Vigi 4.3 570A 3P (36kA)", 570, 36, 158.8, 6.45, "NSX_L_3P", "EL570", "MicroLogic Vigi 4.3 LSOIR Integrated ELR", "nsx_vigi"]
  ];

  NSX_2019_SPECS.forEach(function (r) {
    var fr = NSX_FRAMES[r[6]];
    COMPONENTS.push({
      part_number: r[0],
      manufacturer: "Schneider Electric",
      series: r[1],
      category: "mccb",
      poles: fr.poles,
      rated_amps: r[2],
      icu_ka: r[3],
      width_mm: fr.width_mm,
      height_mm: fr.height_mm,
      depth_mm: fr.depth_mm,
      toggle_depth_mm: fr.toggle_depth_mm,
      weight_kg: r[5] || fr.weight_kg,
      pole_pitch_mm: fr.pole_pitch_mm,
      din_rail: !!fr.din_rail,
      heat_loss_watts: r[4],
      arc_clearance_top_mm: fr.safety.top,
      safety_clearance_mm: { top: fr.safety.top, bottom: fr.safety.bottom, side: fr.safety.side },
      min_cable_bend_mm: fr.bend,
      line_terminal_offset_mm: fr.line.slice(),
      load_terminal_offset_mm: fr.load.slice(),
      mounting_holes_mm: fr.holes.map(function (h) { return { x: h.x, y: h.y, dia_mm: h.dia_mm, screw: h.screw }; }),
      derating_by_temp_c: NSX_DERATING[r[7]],
      catalog_source: "LVPED217032EN",
      visual_style: r[9],
      rated_voltage_v: "690V AC (Ics=100% Icu)",
      breaking_curve: r[8],
      mounting_note: fr.note
    });
  });

  // --- Pall Ultra 60 UF Plant (Schneider + Siemens + APC + Harmony) Components ---
  var PALL_UF_SPECS = [
    { part_number: "A9L40600", manufacturer: "Schneider Electric", series: "Acti9 iPRD40r Type 2 SPD (3P+N 40kA)", category: "mcb", poles: 4, rated_amps: 40, icu_ka: 40, width_mm: 72, height_mm: 85, depth_mm: 69, toggle_depth_mm: 74, din_rail: true, heat_loss_watts: 0.5, weight_kg: 0.42, line_terminal_offset_mm: [36, 77, 26], load_terminal_offset_mm: [36, 8, 26], rated_voltage_v: "230/400V AC Type 2", visual_style: "spd_iprd" },
    { part_number: "METSECT5CC025", manufacturer: "Schneider Electric", series: "PowerLogic CT 250/5A Class 1", category: "meter", poles: 1, rated_amps: 250, icu_ka: 15, width_mm: 60, height_mm: 78, depth_mm: 40, din_rail: false, heat_loss_watts: 4.5, weight_kg: 0.32, line_terminal_offset_mm: [30, 70, 20], load_terminal_offset_mm: [30, 8, 20], rated_voltage_v: "720V AC / 5A Sec", visual_style: "ct_din" },
    { part_number: "ATV340D30N4E", manufacturer: "Schneider Electric", series: "Altivar Machine ATV340 30kW (40HP)", category: "vfd", poles: 3, rated_amps: 61.5, icu_ka: 50, width_mm: 211, height_mm: 550, depth_mm: 232, din_rail: false, heat_loss_watts: 690, weight_kg: 17.5, safety_clearance_mm: { top: 50, bottom: 50, side: 10 }, arc_clearance_top_mm: 50, line_terminal_offset_mm: [105.5, 530, 80], load_terminal_offset_mm: [105.5, 20, 80], rated_voltage_v: "380-480V 3P (Ethernet)", visual_style: "vfd_atv340" },
    { part_number: "ATV340D22N4E", manufacturer: "Schneider Electric", series: "Altivar Machine ATV340 22kW (30HP)", category: "vfd", poles: 3, rated_amps: 46.3, icu_ka: 50, width_mm: 180, height_mm: 385, depth_mm: 229, din_rail: false, heat_loss_watts: 510, weight_kg: 10.2, safety_clearance_mm: { top: 50, bottom: 50, side: 10 }, arc_clearance_top_mm: 50, line_terminal_offset_mm: [90, 368, 76], load_terminal_offset_mm: [90, 17, 76], rated_voltage_v: "380-480V 3P (Ethernet)", visual_style: "vfd_atv340" },
    { part_number: "GV3P65", manufacturer: "Schneider Electric", series: "TeSys Deca GV3P65 (48-65A MPCB)", category: "overload", poles: 3, rated_amps: 65, icu_ka: 50, width_mm: 55, height_mm: 132, depth_mm: 136, toggle_depth_mm: 148, din_rail: true, heat_loss_watts: 11.5, weight_kg: 0.96, line_terminal_offset_mm: [27.5, 122, 46], load_terminal_offset_mm: [27.5, 10, 46], rated_voltage_v: "400V AC-3 (30 kW)", visual_style: "rotary_mpcb" },
    { part_number: "GV3P50", manufacturer: "Schneider Electric", series: "TeSys Deca GV3P50 (37-50A MPCB)", category: "overload", poles: 3, rated_amps: 50, icu_ka: 50, width_mm: 55, height_mm: 132, depth_mm: 136, toggle_depth_mm: 148, din_rail: true, heat_loss_watts: 9.2, weight_kg: 0.96, line_terminal_offset_mm: [27.5, 122, 46], load_terminal_offset_mm: [27.5, 10, 46], rated_voltage_v: "400V AC-3 (22 kW)", visual_style: "rotary_mpcb" },
    { part_number: "GV2ME22", manufacturer: "Schneider Electric", series: "TeSys GV2ME22 (20-25A Motor CB)", category: "overload", poles: 3, rated_amps: 25, icu_ka: 15, width_mm: 45, height_mm: 89, depth_mm: 78, toggle_depth_mm: 88, din_rail: true, heat_loss_watts: 6.8, weight_kg: 0.26, line_terminal_offset_mm: [22.5, 81, 26], load_terminal_offset_mm: [22.5, 8, 26], rated_voltage_v: "400V AC-3 (11 kW)", visual_style: "rotary_mpcb" },
    { part_number: "GV2ME06", manufacturer: "Schneider Electric", series: "TeSys GV2ME06 (1-1.6A Motor CB)", category: "overload", poles: 3, rated_amps: 1.6, icu_ka: 100, width_mm: 45, height_mm: 89, depth_mm: 78, toggle_depth_mm: 88, din_rail: true, heat_loss_watts: 2.1, weight_kg: 0.26, line_terminal_offset_mm: [22.5, 81, 26], load_terminal_offset_mm: [22.5, 8, 26], rated_voltage_v: "400V AC-3 (0.55 kW DOL)", visual_style: "rotary_mpcb" },
    { part_number: "LC1E65M7", manufacturer: "Schneider Electric", series: "EasyPact TVS LC1E65M7 (65A AC3)", category: "contactor", poles: 3, rated_amps: 65, icu_ka: 0, width_mm: 75, height_mm: 127, depth_mm: 114, din_rail: true, heat_loss_watts: 9.5, weight_kg: 0.98, line_terminal_offset_mm: [37.5, 116, 40], load_terminal_offset_mm: [37.5, 11, 40], rated_voltage_v: "400V AC-3 / 220V Coil" },
    { part_number: "LC1E50M7", manufacturer: "Schneider Electric", series: "EasyPact TVS LC1E50M7 (50A AC3)", category: "contactor", poles: 3, rated_amps: 50, icu_ka: 0, width_mm: 75, height_mm: 127, depth_mm: 114, din_rail: true, heat_loss_watts: 8.0, weight_kg: 0.95, line_terminal_offset_mm: [37.5, 116, 40], load_terminal_offset_mm: [37.5, 11, 40], rated_voltage_v: "400V AC-3 / 220V Coil" },
    { part_number: "LC1E18M7", manufacturer: "Schneider Electric", series: "EasyPact TVS LC1E18M7 (18A AC3)", category: "contactor", poles: 3, rated_amps: 18, icu_ka: 0, width_mm: 45, height_mm: 74, depth_mm: 85, din_rail: true, heat_loss_watts: 4.5, weight_kg: 0.34, line_terminal_offset_mm: [22.5, 67, 30], load_terminal_offset_mm: [22.5, 7, 30], rated_voltage_v: "400V AC-3 / 220V Coil" },
    { part_number: "LC1E12M7", manufacturer: "Schneider Electric", series: "EasyPact TVS LC1E12M7 (12A AC3)", category: "contactor", poles: 3, rated_amps: 12, icu_ka: 0, width_mm: 45, height_mm: 74, depth_mm: 80, din_rail: true, heat_loss_watts: 3.8, weight_kg: 0.32, line_terminal_offset_mm: [22.5, 67, 28], load_terminal_offset_mm: [22.5, 7, 28], rated_voltage_v: "400V AC-3 / 220V Coil" },
    { part_number: "LC1E09M7", manufacturer: "Schneider Electric", series: "EasyPact TVS LC1E09M7 (9A DOL)", category: "contactor", poles: 3, rated_amps: 9, icu_ka: 0, width_mm: 45, height_mm: 74, depth_mm: 80, din_rail: true, heat_loss_watts: 3.2, weight_kg: 0.30, line_terminal_offset_mm: [22.5, 67, 28], load_terminal_offset_mm: [22.5, 7, 28], rated_voltage_v: "400V AC-3 / 220V Coil" },
    { part_number: "LRE16", manufacturer: "Schneider Electric", series: "EasyPact TVS Thermal Overload (9-13A)", category: "overload", poles: 3, rated_amps: 13, icu_ka: 0, width_mm: 45, height_mm: 66, depth_mm: 70, din_rail: true, heat_loss_watts: 3.6, weight_kg: 0.16, line_terminal_offset_mm: [22.5, 60, 24], load_terminal_offset_mm: [22.5, 6, 24], rated_voltage_v: "690V AC (12.76A Y/Δ)" },
    { part_number: "RE17RMMW", manufacturer: "Schneider Electric", series: "Zelio RE17 Star-Delta Timer", category: "relay_plc", poles: 1, rated_amps: 8, icu_ka: 0, width_mm: 17.5, height_mm: 90, depth_mm: 72, din_rail: true, heat_loss_watts: 1.5, weight_kg: 0.08, line_terminal_offset_mm: [8.75, 82, 22], load_terminal_offset_mm: [8.75, 8, 22], rated_voltage_v: "24-240V AC/DC", visual_style: "timer_re17" },
    { part_number: "A9F74104", manufacturer: "Schneider Electric", series: "Acti9 iC60N 1P 4A C MCB", category: "mcb", poles: 1, rated_amps: 4, icu_ka: 6, width_mm: 18, height_mm: 85, depth_mm: 78.5, toggle_depth_mm: 93, din_rail: true, heat_loss_watts: 1.4, weight_kg: 0.125, line_terminal_offset_mm: [9, 77, 26], load_terminal_offset_mm: [9, 8, 26], rated_voltage_v: "230V AC Control" },
    { part_number: "ABLM1A24100", manufacturer: "Schneider Electric", series: "Modicon ABLM1 24VDC 10A 240W PSU", category: "relay_plc", poles: 1, rated_amps: 10, icu_ka: 0, width_mm: 100, height_mm: 125, depth_mm: 116, din_rail: true, heat_loss_watts: 22, weight_kg: 0.65, line_terminal_offset_mm: [50, 115, 36], load_terminal_offset_mm: [50, 10, 36], rated_voltage_v: "100-240VAC -> 24VDC 10A", visual_style: "psu_24v" },
    { part_number: "6ES7513-1AL02-0AB0", manufacturer: "Siemens", series: "SIMATIC S7-1500 PLC Rack (CPU 1513-1 PN + 12 I/O)", category: "relay_plc", poles: 1, rated_amps: 4, icu_ka: 0, width_mm: 530, height_mm: 147, depth_mm: 129, din_rail: false, heat_loss_watts: 28, weight_kg: 3.4, line_terminal_offset_mm: [265, 134, 48], load_terminal_offset_mm: [265, 12, 48], rated_voltage_v: "24VDC (4xDI, 4xDO, 2xAI, 2xAO)", visual_style: "siemens_s7_1500" },
    { part_number: "RSB2A080BD", manufacturer: "Schneider Electric", series: "Harmony RSB Interface Relay (24VDC 8A 2CO)", category: "relay_plc", poles: 1, rated_amps: 8, icu_ka: 0, width_mm: 16, height_mm: 79, depth_mm: 62, din_rail: true, heat_loss_watts: 0.6, weight_kg: 0.05, line_terminal_offset_mm: [8, 72, 18], load_terminal_offset_mm: [8, 7, 18], rated_voltage_v: "24VDC / 2CO + RSZE1S48M", visual_style: "relay_rsb" },
    { part_number: "NSYTRV42SF5-10W", manufacturer: "Schneider Electric", series: "Linergy Fused Terminal Bank (10x 4-20mA)", category: "terminal", poles: 4, rated_amps: 10, icu_ka: 0, width_mm: 82, height_mm: 56, depth_mm: 60, din_rail: true, heat_loss_watts: 1.5, weight_kg: 0.25, line_terminal_offset_mm: [41, 49, 20], load_terminal_offset_mm: [41, 7, 20], rated_voltage_v: "24VDC Fused Sensors" },
    { part_number: "NSYTRV22-25W", manufacturer: "Schneider Electric", series: "Linergy TRV22 Marshalling Terminal Bank (25-Way)", category: "terminal", poles: 4, rated_amps: 24, icu_ka: 0, width_mm: 130, height_mm: 48, depth_mm: 47.5, din_rail: true, heat_loss_watts: 1.8, weight_kg: 0.30, line_terminal_offset_mm: [65, 42, 18], load_terminal_offset_mm: [65, 6, 18], rated_voltage_v: "800V AC/DC Field DI/DO" },
    { part_number: "BX850MI", manufacturer: "APC", series: "APC Back-UPS 850VA (230V PLC Backup)", category: "relay_plc", poles: 1, rated_amps: 4, icu_ka: 0, width_mm: 120, height_mm: 160, depth_mm: 355, din_rail: false, heat_loss_watts: 18, weight_kg: 5.2, line_terminal_offset_mm: [60, 146, 60], load_terminal_offset_mm: [60, 14, 60], rated_voltage_v: "230V AC / 850VA", visual_style: "apc_ups" },
    { part_number: "METSEPM2110", manufacturer: "Schneider Electric", series: "EasyLogic PM2110 Digital Panel Meter (96x96)", category: "meter", poles: 3, rated_amps: 5, icu_ka: 0, width_mm: 96, height_mm: 96, depth_mm: 76, din_rail: false, heat_loss_watts: 3.0, weight_kg: 0.3, line_terminal_offset_mm: [48, 86, 26], load_terminal_offset_mm: [48, 10, 26], rated_voltage_v: "380V AC / 5A CT", visual_style: "pm2120_led" },
    { part_number: "6AV2124-0QC02-0AX1", manufacturer: "Siemens", series: "SIMATIC TP1500 Comfort 15\" Touch HMI", category: "meter", poles: 1, rated_amps: 2, icu_ka: 0, width_mm: 415, height_mm: 310, depth_mm: 75, din_rail: false, heat_loss_watts: 26, weight_kg: 4.8, line_terminal_offset_mm: [207.5, 290, 24], load_terminal_offset_mm: [207.5, 20, 24], rated_voltage_v: "24VDC Cutout 396x291mm", visual_style: "hmi_tp1500" },
    { part_number: "XB4BS8442", manufacturer: "Schneider Electric", series: "Harmony XB4 Emergency Stop 40mm Mushroom", category: "meter", poles: 1, rated_amps: 3, icu_ka: 0, width_mm: 60, height_mm: 60, depth_mm: 68, din_rail: false, heat_loss_watts: 0.2, weight_kg: 0.14, line_terminal_offset_mm: [30, 50, 20], load_terminal_offset_mm: [30, 10, 20], rated_voltage_v: "Ø22mm Cutout / 1NC+1NO", visual_style: "estop_xb4" },
    { part_number: "XB4BD33", manufacturer: "Schneider Electric", series: "Harmony XB4 3-Pos Selector (LOCAL/OFF/AUTO)", category: "meter", poles: 1, rated_amps: 3, icu_ka: 0, width_mm: 30, height_mm: 46, depth_mm: 68, din_rail: false, heat_loss_watts: 0.2, weight_kg: 0.09, line_terminal_offset_mm: [15, 38, 20], load_terminal_offset_mm: [15, 8, 20], rated_voltage_v: "Ø22mm Cutout / 2NO", visual_style: "selector_xb4" },
    { part_number: "XB4BVB3", manufacturer: "Schneider Electric", series: "Harmony XB4 Pilot Light Green (RUN)", category: "meter", poles: 1, rated_amps: 1, icu_ka: 0, width_mm: 30, height_mm: 30, depth_mm: 54, din_rail: false, heat_loss_watts: 0.5, weight_kg: 0.08, line_terminal_offset_mm: [15, 24, 18], load_terminal_offset_mm: [15, 6, 18], rated_voltage_v: "24V AC/DC LED", visual_style: "pilot_green" },
    { part_number: "XB4BVB4", manufacturer: "Schneider Electric", series: "Harmony XB4 Pilot Light Red (FAULT / L1)", category: "meter", poles: 1, rated_amps: 1, icu_ka: 0, width_mm: 30, height_mm: 30, depth_mm: 54, din_rail: false, heat_loss_watts: 0.5, weight_kg: 0.08, line_terminal_offset_mm: [15, 24, 18], load_terminal_offset_mm: [15, 6, 18], rated_voltage_v: "24V / 220V LED", visual_style: "pilot_red" },
    { part_number: "XB4BVB5", manufacturer: "Schneider Electric", series: "Harmony XB4 Pilot Light Yellow (L2)", category: "meter", poles: 1, rated_amps: 1, icu_ka: 0, width_mm: 30, height_mm: 30, depth_mm: 54, din_rail: false, heat_loss_watts: 0.5, weight_kg: 0.08, line_terminal_offset_mm: [15, 24, 18], load_terminal_offset_mm: [15, 6, 18], rated_voltage_v: "220V LED", visual_style: "pilot_yellow" },
    { part_number: "XB4BVB6", manufacturer: "Schneider Electric", series: "Harmony XB4 Pilot Light Blue (L3)", category: "meter", poles: 1, rated_amps: 1, icu_ka: 0, width_mm: 30, height_mm: 30, depth_mm: 54, din_rail: false, heat_loss_watts: 0.5, weight_kg: 0.08, line_terminal_offset_mm: [15, 24, 18], load_terminal_offset_mm: [15, 6, 18], rated_voltage_v: "220V LED", visual_style: "pilot_blue" },
    { part_number: "XB4BA31", manufacturer: "Schneider Electric", series: "Harmony XB4 Green Flush Start Pushbutton (1NO)", category: "meter", poles: 1, rated_amps: 3, icu_ka: 0, width_mm: 30, height_mm: 30, depth_mm: 54, din_rail: false, heat_loss_watts: 0.2, weight_kg: 0.08, line_terminal_offset_mm: [15, 24, 18], load_terminal_offset_mm: [15, 6, 18], rated_voltage_v: "Ø22mm Start PB (1NO)", visual_style: "pilot_green" },
    { part_number: "XB4BA42", manufacturer: "Schneider Electric", series: "Harmony XB4 Red Stop / Alarm Mute Pushbutton (1NC)", category: "meter", poles: 1, rated_amps: 3, icu_ka: 0, width_mm: 30, height_mm: 30, depth_mm: 54, din_rail: false, heat_loss_watts: 0.2, weight_kg: 0.08, line_terminal_offset_mm: [15, 24, 18], load_terminal_offset_mm: [15, 6, 18], rated_voltage_v: "Ø22mm Stop PB (1NC)", visual_style: "pilot_red" },
    { part_number: "NSYCVF300M230PF_DOOR", manufacturer: "Schneider Electric", series: "ClimaSys Filter Louver & Fan 300 m³/h (IP54)", category: "meter", poles: 1, rated_amps: 1, icu_ka: 0, width_mm: 316, height_mm: 316, depth_mm: 110, din_rail: false, heat_loss_watts: 36, airflow_m3h: 300, weight_kg: 2.1, line_terminal_offset_mm: [158, 290, 30], load_terminal_offset_mm: [158, 26, 30], rated_voltage_v: "230V AC Cutout 291x291mm", visual_style: "filter_louver" }
  ];
  PALL_UF_SPECS.forEach(function (sp) { COMPONENTS.push(sp); });

  var COPPER_BUSBARS = [
    { spec: "15x3 Cu", width_mm: 15, thickness_mm: 3, runs: 1, ampacity_a: 140, area_mm2: 45 },
    { spec: "20x3 Cu", width_mm: 20, thickness_mm: 3, runs: 1, ampacity_a: 185, area_mm2: 60 },
    { spec: "20x5 Cu", width_mm: 20, thickness_mm: 5, runs: 1, ampacity_a: 250, area_mm2: 100 },
    { spec: "25x5 Cu", width_mm: 25, thickness_mm: 5, runs: 1, ampacity_a: 310, area_mm2: 125 },
    { spec: "30x5 Cu", width_mm: 30, thickness_mm: 5, runs: 1, ampacity_a: 375, area_mm2: 150 },
    { spec: "40x5 Cu", width_mm: 40, thickness_mm: 5, runs: 1, ampacity_a: 485, area_mm2: 200 },
    { spec: "40x10 Cu", width_mm: 40, thickness_mm: 10, runs: 1, ampacity_a: 690, area_mm2: 400 },
    { spec: "50x10 Cu", width_mm: 50, thickness_mm: 10, runs: 1, ampacity_a: 840, area_mm2: 500 },
    { spec: "60x10 Cu", width_mm: 60, thickness_mm: 10, runs: 1, ampacity_a: 990, area_mm2: 600 },
    { spec: "80x10 Cu", width_mm: 80, thickness_mm: 10, runs: 1, ampacity_a: 1250, area_mm2: 800 },
    { spec: "100x10 Cu", width_mm: 100, thickness_mm: 10, runs: 1, ampacity_a: 1500, area_mm2: 1000 },
    { spec: "2x(60x10) Cu", width_mm: 60, thickness_mm: 10, runs: 2, ampacity_a: 1700, area_mm2: 1200 },
    { spec: "2x(80x10) Cu", width_mm: 80, thickness_mm: 10, runs: 2, ampacity_a: 2150, area_mm2: 1600 },
    { spec: "2x(100x10) Cu", width_mm: 100, thickness_mm: 10, runs: 2, ampacity_a: 2500, area_mm2: 2000 }
  ];

  var ENCLOSURES = [
    { part_number: "NSYCRN46200", manufacturer: "Schneider Electric", series: "Spacial CRN 400x600x200", width_mm: 400, height_mm: 600, depth_mm: 200, ip_rating: "IP66", max_power_dissipation_w: 95 },
    { part_number: "NSYCRN68250", manufacturer: "Schneider Electric", series: "Spacial CRN 600x800x250", width_mm: 600, height_mm: 800, depth_mm: 250, ip_rating: "IP66", max_power_dissipation_w: 175 },
    { part_number: "NSYCRN810300", manufacturer: "Schneider Electric", series: "Spacial CRN 800x1000x300", width_mm: 800, height_mm: 1000, depth_mm: 300, ip_rating: "IP66", max_power_dissipation_w: 280 },
    { part_number: "NSYSF20860", manufacturer: "Schneider Electric", series: "Spacial SF 800x2000x600", width_mm: 800, height_mm: 2000, depth_mm: 600, ip_rating: "IP55", max_power_dissipation_w: 680 },
    { part_number: "NSYSF201060", manufacturer: "Schneider Electric", series: "Spacial SF 1000x2000x600", width_mm: 1000, height_mm: 2000, depth_mm: 600, ip_rating: "IP55", max_power_dissipation_w: 840 },
    { part_number: "NSYSF201280", manufacturer: "Schneider Electric", series: "Spacial SF 1200x2000x800", width_mm: 1200, height_mm: 2000, depth_mm: 800, ip_rating: "IP55", max_power_dissipation_w: 1120 },
    { part_number: "NSYSF262060-3BAY", manufacturer: "Schneider Electric", series: "Spacial SF Coupled 3-Bay (600+1200+800) 2600x2000x600", width_mm: 2600, height_mm: 2000, depth_mm: 600, plinth_mm: 100, bays: [600, 1200, 800], bay_labels: ["BAY 1: INCOMER (600mm)", "BAY 2: 4xVFD + COMP Y/Δ + DOS (1200mm)", "BAY 3: PLC S7-1500 & RELAYS (800mm)"], ip_rating: "IP54", max_power_dissipation_w: 3200 },
    { part_number: "LVS04620", manufacturer: "Schneider Electric", series: "PrismaSeT G Floor 850x1850x500", width_mm: 850, height_mm: 1850, depth_mm: 500, ip_rating: "IP55", max_power_dissipation_w: 610 },
    { part_number: "AE1060500", manufacturer: "Rittal", series: "AE 600x600x210", width_mm: 600, height_mm: 600, depth_mm: 210, ip_rating: "IP66", max_power_dissipation_w: 140 },
    { part_number: "AX1090000", manufacturer: "Rittal", series: "AX 600x1200x300", width_mm: 600, height_mm: 1200, depth_mm: 300, ip_rating: "IP66", max_power_dissipation_w: 260 },
    { part_number: "VX8806500", manufacturer: "Rittal", series: "VX25 800x2000x600", width_mm: 800, height_mm: 2000, depth_mm: 600, ip_rating: "IP55", max_power_dissipation_w: 680 },
    { part_number: "NSYSF20840", manufacturer: "Schneider Electric", series: "Spacial SF 800x2000x400 (Plinth 100mm)", width_mm: 800, height_mm: 2000, depth_mm: 400, plinth_mm: 100, ip_rating: "IP55", max_power_dissipation_w: 580 }
  ];

  var FANS = [
    { part_number: "NSYCVF85M230PF", manufacturer: "Schneider Electric", series: "ClimaSys Forced Fan 85 m³/h", airflow_m3h: 85, cutout_mm: 125, watts: 17 },
    { part_number: "NSYCVF165M230PF", manufacturer: "Schneider Electric", series: "ClimaSys Forced Fan 165 m³/h", airflow_m3h: 165, cutout_mm: 223, watts: 24 },
    { part_number: "NSYCVF300M230PF", manufacturer: "Schneider Electric", series: "ClimaSys Forced Fan 300 m³/h", airflow_m3h: 300, cutout_mm: 291, watts: 36 }
  ];

  var STORAGE_KEY = "schneider_panel_studio_custom_catalog_v1";
  var customComponents = [];
  var svgCache = {};

  function loadCustomComponents() {
    customComponents = [];
    try {
      var raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) customComponents = parsed;
      }
    } catch (e) { }
  }

  function saveCustomComponents() {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(customComponents));
      }
    } catch (e) { }
  }

  function getAllComponents() {
    return COMPONENTS.concat(customComponents);
  }

  function findComponent(partNumber) {
    if (!partNumber) return null;
    var key = String(partNumber).trim().toUpperCase();
    var all = getAllComponents();
    for (var i = 0; i < all.length; i++) {
      if (String(all[i].part_number).toUpperCase() === key) return all[i];
    }
    return null;
  }

  function addOrUpdateCustomComponent(comp) {
    if (!comp || !comp.part_number) return null;
    var normalized = {
      part_number: String(comp.part_number).trim(),
      manufacturer: String(comp.manufacturer || "Schneider Electric").trim(),
      series: String(comp.series || comp.part_number).trim(),
      category: String(comp.category || "mcb").trim().toLowerCase(),
      poles: Math.max(1, Math.min(4, parseInt(comp.poles || 3, 10) || 3)),
      rated_amps: parseFloat(comp.rated_amps || 32) || 0,
      icu_ka: parseFloat(comp.icu_ka || 10) || 0,
      width_mm: Math.max(8, parseFloat(comp.width_mm || 54) || 54),
      height_mm: Math.max(20, parseFloat(comp.height_mm || 85) || 85),
      depth_mm: Math.max(20, parseFloat(comp.depth_mm || 78) || 78),
      din_rail: comp.din_rail === true || comp.din_rail === "true" || comp.din_rail === "1" || comp.din_rail === 1,
      heat_loss_watts: Math.max(0, parseFloat(comp.heat_loss_watts || 3) || 0),
      arc_clearance_top_mm: parseFloat(comp.arc_clearance_top_mm || 35) || 35,
      min_cable_bend_mm: parseFloat(comp.min_cable_bend_mm || 60) || 60,
      line_terminal_offset_mm: comp.line_terminal_offset_mm || [ (parseFloat(comp.width_mm || 54) / 2), (parseFloat(comp.height_mm || 85) - 10), 26 ],
      load_terminal_offset_mm: comp.load_terminal_offset_mm || [ (parseFloat(comp.width_mm || 54) / 2), 10, 26 ],
      rated_voltage_v: comp.rated_voltage_v || "400V AC",
      breaking_curve: comp.breaking_curve || "Custom / Imported",
      mounting_note: comp.mounting_note || "",
      datasheet_url: comp.datasheet_url || "",
      custom_image_data_url: comp.custom_image_data_url || "",
      custom_mesh: (comp.custom_mesh && Array.isArray(comp.custom_mesh.v) && Array.isArray(comp.custom_mesh.f)) ? comp.custom_mesh : undefined,
      toggle_depth_mm: comp.toggle_depth_mm ? parseFloat(comp.toggle_depth_mm) : undefined,
      weight_kg: comp.weight_kg ? parseFloat(comp.weight_kg) : undefined,
      pole_pitch_mm: comp.pole_pitch_mm ? parseFloat(comp.pole_pitch_mm) : undefined,
      mounting_holes_mm: Array.isArray(comp.mounting_holes_mm) ? comp.mounting_holes_mm : undefined,
      safety_clearance_mm: comp.safety_clearance_mm && typeof comp.safety_clearance_mm === "object" ? comp.safety_clearance_mm : undefined,
      derating_by_temp_c: comp.derating_by_temp_c && typeof comp.derating_by_temp_c === "object" ? comp.derating_by_temp_c : undefined,
      catalog_source: comp.catalog_source || undefined,
      is_custom: true
    };
    for (var k in svgCache) {
      if (k.indexOf(normalized.part_number + "|") === 0) delete svgCache[k];
    }
    var idx = -1;
    for (var i = 0; i < customComponents.length; i++) {
      if (customComponents[i].part_number.toUpperCase() === normalized.part_number.toUpperCase()) {
        idx = i;
        break;
      }
    }
    if (idx >= 0) customComponents[idx] = normalized;
    else customComponents.push(normalized);
    delete svgCache[normalized.part_number];
    saveCustomComponents();
    return normalized;
  }

  function clearCustomComponents() {
    customComponents = [];
    svgCache = {};
    saveCustomComponents();
  }

  function matchStandardBusbar(input) {
    if (!input) return COPPER_BUSBARS[4]; // 30x5 Cu default
    var txt = String(input).trim().toLowerCase().replace(/×/g, "x");
    var multiMatch = txt.match(/(\d+)\s*[x\*]\s*\(?\s*(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\)?/);
    var runs = 1;
    var reqW = 30;
    var reqT = 5;
    if (multiMatch) {
      runs = Math.max(1, parseInt(multiMatch[1], 10) || 1);
      reqW = parseFloat(multiMatch[2]);
      reqT = parseFloat(multiMatch[3]);
    } else {
      var singleMatch = txt.match(/(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)/);
      if (singleMatch) {
        reqW = parseFloat(singleMatch[1]);
        reqT = parseFloat(singleMatch[2]);
      } else if (mVs === "led_vpr_80a") {
        body += '<rect x="24" y="10" width="48" height="76" rx="4" fill="#F1F5F9" stroke="#94A3B8" stroke-width="2"/>';
        body += '<rect x="28" y="20" width="40" height="16" rx="2" fill="#0F172A"/>';
        body += '<text x="48" y="32" text-anchor="middle" font-size="11" font-family="monospace" font-weight="bold" fill="#EF4444">230</text>';
        body += '<rect x="28" y="39" width="40" height="16" rx="2" fill="#0F172A"/>';
        body += '<text x="48" y="51" text-anchor="middle" font-size="11" font-family="monospace" font-weight="bold" fill="#22C55E">80.0</text>';
        body += '<rect x="24" y="14" width="48" height="4" fill="#EF4444"/>';
        body += '<rect x="36" y="62" width="24" height="10" rx="2" fill="#1E293B"/>';
      } else {
        var ampMatch = txt.match(/(\d+(?:\.\d+)?)\s*a\b/);
        if (ampMatch) {
          var targetAmp = parseFloat(ampMatch[1]);
          for (var j = 0; j < COPPER_BUSBARS.length; j++) {
            if (COPPER_BUSBARS[j].ampacity_a >= targetAmp) return COPPER_BUSBARS[j];
          }
          return COPPER_BUSBARS[COPPER_BUSBARS.length - 1];
        }
      }
    }
    var reqArea = runs * reqW * reqT;
    var best = COPPER_BUSBARS[0];
    var bestScore = Infinity;
    for (var i = 0; i < COPPER_BUSBARS.length; i++) {
      var b = COPPER_BUSBARS[i];
      var score = Math.abs(b.area_mm2 - reqArea) + Math.abs(b.runs - runs) * 180 + Math.abs(b.width_mm - reqW) * 2;
      if (b.area_mm2 < reqArea * 0.92) score += 260;
      if (score < bestScore) {
        bestScore = score;
        best = b;
      }
    }
    return best;
  }

  function escapeXml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function generateComponentSvgDataUri(comp) {
    if (!comp) return "";
    if (comp.custom_image_data_url) return comp.custom_image_data_url;
    var key = comp.part_number + "|" + comp.category + "|" + comp.poles + "|" + (comp.visual_style || "");
    if (svgCache[key]) return svgCache[key];

    var sch = (comp.manufacturer || "").toLowerCase().indexOf("schneider") >= 0;
    var accent = sch ? "#3DCD58" : ((comp.manufacturer || "").toLowerCase().indexOf("abb") >= 0 ? "#E11D48" : "#06B6D4");
    var cat = comp.category;
    var poles = comp.poles || 1;
    var body = "";

    if (cat === "mcb" || cat === "rccb") {
      var bodyW = poles === 1 ? 30 : (poles === 2 ? 44 : 56);
      var startX = 48 - bodyW / 2;
      body += '<rect x="' + startX + '" y="10" width="' + bodyW + '" height="76" rx="4" fill="#F1F5F9" stroke="#475569" stroke-width="2"/>';
      body += '<rect x="' + startX + '" y="16" width="' + bodyW + '" height="7" fill="' + accent + '"/>';
      for (var p = 0; p < Math.min(poles, 4); p++) {
        var cx = startX + ((p + 0.5) * bodyW / Math.min(poles, 4));
        body += '<circle cx="' + cx + '" cy="13" r="2.2" fill="#334155"/>';
        body += '<circle cx="' + cx + '" cy="83" r="2.2" fill="#334155"/>';
      }
      body += '<rect x="' + (48 - bodyW * 0.36) + '" y="39" width="' + (bodyW * 0.72) + '" height="14" rx="2" fill="#1E293B"/>';
      if (cat === "rccb") {
        body += '<rect x="' + (startX + 4) + '" y="26" width="12" height="8" rx="1" fill="#F59E0B"/>';
      } else if (mVs === "led_vpr_80a") {
        body += '<rect x="24" y="10" width="48" height="76" rx="4" fill="#F1F5F9" stroke="#94A3B8" stroke-width="2"/>';
        body += '<rect x="28" y="20" width="40" height="16" rx="2" fill="#0F172A"/>';
        body += '<text x="48" y="32" text-anchor="middle" font-size="11" font-family="monospace" font-weight="bold" fill="#EF4444">230</text>';
        body += '<rect x="28" y="39" width="40" height="16" rx="2" fill="#0F172A"/>';
        body += '<text x="48" y="51" text-anchor="middle" font-size="11" font-family="monospace" font-weight="bold" fill="#22C55E">80.0</text>';
        body += '<rect x="24" y="14" width="48" height="4" fill="#EF4444"/>';
        body += '<rect x="36" y="62" width="24" height="10" rx="2" fill="#1E293B"/>';
      } else {
        body += '<rect x="' + (startX + 4) + '" y="26" width="8" height="4" fill="#DC2626"/>';
      }
      body += '<text x="48" y="68" text-anchor="middle" font-size="8" font-family="sans-serif" font-weight="bold" fill="#0F172A">' + escapeXml(comp.rated_amps + "A") + '</text>';
    } else if (cat === "mccb") {
      var vs = comp.visual_style || "";
      var isNsxm = vs.indexOf("nsxm_") === 0 || (comp.series || "").indexOf("NSXm") >= 0;
      var isCvs = (comp.catalog_source === "LVED210011EN-2024") || (comp.series || "").indexOf("EasyPact CVS") >= 0;
      var isNsx = !isNsxm && !isCvs && (comp.catalog_source === "LVPED217032EN" || (comp.series || "").indexOf("ComPact NSX") >= 0);
      var pCount = Math.min(4, Math.max(3, poles));

      if (isNsxm) {
        var isVigiM = vs === "nsxm_vigi" || (comp.series || "").indexOf("Vigi") >= 0;
        var isNaM = vs === "nsxm_na" || (comp.series || "").indexOf("NA") >= 0;
        // Authentic ComPact NSXm: Dark charcoal body + iconic bright Schneider Green EverLink top/bottom terminal blocks
        body += '<rect x="16" y="7" width="64" height="82" rx="4" fill="#3B3E44" stroke="#64748B" stroke-width="1.8"/>';
        body += '<rect x="18" y="8" width="60" height="12" rx="2" fill="#16A34A"/>';
        body += '<rect x="18" y="76" width="60" height="12" rx="2" fill="#16A34A"/>';
        for (var mk = 0; mk < pCount; mk++) {
          var mx = pCount === 4 ? (24 + mk * 15) : (27 + mk * 20);
          body += '<circle cx="' + mx + '" cy="14" r="3.2" fill="#0F172A" stroke="#86EFAC" stroke-width="0.8"/>';
          body += '<circle cx="' + mx + '" cy="82" r="3.2" fill="#0F172A" stroke="#86EFAC" stroke-width="0.8"/>';
        }
        // Left nameplate + toggle on right-center
        body += '<rect x="21" y="25" width="29" height="28" rx="2" fill="#1E293B" stroke="#475569"/>';
        body += '<text x="35.5" y="34" text-anchor="middle" font-size="6.5" font-family="sans-serif" font-weight="bold" fill="#F8FAFC">NSXm</text>';
        body += '<text x="35.5" y="44" text-anchor="middle" font-size="7.5" font-family="sans-serif" font-weight="bold" fill="#4ADE80">' + escapeXml(comp.rated_amps + (isNaM ? "NA" : "A")) + '</text>';
        body += '<rect x="53" y="25" width="20" height="28" rx="2" fill="#111827" stroke="#64748B"/>';
        body += '<rect x="55" y="34" width="16" height="10" rx="1.5" fill="#0F172A" stroke="#CBD5E1" stroke-width="0.9"/>';
        body += '<rect x="57" y="27" width="12" height="4" fill="#22C55E"/>';
        if (isVigiM) {
          body += '<rect x="21" y="57" width="14" height="7" rx="1" fill="#FACC15"/>';
          body += '<text x="28" y="62.5" text-anchor="middle" font-size="5.5" font-family="sans-serif" font-weight="bold" fill="#0F172A">Vigi</text>';
          body += '<rect x="37" y="56" width="26" height="17" rx="2" fill="#22C55E" stroke="#14532D"/>';
          body += '<circle cx="44" cy="64" r="3.5" fill="#0F172A" stroke="#DCFCE7" stroke-width="0.8"/>';
          body += '<circle cx="55" cy="64" r="3.5" fill="#0F172A" stroke="#DCFCE7" stroke-width="0.8"/>';
          body += '<circle cx="69" cy="64" r="3.8" fill="#FACC15" stroke="#0F172A" stroke-width="0.8"/>';
        } else if (mVs === "led_vpr_80a") {
        body += '<rect x="24" y="10" width="48" height="76" rx="4" fill="#F1F5F9" stroke="#94A3B8" stroke-width="2"/>';
        body += '<rect x="28" y="20" width="40" height="16" rx="2" fill="#0F172A"/>';
        body += '<text x="48" y="32" text-anchor="middle" font-size="11" font-family="monospace" font-weight="bold" fill="#EF4444">230</text>';
        body += '<rect x="28" y="39" width="40" height="16" rx="2" fill="#0F172A"/>';
        body += '<text x="48" y="51" text-anchor="middle" font-size="11" font-family="monospace" font-weight="bold" fill="#22C55E">80.0</text>';
        body += '<rect x="24" y="14" width="48" height="4" fill="#EF4444"/>';
        body += '<rect x="36" y="62" width="24" height="10" rx="2" fill="#1E293B"/>';
      } else {
          body += '<rect x="21" y="57" width="52" height="15" rx="2" fill="#1F2937" stroke="#475569"/>';
          body += '<circle cx="33" cy="64.5" r="4" fill="#0F172A" stroke="#94A3B8" stroke-width="0.9"/>';
          body += '<circle cx="48" cy="64.5" r="4" fill="#0F172A" stroke="#94A3B8" stroke-width="0.9"/>';
          body += '<circle cx="64" cy="64.5" r="2.6" fill="#EF4444"/>';
        }
      } else if (isNsx) {
        var serStr = comp.series || "";
        var isLcd = vs === "nsx_ml5" || serStr.indexOf("5.2") >= 0 || serStr.indexOf("5.3") >= 0;
        var isMl2 = vs === "nsx_ml2" || serStr.indexOf("2.2") >= 0 || serStr.indexOf("2.3") >= 0;
        var isVigiX = vs === "nsx_vigi" || serStr.indexOf("Vigi") >= 0;
        // Top & bottom pole lugs + barrier slots
        for (var nxk = 0; nxk < pCount; nxk++) {
          var nLx = pCount === 4 ? (23 + nxk * 14.5) : (27 + nxk * 18);
          body += '<rect x="' + nLx + '" y="4" width="6" height="5" fill="#D97736"/>';
          body += '<rect x="' + nLx + '" y="87" width="6" height="5" fill="#D97736"/>';
        }
        body += '<rect x="16" y="8" width="64" height="80" rx="4" fill="#373B42" stroke="#64748B" stroke-width="1.8"/>';
        body += '<rect x="16" y="13" width="64" height="4.5" fill="' + accent + '"/>';
        // Left nameplate & Schneider badge
        body += '<rect x="20" y="21" width="56" height="10" rx="1.5" fill="#1E293B"/>';
        body += '<text x="48" y="28.5" text-anchor="middle" font-size="7.2" font-family="sans-serif" font-weight="bold" fill="#F8FAFC">NSX ' + comp.rated_amps + 'A</text>';
        // Central stepped toggle housing with green/red indicator & yellow trip button
        body += '<rect x="25" y="34" width="46" height="23" rx="3" fill="#1F242D" stroke="#475569"/>';
        body += '<rect x="37" y="38" width="22" height="14" rx="2" fill="#0B0F19" stroke="#CBD5E1"/>';
        body += '<rect x="42" y="35" width="12" height="3.5" fill="#22C55E"/>';
        body += '<circle cx="64" cy="49" r="2.8" fill="#FACC15"/>';
        // Lower Trip Unit faceplate matching MicroLogic 5.2/5.3 LCD, 2.2/2.3 dials, Vigi 4.2/4.3, or TM-D
        if (isLcd) {
          body += '<rect x="21" y="60" width="54" height="23" rx="2" fill="#E2E8F0" stroke="#475569"/>';
          body += '<rect x="31" y="63" width="38" height="12" rx="1.5" fill="#A3B18A" stroke="#334155"/>';
          body += '<text x="50" y="72" text-anchor="middle" font-size="8" font-family="monospace" font-weight="bold" fill="#0F172A">' + comp.rated_amps + 'A</text>';
          body += '<rect x="24" y="77" width="14" height="4" rx="1" fill="#0F172A"/>';
          body += '<rect x="58" y="77" width="12" height="4" rx="1" fill="#0F172A"/>';
        } else if (isVigiX) {
          body += '<rect x="21" y="60" width="54" height="23" rx="2" fill="#1E293B" stroke="#475569"/>';
          body += '<rect x="33" y="62" width="32" height="18" rx="2" fill="#22C55E" stroke="#14532D"/>';
          body += '<circle cx="42" cy="70" r="3.5" fill="#0F172A" stroke="#DCFCE7" stroke-width="0.8"/>';
          body += '<circle cx="54" cy="70" r="3.5" fill="#0F172A" stroke="#DCFCE7" stroke-width="0.8"/>';
          body += '<circle cx="69" cy="72" r="3" fill="#FACC15"/>';
        } else if (isMl2) {
          body += '<rect x="21" y="60" width="54" height="23" rx="2" fill="#E2E8F0" stroke="#475569"/>';
          body += '<circle cx="29" cy="71" r="4" fill="#334155"/>';
          body += '<circle cx="42" cy="71" r="3.5" fill="#2563EB" stroke="#0F172A" stroke-width="0.8"/>';
          body += '<circle cx="53" cy="71" r="3.5" fill="#2563EB" stroke="#0F172A" stroke-width="0.8"/>';
          body += '<circle cx="64" cy="71" r="3.5" fill="#2563EB" stroke="#0F172A" stroke-width="0.8"/>';
        } else if (mVs === "led_vpr_80a") {
        body += '<rect x="24" y="10" width="48" height="76" rx="4" fill="#F1F5F9" stroke="#94A3B8" stroke-width="2"/>';
        body += '<rect x="28" y="20" width="40" height="16" rx="2" fill="#0F172A"/>';
        body += '<text x="48" y="32" text-anchor="middle" font-size="11" font-family="monospace" font-weight="bold" fill="#EF4444">230</text>';
        body += '<rect x="28" y="39" width="40" height="16" rx="2" fill="#0F172A"/>';
        body += '<text x="48" y="51" text-anchor="middle" font-size="11" font-family="monospace" font-weight="bold" fill="#22C55E">80.0</text>';
        body += '<rect x="24" y="14" width="48" height="4" fill="#EF4444"/>';
        body += '<rect x="36" y="62" width="24" height="10" rx="2" fill="#1E293B"/>';
      } else {
          body += '<rect x="21" y="60" width="54" height="23" rx="2" fill="#CBD5E1" stroke="#475569"/>';
          body += '<circle cx="38" cy="71" r="4.5" fill="#0F172A" stroke="#64748B" stroke-width="1"/>';
          body += '<circle cx="56" cy="71" r="4.5" fill="#0F172A" stroke="#64748B" stroke-width="1"/>';
        }
      } else if (mVs === "led_vpr_80a") {
        body += '<rect x="24" y="10" width="48" height="76" rx="4" fill="#F1F5F9" stroke="#94A3B8" stroke-width="2"/>';
        body += '<rect x="28" y="20" width="40" height="16" rx="2" fill="#0F172A"/>';
        body += '<text x="48" y="32" text-anchor="middle" font-size="11" font-family="monospace" font-weight="bold" fill="#EF4444">230</text>';
        body += '<rect x="28" y="39" width="40" height="16" rx="2" fill="#0F172A"/>';
        body += '<text x="48" y="51" text-anchor="middle" font-size="11" font-family="monospace" font-weight="bold" fill="#22C55E">80.0</text>';
        body += '<rect x="24" y="14" width="48" height="4" fill="#EF4444"/>';
        body += '<rect x="36" y="62" width="24" height="10" rx="2" fill="#1E293B"/>';
      } else {
        var bodyFill = isCvs ? "#CBD5E1" : "#273244";
        var bodyStroke = "#64748B";
        var labelFill = isCvs ? "#0F172A" : "#F8FAFC";
        for (var k = 0; k < pCount; k++) {
          var lugX = pCount === 4 ? (24 + k * 14) : (28 + k * 18);
          body += '<rect x="' + lugX + '" y="4" width="6" height="5" fill="#D97736"/>';
          body += '<rect x="' + lugX + '" y="87" width="6" height="5" fill="#D97736"/>';
        }
        body += '<rect x="17" y="8" width="62" height="80" rx="5" fill="' + bodyFill + '" stroke="' + bodyStroke + '" stroke-width="2"/>';
        body += '<rect x="17" y="15" width="62" height="5" fill="' + accent + '"/>';
        body += '<rect x="25" y="34" width="46" height="30" rx="3" fill="' + (isCvs ? "#94A3B8" : "#1E293B") + '" stroke="#475569"/>';
        body += '<rect x="37" y="42" width="22" height="13" rx="2" fill="#0F172A" stroke="#CBD5E1"/>';
        if ((comp.series || "").indexOf("ETS") >= 0 || (comp.series || "").indexOf("MicroLogic") >= 0) {
          body += '<rect x="27" y="67" width="24" height="10" rx="1.5" fill="#0F172A" stroke="#3DCD58" stroke-width="0.9"/>';
          body += '<circle cx="33" cy="72" r="2.2" fill="#3DCD58"/><circle cx="43" cy="72" r="2.2" fill="#38BDF8"/>';
        } else if (mVs === "led_vpr_80a") {
        body += '<rect x="24" y="10" width="48" height="76" rx="4" fill="#F1F5F9" stroke="#94A3B8" stroke-width="2"/>';
        body += '<rect x="28" y="20" width="40" height="16" rx="2" fill="#0F172A"/>';
        body += '<text x="48" y="32" text-anchor="middle" font-size="11" font-family="monospace" font-weight="bold" fill="#EF4444">230</text>';
        body += '<rect x="28" y="39" width="40" height="16" rx="2" fill="#0F172A"/>';
        body += '<text x="48" y="51" text-anchor="middle" font-size="11" font-family="monospace" font-weight="bold" fill="#22C55E">80.0</text>';
        body += '<rect x="24" y="14" width="48" height="4" fill="#EF4444"/>';
        body += '<rect x="36" y="62" width="24" height="10" rx="2" fill="#1E293B"/>';
      } else {
          body += '<circle cx="35" cy="72" r="5" fill="#0F172A" stroke="#CBD5E1" stroke-width="1.2"/>';
        }
        body += '<circle cx="62" cy="72" r="3" fill="#EF4444"/>';
        body += '<text x="48" y="29" text-anchor="middle" font-size="8" font-family="sans-serif" font-weight="bold" fill="' + labelFill + '">' + (isCvs ? "CVS " : "NSX ") + comp.rated_amps + 'A</text>';
      }
    } else if (cat === "acb") {
      body += '<rect x="8" y="10" width="80" height="76" rx="4" fill="#1E293B" stroke="#94A3B8" stroke-width="2"/>';
      body += '<rect x="14" y="16" width="68" height="4" fill="' + accent + '"/>';
      body += '<rect x="16" y="26" width="32" height="22" rx="2" fill="#0F172A" stroke="#475569"/>';
      body += '<rect x="54" y="26" width="26" height="38" rx="2" fill="#334155"/>';
      body += '<rect x="61" y="46" width="12" height="14" rx="1" fill="#F59E0B"/>';
      body += '<circle cx="24" cy="64" r="5" fill="#3DCD58"/><circle cx="40" cy="64" r="5" fill="#EF4444"/>';
      body += '<text x="48" y="81" text-anchor="middle" font-size="8" font-family="sans-serif" font-weight="bold" fill="#E2E8F0">MasterPact ' + comp.rated_amps + '</text>';
    } else if (cat === "contactor" || cat === "overload") {
      var isOv = (cat === "overload");
      body += '<rect x="22" y="10" width="52" height="76" rx="4" fill="#334155" stroke="#64748B" stroke-width="2"/>';
      body += '<rect x="22" y="16" width="52" height="4" fill="' + accent + '"/>';
      for (var t = 0; t < 3; t++) {
        body += '<circle cx="' + (32 + t * 16) + '" cy="14" r="2.8" fill="#CBD5E1"/>';
        body += '<circle cx="' + (32 + t * 16) + '" cy="82" r="2.8" fill="#CBD5E1"/>';
      }
      if (isOv) {
        body += '<circle cx="39" cy="48" r="9" fill="#0F172A" stroke="' + accent + '" stroke-width="1.5"/>';
        body += '<rect x="54" y="40" width="12" height="10" rx="2" fill="#2563EB"/>';
        body += '<rect x="54" y="54" width="12" height="10" rx="2" fill="#EF4444"/>';
      } else if (mVs === "led_vpr_80a") {
        body += '<rect x="24" y="10" width="48" height="76" rx="4" fill="#F1F5F9" stroke="#94A3B8" stroke-width="2"/>';
        body += '<rect x="28" y="20" width="40" height="16" rx="2" fill="#0F172A"/>';
        body += '<text x="48" y="32" text-anchor="middle" font-size="11" font-family="monospace" font-weight="bold" fill="#EF4444">230</text>';
        body += '<rect x="28" y="39" width="40" height="16" rx="2" fill="#0F172A"/>';
        body += '<text x="48" y="51" text-anchor="middle" font-size="11" font-family="monospace" font-weight="bold" fill="#22C55E">80.0</text>';
        body += '<rect x="24" y="14" width="48" height="4" fill="#EF4444"/>';
        body += '<rect x="36" y="62" width="24" height="10" rx="2" fill="#1E293B"/>';
      } else {
        body += '<rect x="33" y="34" width="30" height="24" rx="2" fill="#1E293B" stroke="#94A3B8"/>';
        body += '<rect x="41" y="40" width="14" height="12" fill="#0F172A"/>';
      }
      body += '<text x="48" y="72" text-anchor="middle" font-size="8" font-family="sans-serif" font-weight="bold" fill="#F8FAFC">' + escapeXml(comp.part_number.slice(0, 8)) + '</text>';
    } else if (cat === "fuse") {
      body += '<rect x="22" y="10" width="52" height="76" rx="4" fill="#E2E8F0" stroke="#475569" stroke-width="2"/>';
      body += '<rect x="22" y="15" width="52" height="5" fill="' + accent + '"/>';
      for (var f = 0; f < Math.min(poles, 3); f++) {
        var fx = 48 - (Math.min(poles, 3) * 14) / 2 + f * 14 + 2;
        body += '<rect x="' + fx + '" y="26" width="10" height="40" rx="2" fill="#475569"/>';
        body += '<rect x="' + (fx + 2) + '" y="36" width="6" height="14" fill="#F59E0B"/>';
      }
      body += '<text x="48" y="79" text-anchor="middle" font-size="8" font-family="sans-serif" font-weight="bold" fill="#0F172A">FUSE ' + comp.rated_amps + 'A</text>';
    } else if (cat === "vfd") {
      body += '<rect x="20" y="6" width="56" height="84" rx="4" fill="#1F2937" stroke="#64748B" stroke-width="2"/>';
      body += '<rect x="20" y="10" width="56" height="6" fill="' + accent + '"/>';
      body += '<rect x="28" y="22" width="40" height="24" rx="2" fill="#090D16" stroke="#475569"/>';
      body += '<text x="48" y="38" text-anchor="middle" font-size="11" font-family="monospace" font-weight="bold" fill="#EF4444">50.0</text>';
      body += '<circle cx="48" cy="58" r="7" fill="#334155" stroke="' + accent + '" stroke-width="1.5"/>';
      for (var v = 0; v < 5; v++) {
        body += '<line x1="27" y1="' + (71 + v * 3) + '" x2="69" y2="' + (71 + v * 3) + '" stroke="#475569" stroke-width="1.5"/>';
      }
    } else if (cat === "meter") {
      var mVs = comp.visual_style || "";
      if (mVs === "ct_din") {
        // PowerLogic CT Tropicalised DIN mount: white/grey body, translucent top terminal cover, central Ø21 cable bore
        body += '<rect x="24" y="10" width="48" height="76" rx="4" fill="#E2E8F0" stroke="#64748B" stroke-width="2"/>';
        body += '<rect x="26" y="12" width="44" height="16" rx="2" fill="#CBD5E1" stroke="#94A3B8" stroke-width="1"/>';
        body += '<circle cx="37" cy="20" r="3" fill="#475569"/><circle cx="59" cy="20" r="3" fill="#475569"/>';
        body += '<circle cx="48" cy="49" r="14" fill="#0F172A" stroke="#94A3B8" stroke-width="3"/>';
        body += '<circle cx="48" cy="49" r="10" fill="#1E293B"/>';
        body += '<rect x="28" y="69" width="40" height="4" fill="' + accent + '"/>';
        body += '<text x="48" y="82" text-anchor="middle" font-size="8" font-family="sans-serif" font-weight="bold" fill="#0F172A">CT ' + comp.rated_amps + '/5A</text>';
      } else if (mVs === "pm2120_led") {
        // EasyLogic PM2120: dark charcoal 96x96 bezel, 3 rows of Red 7-segment LEDs, bottom green Schneider bar + 3 keys
        body += '<rect x="12" y="10" width="72" height="76" rx="4" fill="#1F2937" stroke="#64748B" stroke-width="2"/>';
        body += '<text x="48" y="20" text-anchor="middle" font-size="6.5" font-family="sans-serif" font-weight="bold" fill="#CBD5E1">EasyLogic PM2120</text>';
        body += '<rect x="19" y="24" width="58" height="40" rx="2" fill="#090D16" stroke="#475569"/>';
        body += '<text x="54" y="36" text-anchor="middle" font-size="9.5" font-family="monospace" font-weight="bold" fill="#EF4444">400</text>';
        body += '<text x="54" y="48" text-anchor="middle" font-size="9.5" font-family="monospace" font-weight="bold" fill="#EF4444">100</text>';
        body += '<text x="54" y="60" text-anchor="middle" font-size="9.5" font-family="monospace" font-weight="bold" fill="#EF4444">50.0</text>';
        body += '<rect x="22" y="68" width="52" height="4" fill="' + accent + '"/>';
        body += '<circle cx="34" cy="79" r="2.2" fill="#94A3B8"/><circle cx="48" cy="79" r="2.2" fill="#94A3B8"/><circle cx="62" cy="79" r="2.2" fill="#94A3B8"/>';
      } else if (mVs === "led_vpr_80a") {
        body += '<rect x="24" y="10" width="48" height="76" rx="4" fill="#F1F5F9" stroke="#94A3B8" stroke-width="2"/>';
        body += '<rect x="28" y="20" width="40" height="16" rx="2" fill="#0F172A"/>';
        body += '<text x="48" y="32" text-anchor="middle" font-size="11" font-family="monospace" font-weight="bold" fill="#EF4444">230</text>';
        body += '<rect x="28" y="39" width="40" height="16" rx="2" fill="#0F172A"/>';
        body += '<text x="48" y="51" text-anchor="middle" font-size="11" font-family="monospace" font-weight="bold" fill="#22C55E">80.0</text>';
        body += '<rect x="24" y="14" width="48" height="4" fill="#EF4444"/>';
        body += '<rect x="36" y="62" width="24" height="10" rx="2" fill="#1E293B"/>';
      } else {
        body += '<rect x="14" y="12" width="68" height="72" rx="4" fill="#1E293B" stroke="#64748B" stroke-width="2"/>';
        body += '<rect x="21" y="22" width="54" height="34" rx="2" fill="#0EA5E9" stroke="#38BDF8"/>';
        body += '<text x="48" y="42" text-anchor="middle" font-size="10" font-family="monospace" font-weight="bold" fill="#082F49">400 V</text>';
        body += '<rect x="21" y="64" width="54" height="6" fill="' + accent + '"/>';
      }
    } else if (cat === "relay_plc") {
      body += '<rect x="16" y="12" width="64" height="72" rx="4" fill="#334155" stroke="#64748B" stroke-width="2"/>';
      body += '<rect x="16" y="17" width="64" height="5" fill="' + accent + '"/>';
      for (var l = 0; l < 5; l++) {
        body += '<circle cx="' + (26 + l * 10) + '" cy="34" r="2.5" fill="' + (l % 2 === 0 ? "#3DCD58" : "#F59E0B") + '"/>';
      }
      body += '<rect x="24" y="46" width="48" height="24" rx="2" fill="#0F172A"/>';
      body += '<text x="48" y="61" text-anchor="middle" font-size="8" font-family="sans-serif" font-weight="bold" fill="#E2E8F0">CONTROL</text>';
    } else {
      // terminal / brass bar / comb / wago / flex conduit
      var tVs = comp.visual_style || "";
      if (tVs === "brass_bar_n" || tVs === "brass_bar_pe") {
        var bCol = tVs === "brass_bar_pe" ? "#22C55E" : "#3B82F6";
        body += '<rect x="10" y="32" width="76" height="32" rx="4" fill="#D97706" stroke="#78350F" stroke-width="2"/>';
        body += '<rect x="10" y="32" width="12" height="32" rx="2" fill="' + bCol + '"/><rect x="74" y="32" width="12" height="32" rx="2" fill="' + bCol + '"/>';
        for (var bs = 0; bs < 5; bs++) body += '<circle cx="' + (27 + bs * 10.5) + '" cy="48" r="3" fill="#FEF3C7" stroke="#78350F"/>';
      } else if (tVs === "comb_busbar") {
        body += '<rect x="8" y="34" width="80" height="22" rx="3" fill="#F1F5F9" stroke="#64748B" stroke-width="1.5"/>';
        body += '<rect x="8" y="34" width="10" height="22" rx="2" fill="#F97316"/><rect x="78" y="34" width="10" height="22" rx="2" fill="#F97316"/>';
        for (var cb = 0; cb < 6; cb++) body += '<rect x="' + (22 + cb * 9) + '" y="56" width="4" height="10" fill="#D97706"/>';
      } else if (tVs === "wago_lever") {
        body += '<rect x="22" y="24" width="52" height="48" rx="4" fill="#94A3B8" stroke="#E2E8F0" stroke-width="2"/>';
        for (var wl = 0; wl < 3; wl++) body += '<rect x="' + (27 + wl * 15) + '" y="28" width="11" height="24" rx="2" fill="#F97316"/>';
      } else if (tVs === "flex_conduit") {
        body += '<rect x="30" y="10" width="36" height="76" rx="4" fill="#EA580C" stroke="#7C2D12" stroke-width="2"/>';
        for (var fc = 14; fc <= 80; fc += 7) body += '<line x1="30" y1="' + fc + '" x2="66" y2="' + fc + '" stroke="#FDBA74" stroke-width="2"/>';
      } else {
        var pe = (comp.part_number || "").toUpperCase().indexOf("PE") >= 0;
        var tColor = pe ? "#22C55E" : "#94A3B8";
        body += '<rect x="22" y="16" width="52" height="64" rx="3" fill="' + tColor + '" stroke="#475569" stroke-width="2"/>';
        for (var w = 0; w < 4; w++) {
          var tx = 28 + w * 11;
          body += '<line x1="' + tx + '" y1="16" x2="' + tx + '" y2="80" stroke="#334155" stroke-width="1"/>';
          body += '<circle cx="' + (tx + 5) + '" cy="30" r="2.5" fill="#1E293B"/>';
          body += '<circle cx="' + (tx + 5) + '" cy="66" r="2.5" fill="#1E293B"/>';
        }
      }
    }

    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">' +
      '<rect width="96" height="96" rx="10" fill="#0F172A"/>' + body + '</svg>';
    var uri = "data:image/svg+xml;utf8," + encodeURIComponent(svg);
    svgCache[key] = uri;
    return uri;
  }

  function interpolateDeratingAmps(spec, tempC) {
    if (!spec) return 0;
    var nominal = parseFloat(spec.rated_amps) || 0;
    var t = parseFloat(tempC);
    if (isNaN(t)) t = 40;
    var tbl = spec.derating_by_temp_c;
    if (tbl && typeof tbl === "object") {
      var keys = Object.keys(tbl).map(function (k) { return parseFloat(k); }).filter(function (k) { return !isNaN(k); }).sort(function (a, b) { return a - b; });
      if (keys.length > 0) {
        if (t <= keys[0]) return tbl[keys[0]];
        if (t >= keys[keys.length - 1]) return tbl[keys[keys.length - 1]];
        for (var i = 0; i < keys.length - 1; i++) {
          var t0 = keys[i], t1 = keys[i + 1];
          if (t >= t0 && t <= t1) {
            var v0 = tbl[t0], v1 = tbl[t1];
            var ratio = (t - t0) / (t1 - t0);
            return Math.round((v0 + (v1 - v0) * ratio) * 10) / 10;
          }
        }
      }
    }
    var isElectronic = ((spec.series || "") + " " + (spec.breaking_curve || "")).search(/ETS|MicroLogic|Electronic/i) >= 0;
    if (isElectronic) {
      if (t <= 50) return nominal;
      return Math.round(nominal * Math.max(0.75, 1 - (t - 50) * 0.005) * 10) / 10;
    }
    if (t <= 40) return nominal;
    return Math.round(nominal * Math.max(0.7, 1 - (t - 40) * 0.007) * 10) / 10;
  }

  loadCustomComponents();

  ROOT.Catalog = {
    BASE_COMPONENTS: COMPONENTS,
    COPPER_BUSBARS: COPPER_BUSBARS,
    ENCLOSURES: ENCLOSURES,
    FANS: FANS,
    getAllComponents: getAllComponents,
    getCustomComponents: function () { return customComponents.slice(); },
    findComponent: findComponent,
    addOrUpdateCustomComponent: addOrUpdateCustomComponent,
    clearCustomComponents: clearCustomComponents,
    matchStandardBusbar: matchStandardBusbar,
    interpolateDeratingAmps: interpolateDeratingAmps,
    generateComponentSvgDataUri: generateComponentSvgDataUri
  };
})(window);
