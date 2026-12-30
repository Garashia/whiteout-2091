// Metre-scale, stationary accumulation. The street, the courier and the trail
// have different time scales but all stop when the simulation pauses.
const PRINTS = 12;

// Snow on the visitor: how much lies there, the damp it leaves, and whether it is melting now.
// The figure and its clothes (avatar.js, cloth.js) share these.
export const figure = {lying: {value: 0}, wet: {value: 0}, melt: {value: 0}};
/** GLSL. `rest` is a point in the figure's own metres, `up` how far the surface there faces the sky.
 * Snow gathers in soft drifts on the crown and shoulders, never as separate specks; indoors it thins
 * from the edges, turns to slush and leaves the cloth damp for a while. */
export const FIGURE_SNOW = `
  uniform float snowLying, snowWet, snowMelt;
  float snowHash(vec3 p) { p = fract(p * .3183099 + .1) * 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float snowNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(snowHash(i), snowHash(i + vec3(1,0,0)), f.x), mix(snowHash(i + vec3(0,1,0)), snowHash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(snowHash(i + vec3(0,0,1)), snowHash(i + vec3(1,0,1)), f.x), mix(snowHash(i + vec3(0,1,1)), snowHash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  vec3 figureSnow(vec3 colour, vec3 rest, float up, float night) {
    float near = 1. - smoothstep(.0018, .005, length(fwidth(rest)));
    float rests = smoothstep(.40, .93, up) * smoothstep(1.21, 1.29, rest.y);
    if (rests <= 0. || snowLying + snowWet <= .001) return colour;
    float lumps = snowNoise(rest * 31.) * .68 + snowNoise(rest * 83.) * .32;
    float depth = rests * (.34 + 1.34 * lumps);
    // Where it has been, the cloth stays a shade darker for a while.
    colour *= 1. - .18 * snowWet * smoothstep(.35, .80, depth);
    float need = mix(1.12, .34, snowLying);
    float drift = smoothstep(need - .10, need + .16, depth);
    float cover = max(drift, rests * .30 * smoothstep(0., .6, snowLying)) * smoothstep(0., .05, snowLying);
    float thick = smoothstep(need, need + .55, depth), grain = snowNoise(rest * 430.);
    // Small mounds, lit from above and blue in their own shade.
    float mound = snowNoise(rest * 62.) - snowNoise((rest + vec3(0., .007, 0.)) * 62.);
    vec3 white = mix(vec3(.66, .74, .90), vec3(.95, .968, 1.), clamp(thick + mound * 1.5, 0., 1.)) * (.88 + .12 * up) * (1. + (grain - .5) * .16 * near);
    white += smoothstep(.80, .93, grain) * thick * near * .18;
    white = mix(white, colour * .55 + vec3(.36, .44, .58), snowMelt * .5);
    white *= mix(vec3(1.), vec3(.60, .68, .92), night);
    return mix(colour, white, cover * (.94 - .28 * snowMelt));
  }
`;
export function createSnow() {
  const depth = {value:.65}, coat = figure.lying, night = {value:1}, lite = {value:false};
  coat.value = figure.wet.value = figure.melt.value = 0;
  // xz, angle, remaining strength. A vec4 array requires no extra sampler.
  const trail = {value:new Float32Array(4*PRINTS)};
  let next = 0, distance = 0;
  function season(winter, dark) {
    night.value = Number(dark);
    if (!winter) {
      depth.value = coat.value = figure.wet.value = figure.melt.value = next = distance = 0;
      trail.value.fill(0);
    } else if (!depth.value) depth.value = .65;
  }
  function update(dt, outside, state, lastX, lastZ) {
    if (!depth.value || !(dt>0)) return;
    depth.value = Math.min(1,depth.value+dt*.35/60);
    // It gathers in the open and melts under a roof, leaving damp that dries in turn.
    const before = coat.value, unit = v => Math.max(0, Math.min(1, v));
    coat.value = unit(before + dt*(outside ? 1/24 : -1/11));
    const gone = Math.max(0, before-coat.value);
    figure.wet.value = unit(figure.wet.value + gone*1.6 - dt/(outside ? 9 : 26));
    figure.melt.value = unit(figure.melt.value + dt*(gone ? 1.6 : -.8));
    const a=trail.value;
    for(let i=3;i<a.length;i+=4)a[i]=Math.max(0,a[i]-dt/22);
    const dx=state.x-lastX, dz=state.z-lastZ, step=Math.hypot(dx,dz);
    if (!outside || Math.abs(state.y)>.055 || Math.abs(state.vy)>.05 || step>1.5) {
      distance=0;
      return;
    }
    distance+=step;
    const stride=Math.min(1.35,.51+.043*step/dt);
    if (step<.00001 || distance<stride) return;
    distance%=stride;
    const side=next%2 ? .086 : -.086;
    const i=next*4;
    a[i]=state.x+side*dz/step;
    a[i+1]=state.z-side*dx/step;
    a[i+2]=Math.atan2(dx,dz);
    a[i+3]=1;
    next=(next+1)%PRINTS;
  }
  return {depth, coat, night, lite, trail, season, update};
}

export const footprintShader = `
  uniform vec4 uBoot[${PRINTS}];
  float pressedSnow(vec2 p) {
    float pressure=0.;
    for(int i=0; i<${PRINTS}; i++) {
      vec4 boot=uBoot[i];
      vec2 d=p-boot.xy;
      if (boot.w<=0. || dot(d,d)>.045) continue;
      vec2 dir=vec2(sin(boot.z),cos(boot.z));
      vec2 q=vec2(dot(d,vec2(dir.y,-dir.x)),dot(d,dir));
      vec2 sole=vec2(q.x,q.y-.055)/vec2(.075,.106);
      vec2 heel=vec2(q.x,q.y+.091)/vec2(.061,.053);
      float sd=min(length(sole),length(heel));
      float tread=.84+.16*smoothstep(-.3,.5,cos(q.y*178.));
      float mark=(1.-smoothstep(.72,1.09,sd))*tread;
      pressure=max(pressure,mark*boot.w);
    }
    return pressure;
  }
`;

// The material still handles lights, emissive windows, environment and fog.
// Add snow just before output, under the same fog and colour transform.
const surface = `
  varying vec4 vSnowSurface;
  uniform float uSettled, uSnowNight;
  uniform bool uSnowLite;
  float snowHash(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float snowNoise(vec2 p){
    vec2 cell=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(snowHash(cell),snowHash(cell+vec2(1,0)),f.x),
               mix(snowHash(cell+vec2(0,1)),snowHash(cell+vec2(1)),f.x),f.y);
  }
  vec3 snowCover(vec3 color, float sun) {
    float up=vSnowSurface.w;
    if (uSettled<=0. || up<.135) return color;
    // Long wind streaks and short ripples remain fixed across chunk rebuilds.
    vec2 p=vSnowSurface.xz+vSnowSurface.y*vec2(.73,.39);
    float gust=snowNoise(p*vec2(.54,1.32));
    float ridge=0.;
    float sparkle=0.;
    vec3 eye=cameraPosition-vSnowSurface.xyz;
    if (!uSnowLite && dot(eye,eye)<8100.) {
      float nearFade=1.-smoothstep(625.,8100.,dot(eye,eye));
      ridge=(snowNoise(p*vec2(3.7,8.1))-.5)*nearFade;
      // Grains smaller than a pixel would blink with every step.
      vec2 grain=fwidth(p*61.);
      sparkle=smoothstep(.965,1.,snowHash(floor(p*61.)))*nearFade*(1.-smoothstep(.35,1.,max(grain.x,grain.y)));
    }
    float load=uSettled+.38*(gust-.5)+.19*ridge;
    float slope=smoothstep(.14,.69,up);
    float amount=smoothstep(.11,.78,load-.54*(1.-slope))*smoothstep(.135,.30,up);
    vec3 ice=mix(vec3(.51,.68,.84),vec3(.092,.164,.315),uSnowNight);
    vec3 frost=mix(vec3(1.,.976,.955),vec3(.47,.69,.923),uSnowNight);
    vec3 tint=mix(ice,frost,clamp(.12+.52*up+.24*gust+.21*ridge,0.,1.));
    // Shade on snow is blue, never grey. Sparkle needs direct light.
    tint*=mix(mix(vec3(.50,.62,.82),vec3(.72,.78,.90),uSnowNight),vec3(1.),sun);
    return mix(color,tint+.17*sparkle*sun,amount*.956);
  }
`;

// For batches that mix exterior and interior geometry the caller supplies an
// instanced float. For props, a local height cutoff protects sheltered seats,
// stairwells and advertising under awnings. Glass is never opted in.
export function snowSurface(material, snow, {mixed=false, minHeight=-100}={}) {
  const compile=material.onBeforeCompile;
  const key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-snow-'+mixed+'-'+minHeight;
  material.onBeforeCompile=function(shader,renderer) {
    compile.call(this,shader,renderer);
    Object.assign(shader.uniforms, {
      uSettled:snow.depth, uSnowNight:snow.night, uSnowLite:snow.lite
    });
    shader.vertexShader='varying vec4 vSnowSurface;\n'+
      (mixed?'attribute float snowExposure;\n':'')+
      shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec4 snowWorld=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          snowWorld=instanceMatrix*snowWorld;
        #endif
        float skyward=inverseTransformDirection(transformedNormal,viewMatrix).y;
        vSnowSurface=vec4((modelMatrix*snowWorld).xyz,
          skyward*${mixed?'snowExposure':'step('+minHeight.toFixed(3)+',position.y)'});
      `);
    shader.fragmentShader=surface+shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight=snowCover(outgoingLight,'+(material.isMeshBasicMaterial?'1.':'citySun')+');\n#include <opaque_fragment>');
  };
  return material;
}
