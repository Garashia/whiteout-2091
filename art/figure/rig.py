"""Bones, and the file they travel in.

The game poses a T: joints without turns, arms along X. Figures are modelled with the arms hanging at
an angle, which makes far better shoulders. The angle is put into the inverse bind matrices, so the
mesh stands in a T when the joints say so and nobody else needs to know.
"""
import json
import struct
from pathlib import Path
import numpy as np
from .core import *

ROOT = Path(__file__).resolve().parents[2]
TO = A([[-1, 0, 0], [0, 0, 1], [0, 1, 0.]])          # model millimetres, Z up, facing -Y  ->  game, Y up, facing -Z
FACE = ['Jaw', 'LidL', 'LidR', 'Eyes', 'MouthL', 'MouthR', 'BrowL', 'BrowR']


class Rig:
    """Joints of one body. `at` holds modelled places, `turn` the turn of a joint in the modelled pose."""

    def __init__(self, m, fingers=True):
        self.names, self.parent, self.at, self.turn = [], {}, {}, {}
        self.m = m

        def add(name, parent, p, R=np.eye(3)):
            self.names.append(name); self.parent[name] = parent; self.at[name] = A(p, float); self.turn[name] = R
        j = m['joints']
        for n, p in (('Hips', None), ('Spine', 'Hips'), ('Chest', 'Spine'), ('Neck', 'Chest'), ('Head', 'Neck')):
            add(n, p, j[n])
        for n in [*FACE, 'HairL', 'HairR', 'HairB']:
            add(n, 'Head', j[n])
        for s, sg in (('Left', 1), ('Right', -1)):
            R = rot('y', sg * m['arm'])                      # +X turned down towards -Z
            mir = A([sg, 1, 1])
            add(s + 'Shoulder', 'Chest', j['Shoulder'] * mir)
            add(s + 'UpperArm', s + 'Shoulder', j['UpperArm'] * mir, R)
            d = R @ A([sg, 0, 0.])
            e = self.at[s + 'UpperArm'] + d * m['upper']
            add(s + 'LowerArm', s + 'UpperArm', e, R)
            h = e + d * m['fore']
            add(s + 'Hand', s + 'LowerArm', h, R)
            if fingers:
                for f, (p0, l0, l1) in m['fingers'].items():
                    a = h + R @ (A(p0) * mir)
                    add(s + f + 'A', s + 'Hand', a, R)
                    add(s + f + 'B', s + f + 'A', a + R @ (unit(A(l0[:3])) * mir) * l0[3], R)
        for s, sg in (('Left', 1), ('Right', -1)):
            mir = A([sg, 1, 1])
            for n, p in (('UpperLeg', 'Hips'), ('LowerLeg', s + 'UpperLeg'), ('Foot', s + 'LowerLeg'), ('Toes', s + 'Foot')):
                add(s + n, p, j[n] * mir)
        self.k = {n: i for i, n in enumerate(self.names)}

    def rest(self):
        """Translations in the T, in game metres."""
        out = []
        for n in self.names:
            p = self.parent[n]
            t = self.at[n] - (self.at[p] if p else 0)
            if p:
                t = self.turn[p].T @ t
            out.append(TO @ t / 1000)
        return A(out)

    def inverse(self):
        M = np.tile(np.eye(4), (len(self.names), 1, 1))
        for i, n in enumerate(self.names):
            R = TO @ self.turn[n] @ TO.T
            M[i, :3, :3] = R.T
            M[i, :3, 3] = -R.T @ (TO @ self.at[n] / 1000)
        return M


def pack(part, rig):
    """Vertices as bytes: place 3x16, normal 3x8, uv 2x16, four bytes of paint, four bones."""
    V, N = part.V @ TO.T / 1000, unit(part.N @ TO.T)
    n = len(V)
    names = [b for b in part.W if b in rig.k]
    M = np.stack([part.W[b] for b in names], 1)
    o = np.argsort(-M, 1)[:, :4]
    w = np.take_along_axis(M, o, 1)
    j = A([rig.k[b] for b in names])[o]
    if w.shape[1] < 4:
        w = np.pad(w, ((0, 0), (0, 4 - w.shape[1]))); j = np.pad(j, ((0, 0), (0, 4 - j.shape[1])))
    s = w.sum(1, keepdims=True)
    assert s.min() > .05, 'a point without bones'
    w = np.round(w / s * 255).astype(int)
    w[:, 0] += 255 - w.sum(1)
    j = np.where(w > 0, j, 0)
    span = float(np.abs(V).max())
    uv = np.clip(part.UV, 0, 1)
    row = np.concatenate([np.round(V / span * 32767), np.round(N * 127), np.round(uv * 65535), np.round(np.clip(part.C, 0, 1) * 255), j, w], 1).astype(int)
    row, back = np.unique(row, axis=0, return_inverse=True)
    F = back.reshape(-1)[part.F]
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    return row, F, span


def order(F, n):
    """Triangles in an order the graphics chip's small memory likes (Tipsify, simplified) and points in the order of use."""
    nt = len(F)
    start = np.zeros(n + 1, int)
    np.add.at(start, F.ravel() + 1, 1)
    start = np.cumsum(start)
    tri = np.argsort(F.ravel(), kind='stable') // 3
    live = np.diff(start).copy()
    stamp, done, out, t, cache = np.zeros(n, int), np.zeros(nt, bool), [], 24, 22
    dead, cur, f = [], int(F[0, 0]), 0
    FL, TR, ST = F.tolist(), tri.tolist(), start.tolist()
    stamp, live, done = stamp.tolist(), live.tolist(), done.tolist()
    while f >= 0:
        ring = []
        for k in range(ST[f], ST[f + 1]):
            q = TR[k]
            if done[q]:
                continue
            done[q] = True
            out.append(q)
            for v in FL[q]:
                dead.append(v); ring.append(v); live[v] -= 1
                if t - stamp[v] > cache:
                    stamp[v] = t; t += 1
        best, f = -1, -1
        for v in ring:
            if live[v] > 0:
                p = t - stamp[v] if t - stamp[v] + 2 * live[v] <= cache else 0
                if p > best:
                    best, f = p, v
        while f < 0 and dead:
            v = dead.pop()
            if live[v] > 0:
                f = v
        while f < 0 and cur < n:
            if live[cur] > 0:
                f = cur
            cur += 1
        if cur >= n and f < 0:
            left = [v for v in range(n) if live[v] > 0]
            if not left:
                break
            f = left[0]
    F = F[out]
    first = np.full(n, -1)
    seen, idx = np.unique(F.ravel(), return_index=True)
    o = seen[np.argsort(idx)]
    first[o] = np.arange(len(o))
    return first[F], o


def write(path, figures, extras=None, wishes=None):
    """figures: {name: (Rig, {mesh name: Part}, extras)}. One skin per figure, meshes named `figure_mesh`; `wishes`: {mesh name: what art/pack.mjs should make of it}."""
    views, acc, blob, nodes, meshes, skins, roots = [], [], bytearray(), [], [], [], []

    def put(a, comp, kind, norm=False, target=34962, bounds=False):
        raw = a.tobytes()
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(raw), **({'target': target} if target else {})})
        if target == 34962:
            views[-1]['byteStride'] = a.shape[1] * a.itemsize
        blob.extend(raw + bytes(-len(raw) % 4))
        e = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(a), 'type': kind}
        if norm:
            e['normalized'] = True
        if bounds:
            e['min'], e['max'] = [int(v) for v in a[:, :3].min(0)], [int(v) for v in a[:, :3].max(0)]
        acc.append(e)
        return len(acc) - 1
    pad = lambda a, t: np.concatenate([a, np.zeros((len(a), 1), a.dtype)], 1).astype(t)
    total = [0, 0]
    for fig, (rig, parts, ex) in figures.items():
        base = len(nodes)
        for n, t in zip(rig.names, rig.rest()):
            nodes.append({'name': n, 'translation': [round(float(v), 5) for v in t]})
        for n in rig.names:
            if rig.parent[n]:
                nodes[base + rig.k[rig.parent[n]]].setdefault('children', []).append(base + rig.k[n])
        inv = rig.inverse().transpose(0, 2, 1).reshape(-1, 16).astype(np.float32)
        skins.append({'name': fig, 'joints': list(range(base, base + len(rig.names))), 'skeleton': base, 'inverseBindMatrices': put(inv, 5126, 'MAT4', target=None)})
        kids = [base]
        for name, part in parts.items():
            row, F, span = pack(part, rig)
            F, o = order(F, len(row))
            row = row[o]
            n = len(row)
            assert n < 65536
            at = {'POSITION': put(pad(row[:, :3], np.int16), 5122, 'VEC3', True, bounds=True), 'NORMAL': put(pad(row[:, 3:6], np.int8), 5120, 'VEC3', True),
                  'TEXCOORD_0': put(row[:, 6:8].astype(np.uint16), 5123, 'VEC2', True), 'COLOR_0': put(row[:, 8:12].astype(np.uint8), 5121, 'VEC4', True),
                  'JOINTS_0': put(row[:, 12:16].astype(np.uint8), 5121, 'VEC4'), 'WEIGHTS_0': put(row[:, 16:20].astype(np.uint8), 5121, 'VEC4', True)}
            meshes.append({'name': f'{fig}_{name}', 'extras': {'span': span, **((wishes or {}).get(name) or {})}, 'primitives': [{'attributes': at, 'material': 0, 'indices': put(F.astype(np.uint16).reshape(-1, 1), 5123, 'SCALAR', target=34963)}]})
            nodes.append({'name': f'{fig}_{name}', 'mesh': len(meshes) - 1, 'skin': len(skins) - 1})
            kids.append(len(nodes) - 1)
            total[0] += n; total[1] += len(F)
        nodes.append({'name': 'figure_' + fig, 'children': kids, 'extras': ex or {}})
        roots.append(len(nodes) - 1)
    doc = {'asset': {'version': '2.0', 'generator': 'whiteout-2091 art/figure', 'extras': extras or {}}, 'scene': 0, 'scenes': [{'nodes': roots}], 'nodes': nodes, 'meshes': meshes, 'skins': skins,
           'materials': [{'name': 'figure', 'doubleSided': True}], 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}],
           'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization']}
    text = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode()
    text += b' ' * (-len(text) % 4)
    Path(path).write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28 + len(text) + len(blob), len(text), b'JSON') + text + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
    print(f'{Path(path).name}: {total[0]} points, {total[1]} triangles, {Path(path).stat().st_size / 1024:.0f} KB')
