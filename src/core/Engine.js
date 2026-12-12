/* Engine.js — 引导、错误捕获、设备分级与主循环（王者峡谷 3D V4.0 模块化） */
      var APP_VERSION = '4.7.0';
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
      /* 阶段五：帧时治理——长帧比例统计 + 降档热保护（10 分钟内降档 ≥3 次则永久压低像素比上限，防热机反复升降档） */
      var ftLong = 0, ftTotal = 0, downEvents = [], prCeil = PR_STEPS.length - 1;
      var qualityMode = 'auto'; /* 手动画质档（顶栏按钮）：auto 时治理器接管，手动档时治理器只统计不调档 */
      var perfBadge = null, perfCalls = 0, perfTris = 0; /* 阶段六：徽章逐帧采集的渲染统计 */
      var qualityLockUntil = performance.now() + 6000;
      function fpsTick(dt){
        if (dt > 0) fpsEMA = fpsEMA * 0.95 + (1 / dt) * 0.05;
        ftTotal++; if (dt > 0.025) ftLong++;
        qualityTimer += dt;
        if (qualityTimer < 2 || performance.now() < qualityLockUntil) return;
        qualityTimer = 0;
        var longRatio = ftTotal ? ftLong / ftTotal : 0;
        ftLong = 0; ftTotal = 0;
        if (qualityMode !== 'auto') return; /* 手动档：治理器不干预 */
        if ((fpsEMA < 27 || longRatio > 0.35) && (prIdx > 0 || shadowLevel > 0)) {
          if (prIdx > 0) prIdx--; else shadowLevel--;
          upStreak = 0; qualityLockUntil = performance.now() + 4000;
          var nowMs = performance.now();
          downEvents.push(nowMs);
          downEvents = downEvents.filter(function(x){ return nowMs - x < 600000; });
          if (downEvents.length >= 3 && prCeil > 0) {
            prCeil--;
            if (prIdx > prCeil) prIdx = prCeil;
          }
          applyQuality();
        } else if (fpsEMA > 55 && longRatio < 0.12) {
          upStreak++;
          if (upStreak >= 3 && prIdx < Math.min(PR_STEPS.length - 1, prCeil)) {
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

          /* 自动观光启停（阶段四：逐点停靠——飞抵停靠点后停留环视，到点飞下一处） */
          if (!fly && tourEnabled && !touring && now - lastInteract > 6000 && now > tourHoldUntil) startTour(now);
          if (touring && !fly) {
            tourDwell += dt;
            var ang = dt * 0.055; /* 停靠期间极慢环视 */
            var ox = camera.position.x - controls.target.x, oz = camera.position.z - controls.target.z;
            var cs = Math.cos(ang), sn = Math.sin(ang);
            camera.position.x = controls.target.x + ox * cs - oz * sn;
            camera.position.z = controls.target.z + ox * sn + oz * cs;
            camera.lookAt(controls.target);
            if (tourDwell > TOUR_DWELL_S) goTourStop(tourStopIdx + 1);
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
          for (var af2 = 0; af2 < animFrames.length; af2++) { /* V4.6：逐帧精灵乒乓循环（12fps） */
            var afr = animFrames[af2];
            var per = afr.frames.length * 2 - 2;
            var idx = Math.floor((t + afr.phase) * 12) % per;
            if (idx >= afr.frames.length) idx = per - idx;
            if (afr.cur !== idx) { afr.cur = idx; afr.mat.map = afr.frames[idx]; afr.mat.needsUpdate = true; }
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
          if (window.__battleTick) { window.__battleTick(dt, t); } /* 玩法：兵线对战开启时由 Gameplay 接管小兵 */
          else for (var n = 0; n < minions.length; n++) {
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
          if (typeof leaves !== 'undefined' && leaves && leaves.visible) { /* 阶段五：落叶延迟构建，未就绪时跳过 */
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
          if (typeof points !== 'undefined' && points) points.rotation.y += dt * 0.006;

          if (typeof postOn !== 'undefined' && postOn && typeof composer !== 'undefined' && composer) composer.render();
          else renderer.render(scene, camera);
          if (perfBadge) { if (renderer.info.autoReset) renderer.info.autoReset = false; perfCalls = renderer.info.render.calls; perfTris = renderer.info.render.triangles; renderer.info.reset(); } /* 阶段六：徽章统计在渲染后立即采集，避免被后期链重置；autoReset 必须等渲染器就绪后在此关闭（Engine 加载早于 Renderer） */
          if (!loaderDone) {
            loaderDone = true;
            document.getElementById('loader').classList.add('done');
          }
        } catch (err) {
          showErr(err && err.message || String(err));
        }
      }
      /* 阶段五：性能徽章——地址带 ?perf=1 时显示（帧率/像素比/阴影档/draw call），供安卓真机长测自查，平时不出现 */
      if (/[?&]perf=1/.test(location.search)) {
        perfBadge = document.createElement('div');
        perfBadge.style.cssText = 'position:fixed;left:12px;top:118px;z-index:30;pointer-events:none;background:rgba(9,15,23,.85);border:1px solid rgba(232,182,76,.35);border-radius:8px;color:#eef3f8;font:12px/1.7 monospace;padding:6px 10px;white-space:pre;';
        document.body.appendChild(perfBadge);
        setInterval(function(){
          perfBadge.textContent = 'FPS ' + Math.round(fpsEMA) +
            '\n像素比 ' + PR_STEPS[prIdx] + (prCeil < PR_STEPS.length - 1 ? '（热保护上限 ' + PR_STEPS[prCeil] + '）' : '') +
            '\n阴影档 ' + shadowLevel + ' · 后期 ' + (typeof postOn !== 'undefined' && postOn ? '开' : '关') +
            '\ndraw call ' + perfCalls + ' · 三角形 ' + Math.round(perfTris / 1000) + 'k';
        }, 500);
      }
      /* 启动调用已移至 index.html 引导脚本（全部模块加载完毕后执行） */
