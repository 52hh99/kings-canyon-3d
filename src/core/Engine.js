/* Engine.js — 引导、错误捕获、设备分级与主循环（王者峡谷 3D V4.0 模块化） */
      var APP_VERSION = '4.0.0-dev';
      console.log('王者峡谷 3D 交互版 v' + APP_VERSION);
      var errBox = document.getElementById('errBox');
      function showErr(msg){ errBox.style.display = 'block'; errBox.textContent = '出现问题：' + msg; }
      window.addEventListener('error', function(e){ showErr(e.message || '未知错误'); });
      window.addEventListener('unhandledrejection', function(e){ showErr('异步错误：' + (e.reason && e.reason.message || e.reason)); });

      if (!window.THREE) { showErr('Three.js 未能加载。'); throw new Error('Three.js missing'); } /* 模块化：顶层不能用 return，改抛错 */

      var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      /* ================= 设备分级（v2.0 自适应画质） ================= */
      var DPR = window.devicePixelRatio || 1;
      var CORES = navigator.hardwareConcurrency || 4;
      var MEM = navigator.deviceMemory || 4; /* 仅部分安卓 Chrome 提供 */
      var TOUCH = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      var SMALL = Math.min(window.innerWidth, window.innerHeight) < 820;
      var TIER = (!TOUCH && !SMALL && CORES >= 8) ? 'high' : ((CORES <= 4 || MEM <= 3) ? 'low' : 'medium');
      var TIER_MAX_PR = TIER === 'high' ? 2 : (TIER === 'medium' ? 1.5 : 1.25);
      var PR_STEPS = [1, 1.25, 1.5, 1.75, 2].filter(function(v){ return v <= TIER_MAX_PR + 0.001; });
      if (!PR_STEPS.length) PR_STEPS = [1];
      var prIdx = 0;
      for (var psi = 0; psi < PR_STEPS.length; psi++) { if (PR_STEPS[psi] <= 1.25) prIdx = psi; }
      var shadowLevel = TIER === 'low' ? 1 : 2; /* 2=完整 1=低清 0=关闭，由 FPS 监测动态升降 */

/* ---- 主循环与 FPS 自适应（原 main 末段） ---- */
      /* ================= 主循环 ================= */
      var lastFrameMs = performance.now();
      var elapsed = 0;
      var loaderDone = false;
      var rafId = 0, appPaused = false, glLost = false;
      var TMP_A = new THREE.Vector2(), TMP_B = new THREE.Vector2();
      /* FPS 监测与自适应画质（v2.0）：每 2 秒评估，掉帧降档、流畅升档，变更后锁定 4 秒防抖 */
      var fpsEMA = 60, qualityTimer = 0, upStreak = 0;
      var shadowTimer = 0; /* 阶段三：阴影跟随节流计时 */
      var qualityLockUntil = performance.now() + 6000;
      function fpsTick(dt){
        if (dt > 0) fpsEMA = fpsEMA * 0.95 + (1 / dt) * 0.05;
        qualityTimer += dt;
        if (qualityTimer < 2 || performance.now() < qualityLockUntil) return;
        qualityTimer = 0;
        if (fpsEMA < 27 && (prIdx > 0 || shadowLevel > 0)) {
          if (prIdx > 0) prIdx--; else shadowLevel--;
          upStreak = 0; qualityLockUntil = performance.now() + 4000;
          applyQuality();
        } else if (fpsEMA > 55) {
          upStreak++;
          if (upStreak >= 3 && prIdx < PR_STEPS.length - 1) {
            prIdx++; upStreak = 0; qualityLockUntil = performance.now() + 4000;
            applyQuality();
          }
        } else upStreak = 0;
      }
      function startLoop(){
        if (!appPaused && !glLost && !rafId) {
          lastFrameMs = performance.now();
          rafId = requestAnimationFrame(animate);
        }
      }
      function stopLoop(){
        if (rafId) cancelAnimationFrame(rafId);
        rafId = 0;
      }
      function animate(){
        rafId = 0;
        if (appPaused || glLost) return;
        rafId = requestAnimationFrame(animate);
        try {
          var now = performance.now();
          var dt = Math.min((now - lastFrameMs) / 1000, 0.05);
          lastFrameMs = now;
          elapsed += dt;
          var t = elapsed;
          fpsTick(dt);

          /* 飞行 */
          if (fly) {
            var k = (now - fly.start) / fly.dur;
            if (k >= 1) {
              camera.position.copy(fly.p1);
              controls.target.copy(fly.t1);
              fly = null;
              controls.enabled = !touring;
              lastInteract = now;
            } else {
              var e = easeInOut(k);
              camera.position.lerpVectors(fly.p0, fly.p1, e);
              controls.target.lerpVectors(fly.t0, fly.t1, e);
            }
          }

          /* 自动观光启停 */
          if (!fly && tourEnabled && !touring && now - lastInteract > 6000) startTour(now);
          if (touring && !fly) {
            tourT = (tourT + dt * 0.0115) % 1;
            tourNoteT += dt;
            if (tourNoteT > 7) {
              tourNoteT = 0;
              tourNoteIdx = (tourNoteIdx + 1) % LOCATIONS.length;
              tourToast.textContent = '自动观光中 · ' + LOCATIONS[tourNoteIdx].name + ' · 触摸画面可随时接管';
            }
            var tp = tourPath.getPoint(tourT);
            var tl = tourLook.getPoint(tourT);
            tourBlend = Math.min(1, tourBlend + dt * 0.45);
            var be = easeInOut(tourBlend);
            smoothPos.lerp(tp, 1 - Math.pow(0.0015, dt)); /* 指数平滑 */
            smoothLook.lerp(tl, 1 - Math.pow(0.0015, dt));
            if (tourBlend < 1) {
              camera.position.copy(smoothPos);
            } else {
              camera.position.copy(smoothPos);
            }
            controls.target.copy(smoothLook);
            camera.lookAt(smoothLook);
          } else if (!fly) {
            controls.update();
          } else {
            camera.lookAt(controls.target);
          }

          /* 动画：水晶、标记、小兵、河水、微粒 */
          for (var i = 0; i < animCrystals.length; i++) {
            var c = animCrystals[i];
            c.mesh.rotation.y += dt * 0.9;
            c.mesh.position.y = c.baseY + Math.sin(t * 1.6 + c.phase) * 0.45;
          }
          for (var q2 = 0; q2 < animIdles.length; q2++) {
            var idl = animIdles[q2];
            idl.g.position.y = idl.baseY + Math.sin(t * 1.1 + idl.phase) * idl.amp;
            idl.g.rotation.y = Math.sin(t * 0.5 + idl.phase) * idl.sway;
          }
          for (var sw = 0; sw < animSways.length; sw++) {
            var sg2 = animSways[sw];
            sg2.g.rotation.z = Math.sin(t * 1.4 + sg2.phase) * 0.03;
            sg2.g.rotation.x = Math.cos(t * 1.1 + sg2.phase) * 0.02;
          }
          for (var fl = 0; fl < animFlags.length; fl++) {
            animFlags[fl].mesh.rotation.y = Math.sin(t * 2.3 + animFlags[fl].phase) * 0.38;
          }
          for (var sp2 = 0; sp2 < animSpin.length; sp2++) {
            animSpin[sp2].mesh.rotation.z += dt * animSpin[sp2].speed;
          }
          for (var j = 0; j < markers.length; j++) {
            var mk = markers[j];
            mk.gem.rotation.y += dt * 1.4;
            mk.gem.position.y = mk.baseGemY + Math.sin(t * 2 + mk.phase) * 0.8;
            mk.spr.position.y = mk.gem.position.y;
            var s = 1 + Math.sin(t * 2.4 + mk.phase) * 0.16;
            mk.ring.scale.set(s, s, 1);
            mk.beam.opacity = 0.13 + Math.sin(t * 2 + mk.phase) * 0.05;
            var isSel = mk.loc.id === selectedId;
            mk.gem.scale.setScalar(isSel ? 1.45 : 1);
          }
          for (var n = 0; n < minions.length; n++) {
            var mn = minions[n];
            var speed = mn.team === 'blue' ? 0.016 : -0.016;
            mn.t += speed * dt * (REDUCED ? 0.4 : 1);
            if (mn.t > 0.985) mn.t = 0.015;
            if (mn.t < 0.015) mn.t = 0.985;
            var mp = lanePoint(mn.lane, mn.t, TMP_A);
            var mp2 = lanePoint(mn.lane, mn.t + (mn.team === 'blue' ? 0.01 : -0.01), TMP_B);
            mn.g.position.set(mp.x, terrainH(mp.x, mp.y) + Math.abs(Math.sin(t * 7 + n)) * 0.16, mp.y);
            mn.g.rotation.y = Math.atan2(mp2.x - mp.x, mp2.y - mp.y);
          }
          riverTex.offset.x -= dt * 0.045;
          riverTex.offset.y = Math.sin(t * 0.7) * 0.02;
          if (typeof riverUniforms !== 'undefined' && riverUniforms) riverUniforms.uTime.value = t; /* 阶段三水体着色器 */
          if (typeof windUniform !== 'undefined') windUniform.value = t; /* 阶段三植被风动 */
          shadowTimer += dt;
          if (shadowTimer > 0.25) { shadowTimer = 0; if (typeof updateSunShadow === 'function') updateSunShadow(); } /* 阶段三阴影跟随 */
          riverSparkTex.offset.x += dt * 0.021;
          riverSpark.material.opacity = 0.26 + Math.sin(t * 1.8) * 0.08;
          if (leaves.visible) {
            var lp = leafGeo.attributes.position.array;
            for (var lf = 0; lf < LEAF_N; lf++) {
              lp[lf * 3 + 1] -= leafSpd[lf] * dt;
              lp[lf * 3] += Math.sin(t * 1.3 + lf * 1.7) * dt * 1.6;
              if (lp[lf * 3 + 1] < 0.4) {
                lp[lf * 3 + 1] = 40 + Math.random() * 4;
                lp[lf * 3] = (Math.random() * 2 - 1) * 115;
                lp[lf * 3 + 2] = (Math.random() * 2 - 1) * 115;
              }
            }
            leafGeo.attributes.position.needsUpdate = true;
          }
          points.rotation.y += dt * 0.006;

          if (typeof postOn !== 'undefined' && postOn && typeof composer !== 'undefined' && composer) composer.render();
          else renderer.render(scene, camera);
          if (!loaderDone) {
            loaderDone = true;
            document.getElementById('loader').classList.add('done');
          }
        } catch (err) {
          showErr(err && err.message || String(err));
        }
      }
      /* 启动调用已移至 index.html 引导脚本（全部模块加载完毕后执行） */
