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

      /* ================= 自动观光：逐点停靠（阶段四） ================= */
      /* 不再沿样条线匀速滑行：按环线顺序飞到每个停靠点、停留环视，播报与停靠点严格同步 */
      var TOUR_STOP_IDS = ['blue-crystal', 'buff-blue-b', 'pit-baojun', 'buff-red-b', 'red-crystal', 'buff-red-r', 'pit-zhuzai', 'buff-blue-r'];
      var TOUR_STOPS = TOUR_STOP_IDS.map(function(id){ return locById[id]; }).filter(Boolean);
      var tourStopIdx = 0, tourDwell = 0;
      var TOUR_DWELL_S = REDUCED ? 2.5 : 4.2;
      function goTourStop(i){
        tourStopIdx = ((i % TOUR_STOPS.length) + TOUR_STOPS.length) % TOUR_STOPS.length;
        tourDwell = 0;
        focusLocation(TOUR_STOPS[tourStopIdx], true);
      }
      function startTour(now){
        var start = 0;
        if (selectedId) {
          for (var i = 0; i < TOUR_STOPS.length; i++) { if (TOUR_STOPS[i].id === selectedId) { start = i; break; } }
        }
        goTourStop(start);
      }
