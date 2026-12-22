// The A17's shell is opaque. Trace a short ray from each glass fragment
// through one continuous virtual saloon in model space. Doors, windows and
// windscreens share a material with the route blinds in art/tram.py.
function cabinAtlas(T) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d');
  const ink = '#192939', silver = '#c6d6d7', cream = '#ead9b5', gold = '#ffac25';
  // Each row holds half a carriage wall and one transverse cab plane.
  // Draw in metres, with the low floor at y=.50 and ceiling at y=2.80.
  function start(row, transverse = false) {
    c.resetTransform();
    c.beginPath();
    c.rect(transverse ? 768 : 0, row * 256, transverse ? 256 : 768, 256);
    c.save();
    c.clip();
    c.translate(transverse ? 768 : 0, (row + 1) * 256);
    c.scale(transverse ? 256 / 2.54 : 768 / 5.7, -256 / 2.3);
    c.translate(transverse ? 1.27 : 0, -.5);
  }
  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function fade(y, h, ...shades) {
    const g = c.createLinearGradient(0, y, 0, y + h);
    shades.forEach((color, i) => g.addColorStop(i / (shades.length - 1), color));
    return g;
  }
  function line(points, width, color) {
    c.lineJoin = 'round';
    c.lineWidth = width;
    c.strokeStyle = color;
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.stroke();
  }
  function pole(x, y, h) {
    rect(x - .022, y, .044, h, '#85401b');
    rect(x - .019, y, .031, h, gold);
    rect(x - .01, y, .009, h, '#fff5cd');
    for (const v of [y, y + h - .05]) rect(x - .026, v, .052, .05, silver);
  }
  // Far wall. Window reveals and the two sliding door leaves share the
  // opening positions of the exterior mesh.
  start(0);
  rect(0, .5, 5.7, 2.3, fade(.5, 2.3, '#475461', cream, '#f7ebcf', '#ab9f8c'));
  for (const [x, w, bottom, top] of [
    [.45, 1.17, 1.376, 2.555], [1.74, 1.167, 1.376, 2.298],
    [4.53, 1.117, 1.376, 2.555], [3.085, .521, .806, 2.458], [3.831, .521, .806, 2.458]
  ]) {
    const door = bottom < 1;
    if (door) {
      rect(x - .1, .5, .746, 2.14, ink);
      rect(x - .079, .54, .696, 2.08, fade(.54, 2.08, '#869a9f', '#efeada', silver));
    }
    rect(x - .028, bottom - .028, w + .056, top - bottom + .056, ink);
    rect(x, bottom, w, top - bottom, fade(bottom, top - bottom, '#102139', '#33506a', '#0c253e'));
    for (let j = 0; j < 4; j++) {
      const u = x + .049 + j * w * .224;
      const v = bottom + (.32 + .1 * (j % 2)) * (top - bottom);
      rect(u, v, w * .19, .037, j % 3 ? '#345369' : '#445369');
    }
    rect(x + .022, bottom + .047, .014, top - bottom - .095, '#8aafce');
    rect(x + .045, bottom + .019, w - .088, .012, '#617d96');
    if (door) rect(x, 1.18, w, .055, gold);
    else if (top > 2.4) rect(x, 2.306, w, .036, ink);
  }
  rect(0, 2.65, 5.7, .052, '#544742');
  rect(.01, .5, .338, 2.142, ink);
  for (let i = 0; i < 5; i++) rect(.058 * i, .5, .019, 2.14, '#657080');
  for (const x of [1.75, 3.19]) {
    rect(x, 2.348, 1.114, .255, '#162435');
    rect(x + .053, 2.448, 1.01, .018, '#4dffdc');
    for (let i = 0; i < 8; i++) {
      rect(x + .078 + i * .13, 2.421, .041, .062, i === 2 ? '#ff9a31' : '#bff3ee');
      rect(x + .051 + i * .13, 2.512, .095, .041, '#cbe6e5');
    }
  }
  c.restore();

  // Separate seat backs and front fascias. The horizontal cushions are
  // sampled between the two planes, not painted onto a wall.
  const benches = [[.48, 5], [4.597, 2]];
  for (const row of [1, 2]) {
    start(row);
    for (const [left, seats] of benches) {
      for (let k = 0; k < seats; k++) {
        const x = left + k * .47;
        if (row === 1) {
          rect(x, .5, .47, .935, '#273850');
          rect(x + .02, .935, .43, .5, fade(.935, .5, '#4e1934', '#a34456', '#c66a62'));
          for (let i = 0; i < 6; i++) rect(x + .051 + i * .068, .99, .015, .394, '#8c364d');
          rect(x + .007, 1.388, .456, .076, cream);
        } else {
          rect(x, .53, .47, .36, fade(.53, .36, '#172337', '#75818a', '#333748'));
          rect(x + .011, .841, .459, .119, fade(.841, .119, '#57213b', '#b05059'));
          for (let i = 0; i < 4; i++) rect(x + .107, .638 + .035 * i, .252, .015, '#15273c');
        }
      }
    }
    c.restore();
  }
  start(2);
  rect(.31, 2.515, 5.39, .04, '#7c7369');
  rect(.31, 2.527, 5.39, .016, '#faf3df');
  for (const x of [.41, 1.665, 2.92, 4.523, 5.599]) {
    pole(x, .5, 2.285);
    rect(x - .043, 1.41, .086, .15, ink);
    rect(x - .034, 1.468, .068, .058, '#ff5441');
    rect(x - .022, 1.538, .044, .011, '#efffd4');
    rect(x - .023, 1.436, .046, .011, silver);
  }
  for (const x of [.605, 1.003, 1.403, 1.915, 2.308, 2.701, 3.271, 3.719, 4.167, 4.767, 5.188, 5.449]) {
    const y = x > 3 && x < 4.45 ? 2.26 : 2.164;
    rect(x - .02, y, .04, 2.53 - y, '#583b2b');
    rect(x - .03, y, .06, .052, silver);
    rect(x - .03, 2.5, .06, .065, '#392b28');
    const loop = [[x, y], [x - .085, y - .135], [x + .085, y - .135], [x, y]];
    line(loop, .041, '#866f57');
    line(loop, .026, '#fff8d4');
  }
  c.restore();

  // Floor and ceiling occupy the lower and upper halves of one row.
  start(3);
  rect(0, .5, 5.7, 1.15, fade(.5, 1.15, '#9fa8a4', '#68777d', '#445361'));
  for (let i = 0; i < 23; i++) rect(i / 4, .5, .007, 1.15, '#53626a');
  for (let i = 0; i < 7; i++) {
    rect(3.013, 1.28 + i * .052, 1.405, .019, i < 5 ? '#273749' : gold);
  }
  rect(0, 1.65, 5.7, 1.15, fade(1.65, 1.15, '#a89b88', '#ffeecc', '#ae9378'));
  for (let i = 0; i < 5; i++) {
    const x = i * 1.14;
    rect(x + .04, 2.195, 1.07, .231, '#826e55');
    rect(x + .065, 2.217, 1.018, .187, '#ffffe8');
    for (let j = 0; j < 14; j++) rect(x + .101 + j * .067, 1.654, .027, .151, '#5b5553');
    rect(x, 1.65, .018, 1.15, '#968a78');
  }
  c.restore();

  // Bulkheads and the driver's cab, viewed from either end.
  for (const row of [0, 1]) {
    start(row, true);
    rect(-1.27, .5, 2.54, 2.3, fade(.5, 2.3, '#27364a', '#bfb19a', '#ffdfae'));
    rect(-.449, .5, .898, 2.018, '#415468');
    rect(-.349, 1.246, .698, 1.136, row ? '#172d3b' : '#507381');
    for (const s of [-1, 1]) {
      pole(.494 * s, .525, 2.148);
      rect(.83 * s - .237, 1.464, .474, .654, '#143346');
      rect(.83 * s - .202, 1.493, .404, .593, s > 0 ? '#117875' : '#8a4246');
      for (let j = 0; j < 6; j++) rect(.83 * s - .17, 1.55 + .071 * j, .271, .017, silver);
    }
    rect(-.39, 2.54, .78, .147, '#fff9cc');
    c.restore();
  }
  start(2, true);
  rect(-.287, .5, .574, 1.18, ink);
  rect(-.242, 1.28, .484, .335, '#304856');
  rect(-.156, 1.65, .312, .241, '#192838');
  rect(-.136, 1.763, .272, .12, '#344657');
  c.restore();
  start(3, true);
  rect(-1.26, .5, 2.52, .803, ink);
  for (let k = 0; k < 3; k++) {
    const x = (k - 1) * .455;
    rect(x - .22, 1.26, .434, .201, '#394d5b');
    rect(x - .172, 1.328, .34, .085, '#132635');
    for (let i = 0; i < 7; i++) rect(x - .152 + .044 * i, 1.344, .029, .022, i < 3 ? '#78ffdb' : gold);
  }
  c.restore();
  const texture = new T.CanvasTexture(canvas);
  texture.flipY = false;
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 2;
  return texture;
}

const varyings = `
  varying vec4 tramWindow;
  varying vec3 tramRay;
`;

const cabinShader = `
  uniform sampler2D tramCabin;

  // A half-car wall and a cross-section share each 256px atlas row.
  vec4 tramLayer(vec2 p, float row, bool crossSection) {
    vec2 uv = clamp(p, 0., 1.);
    vec2 region = crossSection ? vec2(768., 255.) : vec2(0., 767.);
    vec2 pixel = vec2(region.x + uv.x * region.y, row * 256. + (1. - uv.y) * 255.);
    return texture2D(tramCabin, (pixel + .5) / 1024.);
  }

  vec3 tramComposite(vec3 bg, vec4 fg) {
    return mix(bg, fg.rgb, fg.a);
  }

  // Intersect the planes in far-to-near order. Entering through a door
  // does not restart the texture, and every pane sees the same handrails.
  vec3 tramSide(vec3 bg, vec3 p, vec3 d, float side, float limit) {
    vec2 t = (side * vec2(1.082, .701) - p.z) / d.z;
    vec4 back = vec4(0.);
    vec4 front = vec4(0.);
    if (t.x > 0. && t.x < limit) {
      vec3 q = p + t.x * d;
      back = tramLayer(vec2(abs(q.x)/5.7,(q.y-.5)/2.3), 1., false);
    }
    if (t.y > 0. && t.y < limit) {
      vec3 q = p + t.y * d;
      front = tramLayer(vec2(abs(q.x)/5.7,(q.y-.5)/2.3), 2., false);
    }
    bool nearSide = side*p.z > 0.;
    bg = tramComposite(bg, nearSide ? front : back);
    float cushion = (.96 - p.y) / d.y;
    vec3 q = p + cushion * d;
    float x = abs(q.x);
    bool bench = (x > .48 && x < 2.83) || (x > 4.597 && x < 5.537);
    if (cushion > 0. && cushion < limit && bench && side*q.z > .701 && side*q.z < 1.082) {
      float seam = fract((x - (x < 3. ? .48 : 4.597)) / .47);
      float shade = smoothstep(.0,.05,min(seam,1.-seam)) * (1.36-.57*abs(q.z));
      bg = vec3(.43,.072,.093) * (.4 + .6 * shade);
    }
    if (nearSide) back.rgb *= .61;
    bg = tramComposite(bg, nearSide ? back : front);
    return bg;
  }

  vec3 tramInterior(vec3 p, vec3 d) {
    bool cab = abs(p.x) > 5.72;
    if (cab && p.x < 0.) { p.x = -p.x; d.x = -d.x; }
    vec3 lo = vec3(cab ? 5.7 : -5.7, .5, -1.272);
    vec3 hi = vec3(cab ? 7.05 : 5.7, 2.8, 1.272);
    vec3 direction = step(vec3(0.), d);
    d = mix(vec3(-1.), vec3(1.), direction) * max(abs(d), vec3(.0001));
    vec3 ends = (mix(lo,hi,direction)-p)/d;
    float limit = min(min(ends.x,ends.y),ends.z);
    vec3 q = p + limit*d;
    vec3 color;
    if (limit == ends.x) {
      color = tramLayer(vec2(q.z/2.54+.5,(q.y-.5)/2.3),cab?1.:0.,true).rgb;
    } else if (limit == ends.y) {
      vec2 ceiling = vec2(min(abs(q.x)/5.7,.99), .5*(direction.y + abs(q.z)/1.272));
      color = tramLayer(ceiling, 3., false).rgb;
      if (d.y>0. && color.b>.76) color *= 1.84;
    } else if (cab) {
      color = vec3(.034,.078,.12) + vec3(.032,.07,.114)*smoothstep(1.,2.5,q.y);
    } else {
      color = tramLayer(vec2(abs(q.x)/5.7,(q.y-.5)/2.3),0.,false).rgb;
    }
    color *= .78+.22*smoothstep(.5,1.0,q.y);
    if (cab) {
      for (int i=0; i<2; ++i) {
        float layer = d.x < 0. ? float(i) : 1.-float(i);
        float t = (6.026 + .641 * layer - p.x) / d.x;
        if (t>0. && t<limit) {
          vec3 hit = p + t*d;
          color = tramComposite(color, tramLayer(vec2(hit.z/2.54+.5,(hit.y-.5)/2.3),2.+layer,true));
        }
      }
      return color * .69;
    }
    float side = sign(p.z);
    color = tramSide(color,p,d,-side,limit);
    return tramSide(color,p,d,side,limit);
  }
`;

export function installTramInterior(T, car) {
  // The clones share this material, atlas and program. All per-vehicle
  // transforms come from Three, including pitch and roll on sloping track.
  let atlas;
  car.traverse(mesh => {
    const mat = mesh.material;
    if (mat?.name !== 'A17 · Cabin' || !mat.map) return;
    atlas ??= cabinAtlas(T);
    mat.onBeforeCompile = shader => {
      shader.uniforms.tramCabin = {value: atlas};
      shader.vertexShader = varyings + shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        tramWindow = vec4(position, uv.y);
        // Row-vector multiply by inverse-transpose yields the inverse transform.
        tramRay = (isOrthographic ? vec3(0.,0.,-1.) : mvPosition.xyz) * normalMatrix;
      `);
      shader.fragmentShader = varyings + cabinShader + shader.fragmentShader.replace('#include <opaque_fragment>', `
        // Glass occupies rows 4..251 in the original 1024px GLB atlas.
        // Destination blinds at rows 263..376 retain their baked emitters.
        if (tramWindow.w < .25) {
          vec3 cabin = tramInterior(tramWindow.xyz, normalize(tramRay));
          vec3 eye = normalize(vViewPosition);
          vec3 env = reflect(-eye, normal) * mat3(viewMatrix);
          vec2 sky = vec2(.75 + .23 * env.x, .127 - .105 * env.y);
          vec3 reflection = texture2D(map, sky).rgb * 1.62 + vec3(.018,.042,.075);
          float glancing = pow(1.-clamp(dot(eye,normal),0.,1.),3.);
          float tint = abs(tramWindow.x) > 5.72 ? .32 : .23;
          outgoingLight = mix(cabin * vec3(.91,.96,.98), reflection, tint+.62*glancing);
        }
        #include <opaque_fragment>
      `);
    };
    mat.customProgramCacheKey = () => 'a17-interior';
    mat.needsUpdate = true;
  });
}
