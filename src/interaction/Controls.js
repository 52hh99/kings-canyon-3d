/* Controls.js — 交互状态、按钮、点选拾取、后台暂停/恢复、上下文恢复与 resize */
      /* ================= 交互状态 ================= */
      var tourBtn = document.getElementById('tourBtn');
      var resetBtn = document.getElementById('resetBtn');
      var listBtn = document.getElementById('listBtn');

      var tourToast = document.getElementById('tourToast');

      var tourEnabled = !REDUCED;
      var touring = false;
      var tourHoldUntil = 0; /* 阶段四补丁：手动接管后 12 秒内不自动重开观光 */
      var lastInteract = performance.now();
      var selectedId = null;
      var fly = null;

      function setTourBtn(){
        tourBtn.classList.toggle('on', tourEnabled);
        tourBtn.setAttribute('aria-pressed', String(tourEnabled));
      }
      setTourBtn();
      if (!tourEnabled) lastInteract = -1e9; /* 减动效时不自动进入观光 */

      function markInteract(){
        lastInteract = performance.now();
        if (touring) { touring = false; controls.enabled = true; tourToast.classList.remove('show'); tourHoldUntil = performance.now() + 12000; }
      }
      renderer.domElement.addEventListener('pointerdown', markInteract);
      renderer.domElement.addEventListener('wheel', markInteract, { passive: true });
      renderer.domElement.addEventListener('touchstart', markInteract, { passive: true });
      controls.addEventListener('start', markInteract);


      /* 点击 3D 标记 */
      var raycaster = new THREE.Raycaster();
      var pointer = new THREE.Vector2();
      var downPos = null;
      renderer.domElement.addEventListener('pointerdown', function(e){ downPos = [e.clientX, e.clientY]; });
      renderer.domElement.addEventListener('pointerup', function(e){
        if (!downPos) return;
        var moved = Math.hypot(e.clientX - downPos[0], e.clientY - downPos[1]);
        downPos = null;
        if (moved > 7) return;
        pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        var hits = raycaster.intersectObjects(hitMeshes, false);
        if (hits.length && hits[0].object.userData.locId) {
          focusLocation(locById[hits[0].object.userData.locId]);
        }
      });


      /* ================= 后台暂停 / 恢复（v2.0） ================= */
      function setPaused(p){
        if (p === appPaused) return;
        appPaused = p;
        if (appPaused) stopLoop();
        else { lastInteract = performance.now(); startLoop(); }
      }
      document.addEventListener('visibilitychange', function(){ setPaused(!!document.hidden); });
      window.addEventListener('pagehide', function(){ setPaused(true); });
      window.addEventListener('pageshow', function(){ if (!document.hidden) setPaused(false); });

      /* ================= WebGL 上下文丢失 / 恢复（v2.0） ================= */
      var glOverlay = document.getElementById('glLost');
      renderer.domElement.addEventListener('webglcontextlost', function(e){
        e.preventDefault();
        glLost = true;
        stopLoop();
        if (glOverlay) glOverlay.style.display = 'flex';
      });
      renderer.domElement.addEventListener('webglcontextrestored', function(){
        try { renderer.compile(scene, camera); } catch (err) {}
        glLost = false;
        if (glOverlay) glOverlay.style.display = 'none';
        lastInteract = performance.now();
        startLoop();
      });

      /* resize 节流：一帧内多次只处理一次（v2.0） */
      var resizeQueued = false;
      window.addEventListener('resize', function(){
        if (resizeQueued) return;
        resizeQueued = true;
        requestAnimationFrame(function(){
          resizeQueued = false;
          camera.aspect = window.innerWidth / window.innerHeight;
          camera.updateProjectionMatrix();
          renderer.setSize(window.innerWidth, window.innerHeight);
        });
      });
