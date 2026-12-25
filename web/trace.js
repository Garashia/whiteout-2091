// Reflections from the previous frame, shared by wet streets and polished floors.
// city.js fills these uniforms once per frame.
export const picture = {
  uPrev: {value: null}, uPrevDepth: {value: null}, uPrevVP: {value: null}, trace: {value: false}
};

export const traceGLSL = `
  uniform sampler2D uPrev, uPrevDepth;
  uniform mat4 uPrevVP;
  uniform bool trace;
  float traceNoise(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
  float linearDepth(float z){ return .2 * 7000. / (7000. - z * (7000. - .2)); }
  // Colour of the first surface along the ray, and how far to trust it.
  vec4 tracePicture(vec3 from, vec3 d, float rough){
    if (!trace) return vec4(0.);
    // The dither stands still, and so does the picture of a visitor who stands still.
    float jitter = traceNoise(gl_FragCoord.xy), t = .35;
    for (int i = 0; i < 26; i++) {
      float stride = .22 + t * .19;
      t += stride * (i == 0 ? .3 + jitter : 1.);
      vec4 c = uPrevVP * vec4(from + d * t, 1.);
      if (c.w <= 0.) break;
      vec3 s = c.xyz / c.w * .5 + .5;
      if (s.x < .002 || s.x > .998 || s.y < .002 || s.y > .998) break;
      float gap = linearDepth(texture2D(uPrevDepth, s.xy).x), own = linearDepth(s.z);
      if (own > gap + .02 && own < gap + stride * 1.6 + .6) {
        float lo = t - stride, hi = t;
        for (int k = 0; k < 4; k++) {
          float m = (lo + hi) * .5; vec4 q = uPrevVP * vec4(from + d * m, 1.); vec3 w = q.xyz / q.w * .5 + .5;
          if (linearDepth(w.z) > linearDepth(texture2D(uPrevDepth, w.xy).x)) { hi = m; s = w; } else lo = m;
        }
        vec2 spread = vec2(.0012, .0045) * rough * (1. + hi * .05);
        vec3 seen = vec3(0.);
        // A pixel that is not a number would feed on itself from picture to picture; it fails the comparison and is left out.
        for (int k = -1; k <= 1; k++) { vec3 c = texture2D(uPrev, clamp(s.xy + spread * float(k), .002, .998)).rgb; if (c.r + c.g + c.b < 1e5) seen += min(c, vec3(6.)); }
        vec2 rim = smoothstep(vec2(0.), vec2(.07), s.xy) * smoothstep(vec2(0.), vec2(.07), 1. - s.xy);
        return vec4(seen / 3., rim.x * rim.y);
      }
    }
    return vec4(0.);
  }`;
