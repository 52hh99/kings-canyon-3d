/* Camera.js — 镜头飞行、视角预设与自动观光 */
      function easeInOut(t){ return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
      function flyTo(camPos, tgt, dur){
        fly = {
          p0: camera.position.clone(), p1: camPos.clone(),
          t0: controls.target.clone(), t1: tgt.clone(),
          start: performance.now(), dur: dur || 1500
        };
        touring = false;
        controls.enabled = false;
        tourToast.classList.remove('show');
      }

      function resetView(){
        selectedId = null;
        document.querySelectorAll('.loc-btn').forEach(function(b){ b.classList.remove('active'); });
        infoCard.classList.remove('show');
        lastInteract = performance.now();
        flyTo(HOME_POS, HOME_TGT, REDUCED ? 500 : 1400);
      }
      /* 镜头预设（v3.0） */
      document.querySelectorAll('#viewBar [data-view]').forEach(function(b){
        b.addEventListener('click', function(){
          markInteract();
          var v = b.dataset.view;
          if (v === 'home') resetView();
          else if (v === 'blue') focusLocation(locById['blue-crystal']);
          else if (v === 'red') focusLocation(locById['red-crystal']);
          else if (v === 'pit') focusLocation(locById['pit-zhuzai']);
          else if (v === 'river') {
            selectedId = null;
            document.querySelectorAll('.loc-btn').forEach(function(bb){ bb.classList.remove('active'); });
            flyTo(new THREE.Vector3(56, 36, 56), new THREE.Vector3(-6, 2, -6), REDUCED ? 500 : 1500);
          }
        });
      });

      /* ================= 自动观光路径 ================= */
      var tourPath = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-120, 62, 96),
        new THREE.Vector3(-52, 44, 118),
        new THREE.Vector3(38, 40, 92),
        new THREE.Vector3(116, 58, 30),
        new THREE.Vector3(104, 66, -78),
        new THREE.Vector3(30, 42, -116),
        new THREE.Vector3(-62, 46, -102),
        new THREE.Vector3(-118, 60, -28)
      ], true, 'catmullrom', 0.6);
      var tourLook = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-70, 4, 62),
        new THREE.Vector3(-16, 4, 66),
        new THREE.Vector3(52, 4, 30),
        new THREE.Vector3(74, 4, -34),
        new THREE.Vector3(40, 4, -74),
        new THREE.Vector3(-30, 4, -70),
        new THREE.Vector3(-76, 4, -16),
        new THREE.Vector3(-66, 4, 44)
      ], true, 'catmullrom', 0.6);
      var tourT = 0;
      var tourNoteT = 0, tourNoteIdx = 0; /* v3.0：观光地名播报计时 */
      var smoothPos = new THREE.Vector3(), smoothLook = new THREE.Vector3();
      var tourBlend = 0;

      function startTour(now){
        touring = true;
        controls.enabled = false;
        tourToast.classList.add('show');
        tourNoteIdx = 0;
        tourToast.textContent = '自动观光中 · ' + LOCATIONS[0].name + ' · 触摸画面可随时接管';
        tourNoteT = 0;
        /* 从当前机位平滑接入路径：记录接入起点 */
        var p = tourPath.getPoint(tourT);
        smoothPos.copy(camera.position);
        smoothLook.copy(controls.target);
        tourBlend = 0;
      }
