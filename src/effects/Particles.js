/* Particles.js — 漂浮微粒、阳光辉光与飘落叶（阶段五：微粒/落叶延迟构建，先出画面再补细节） */
      /* 阳光辉光（v3.0）：朝太阳方向的大号柔光精灵——便宜且影响第一眼观感，保持立即构建 */
      var sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff2c8, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      sunSprite.position.set(-300, 470, 230);
      sunSprite.scale.setScalar(380);
      scene.add(sunSprite);

      /* 漂浮微粒与飘落叶：延迟到首帧之后构建，缩短安卓首屏阻塞；构建前主循环与画质应用都有守卫 */
      var points = null, leaves = null, leafGeo = null, leafSpd = null;
      var LEAF_N = TIER === 'low' ? 50 : 110;
      function buildParticles(){
        if (points || leaves) return;
        var pGeo = new THREE.BufferGeometry();
        var pCount = 130, pArr = new Float32Array(pCount * 3);
        for (var pi = 0; pi < pCount; pi++) {
          pArr[pi * 3] = (Math.random() * 2 - 1) * 120;
          pArr[pi * 3 + 1] = 4 + Math.random() * 26;
          pArr[pi * 3 + 2] = (Math.random() * 2 - 1) * 120;
        }
        pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
        points = new THREE.Points(pGeo, new THREE.PointsMaterial({ map: glowTex, color: 0xffe9a8, size: 2.4, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
        scene.add(points);
        var leafArr = new Float32Array(LEAF_N * 3);
        leafSpd = new Float32Array(LEAF_N);
        for (var li = 0; li < LEAF_N; li++) {
          leafArr[li * 3] = (Math.random() * 2 - 1) * 115;
          leafArr[li * 3 + 1] = Math.random() * 42 + 2;
          leafArr[li * 3 + 2] = (Math.random() * 2 - 1) * 115;
          leafSpd[li] = 1.6 + Math.random() * 2.2;
        }
        leafGeo = new THREE.BufferGeometry();
        leafGeo.setAttribute('position', new THREE.BufferAttribute(leafArr, 3));
        leaves = new THREE.Points(leafGeo, new THREE.PointsMaterial({ color: 0xd8e08a, size: 1.5, transparent: true, opacity: 0.8, depthWrite: false }));
        scene.add(leaves);
        if (typeof applyQuality === 'function') applyQuality(); /* 按当前画质档同步可见性 */
      }
      if (window.requestIdleCallback) requestIdleCallback(function(){ buildParticles(); }, { timeout: 1200 });
      else setTimeout(buildParticles, 400);
