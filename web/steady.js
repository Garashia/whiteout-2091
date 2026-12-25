// What keeps the picture still while the visitor moves, above all on phones.

/** Textures declared without a precision are read at 16 bits by phone GPUs. That is too
    coarse for depth: reflections, contact shade and sun shadows boil. Ask for 32 bits. */
export function sharpSamplers(renderer) {
  const gl = renderer.getContext(), source = gl.shaderSource.bind(gl);
  gl.shaderSource = (shader, text) => source(shader, text.replace('precision highp int;', 'precision highp int;\nprecision highp sampler2D;\nprecision highp samplerCube;\nprecision highp sampler2DArray;'));
}

/** One bad or blinding pixel would spread through bloom and reflections into whole blocks. */
export function saneLight(T) {
  const part = c => `outgoingLight.${c} >= 0. ? min(outgoingLight.${c}, 9.) : 0.`;
  T.ShaderChunk.opaque_fragment = T.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight,', `outgoingLight = vec3(${['r', 'g', 'b'].map(part).join()});\ngl_FragColor = vec4( outgoingLight,`);
}

/** Averages the picture over the last frames. Every pixel is followed back to where its
    surface was drawn before, so thin edges stop crawling and nothing smears: a colour
    the neighbourhood does not hold any more is dropped. The projection is not shaken,
    hence a still view stays perfectly still. Snowflakes and the visitor, marked in the
    alpha channel, are always taken fresh. */
export function createSteadyPicture(T) {
  const pair = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, {type: T.HalfFloatType, depthBuffer: false}));
  const scene = new T.Scene(), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {img: {value: null}, old: {value: null}, depth: {value: null}, back: {value: new T.Matrix4()}, px: {value: new T.Vector2()}, fresh: {value: true}, plain: {value: false}};
  let now = 0, empty = true;
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      varying vec2 v; uniform sampler2D img, old, depth; uniform mat4 back; uniform vec2 px; uniform bool fresh, plain;
      // Compressed light, so that a lamp does not outweigh the wall around it.
      vec3 tap(sampler2D map, vec2 p){
        vec3 c = texture2D(map, p).rgb;
        c = vec3(c.r >= 0. ? min(c.r, 16.) : 0., c.g >= 0. ? min(c.g, 16.) : 0., c.b >= 0. ? min(c.b, 16.) : 0.);
        return c / (1. + max(c.r, max(c.g, c.b)));
      }
      // Catmull-Rom in five taps: a plain bilinear read would soften the picture a little more each frame.
      vec3 sharp(vec2 p){
        vec2 at = p / px, c = floor(at - .5) + .5, f = at - c;
        vec2 w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f);
        vec2 w = w1 + w2, m = (c + w2 / w) * px, a = (c - 1.) * px, b = (c + 2.) * px;
        vec4 s = vec4(tap(old, m), 1.) * w.x * w.y + vec4(tap(old, vec2(a.x, m.y)), 1.) * w0.x * w.y + vec4(tap(old, vec2(b.x, m.y)), 1.) * w3.x * w.y
          + vec4(tap(old, vec2(m.x, a.y)), 1.) * w.x * w0.y + vec4(tap(old, vec2(m.x, b.y)), 1.) * w.x * w3.y;
        return max(s.rgb / s.a, 0.);
      }
      void main(){
        float tag = texture2D(img, v).a;
        vec3 c = tap(img, v), low = c, high = c, mean = c, square = c * c;
        vec2 front = v; float near = texture2D(depth, v).x;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          // The plain picture looks at the four closest neighbours only.
          bool corner = x != 0 && y != 0;
          if (x == 0 && y == 0 || plain && corner) continue;
          vec2 p = v + vec2(float(x), float(y)) * px; vec3 t = tap(img, p);
          low = min(low, t); high = max(high, t); mean += t; square += t * t;
          // An edge moves with whatever stands in front.
          if (corner || plain) { float d = texture2D(depth, p).x; if (d < near) { near = d; front = p; } }
        }
        vec4 was = back * vec4(vec3(front, near) * 2. - 1., 1.);
        vec2 from = v + (was.xy / was.w * .5 + .5 - front);
        float share = 1.;
        if (!fresh && tag > .95 && was.w > 0. && from == clamp(from, px, 1. - px)) {
          float n = plain ? 5. : 9.; mean /= n; vec3 spread = sqrt(max(square / n - mean * mean, 0.)) * 1.4 + .002;
          vec3 kept = clamp(sharp(from), max(low, mean - spread), min(high, mean + spread));
          share = mix(.08, .14, smoothstep(2., 40., length((from - v) / px)));
          c = mix(kept, c, share);
        }
        gl_FragColor = vec4(c / max(.04, 1. - max(c.r, max(c.g, c.b))), min(1., tag * 1.25));
      }`
  }));
  quad.frustumCulled = false; scene.add(quad);
  return {
    get output() { return pair[now]; },
    get texture() { return pair[now].texture; },
    get ready() { return !empty; },
    reset() { empty = true; },
    resize(w, h) { if (pair[0].width !== w || pair[0].height !== h) { for (const p of pair) p.setSize(w, h); uniforms.px.value.set(1 / w, 1 / h); empty = true; } },
    /** `back` leads from this frame's clip space to that of the frame before. */
    render(renderer, target, back, plain) {
      uniforms.plain.value = plain;
      uniforms.old.value = pair[now].texture; now = 1 - now;
      uniforms.img.value = target.texture; uniforms.depth.value = target.depthTexture;
      uniforms.back.value.copy(back); uniforms.fresh.value = empty; empty = false;
      renderer.setRenderTarget(pair[now]); renderer.render(scene, flat);
    }
  };
}

/** Runs `update` in even steps that add up to exactly the time since the last picture. A
    fixed 1/60 s step gives some frames none and others two, which shows as a stutter. */
export class FrameLoop {
  constructor(update, draw, longest = 1 / 60) { Object.assign(this, {update, draw, longest, last: null}); this.tick = this.tick.bind(this); }
  start() { this.last = null; requestAnimationFrame(this.tick); }
  tick(stamp) {
    requestAnimationFrame(this.tick);
    const time = Math.min(.1, Math.max(0, (stamp - (this.last ?? stamp)) / 1000)); this.last = stamp;
    const steps = Math.ceil(time / this.longest - .02);
    for (let k = 0; k < steps; k++) this.update(time / steps);
    this.draw();
  }
}
