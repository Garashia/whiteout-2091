// Sendagaya Shibu, VRoid Studio beta. The baked T-pose faces local -Z.
import {createDrape, createTresses, cutOf, drapeShader, limbOf} from './drape.js';
import {clothLight, FINISH, KNIT, LEATHER, RELIEF, RIB, SATIN, SHIRTING, TWILL, FOLDS} from './cloth.js';
import {createMoves} from './pose.js';
import {figure, FIGURE_SNOW} from './snow.js';

const COVER = {body: 1, legs: 2, feet: 4, neck: 8, hair: 16};
/** What the uniform is made of. The CC0 pictures give its colours and its large folds; the threads come from art/fabrics.py. `metres` is what one
 *  whole picture covers, measured on the model; `weave` finds the cloth at a point of the picture `m` (0 to 1, from the top left) with colour c. */
const SEWN = {
  Tops: {metres: [.91, .91], weave: `c.r > .36 || c.b > c.r + .22 ? ${SHIRTING} : m.y > .905 || (m.y < .56 && m.y > .36 && abs(abs(m.x - .5) - (.565 - m.y) * .40) < .022 && abs(m.x - .5) < .1) ? ${RIB} : ${KNIT}`, gauge: 1.9},
  Bottoms: {metres: [1.19, .57], weave: `${TWILL}`, gauge: 1.5}, AccessoryNeck: {metres: [.235, .235], weave: `${SATIN}`, gauge: 1}, Shoes: {metres: [.41, .41], weave: `${LEATHER}`, gauge: 1.3},
  Body_00: {metres: [.66, 1.84], weave: `m.y > .55 && c.r < .42 && c.r - c.b < .10 ? ${RIB} : -1`, gauge: 2.6}
};
const threads = cloth => `
  { vec3 c = diffuseColor.rgb; vec2 m = vMapUv, u = m * vec2(${cloth.metres}); int weave = ${cloth.weave};
    vec4 yarn = texture(weaves, vec3(u * ${cloth.gauge.toFixed(2)} / .12, float(max(weave, 0)))), fold = texture(weaves, vec3(u / .60, ${FOLDS}.));
    vec3 even = normalize(cN) * (gl_FrontFacing ? 1. : -1.), eye = normalize(cameraPosition - cP); mat2x3 lay = threads(even, cP, u);
    if (weave >= 0) {
      bool yarns = KNITTED(weave); vec3 n = normalize(even + lay * ((.5 - yarn.gb) * 1.3 + (.5 - fold.gb) * (yarns ? .16 : .40))), to = normalize(mix(clothSun, vec3(0., 1., 0.), clothIndoor * .7)), ink = c;
      ink *= yarns ? .62 + .62 * smoothstep(.05, .80, yarn.r) : weave == ${TWILL} ? .96 + .12 * (yarn.r - .5) : .92 + .14 * yarn.r;
      float bump = dot(n - even, to) + .35 * (n.y - even.y), key = smoothstep(-.35, .55, dot(even, to) + bump * .9);
      vec3 more = finish(weave, ink, n, even, eye, to, vec3(1.), yarn, fold, 0.);
      diffuseColor.rgb = ink * mix(.86, 1.08, key) * (1. + bump * .6) + more;
    } }`;
function paint(material, snow, cover, look, net, light) {
  // Cut out lashes and hair before writing inverse coverage for portrait MSAA.
  if (material.transparent) {
    material.transparent = false;
    material.alphaTest = .35;
    material.depthWrite = true;
  }
  const skin = /Body_00/.test(material.name), iris = /EyeIris/.test(material.name), hair = /HAIR/.test(material.name) || /FaceBrow/.test(material.name);
  // Snow lies on hair and clothes. On warm skin it is gone at once.
  const locks = /HAIR_0|HairBack/.test(material.name), snowy = locks || /Tops|AccessoryNeck/.test(material.name), skirt = /Bottoms/.test(material.name), cloth = SEWN[/Tops|Bottoms|AccessoryNeck|Shoes|Body_00/.exec(material.name)?.[0]];
  material.customProgramCacheKey = () => 'shibu-v7' + skin + iris + hair + locks + snowy + skirt + (cloth?.metres ?? '');
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {night:snow.night, cover, eyeTint: look.eyes, hairTint: look.hair, snowLying: figure.lying, snowWet: figure.wet, snowMelt: figure.melt}, cloth ? light : null);
    const varying = 'varying vec3 cut; varying float skyward;\n' + (cloth ? 'varying vec3 cN, cP;\n' : '');
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      cut = position;
    `).replace('#include <project_vertex>', `
      #include <project_vertex>
      #ifdef USE_SKINNING
        skyward = normalize(mat3(modelMatrix) * objectNormal).y;
      #else
        skyward = normalize(mat3(modelMatrix) * normal).y;
      #endif
      ${cloth ? `cP = (modelMatrix * vec4(transformed, 1.)).xyz;
      #ifdef USE_SKINNING
        cN = normalize(mat3(modelMatrix) * objectNormal);
      #else
        cN = normalize(mat3(modelMatrix) * normal);
      #endif` : ''}
    `);
    shader.fragmentShader = varying + (snowy ? FIGURE_SNOW : '') + (cloth ? 'precision highp sampler2DArray; uniform sampler2DArray weaves; uniform vec3 clothSun; uniform float clothNight, clothIndoor;\n' + RELIEF + FINISH : '') + 'uniform float night; uniform float cover; uniform vec4 eyeTint, hairTint;\n' +
      // Under other clothes there is nothing to draw: sleeves, legs and shoes stand on their own.
      shader.fragmentShader.replace('#include <map_fragment>', (skin ? `
        float side = abs(cut.x);
        bool over = mod(cover, 2.) > .5 && (side > .09 && side < .528 && cut.y > 1.1 || side < .2 && cut.y > .9 && cut.y < 1.322)
          || mod(floor(cover / 2.), 2.) > .5 && side < .25 && cut.y < 1. && cut.y > .1
          || mod(floor(cover / 4.), 2.) > .5 && cut.y < .12;
        if (over) discard;` : '') + (hair ? `
        // Hair that a hood has swallowed is tucked away, so that the hood can close in at the neck.
        if (mod(floor(cover / 16.), 2.) > .5 && cut.y < 1.385) discard;` : '') + `
        #include <map_fragment>` + (cloth ? threads(cloth) : '') + (iris || hair ? `
        { vec4 dye = ${iris ? 'eyeTint' : 'hairTint'}; float l = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
          float k = dye.a${iris ? '' : ' * (1. - smoothstep(.12, .30, diffuseColor.r - diffuseColor.b))'};
          diffuseColor.rgb = mix(diffuseColor.rgb, dye.rgb * ${iris ? '(l * 1.5 + .06)' : 'min(1.1, l * mix(2., 4.6, dot(dye.rgb, vec3(.33))) + .10 + .34 * dot(dye.rgb, vec3(.33)))'}, k); }` : ''))
      .replace('#include <opaque_fragment>', `
        outgoingLight *= mix(vec3(1.),vec3(.64,.71,.94),night);
        ` + (snowy ? (locks ? `
        // Strands face every way; snow settles on the shape of the whole head.
        outgoingLight = figureSnow(outgoingLight, cut, normalize(cut - vec3(0., 1.50, .008)).y * .8 + abs(skyward) * .2, night);` : `
        outgoingLight = figureSnow(outgoingLight, cut, skyward, night);`) : '') + `
        #include <opaque_fragment>
        gl_FragColor.a = 0.;
      `);
    if (skirt) drapeShader(shader, net);
  };
}

/** Many pieces of one material, drawn as one. The pieces stay, unseen, for the barber to reshape; `again()` takes up their new points. */
function gather(T, pieces) {
  const like = pieces[0], geometry = new T.BufferGeometry(), starts = [0];
  for (const m of pieces) starts.push(starts.at(-1) + m.geometry.attributes.position.count);
  const copy = (name, k) => { const to = geometry.attributes[name], from = pieces[k].geometry.attributes[name], get = [from.getX, from.getY, from.getZ, from.getW], set = [to.setX, to.setY, to.setZ, to.setW];
    for (let v = 0; v < from.count; v++) for (let c = 0; c < to.itemSize; c++) set[c].call(to, starts[k] + v, get[c].call(from, v)); };
  for (const [name, a] of Object.entries(like.geometry.attributes)) {
    const Type = a.isInterleavedBufferAttribute ? a.data.array.constructor : a.array.constructor;
    geometry.setAttribute(name, new T.BufferAttribute(new Type(starts.at(-1) * a.itemSize), a.itemSize, a.normalized));
    pieces.forEach((m, k) => copy(name, k));
  }
  geometry.setIndex(pieces.flatMap((m, k) => Array.from(m.geometry.index.array, v => v + starts[k])));
  const mesh = new T.SkinnedMesh(geometry, like.material);
  mesh.position.copy(like.position); mesh.quaternion.copy(like.quaternion); mesh.scale.copy(like.scale);
  mesh.frustumCulled = false; mesh.layers.mask = like.layers.mask; mesh.name = 'Gathered ' + like.material.name;
  like.parent.add(mesh); mesh.bind(like.skeleton, like.bindMatrix);
  for (const m of pieces) m.visible = false;
  return {mesh, pieces, again() { for (const name of ['position', 'skinIndex', 'skinWeight']) { pieces.forEach((m, k) => copy(name, k)); geometry.attributes[name].needsUpdate = true; } }};
}

/** Four more bones down the back for hair that has been grown: long hair moves as one, not lock by lock. Heights in the model's own metres. */
export const MANE = [1.44, 1.38, 1.31, 1.24];
function addMane(T, head, meshes) {
  const like = meshes[0].skeleton, at = Math.max(0, like.bones.indexOf(head)), from = new T.Vector3().setFromMatrixPosition(like.boneInverses[at]).negate(), bones = [], inverses = [];
  MANE.forEach((y, k) => { const b = new T.Bone(); b.name = 'Mane ' + k; b.position.set(0, y - (k ? MANE[k - 1] : from.y), k ? 0 : .112 - from.z); if (!k) b.position.x = -from.x; (bones.at(-1) ?? head).add(b); bones.push(b); inverses.push(new T.Matrix4().makeTranslation(0, -y, -.112)); });
  const longer = new Map();
  for (const m of meshes) { const s = m.skeleton; if (!longer.has(s)) longer.set(s, new T.Skeleton([...s.bones, ...bones], [...s.boneInverses, ...inverses])); m.bind(longer.get(s), m.bindMatrix); }
  return bones;
}

/** The visitor. `animate(dt, speed, grounded)` moves the figure; `figure.ready` hands over the skeleton. */
export function createAvatar(T, player, load, snow, status) {
  let animate = () => {}, arrived;
  const cover = {value: 0}, look = {eyes: {value: new T.Vector4(0, 0, 0, 0)}, hair: {value: new T.Vector4(0, 0, 0, 0)}};
  const act = {};
  const ready = new Promise(resolve => { arrived = resolve; });
  load('shibu').then(({scene}) => {
    const joints = {}, eyes = [], materials = new Set(), parts = {};
    scene.traverse(node => {
      if (node.userData.humanBone) joints[node.userData.humanBone] = node;
      if (!node.isMesh) return;
      node.frustumCulled = false;
      materials.add(node.material);
      const part = /Tops|AccessoryNeck|Bottoms|Shoes|Face_00_SKIN|HairBack|_Hair_/.exec(node.material.name)?.[0];
      if (part) (parts[part] ??= []).push(node);
      const blink = node.morphTargetDictionary?.Blink;
      if (blink !== undefined) eyes.push([node.morphTargetInfluences, blink]);
    });
    const drape = createDrape(T, joints), net = {value: drape.texture}, curls = joints.head.children.filter(b => /^HairJoint/.test(b.name)).map(b => { const chain = [b]; while (chain.at(-1).children[0]?.isBone) chain.push(chain.at(-1).children[0]); return chain; }), tresses = createTresses(T, joints.head, curls);
    const skirt = parts.Bottoms?.[0], hem = skirt ? cutOf(T, skirt.geometry, k => limbOf(skirt.skeleton.bones[k].name), true) : null; drape.wear(hem);
    for (const material of materials) paint(material, snow, cover, look, net, clothLight(T));
    const mane = addMane(T, joints.head, [...parts._Hair_ ?? [], ...parts.HairBack ?? []]); tresses.add('mane', [mane], {firm: 8, axis: [0, -.06, 0], on: false});
    // The hair alone arrives in 46 pieces. Faces keep theirs, for they blink.
    const alike = new Map(), meshes = [];
    scene.traverse(node => { if (node.isSkinnedMesh && !node.morphTargetDictionary && node.geometry.index) meshes.push(node); });
    for (const m of meshes) alike.set(m.material, [...alike.get(m.material) ?? [], m]);
    const gathered = [...alike.values()].filter(list => list.length > 1).map(list => gather(T, list));
    // Outfits put the uniform away part by part, so the part lists must name what is drawn now.
    for (const {mesh, pieces} of gathered) for (const part of ['Tops', 'AccessoryNeck', 'Bottoms', 'Shoes'])
      if (parts[part]?.some(m => pieces.includes(m))) parts[part] = [...parts[part].filter(m => !pieces.includes(m)), mesh];
    const again = () => gathered.forEach(g => g.again());
    const pose = createMoves(T)(joints);
    scene.scale.setScalar(1.105);
    animate = (dt, speed, grounded) => {
      act.step = drape.cut?.stride; pose(act, dt, speed, grounded);
      const air = {speed: speed * (1 - act.seat), turned: player.rotation.y, seat: act.seat, breeze: act.breeze ?? 0}; drape.step(dt, air); tresses.step(dt, air);
      const blink = act.eyes ?? Math.max(0,1-Math.abs(act.time%3.7-2)/.105);
      for (const [weights,index] of eyes) weights[index] = blink;
    };
    animate(0,0,true);
    player.clear().add(scene);
    player.userData.avatarReady = true;
    arrived({scene, joints, parts, materials, cover, look, again, COVER, drape, tresses, net, hem, mane});
  }).catch(error => {
    status('shibu','fallback');
    console.warn('Using the basic player',error);
  });
  return Object.assign((dt,speed,grounded) => animate(dt,speed,grounded), {ready, act});
}
