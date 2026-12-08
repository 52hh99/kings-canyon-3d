/* Terrain.js — 高度函数与高度场地形（戏剧化悬崖峡谷） */
      /* ================= V4.0 高度场地形（戏剧化悬崖峡谷） ================= */
      function sstep(a, b, v){ var t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }
      function plateauF(x, z){
        var dB = Math.hypot(x - BLUE_BASE.x, z - BLUE_BASE.y);
        var dR = Math.hypot(x - RED_BASE.x, z - RED_BASE.y);
        return Math.max(1 - sstep(18, 40, dB), 1 - sstep(18, 40, dR));
      }
      /* 高度函数：全场唯一标准。野区丘陵 + 河道下切峡谷(-8) + 基地高地(+6.5) + 边缘山脊(+13)，兵线走廊压平 */
      function terrainH(x, z){
        var h = Math.sin(x * 0.045 + 1.7) * Math.cos(z * 0.05 - 0.6) * 1.7
              + Math.sin((x + z) * 0.021 + 0.8) * 1.3
              + Math.sin(Math.hypot(x, z) * 0.05) * 0.5;
        var dr = distToRiver(x, z);
        h -= 8 * Math.pow(1 - sstep(5, 21, dr), 1.6);
        var pf = plateauF(x, z);
        h = h * (1 - pf) + 6.5 * pf;
        var e = Math.max(Math.abs(x), Math.abs(z));
        h += 13 * sstep(97, 112, e);
        var dl = distToLane(x, z);
        var cf = sstep(6.5, 15, dl);
        var pathH = 6.5 * pf;
        return pathH * (1 - cf) + h * cf;
      }
      /* 地基台座（下沉，让峡谷穿过） */
      var baseSlab = new THREE.Mesh(new THREE.BoxGeometry(MAP + 26, 10, MAP + 26), MAT.rock);
      baseSlab.position.y = -13.4;
      baseSlab.receiveShadow = true;
      world.add(baseSlab);
      var rim = new THREE.Mesh(new THREE.BoxGeometry(MAP + 34, 4, MAP + 34), MAT.stoneDark);
      rim.position.y = -17.5;
      world.add(rim);
      /* 高度场地面：顶点位移 + 顶点色（草/岩/沙按坡度与高度混合） */
      var TER_SEG = TIER === 'high' ? 256 : (TIER === 'medium' ? 176 : 110);
      var groundGeo = new THREE.PlaneGeometry(MAP, MAP, TER_SEG, TER_SEG);
      groundGeo.rotateX(-Math.PI / 2);
      (function displaceGround(){
        var pos = groundGeo.attributes.position;
        var colors = new Float32Array(pos.count * 3);
        var cGrass = new THREE.Color(0x59853f), cGrass2 = new THREE.Color(0x74a24e);
        var cJungle = new THREE.Color(0x40642c), cDry = new THREE.Color(0xb39b45);
        var cRock = new THREE.Color(0x7d786d), cRockDark = new THREE.Color(0x4e4940), cSand = new THREE.Color(0x9a8a68);
        var cWet = new THREE.Color(0x36281a), cHigh = new THREE.Color(0x86ac5e);
        var c = new THREE.Color(), cRockMix = new THREE.Color();
        /* 写实化：双层值噪声做斑块与边缘破碎，避免等高线式色带 */
        function vnoise(x, z){ return Math.sin(x * 0.115 + Math.sin(z * 0.131) * 1.7) * Math.cos(z * 0.093 + Math.sin(x * 0.071) * 1.3); }
        for (var vi = 0; vi < pos.count; vi++) {
          var vx = pos.getX(vi), vz = pos.getZ(vi);
          var vh = terrainH(vx, vz);
          pos.setY(vi, vh);
          var slope = Math.abs(terrainH(vx + 2, vz) - vh) + Math.abs(terrainH(vx, vz + 2) - vh);
          var n1 = vnoise(vx, vz), n2 = vnoise(vx * 0.37 + 40, vz * 0.37 - 25), n3 = vnoise(vx * 2.3 + 17, vz * 2.3 - 9);
          var grain = 0.5 + 0.5 * Math.sin(vx * 12.9898 + vz * 78.233);
          /* 草地基底：大斑块色差 + 细颗粒 */
          c.copy(cGrass).lerp(cGrass2, 0.5 + 0.5 * n1).lerp(cGrass2, grain * 0.28);
          /* 植被过渡（二次加强）：斑块内部叠高频细噪声调制，近景呈细密斑驳纹理而非整片平涂 */
          var nFine = vnoise(vx * 2.3 + 11, vz * 2.3 - 7);
          var mottle = 0.72 + 0.5 * (0.5 + 0.5 * nFine);
          if (slope < 0.75 && vh > -1.5 && vh < 4.2 && n2 > 0.08) c.lerp(cJungle, Math.min(0.85, (n2 - 0.08) * 1.6) * mottle);
          if (slope < 0.8 && vh > -1.5 && n3 > 0.18) c.lerp(cDry, Math.min(0.9, (n3 - 0.18) * 2.2));
          /* 高度过渡：阈值被噪声扰动，边缘呈自然破碎状 */
          var hiEdge = 4.2 + n1 * 1.3;
          if (vh > hiEdge) c.lerp(cHigh, Math.min(1, (vh - hiEdge) / 4));
          var sandEdge = -2.2 + n1 * 1.0;
          if (vh < sandEdge) c.lerp(cSand, Math.min(1, (sandEdge - vh) / 4));
          /* 坡面岩石：深浅岩色斑驳 + 淡淡层理（按高度的微明暗带） */
          var rk = sstep(0.85, 1.9, slope);
          if (rk > 0) {
            var strataRaw = Math.sin(vh * 2.6 + n1 * 0.8);
            var strataSh = Math.sign(strataRaw) * Math.pow(Math.abs(strataRaw), 0.6);
            var bandMix = Math.max(0, Math.min(1, 0.5 + 0.55 * strataSh));
            cRockMix.copy(cRockDark).lerp(cRock, bandMix * 0.85 + (0.5 + 0.5 * n2) * 0.15);
            var strataMul = 1 + 0.15 * strataSh;
            cRockMix.r *= strataMul; cRockMix.g *= strataMul; cRockMix.b *= strataMul;
            c.lerp(cRockMix, rk);
          }
          /* 河岸湿痕（三轮加强）：近黑深褐、满强度核心带加宽紧贴水位线（水面 y=-3.6），一眼可辨的岸线条带；仍须最后叠加防被岩石着色盖掉 */
          var wetK = (1 - sstep(1.3, 2.6, Math.abs(vh + 3.55))) * (0.9 + 0.25 * (0.5 + 0.5 * n1));
          if (wetK > 0) c.lerp(cWet, Math.min(1, wetK));
          colors[vi * 3] = c.r; colors[vi * 3 + 1] = c.g; colors[vi * 3 + 2] = c.b;
        }
        groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        groundGeo.computeVertexNormals();
      })();
      var ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ map: noiseTex(30, 40), bumpMap: BUMP_GROUND, bumpScale: 0.4, vertexColors: true, roughness: 1, metalness: 0 }));
      ground.receiveShadow = true;
      world.add(ground);
      /* 台座之外的远景地面与山影 */
      var outer = new THREE.Mesh(new THREE.CircleGeometry(700, 40), std(0x5c8452, 1, 0));
      outer.rotation.x = -Math.PI / 2;
      outer.position.y = -16.5;
      scene.add(outer);
      for (var mi = 0; mi < 9; mi++) {
        var ang = (mi / 9) * Math.PI * 2 + 0.35;
        var dist = 330 + (mi % 3) * 70;
        var mtn = new THREE.Mesh(new THREE.ConeGeometry(60 + (mi % 4) * 16, 90 + (mi % 3) * 42, 5), std(0x6d8aa8, 1, 0));
        mtn.position.set(Math.cos(ang) * dist, 12, Math.sin(ang) * dist);
        mtn.rotation.y = ang * 2.3;
        scene.add(mtn);
      }
      buildLane('top'); buildLane('mid'); buildLane('bottom');
      /* 野区色差已由地形顶点色承担（V4.0 移除平面贴花） */
