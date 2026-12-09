/* Bases.js — 野怪坑、基地大门与 BUFF 营地 */
      /* ================= 野怪营地与坑位 ================= */
      function buildPit(pos2, glowMat, bodyColor, scale, kind){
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
        /* 大型野怪本体（V4.2）：2.5D 立绘版——主宰=紫晶龙立绘、暴君=凶兽立绘，广告牌精灵始终朝向镜头；待机浮动沿用 animIdles，玩法按坑位坐标找本体不受影响 */
        var beast = new THREE.Group();
        var isDragon = kind === 'dragon';
        var tex = new THREE.TextureLoader().load(window.BOSS_ART[isDragon ? 'dragon' : 'tyrant']);
        tex.colorSpace = THREE.SRGBColorSpace;
        var spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.05 }));
        spr.center.set(0.5, 0);
        spr.position.y = 3.0; /* V4.2：抬到水面线，免得下缘被水面齐切 */
        var sH = isDragon ? 12.4 : 10.5;
        var sW = sH * (isDragon ? 0.503 : 1.052);
        spr.scale.set(sW, sH, 1);
        beast.add(spr);
        animIdles.push({ g: beast, baseY: 1.1, phase: Math.random() * 6, amp: 0.18, sway: 0.05 });
        beast.scale.setScalar(scale || 1);
        g.add(beast);
        g.position.set(pos2.x, terrainH(pos2.x, pos2.y), pos2.y);
        world.add(g);
        return g;
      }
      /* 基地大门（V4.5）：改 2.5D 立绘——石门广告牌精灵（蓝/红水晶徽记版），横跨中路出口；精灵恒朝镜头，不再需要朝向旋转 */
      function buildGate(team, base){
        var g = new THREE.Group();
        var isBlue = team === 'blue';
        var dirx = -Math.sign(base.x), dirz = -Math.sign(base.y);
        var px = base.x + dirx * 30, pz = base.y + dirz * 30;
        var gateTex = new THREE.TextureLoader().load(window.BOSS_ART[isBlue ? 'gateBlue' : 'gateRed']);
        gateTex.colorSpace = THREE.SRGBColorSpace;
        var gateSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: gateTex, transparent: true, alphaTest: 0.05 }));
        gateSpr.center.set(0.5, 0);
        var gateH = 12.5;
        gateSpr.scale.set(gateH * (isBlue ? 0.773 : 0.743), gateH, 1);
        g.add(gateSpr);
        g.position.set(px, terrainH(px, pz) - 0.4, pz);
        world.add(g);
      }
      buildGate('blue', BLUE_BASE);
      buildGate('red', RED_BASE);

      locById['pit-zhuzai'].obj = buildPit(PIT_ZHUZAI, MAT.purpleGlow, 0x5a4a72, 1.25, 'dragon');
      locById['pit-baojun'].obj = buildPit(PIT_BAOJUN, MAT.orangeGlow, 0x6b4a26, 1.0, 'tyrant');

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
        /* V4.2：石像本体改 2.5D 立绘（蓝/红魔像广告牌精灵）；图腾柱基座保留 3D 件，头顶宝石与营地水晶照旧 */
        var darkMesh = Kit.mesh([ Kit.part(Kit.box(1.3, 3.2, 1.3), -5.6, 1.6, -3.4) ], MAT.stoneDark, true, false);
        g.add(darkMesh);
        var gH = b.kind === 'blue' ? 9.2 : 9.4; /* V4.3：蓝/红 BUFF 本体换成用户供图抠图立绘（蓝=黄色小胖 0.93；红=黄衣女孩全身版） */
        var gspr;
        if (b.kind === 'red') {
          /* V4.6：红 BUFF 女孩改逐帧动画——用户 WhatsApp 视频前段全身镜头逐帧抠图拼成帧条（8 帧），Engine 里乒乓循环播放，她会在营地里动起来 */
          var atlas = new THREE.TextureLoader().load(window.BOSS_ART.redAnim);
          atlas.colorSpace = THREE.SRGBColorSpace;
          var NF = 8, frames = [];
          for (var fi = 0; fi < NF; fi++) {
            var ft = atlas.clone();
            ft.repeat.set(1 / NF, 1);
            ft.offset.set(fi / NF, 0);
            ft.needsUpdate = true;
            frames.push(ft);
          }
          var gmat = new THREE.SpriteMaterial({ map: frames[0], transparent: true, alphaTest: 0.05 });
          gspr = new THREE.Sprite(gmat);
          animFrames.push({ mat: gmat, frames: frames, phase: Math.random() * 2, cur: -1 });
          gspr.center.set(0.5, 0);
          gspr.scale.set(gH * 0.681, gH, 1);
        } else {
          var gtex = new THREE.TextureLoader().load(window.BOSS_ART.blue);
          gtex.colorSpace = THREE.SRGBColorSpace;
          gspr = new THREE.Sprite(new THREE.SpriteMaterial({ map: gtex, transparent: true, alphaTest: 0.05 }));
          gspr.center.set(0.5, 0);
          gspr.scale.set(gH * 0.93, gH, 1);
        }
        golem.add(gspr);
        var gem = new THREE.Mesh(new THREE.OctahedronGeometry(1.35), b.kind === 'blue' ? MAT.blueGlow : MAT.redGlow);
        gem.position.y = 12.4; golem.add(gem); /* V4.2：宝石抬高，不挡立绘的头 */
        animCrystals.push({ mesh: gem, baseY: 12.4, phase: Math.random() * 6 });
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
