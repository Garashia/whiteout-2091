// Sendagaya Shibu, VRoid Studio beta. The baked T-pose faces local -Z.
function paint(material, snow) {
  // Cut out lashes and hair before writing inverse coverage for portrait MSAA.
  if (material.transparent) {
    material.transparent = false;
    material.alphaTest = .35;
    material.depthWrite = true;
  }
  material.customProgramCacheKey = () => 'shibu-winter-v1';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {powder:snow.coat, night:snow.night});
    const varying = 'varying vec3 frost;\n';
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float exposed = smoothstep(1.23,1.32,position.y) * smoothstep(.45,.92,normal.y);
      frost = vec3(position.xz,exposed);
    `);
    shader.fragmentShader = varying + 'uniform float powder, night;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec2 cell = floor(frost.xy * 135.);
        float grain = fract(52.982 * fract(dot(cell,vec2(.06711,.00584))));
        float flake = mix(step(.89,grain),.11,smoothstep(.003,.009,length(fwidth(frost.xy))));
        outgoingLight *= mix(vec3(1.),vec3(.64,.71,.94),night);
        outgoingLight = mix(outgoingLight,vec3(.88,.94,1.),powder*frost.z*(.1+.83*flake));
        #include <opaque_fragment>
        gl_FragColor.a = 0.;
      `);
  };
}

export function createAvatar(player, load, snow, status) {
  let animate = () => {};
  load('shibu').then(({scene}) => {
    const joints = {}, eyes = [], materials = new Set();
    scene.traverse(node => {
      if (node.userData.humanBone) joints[node.userData.humanBone] = node;
      if (!node.isMesh) return;
      node.frustumCulled = false;
      materials.add(node.material);
      const blink = node.morphTargetDictionary?.Blink;
      if (blink !== undefined) eyes.push([node.morphTargetInfluences, blink]);
    });
    for (const material of materials) paint(material, snow);
    const {hips, spine, head} = joints;
    const rest = hips.position.y;
    const limbs = ['left','right'].map((side,i) => ({
      sign:i ? -1 : 1, arm:joints[side+'UpperArm'], elbow:joints[side+'LowerArm'],
      thigh:joints[side+'UpperLeg'], knee:joints[side+'LowerLeg'], foot:joints[side+'Foot']
    }));
    let time=0, phase=0, move=0, air=0;
    function pose(dt, speed, grounded) {
      time += dt;
      const ease = 1-Math.exp(-15*dt);
      move += (Math.min(1,speed/3)-move)*ease;
      air += (Number(!grounded)-air)*ease;
      const run = Math.min(1,Math.max(0,(speed-4)/5));
      phase += dt * (7+run*4) * move;
      const step = Math.sin(phase)*move*(1-air);
      hips.position.y = rest + .04*step*step - .025*air;
      spine.rotation.set(-.13*run-.05*air,.11*step,.025*step);
      head.rotation.set(.08*run+.025*Math.sin(time*2),-.06*step,0);
      for (const {sign, arm, elbow, thigh, knee, foot} of limbs) {
        const swing = sign*step;
        const lift = Math.max(0,sign*Math.cos(phase))*move*(1-air);
        thigh.rotation.x = swing*(.45+.26*run)+lift*.22+air*(.37+.24*sign);
        knee.rotation.x = -lift*(.65+.55*run)-air*.72;
        foot.rotation.x = -.32*thigh.rotation.x-.5*knee.rotation.x;
        arm.rotation.set(-swing*.44-.12,0,sign*(1.39-.46*air));
        elbow.rotation.y = -sign*(.16+.48*move);
      }
      const blink = Math.max(0,1-Math.abs(time%3.7-2)/.105);
      for (const [weights,index] of eyes) weights[index] = blink;
    }
    scene.scale.setScalar(1.105);
    pose(0,0,true);
    player.clear().add(scene);
    player.userData.avatarReady = true;
    animate = pose;
  }).catch(error => {
    status('shibu','fallback');
    console.warn('Using the basic player',error);
  });
  return (dt,speed,grounded) => animate(dt,speed,grounded);
}
