/* MapPanel.js — 小地图绘制与点选 */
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
