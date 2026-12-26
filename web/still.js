// Nearly everything in the city stands where it was put, and most of it is out of sight at any
// moment. three.js walks the whole tree and composes every matrix again for every picture. Here a
// hidden branch is not walked at all, and a matrix is only composed for what has moved, turned,
// grown or been hung somewhere else since last time, and for whatever hangs from it.
// (getWorldPosition and its kind still work on hidden things: they bring their own line up to date.)
export function keepStill(T) {
  const P = T.Object3D.prototype;
  if ('composedFrom' in P) return; // once is enough
  const compose = P.updateMatrix;
  P.composedFrom = null;
  P.updateMatrix = function () {
    compose.call(this);
    const p = this.position, q = this.quaternion, s = this.scale, c = this.composedFrom ?? (this.composedFrom = new Float64Array(10));
    c[0] = p.x; c[1] = p.y; c[2] = p.z; c[3] = q.x; c[4] = q.y; c[5] = q.z; c[6] = q.w; c[7] = s.x; c[8] = s.y; c[9] = s.z;
  };
  P.updateMatrixWorld = function (force) {
    // A branch moved while hidden is remembered, and caught up when it is shown.
    if (!this.visible && this.parent !== null) { if (force) this.matrixWorldNeedsUpdate = true; return; }
    if (this.matrixAutoUpdate) {
      const p = this.position, q = this.quaternion, s = this.scale, c = this.composedFrom;
      if (!c || c[0] !== p.x || c[1] !== p.y || c[2] !== p.z || c[3] !== q.x || c[4] !== q.y || c[5] !== q.z || c[6] !== q.w || c[7] !== s.x || c[8] !== s.y || c[9] !== s.z) this.updateMatrix();
    }
    if (this.matrixWorldNeedsUpdate || force || this.hungFrom !== this.parent) {
      if (this.matrixWorldAutoUpdate === true) {
        if (this.parent === null) this.matrixWorld.copy(this.matrix); else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
      }
      this.matrixWorldNeedsUpdate = false; this.hungFrom = this.parent; force = true;
    }
    const children = this.children;
    for (let i = 0, n = children.length; i < n; i++) { const child = children[i]; if (child.matrixWorldAutoUpdate === true || force === true) child.updateMatrixWorld(force); }
  };
}
