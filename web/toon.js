// Evaluate from the current camera, including a second view of the same scene.
// Head space is +Y up, -Z forward. There is no angle switch or profile swap.
function trackView(head, T) {
  const keys = head.morphTargetDictionary;
  const weights = head.morphTargetInfluences;
  const view = new T.Vector3();
  head.onBeforeRender = (renderer, scene, camera) => {
    head.worldToLocal(view.setFromMatrixPosition(camera.matrixWorld));
    view.y -= .093;
    view.normalize();
    const forward = Math.max(0, -view.z);
    weights[keys.ThreeQuarter] = 4 * view.x ** 2 * forward ** 2;
    const pitch = Math.min(1, Math.abs(view.y) * 2.3);
    const amount = pitch * pitch * (3 - 2 * pitch) * forward;
    weights[keys.LookUp] = view.y < 0 ? amount : 0;
    weights[keys.LookDown] = view.y > 0 ? amount : 0;
  };
}

function eyePaint(m, T, composite) {
  const gaze = m.userData.gaze = new T.Vector2();
  m.onBeforeCompile = shader => {
    shader.uniforms.gaze = {value:gaze};
    // glTF's image origin is top left. Keep the iris fixed while lids travel,
    // leaving the palette strip for lash and brow geometry untouched.
    shader.vertexShader = 'uniform vec2 gaze;\n' + shader.vertexShader.replace(
      '#include <morphtarget_vertex>', `#include <morphtarget_vertex>
      if (vMapUv.y < .83) {
        vMapUv.y -= (transformed.y-position.y)/.064;
        vec3 look = normalize((cameraPosition - (modelMatrix * vec4(0.,.1,-.09,1.)).xyz)
                             * mat3(modelMatrix));
        float forward = smoothstep(.18,.91,-look.z);
        // Let the eyes follow a nearby front camera for a few degrees.
        // Only the iris UVs move. The brow and lash palette stays fixed.
        vMapUv += gaze + vec2(-.046,.071) * look.xy * forward;
      }`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
      `outgoingLight = diffuseColor.rgb;
       #include <opaque_fragment>
       ${composite ? 'gl_FragColor.a = 0.;' : ''}`);
  };
  m.customProgramCacheKey = () => 'mio-eyes-' + composite;
}

// Project onto each joint's local XZ plane. A tilted head or swinging sleeve
// carries the same flecks with it, including when seen by another camera.
function addPowder(shader, snow, hair) {
  shader.uniforms.mioCoat = snow.coat;
  shader.uniforms.mioNight = snow.night;
  shader.uniforms.mioLite = snow.lite;
  const varying = 'varying vec3 vPowder;\n';
  // Hair occupies the first four columns of the eight-column strand atlas.
  // The height cutoff also excludes the receiver beside each ear. Only
  // ivory and navy (tiles 0 and 1) collect snow on the jacket's shoulders.
  const coverage = hair ? `
    float exposed = (1.0 - step(.5, uv.x)) * smoothstep(-.042,.045,position.y);
  ` : `
    float cloth = (1.0 - step(.5,uv.x)) * (1.0 - step(.25,uv.y));
    float sleeve = smoothstep(-.034,.035,position.y) * (1.0 - step(.1,position.y));
    float shoulder = smoothstep(.35,.43,position.y) * smoothstep(.085,.145,abs(position.x));
    float exposed = cloth * max(sleeve, shoulder);
  `;
  shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    ${coverage}
    vPowder = vec3(position.xz, exposed * smoothstep(.36,.88,normal.y));
  `);
  shader.fragmentShader = varying + `
    uniform float mioCoat, mioNight;
    uniform bool mioLite;
    float powderGrain(vec2 p, float footprint) {
      // A jittered flake in each cell. As the flakes become subpixel,
      // fade into their mean coverage instead of shimmering on every step.
      vec3 h = fract(floor(p).xyx * vec3(.1031,.1030,.0973));
      h += dot(h,h.yzx + 33.33);
      h = fract((h.xxy + h.yzz) * h.zyx);
      float radius = mix(.014,.235,smoothstep(.13,1.0,h.z));
      vec2 delta = fract(p) - .5 + (h.xy - .5) * (.98 - 2.0*radius);
      float aa = clamp(.52 * footprint,.012,.26);
      float grain = 1.0 - smoothstep(radius-aa,radius+aa,length(delta));
      return mix(grain,.064,smoothstep(.14,.70,footprint));
    }
  ` + shader.fragmentShader;
}

const powderLight = `
  vec2 samplePos = mat2(96.,39.,-39.,96.) * vPowder.xy;
  vec2 pixel = fwidth(samplePos);
  float footprint = max(pixel.x,pixel.y);
  float settled = vPowder.z * mioCoat;
  if (settled > .0) {
    float powder = powderGrain(samplePos,footprint);
    if (!mioLite) {
      vec2 fine = mat2(1.6,-1.2,1.2,1.6) * samplePos + vec2(7.2,18.9);
      powder = max(powder,.66 * powderGrain(fine,2.0*footprint));
    }
    vec3 frost = mix(vec3(.98,1.05,1.12),vec3(.54,.72,1.02),mioNight);
    outgoingLight = mix(outgoingLight,frost * (.84+.16*soft),settled * (.052+.91*powder));
  }
`;

// The lit and shaded colours live in the GLB atlas. Use a broad key on the
// face to avoid deep shadows under the nose, and sharper bands on the folds.
export function toon(root, T, composite = false, snow = null) {
  const inks = new Map();
  const shaded = new Set();
  const jackets = new Map();
  const meshes = [];
  root.traverse(o => { if (o.isMesh) meshes.push(o); });
  for (const mesh of meshes) {
    // The whole suit shares one material. Give the torso and upper arms one
    // shared variant so the remaining joints skip the powder shader entirely.
    const jacket = snow && /^(RelayTorso|RelayArm[LR])$/.test(mesh.name);
    if (jacket) {
      const base = mesh.material;
      if (!jackets.has(base)) jackets.set(base, base.clone());
      mesh.material = jackets.get(base);
    }
    const m = mesh.material;
    const face = m.name === 'MioFace';
    if (m.name === 'MioEyes') {
      if(m.map)m.map.anisotropy=4;
      eyePaint(m, T, composite);
      continue;
    }
    if (face && mesh.morphTargetDictionary?.ThreeQuarter !== undefined) trackView(mesh, T);
    const hair = m.name === 'MioStrands';
    const powder = !!snow && (hair || jacket);
    const group = face ? 'face' : hair ? 'hair' : 'fabric';
    if (!shaded.has(m)) {
      shaded.add(m);
      if (m.map) m.map.anisotropy = 4;
      m.onBeforeCompile = shader => {
        if (powder) addPowder(shader, snow, hair);
        shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
          vec3 n = normalize(normal);
          float key = dot(n, normalize(vec3(-.41, .61, .66)));
          float soft = smoothstep(-.25,.81,key);
          float band = smoothstep(-.06,.025,key);
          float rim = 1. - smoothstep(.06,.33,abs(dot(n,normalize(vViewPosition))));
          vec3 shade = ${face ? 'vec3(.87,.622,.686)' : hair ? 'vec3(.69,.69,.86)' : 'vec3(.44,.45,.63)'};
          vec3 lit = mix(shade,vec3(1.04,1.015,1.02), ${face?'(.39*smoothstep(.005,.16,key)+.61*smoothstep(-.44,.88,key))':hair?'smoothstep(-.34,.55,key)':'band*.75+soft*.25'});
          vec3 glint = mix(vec3(.12,.35,.54),vec3(.53,.3,.16),smoothstep(-.35,.6,n.x));
          vec3 accent = min(outgoingLight,vec3(1.5)) * ${face ? '.014' : hair ? '.075' : '.17'};
          outgoingLight = diffuseColor.rgb * lit + totalEmissiveRadiance + accent
                        + glint * rim * ${face ? '.06' : hair ? '.18' : '.32'} * max(.15,n.y+.33);
          ${powder ? powderLight : ''}
          #include <opaque_fragment>
          ${composite ? 'gl_FragColor.a = 0.;' : ''}
        `);
      };
      m.customProgramCacheKey = () => 'mio-toon-' + group + composite + powder;
    }
    // Reuse the geometry at its joint. Render only the expanded back faces.
    if (!inks.has(group)) {
      const pen = new T.MeshBasicMaterial({color:face ? 0x7f4152 : 0x211d37, side:T.BackSide});
      pen.onBeforeCompile = shader => {
        if (composite) shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
          '#include <opaque_fragment>\n gl_FragColor.a = 0.;');
        shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
          'vec3 transformed = position + normal * ' + (face ? '.00072' : hair ? '.00086' : '.00168') + ';');
      };
      pen.customProgramCacheKey = () => 'mio-ink-' + group + composite;
      inks.set(group,pen);
    }
    const ink = mesh.isSkinnedMesh
      ? new T.SkinnedMesh(mesh.geometry, inks.get(group))
      : new T.Mesh(mesh.geometry, inks.get(group));
    if (mesh.isSkinnedMesh) {
      ink.bind(mesh.skeleton, mesh.bindMatrix);
      ink.frustumCulled = false;
    }
    ink.name = 'Ink';
    if (mesh.morphTargetInfluences) {
      ink.morphTargetInfluences = mesh.morphTargetInfluences;
      ink.renderOrder = mesh.renderOrder + 1;
    }
    mesh.add(ink);
  }
}
