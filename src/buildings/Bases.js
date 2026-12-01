/* Bases.js — 野怪坑、基地大门与 BUFF 营地 */
      /* ================= 野怪营地与坑位 ================= */
      function buildPit(pos2, glowMat, bodyColor, scale){
        var g = new THREE.Group();
        var floor = new THREE.Mesh(new THREE.CircleGeometry(12.5, 9), std(0x54482e, 1, 0));
        floor.rotation.x = -Math.PI / 2; floor.position.y = 0.14; floor.receiveShadow = true; g.add(floor);
        addAO(g, 15, 0.2);
        var altar = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 7.4, 1.1, 8), MAT.stoneDark);
        altar.position.y = 0.55; altar.castShadow = true; altar.receiveShadow = true; g.add(altar);
        for (var rk2 = 0; rk2 < 7; rk2++) {
          var ra = rk2 / 7 * Math.PI * 2 + 0.3;
          var rkM = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1 + (rk2 % 3) * 0.5), MAT.rock);
          rkM.position.set(Math.cos(ra) * 11.6, 0.9, Math.sin(ra) * 11.6);
          rkM.rotation.set(rk2 * 1.3, rk2 * 2.1, 0);
          rkM.castShadow = true; g.add(rkM);
        }
        for (var i = 0; i < 9; i++) {
          var a = (i / 9) * Math.PI * 2;
          var rockM = new THREE.Mesh(new THREE.DodecahedronGeometry(2 + (i % 3) * 0.7), MAT.rock);
          rockM.position.set(Math.cos(a) * 12.6, 1, Math.sin(a) * 12.6);
          rockM.rotation.set(i * 1.3, i * 2.1, i * 0.7);
          rockM.castShadow = true; g.add(rockM);
        }
        /* 低多边形魔像 */
        var beast = new THREE.Group();
        var body = new THREE.Mesh(new THREE.IcosahedronGeometry(4.4, 0), std(bodyColor, 0.85, 0));
        body.scale.set(1.15, 0.95, 1.3); body.position.y = 4.4; body.castShadow = true; beast.add(body);
        var head = new THREE.Mesh(new THREE.IcosahedronGeometry(2.5, 0), std(bodyColor, 0.85, 0));
        head.position.set(0, 8.6, -2.4); head.castShadow = true; beast.add(head);
        [-1, 1].forEach(function(s){
          var horn = new THREE.Mesh(new THREE.ConeGeometry(0.8, 3.6, 5), glowMat);
          horn.position.set(s * 2.2, 10.8, -2.2); horn.rotation.z = -s * 0.5; beast.add(horn);
          var eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.5), glowMat);
          eye.position.set(s * 1, 8.8, -4.6); beast.add(eye);
          var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, 3.4, 5), MAT.stoneDark);
          leg.position.set(s * 3, 1.7, 1.8); leg.castShadow = true; beast.add(leg);
          var leg2 = leg.clone(); leg2.position.z = -2.6; beast.add(leg2);
        });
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
        [-5.4, 5.4].forEach(function(off){
          var pil = new THREE.Mesh(new THREE.BoxGeometry(1.8, 8.6, 1.8), MAT.stoneDark);
          pil.position.set(off, 4.3, 0); pil.castShadow = true; g.add(pil);
          var cap = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.8, 4), MAT.stone);
          cap.position.set(off, 9.4, 0); cap.castShadow = true; g.add(cap);
        });
        var beamTop = new THREE.Mesh(new THREE.BoxGeometry(13.4, 1.5, 2.1), MAT.stone);
        beamTop.position.y = 8.2; beamTop.castShadow = true; g.add(beamTop);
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
        for (var sc2 = 0; sc2 < 6; sc2++) {
          var sa2 = sc2 / 6 * Math.PI * 2 + 0.5;
          var st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65), MAT.rock);
          st.position.set(Math.cos(sa2) * 7.6, 0.5, Math.sin(sa2) * 7.6);
          st.castShadow = true; g.add(st);
        }
        var totem = new THREE.Group();
        var tp1 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 3.2, 1.3), MAT.stoneDark);
        tp1.position.y = 1.6; tp1.castShadow = true; totem.add(tp1);
        var tp2m = new THREE.Mesh(new THREE.OctahedronGeometry(0.95), b.kind === 'blue' ? MAT.blueGlow : MAT.redGlow);
        tp2m.scale.y = 1.5; tp2m.position.y = 3.9; totem.add(tp2m);
        animCrystals.push({ mesh: tp2m, baseY: 3.9, phase: Math.random() * 6 });
        totem.position.set(-5.6, 0, -3.4);
        g.add(totem);
        var golem = new THREE.Group();
        var bodyMat = std(0x7d8894, 0.9, 0.05);
        var torso = new THREE.Mesh(new THREE.BoxGeometry(4.4, 4.6, 3.4), bodyMat);
        torso.position.y = 4.4; torso.castShadow = true; golem.add(torso);
        var head = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 2.6), bodyMat);
        head.position.y = 7.8; head.castShadow = true; golem.add(head);
        [-1, 1].forEach(function(s){
          var arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 4.4, 1.5), bodyMat);
          arm.position.set(s * 3.1, 4.2, 0); arm.rotation.z = s * 0.16; arm.castShadow = true; golem.add(arm);
          var leg = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.4, 1.8), MAT.stoneDark);
          leg.position.set(s * 1.4, 1.2, 0); golem.add(leg);
        });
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
