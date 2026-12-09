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
    {"key": "acti9_2p", "file": "a9f74216.stl", "axes": (0, 1, 2), "body_cell": 5.8, "front_cell": 2.6, "max_body": 11.5, "max_front": 4.6, "max_tris": 520},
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
        "      if (poles <= 1) return \"acti9_1p\";\n"
        "      if (poles === 2) return \"acti9_2p\";\n"
        "      return \"acti9_3p\";\n"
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
        "  function r4(v) { return Math.round(v * 10000) / 10000; }\n"
        "  function r2(v) { return Math.round(v * 100) / 100; }\n"
        "\n"
        "  function decimateTriangles(tris, bounds, maxTris) {\n"
        "    var minX = bounds[0], minY = bounds[1], minZ = bounds[2];\n"
        "    var dx = Math.max(1e-4, bounds[3] - minX);\n"
        "    var dy = Math.max(1e-4, bounds[4] - minY);\n"
        "    var dz = Math.max(1e-4, bounds[5] - minZ);\n"
        "    var frontSplitZ = minZ + dz * 0.65;\n"
        "    var limit = Math.max(150, maxTris || 650);\n"
        "    var bodyCell = Math.max(dx, dy, dz) / 24;\n"
        "    var frontCell = bodyCell * 0.55;\n"
        "    var bestV = [], bestF = [];\n"
        "    for (var pass = 0; pass < 14; pass++) {\n"
        "      var cellPts = Object.create(null);\n"
        "      var triKeys = [];\n"
        "      var getKey = function (pt) {\n"
        "        var isFront = pt[2] >= frontSplitZ;\n"
        "        var c = isFront ? frontCell : bodyCell;\n"
        "        var k = (isFront ? \"1:\" : \"0:\") + Math.round((pt[0] - minX) / c) + \":\" + Math.round((pt[1] - minY) / c) + \":\" + Math.round((pt[2] - minZ) / c);\n"
        "        var acc = cellPts[k];\n"
        "        if (!acc) acc = cellPts[k] = [0, 0, 0, 0];\n"
        "        acc[0] += pt[0]; acc[1] += pt[1]; acc[2] += pt[2]; acc[3] += 1;\n"
        "        return k;\n"
        "      };\n"
        "      for (var i = 0; i < tris.length; i++) {\n"
        "        var tri = tris[i];\n"
        "        var k0 = getKey(tri[0]), k1 = getKey(tri[1]), k2 = getKey(tri[2]);\n"
        "        if (k0 !== k1 && k1 !== k2 && k0 !== k2) triKeys.push([k0, k1, k2]);\n"
        "      }\n"
        "      var cellIdx = Object.create(null);\n"
        "      var verts = [];\n"
        "      for (var key in cellPts) {\n"
        "        var a = cellPts[key];\n"
        "        cellIdx[key] = verts.length / 3;\n"
        "        verts.push(r4(((a[0] / a[3]) - minX) / dx), r4(((a[1] / a[3]) - minY) / dy), r4(((a[2] / a[3]) - minZ) / dz));\n"
        "      }\n"
        "      var faces = [], seen = Object.create(null);\n"
        "      for (var t = 0; t < triKeys.length; t++) {\n"
        "        var i0 = cellIdx[triKeys[t][0]], i1 = cellIdx[triKeys[t][1]], i2 = cellIdx[triKeys[t][2]];\n"
        "        if (i0 === i1 || i1 === i2 || i0 === i2) continue;\n"
        "        var m = Math.min(i0, i1, i2);\n"
        "        var canon = m === i0 ? (i0 + \":\" + i1 + \":\" + i2) : (m === i1 ? (i1 + \":\" + i2 + \":\" + i0) : (i2 + \":\" + i0 + \":\" + i1));\n"
        "        if (seen[canon]) continue;\n"
        "        seen[canon] = 1;\n"
        "        faces.push(i0, i1, i2);\n"
        "      }\n"
        "      bestV = verts; bestF = faces;\n"
        "      if (faces.length / 3 <= limit) break;\n"
        "      bodyCell *= 1.24; frontCell *= 1.22;\n"
        "    }\n"
        "    return { v: bestV, f: bestF };\n"
        "  }\n"
        "\n"
        "  function parseStlBuffer(arrayBuffer, fileName, maxTris) {\n"
        "    var u8 = arrayBuffer instanceof Uint8Array ? arrayBuffer : new Uint8Array(arrayBuffer);\n"
        "    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);\n"
        "    var tris = [];\n"
        "    var minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;\n"
        "    var isBin = u8.byteLength >= 84 && (84 + dv.getUint32(80, true) * 50) <= u8.byteLength + 4 && dv.getUint32(80, true) > 0;\n"
        "    var pushPt = function (x, y, z) {\n"
        "      if (x < minX) minX = x; if (x > maxX) maxX = x;\n"
        "      if (y < minY) minY = y; if (y > maxY) maxY = y;\n"
        "      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;\n"
        "      return [x, y, z];\n"
        "    };\n"
        "    if (isBin) {\n"
        "      var nTris = dv.getUint32(80, true);\n"
        "      var off = 84;\n"
        "      for (var i = 0; i < nTris; i++) {\n"
        "        var nx = dv.getFloat32(off, true), ny = dv.getFloat32(off + 4, true), nz = dv.getFloat32(off + 8, true);\n"
        "        var p0 = pushPt(dv.getFloat32(off + 12, true), dv.getFloat32(off + 16, true), dv.getFloat32(off + 20, true));\n"
        "        var p1 = pushPt(dv.getFloat32(off + 24, true), dv.getFloat32(off + 28, true), dv.getFloat32(off + 32, true));\n"
        "        var p2 = pushPt(dv.getFloat32(off + 36, true), dv.getFloat32(off + 40, true), dv.getFloat32(off + 44, true));\n"
        "        off += 50;\n"
        "        var e1x = p1[0] - p0[0], e1y = p1[1] - p0[1], e1z = p1[2] - p0[2];\n"
        "        var e2x = p2[0] - p0[0], e2y = p2[1] - p0[1], e2z = p2[2] - p0[2];\n"
        "        var cx = e1y * e2z - e1z * e2y, cy = e1z * e2x - e1x * e2z, cz = e1x * e2y - e1y * e2x;\n"
        "        tris.push((cx * nx + cy * ny + cz * nz) < 0 ? [p0, p2, p1] : [p0, p1, p2]);\n"
        "      }\n"
        "    } else {\n"
        "      var txt = new TextDecoder(\"utf-8\").decode(u8);\n"
        "      var re = /vertex\\s+([-+\\d.eE]+)\\s+([-+\\d.eE]+)\\s+([-+\\d.eE]+)/g;\n"
        "      var m, cur = [];\n"
        "      while ((m = re.exec(txt)) !== null) {\n"
        "        cur.push(pushPt(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3])));\n"
        "        if (cur.length === 3) { tris.push(cur); cur = []; }\n"
        "      }\n"
        "    }\n"
        "    if (!tris.length) throw new Error(\"No triangles found in STL file.\");\n"
        "    var dec = decimateTriangles(tris, [minX, minY, minZ, maxX, maxY, maxZ], maxTris || 650);\n"
        "    return {\n"
        "      source_stl: fileName || \"custom.stl\",\n"
        "      raw_dims_mm: [r2(maxX - minX), r2(maxY - minY), r2(maxZ - minZ)],\n"
        "      tri_count_raw: tris.length,\n"
        "      tri_count_lod: dec.f.length / 3,\n"
        "      v: dec.v,\n"
        "      f: dec.f\n"
        "    };\n"
        "  }\n"
        "\n"
        "  function extractStlFromZipBuffer(arrayBuffer) {\n"
        "    var u8 = arrayBuffer instanceof Uint8Array ? arrayBuffer : new Uint8Array(arrayBuffer);\n"
        "    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);\n"
        "    var eocd = -1;\n"
        "    for (var p = Math.max(0, u8.length - 65560); p <= u8.length - 22; p++) {\n"
        "      if (dv.getUint32(p, true) === 0x06054b50) { eocd = p; }\n"
        "    }\n"
        "    if (eocd < 0) return Promise.reject(new Error(\"Invalid ZIP archive\"));\n"
        "    var cdOff = dv.getUint32(eocd + 16, true);\n"
        "    var cdEntries = dv.getUint16(eocd + 10, true);\n"
        "    var dec = new TextDecoder(\"utf-8\");\n"
        "    var cur = cdOff;\n"
        "    for (var i = 0; i < cdEntries && cur + 46 <= u8.length; i++) {\n"
        "      if (dv.getUint32(cur, true) !== 0x02014b50) break;\n"
        "      var compMethod = dv.getUint16(cur + 10, true);\n"
        "      var compSize = dv.getUint32(cur + 20, true);\n"
        "      var fnLen = dv.getUint16(cur + 28, true);\n"
        "      var exLen = dv.getUint16(cur + 30, true);\n"
        "      var cmLen = dv.getUint16(cur + 32, true);\n"
        "      var lOff = dv.getUint32(cur + 42, true);\n"
        "      var fn = dec.decode(u8.subarray(cur + 46, cur + 46 + fnLen));\n"
        "      cur += 46 + fnLen + exLen + cmLen;\n"
        "      if (/\\.stl$/i.test(fn)) {\n"
        "        var lFnLen = dv.getUint16(lOff + 26, true);\n"
        "        var lExLen = dv.getUint16(lOff + 28, true);\n"
        "        var dataStart = lOff + 30 + lFnLen + lExLen;\n"
        "        var slice = u8.subarray(dataStart, dataStart + compSize);\n"
        "        if (compMethod === 0) return Promise.resolve({ fileName: fn, buffer: slice.buffer.slice(slice.byteOffset, slice.byteOffset + slice.byteLength) });\n"
        "        if (compMethod === 8 && typeof global.DecompressionStream === \"function\") {\n"
        "          var ds = new global.Blob([slice]).stream().pipeThrough(new global.DecompressionStream(\"deflate-raw\"));\n"
        "          return new global.Response(ds).arrayBuffer().then(function (ab) { return { fileName: fn, buffer: ab }; });\n"
        "        }\n"
        "        return Promise.reject(new Error(\"Unsupported ZIP compression method: \" + compMethod));\n"
        "      }\n"
        "    }\n"
        "    return Promise.reject(new Error(\"No .stl file found inside ZIP (use STL format when downloading)\"));\n"
        "  }\n"
        "\n"
        "  ROOT.Meshes = {\n"
        "    frames: FRAMES,\n"
        "    resolveFrameKey: resolveFrameKey,\n"
        "    parseStlBuffer: parseStlBuffer,\n"
        "    extractStlFromZipBuffer: extractStlFromZipBuffer,\n"
        "    getMeshForSpec: function (spec) {\n"
        "      if (spec && spec.custom_mesh && Array.isArray(spec.custom_mesh.v) && Array.isArray(spec.custom_mesh.f)) {\n"
        "        return spec.custom_mesh;\n"
        "      }\n"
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
