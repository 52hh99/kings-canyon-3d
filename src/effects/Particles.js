/* Particles.js — 漂浮微粒、阳光辉光与飘落叶 */
      /* 漂浮微粒 */
      var pGeo = new THREE.BufferGeometry();
      var pCount = 130, pArr = new Float32Array(pCount * 3);
      for (var pi = 0; pi < pCount; pi++) {
        pArr[pi * 3] = (Math.random() * 2 - 1) * 120;
        pArr[pi * 3 + 1] = 4 + Math.random() * 26;
        pArr[pi * 3 + 2] = (Math.random() * 2 - 1) * 120;
      }
      pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
      var points = new THREE.Points(pGeo, new THREE.PointsMaterial({ map: glowTex, color: 0xffe9a8, size: 2.4, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
      scene.add(points);

      /* 阳光辉光（v3.0）：朝太阳方向的大号柔光精灵 */
      var sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff2c8, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      sunSprite.position.set(-300, 470, 230);
      sunSprite.scale.setScalar(380);
      scene.add(sunSprite);

      /* 飘落叶（v3.0）：少量顶点粒子，低档减半 */
      var LEAF_N = TIER === 'low' ? 50 : 110;
      var leafGeo = new THREE.BufferGeometry();
      var leafArr = new Float32Array(LEAF_N * 3);
      var leafSpd = new Float32Array(LEAF_N);
      for (var li = 0; li < LEAF_N; li++) {
        leafArr[li * 3] = (Math.random() * 2 - 1) * 115;
        leafArr[li * 3 + 1] = Math.random() * 42 + 2;
        leafArr[li * 3 + 2] = (Math.random() * 2 - 1) * 115;
        leafSpd[li] = 1.6 + Math.random() * 2.2;
      }
      leafGeo.setAttribute('position', new THREE.BufferAttribute(leafArr, 3));
      var leaves = new THREE.Points(leafGeo, new THREE.PointsMaterial({ color: 0xd8e08a, size: 1.5, transparent: true, opacity: 0.8, depthWrite: false }));
      scene.add(leaves);
