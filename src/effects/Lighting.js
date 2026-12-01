/* Lighting.js — 半球光、太阳光（阴影）与补光 */
      /* ================= 灯光 ================= */
      var hemi = new THREE.HemisphereLight(0xcfe5ff, 0x39543a, 0.95);
      scene.add(hemi);
      var sun = new THREE.DirectionalLight(0xffe9c4, 2.1);
      sun.position.set(-90, 150, 70);
      sun.castShadow = true;
      sun.shadow.mapSize.set(TIER === 'high' ? 2048 : (shadowLevel === 1 ? 512 : 1024), TIER === 'high' ? 2048 : (shadowLevel === 1 ? 512 : 1024));
      sun.shadow.camera.left = -150; sun.shadow.camera.right = 150;
      sun.shadow.camera.top = 150; sun.shadow.camera.bottom = -150;
      sun.shadow.camera.near = 20; sun.shadow.camera.far = 420;
      sun.shadow.bias = -0.0004;
      sun.shadow.normalBias = 0.35;
      scene.add(sun);
      var fill = new THREE.DirectionalLight(0xbcd6ff, 0.45);
      fill.position.set(110, 80, -90);
      scene.add(fill);
