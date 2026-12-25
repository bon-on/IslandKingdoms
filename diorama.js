// Orthographic tabletop, with the original canvas as a fallback on non-WebGL devices.
const compactDevice =
  matchMedia("(pointer:coarse)").matches ||
  Math.min(innerWidth, innerHeight) < 610;
function createDiorama(canvas) {
  const T = THREE;
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: !compactDevice,
    alpha: false,
  });
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-5, 5, 4, -4, 0.1, 90);
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, compactDevice ? 1.35 : 1.75),
  );
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const sun = new T.DirectionalLight(0xffedc6, 2.05);
  sun.position.set(-5, 9, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(
    compactDevice ? 512 : 1024,
    compactDevice ? 512 : 1024,
  );
  Object.assign(sun.shadow.camera, {
    left: -5,
    right: 5,
    top: 5,
    bottom: -5,
    near: 0.1,
    far: 25,
  });
  sun.shadow.normalBias = 0.014;
  sun.shadow.bias = -0.00025;
  scene.add(sun, new T.HemisphereLight(0xfff8eb, 0x9ac4de, 1.72));
  const ocean = new T.Mesh(
    new T.PlaneGeometry(120, 120),
    new T.ShaderMaterial({
      uniforms: { clock: { value: 0 }, shore: { value: 2.7 } },
      vertexShader: `varying vec3 p;
    void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec3 p;uniform float clock;uniform float shore;
    void main(){
      vec2 w=p.xz;
      float d=length(w)+.2*sin(w.x*4.)+.18*sin(w.y*3.);
      float light=.5+.5*cos(w.x*1.2+w.y*.6+sin(w.y*2.));
      vec3 col=mix(vec3(.045,.37,.57),vec3(.065,.60,.73),.3+.4*light);
      col=mix(col,vec3(.18,.83,.79),1.-smoothstep(shore,shore+2.1,d));
      float wave=sin(w.y*36.+sin(w.x*5.+clock)*2.+clock*1.8);
      float crest=smoothstep(.92,1.,wave)*smoothstep(.77,1.,sin(w.x*13.+cos(w.y*9.+clock)+clock));
      gl_FragColor=vec4(col+crest*.18+.014*wave,1.);
    }`,
    }),
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -0.27;
  scene.add(ocean);
  const drops = [];
  for (let i = 0; i < (compactDevice ? 180 : 550); i++) {
    const x = Math.sin(i * 831.3) * 6,
      y = (i % 43) / 10,
      z = Math.cos(i * 591.7) * 6;
    drops.push(x, y, z, x + 0.045, y - 0.14, z);
  }
  const rainGeometry = new T.BufferGeometry();
  rainGeometry.setAttribute("position", new T.Float32BufferAttribute(drops, 3));
  const rain = new T.LineSegments(
    rainGeometry,
    new T.LineBasicMaterial({
      color: 0xddefff,
      transparent: true,
      opacity: 0.55,
    }),
  );
  scene.add(rain);
  const ground = new T.Group(),
    moving = new T.Group();
  scene.add(ground, moving);
  const picker = new T.Raycaster(),
    pointer = new T.Vector2();
  const materials = new Map(),
    geometries = new Map(),
    models = new Map();
  const tiles = [],
    islets = [],
    mills = [];
  const shared = (map, key, build) => {
    if (!map.has(key)) map.set(key, build());
    return map.get(key);
  };
  function mesh(parent, geometry, color, x, y, z) {
    const material = shared(
      materials,
      color,
      () => new T.MeshLambertMaterial({ color, flatShading: true }),
    );
    const m = new T.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function prism(parent, r1, r2, h, color, y, n = 6) {
    const geo = shared(
      geometries,
      [r1, r2, h, n].join(","),
      () => new T.CylinderGeometry(r1, r2, h, n),
    );
    return mesh(parent, geo, color, 0, y, 0);
  }
  // Bake rigid details once per model, keeping the windmill rotor independent.
  const painted = new T.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
  });
  function bake(root) {
    root.updateWorldMatrix(true, true);
    const inverse = root.matrixWorld.clone().invert();
    const positions = [],
      colors = [],
      point = new T.Vector3(),
      faces = [];
    const matrix = new T.Matrix4();
    root.traverse((node) => {
      if (!node.isMesh) return;
      for (let parent = node.parent; parent !== root; parent = parent.parent)
        if (parent.name === "blades") return;
      const { index, attributes } = node.geometry;
      matrix.multiplyMatrices(inverse, node.matrixWorld);
      const offset = positions.length / 3;
      for (let i = 0; i < attributes.position.count; i++) {
        point.fromBufferAttribute(attributes.position, i).applyMatrix4(matrix);
        positions.push(point.x, point.y, point.z);
        const c = node.material.color;
        colors.push(c.r, c.g, c.b);
      }
      for (let i = 0; i < (index?.count ?? attributes.position.count); i++)
        faces.push(offset + (index ? index.getX(i) : i));
    });
    const blades = root.getObjectByName("blades");
    if (blades && blades !== root) {
      root.attach(blades);
      bake(blades);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(positions, 3),
    );
    geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    root.clear();
    root.add(new T.Mesh(geometry, painted));
    if (blades && blades !== root) root.add(blades);
    return root;
  }
  function model(kind, level = 1) {
    const template = shared(models, kind + level, () => bake(makeModel(kind, level)));
    const copy = template.clone();
    // Animations scale relative to the size the model was made for.
    copy.userData.size = copy.scale.clone();
    copy.traverse((node) => {
      if (node.isMesh) node.castShadow = node.receiveShadow = true;
      if (node.name === "blades") mills.push(node);
    });
    return copy;
  }
  const ship = model("ship");
  const escort=model("ship");
  moving.add(ship,escort);
  const grass = [0x98ca54, 0xa5cf58, 0x9ac854, 0x8ac152];
  const pebble = new T.DodecahedronGeometry(1);
  const glow = (color, opacity) =>
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    });
  // A soft cone that fades with distance from the lamp.
  const beamGeometry = new T.CylinderGeometry(0.26, 0.03, 2.2, 18, 1, true);
  beamGeometry.translate(0, 1.1, 0);
  beamGeometry.rotateZ(-Math.PI / 2);
  const beamMaterial = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    vertexShader: `varying float v;void main(){v=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying float v;void main(){float a=pow(1.-v,1.3)*.34;gl_FragColor=vec4(vec3(1.,.93,.6)*a,a);}`,
  });
  const lampMaterial = glow(0xffe58a, 0.75);
  const pip = new T.OctahedronGeometry(0.045);
  // Plinth of an upgraded building, level 2 to 5: grey stone, white, amber, gold.
  const plinths = [0xaebac0, 0xfff6e0, 0xf0a53a, 0xffd21f];
  const lampGeometry = new T.SphereGeometry(0.11, 12, 8);
  const beams = [],
    gems = [],
    sites = [];
  let reach = 3;
  function buildIsland(s, level) {
    reach = Math.max(
      3,
      ...s.tiles.map((t) => Math.hypot(t.q + t.r / 2, (t.r * Math.sqrt(3)) / 2)),
    );
    // Shadows and shallow water grow with the island.
    const span = Math.max(5, reach + 2);
    Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span });
    sun.shadow.camera.updateProjectionMatrix();
    ocean.material.uniforms.shore.value = reach - 0.3;
    ground.clear();
    tiles.length = 0;
    islets.length = 0;
    mills.length = 0;
    beams.length = 0;
    gems.length = 0;
    sites.length = 0;
    s.tiles.forEach((tile, i) => {
      const g = new T.Group();
      const height =
        tile.terrain === "rock"
          ? 0.11
          : tile.terrain === "forest"
            ? 0.055
            : 0.01;
      g.position.set(tile.q + tile.r / 2, height, (tile.r * Math.sqrt(3)) / 2);
      g.userData.baseY = height;
      ground.add(g);
      const color =
        tile.terrain === "rock"
          ? 0xa3b778
          : tile.terrain === "forest"
            ? 0x70ad4b
            : grass[i % 4];
      prism(g, 0.63, 0.68, 0.07, 0x91e6d4, -0.292 - height);
      prism(g, 0.59, 0.635, 0.12, 0xfad589, -0.212 - height);
      prism(g, 0.572, 0.596, 0.15 + height, 0xb47c4b, -0.122 - height / 2);
      const top = prism(g, 0.564, 0.578, 0.086, color, -0.043);
      const kind =
        tile.building || tile.work?.kind || (tile.terrain === "grass" ? null : tile.terrain);
      let asset = null;
      if (kind) {
        const grade = tile.building ? Sim.levelOf(tile) : 1;
        asset = model(kind, grade);
        asset.rotation.y = tile.building || tile.work ? 0 : i * 2;
        g.add(asset);
        if (tile.building && (level > 0 || grade > 1)) {
          const foundation = prism(
            g,
            grade > 1 ? 0.45 : 0.38,
            grade > 1 ? 0.48 : 0.4,
            0.045,
            grade > 1 ? plinths[grade - 2] : level >= 2 ? 0xe6bb77 : 0xc6a376,
            0.022,
          );
          asset.position.y = 0.045;
          // Only the castle flies the kingdom's flag: on every building it
          // would look like an upgrade.
          if (level >= 2 && kind === "hall") {
            const pole = prism(g, 0.012, 0.015, 0.48, 0x714333, 0.24, 5);
            pole.position.x = 0.33;
            const flag = mesh(
              g,
              standardBox,
              level >= 3 ? 0xffc038 : 0x2672b7,
              0.405,
              0.424,
              0,
            );
            flag.scale.set(0.15, 0.1, 0.016);
          }
          if (kind === "hall") castleRank(g, Sim.rankOf(s));
          if (level >= 3 && kind === "hall") {
            for (const x of [-0.32, 0.32]) {
              const tower = prism(g, 0.08, 0.09, 0.36, 0xffe7b4, 0.18, 8);
              tower.position.x = x;
              tower.position.z = 0.25;
              const crown = prism(g, 0.005, 0.11, 0.18, 0xffbd32, 0.45, 8);
              crown.position.x = x;
              crown.position.z = 0.25;
            }
          }
        }
      }
      if (tile.work) {
        scaffold(g, tile.building === "hall" ? 0.9 : 0.55);
        if (!tile.building) sites.push({ i, asset, step: -1 });
      }
      if (tile.building === "lighthouse") {
        const beam = new T.Group();
        beam.position.y = 0.66 + (level > 0 ? 0.045 : 0);
        for (const turn of [0, Math.PI]) {
          const ray = new T.Mesh(beamGeometry, beamMaterial);
          ray.rotation.y = turn;
          beam.add(ray);
        }
        const lamp = new T.Mesh(lampGeometry, lampMaterial);
        beam.add(lamp);
        g.add(beam);
        beams.push(beam);
      }
      const rank = Sim.levelOf(tile);
      if (tile.building && rank > 1) {
        // A pennant pole with one gold pip per upgrade, at the plinth's edge and
        // flying outward, clear of the building.
        const pole = prism(g, 0.011, 0.014, 0.5, 0x6d4030, 0.25, 5);
        pole.position.set(-0.44, 0.25, 0.14);
        for (let p = 0; p < rank - 1; p++) {
          const gem = mesh(g, pip, 0xffc52e, -0.44, 0.53 + p * 0.1, 0.14);
          gems.push(gem);
        }
        const banner = mesh(g, standardBox, rank >= 3 ? 0xffc038 : 0xd2493c, -0.5, 0.43, 0.14);
        banner.scale.set(0.11, 0.08, 0.012);
      }
      for (let j = 0; j < 5; j++) {
        const a = i * 3.7 + j * 1.257;
        const dot = mesh(
          g,
          pebble,
          j === 0 ? 0xffed96 : 0x679d39,
          Math.sin(a) * 0.41,
          0.015,
          Math.cos(a) * 0.41,
        );
        dot.scale.set(0.026, 0.025 + 0.018 * Math.sin(i + j), 0.026);
      }
      g.userData.index = i;
      tiles.push({ g, top, color, i, q: tile.q, r: tile.r, asset });
    });
    for (const [i, island] of s.realm.islands.entries()) {
      const angle = (2 * Math.PI * i) / s.realm.islands.length + 0.35;
      const g = new T.Group();
      g.position.set(Math.cos(angle) * (reach + 1.6), -0.12, Math.sin(angle) * (reach + 1.4));
      ground.add(g);
      islets.push(g);
      prism(g, 0.5, 0.63, 0.18, 0xfad791, -0.09);
      prism(g, 0.44, 0.48, 0.09, 0x80b952, 0.04);
      const asset = model(
        island.colonized ? "house" : island.discovered ? "forest" : "rock",
      );
      asset.scale.setScalar(0.8);
      asset.position.y = 0.09;
      g.add(asset);
      g.userData.island = i;
    }
  }
  // Poles and planks around a building the builders are working on.
  function scaffold(g, height) {
    const r = 0.36;
    for (const [x, z] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
      const pole = prism(g, 0.014, 0.018, height, 0x9a6a3c, height / 2, 5);
      pole.position.set(x, height / 2, z);
    }
    for (const y of [height * 0.5, height * 0.95])
      for (const [x, z, w, d] of [[0, -r, 2 * r, 0.05], [0, r, 2 * r, 0.05], [-r, 0, 0.05, 2 * r], [r, 0, 0.05, 2 * r]])
        mesh(g, standardBox, 0xd9a55f, x, y, z).scale.set(w, 0.022, d);
  }
  // Castle rank decorations: walls (Town), keep banners (City), golden crown (Capital).
  function castleRank(g, rank) {
    if (rank >= 2)
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
        const wall = mesh(g, standardBox, 0xd9c49a, Math.cos(a) * 0.43, 0.07, Math.sin(a) * 0.43);
        wall.scale.set(0.05, 0.1, 0.44);
        wall.rotation.y = -a;
        const post = prism(g, 0.045, 0.05, 0.16, 0xe8d6ad, 0.08, 6);
        post.position.set(Math.cos(a + Math.PI / 6) * 0.47, 0.08, Math.sin(a + Math.PI / 6) * 0.47);
      }
    if (rank >= 3)
      for (const [x, z] of [[-0.36, -0.2], [0.36, -0.2]]) {
        const keep = prism(g, 0.07, 0.08, 0.5, 0xf4e4c1, 0.25, 8);
        keep.position.set(x, 0.25, z);
        const roof = prism(g, 0.005, 0.1, 0.16, 0x3f6fa8, 0.58, 8);
        roof.position.set(x, 0.58, z);
      }
    if (rank >= 4) {
      const crown = prism(g, 0.12, 0.09, 0.08, 0xffc23a, 1.12, 8);
      crown.position.y = 1.12;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        mesh(g, pip, 0xff5a6e, Math.cos(a) * 0.11, 1.2, Math.sin(a) * 0.11);
      }
    }
  }
  const standardBox = new T.BoxGeometry();
  const drawWorkers = createWorkers(moving);
  // Construction pop-in and dust puffs.
  const spawns = new Map();
  const puffs = [];
  const puffGeometry = new T.IcosahedronGeometry(1, 0);
  for (let i = 0; i < 16; i++) {
    const puff = new T.Mesh(
      puffGeometry,
      new T.MeshLambertMaterial({ color: 0xfff4dc, transparent: true }),
    );
    puff.visible = false;
    puff.userData = { life: 0, v: new T.Vector3() };
    moving.add(puff);
    puffs.push(puff);
  }
  // New coastline rising out of the sea after a castle rank-up.
  const rises = new Map();
  function raise(index) {
    rises.set(index, performance.now() / 1000 + Math.random() * 0.5);
  }
  function celebrate(index) {
    spawns.set(index, performance.now() / 1000);
    const tile = Sim && lastState?.tiles[index];
    if (!tile) return;
    const x = tile.q + tile.r / 2,
      z = (tile.r * Math.sqrt(3)) / 2;
    puffs.forEach((puff, n) => {
      const a = (n / puffs.length) * Math.PI * 2 + Math.random() * 0.3;
      puff.position.set(x + Math.cos(a) * 0.3, 0.08, z + Math.sin(a) * 0.3);
      puff.userData.v.set(Math.cos(a) * 0.7, 0.5 + Math.random() * 0.6, Math.sin(a) * 0.7);
      puff.userData.life = 1;
      puff.visible = true;
    });
  }
  // Translucent preview of the chosen building under the cursor.
  const ghostMaterial = new T.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });
  let ghost = null,
    ghostKind = "";
  // A few gulls circling the island.
  const gulls = [];
  const wing = new T.BoxGeometry(0.22, 0.012, 0.07);
  wing.translate(0.11, 0, 0);
  for (let i = 0; i < 3; i++) {
    const bird = new T.Group();
    const body = mesh(bird, standardBox, 0xffffff, 0, 0, 0);
    body.scale.set(0.05, 0.045, 0.14);
    body.castShadow = false;
    for (const side of [-1, 1]) {
      const w = mesh(bird, wing, side < 0 ? 0xf3f3ee : 0xffffff, 0, 0, 0);
      w.scale.x = side;
      w.castShadow = false;
      w.userData.side = side;
    }
    bird.scale.setScalar(0.55);
    moving.add(bird);
    gulls.push(bird);
  }
  let lastState = null,
    lastClock = performance.now() / 1000;
  let stamp = "",
    angle = 0.32,
    target = 0.32,
    width = 0,
    height = 0;
  function draw(s, t, choice, castleHint) {
    const level = Realms.level(s);
    lastState = s;
    const key = [
      s.seed,
      level,
      Sim.rankOf(s),
      s.tiles.length,
      ...s.tiles.map((v) => v.building + (v.level || "") + (v.work ? "+" + v.work.kind : "")),
      ...s.realm.islands.map((v) => (v.colonized ? 2 : v.discovered ? 1 : 0)),
    ].join("|");
    if (stamp !== key) {
      buildIsland(s, level);
      renderer.shadowMap.needsUpdate = true;
      stamp = key;
    }
    const W = innerWidth,
      H = innerHeight;
    if (W !== width || H !== height) {
      renderer.setSize(W, H, false);
      width = W;
      height = H;
    }
    const top = document.querySelector("header").offsetHeight;
    const bottom = document.querySelector("footer").offsetHeight + 20;
    // Fit the whole island: the base island reaches ~3 units from the centre.
    const fit = Math.max(1, (reach + 1) / 4);
    unit = Math.max(14, Math.min(W / 7.95, (H - top - bottom) / 5.95) / fit) * scale;
    const vertical = (top - bottom) / 2 + (W < 610 ? 30 : 0) + panY;
    camera.left = (-W / 2 - panX) / unit;
    camera.right = (W / 2 - panX) / unit;
    camera.top = (H / 2 + vertical) / unit;
    camera.bottom = (-H / 2 + vertical) / unit;
    angle += (target - angle) * 0.14;
    camera.position.set(Math.sin(angle) * 12, 12, Math.cos(angle) * 12);
    camera.lookAt(0, 0.09, 0);
    camera.updateProjectionMatrix();
    const weather = s.realm.event?.type;
    rain.visible = weather === "storm";
    if (rain.visible) {
      const points = rainGeometry.attributes.position;
      for (let i = 0; i < points.count; i += 2) {
        const y = 4.3 - ((i * 0.05 + motionTime * 3.4) % 4.3);
        points.setY(i, y);
        points.setY(i + 1, y - 0.14);
      }
      points.needsUpdate = true;
    }
    const dusk=(1-Math.cos(s.elapsed*Math.PI/60))/2;
    sun.intensity = rain.visible ? 0.72 : 2.05-dusk*.85;
    sun.color.set(
      weather === "drought" ? 0xffb455 : rain.visible ? 0xadc8ff : 0xffedc6,
    );
    if(!weather)sun.color.lerp(new T.Color(0xf59775),dusk);
    const jobs = [],
      staff = { ...s.realm.jobs };
    // Same staffing order as Realms.production: highest level first.
    const byLevel = [...tiles].sort(
      (a, b) => Sim.levelOf(s.tiles[b.i]) - Sim.levelOf(s.tiles[a.i]) || a.i - b.i,
    );
    for (const { g, i } of byLevel) {
      const kind = s.tiles[i].building;
      if (staff[kind] > 0) {
        jobs.push({ g, role: kind });
        staff[kind]--;
      }
    }
    for (const { top, color, i } of tiles) {
      // Green: buildable now. Amber: right spot, but short on resources.
      const why = choice ? Sim.reason(s, i, choice) : "x";
      const glow = castleHint && !choice && s.tiles[i].building === "hall";
      const shade =
        i === hover || (glow && Math.sin(t * 5) > 0)
          ? 0xffdc69
          : !why
            ? 0xe0ed68
            : why.startsWith("Need more")
              ? 0xe8b27a
              : color;
      top.material = shared(
        materials,
        shade,
        () => new T.MeshLambertMaterial({ color: shade }),
      );
    }
    drawWorkers(
      s,
      motionTime,
      jobs,
      tiles,
      motionTime < studyUntil,
      angle,
    );
    ship.position.set(
      Math.sin(t * 0.09) * (reach + 1.08),
      -0.25 + Math.sin(t * 2) * 0.022,
      Math.cos(t * 0.09) * (reach + 1.08),
    );
    const dock=s.tiles.findIndex(tile=>tile.building==="port");
    escort.visible=false; // a second ship sailed with a retired trait
    if(dock>=0&&tiles[dock]){
      const berth=tiles[dock].g.position;
      const heading=Math.atan2(berth.x,berth.z);
      const berthRadius=Math.hypot(berth.x,berth.z)+0.86;
      const sail=(boat,voyage,lane)=>{
        const duration=voyage && Number.isFinite(voyage.duration) && voyage.duration>=voyage.left
          ? voyage.duration : voyage && Sim.routes[voyage.key].time;
        const progress=voyage?1-voyage.left/duration:0;
        const arc=Math.max(0,progress)*Math.PI*2;
        const r=berthRadius+lane+(reach+1.3-berthRadius)*Math.min(1,Math.sin(arc/2)*6);
        const course=heading+(lane?-arc:arc);
        boat.position.set(Math.sin(course)*r,ship.position.y,Math.cos(course)*r);
        boat.rotation.y=course+(lane?Math.PI:0);
      };
      sail(ship,s.voyage,0);
    }else ship.rotation.y = t * 0.09;
    ship.rotation.z = Math.sin(t * 2) * 0.035;
    escort.rotation.z=-ship.rotation.z;
    mills.forEach((m) => (m.rotation.z = motionTime * 0.85));
    const clock = performance.now() / 1000,
      dt = Math.min(0.1, clock - lastClock);
    lastClock = clock;
    let animating = false;
    for (const [index, start] of spawns) {
      const asset = tiles[index]?.asset;
      const k = (clock - start) / 0.6;
      if (!asset || k >= 1) {
        if (asset) asset.scale.copy(asset.userData.size);
        spawns.delete(index);
        animating = true;
        continue;
      }
      // Ease-out-back for a springy "plop".
      const e = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
      asset.scale
        .set(Math.max(0.01, e), Math.max(0.01, e * (0.6 + 0.4 * k)), Math.max(0.01, e))
        .multiply(asset.userData.size);
      animating = true;
    }
    // New buildings grow inside their scaffold, in steps so that shadows are
    // not redrawn every frame.
    for (const site of sites) {
      const work = s.tiles[site.i].work;
      if (!work) continue;
      const step = Math.floor(20 * (1 - work.left / work.total));
      if (step === site.step) continue;
      site.step = step;
      site.asset.scale.copy(site.asset.userData.size);
      site.asset.scale.y *= 0.12 + 0.88 * (step / 20);
      animating = true;
    }
    for (const [index, start] of rises) {
      const g = tiles[index]?.g;
      if (!g) continue; // the island rebuilds on the next frame
      const k = Math.min(1, Math.max(0, (clock - start) / 1.1));
      g.position.y = g.userData.baseY - 0.6 * Math.pow(1 - k, 3);
      if (k >= 1) rises.delete(index);
      animating = true;
    }
    if (animating) renderer.shadowMap.needsUpdate = true;
    for (const puff of puffs) {
      const u = puff.userData;
      if (u.life <= 0) continue;
      u.life -= dt * 1.25;
      u.v.y -= dt * 0.9;
      puff.position.addScaledVector(u.v, dt);
      u.v.multiplyScalar(1 - dt * 2.5);
      puff.scale.setScalar(0.05 + 0.07 * (1 - u.life));
      puff.material.opacity = Math.max(0, u.life * 0.85);
      puff.visible = u.life > 0;
    }
    for (const beam of beams) beam.rotation.y = motionTime * 0.9;
    for (const gem of gems) gem.rotation.y = motionTime * 2;
    gulls.forEach((bird, i) => {
      const a = motionTime * (0.22 + i * 0.05) + i * 2.1;
      const r = 2.2 + i * 0.7;
      bird.position.set(Math.cos(a) * r, 1.7 + i * 0.25 + Math.sin(a * 3) * 0.08, Math.sin(a) * r * 0.85);
      bird.rotation.y = -a;
      const flap = Math.sin(motionTime * (7 + i)) * 0.55;
      for (const part of bird.children)
        if (part.userData.side) part.rotation.z = part.userData.side * flap;
    });
    const spot =
      choice && hover >= 0 && !Sim.reason(s, hover, choice) ? tiles[hover] : null;
    if (spot) {
      if (ghostKind !== choice) {
        if (ghost) moving.remove(ghost);
        ghost = shared(models, choice + 1, () => bake(makeModel(choice))).clone();
        ghost.traverse((node) => {
          if (node.isMesh) {
            node.material = ghostMaterial;
            node.castShadow = node.receiveShadow = false;
          }
        });
        moving.add(ghost);
        ghostKind = choice;
      }
      ghost.visible = true;
      ghost.position.copy(spot.g.position);
      ghost.position.y += 0.05 + Math.sin(clock * 4) * 0.025;
    } else if (ghost) ghost.visible = false;
    ocean.material.uniforms.clock.value = motionTime;
    renderer.render(scene, camera);
  }
  function hit(x, y) {
    pointer.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2);
    picker.setFromCamera(pointer, camera);
    for (const item of picker.intersectObjects(ground.children, true)) {
      let node = item.object;
      while (node.parent !== ground) node = node.parent;
      if (node.userData.island !== undefined) return -2 - node.userData.island;
      if (node.userData.index !== undefined) return node.userData.index;
    }
    return -1;
  }
  return {
    draw,
    hit,
    point(i) {
      if(!tiles[i])return null;
      const p=tiles[i].g.getWorldPosition(new T.Vector3()).project(camera);
      return {x:(1+p.x)*innerWidth/2,y:(1-p.y)*innerHeight/2};
    },
    celebrate,
    raise,
    rotate: (step) => (target += (step * Math.PI) / 3),
    reset: () => (target = 0.32),
  };
}
