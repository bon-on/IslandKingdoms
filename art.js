/* Original miniature island artwork, drawn in tile-width coordinates. */
(function (global) {
  "use strict";

  global.drawArt = function drawArt(ctx, kind, x, y, w, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w, w);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    function shape(points, fill, stroke) {
      ctx.beginPath();
      points.forEach(function (p, i) {
        if (i) ctx.lineTo(p[0], p[1]);
        else ctx.moveTo(p[0], p[1]);
      });
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 0.008;
        ctx.stroke();
      }
    }
    function line(points, color, width) {
      ctx.beginPath();
      points.forEach(function (p, i) {
        if (i) ctx.lineTo(p[0], p[1]);
        else ctx.moveTo(p[0], p[1]);
      });
      ctx.strokeStyle = color;
      ctx.lineWidth = width || 0.009;
      ctx.stroke();
    }
    function ellipse(cx, cy, rx, ry, color) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
    function block(cx, cy, width, depth, height, top, left, right) {
      var a = [cx - width / 2, cy];
      var b = [cx, cy - depth / 2];
      var c = [cx + width / 2, cy];
      var d = [cx, cy + depth / 2];
      shape([a, d, [d[0], d[1] - height], [a[0], a[1] - height]], left);
      shape([d, c, [c[0], c[1] - height], [d[0], d[1] - height]], right);
      shape(
        [
          [a[0], a[1] - height],
          [b[0], b[1] - height],
          [c[0], c[1] - height],
          [d[0], d[1] - height],
        ],
        top,
      );
    }
    function windowAt(cx, cy, lit) {
      shape(
        [
          [cx - 0.022, cy],
          [cx - 0.022, cy - 0.044],
          [cx, cy - 0.06],
          [cx + 0.022, cy - 0.044],
          [cx + 0.022, cy],
        ],
        "#605643",
      );
      line(
        [
          [cx, cy - 0.046],
          [cx, cy - 0.008],
        ],
        lit ? "#ffd778" : "#a6c8be",
        0.011,
      );
    }
    function roof(cx, cy, width, depth, height, color) {
      shape(
        [
          [cx - width / 2, cy],
          [cx, cy + depth / 2],
          [cx, cy - height],
          [cx - width / 2, cy - height - depth / 2],
        ],
        color || "#c45542",
      );
      shape(
        [
          [cx, cy + depth / 2],
          [cx + width / 2, cy],
          [cx + width / 2, cy - height - depth / 2],
          [cx, cy - height],
        ],
        "#963e38",
      );
      line(
        [
          [cx - width / 2, cy - height - depth / 2],
          [cx, cy - height],
          [cx + width / 2, cy - height - depth / 2],
        ],
        "#ef9a64",
        0.012,
      );
      for (var i = 1; i < 4; i++) {
        var dy = (height * i) / 4;
        line(
          [
            [cx - width / 2, cy - dy],
            [cx, cy + depth / 2 - dy],
          ],
          "#ad4739",
          0.004,
        );
        line(
          [
            [cx, cy + depth / 2 - dy],
            [cx + width / 2, cy - dy],
          ],
          "#773833",
          0.004,
        );
      }
    }
    function cottage(cx, cy, size) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(size, size);
      block(0, 0, 0.36, 0.23, 0.22, "#efe1ba", "#ead7ad", "#bcaa84");
      roof(0, -0.22, 0.43, 0.28, 0.14);
      shape(
        [
          [-0.135, 0.025],
          [-0.135, -0.09],
          [-0.075, -0.075],
          [-0.075, 0.057],
        ],
        "#705646",
      );
      windowAt(0.075, -0.055, true);
      block(0.11, -0.32, 0.045, 0.035, 0.11, "#d9c3a5", "#c3ab8e", "#957f69");
      line(
        [
          [-0.17, -0.005],
          [-0.015, 0.073],
        ],
        "#fff0c8",
        0.009,
      );
      ctx.restore();
    }
    function tree(cx, cy, size) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(size, size);
      ellipse(0.025, 0.015, 0.12, 0.037, "rgba(21,53,44,.22)");
      line(
        [
          [0, 0.025],
          [0, -0.19],
        ],
        "#785d40",
        0.035,
      );
      for (var i = 0; i < 3; i++) {
        var base = -0.04 - i * 0.085;
        var radius = 0.13 - i * 0.025;
        shape(
          [
            [-radius, base],
            [0, base - 0.19],
            [radius, base],
            [0, base + 0.035],
          ],
          "#256d53",
        );
        shape(
          [
            [0, base - 0.19],
            [radius, base],
            [0, base + 0.035],
          ],
          "#194f45",
        );
        line(
          [
            [-radius * 0.62, base - 0.035],
            [0, base - 0.15],
          ],
          "#59a373",
          0.008,
        );
      }
      ctx.restore();
    }
    function stone(cx, cy, size) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(size, size);
      shape(
        [
          [-0.14, 0],
          [-0.16, -0.09],
          [-0.06, -0.22],
          [0.07, -0.24],
          [0.17, -0.13],
          [0.14, 0.015],
          [0, 0.06],
        ],
        "#859d9b",
      );
      shape(
        [
          [-0.16, -0.09],
          [-0.06, -0.22],
          [0.07, -0.24],
          [0.025, -0.08],
          [-0.055, -0.02],
        ],
        "#c3cebe",
      );
      shape(
        [
          [0.025, -0.08],
          [0.07, -0.24],
          [0.17, -0.13],
          [0.14, 0.015],
          [0, 0.06],
        ],
        "#627e80",
      );
      line(
        [
          [-0.06, -0.22],
          [0.025, -0.08],
          [0, 0.06],
        ],
        "#9eb3ac",
        0.006,
      );
      ctx.restore();
    }
    function flag(cx, cy, color) {
      line(
        [
          [cx, cy + 0.1],
          [cx, cy - 0.055],
        ],
        "#745e40",
        0.009,
      );
      shape(
        [
          [cx, cy - 0.05],
          [cx + 0.085, cy - 0.035 + Math.sin(t * 2) * 0.008],
          [cx + 0.067, cy + 0.008],
          [cx, cy - 0.006],
        ],
        color || "#cf5744",
      );
    }
    function sailboat(cx, cy, size) {
      ctx.save();
      ctx.translate(cx, cy + Math.sin(t * 1.8) * 0.009);
      ctx.scale(size, size);
      ellipse(0.015, 0.055, 0.23, 0.055, "rgba(19,75,86,.18)");
      line(
        [
          [-0.26, 0.08],
          [-0.15, 0.095],
          [0.08, 0.095],
          [0.25, 0.065],
        ],
        "#b5e4de",
        0.015,
      );
      shape(
        [
          [-0.23, -0.025],
          [-0.12, 0.075],
          [0.13, 0.075],
          [0.24, -0.025],
          [0.02, 0.02],
        ],
        "#795039",
      );
      shape(
        [
          [-0.23, -0.025],
          [-0.04, -0.075],
          [0.24, -0.025],
          [0.02, 0.02],
        ],
        "#d6a369",
      );
      line(
        [
          [-0.17, 0.005],
          [0.015, 0.05],
          [0.17, 0.015],
        ],
        "#b47a4b",
        0.012,
      );
      line(
        [
          [0.015, 0.01],
          [0.015, -0.44],
        ],
        "#6e5840",
        0.013,
      );
      shape(
        [
          [0.035, -0.41],
          [0.035, -0.08],
          [0.215, -0.125],
          [0.15, -0.23],
        ],
        "#fff1c6",
      );
      shape(
        [
          [-0.005, -0.365],
          [-0.17, -0.13],
          [-0.005, -0.1],
        ],
        "#e7dab4",
      );
      line(
        [
          [0.035, -0.39],
          [0.14, -0.23],
          [0.19, -0.14],
        ],
        "#d7bd91",
        0.006,
      );
      line(
        [
          [0.015, -0.43],
          [-0.21, -0.025],
        ],
        "#a3906b",
        0.004,
      );
      flag(0.015, -0.43, "#cc6045");
      ctx.restore();
    }

    if (kind !== "ship")
      ellipse(0.025, 0.045, 0.29, 0.085, "rgba(28,53,42,.18)");
    switch (kind) {
      case "hall":
        block(0, 0.045, 0.55, 0.32, 0.055, "#d8cbb0", "#b9aa8c", "#918f78");
        block(0, -0.005, 0.39, 0.24, 0.27, "#f1dfb5", "#e5d0a1", "#b6a17d");
        roof(0, -0.275, 0.44, 0.28, 0.15);
        block(-0.22, -0.005, 0.14, 0.12, 0.33, "#eaddba", "#d3c49f", "#a69a7e");
        block(0.22, -0.005, 0.14, 0.12, 0.33, "#eaddba", "#d3c49f", "#a69a7e");
        roof(-0.22, -0.335, 0.18, 0.15, 0.11);
        roof(0.22, -0.335, 0.18, 0.15, 0.11);
        windowAt(-0.21, -0.14, false);
        windowAt(0.22, -0.14, false);
        shape(
          [
            [-0.055, 0.075],
            [-0.055, -0.075],
            [0, -0.105],
            [0.055, -0.075],
            [0.055, 0.075],
          ],
          "#685944",
        );
        line(
          [
            [0, -0.08],
            [0, 0.063],
          ],
          "#b29b6b",
          0.005,
        );
        block(0, 0.105, 0.17, 0.09, 0.025, "#e8d8b3", "#b9aa8c", "#9d957f");
        flag(0, -0.49);
        break;
      case "house":
        cottage(-0.07, 0.02, 1.2);
        ellipse(0.26, 0.075, 0.07, 0.03, "#538b54");
        ellipse(0.245, 0.045, 0.05, 0.035, "#7ca65a");
        break;
      case "farm":
        shape(
          [
            [-0.37, 0.015],
            [-0.07, -0.13],
            [0.29, 0.04],
            [-0.015, 0.19],
          ],
          "#96784c",
        );
        for (var row = 0; row < 4; row++) {
          for (var col = 0; col < 6; col++) {
            var wx = -0.29 + col * 0.046 + row * 0.078;
            var wy = 0.025 - col * 0.022 + row * 0.037;
            var sway = Math.sin(t * 1.8 + col + row) * 0.006;
            line(
              [
                [wx, wy],
                [wx + sway, wy - 0.065],
              ],
              "#dbb34f",
              0.007,
            );
            line(
              [
                [wx + sway - 0.012, wy - 0.048],
                [wx + sway, wy - 0.065],
                [wx + sway + 0.012, wy - 0.055],
              ],
              "#ffe194",
              0.008,
            );
          }
        }
        block(0.13, -0.13, 0.16, 0.13, 0.26, "#f4e3b6", "#e5d4aa", "#b5aa8a");
        roof(0.13, -0.39, 0.21, 0.17, 0.1);
        ctx.save();
        ctx.translate(0.105, -0.33);
        ctx.rotate(t * 0.65);
        for (var blade = 0; blade < 4; blade++) {
          ctx.rotate(Math.PI / 2);
          line(
            [
              [0, 0],
              [0, -0.175],
            ],
            "#785e40",
            0.009,
          );
          shape(
            [
              [0.008, -0.04],
              [0.048, -0.055],
              [0.048, -0.165],
              [0.008, -0.165],
            ],
            "#f4e5b9",
            "#bca577",
          );
        }
        ctx.restore();
        ellipse(0.105, -0.33, 0.019, 0.019, "#755a3e");
        break;
      case "lumber":
        tree(-0.21, -0.055, 0.85);
        tree(0.19, -0.08, 0.95);
        cottage(-0.02, 0.055, 0.76);
        for (var log = 0; log < 3; log++) {
          var ly = 0.09 - log * 0.034;
          line(
            [
              [0.13, ly],
              [0.29, ly - 0.07],
            ],
            "#78563a",
            0.042,
          );
          ellipse(0.13, ly, 0.022, 0.021, "#ddb47a");
          ellipse(0.13, ly, 0.01, 0.01, "#a77d4d");
        }
        break;
      case "quarry":
        stone(-0.13, -0.035, 1.25);
        stone(0.17, 0.025, 0.9);
        block(-0.16, 0.105, 0.16, 0.12, 0.055, "#c6cbb6", "#a4b09f", "#7d9490");
        line(
          [
            [0.04, 0.02],
            [0.14, -0.18],
          ],
          "#997647",
          0.018,
        );
        line(
          [
            [0.07, -0.18],
            [0.14, -0.2],
            [0.21, -0.16],
          ],
          "#c5ceba",
          0.025,
        );
        break;
      case "port":
        block(0, 0.075, 0.66, 0.23, 0.045, "#c3945d", "#90623d", "#75533a");
        for (var plank = -3; plank <= 3; plank++) {
          line(
            [
              [plank * 0.085 - 0.075, 0.035],
              [plank * 0.085 + 0.075, 0.11],
            ],
            "#91653e",
            0.005,
          );
        }
        [-0.27, 0.25].forEach(function (px) {
          line(
            [
              [px, 0.105],
              [px, -0.015],
            ],
            "#765537",
            0.025,
          );
          ellipse(px, -0.015, 0.018, 0.009, "#e0b67c");
        });
        sailboat(0.02, -0.075, 0.85);
        block(-0.24, -0.04, 0.11, 0.08, 0.09, "#ddb66e", "#b88b50", "#966d43");
        break;
      case "mine":
        stone(-0.12, -0.03, 1.3);
        stone(0.18, 0.03, 0.9);
        shape([[-0.2, 0.02], [-0.2, -0.17], [0.02, -0.17], [0.02, 0.02]], "#2b2522");
        line([[-0.22, 0.03], [-0.22, -0.19], [0.04, -0.19], [0.04, 0.03]], "#81513b", 0.03);
        block(0.16, 0.08, 0.16, 0.1, 0.06, "#8a5a3e", "#7a5038", "#62402c");
        ellipse(0.13, 0.0, 0.03, 0.025, "#e07a3c");
        ellipse(0.19, 0.005, 0.028, 0.022, "#b9643b");
        break;
      case "foundry":
        block(0, 0.06, 0.46, 0.3, 0.05, "#d5b58c", "#b9996e", "#8c7656");
        block(-0.06, 0.02, 0.3, 0.2, 0.18, "#c7b497", "#b9a58b", "#9b8a73");
        roof(-0.06, -0.16, 0.32, 0.22, 0.1, "#8b4a32");
        block(0.17, -0.02, 0.08, 0.08, 0.36, "#8f8172", "#7f7264", "#655a4f");
        ellipse(0.17, -0.4, 0.05, 0.02, "rgba(120,110,100,.45)");
        ellipse(0.06, 0.1, 0.05, 0.022, "#ffb347");
        block(-0.17, 0.1, 0.08, 0.05, 0.03, "#e8a25a", "#d0843c", "#a9652b");
        break;
      case "bloomery":
        block(0, 0.06, 0.46, 0.3, 0.05, "#b5aa99", "#a99d8c", "#8a7f70");
        shape([[-0.17, 0.04], [-0.1, -0.28], [0.02, -0.28], [0.09, 0.04]], "#9c6a4b", "#5e3d2b");
        ellipse(-0.04, -0.28, 0.06, 0.02, "#6e4b37");
        shape([[-0.08, 0.04], [-0.08, -0.04], [0.0, -0.04], [0.0, 0.04]], "#ff7a2e");
        ellipse(0.2, 0.0, 0.07, 0.04, "#3a3533");
        block(0.17, 0.11, 0.1, 0.05, 0.04, "#7b8790", "#5d6870", "#4a4f55");
        block(-0.22, 0.11, 0.07, 0.045, 0.03, "#b6c5cf", "#8fa1ad", "#6f818d");
        break;
      case "school":
        block(0, 0.06, 0.46, 0.3, 0.05, "#d5b58c", "#b9996e", "#8c7656");
        block(0, 0.02, 0.34, 0.2, 0.17, "#f3e9d2", "#e9dcc0", "#c7b896");
        roof(0, -0.15, 0.36, 0.22, 0.09, "#3f6fa8");
        block(0, -0.24, 0.07, 0.07, 0.07, "#f3e9d2", "#e9dcc0", "#c7b896");
        roof(0, -0.31, 0.09, 0.09, 0.05, "#3f6fa8");
        windowAt(-0.08, -0.06, true);
        windowAt(0.08, -0.06, true);
        break;
      case "temple":
        block(0, 0.06, 0.5, 0.32, 0.06, "#f6efdf", "#efe5cf", "#d6c9ad");
        [-0.15, -0.05, 0.05, 0.15].forEach(function (x) {
          line([[x, 0.04], [x, -0.18]], "#fbf6ea", 0.03);
        });
        shape([[-0.24, -0.18], [0, -0.32], [0.24, -0.18]], "#c9a14a", "#9b7a33");
        ellipse(0, -0.24, 0.025, 0.02, "#efbd55");
        break;
      case "tower":
        block(0, 0.06, 0.32, 0.22, 0.04, "#c6c0b3", "#b9b3a6", "#9a9588");
        block(0, 0.02, 0.18, 0.13, 0.4, "#b8b2a6", "#a9a397", "#8a857a");
        block(0, -0.38, 0.24, 0.17, 0.06, "#cbc5b8", "#bdb7aa", "#9d988c");
        shape([[0.0, -0.44], [0.0, -0.6], [0.11, -0.56], [0.0, -0.52]], "#b8322c");
        break;
      case "barracks":
        block(0, 0.06, 0.5, 0.3, 0.05, "#d6c39c", "#c9b48c", "#a8946d");
        block(-0.06, 0.02, 0.36, 0.18, 0.16, "#b98656", "#a8744c", "#865c3b");
        roof(-0.06, -0.14, 0.38, 0.2, 0.09, "#6b3b2c");
        block(0.2, -0.02, 0.09, 0.09, 0.34, "#a27d5c", "#8f6a4a", "#6f523a");
        shape([[0.2, -0.36], [0.2, -0.5], [0.31, -0.46], [0.2, -0.42]], "#b8322c");
        [-0.26, -0.21, -0.16].forEach(function (x) {
          line([[x, 0.1], [x, -0.12]], "#8a6a44", 0.012);
          shape([[x - 0.012, -0.12], [x + 0.012, -0.12], [x, -0.16]], "#cfd6da");
        });
        break;
      case "market":
        block(0, 0.035, 0.46, 0.29, 0.05, "#d7bd8c", "#b9996e", "#8c7656");
        [-0.19, 0.19].forEach(function (px) {
          line(
            [
              [px, 0.015],
              [px, -0.27],
            ],
            "#8c6945",
            0.018,
          );
        });
        for (var stripe = 0; stripe < 6; stripe++) {
          var sx = -0.24 + stripe * 0.08;
          shape(
            [
              [sx, -0.265],
              [sx + 0.08, -0.265],
              [sx + 0.08, -0.14],
              [sx, -0.14],
            ],
            stripe % 2 ? "#f2dfa9" : "#c86549",
          );
          ellipse(
            sx + 0.04,
            -0.14,
            0.04,
            0.025,
            stripe % 2 ? "#e4cb92" : "#ad4e3c",
          );
        }
        line(
          [
            [-0.24, -0.265],
            [0.24, -0.265],
          ],
          "#f4dbad",
          0.009,
        );
        block(0, 0.015, 0.38, 0.17, 0.11, "#c79556", "#b1804c", "#8a653f");
        for (var fruit = 0; fruit < 8; fruit++)
          ellipse(
            -0.14 + fruit * 0.039,
            -0.09 + Math.sin(fruit) * 0.015,
            0.019,
            0.017,
            fruit % 2 ? "#e5b956" : "#b9593d",
          );
        break;
      case "lighthouse":
        block(0, 0.045, 0.35, 0.24, 0.055, "#d4cdb1", "#b7b397", "#89988d");
        shape(
          [
            [-0.1, 0.025],
            [-0.07, -0.43],
            [0.07, -0.43],
            [0.1, 0.025],
            [0, 0.07],
          ],
          "#f3e5bf",
        );
        shape(
          [
            [0, 0.07],
            [0, -0.43],
            [0.07, -0.43],
            [0.1, 0.025],
          ],
          "#bdb596",
        );
        shape(
          [
            [-0.084, -0.13],
            [-0.078, -0.23],
            [0.078, -0.23],
            [0.084, -0.13],
            [0, -0.1],
          ],
          "#c3674e",
        );
        block(0, -0.43, 0.21, 0.15, 0.035, "#e5d5a9", "#b9a780", "#8f8e77");
        block(0, -0.465, 0.14, 0.1, 0.1, "#f6d783", "#f8df96", "#c9bb7d");
        roof(0, -0.565, 0.21, 0.15, 0.07);
        windowAt(-0.01, -0.27, false);
        ellipse(0, -0.51, 0.055, 0.045, "rgba(255,231,153,.26)");
        break;
      case "forest":
        tree(-0.14, -0.08, 0.97);
        tree(0.16, -0.08, 1.18);
        tree(-0.24, 0.06, 0.8);
        tree(0.015, 0.1, 1.04);
        tree(0.26, 0.085, 0.72);
        break;
      case "rock":
        stone(-0.12, -0.02, 1.3);
        stone(0.16, 0.045, 1);
        stone(-0.02, 0.11, 0.65);
        ellipse(-0.25, 0.09, 0.042, 0.013, "#81a373");
        break;
      case "ship":
        sailboat(0, 0.015, 1.25);
        break;
    }
    ctx.restore();
  };
})(typeof window !== "undefined" ? window : globalThis);
