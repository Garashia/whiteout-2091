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
        vMapUv += gaze;
      }`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
      `outgoingLight = diffuseColor.rgb;
       #include <opaque_fragment>
       ${composite ? 'gl_FragColor.a = 0.;' : ''}`);
  };
  m.customProgramCacheKey = () => 'mio-eyes-' + composite;
}

// The lit and shaded colours live in the GLB atlas. Use a broad key on the
// face to avoid deep shadows under the nose, and sharper bands on the folds.
export function toon(root, T, composite = false) {
  const inks = new Map();
  const shaded = new Set();
  const meshes = [];
  root.traverse(o => { if (o.isMesh) meshes.push(o); });
  for (const mesh of meshes) {
    const m = mesh.material;
    const face = m.name === 'MioFace';
    if (m.name === 'MioEyes') {
      eyePaint(m, T, composite);
      continue;
    }
    if (face && mesh.morphTargetDictionary?.ThreeQuarter !== undefined) trackView(mesh, T);
    const hair = m.name === 'MioStrands';
    const group = face ? 'face' : hair ? 'hair' : 'fabric';
    if (!shaded.has(m)) {
      shaded.add(m);
      if (m.map) m.map.anisotropy = 4;
      m.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
          vec3 n = normalize(normal);
          float key = dot(n, normalize(vec3(-.41, .61, .66)));
          float soft = smoothstep(-.25,.81,key);
          float band = smoothstep(-.06,.025,key);
          float rim = 1. - smoothstep(.06,.33,abs(dot(n,normalize(vViewPosition))));
          vec3 shade = ${face ? 'vec3(.93,.73,.78)' : hair ? 'vec3(.69,.69,.86)' : 'vec3(.44,.45,.63)'};
          vec3 lit = mix(shade,vec3(1.04,1.015,1.02), ${face?'smoothstep(-.47,.1,key)':hair?'smoothstep(-.34,.55,key)':'band*.75+soft*.25'});
          vec3 glint = mix(vec3(.12,.35,.54),vec3(.53,.3,.16),smoothstep(-.35,.6,n.x));
          vec3 accent = min(outgoingLight,vec3(1.5)) * ${face ? '.018' : hair ? '.075' : '.17'};
          outgoingLight = diffuseColor.rgb * lit + totalEmissiveRadiance + accent
                        + glint * rim * ${face ? '.06' : hair ? '.18' : '.32'} * max(.15,n.y+.33);
          #include <opaque_fragment>
          ${composite ? 'gl_FragColor.a = 0.;' : ''}
        `);
      };
      m.customProgramCacheKey = () => 'mio-toon-' + group + composite;
    }
    // Reuse the geometry at its joint. Render only the expanded back faces.
    if (!inks.has(group)) {
      const pen = new T.MeshBasicMaterial({color:face ? 0x773c56 : 0x211d37, side:T.BackSide});
      pen.onBeforeCompile = shader => {
        if (composite) shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
          '#include <opaque_fragment>\n gl_FragColor.a = 0.;');
        shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
          'vec3 transformed = position + normal * ' + (face ? '.00072' : hair ? '.00086' : '.00168') + ';');
      };
      pen.customProgramCacheKey = () => 'mio-ink-' + group + composite;
      inks.set(group,pen);
    }
    const ink = new T.Mesh(mesh.geometry, inks.get(group));
    ink.name = 'Ink';
    if (mesh.morphTargetInfluences) {
      ink.morphTargetInfluences = mesh.morphTargetInfluences;
      ink.renderOrder = mesh.renderOrder + 1;
    }
    mesh.add(ink);
  }
}
