/* Original low-poly miniatures. Coordinates use one hex width as one unit. */
(function (global) {
  "use strict";

  var materials = {};
  function material(color) {
    if (!materials[color]) {
      materials[color] = new THREE.MeshStandardMaterial({
        color: color,
        roughness: 0.86,
        flatShading: true,
      });
    }
    return materials[color];
  }

  // level: 1-5. Each level of an upgradable building adds to its silhouette.
  global.makeModel = function makeModel(kind, level) {
    var group = new THREE.Group();
    var ivory = "#f5dfb4";
    var sandstone = "#d5b58c";
    var timber = "#81513b";
    var roofRed = "#d85e42";
    var slate = "#426d87";
    var gold = "#efbd55";

    function mesh(geometry, color, x, y, z, parent) {
      var object = new THREE.Mesh(geometry, material(color));
      object.position.set(x || 0, y || 0, z || 0);
      (parent || group).add(object);
      return object;
    }
    function box(x, y, z, width, height, depth, color, parent) {
      return mesh(
        new THREE.BoxGeometry(width, height, depth),
        color,
        x,
        y,
        z,
        parent,
      );
    }
    function cylinder(x, y, z, top, bottom, height, color, sides, parent) {
      return mesh(
        new THREE.CylinderGeometry(top, bottom, height, sides || 8),
        color,
        x,
        y,
        z,
        parent,
      );
    }
    function sphere(x, y, z, radius, color, parent) {
      return mesh(
        new THREE.IcosahedronGeometry(radius, 0),
        color,
        x,
        y,
        z,
        parent,
      );
    }
    function beam(a, b, radius, color, parent) {
      var start = new THREE.Vector3(a[0], a[1], a[2]);
      var end = new THREE.Vector3(b[0], b[1], b[2]);
      var delta = end.clone().sub(start);
      var object = cylinder(
        0,
        0,
        0,
        radius,
        radius,
        delta.length(),
        color,
        5,
        parent,
      );
      object.position.copy(start.add(end).multiplyScalar(0.5));
      object.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        delta.normalize(),
      );
      return object;
    }
    function triangle(points, color, parent) {
      var geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(points.flat(), 3),
      );
      geometry.computeVertexNormals();
      var object = mesh(geometry, color, 0, 0, 0, parent);
      // A second face keeps cloth visible when viewed from either side.
      var reverse = new THREE.BufferGeometry();
      reverse.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(
          [].concat(points[2], points[1], points[0]),
          3,
        ),
      );
      reverse.computeVertexNormals();
      mesh(reverse, color, 0, 0, 0, parent);
      return object;
    }
    function roof(x, y, z, width, depth, height, color) {
      var geometry = new THREE.BufferGeometry();
      var a = [-width / 2, 0, -depth / 2];
      var b = [width / 2, 0, -depth / 2];
      var c = [width / 2, 0, depth / 2];
      var d = [-width / 2, 0, depth / 2];
      var e = [0, height, -depth / 2];
      var f = [0, height, depth / 2];
      geometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(
          [a, e, b, d, c, f, a, d, f, a, f, e, b, e, f, b, f, c].flat(),
          3,
        ),
      );
      geometry.computeVertexNormals();
      mesh(geometry, color, x, y, z);
    }
    function windowAt(x, y, z, size) {
      box(x, y, z, size || 0.047, 0.075, 0.012, "#526a70");
      box(x, y, z + 0.008, 0.008, 0.07, 0.009, gold);
    }
    function flag(x, y, z, color) {
      beam([x, y - 0.05, z], [x, y + 0.12, z], 0.008, gold);
      triangle(
        [
          [x, y + 0.11, z],
          [x + 0.11, y + 0.075, z],
          [x, y + 0.025, z],
        ],
        color || "#ce493f",
      );
    }
    function tree(x, z, height, color) {
      cylinder(x, height * 0.19, z, 0.022, 0.03, height * 0.38, "#95664b", 5);
      for (var layer = 0; layer < 3; layer++) {
        var radius = height * (0.26 - layer * 0.045);
        cylinder(
          x,
          height * (0.4 + layer * 0.2),
          z,
          0,
          radius,
          height * 0.46,
          color,
          6,
        );
      }
    }
    function rock(x, z, size, color) {
      var stone = sphere(x, size * 0.47, z, size, color);
      stone.scale.set(1, 0.85, 0.8);
      stone.rotation.set(0.2, x * 8, 0.15);
    }
    function house(x, z, scale, color) {
      box(x, 0.19 * scale, z, 0.31 * scale, 0.36 * scale, 0.29 * scale, ivory);
      box(
        x,
        0.035 * scale,
        z,
        0.34 * scale,
        0.065 * scale,
        0.32 * scale,
        sandstone,
      );
      roof(
        x,
        0.37 * scale,
        z,
        0.38 * scale,
        0.37 * scale,
        0.19 * scale,
        color || roofRed,
      );
      box(
        x - 0.065 * scale,
        0.105 * scale,
        z + 0.151 * scale,
        0.067 * scale,
        0.18 * scale,
        0.018,
        timber,
      );
      windowAt(
        x + 0.07 * scale,
        0.23 * scale,
        z + 0.151 * scale,
        0.048 * scale,
      );
      box(
        x + 0.08 * scale,
        0.51 * scale,
        z - 0.07 * scale,
        0.045 * scale,
        0.17 * scale,
        0.05 * scale,
        sandstone,
      );
    }
    function tower(x, z, height, radius) {
      cylinder(x, height / 2, z, radius, radius * 1.07, height, ivory, 8);
      cylinder(
        x,
        height - 0.035,
        z,
        radius * 1.12,
        radius * 1.12,
        0.055,
        sandstone,
        8,
      );
      cylinder(x, height + 0.105, z, 0, radius * 1.36, 0.26, slate, 8);
      sphere(x, height + 0.245, z, 0.019, gold);
      windowAt(x, height * 0.6, z + radius * 0.97, 0.032);
    }

    switch (kind) {
      case "hall":
        box(0, 0.035, 0, 0.58, 0.07, 0.48, "#c3ad89");
        box(0, 0.27, -0.035, 0.38, 0.46, 0.32, ivory);
        roof(0, 0.5, -0.035, 0.44, 0.39, 0.23, slate);
        tower(-0.235, 0.16, 0.51, 0.086);
        tower(0.235, 0.16, 0.51, 0.086);
        tower(-0.195, -0.2, 0.65, 0.073);
        tower(0.195, -0.2, 0.65, 0.073);
        tower(0, -0.06, 0.8, 0.076);
        flag(0, 1.01, -0.06);
        box(0, 0.14, 0.132, 0.12, 0.22, 0.022, "#74513e");
        box(0, 0.14, 0.148, 0.012, 0.21, 0.012, gold);
        box(0, 0.05, 0.245, 0.16, 0.055, 0.15, sandstone);
        box(0, 0.022, 0.325, 0.21, 0.035, 0.09, "#e5d0ab");
        [-0.13, 0.13].forEach(function (x) {
          windowAt(x, 0.36, 0.132);
          box(x, 0.23, 0.148, 0.055, 0.14, 0.014, "#be4a3c");
          box(x, 0.29, 0.16, 0.055, 0.014, 0.018, gold);
        });
        break;
      case "house":
        house(-0.045, -0.015, 1.15);
        box(0.24, 0.07, 0.15, 0.13, 0.13, 0.11, "#b38250");
        sphere(0.24, 0.16, 0.15, 0.075, "#79a55f");
        break;
      case "farm":
        box(-0.08, 0.025, 0.11, 0.49, 0.04, 0.39, "#a37b45");
        for (var row = 0; row < 4; row++) {
          box(-0.08, 0.051, -0.025 + row * 0.09, 0.46, 0.015, 0.018, "#d8b15a");
          for (var stalk = 0; stalk < 5; stalk++) {
            var wx = -0.25 + stalk * 0.086;
            var wz = -0.025 + row * 0.09;
            cylinder(wx, 0.115, wz, 0.008, 0.008, 0.12, "#d6ad4c", 4);
            var grain = sphere(wx, 0.18, wz, 0.024, "#f6d276");
            grain.scale.set(0.7, 1.5, 0.7);
          }
        }
        cylinder(0.15, 0.28, -0.16, 0.075, 0.11, 0.54, ivory, 8);
        cylinder(0.15, 0.62, -0.16, 0, 0.12, 0.18, "#c96143", 8);
        var blades = new THREE.Group();
        blades.name = "blades";
        blades.position.set(0.15, 0.47, -0.065);
        group.add(blades);
        for (var blade = 0; blade < 4; blade++) {
          var arm = new THREE.Group();
          arm.rotation.z = (blade * Math.PI) / 2;
          blades.add(arm);
          box(0, 0.13, 0, 0.014, 0.28, 0.018, timber, arm);
          box(0.027, 0.16, 0.008, 0.05, 0.18, 0.009, "#f4e2b1", arm);
          for (var rung = 0; rung < 3; rung++)
            box(
              0.027,
              0.1 + rung * 0.055,
              0.016,
              0.05,
              0.006,
              0.01,
              "#b99a6c",
              arm,
            );
        }
        sphere(0.15, 0.47, -0.044, 0.029, gold);
        break;
      case "lumber":
        tree(-0.24, -0.16, 0.66, "#427d64");
        tree(0.2, -0.2, 0.79, "#679365");
        house(-0.035, 0.07, 0.8, "#af6747");
        for (var log = 0; log < 3; log++) {
          var timberLog = cylinder(
            0.22,
            0.04 + log * 0.043,
            0.16,
            0.032,
            0.032,
            0.24,
            "#96633f",
            8,
          );
          timberLog.rotation.z = Math.PI / 2;
          var cut = cylinder(
            0.343,
            0.04 + log * 0.043,
            0.16,
            0.027,
            0.027,
            0.005,
            "#edc790",
            8,
          );
          cut.rotation.z = Math.PI / 2;
        }
        break;
      case "quarry":
        rock(-0.16, -0.09, 0.22, "#aebcb7");
        rock(0.12, -0.06, 0.25, "#8eaaa8");
        rock(0.23, 0.17, 0.12, "#cbd0ba");
        box(-0.17, 0.055, 0.22, 0.23, 0.11, 0.13, "#c3c9b5");
        box(-0.17, 0.13, 0.22, 0.2, 0.04, 0.12, "#dee0c8");
        beam([-0.03, 0.03, 0.26], [0.07, 0.39, 0.15], 0.017, timber);
        beam([-0.015, 0.38, 0.15], [0.16, 0.39, 0.15], 0.018, "#788d8c");
        break;
      case "mine":
        rock(-0.12, -0.1, 0.3, "#8f8a86");
        rock(0.18, -0.12, 0.2, "#a59c94");
        // Timbered adit in the hillside with an ore cart on rails.
        box(-0.06, 0.12, 0.07, 0.26, 0.24, 0.05, "#2b2522");
        beam([-0.19, 0, 0.1], [-0.19, 0.27, 0.1], 0.022, timber);
        beam([0.07, 0, 0.1], [0.07, 0.27, 0.1], 0.022, timber);
        beam([-0.21, 0.27, 0.1], [0.09, 0.27, 0.1], 0.024, timber);
        box(0.08, 0.012, 0.25, 0.42, 0.012, 0.035, "#6c5a4c");
        box(0.08, 0.012, 0.33, 0.42, 0.012, 0.035, "#6c5a4c");
        box(0.18, 0.07, 0.29, 0.15, 0.08, 0.12, "#7a5038");
        sphere(0.15, 0.13, 0.28, 0.045, "#e07a3c");
        sphere(0.21, 0.13, 0.3, 0.04, "#b9643b");
        break;
      case "foundry":
        box(0, 0.035, 0, 0.56, 0.06, 0.44, sandstone);
        box(-0.07, 0.17, -0.04, 0.34, 0.24, 0.26, "#b9a58b");
        roof(-0.07, 0.29, -0.04, 0.38, 0.3, 0.14, "#8b4a32");
        cylinder(0.17, 0.3, -0.1, 0.06, 0.075, 0.5, "#8f8172", 8);
        cylinder(0.17, 0.57, -0.1, 0.075, 0.06, 0.05, "#5f5650", 8);
        // Glowing crucible and fresh bronze ingots.
        cylinder(0.15, 0.1, 0.15, 0.08, 0.06, 0.1, "#5a4a40", 8);
        cylinder(0.15, 0.155, 0.15, 0.06, 0.06, 0.012, "#ffb347", 10);
        [-0.2, -0.08].forEach(function (x, n) {
          box(x, 0.085, 0.18 + n * 0.02, 0.1, 0.04, 0.05, "#d0843c");
        });
        break;
      case "bloomery":
        box(0, 0.035, 0, 0.56, 0.06, 0.44, "#a99d8c");
        // Squat clay furnace with a fiery mouth, charcoal pile and anvil.
        cylinder(-0.06, 0.22, -0.05, 0.1, 0.19, 0.34, "#9c6a4b", 10);
        cylinder(-0.06, 0.4, -0.05, 0.07, 0.1, 0.04, "#6e4b37", 10);
        box(-0.06, 0.12, 0.12, 0.1, 0.09, 0.04, "#ff7a2e");
        sphere(0.2, 0.08, -0.12, 0.09, "#3a3533");
        sphere(0.26, 0.07, -0.02, 0.06, "#2e2a29");
        box(0.18, 0.09, 0.16, 0.14, 0.05, 0.07, "#5d6870");
        box(0.18, 0.05, 0.16, 0.06, 0.06, 0.05, "#4a4f55");
        [-0.25, -0.15].forEach(function (x) {
          box(x, 0.08, 0.18, 0.08, 0.035, 0.045, "#8fa1ad");
        });
        break;
      case "school":
        box(0, 0.03, 0, 0.56, 0.05, 0.44, sandstone);
        box(0, 0.16, -0.05, 0.42, 0.22, 0.26, "#e9dcc0");
        roof(0, 0.27, -0.05, 0.46, 0.3, 0.13, "#3f6fa8");
        box(0, 0.42, -0.05, 0.09, 0.1, 0.09, "#e9dcc0");
        roof(0, 0.47, -0.05, 0.11, 0.11, 0.07, "#3f6fa8");
        sphere(0, 0.41, -0.005, 0.025, gold);
        windowAt(-0.12, 0.17, 0.085, 0.04);
        windowAt(0.12, 0.17, 0.085, 0.04);
        box(0, 0.1, 0.085, 0.07, 0.12, 0.012, timber);
        break;
      case "temple":
        box(0, 0.03, 0, 0.58, 0.05, 0.46, "#efe5cf");
        box(0, 0.07, 0, 0.5, 0.04, 0.38, "#f6efdf");
        [-0.18, -0.06, 0.06, 0.18].forEach(function (x) {
          cylinder(x, 0.2, 0.13, 0.025, 0.03, 0.22, "#fbf6ea", 8);
        });
        box(0, 0.19, -0.06, 0.4, 0.22, 0.22, "#f1e6cf");
        roof(0, 0.31, 0.02, 0.48, 0.36, 0.1, "#c9a14a");
        sphere(0, 0.42, 0.02, 0.03, gold);
        break;
      case "tower":
        box(0, 0.03, 0, 0.44, 0.05, 0.44, "#b9b3a6");
        cylinder(0, 0.3, 0, 0.13, 0.16, 0.5, "#a9a397", 8);
        cylinder(0, 0.58, 0, 0.17, 0.15, 0.06, "#bdb7aa", 8);
        for (var m = 0; m < 6; m++) {
          var a = (m / 6) * Math.PI * 2;
          box(Math.cos(a) * 0.14, 0.64, Math.sin(a) * 0.14, 0.05, 0.05, 0.05, "#bdb7aa");
        }
        flag(0, 0.74, 0, "#b8322c");
        box(0, 0.12, 0.15, 0.06, 0.12, 0.012, timber);
        break;
      case "barracks":
        box(0, 0.03, 0, 0.6, 0.05, 0.46, "#c9b48c");
        // Long timber hall, a watchtower and a weapon rack.
        box(-0.05, 0.15, -0.1, 0.42, 0.2, 0.2, "#a8744c");
        roof(-0.05, 0.25, -0.1, 0.46, 0.24, 0.13, "#6b3b2c");
        box(-0.05, 0.11, 0.005, 0.08, 0.12, 0.012, "#4a2c20");
        box(0.24, 0.24, -0.14, 0.12, 0.42, 0.12, "#8f6a4a");
        box(0.24, 0.47, -0.14, 0.16, 0.04, 0.16, "#6b3b2c");
        flag(0.24, 0.62, -0.14, "#b8322c");
        box(-0.24, 0.1, 0.16, 0.16, 0.012, 0.02, timber);
        [-0.3, -0.25, -0.2].forEach(function (x) {
          beam([x, 0.03, 0.16], [x, 0.24, 0.16], 0.006, "#8a6a44");
          cylinder(x, 0.26, 0.16, 0, 0.012, 0.04, "#cfd6da", 4);
        });
        break;
      case "market":
        box(0, 0.035, 0, 0.58, 0.055, 0.43, sandstone);
        [-0.23, 0.23].forEach(function (x) {
          [-0.15, 0.15].forEach(function (z) {
            cylinder(x, 0.23, z, 0.012, 0.012, 0.42, timber, 5);
          });
        });
        for (var stripe = 0; stripe < 7; stripe++) {
          var canopy = box(
            -0.24 + stripe * 0.08,
            0.43,
            0,
            0.08,
            0.025,
            0.4,
            stripe % 2 ? "#f6dfa7" : "#cb5141",
          );
          canopy.rotation.x = 0.12;
          cylinder(
            -0.24 + stripe * 0.08,
            0.391,
            0.2,
            0.034,
            0.034,
            0.07,
            stripe % 2 ? "#f6dfa7" : "#bd4438",
            6,
          );
        }
        box(0, 0.14, 0.08, 0.48, 0.19, 0.19, "#ad794c");
        box(0, 0.245, 0.08, 0.51, 0.025, 0.22, "#d8ae6a");
        for (var fruit = 0; fruit < 9; fruit++)
          sphere(
            -0.2 + (fruit % 5) * 0.095,
            0.285,
            0.04 + Math.floor(fruit / 5) * 0.08,
            0.034,
            fruit % 2 ? "#ebbd54" : "#c96942",
          );
        break;
      case "port":
        box(0, 0.075, 0.02, 0.67, 0.055, 0.43, "#a77b4b");
        for (var plank = 0; plank < 8; plank++)
          box(
            -0.29 + plank * 0.083,
            0.11,
            0.02,
            0.074,
            0.023,
            0.44,
            plank % 2 ? "#d7ac72" : "#c99b61",
          );
        [-0.29, 0.29].forEach(function (x) {
          [-0.15, 0.21].forEach(function (z) {
            cylinder(x, 0.125, z, 0.025, 0.03, 0.25, timber, 6);
          });
        });
        box(-0.21, 0.2, -0.04, 0.15, 0.17, 0.14, "#c89353");
        box(-0.21, 0.2, 0.04, 0.15, 0.025, 0.012, "#875a39");
        beam([0.05, 0.12, -0.1], [0.05, 0.65, -0.1], 0.013, timber);
        beam([0.05, 0.6, -0.1], [0.31, 0.6, -0.1], 0.01, timber);
        triangle(
          [
            [0.07, 0.59, -0.1],
            [0.3, 0.59, -0.1],
            [0.07, 0.25, -0.1],
          ],
          "#f9eac5",
        );
        break;
      case "lighthouse":
        cylinder(0, 0.05, 0, 0.21, 0.25, 0.1, sandstone, 10);
        cylinder(0, 0.32, 0, 0.105, 0.15, 0.53, ivory, 10);
        cylinder(0, 0.29, 0, 0.129, 0.137, 0.1, "#cc664d", 10);
        cylinder(0, 0.59, 0, 0.16, 0.16, 0.045, "#718584", 10);
        cylinder(0, 0.68, 0, 0.105, 0.105, 0.15, "#f3ce6e", 8);
        [-1, 1].forEach(function (side) {
          box(side * 0.085, 0.68, 0.065, 0.014, 0.16, 0.014, timber);
        });
        cylinder(0, 0.8, 0, 0, 0.17, 0.16, "#c15440", 8);
        sphere(0, 0.895, 0, 0.024, gold);
        windowAt(0, 0.4, 0.123);
        break;
      case "ship":
        var hull = sphere(0, 0.13, 0, 0.3, "#83563e");
        hull.scale.set(0.62, 0.4, 1.2);
        box(0, 0.21, 0, 0.25, 0.045, 0.5, "#deb77c");
        box(0, 0.275, -0.14, 0.16, 0.12, 0.16, ivory);
        roof(0, 0.34, -0.14, 0.2, 0.19, 0.07, roofRed);
        beam([0, 0.23, 0.035], [0, 0.86, 0.035], 0.015, timber);
        beam([-0.24, 0.74, 0.035], [0.24, 0.74, 0.035], 0.01, timber);
        triangle(
          [
            [-0.235, 0.73, 0.04],
            [0.235, 0.73, 0.04],
            [0.17, 0.38, 0.09],
          ],
          "#fff0ca",
        );
        triangle(
          [
            [-0.235, 0.73, 0.04],
            [0.17, 0.38, 0.09],
            [-0.17, 0.38, 0.09],
          ],
          "#f0dab0",
        );
        beam([0, 0.83, 0.035], [0, 0.24, 0.34], 0.005, "#c5ad80");
        triangle(
          [
            [0, 0.8, 0.045],
            [0, 0.3, 0.32],
            [0, 0.3, 0.08],
          ],
          "#f3e3bd",
        );
        flag(0, 0.85, 0.035);
        break;
      case "forest":
        tree(-0.19, -0.17, 0.67, "#51826b");
        tree(0.13, -0.19, 0.85, "#3a7564");
        tree(-0.23, 0.12, 0.6, "#7d9d64");
        tree(0.04, 0.15, 0.74, "#4b8b70");
        tree(0.27, 0.09, 0.53, "#99aa6d");
        rock(-0.07, 0.3, 0.055, "#b8c1a5");
        break;
      case "rock":
        rock(-0.15, -0.1, 0.23, "#a9b6ae");
        rock(0.13, -0.06, 0.28, "#8fa8a4");
        rock(0.17, 0.2, 0.17, "#c6cab5");
        rock(-0.2, 0.2, 0.105, "#a2b2a5");
        break;
    }
    // What each upgrade adds, for levels 2, 3, 4 and 5 (they add up).
    function silo(x, z, height, cap) {
      cylinder(x, height / 2, z, 0.06, 0.065, height, "#e3d3b0", 8);
      cylinder(x, height * 0.6, z, 0.066, 0.066, 0.025, "#8d6a4a", 8);
      cylinder(x, height + 0.045, z, 0.01, 0.075, 0.09, cap, 8);
    }
    function chimney(x, z, height, color) {
      cylinder(x, height / 2, z, 0.045, 0.062, height, color, 8);
      cylinder(x, height, z, 0.062, 0.05, 0.05, "#5f5650", 8);
    }
    function ingots(x, z, color) {
      box(x - 0.035, 0.08, z, 0.06, 0.04, 0.1, color);
      box(x + 0.035, 0.08, z, 0.06, 0.04, 0.1, color);
      box(x, 0.12, z, 0.06, 0.04, 0.1, color);
    }
    // A slim tower with a golden roof and flag marks the highest level.
    function goldTower(x, z, height) {
      cylinder(x, height / 2, z, 0.065, 0.075, height, ivory, 8);
      cylinder(x, height * 0.72, z, 0.075, 0.075, 0.04, gold, 8);
      cylinder(x, height + 0.1, z, 0, 0.1, 0.22, "#ffc52e", 8);
      flag(x, height + 0.24, z);
    }
    function logs(x, z) {
      for (var n = 0; n < 3; n++) {
        var trunk = cylinder(x + (n === 2 ? 0 : n * 0.07 - 0.035), n === 2 ? 0.095 : 0.035, z, 0.034, 0.034, 0.2, "#96633f", 8);
        trunk.rotation.x = Math.PI / 2;
      }
    }
    function wheel(x, y, z, radius, color) {
      cylinder(x, y, z, radius, radius, 0.018, color, 12).rotation.x = Math.PI / 2;
      cylinder(x, y, z, 0.02, 0.02, 0.04, gold, 6).rotation.x = Math.PI / 2;
    }
    var upgrades = {
      house: [
        function () { house(0.21, -0.15, 0.78, "#c98a3f"); },
        function () { tower(-0.25, -0.2, 0.66, 0.075); },
        function () { house(-0.25, 0.2, 0.62, slate); },
        function () { goldTower(0.02, -0.26, 0.9); },
      ],
      farm: [
        function () { house(-0.12, -0.2, 0.7, "#b5483a"); },
        function () { silo(-0.31, -0.16, 0.5, "#7f98a3"); },
        function () { silo(-0.2, -0.32, 0.66, "#7f98a3"); logs(0.28, 0.2); },
        function () { goldTower(0.02, -0.33, 0.86); },
      ],
      lumber: [
        function () { logs(-0.27, 0.2); logs(-0.12, 0.3); },
        function () {
          box(0.06, 0.08, 0.29, 0.26, 0.03, 0.1, timber);
          wheel(0.06, 0.15, 0.29, 0.1, "#c9d3d6");
        },
        function () { house(0.24, -0.04, 0.82, "#5f8a4c"); },
        function () { goldTower(-0.26, 0.0, 0.92); },
      ],
      quarry: [
        function () {
          box(0.02, 0.055, 0.3, 0.13, 0.11, 0.11, "#e8e2cc");
          box(0.15, 0.055, 0.3, 0.11, 0.11, 0.11, "#d3d2be");
          box(0.08, 0.16, 0.3, 0.13, 0.1, 0.1, "#f0ead6");
        },
        function () {
          beam([-0.3, 0, -0.1], [-0.12, 0.8, -0.02], 0.02, timber);
          beam([0.04, 0, -0.2], [-0.12, 0.8, -0.02], 0.02, timber);
          beam([-0.12, 0.78, -0.02], [0.24, 0.66, 0.14], 0.018, timber);
          beam([0.24, 0.66, 0.14], [0.24, 0.42, 0.14], 0.006, "#59606a");
          box(0.24, 0.38, 0.14, 0.1, 0.08, 0.1, "#f0ead6");
        },
        function () { house(-0.27, 0.12, 0.72, slate); },
        function () { goldTower(0.1, -0.28, 0.9); },
      ],
      mine: [
        function () {
          box(-0.25, 0.07, 0.29, 0.13, 0.08, 0.11, "#7a5038");
          sphere(-0.27, 0.13, 0.28, 0.045, "#e07a3c");
          sphere(-0.22, 0.13, 0.3, 0.04, "#f09a4c");
        },
        function () {
          beam([0.04, 0, -0.02], [0.17, 0.8, -0.1], 0.02, timber);
          beam([0.31, 0, -0.02], [0.17, 0.8, -0.1], 0.02, timber);
          beam([0.17, 0, -0.3], [0.17, 0.8, -0.1], 0.02, timber);
          wheel(0.17, 0.76, -0.06, 0.1, "#59606a");
        },
        function () { house(-0.29, -0.02, 0.74, "#8b4a32"); },
        function () { goldTower(-0.08, -0.28, 0.92); },
      ],
      foundry: [
        function () { chimney(0.05, -0.2, 0.72, "#a08a74"); ingots(-0.02, 0.2, "#e0974a"); },
        function () { house(-0.26, -0.04, 0.85, "#8b4a32"); },
        function () {
          chimney(0.28, 0.02, 0.62, "#8f8172");
          cylinder(0.27, 0.1, 0.17, 0.07, 0.05, 0.1, "#5a4a40", 8);
          cylinder(0.27, 0.155, 0.17, 0.055, 0.055, 0.012, "#ffb347", 10);
        },
        function () { goldTower(-0.13, -0.24, 0.92); },
      ],
      bloomery: [
        function () { chimney(-0.06, -0.06, 0.66, "#9c6a4b"); ingots(0.02, 0.24, "#a9bac5"); },
        function () {
          cylinder(0.2, 0.24, -0.12, 0.09, 0.16, 0.42, "#8a5a40", 10);
          box(0.2, 0.12, 0.02, 0.09, 0.08, 0.04, "#ff7a2e");
          chimney(0.2, -0.12, 0.6, "#8a5a40");
        },
        function () { house(-0.29, 0.02, 0.76, "#4d5a66"); },
        function () { goldTower(0.05, -0.29, 0.94); },
      ],
      school: [
        function () { house(0.26, 0.08, 0.72, "#3f6fa8"); },
        function () { house(-0.26, 0.08, 0.72, "#3f6fa8"); },
        function () {
          box(0, 0.42, -0.08, 0.2, 0.4, 0.18, "#e9dcc0");
          roof(0, 0.62, -0.08, 0.25, 0.23, 0.14, "#3f6fa8");
          wheel(0, 0.52, 0.015, 0.05, "#fff6dc");
        },
        function () { goldTower(0, -0.24, 1.0); },
      ],
      temple: [
        function () {
          [-0.26, 0.26].forEach(function (x) {
            cylinder(x, 0.14, 0.2, 0.05, 0.03, 0.2, "#d9c89f", 8);
            sphere(x, 0.27, 0.2, 0.045, "#ff9a3c");
          });
        },
        function () {
          box(0, 0.42, -0.02, 0.28, 0.2, 0.2, "#f1e6cf");
          roof(0, 0.52, -0.02, 0.36, 0.28, 0.12, "#c9a14a");
        },
        function () { tower(-0.27, -0.13, 0.62, 0.065); tower(0.27, -0.13, 0.62, 0.065); },
        function () {
          cylinder(0, 0.68, -0.02, 0.1, 0.11, 0.14, "#fbf6ea", 10);
          cylinder(0, 0.82, -0.02, 0.02, 0.13, 0.17, "#ffc52e", 10);
          flag(0, 0.96, -0.02);
        },
      ],
      tower: [
        function () {
          for (var n = 0; n < 6; n++) {
            var a = ((n + 0.5) / 6) * Math.PI * 2;
            box(Math.cos(a) * 0.27, 0.08, Math.sin(a) * 0.27, 0.09, 0.14, 0.09, "#c9c3b6");
          }
        },
        function () {
          cylinder(0, 0.78, 0, 0.11, 0.13, 0.34, "#b5afa2", 8);
          cylinder(0, 0.97, 0, 0.15, 0.13, 0.06, "#cbc5b8", 8);
        },
        function () {
          [[-0.26, 0.15], [0.26, 0.15], [0, -0.3]].forEach(function (p) {
            tower(p[0], p[1], 0.46, 0.065);
          });
        },
        function () {
          cylinder(0, 1.12, 0, 0, 0.18, 0.26, "#ffc52e", 8);
          flag(0, 1.27, 0);
        },
      ],
      barracks: [
        // Off to the side: soldiers drill in front (workers.js).
        function () { house(0.31, 0.09, 0.6, "#6b3b2c"); },
        function () {
          box(-0.29, 0.29, -0.14, 0.12, 0.52, 0.12, "#8f6a4a");
          box(-0.29, 0.57, -0.14, 0.17, 0.05, 0.17, "#6b3b2c");
          flag(-0.29, 0.72, -0.14, "#b8322c");
        },
        function () {
          box(-0.03, 0.34, -0.2, 0.24, 0.62, 0.18, "#b9b3a6");
          [-0.12, -0.03, 0.06].forEach(function (x) {
            box(x, 0.68, -0.12, 0.05, 0.06, 0.04, "#cbc5b8");
          });
        },
        function () { goldTower(-0.03, -0.24, 0.96); },
      ],
      market: [
        // Goods in front first: a house behind the awning would not show.
        function () {
          [-0.27, 0, 0.27].forEach(function (x, n) {
            box(x, 0.07, 0.28, 0.13, 0.12, 0.11, "#b38250");
            sphere(x, 0.17, 0.28, 0.065, n === 1 ? "#79a55f" : "#ebbd54");
          });
        },
        function () { tower(-0.26, -0.2, 0.62, 0.07); },
        function () { tower(0.26, -0.2, 0.62, 0.07); },
        function () { goldTower(0, -0.26, 0.9); },
      ],
    };
    var grade = upgrades[kind] ? Math.max(1, Math.min(5, level || 1)) : 1;
    for (var step = 2; step <= grade; step++) upgrades[kind][step - 2]();
    // Keep scattered trees and stone facets inside their tile footprint.
    group.updateMatrixWorld(true);
    var radialExtent = 0;
    var lowestPoint = 0;
    var point = new THREE.Vector3();
    group.traverse(function (object) {
      if (!object.isMesh) return;
      var positions = object.geometry.attributes.position;
      for (var vertex = 0; vertex < positions.count; vertex++) {
        point
          .fromBufferAttribute(positions, vertex)
          .applyMatrix4(object.matrixWorld);
        radialExtent = Math.max(radialExtent, Math.hypot(point.x, point.z));
        lowestPoint = Math.min(lowestPoint, point.y);
      }
    });
    if (radialExtent > 0.44)
      group.scale.set(0.44 / radialExtent, 1, 0.44 / radialExtent);
    if (kind === "market") group.scale.y = 1.2;
    if (kind === "quarry") group.scale.y = 1.12;
    if (kind === "ship") group.scale.y = 0.97;
    if (lowestPoint < 0) {
      group.children.forEach(function (child) {
        child.position.y -= lowestPoint;
      });
    }
    return group;
  };
})(typeof window !== "undefined" ? window : globalThis);
