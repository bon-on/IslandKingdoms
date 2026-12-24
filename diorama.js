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
      uniforms: { clock: { value: 0 } },
      vertexShader: `varying vec3 p;
    void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec3 p;uniform float clock;
    void main(){
      vec2 w=p.xz;
      float d=length(w)+.2*sin(w.x*4.)+.18*sin(w.y*3.);
      float light=.5+.5*cos(w.x*1.2+w.y*.6+sin(w.y*2.));
      vec3 col=mix(vec3(.045,.37,.57),vec3(.065,.60,.73),.3+.4*light);
      col=mix(col,vec3(.18,.83,.79),1.-smoothstep(2.7,4.8,d));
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
  function model(kind) {
    const template = shared(models, kind, () => bake(makeModel(kind)));
    const copy = template.clone();
    copy.traverse((node) => {
      if (node.isMesh) node.castShadow = node.receiveShadow = true;
      if (node.name === "blades") mills.push(node);
    });
    return copy;
  }
  const ship = model("ship");
  moving.add(ship);
  const grass = [0x98ca54, 0xa5cf58, 0x9ac854, 0x8ac152];
  const pebble = new T.DodecahedronGeometry(1);
  function buildIsland(s, level) {
    ground.clear();
    tiles.length = 0;
    islets.length = 0;
    mills.length = 0;
    s.tiles.forEach((tile, i) => {
      const g = new T.Group();
      const height =
        tile.terrain === "rock"
          ? 0.11
          : tile.terrain === "forest"
            ? 0.055
            : 0.01;
      g.position.set(tile.q + tile.r / 2, height, (tile.r * Math.sqrt(3)) / 2);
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
        tile.building || (tile.terrain === "grass" ? null : tile.terrain);
      if (kind) {
        const asset = model(kind);
        asset.rotation.y = tile.building ? 0 : i * 2;
        g.add(asset);
        if (tile.building && level > 0) {
          const foundation = prism(
            g,
            0.38,
            0.4,
            0.045,
            level >= 2 ? 0xe6bb77 : 0xc6a376,
            0.022,
          );
          asset.position.y = 0.045;
          if (level >= 2) {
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
      tiles.push({ g, top, color, i, q: tile.q, r: tile.r });
    });
    for (const [i, island] of s.realm.islands.entries()) {
      const angle = (2 * Math.PI * i) / s.realm.islands.length + 0.35;
      const g = new T.Group();
      g.position.set(Math.cos(angle) * 4.6, -0.12, Math.sin(angle) * 4.4);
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
  const standardBox = new T.BoxGeometry();
  const drawWorkers = createWorkers(moving);
  let stamp = "",
    angle = 0.32,
    target = 0.32,
    width = 0,
    height = 0;
  function draw(s, t, choice) {
    const level = Realms.level(s);
    const key = [
      s.seed,
      level,
      ...s.tiles.map((v) => v.building),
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
    unit = Math.max(18, Math.min(W / 7.95, (H - top - bottom) / 5.95)) * scale;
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
    sun.intensity = rain.visible ? 0.72 : 2.05;
    sun.color.set(
      weather === "drought" ? 0xffb455 : rain.visible ? 0xadc8ff : 0xffedc6,
    );
    const jobs = [],
      staff = { ...s.realm.jobs };
    let hall;
    for (const { g, top, color, i } of tiles) {
      const kind = s.tiles[i].building;
      if (kind === "hall") hall = g;
      else if (staff[kind] > 0) {
        jobs.push({ g, role: kind });
        staff[kind]--;
      }
      const valid = choice && !Sim.reason(s, i, choice);
      const shade = i === hover ? 0xffdc69 : valid ? 0xe0ed68 : color;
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
      hall,
      tiles,
      motionTime < studyUntil,
      angle,
    );
    ship.position.set(
      Math.sin(t * 0.09) * 4.08,
      -0.25 + Math.sin(t * 2) * 0.022,
      Math.cos(t * 0.09) * 4.08,
    );
    ship.rotation.y = t * 0.09;
    ship.rotation.z = Math.sin(t * 2) * 0.035;
    mills.forEach((m) => (m.rotation.z = motionTime * 0.85));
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
    rotate: (step) => (target += (step * Math.PI) / 3),
    reset: () => (target = 0.32),
  };
}
