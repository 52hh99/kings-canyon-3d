/* Forest.js — 野区植被：树木/岩石/草簇/草丛/围栏（实例化） */
      /* ================= 野区植被与岩石 ================= */
      var seed = 20261201;
      function rand(){ seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
      function spotOK(x, z, laneGap, riverGap){
        if (Math.abs(x) > HALF - 7 || Math.abs(z) > HALF - 7) return false;
        if (distToLane(x, z) < laneGap) return false;
        if (distToRiver(x, z) < riverGap) return false;
        if (Math.hypot(x - BLUE_BASE.x, z - BLUE_BASE.y) < 24) return false;
        if (Math.hypot(x - RED_BASE.x, z - RED_BASE.y) < 24) return false;
        for (var i = 0; i < LOCATIONS.length; i++) {
          var l = LOCATIONS[i];
          var rr = l.major ? 15 : 8.5;
          if (Math.hypot(x - l.pos.x, z - l.pos.y) < rr) return false;
        }
        return true;
      }
      /* 树木（V4.5 立绘，V4.7 实例化）：150 棵树合并为一个实例化广告牌，只占 1 次绘制调用
         （原为 150 个独立 Sprite）；落点序列与之前完全一致（同样的种子与抽数顺序，
         后面的岩石/草簇位置不变）。平面几何底部为锚点，着色器里把四边形对齐镜头，
         效果与 Sprite 的中心 (0.5, 0) 一致；雾效、alphaTest、颜色空间保持不变。 */
      var TREE_N = 150;
      var dummy = new THREE.Object3D();
      var treeTex = new THREE.TextureLoader().load(window.BOSS_ART.tree);
      treeTex.colorSpace = THREE.SRGBColorSpace;
      var treeGeo = new THREE.PlaneGeometry(1, 1);
      treeGeo.translate(0, 0.5, 0); /* 底部锚点：y 从 0 到 1 */
      var treeScales = new Float32Array(TREE_N * 2);
      treeGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(treeScales, 2));
      var treeMat = new THREE.MeshBasicMaterial({ map: treeTex, transparent: true, alphaTest: 0.05, side: THREE.DoubleSide });
      treeMat.onBeforeCompile = function(shader){
        shader.vertexShader = 'attribute vec2 aScale;\n' + shader.vertexShader.replace(
          '#include <project_vertex>',
          [
            'vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);',
            'mvPosition.xy += position.xy * aScale;',
            'gl_Position = projectionMatrix * mvPosition;'
          ].join('\n')
        );
      };
      var trees = new THREE.InstancedMesh(treeGeo, treeMat, TREE_N);
      trees.frustumCulled = false; /* 实例遍布全图，单平面包围球会误剔除 */
      var placed = 0, guard = 0;
      while (placed < TREE_N && guard++ < 4000) {
        var tx = (rand() * 2 - 1) * (HALF - 4), tz = (rand() * 2 - 1) * (HALF - 4);
        if (!spotOK(tx, tz, 10.5, 13.5)) continue;
        var s = 0.75 + rand() * 0.8;
        rand(); /* 原版此处抽的是树干旋转角，立绘不需朝向，保留抽数维持序列一致 */
        var tH = 9.8 * s;
        dummy.position.set(tx, terrainH(tx, tz) - 0.35, tz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        trees.setMatrixAt(placed, dummy.matrix);
        treeScales[placed * 2] = tH * 0.536;
        treeScales[placed * 2 + 1] = tH;
        placed++;
      }
      trees.count = placed;
      trees.instanceMatrix.needsUpdate = true;
      treeGeo.attributes.aScale.needsUpdate = true;
      world.add(trees);
      seed = 987654321; /* 原版 refillCanopies 在此处重置种子，岩石/碎石/草簇的落点由此开始，保持不变 */

      /* 岩石：实例化 */
      var ROCK_N = 42;
      var rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.6), MAT.rock, ROCK_N);
      rocks.castShadow = true;
      var rp = 0; guard = 0;
      while (rp < ROCK_N && guard++ < 2000) {
        var rx = (rand() * 2 - 1) * (HALF - 4), rz = (rand() * 2 - 1) * (HALF - 4);
        if (!spotOK(rx, rz, 9.5, 13)) continue;
        dummy.position.set(rx, terrainH(rx, rz) + 0.2, rz);
        dummy.scale.set(0.6 + rand() * 1.1, 0.5 + rand() * 0.7, 0.6 + rand() * 1.1);
        dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
        dummy.updateMatrix();
        rocks.setMatrixAt(rp++, dummy.matrix);
      }
      rocks.count = rp; rocks.instanceMatrix.needsUpdate = true;
      world.add(rocks);

      /* 写实化：崖壁碎石（塌积）——专挑陡坡与河岸带落点，半埋、个头小，和大岩石拉开层次 */
      var SCREE_N = TIER === 'low' ? 45 : 85;
      var scree = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.9), MAT.rock, SCREE_N);
      scree.castShadow = true;
      var sp = 0; guard = 0;
      while (sp < SCREE_N && guard++ < SCREE_N * 60) {
        var sx = (rand() * 2 - 1) * (HALF - 5), sz = (rand() * 2 - 1) * (HALF - 5);
        var sh = terrainH(sx, sz);
        var sslope = Math.abs(terrainH(sx + 2, sz) - sh) + Math.abs(terrainH(sx, sz + 2) - sh);
        var sdr = distToRiver(sx, sz);
        if (!(sslope > 1.05 || (sdr > 8.5 && sdr < 15.5))) continue;
        if (distToLane(sx, sz) < 7) continue;
        if (Math.hypot(sx - BLUE_BASE.x, sz - BLUE_BASE.y) < 26 || Math.hypot(sx - RED_BASE.x, sz - RED_BASE.y) < 26) continue;
        dummy.position.set(sx, sh - 0.25, sz);
        dummy.scale.set(0.5 + rand() * 0.9, 0.4 + rand() * 0.6, 0.5 + rand() * 0.9);
        dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
        dummy.updateMatrix();
        scree.setMatrixAt(sp++, dummy.matrix);
      }
      scree.count = sp; scree.instanceMatrix.needsUpdate = true;
      world.add(scree);

      /* 草地细节：实例化小草簇（v2.0，低档减量） */
      var TUFT_N = TIER === 'low' ? 120 : 260;
      var tufts = new THREE.InstancedMesh(new THREE.ConeGeometry(0.55, 1.6, 4), MAT.bush, TUFT_N);
      var tp2 = 0; guard = 0;
      while (tp2 < TUFT_N && guard++ < TUFT_N * 30) {
        var gx = (rand() * 2 - 1) * (HALF - 5), gz = (rand() * 2 - 1) * (HALF - 5);
        if (!spotOK(gx, gz, 4.5, 12.5)) continue;
        dummy.position.set(gx, terrainH(gx, gz) + 0.5, gz);
        dummy.rotation.set((rand() - 0.5) * 0.25, rand() * 3.2, (rand() - 0.5) * 0.25);
        var gs = 0.7 + rand() * 0.9;
        dummy.scale.set(gs, gs * (0.8 + rand() * 0.6), gs);
        dummy.updateMatrix();
        tufts.setMatrixAt(tp2, dummy.matrix);
        tp2++;
      }
      tufts.count = tp2; tufts.instanceMatrix.needsUpdate = true;
      world.add(tufts);

      /* 草丛：河道口与野区入口的成簇草叶 */
      var bushSpots = [
        [-30, -18], [-18, -30], [30, 18], [18, 30],
        [-58, -34], [58, 34], [-34, 58], [34, -58],
        [-16, 4], [16, -4], [-4, -16], [4, 16],
        [-62, 20], [62, -20], [-20, -62], [20, 62], [-58, 52], [58, -52]
      ];
      var bushTex = new THREE.TextureLoader().load(window.BOSS_ART.bush);
      bushTex.colorSpace = THREE.SRGBColorSpace;
      var bushSprMat = new THREE.SpriteMaterial({ map: bushTex, transparent: true, alphaTest: 0.05 });
      bushSpots.forEach(function(p, bi){
        var cluster = new THREE.Group();
        /* V4.5：草丛改 2.5D 立绘精灵（原为 5 个草锥合并网格）；轻摆动画仍按簇挂在组上 */
        var bspr = new THREE.Sprite(bushSprMat);
        bspr.center.set(0.5, 0);
        var bH = 5.2;
        bspr.scale.set(bH * 1.16, bH, 1);
        cluster.add(bspr);
        cluster.position.set(p[0], terrainH(p[0], p[1]) - 0.2, p[1]);
        animSways.push({ g: cluster, phase: bi * 1.3 });
        world.add(cluster);
      });

      /* 边界围栏石柱：阶段二全场合并为 1 个网格（原约 68 根独立石柱） */
      var fenceParts = [];
      for (var bx = -HALF + 6; bx <= HALF - 6; bx += 12) {
        [[bx, -HALF + 1.5], [bx, HALF - 1.5]].forEach(function(p){
          fenceParts.push(Kit.part(Kit.box(3.2, 5.5, 2.2), p[0], terrainH(p[0], p[1]) + 2.2, p[1]));
        });
      }
      for (var bz = -HALF + 18; bz <= HALF - 18; bz += 12) {
        [[-HALF + 1.5, bz], [HALF - 1.5, bz]].forEach(function(p){
          fenceParts.push(Kit.part(Kit.box(2.2, 5.5, 3.2), p[0], terrainH(p[0], p[1]) + 2.2, p[1]));
        });
      }
      world.add(Kit.mesh(fenceParts, MAT.stoneDark, true, false));
