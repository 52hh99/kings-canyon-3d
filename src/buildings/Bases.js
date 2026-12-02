/* Bases.js — 野怪坑、基地大门与 BUFF 营地 */
      /* ================= 野怪营地与坑位 ================= */
      function buildPit(pos2, glowMat, bodyColor, scale){
        var g = new THREE.Group();
        var floor = new THREE.Mesh(new THREE.CircleGeometry(12.5, 9), std(0x54482e, 1, 0));
        floor.rotation.x = -Math.PI / 2; floor.position.y = 0.14; floor.receiveShadow = true; g.add(floor);
        addAO(g, 15, 0.2);
        var altar = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 7.4, 1.1, 8), MAT.stoneDark);
        altar.position.y = 0.55; altar.castShadow = true; altar.receiveShadow = true; g.add(altar);
        /* 阶段二：两圈岩石（16 块）合并为 1 个网格 */
        var rockParts = [];
        for (var rk2 = 0; rk2 < 7; rk2++) {
          var ra = rk2 / 7 * Math.PI * 2 + 0.3;
          rockParts.push(Kit.part(Kit.rock(1.1 + (rk2 % 3) * 0.5), Math.cos(ra) * 11.6, 0.9, Math.sin(ra) * 11.6, { rx: rk2 * 1.3, ry: rk2 * 2.1 }));
        }
        for (var i = 0; i < 9; i++) {
          var a = (i / 9) * Math.PI * 2;
          rockParts.push(Kit.part(Kit.rock(2 + (i % 3) * 0.7), Math.cos(a) * 12.6, 1, Math.sin(a) * 12.6, { rx: i * 1.3, ry: i * 2.1, rz: i * 0.7 }));
        }
        g.add(Kit.mesh(rockParts, MAT.rock, true, false));
        /* 低多边形魔像：静态件按材质合并（躯体/发光件/腿），核心保留独立动画 */
        var beast = new THREE.Group();
        var beastMat = std(bodyColor, 0.85, 0);
        beast.add(Kit.mesh([
          Kit.part(Kit.ball(4.4), 0, 4.4, 0, { sx: 1.15, sy: 0.95, sz: 1.3 }),
          Kit.part(Kit.ball(2.5), 0, 8.6, -2.4)
        ], beastMat, true, false));
        var glowParts = [], legParts = [];
        [-1, 1].forEach(function(s){
          glowParts.push(Kit.part(Kit.cone(0.8, 3.6, 5), s * 2.2, 10.8, -2.2, { rz: -s * 0.5 }));
          glowParts.push(Kit.part(Kit.gem(0.5), s * 1, 8.8, -4.6));
          legParts.push(Kit.part(Kit.cyl(0.9, 1.2, 3.4, 5), s * 3, 1.7, 1.8));
          legParts.push(Kit.part(Kit.cyl(0.9, 1.2, 3.4, 5), s * 3, 1.7, -2.6));
        });
        beast.add(Kit.mesh(glowParts, glowMat, false, false));
        beast.add(Kit.mesh(legParts, MAT.stoneDark, true, false));
        var core = new THREE.Mesh(new THREE.OctahedronGeometry(1.5), glowMat);
        core.position.set(0, 5, -4.4); beast.add(core);
        animCrystals.push({ mesh: core, baseY: 5, phase: Math.random() * 6 });
        animIdles.push({ g: beast, baseY: 1.1, phase: Math.random() * 6, amp: 0.18, sway: 0.05 });
        beast.scale.setScalar(scale || 1);
        g.add(beast);
        g.position.set(pos2.x, terrainH(pos2.x, pos2.y), pos2.y);
        world.add(g);
        return g;
      }
      /* 基地大门（V4.0）：双柱 + 横梁 + 队徽，横跨中路出口 */
      function buildGate(team, base){
        var g = new THREE.Group();
        var isBlue = team === 'blue';
        var dirx = -Math.sign(base.x), dirz = -Math.sign(base.y);
        var px = base.x + dirx * 30, pz = base.y + dirz * 30;
        /* 阶段二：双柱合并、柱帽+横梁合并（6→3 网格） */
        g.add(Kit.mesh([ Kit.part(Kit.box(1.8, 8.6, 1.8), -5.4, 4.3, 0),
                         Kit.part(Kit.box(1.8, 8.6, 1.8), 5.4, 4.3, 0) ], MAT.stoneDark, true, false));
        g.add(Kit.mesh([ Kit.part(Kit.cone(1.7, 1.8, 4), -5.4, 9.4, 0),
                         Kit.part(Kit.cone(1.7, 1.8, 4), 5.4, 9.4, 0),
                         Kit.part(Kit.box(13.4, 1.5, 2.1), 0, 8.2, 0) ], MAT.stone, true, false));
        var emblem = new THREE.Mesh(new THREE.CircleGeometry(1.9, 20), isBlue ? MAT.blueGlow : MAT.redGlow);
        emblem.position.set(0, 8.2, 1.08); g.add(emblem);
        g.position.set(px, terrainH(px, pz) - 0.4, pz);
        g.rotation.y = Math.atan2(dirx, dirz);
        world.add(g);
      }
      buildGate('blue', BLUE_BASE);
      buildGate('red', RED_BASE);

      locById['pit-zhuzai'].obj = buildPit(PIT_ZHUZAI, MAT.purpleGlow, 0x5a4a72, 1.12);
      locById['pit-baojun'].obj = buildPit(PIT_BAOJUN, MAT.orangeGlow, 0x74603e, 1.0);

      function buildBuffCamp(b){
        var g = new THREE.Group();
        var floor = new THREE.Mesh(new THREE.CircleGeometry(8.6, 8), MAT.grassDark);
        floor.rotation.x = -Math.PI / 2; floor.position.y = 0.12; floor.receiveShadow = true; g.add(floor);
        addAO(g, 11, 0.18);
        /* 阶段二：石圈 6 块合并；图腾柱并入石像深色件合并（图腾宝石仍独立动画） */
        var campRocks = [];
        for (var sc2 = 0; sc2 < 6; sc2++) {
          var sa2 = sc2 / 6 * Math.PI * 2 + 0.5;
          campRocks.push(Kit.part(Kit.rock(0.65), Math.cos(sa2) * 7.6, 0.5, Math.sin(sa2) * 7.6));
        }
        g.add(Kit.mesh(campRocks, MAT.rock, true, false));
        var tp2m = new THREE.Mesh(new THREE.OctahedronGeometry(0.95), b.kind === 'blue' ? MAT.blueGlow : MAT.redGlow);
        tp2m.scale.y = 1.5; tp2m.position.set(-5.6, 3.9, -3.4); g.add(tp2m);
        animCrystals.push({ mesh: tp2m, baseY: 3.9, phase: Math.random() * 6 });
        var golem = new THREE.Group();
        var bodyMat = std(0x7d8894, 0.9, 0.05);
        var bodyParts = [ Kit.part(Kit.box(4.4, 4.6, 3.4), 0, 4.4, 0),
                          Kit.part(Kit.box(2.6, 2.2, 2.6), 0, 7.8, 0) ];
        var darkParts2 = [ Kit.part(Kit.box(1.3, 3.2, 1.3), -5.6, 1.6, -3.4) ];
        [-1, 1].forEach(function(s){
          bodyParts.push(Kit.part(Kit.box(1.5, 4.4, 1.5), s * 3.1, 4.2, 0, { rz: s * 0.16 }));
          darkParts2.push(Kit.part(Kit.box(1.6, 2.4, 1.8), s * 1.4, 1.2, 0));
        });
        golem.add(Kit.mesh(bodyParts, bodyMat, true, false));
        var darkMesh = Kit.mesh(darkParts2, MAT.stoneDark, true, false);
        g.add(darkMesh);
        var gem = new THREE.Mesh(new THREE.OctahedronGeometry(1.35), b.kind === 'blue' ? MAT.blueGlow : MAT.redGlow);
        gem.position.y = 10.6; golem.add(gem);
        animCrystals.push({ mesh: gem, baseY: 10.6, phase: Math.random() * 6 });
        [-4.6, 4.6].forEach(function(off){
          var mini = new THREE.Mesh(new THREE.OctahedronGeometry(0.85), b.kind === 'blue' ? MAT.blueGlow : MAT.redGlow);
          mini.scale.y = 1.5;
          mini.position.set(off, 1.6, 3.6);
          g.add(mini);
          animCrystals.push({ mesh: mini, baseY: 1.6, phase: Math.random() * 6 });
        });
        animIdles.push({ g: golem, baseY: 0, phase: Math.random() * 6, amp: 0.1, sway: 0.03 });
        g.add(golem);
        g.position.set(b.pos.x, terrainH(b.pos.x, b.pos.y), b.pos.y);
        world.add(g);
        return g;
      }
      BUFFS.forEach(function(b){ locById[b.id].obj = buildBuffCamp(b); });
