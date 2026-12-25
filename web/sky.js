// Sky dome and the western mountains. The dome meets the fog colour at the
// horizon, so distant blocks dissolve into it instead of ending on a flat blue.
import {loadParts} from './models.js';
import {setEnvironment} from './surfaces.js';

const noise = `
  float skyHash(vec2 p){ vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float skyNoise(vec2 p){ vec2 c=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(skyHash(c),skyHash(c+vec2(1,0)),f.x),mix(skyHash(c+vec2(0,1)),skyHash(c+vec2(1)),f.x),f.y); }
  float skyFbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*skyNoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }`;

export function createSky(T, scene) {
  const uniforms = {
    uNight: {value: 1}, uTime: {value: 0}, uSeason: {value: 0}, uFog: {value: new T.Color()},
    uSun: {value: new T.Vector3(0, 1, 0)}, uZenith: {value: new T.Color()}, uWarm: {value: 0}, uSunCol: {value: new T.Color()}, uGround: {value: new T.Color()}, uRelief: {value: null}
  };
  const dome = new T.Mesh(new T.SphereGeometry(1, 40, 24), new T.ShaderMaterial({
    uniforms, side: T.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.); gl_Position.z=gl_Position.w*.99999; }',
    fragmentShader: `
      varying vec3 d; uniform float uNight,uTime,uSeason; uniform vec3 uFog,uSun,uSunCol,uGround,uZenith; uniform float uWarm;
      ${noise}
      void main(){
        vec3 v=normalize(d); float up=max(v.y,0.),toSun=max(dot(v,uSun),0.);
        // Day: deep blue overhead, warm haze low toward the sun.
        vec3 day=mix(uFog,uZenith,pow(smoothstep(.0,.72,up),.62));
        day=mix(day,vec3(1.,.80,.58),(pow(toSun,5.)*.42+pow(toSun,40.)*.35)*(1.-smoothstep(.1,.95,up)));
        day+=vec3(1.,.88,.70)*(pow(toSun,900.)*1.2+pow(toSun,120.)*.22);
        // Low sun: a broad band of its colour along the horizon.
        if(uWarm>0.){ day=mix(day,uSunCol,uWarm*exp(-up*5.5)*(.22+.78*pow(toSun,2.))); }
        vec3 dark=mix(uFog,vec3(.010,.018,.050),pow(smoothstep(-.02,.62,up),.55));
        // City glow, magenta to the south over Susukino, cyan above the station.
        dark+=mix(vec3(.030,.085,.12),vec3(.14,.035,.085),smoothstep(-.7,.7,v.z))*exp(-up*7.5);
        // A star never gets smaller than a pixel, only fainter, so it cannot blink.
        vec2 star=v.xz/(up+.24)*150.; vec2 id=floor(star); float dot_=clamp(length(fwidth(star))*1.1,.24,.48);
        float s=skyHash(id),r=length(fract(star)-.5-.3*(vec2(skyHash(id+7.),skyHash(id+13.))-.5));
        dark+=mix(vec3(.62,.74,1.),vec3(1.,.84,.66),skyHash(id+3.))*step(.972,s)*smoothstep(dot_,.02,r)*pow(.24/dot_,2.)*(.5+.5*sin(uTime*1.7+s*900.))*smoothstep(.10,.42,up);
        // A thin auroral curtain low in the north on winter nights.
        if(uSeason<.5&&uNight>.5&&v.z<0.){
          float a=v.x/(-v.z+.15),wave=.17+.05*sin(a*3.1+uTime*.05)+.035*sin(a*7.7-uTime*.08);
          float band=smoothstep(0.,.02,up-wave)*exp(-max(0.,up-wave)*9.);
          band*=.35+.65*skyNoise(vec2(a*24.+uTime*.10,uTime*.06));
          dark+=mix(vec3(.05,.46,.33),vec3(.30,.10,.42),smoothstep(0.,.22,up-wave))*band*.42*smoothstep(1.6,.2,abs(a));
        }
        vec3 col=mix(day,dark,uNight);
        // Two cloud decks, projected onto a plane so they converge at the horizon.
        if(up>.015){
          vec2 p=v.xz/(up+.10); float drift=uTime*.0035;
          float cover=mix(.50,.44,step(.5,uSeason));
          float body=skyFbm(p*.85+vec2(drift,drift*.4)),n=smoothstep(cover,cover+.30,body);
          float lit=clamp(.62+(body-skyFbm(p*.85+vec2(drift,drift*.4)+uSun.xz*.22))*2.6,0.,1.);
          float cirrus=smoothstep(.48,.90,skyFbm(p*vec2(.5,2.4)+7.+drift))*.34;
          vec3 cloudDay=mix(mix(vec3(.60,.69,.80),uZenith*.85+uSunCol*.18,uWarm),mix(vec3(1.,.975,.94),uSunCol*.75+uFog*.35,uWarm),lit)+vec3(.22,.13,.04)*pow(toSun,6.);
          vec3 cloudNight=mix(vec3(.030,.040,.080),vec3(.105,.105,.165),lit)+vec3(.08,.03,.055)*exp(-up*4.);
          float a=max(n*.86,cirrus)*smoothstep(.015,.17,up);
          col=mix(col,mix(cloudDay,cloudNight,uNight),a*mix(1.,.72,uNight));
        }
        col=mix(col,uGround,smoothstep(-.02,-.12,v.y));
        gl_FragColor=vec4(col,1.);
      }`
  }));
  dome.renderOrder = -20; dome.frustumCulled = false; dome.userData.noShadow = true; dome.name = 'Sky';
  scene.add(dome);

  let filter, baked;
  const studio = new T.Scene(), lamp = new T.Mesh(dome.geometry, dome.material);
  studio.add(lamp); lamp.frustumCulled = false; lamp.scale.setScalar(10);

  const range = new T.Group(); range.name = 'Western mountains'; scene.add(range);
  const material = new T.ShaderMaterial({
    uniforms, fog: false,
    vertexShader: 'varying vec2 u; varying vec3 q,w; void main(){ u=vec2(uv.x,1.-uv.y); q=position; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `
      varying vec2 u; varying vec3 q,w; uniform sampler2D uRelief; uniform float uNight,uSeason,uTime; uniform vec3 uFog,uSun,uSunCol;
      ${noise}
      // Distance from a winding piste that starts at \`top\` and runs downhill.
      float piste(vec2 top,float bend,float len,float width,float phase){
        float t=(top.y-u.y)/len; if(t<0.||t>1.)return 0.;
        float c=top.x+bend*t+.0042*sin(t*9.+phase)*t;
        return (1.-smoothstep(width*.7,width,abs(u.x-c)))*smoothstep(0.,.04,t)*(1.-smoothstep(.93,1.,t));
      }
      void main(){
        vec4 t=texture2D(uRelief,vec2(u.x,1.-u.y));
        vec3 n=vec3(t.r*2.-1.,0.,t.g*2.-1.); n.y=sqrt(max(.04,1.-dot(n.xz,n.xz)));
        float hollow=t.b,h=q.y/560.,steep=1.-n.y;
        vec2 g=q.xz*.055; float crown=skyNoise(g*1.9),stand=skyFbm(g*.16);
        float fir=smoothstep(.40,.62,stand+.30*(h-.35)+.10*(crown-.5));
        float wood=smoothstep(.93,.62,steep+.45*max(0.,h-.62))*(.72+.28*hollow);
        vec3 leaf=uSeason<.5?vec3(.47,.44,.45):uSeason<1.5?vec3(.42,.53,.33):uSeason<2.5?vec3(.13,.33,.14):mix(vec3(.60,.25,.09),vec3(.72,.50,.13),skyNoise(g*.5+4.));
        vec3 needle=uSeason<.5?vec3(.16,.23,.25):vec3(.07,.19,.13);
        vec3 floorCol=uSeason<.5?vec3(.95,.97,1.):uSeason<1.5?mix(vec3(.44,.44,.30),vec3(.96,.97,1.),smoothstep(.40,.62,h+.20*(hollow-.5))):vec3(.34,.40,.22);
        float cover=mix(uSeason<.5?.46:.90,uSeason<.5?.86:.96,fir)*wood;
        cover*=smoothstep(.10,.44,crown+.42*wood);
        vec3 c=mix(floorCol,mix(leaf,needle,fir)*(.72+.56*crown),cover);
        c=mix(c,vec3(.36,.36,.40),smoothstep(.62,.86,steep)*.55);
        float run=max(max(piste(vec2(.265,.372),.010,.30,.0036,.4),piste(vec2(.265,.372),-.013,.28,.0030,2.)),
                  max(max(piste(vec2(.753,.551),.018,.44,.0046,1.),piste(vec2(.753,.551),-.012,.46,.0040,3.1)),piste(vec2(.760,.50),.034,.36,.0034,5.)));
        c=mix(c,uSeason<.5?vec3(1.):vec3(.47,.58,.30),run*.92);
        float sun=max(dot(n,uSun),0.);
        vec3 light=mix(vec3(.38,.47,.62)+uSunCol*sun*.86,vec3(.055,.085,.17)+vec3(.10,.13,.20)*sun,uNight);
        c*=light*mix(.62,1.10,hollow);
        c+=run*uNight*vec3(.62,.58,.46)*(uSeason<.5?1.:.18)*(.55+.45*smoothstep(.2,.9,sin(u.y*560.)));
        // Aerial perspective: haze pools in the valleys and by the plain.
        float haze=mix(.30,.40,uNight)+.42*exp(-max(q.y,0.)/95.);
        vec3 air=uFog+uNight*mix(vec3(.030,.085,.12),vec3(.14,.035,.085),smoothstep(-.7,.7,normalize(w-cameraPosition).z))*.55;
        gl_FragColor=vec4(mix(c,air,clamp(haze,0.,.96)),1.);
      }`
  });
  const beacons = new T.Group(); range.add(beacons);
  loadParts('mountains').then(parts => {
    const m = parts.get('Range');
    uniforms.uRelief.value = m.material.map; m.material.map.colorSpace = T.NoColorSpace; m.material.map.needsUpdate = true;
    m.material = material; m.userData.noShadow = true; m.frustumCulled = false; m.renderOrder = -19;
    m.removeFromParent(); range.add(m);
    for (const name of ['Masts', 'Summit']) {
      const p = parts.get(name); if (!p) continue;
      p.material = new T.MeshBasicMaterial({vertexColors: true, fog: false}); p.userData.noShadow = true;
      p.removeFromParent(); range.add(p);
    }
  }).catch(e => console.warn('Using the plain horizon', e));
  return {
    // Filtered copy of the dome for physically based reflections.
    bake(renderer) {
      filter ??= new T.PMREMGenerator(renderer);
      const next = filter.fromScene(studio, 0, .1, 100);
      setEnvironment(next.texture); baked?.dispose(); baked = next;
    },
    set(tm, seasonIndex, night, fog) {
      uniforms.uGround.value.setHex(night ? (seasonIndex ? 0x10141f : 0x33415f) : seasonIndex ? 0x6b6c68 : 0xc3ccd6);
      uniforms.uNight.value = Number(night); uniforms.uSeason.value = seasonIndex;
      uniforms.uFog.value.setHex(fog); uniforms.uSun.value.fromArray(tm.sunDir).normalize(); uniforms.uSunCol.value.setHex(tm.sunColor); uniforms.uWarm.value = night ? 0 : tm.warm ?? 0; if (tm.zenith) uniforms.uZenith.value.setHex(tm.zenith); else uniforms.uZenith.value.setRGB(.19, .42, .74);
    },
    update(camera, state, time, underground, afar = false) {
      uniforms.uTime.value = time; dome.position.copy(camera.position); dome.visible = !underground; dome.scale.setScalar(10);
      range.visible = !underground && !afar; range.position.set(state.x * .25, state.y * .08, state.z * .25);
    }
  };
}
