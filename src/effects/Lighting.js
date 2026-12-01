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
      scene.add(sun.target);

      /* ================= 阶段三：环境反射（IBL） ================= */
      /* 程序化等距圆柱天空图（与现有天空同色系 + 暖色太阳晕 + 地面绿），经 PMREM 生成环境贴图，
         只供 PBR 材质反射/环境光，不改变背景。失败则静默跳过，保持原光照。 */
      var SUN_DIR = new THREE.Vector3(-90, 150, 70).normalize();
      try {
        var envC = document.createElement('canvas'); envC.width = 512; envC.height = 256;
        var ex = envC.getContext('2d');
        var eg = ex.createLinearGradient(0, 0, 0, 256);
        eg.addColorStop(0, '#4a7fb8'); eg.addColorStop(0.42, '#8fb6da');
        eg.addColorStop(0.52, '#d7e6f2'); eg.addColorStop(0.58, '#7d8f6a'); eg.addColorStop(1, '#46543c');
        ex.fillStyle = eg; ex.fillRect(0, 0, 512, 256);
        var sunBlob = ex.createRadialGradient(150, 74, 4, 150, 74, 90);
        sunBlob.addColorStop(0, 'rgba(255,244,214,0.95)'); sunBlob.addColorStop(0.25, 'rgba(255,230,170,0.45)'); sunBlob.addColorStop(1, 'rgba(255,230,170,0)');
        ex.fillStyle = sunBlob; ex.fillRect(0, 0, 512, 256);
        var envTex = new THREE.CanvasTexture(envC);
        envTex.mapping = THREE.EquirectangularReflectionMapping;
        envTex.colorSpace = THREE.SRGBColorSpace;
        var pmrem = new THREE.PMREMGenerator(renderer);
        var envRT = pmrem.fromEquirectangular(envTex);
        scene.environment = envRT.texture;
        pmrem.dispose(); envTex.dispose();
        /* 环境强度分档：漫反射面压低防发灰，金属件拉高吃反射 */
        Object.keys(MAT).forEach(function(k){ MAT[k].envMapIntensity = 0.38; });
        MAT.gold.envMapIntensity = 1.25;
        MAT.stone.envMapIntensity = 0.55; MAT.stoneDark.envMapIntensity = 0.55;
        MAT.blueGlow.envMapIntensity = 0.5; MAT.redGlow.envMapIntensity = 0.5;
        MAT.purpleGlow.envMapIntensity = 0.5; MAT.orangeGlow.envMapIntensity = 0.5;
      } catch (envErr) { /* IBL 不可用时保持 v3 光照，不报错 */ }

      /* ================= 阶段三：阴影跟随分区 ================= */
      /* 阴影相机不再罩全图：以镜头焦点为中心、半径随镜头距离伸缩，把阴影分辨率集中在正看的区域；
         焦点按 4 单位取整防阴影游泳。由主循环节流调用。 */
      var _sunApplied = { r: 0, x: 1e9, z: 1e9 };
      function updateSunShadow(){
        if (!sun.castShadow) return;
        var dist = camera.position.distanceTo(controls.target);
        var r = Math.max(95, Math.min(175, dist * 0.72));
        var tx = Math.round(controls.target.x / 4) * 4;
        var tz = Math.round(controls.target.z / 4) * 4;
        if (Math.abs(r - _sunApplied.r) < 6 && Math.abs(tx - _sunApplied.x) < 4 && Math.abs(tz - _sunApplied.z) < 4) return;
        _sunApplied.r = r; _sunApplied.x = tx; _sunApplied.z = tz;
        sun.target.position.set(tx, 0, tz);
        sun.position.set(tx + SUN_DIR.x * 260, SUN_DIR.y * 260, tz + SUN_DIR.z * 260);
        var c = sun.shadow.camera;
        c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 30; c.far = 640;
        c.updateProjectionMatrix();
        sun.target.updateMatrixWorld();
      }
