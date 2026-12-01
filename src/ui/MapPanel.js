/* MapPanel.js — 小地图绘制与点选 */
      /* ================= 小地图 ================= */
      var mm = document.getElementById('minimap');
      var mmx = mm.getContext('2d');
      var MM = 296, MMS = MM / MAP;
      function mmXY(x, z){ return [ (x + HALF) * MMS, (z + HALF) * MMS ]; }
      (function drawMinimap(){
        mmx.fillStyle = '#2c5230'; mmx.fillRect(0, 0, MM, MM);
        mmx.strokeStyle = '#2e7cc4'; mmx.lineWidth = 17;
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
