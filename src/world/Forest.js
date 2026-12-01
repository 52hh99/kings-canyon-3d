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
      /* 树木：实例化 */
      var TREE_N = 150;
      var trunkGeo = new THREE.CylinderGeometry(0.55, 0.85, 3.4, 5);
      var canopyGeo = new THREE.IcosahedronGeometry(3.1, 0);
      var trunks = new THREE.InstancedMesh(trunkGeo, MAT.trunk, TREE_N);
      var canopies = new THREE.InstancedMesh(canopyGeo, MAT.leaf, TREE_N);
      var canopies2 = new THREE.InstancedMesh(canopyGeo, MAT.leaf2, TREE_N);
      trunks.castShadow = true; canopies.castShadow = true; canopies2.castShadow = true;
      var dummy = new THREE.Object3D();
      var placed = 0, guard = 0, half2 = 0;
      while (placed < TREE_N && guard++ < 4000) {
        var tx = (rand() * 2 - 1) * (HALF - 4), tz = (rand() * 2 - 1) * (HALF - 4);
        if (!spotOK(tx, tz, 10.5, 13.5)) continue;
        var s = 0.75 + rand() * 0.8;
        dummy.position.set(tx, terrainH(tx, tz) + 1.7 * s - 0.3, tz);
        dummy.scale.setScalar(s);
        dummy.rotation.set(0, rand() * 6.28, 0);
        dummy.updateMatrix();
        trunks.setMatrixAt(placed, dummy.matrix);
        dummy.position.y = terrainH(tx, tz) + (3.4 + 2.4) * s - 0.3;
        dummy.updateMatrix();
        if (placed % 2 === 0) { canopies.setMatrixAt(half2, dummy.matrix); }
        else { canopies2.setMatrixAt(half2, dummy.matrix); half2++; if (placed % 2 === 0) {} }
        if (placed % 2 === 0) half2 = Math.max(half2, (placed / 2) + 1);
        placed++;
      }
      /* 修正双色树冠计数：重填一遍更稳妥 */
      trunks.count = placed; canopies.count = 0; canopies2.count = 0;
      (function refillCanopies(){
        seed = 987654321;
        var idx = 0, g2 = 0, c1 = 0, c2 = 0;
        var mats = [];
        /* 直接复用 trunks 的矩阵推导树冠位置 */
        var m = new THREE.Matrix4(), pos = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
        for (var i = 0; i < placed; i++) {
          trunks.getMatrixAt(i, m);
          m.decompose(pos, q, sc);
          dummy.position.set(pos.x, pos.y + 4.1 * sc.x, pos.z);
          dummy.quaternion.copy(q);
          dummy.scale.copy(sc);
          dummy.updateMatrix();
          if (i % 2 === 0) canopies.setMatrixAt(c1++, dummy.matrix);
          else canopies2.setMatrixAt(c2++, dummy.matrix);
        }
        canopies.count = c1; canopies2.count = c2;
        canopies.instanceMatrix.needsUpdate = true;
        canopies2.instanceMatrix.needsUpdate = true;
      })();
      trunks.instanceMatrix.needsUpdate = true;
      world.add(trunks); world.add(canopies); world.add(canopies2);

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
      var bushMat = MAT.bush;
      bushSpots.forEach(function(p, bi){
        if (distToRiver(p[0], p[1]) < 12.5 && !(bi < 4)) { /* 靠河的保留前四处 */ }
        var cluster = new THREE.Group();
        for (var i = 0; i < 5; i++) {
          var cone = new THREE.Mesh(new THREE.ConeGeometry(1.5 + rand() * 0.9, 3.4 + rand() * 1.8, 5), bushMat);
          cone.position.set((rand() * 2 - 1) * 2.6, 1.8, (rand() * 2 - 1) * 2.6);
          cone.rotation.set((rand() - 0.5) * 0.35, rand() * 3, (rand() - 0.5) * 0.35);
          cone.castShadow = true;
          cluster.add(cone);
        }
        cluster.position.set(p[0], terrainH(p[0], p[1]) - 0.2, p[1]);
        animSways.push({ g: cluster, phase: bi * 1.3 });
        world.add(cluster);
      });

      /* 边界围栏石柱 */
      for (var bx = -HALF + 6; bx <= HALF - 6; bx += 12) {
        [[bx, -HALF + 1.5], [bx, HALF - 1.5]].forEach(function(p){
          var post = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.5, 2.2), MAT.stoneDark);
          post.position.set(p[0], terrainH(p[0], p[1]) + 2.2, p[1]); post.castShadow = true; world.add(post);
        });
      }
      for (var bz = -HALF + 18; bz <= HALF - 18; bz += 12) {
        [[-HALF + 1.5, bz], [HALF - 1.5, bz]].forEach(function(p){
          var post = new THREE.Mesh(new THREE.BoxGeometry(2.2, 5.5, 3.2), MAT.stoneDark);
          post.position.set(p[0], terrainH(p[0], p[1]) + 2.2, p[1]); post.castShadow = true; world.add(post);
        });
      }
