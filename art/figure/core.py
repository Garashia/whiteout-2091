"""Small tools shared by the figure workshop. Lengths are millimetres, Z up, the figure faces -Y, its left hand is at +X."""
import numpy as np
import scipy.sparse as sp
import scipy.sparse.linalg as spla
from scipy.interpolate import CubicSpline, PchipInterpolator

A = np.array


def smoothstep(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return np.asarray(a) + (np.asarray(b) - np.asarray(a)) * t


def unit(v, axis=-1):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=axis, keepdims=True), 1e-12)


def curve(xs, ys, x=None):
    f = PchipInterpolator(xs, ys, extrapolate=True)
    g = lambda q: f(np.clip(q, xs[0], xs[-1]))
    return g if x is None else g(x)


def bell(x, c, w, p=2.0):
    return np.exp(-np.abs((np.asarray(x) - c) / w) ** p)


def chord(P, power=.5, closed=False):
    P = np.asarray(P, float)
    Q = np.vstack([P, P[:1]]) if closed else P
    d = np.linalg.norm(np.diff(Q, axis=0), axis=1) ** power
    return np.concatenate([[0], np.cumsum(np.maximum(d, 1e-9))])


def spline(P, n, closed=False, power=.5):
    P = np.asarray(P, float)
    t = chord(P, power, closed)
    if closed:
        return CubicSpline(t, np.vstack([P, P[:1]]), axis=0, bc_type='periodic')(np.linspace(0, t[-1], n, endpoint=False))
    if len(P) == 2:
        return lerp(P[0], P[1], np.linspace(0, 1, n)[:, None])
    return CubicSpline(t, P, axis=0, bc_type='natural')(np.linspace(0, t[-1], n))


def resample(P, n):
    P = np.asarray(P, float)
    t = chord(P, 1.0)
    q = np.linspace(0, t[-1], n)
    return np.stack([np.interp(q, t, P[:, k]) for k in range(P.shape[1])], -1)


def rot(axis, deg):
    a = np.radians(deg)
    c, s = np.cos(a), np.sin(a)
    if isinstance(axis, str):
        return {'x': A([[1, 0, 0], [0, c, -s], [0, s, c]]), 'y': A([[c, 0, s], [0, 1, 0], [-s, 0, c]]), 'z': A([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[axis]
    x, y, z = unit(axis)
    K = A([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + s * K + (1 - c) * K @ K


def frames(P, up):
    """Tangent, side and up along a line, turned as little as possible. `up` is one vector or one per point."""
    T = unit(np.gradient(np.asarray(P, float), axis=0))
    U = np.broadcast_to(np.asarray(up, float), P.shape)
    S = unit(np.cross(T, U))
    for k in range(1, len(S)):
        if S[k] @ S[k - 1] < 0:
            S[k] = -S[k]
    return T, S, np.cross(S, T)


class Harmonic:
    """Spreads displacements given at some points of a wrapped grid softly over the rest (after akane-character-3d, by the same author)."""

    def __init__(self, nr, nc, fixed, screen=.01):
        self.shape = nr, nc
        i = np.arange(nr * nc).reshape(nr, nc)
        a = np.concatenate([i[:-1].ravel(), i.ravel()])
        b = np.concatenate([i[1:].ravel(), np.roll(i, -1, 1).ravel()])
        W = sp.csr_matrix((np.ones(2 * len(a)), (np.r_[a, b], np.r_[b, a])), (nr * nc,) * 2)
        L = (sp.diags(np.asarray(W.sum(1)).ravel() * (1 + screen)) - W).tocsr()
        self.fixed = np.asarray(fixed).ravel()
        self.free = ~self.fixed
        self.lu = spla.splu(L[self.free][:, self.free].tocsc())
        self.B = L[self.free][:, self.fixed]

    def solve(self, d):
        d = np.asarray(d, float).reshape(self.shape[0] * self.shape[1], -1).copy()
        d[self.free] = self.lu.solve(-(self.B @ d[self.fixed]))
        return d.reshape(self.shape + (-1,))


def quads(nr, nc, wrap=False, mask=None, flip=False):
    i = np.arange(nr * nc).reshape(nr, nc)
    j = np.roll(i, -1, 1) if wrap else i[:, 1:]
    i = i if wrap else i[:, :-1]
    Q = np.stack([i[:-1], j[:-1], j[1:], i[1:]], -1)
    if mask is not None:
        Q = Q[np.asarray(mask)[:, :Q.shape[1]]]
    Q = Q.reshape(-1, 4)
    return Q[:, ::-1] if flip else Q


def tris(Q):
    Q = np.asarray(Q, int)
    return Q if Q.shape[1] == 3 else Q[:, [0, 1, 2, 0, 2, 3]].reshape(-1, 3)


def normals(V, F):
    F = tris(F)
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    N = np.zeros_like(V)
    for k in range(3):
        np.add.at(N, F[:, k], n)
    return unit(N)


def srgb(h):
    if not isinstance(h, str):
        return np.asarray(h, float)
    return A([int(h[k:k + 2], 16) for k in (1, 3, 5)]) / 255


class Part:
    """A piece of a figure: points, faces and what the shader and the skeleton need to know about them."""
    FIELDS = dict(N=3, UV=2, C=4)

    def __init__(self, V, F, N=None, UV=None, C=None, W=None):
        self.V = np.asarray(V, float).reshape(-1, 3)
        self.F = tris(F)
        n = len(self.V)
        self.N = normals(self.V, self.F) if N is None else np.asarray(N, float).reshape(-1, 3)
        self.UV = np.zeros((n, 2)) if UV is None else np.asarray(UV, float).reshape(-1, 2)
        self.C = np.tile([0, 1, 0, 0.], (n, 1)) if C is None else np.broadcast_to(np.asarray(C, float), (n, 4)).copy()
        self.W = W if W is not None else {}

    def __len__(self):
        return len(self.V)

    @staticmethod
    def join(parts):
        parts = [p for p in parts if p is not None and len(p)]
        o = np.cumsum([0] + [len(p) for p in parts])
        names = sorted({b for p in parts for b in p.W})
        W = {b: np.concatenate([np.broadcast_to(p.W.get(b, 0.), (len(p),)) for p in parts]) for b in names}
        return Part(np.concatenate([p.V for p in parts]), np.concatenate([p.F + k for p, k in zip(parts, o)]), np.concatenate([p.N for p in parts]),
                    np.concatenate([p.UV for p in parts]), np.concatenate([p.C for p in parts]), W)
