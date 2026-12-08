"""Build ultra-fast, adaptive-LOD 3D mesh bundle (js/meshes_schneider.js) from Schneider STL assets."""

import json
import math
import pathlib
import struct

ROOT = pathlib.Path(__file__).resolve().parent.parent
STL_DIR = ROOT / "assets" / "stl"
OUT_JS = ROOT / "js" / "meshes_schneider.js"

MODELS = [
    {"key": "acti9_1p", "file": "a9f74116.stl", "axes": (0, 1, 2), "body_cell": 5.0, "front_cell": 2.4, "max_body": 10.0, "max_front": 4.2, "max_tris": 450},
    {"key": "acti9_3p", "file": "a9f74320.stl", "axes": (0, 1, 2), "body_cell": 6.5, "front_cell": 2.8, "max_body": 13.0, "max_front": 5.2, "max_tris": 600},
    {"key": "nsx_100_250", "file": "lv510337.stl", "axes": (0, 1, 2), "body_cell": 12.0, "front_cell": 4.5, "max_body": 20.0, "max_front": 8.0, "max_tris": 950, "alias_of": "cvs_100_250"},
    {"key": "nsx_400_630", "file": "lv432693.stl", "axes": (0, 1, 2), "body_cell": 10.0, "front_cell": 4.0, "max_body": 18.0, "max_front": 6.5, "max_tris": 680},
    {"key": "cvs_100_250", "file": "lv510337.stl", "axes": (0, 1, 2), "body_cell": 12.0, "front_cell": 4.5, "max_body": 20.0, "max_front": 8.0, "max_tris": 950},
    {"key": "cvs_400_630", "file": "lv540306.stl", "axes": (0, 2, 1), "body_cell": 14.0, "front_cell": 5.2, "max_body": 24.0, "max_front": 9.0, "max_tris": 1000},
    {"key": "tesys_lc1d", "file": "lc1d09m7_ew.stl", "axes": (0, 1, 2), "body_cell": 6.0, "front_cell": 2.6, "max_body": 11.0, "max_front": 4.5, "max_tris": 550},
    {"key": "tesys_gv2", "file": "gv2me14.stl", "axes": (0, 1, 2), "body_cell": 5.5, "front_cell": 2.4, "max_body": 10.0, "max_front": 4.2, "max_tris": 550},
]


def load_stl_triangles(path: pathlib.Path, axes: tuple[int, int, int]):
    data = path.read_bytes()
    tri_count = struct.unpack("<I", data[80:84])[0]
    ax, ay, az = axes
    tris = []
    off = 84
    min_x = min_y = min_z = float("inf")
    max_x = max_y = max_z = float("-inf")
    for _ in range(tri_count):
        vals = struct.unpack_from("<12f", data, off)
        off += 50
        n = (vals[ax], vals[ay], vals[az])
        pts = []
        for j in (3, 6, 9):
            x = vals[j + ax]
            y = vals[j + ay]
            z = vals[j + az]
            if x < min_x: min_x = x
            if x > max_x: max_x = x
            if y < min_y: min_y = y
            if y > max_y: max_y = y
            if z < min_z: min_z = z
            if z > max_z: max_z = z
            pts.append((x, y, z))
        v0, v1, v2 = pts
        e1 = (v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2])
        e2 = (v2[0] - v0[0], v2[1] - v0[1], v2[2] - v0[2])
        cx = e1[1] * e2[2] - e1[2] * e2[1]
        cy = e1[2] * e2[0] - e1[0] * e2[2]
        cz = e1[0] * e2[1] - e1[1] * e2[0]
        if (cx * n[0] + cy * n[1] + cz * n[2]) < 0:
            v1, v2 = v2, v1
        tris.append((v0, v1, v2))
    return tris, (min_x, min_y, min_z, max_x, max_y, max_z)


def adaptive_decimate(tris, bounds, body_cell: float, front_cell: float, min_area_mm2: float):
    min_x, min_y, min_z, max_x, max_y, max_z = bounds
    dx = max(1e-6, max_x - min_x)
    dy = max(1e-6, max_y - min_y)
    dz = max(1e-6, max_z - min_z)
    front_split_z = min_z + dz * 0.65

    cell_pts = {}
    cell_idx = {}
    verts = []

    def get_key(pt):
        # Preserve fine detail on the front face/toggle while keeping back/sides lightweight.
        if pt[2] >= front_split_z:
            c = front_cell
            zone = 1
        else:
            c = body_cell
            zone = 0
        key = (
            zone,
            int(round((pt[0] - min_x) / c)),
            int(round((pt[1] - min_y) / c)),
            int(round((pt[2] - min_z) / c)),
        )
        if key not in cell_pts:
            cell_pts[key] = [0.0, 0.0, 0.0, 0]
        acc = cell_pts[key]
        acc[0] += pt[0]
        acc[1] += pt[1]
        acc[2] += pt[2]
        acc[3] += 1
        return key

    tri_keys = []
    for v0, v1, v2 in tris:
        k0 = get_key(v0)
        k1 = get_key(v1)
        k2 = get_key(v2)
        if k0 != k1 and k1 != k2 and k0 != k2:
            tri_keys.append((k0, k1, k2))

    for key, acc in cell_pts.items():
        n = acc[3]
        nx = round(((acc[0] / n) - min_x) / dx, 4)
        ny = round(((acc[1] / n) - min_y) / dy, 4)
        nz = round(((acc[2] / n) - min_z) / dz, 4)
        cell_idx[key] = len(verts) // 3
        verts.extend((nx, ny, nz))

    faces = []
    seen = set()
    for k0, k1, k2 in tri_keys:
        i0, i1, i2 = cell_idx[k0], cell_idx[k1], cell_idx[k2]
        if i0 == i1 or i1 == i2 or i0 == i2:
            continue
        m = min(i0, i1, i2)
        canon = (i0, i1, i2) if m == i0 else ((i1, i2, i0) if m == i1 else (i2, i0, i1))
        if canon in seen:
            continue
        p0 = verts[i0 * 3 : i0 * 3 + 3]
        p1 = verts[i1 * 3 : i1 * 3 + 3]
        p2 = verts[i2 * 3 : i2 * 3 + 3]
        e1 = ((p1[0] - p0[0]) * dx, (p1[1] - p0[1]) * dy, (p1[2] - p0[2]) * dz)
        e2 = ((p2[0] - p0[0]) * dx, (p2[1] - p0[1]) * dy, (p2[2] - p0[2]) * dz)
        cx = e1[1] * e2[2] - e1[2] * e2[1]
        cy = e1[2] * e2[0] - e1[0] * e2[2]
        cz = e1[0] * e2[1] - e1[1] * e2[0]
        area2 = math.sqrt(cx * cx + cy * cy + cz * cz)
        if area2 < min_area_mm2 * 2.0:
            continue
        seen.add(canon)
        faces.extend((i0, i1, i2))

    return verts, faces


def build():
    bundle = {}
    aliases = {}
    for cfg in MODELS:
        if "alias_of" in cfg:
            aliases[cfg["key"]] = cfg["alias_of"]
            continue
        path = STL_DIR / cfg["file"]
        tris, bounds = load_stl_triangles(path, cfg["axes"])
        dx = bounds[3] - bounds[0]
        dy = bounds[4] - bounds[1]
        dz = bounds[5] - bounds[2]

        body_c = cfg["body_cell"]
        front_c = cfg["front_cell"]
        max_body = cfg.get("max_body", 22.0)
        max_front = cfg.get("max_front", 9.0)
        min_area = 2.0
        best = None
        for _ in range(14):
            verts, faces = adaptive_decimate(tris, bounds, body_c, front_c, min_area)
            tri_n = len(faces) // 3
            best = (verts, faces, body_c, front_c, tri_n)
            if tri_n <= cfg["max_tris"] or (body_c >= max_body and front_c >= max_front):
                break
            body_c = min(max_body, body_c * 1.18)
            front_c = min(max_front, front_c * 1.16)
            min_area *= 1.25

        verts, faces, ub, uf, tri_n = best
        bundle[cfg["key"]] = {
            "source_stl": cfg["file"],
            "raw_dims_mm": [round(dx, 2), round(dy, 2), round(dz, 2)],
            "v": verts,
            "f": faces,
        }
        print(
            f"{cfg['key']:14s} | raw={len(tris):6,d} -> {tri_n:4d} tris "
            f"(verts={len(verts)//3:4d}, body={ub:.1f}mm, front={uf:.1f}mm)"
        )

    alias_lines = "\n".join(
        f"  FRAMES[{json.dumps(k)}] = FRAMES[{json.dumps(target)}];"
        for k, target in aliases.items()
    )

    js = (
        "(function (global) {\n"
        '  "use strict";\n'
        "  var ROOT = global.PanelStudio = global.PanelStudio || {};\n"
        "  var FRAMES = " + json.dumps(bundle, separators=(",", ":")) + ";\n"
        + alias_lines + "\n"
        "\n"
        "  function resolveFrameKey(spec) {\n"
        "    if (!spec) return null;\n"
        "    var pn = String(spec.part_number || \"\").toUpperCase();\n"
        "    var sr = String(spec.series || \"\").toUpperCase();\n"
        "    var cat = String(spec.category || \"\").toLowerCase();\n"
        "    var poles = Number(spec.poles) || 1;\n"
        "    if (/^A9F|^A9R|^A9N/.test(pn) || sr.indexOf(\"ACTI9\") >= 0 || cat === \"mcb\" || cat === \"rccb\") {\n"
        "      return poles <= 1 ? \"acti9_1p\" : \"acti9_3p\";\n"
        "    }\n"
        "    if (sr.indexOf(\"CVS\") >= 0 || /^LV5/.test(pn)) {\n"
        "      return (Number(spec.width_mm) >= 135 || Number(spec.height_mm) >= 220) ? \"cvs_400_630\" : \"cvs_100_250\";\n"
        "    }\n"
        "    if (sr.indexOf(\"NSX\") >= 0 || /^LV4/.test(pn) || cat === \"mccb\") {\n"
        "      return (Number(spec.width_mm) >= 135 || Number(spec.height_mm) >= 220) ? \"nsx_400_630\" : \"nsx_100_250\";\n"
        "    }\n"
        "    if (/^GV2|^GV3/.test(pn) || sr.indexOf(\"GV2\") >= 0) return \"tesys_gv2\";\n"
        "    if (/^LC1D|^LC1F|^LRD/.test(pn) || cat === \"contactor\" || cat === \"overload\") return \"tesys_lc1d\";\n"
        "    return null;\n"
        "  }\n"
        "\n"
        "  ROOT.Meshes = {\n"
        "    frames: FRAMES,\n"
        "    resolveFrameKey: resolveFrameKey,\n"
        "    getMeshForSpec: function (spec) {\n"
        "      var k = resolveFrameKey(spec);\n"
        "      return k ? FRAMES[k] || null : null;\n"
        "    }\n"
        "  };\n"
        "})(typeof window !== \"undefined\" ? window : globalThis);\n"
    )
    OUT_JS.write_text(js, encoding="utf-8")
    print(f"Wrote {OUT_JS} ({OUT_JS.stat().st_size:,} bytes)")


if __name__ == "__main__":
    build()
