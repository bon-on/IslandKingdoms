// Each figure faces local +Z. One instance buffer holds every articulated part.
function createWorkers(scene) {
  const T = THREE;
  // Pull in edges and corners for a soft toy silhouette, sharing one mesh.
  const shape = new T.BoxGeometry(1, 1, 1, 2, 2, 2);
  const vertices = shape.attributes.position,
    v = new T.Vector3();
  for (let j = 0; j < vertices.count; j++) {
    v.fromBufferAttribute(vertices, j);
    v.setLength(0.5 + (v.length() - 0.5) * 0.42);
    vertices.setXYZ(j, v.x, v.y, v.z);
  }
  shape.computeVertexNormals();
  const batch = new T.InstancedMesh(shape, new T.MeshLambertMaterial(), 2048);
  batch.frustumCulled = false;
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(batch);
  const base = new T.Object3D(),
    joint = new T.Object3D(),
    part = new T.Object3D(),
    matrix = new T.Matrix4(),
    color = new T.Color();
  let n = 0;
  function pose(x, y, z, rx = 0, ry = 0, rz = 0) {
    joint.position.set(x, y, z);
    joint.rotation.set(rx, ry, rz);
    joint.updateMatrix();
    matrix.multiplyMatrices(base.matrix, joint.matrix);
  }
  function box(c, x, y, z, w, h, d, rx = 0, rz = 0) {
    if (n >= batch.instanceMatrix.count) return;
    part.position.set(x, y, z);
    part.scale.set(w, h, d);
    part.rotation.set(rx, 0, rz);
    part.updateMatrix();
    part.matrix.premultiply(matrix);
    batch.setMatrixAt(n, part.matrix);
    batch.setColorAt(n++, color.setHex(c));
  }
  function place(x, y, z, yaw) {
    base.position.set(x, y, z);
    base.rotation.y = yaw;
    base.updateMatrix();
    pose(0, 0, 0);
  }
  const skin = 0xffc890,
    brown = 0x743f29,
    ink = 0x18384b;
  function figure(role, t, i, walking) {
    const beat = Math.sin(t * 4 + i),
      cut = (1 + beat) / 2,
      stride = walking ? Math.sin(t * 10 + i) * 0.68 : 0;
    const shirt =
      {
        farm: 0xf95731,
        lumber: 0x167d76,
        quarry: 0x3676c8,
        study: 0x934db5,
        market: 0xd24960,
      }[role] || 0x2674ae;
    for (const side of [-1, 1]) {
      pose(side * 0.025, 0.09, 0, side * stride);
      box(ink, 0, -0.033, 0, 0.035, 0.071, 0.04);
      box(brown, 0, -0.074, 0.009, 0.042, 0.028, 0.064);
    }
    const bend =
      role === "farm" ? 0.65 * cut : role === "study" ? 0.24 : 0.09 * cut;
    pose(0, 0.085, 0, bend);
    box(shirt, 0, 0.05, 0, 0.119, 0.114, 0.102);
    box(0xffe69c, 0, 0.081, 0.045, 0.092, 0.023, 0.031);
    const blink = (t + i * 0.89) % 3.7 < 0.115;
    const hat =
      {
        farm: 0xffcc54,
        lumber: 0xda413a,
        quarry: 0xffab16,
        study: 0x353965,
        market: 0xe13e6a,
      }[role] || 0x3294db;
    pose(
      0,
      0.265 + 0.007 * Math.sin(t * 5 + i),
      0.015,
      bend * 0.66 - 0.21,
      0.18 * Math.sin(t * 2 + i),
      0.06 * Math.sin(t * 3 + i),
    );
    box(skin, 0, 0, 0, 0.166, 0.148, 0.151);
    box(brown, 0, 0.022, -0.048, 0.175, 0.128, 0.091);
    for (const side of [-1, 1]) {
      box(skin, side * 0.081, -0.008, 0, 0.033, 0.042, 0.036);
      box(ink, side * 0.032, 0.001, 0.071, 0.019, blink ? 0.005 : 0.029, 0.014);
      if (!blink)
        box(0xffffff, side * 0.032 - 0.003, 0.008, 0.079, 0.007, 0.008, 0.005);
      box(0xff8270, side * 0.052, -0.019, 0.063, 0.027, 0.013, 0.014);
      box(brown, side * 0.071, 0.028, 0.042, 0.023, 0.054, 0.039);
    }
    box(0x983b38, 0, -0.021, 0.075, 0.02, 0.009, 0.006);
    box(hat, 0, 0.073, -0.008, 0.184, 0.082, 0.173);
    box(
      role === "farm" ? 0xe89334 : hat,
      0,
      0.053,
      0.009,
      role === "farm" ? 0.248 : 0.195,
      0.028,
      role === "farm" ? 0.228 : 0.191,
    );
    if (role === "study") box(ink, 0, 0.107, 0, 0.223, 0.022, 0.217);
    else if (role === "quarry")
      box(0xfff8bd, 0, 0.078, 0.086, 0.046, 0.045, 0.019);
    else if (role === "farm") box(0xcc5636, 0, 0.078, 0, 0.184, 0.019, 0.175);
    else box(0xffefbd, 0, 0.123, -0.018, 0.05, 0.047, 0.05);
    for (const side of [-1, 1]) {
      let swing = side * -stride;
      if (role === "farm") swing = -0.95 + 0.48 * beat;
      if (role === "lumber" || role === "quarry") swing = -2.95 + 2.04 * cut;
      if (role === "study")
        swing = side === 1 ? -1.18 + 0.09 * Math.sin(t * 14) : -0.97;
      if (role === "market") swing = -1 + 0.4 * beat;
      pose(
        side * 0.061,
        0.17,
        0.008,
        swing,
        0,
        role === "farm" ? side * 0.35 * beat : 0,
      );
      box(shirt, 0, -0.031, 0, 0.036, 0.066, 0.044);
      box(skin, 0, -0.083, 0, 0.035, 0.051, 0.04);
      if (side === 1 && (role === "lumber" || role === "quarry")) {
        box(brown, 0, -0.128, 0, 0.019, 0.19, 0.018);
        box(
          0xc9e4ec,
          0,
          -0.21,
          -0.018,
          0.034,
          0.07,
          role === "lumber" ? 0.093 : 0.155,
        );
      }
      if (side === 1 && role === "farm") {
        box(brown, 0, -0.133, 0, 0.018, 0.095, 0.02);
        box(0xe1edf1, -0.04, -0.18, 0, 0.097, 0.02, 0.03);
        box(0xe1edf1, -0.09, -0.164, 0, 0.018, 0.055, 0.03, 0, -0.42);
      }
    }
    if (role === "study") {
      pose(0, 0.115, 0.117, 0.34);
      box(0xfff5ce, 0, 0, 0, 0.168, 0.012, 0.12);
      for (let r = 0; r < 3; r++)
        box(0x51768a, -0.023, 0.007, r * 0.024 - 0.03, 0.078, 0.003, 0.005);
      box(
        0xffb322,
        0.05 + 0.012 * beat,
        0.04,
        0,
        0.014,
        0.101,
        0.014,
        0,
        -0.35,
      );
    }
  }
  return function draw(s, t, jobs, hall, tiles, studying, angle) {
    n = 0;
    const clock = s.realm.cargoClock + s.realm.clock;
    for (let i = 0; i < Math.min(36, s.pop); i++) {
      const job = jobs[i],
        role = job?.role;
      if (job) {
        const p = job.g.position;
        const logging = role === "lumber";
        place(
          p.x +
            (logging
              ? 0.405
              : role === "farm"
                ? -0.12 + 0.145 * Math.sin(t * 1.45)
                : 0.08),
          p.y + 0.045,
          p.z + (logging ? -0.08 : 0.39),
          logging ? -1.99 : Math.PI,
        );
        figure(
          role,
          t,
          i,
          role === "farm" && Math.abs(Math.cos(t * 1.45)) > 0.5,
        );
      } else {
        const a = i * 2.4 + t * 0.43,
          r = 0.52 + (i % 3) * 0.13;
        place(
          hall.position.x + Math.sin(a) * r,
          0.07,
          hall.position.z + Math.cos(a) * r,
          a + Math.PI / 2,
        );
        figure("walk", t, i, true);
      }
    }
    if (studying) {
      const side = angle - 0.52;
      place(Math.sin(side) * 0.43, 0.145, Math.cos(side) * 0.43, angle);
      box(0xb78850, 0, -0.055, 0, 0.25, 0.11, 0.21);
      box(0xf1ca88, 0, -0.01, 0, 0.27, 0.022, 0.23);
      figure("study", t, 0, false);
    }
    for (const d of s.realm.deliveries) {
      const origin = tiles.find(
        (tile) => tile.q === d.from.q && tile.r === d.from.r,
      );
      if (!origin) continue;
      const p = origin.g.position;
      const f = freightRemaining(d, s.realm, s.elapsed);
      place(p.x * f, p.y * f + 0.09, 0.34 + p.z * f, Math.atan2(-p.x, -p.z));
      box(brown, 0, 0, 0, 0.15, 0.048, 0.17);
      box(
        { food: 0xffc942, wood: 0xae6941, stone: 0xbbced9, gold: 0xffa127 }[
          d.resource
        ],
        0,
        0.057,
        0,
        0.12,
        0.08,
        0.14,
      );
      for (const side of [-1, 1])
        box(ink, 0.082 * side, -0.025, 0, 0.026, 0.084, 0.084, clock * 5);
    }
    batch.count = n;
    batch.instanceMatrix.needsUpdate = true;
    if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
  };
}
// Predict the next one-second step, including storm onset and expiry.
function freightRemaining(d, realm, elapsed) {
  const storm =
    realm.event?.type === "storm" &&
    !realm.event.protected &&
    realm.event.left > 1;
  const starting =
    !realm.event &&
    realm.eventNumber % 3 === 1 &&
    !realm.prepared &&
    realm.nextEvent <= elapsed + 1;
  return (
    Math.max(0, d.left - realm.clock * (storm || starting ? 0.5 : 1)) / d.total
  );
}
