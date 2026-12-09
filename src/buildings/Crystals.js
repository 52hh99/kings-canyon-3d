/* Crystals.js — AO 贴地影助手、动画注册表与水晶（晶簇/双符文环） */
      /* 环境遮蔽贴地影（v3.0）：径向渐变暗盘假 AO，几乎零成本 */
      var aoTex = (function(){
        var c = document.createElement('canvas'); c.width = c.height = 128;
        var x = c.getContext('2d');
        var g = x.createRadialGradient(64, 64, 6, 64, 64, 62);
        g.addColorStop(0, 'rgba(10,18,8,0.5)'); g.addColorStop(0.7, 'rgba(10,18,8,0.28)'); g.addColorStop(1, 'rgba(10,18,8,0)');
        x.fillStyle = g; x.fillRect(0, 0, 128, 128);
        return new THREE.CanvasTexture(c);
      })();
      function addAO(parent, r, y){
        var m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2),
          new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false }));
        m.rotation.x = -Math.PI / 2;
        m.position.y = y || 0.07;
        m.renderOrder = 1;
        parent.add(m);
        return m;
      }

      /* ================= 建筑：水晶 / 防御塔 ================= */
      var animCrystals = [];
      var animIdles = []; /* v2.0：魔像/石像待机浮动 */
      var animSpin = [];  /* v3.0：旋转件（水晶符文环） */
      var animFlags = []; /* v3.0：塔顶旗帜 */
      var animSways = []; /* v3.0：草丛轻摆 */
      var animFrames = []; /* V4.6：逐帧动画精灵（红 BUFF 女孩视频帧条） */
      function buildCrystal(team, pos2){
        var g = new THREE.Group();
        var isBlue = team === 'blue';
        /* 阶段二：台阶与主晶基座按材质合并 */
        g.add(Kit.mesh([ Kit.part(Kit.cyl(18.6, 20.4, 0.9, 8), 0, 0.45, 0),
                         Kit.part(Kit.cyl(3.4, 5.2, 4.6, 6), 0, 3.8, 0) ], MAT.stoneDark, true, true));
        var plat = new THREE.Mesh(new THREE.CylinderGeometry(15, 17, 1.6, 8), MAT.stone);
        plat.position.y = 0.8; plat.receiveShadow = true; plat.castShadow = true; g.add(plat);
        addAO(g, 19, 0.09);
        var ringM = new THREE.Mesh(new THREE.TorusGeometry(13.4, 0.55, 8, 40), isBlue ? MAT.blueGlow : MAT.redGlow);
        ringM.rotation.x = Math.PI / 2; ringM.position.y = 1.7; g.add(ringM);
        animSpin.push({ mesh: ringM, speed: 0.4 });
        /* V4.2：主晶簇改 2.5D 立绘（蓝/红水晶），台座/符文环/光源/出生泉保留 */
        var ctex = new THREE.TextureLoader().load(window.BOSS_ART[isBlue ? 'crystalBlue' : 'crystalRed']);
        ctex.colorSpace = THREE.SRGBColorSpace;
        var cspr = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctex, transparent: true, alphaTest: 0.05 }));
        cspr.center.set(0.5, 0);
        var cH = 14;
        cspr.scale.set(cH * (isBlue ? 0.77 : 0.804), cH, 1);
        cspr.position.y = 5.2;
        g.add(cspr);
        var ring2 = new THREE.Mesh(new THREE.TorusGeometry(10.6, 0.34, 8, 40), isBlue ? MAT.blueGlow : MAT.redGlow);
        ring2.rotation.x = Math.PI / 2; ring2.position.y = 1.75; g.add(ring2);
        animSpin.push({ mesh: ring2, speed: -0.28 });
        var light = new THREE.PointLight(isBlue ? 0x3f8cff : 0xff5f52, 420, 55, 2);
        light.position.y = 12; g.add(light);
        /* 出生点小泉 */
        var pool = new THREE.Mesh(new THREE.CircleGeometry(5.4, 20),
          new THREE.MeshStandardMaterial({ color: isBlue ? 0x63b3ff : 0xff9a8a, roughness: 0.2, emissive: isBlue ? 0x1c5fd6 : 0xd63a1c, emissiveIntensity: 0.7 }));
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(isBlue ? 9 : -9, 1.68, isBlue ? -9 : 9);
        g.add(pool);
        g.position.set(pos2.x, terrainH(pos2.x, pos2.y), pos2.y);
        world.add(g);
        return g;
      }
