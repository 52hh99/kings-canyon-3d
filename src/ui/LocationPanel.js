/* LocationPanel.js — 地点列表面板、地点信息卡与小地图 */
      var locPanel = document.getElementById('locPanel');
      var locList = document.getElementById('locList');
      var infoCard = document.getElementById('infoCard');
      var infoTag = document.getElementById('infoTag');
      var infoName = document.getElementById('infoName');
      var infoDesc = document.getElementById('infoDesc');

      /* 信息卡：分区坐标 + 上一处 / 下一处（v3.0） */
      var infoMeta = document.getElementById('infoMeta');
      function stepLocation(dir){
        var idx = 0, i;
        if (selectedId) {
          for (i = 0; i < LOCATIONS.length; i++) { if (LOCATIONS[i].id === selectedId) { idx = i; break; } }
          idx = (idx + dir + LOCATIONS.length) % LOCATIONS.length;
        }
        markInteract();
        focusLocation(LOCATIONS[idx]);
      }
      document.getElementById('infoPrev').addEventListener('click', function(){ stepLocation(-1); });
      document.getElementById('infoNext').addEventListener('click', function(){ stepLocation(1); });
      resetBtn.addEventListener('click', function(){ markInteract(); resetView(); });
      tourBtn.addEventListener('click', function(){
        tourEnabled = !tourEnabled;
        setTourBtn();
        lastInteract = tourEnabled ? performance.now() - 6500 : performance.now();
        if (!tourEnabled && touring) { touring = false; controls.enabled = true; tourToast.classList.remove('show'); }
      });
      listBtn.addEventListener('click', function(){
        var hidden = locPanel.classList.toggle('hidden');
        listBtn.classList.toggle('on', !hidden);
        listBtn.setAttribute('aria-pressed', String(!hidden));
      });
      /* 画质按钮：自动→高→中→低→省电 循环；手动档定死画质、治理器不干预，切回自动即交还治理器 */
      var qualityBtn = document.getElementById('qualityBtn');
      var qualityLabel = document.getElementById('qualityLabel');
      function setQualityBtn(){
        qualityLabel.textContent = '画质：' + QUALITY_MODE_CN[qualityMode];
        qualityBtn.classList.toggle('on', qualityMode !== 'auto');
      }
      qualityBtn.addEventListener('click', function(){
        var i = QUALITY_MODES.indexOf(qualityMode);
        qualityMode = QUALITY_MODES[(i + 1) % QUALITY_MODES.length];
        setQualityBtn();
        if (qualityMode === 'auto') applyQuality(); else applyQualityMode();
      });
      if (window.innerWidth < 760) { locPanel.classList.add('hidden'); listBtn.classList.remove('on'); listBtn.setAttribute('aria-pressed', 'false'); }
      document.getElementById('infoClose').addEventListener('click', function(){
        infoCard.classList.remove('show'); selectedId = null;
        document.querySelectorAll('.loc-btn').forEach(function(b){ b.classList.remove('active'); });
      });

      /* 地点列表 */
      var GROUPS = [
        { title: '双方水晶', ids: ['blue-crystal', 'red-crystal'] },
        { title: '河道大野', ids: ['pit-zhuzai', 'pit-baojun'] },
        { title: '野区 BUFF', ids: ['buff-blue-b', 'buff-blue-r', 'buff-red-b', 'buff-red-r'] },
        { title: '蓝方防御塔', ids: LOCATIONS.filter(function(l){ return l.tower && l.tower.team === 'blue'; }).map(function(l){ return l.id; }) },
        { title: '红方防御塔', ids: LOCATIONS.filter(function(l){ return l.tower && l.tower.team === 'red'; }).map(function(l){ return l.id; }) }
      ];
      GROUPS.forEach(function(gr){
        var h = document.createElement('div');
        h.className = 'loc-group'; h.textContent = gr.title;
        locList.appendChild(h);
        gr.ids.forEach(function(id){
          var l = locById[id];
          var b = document.createElement('button');
          b.className = 'loc-btn'; b.dataset.id = id;
          var css = '#' + new THREE.Color(l.color).getHexString();
          b.innerHTML = '<span class="swatch" style="background:' + css + ';color:' + css + '"></span>' +
            '<span>' + l.name + '</span>' + (l.tower ? '' : '<span class="sub">' + (l.major ? '重要' : '') + '</span>');
          b.addEventListener('click', function(){ markInteract(); focusLocation(l); });
          locList.appendChild(b);
        });
      });

      /* ================= 小地图 ================= */
      var mm = document.getElementById('minimap');
      var mmx = mm.getContext('2d');
      var MM = 296, MMS = MM / MAP;
      function mmXY(x, z){ return [ (x + HALF) * MMS, (z + HALF) * MMS ]; }
      (function drawMinimap(){
        /* 阶段四：底图按高度场逐格上色（峡谷/低地/草原/高地/山脊 + 坡度明暗），不再是纯色平涂 */
        var step = 4;
        for (var py = 0; py < MM; py += step) {
          for (var px = 0; px < MM; px += step) {
            var wx = px / MMS - HALF, wz = py / MMS - HALF;
            var h = terrainH(wx, wz);
            var col;
            if (h < -4.5) col = [36, 70, 96];
            else if (h < -1.5) col = [50, 94, 64];
            else if (h < 2.2) col = [44, 82, 48];
            else if (h < 5.2) col = [80, 104, 57];
            else if (h < 9) col = [112, 103, 71];
            else col = [136, 126, 98];
            var f = 1 - Math.max(-0.22, Math.min(0.22, (terrainH(wx + 3, wz) - h) * 0.055));
            mmx.fillStyle = 'rgb(' + Math.round(col[0] * f) + ',' + Math.round(col[1] * f) + ',' + Math.round(col[2] * f) + ')';
            mmx.fillRect(px, py, step, step);
          }
        }
        mmx.strokeStyle = 'rgba(46,124,196,0.9)'; mmx.lineWidth = 15;
        mmx.beginPath(); mmx.moveTo(0, 0); mmx.lineTo(MM, MM); mmx.stroke();
        mmx.strokeStyle = 'rgba(160,210,245,0.5)'; mmx.lineWidth = 5;
        mmx.beginPath(); mmx.moveTo(0, 0); mmx.lineTo(MM, MM); mmx.stroke();
        mmx.strokeStyle = '#b5a37f'; mmx.lineWidth = 8; mmx.lineCap = 'round';
        ['top', 'mid', 'bottom'].forEach(function(k){
          mmx.beginPath();
          LANES[k].forEach(function(p, i){
            var xy = mmXY(p.x, p.y);
            if (i === 0) mmx.moveTo(xy[0], xy[1]); else mmx.lineTo(xy[0], xy[1]);
          });
          mmx.stroke();
        });
        LOCATIONS.forEach(function(l){
          var xy = mmXY(l.pos.x, l.pos.y);
          mmx.fillStyle = '#' + new THREE.Color(l.color).getHexString();
          mmx.beginPath(); mmx.arc(xy[0], xy[1], l.major ? 6 : 3.6, 0, 6.29); mmx.fill();
          mmx.strokeStyle = 'rgba(0,0,0,.4)'; mmx.lineWidth = 1.4; mmx.stroke();
        });
      })();
      mm.addEventListener('click', function(e){
        var rect = mm.getBoundingClientRect();
        var px = (e.clientX - rect.left) / rect.width * MM;
        var py = (e.clientY - rect.top) / rect.height * MM;
        var best = null, bd = 1e9;
        LOCATIONS.forEach(function(l){
          var xy = mmXY(l.pos.x, l.pos.y);
          var d = Math.hypot(xy[0] - px, xy[1] - py);
          if (d < bd) { bd = d; best = l; }
        });
        if (best && bd < 42) { markInteract(); focusLocation(best); }
      });
