/* Renderer.js — WebGL 渲染器、程序纹理工厂、材质表与自适应画质应用 */
      /* ================= 基础设置 ================= */
      var container = document.getElementById('scene');
      var renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', stencil: false });
      renderer.setPixelRatio(Math.min(DPR, PR_STEPS[prIdx]));
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.shadowMap.enabled = shadowLevel > 0;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.appendChild(renderer.domElement);


      /* ================= 材质 ================= */
      function std(color, rough, metal, extra){
        var m = new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: rough, metalness: metal || 0, flatShading: true }, extra || {}));
        return m;
      }
      /* 程序纹理（v3.0）：近白噪点/石板纹，乘在原材质色上加细节，零外部资源 */
      var _tseed = 424243;
      function trand(){ _tseed = (_tseed * 1664525 + 1013904223) >>> 0; return _tseed / 4294967296; }
      function noiseTex(rep, contrast, size){
        size = size || 128;
        var c = document.createElement('canvas'); c.width = c.height = size;
        var x = c.getContext('2d');
        x.fillStyle = 'rgb(236,236,236)'; x.fillRect(0, 0, size, size);
        for (var i = 0; i < 2600; i++) {
          var v = 236 + Math.floor((trand() - 0.5) * contrast);
          x.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
          x.fillRect(trand() * size, trand() * size, 1 + trand() * 2, 1 + trand() * 2);
        }
        var t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
      }
      function slabTex(){
        var s = 128, c = document.createElement('canvas'); c.width = c.height = s;
        var x = c.getContext('2d');
        x.fillStyle = 'rgb(238,238,238)'; x.fillRect(0, 0, s, s);
        for (var i = 0; i < 1500; i++) {
          var v = 225 + Math.floor(trand() * 30);
          x.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
          x.fillRect(trand() * s, trand() * s, 2, 2);
        }
        x.strokeStyle = 'rgba(90,80,60,0.55)'; x.lineWidth = 3;
        x.strokeRect(0, 0, s, s);
        x.beginPath(); x.moveTo(s / 2, 0); x.lineTo(s / 2, s); x.stroke();
        var t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 1);
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
      }
      var MAT = {
        grass: std(0x4d7f3c, 1, 0, { map: noiseTex(30, 46) }),
        grassDark: std(0x3a6630, 1, 0),
        jungle: std(0x406f34, 1, 0, { map: noiseTex(9, 60) }),
        lane: std(0xb5a37f, 0.95, 0, { map: slabTex() }),
        laneEdge: std(0x8f7f5e, 0.95, 0),
        stone: std(0x8d929c, 0.9, 0.05, { map: noiseTex(2, 34) }),
        stoneDark: std(0x646a75, 0.9, 0.05, { map: noiseTex(2, 30) }),
        rock: std(0x77716a, 1, 0, { map: noiseTex(1, 52) }),
        trunk: std(0x6b4a2f, 1, 0),
        leaf: std(0x2f6b2f, 1, 0),
        leaf2: std(0x3d7d35, 1, 0),
        bush: std(0x57913f, 1, 0),
        gold: std(0xc9a24a, 0.35, 0.85),
        blueTeam: std(0x2f6fd0, 0.5, 0.2),
        redTeam: std(0xc23b31, 0.5, 0.2),
        blueGlow: std(0x3f8cff, 0.3, 0, { emissive: 0x2f7bff, emissiveIntensity: 1.6 }),
        redGlow: std(0xff5f52, 0.3, 0, { emissive: 0xff3b2f, emissiveIntensity: 1.6 }),
        purpleGlow: std(0x9a6bff, 0.3, 0, { emissive: 0x7a3cff, emissiveIntensity: 1.4 }),
        orangeGlow: std(0xffa63f, 0.3, 0, { emissive: 0xff8a1e, emissiveIntensity: 1.4 })
      };


      /* 自适应画质应用：像素比 / 阴影等级 / 微粒开关（v2.0） */
      function applyQuality(){
        renderer.setPixelRatio(Math.min(DPR, PR_STEPS[prIdx]));
        var wantShadow = shadowLevel > 0;
        if (renderer.shadowMap.enabled !== wantShadow) {
          renderer.shadowMap.enabled = wantShadow;
          scene.traverse(function(o){
            if (o.material) {
              (Array.isArray(o.material) ? o.material : [o.material]).forEach(function(m){ m.needsUpdate = true; });
            }
          });
        }
        if (wantShadow) {
          var size = shadowLevel === 2 ? (TIER === 'high' ? 2048 : 1024) : 512;
          if (sun.shadow.mapSize.x !== size) {
            sun.shadow.mapSize.set(size, size);
            if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
          }
        }
        if (typeof points !== 'undefined' && points) points.visible = !(prIdx === 0 && shadowLevel === 0);
        var eco = prIdx === 0 && shadowLevel === 0; /* 最低档：关河面高光与落叶，先保稳定 */
        if (typeof riverSpark !== 'undefined' && riverSpark) riverSpark.visible = !eco;
        if (typeof leaves !== 'undefined' && leaves) leaves.visible = !eco;
      }
