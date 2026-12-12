/* Renderer.js — WebGL 渲染器、程序纹理工厂、材质表与自适应画质应用 */
      /* ================= 基础设置 ================= */
      var container = document.getElementById('scene');
      var renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', stencil: false });
      renderer.setPixelRatio(Math.min(DPR, PR_STEPS[prIdx]));
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.shadowMap.enabled = shadowLevel > 0;
      renderer.shadowMap.type = THREE.PCFShadowMap; /* r186 已移除 PCFSoft，显式用 PCF 免控制台警告，效果与之前实际运行一致 */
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
      /* 阶段三：凹凸纹理（线性空间，不设 SRGB）——给石材/岩石/草地加表面起伏 */
      function bumpTex(rep, contrast, size){
        size = size || 128;
        var c = document.createElement('canvas'); c.width = c.height = size;
        var x = c.getContext('2d');
        x.fillStyle = 'rgb(128,128,128)'; x.fillRect(0, 0, size, size);
        for (var i = 0; i < 3200; i++) {
          var v = 128 + Math.floor((trand() - 0.5) * contrast);
          x.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
          x.fillRect(trand() * size, trand() * size, 1 + trand() * 3, 1 + trand() * 3);
        }
        var t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
        return t;
      }
      var BUMP_ROCK = bumpTex(2, 150), BUMP_GROUND = bumpTex(26, 110), BUMP_WOOD = bumpTex(1, 90);
      var MAT = {
        grass: std(0x4d7f3c, 1, 0, { map: noiseTex(30, 46), bumpMap: BUMP_GROUND, bumpScale: 0.6 }),
        grassDark: std(0x3a6630, 1, 0, { bumpMap: BUMP_GROUND, bumpScale: 0.5 }),
        jungle: std(0x406f34, 1, 0, { map: noiseTex(9, 60), bumpMap: BUMP_GROUND, bumpScale: 0.6 }),
        lane: std(0xb5a37f, 0.95, 0, { map: slabTex(), bumpMap: BUMP_ROCK, bumpScale: 0.25 }),
        laneEdge: std(0x8f7f5e, 0.95, 0, { bumpMap: BUMP_ROCK, bumpScale: 0.3 }),
        stone: std(0x8d929c, 0.88, 0.05, { map: noiseTex(2, 34), bumpMap: BUMP_ROCK, bumpScale: 0.5 }),
        stoneDark: std(0x646a75, 0.88, 0.05, { map: noiseTex(2, 30), bumpMap: BUMP_ROCK, bumpScale: 0.5 }),
        rock: std(0x77716a, 1, 0, { map: noiseTex(1, 52), bumpMap: BUMP_ROCK, bumpScale: 0.9 }),
        trunk: std(0x6b4a2f, 1, 0, { bumpMap: BUMP_WOOD, bumpScale: 0.5 }),
        leaf: std(0x2f6b2f, 1, 0),
        leaf2: std(0x3d7d35, 1, 0),
        bush: std(0x57913f, 1, 0),
        gold: std(0xc9a24a, 0.28, 0.95),
        blueTeam: std(0x2f6fd0, 0.5, 0.2),
        redTeam: std(0xc23b31, 0.5, 0.2),
        blueGlow: std(0x3f8cff, 0.3, 0, { emissive: 0x2f7bff, emissiveIntensity: 1.6 }),
        redGlow: std(0xff5f52, 0.3, 0, { emissive: 0xff3b2f, emissiveIntensity: 1.6 }),
        purpleGlow: std(0x9a6bff, 0.3, 0, { emissive: 0x7a3cff, emissiveIntensity: 1.4 }),
        orangeGlow: std(0xffa63f, 0.3, 0, { emissive: 0xff8a1e, emissiveIntensity: 1.4 })
      };
      /* 阶段三：植被风动——顶点着色器轻摆（树冠/草丛），相位取自顶点坐标，实例化与合并几何通用 */
      var windUniform = { value: 0 };
      function addWind(mat){
        mat.onBeforeCompile = function(shader){
          shader.uniforms.uWindT = windUniform;
          shader.vertexShader = 'uniform float uWindT;\n' + shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n' +
            'float windPh = position.x * 0.35 + position.z * 0.27;\n' +
            'float windAmt = smoothstep(-1.0, 4.0, position.y) * 0.09;\n' +
            'transformed.x += sin(uWindT * 1.4 + windPh) * windAmt;\n' +
            'transformed.z += cos(uWindT * 1.1 + windPh * 1.3) * windAmt * 0.6;'
          );
        };
      }
      addWind(MAT.leaf); addWind(MAT.leaf2); addWind(MAT.bush);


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
        if (typeof updatePostState === 'function') updatePostState(); /* 阶段三：后期链随画质档开关 */
      }
      /* 手动画质档（顶栏「画质」按钮）：五档循环，手动档直接定死像素比/阴影，治理器不干预 */
      var QUALITY_MODES = ['auto', 'high', 'mid', 'low', 'eco'];
      var QUALITY_MODE_CN = { auto: '自动', high: '高', mid: '中', low: '低', eco: '省电' };
      function applyQualityMode(){
        if (qualityMode === 'high') { prIdx = PR_STEPS.length - 1; shadowLevel = 2; }
        else if (qualityMode === 'mid') { prIdx = Math.min(1, PR_STEPS.length - 1); shadowLevel = 1; }
        else if (qualityMode === 'low') { prIdx = 0; shadowLevel = 1; }
        else if (qualityMode === 'eco') { prIdx = 0; shadowLevel = 0; }
        applyQuality();
      }
