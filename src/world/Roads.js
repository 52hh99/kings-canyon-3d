/* Roads.js — 兵线数据、路径/距离工具、贴地道路缎带与小兵 */
      /* ================= 路径工具 ================= */
      /* 坐标约定：x 向东，z 向南。蓝方左下(-x,+z)，红方右上(+x,-z) */
      var BLUE_BASE = new THREE.Vector2(-84, 84);
      var RED_BASE = new THREE.Vector2(84, -84);
      var NW = new THREE.Vector2(-84, -84), SE = new THREE.Vector2(84, 84);

      var LANES = {
        top:    [BLUE_BASE, new THREE.Vector2(-84, 0), NW, new THREE.Vector2(0, -84), RED_BASE],
        mid:    [BLUE_BASE, new THREE.Vector2(-42, 42), new THREE.Vector2(0, 0), new THREE.Vector2(42, -42), RED_BASE],
        bottom: [BLUE_BASE, new THREE.Vector2(0, 84), SE, new THREE.Vector2(84, 0), RED_BASE]
      };
      var LANE_CACHE = {};
      function laneSegs(lane){
        if (LANE_CACHE[lane]) return LANE_CACHE[lane];
        var pts = LANES[lane], segs = [], total = 0, i;
        for (i = 0; i < pts.length - 1; i++) { var d = pts[i].distanceTo(pts[i + 1]); segs.push(d); total += d; }
        var c = { segs: segs, total: total };
        LANE_CACHE[lane] = c;
        return c;
      }
      function lanePoint(lane, t, out){
        var pts = LANES[lane], c = laneSegs(lane), target = t * c.total, i;
        for (i = 0; i < c.segs.length; i++) {
          if (target <= c.segs[i]) {
            var r = c.segs[i] === 0 ? 0 : target / c.segs[i];
            out = out || new THREE.Vector2();
            return out.lerpVectors(pts[i], pts[i + 1], r);
          }
          target -= c.segs[i];
        }
        out = out || new THREE.Vector2();
        return out.copy(pts[pts.length - 1]);
      }
      function distToLane(x, z){
        var best = 1e9, p = new THREE.Vector2(x, z), i, j;
        for (var k in LANES) {
          var pts = LANES[k];
          for (i = 0; i < pts.length - 1; i++) {
            var a = pts[i], b = pts[i + 1];
            var abx = b.x - a.x, abz = b.y - a.y;
            var tt = ((p.x - a.x) * abx + (p.y - a.y) * abz) / (abx * abx + abz * abz || 1);
            tt = Math.max(0, Math.min(1, tt));
            var dx = p.x - (a.x + abx * tt), dz = p.y - (a.y + abz * tt);
            best = Math.min(best, Math.sqrt(dx * dx + dz * dz));
          }
        }
        return best;
      }
      function distToRiver(x, z){ return Math.abs(z - x) / Math.SQRT2; } /* 河道沿 z=x */


      /* 兵线地面（贴地缎带，V4.0） */
      function buildLane(lane){
        /* 沿兵线采样生成三角带，逐点贴合 terrainH；下层宽带作路缘，上层石板面 */
        MAT.lane.side = THREE.DoubleSide; MAT.laneEdge.side = THREE.DoubleSide;
        var STEPS = 130;
        function ribbon(halfW, yOff, mat, uvScale){
          var positions = [], uvs = [], idx = [];
          var p = new THREE.Vector2(), pn = new THREE.Vector2(), acc = 0, prev = null;
          for (var i = 0; i <= STEPS; i++) {
            var t = i / STEPS;
            lanePoint(lane, t, p);
            lanePoint(lane, Math.min(1, t + 0.008), pn);
            var tx = pn.x - p.x, tz = pn.y - p.y;
            var tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
            if (prev) acc += Math.hypot(p.x - prev.x, p.y - prev.y);
            prev = { x: p.x, y: p.y };
            var nx = -tz, nz = tx;
            var y1 = terrainH(p.x + nx * halfW, p.y + nz * halfW) + yOff;
            var y2 = terrainH(p.x - nx * halfW, p.y - nz * halfW) + yOff;
            positions.push(p.x + nx * halfW, y1, p.y + nz * halfW, p.x - nx * halfW, y2, p.y - nz * halfW);
            uvs.push(acc / uvScale, 0, acc / uvScale, 1);
            if (i > 0) {
              var b0 = (i - 1) * 2;
              idx.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2);
            }
          }
          var geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
          geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
          geo.setIndex(idx);
          geo.computeVertexNormals();
          var mesh = new THREE.Mesh(geo, mat);
          mesh.receiveShadow = true;
          return mesh;
        }
        var g = new THREE.Group();
        g.add(ribbon(7.6, 0.1, MAT.laneEdge, 9));
        g.add(ribbon(6.4, 0.22, MAT.lane, 9));
        world.add(g);
      }

      /* ================= 兵线小兵（V4.3：2.5D 立绘版） ================= */
      var minions = [];
      var MINION_ART = {
        blue: { melee: { key: 'minionBlueMelee', ratio: 0.688 }, ranged: { key: 'minionBlueRanged', ratio: 0.529 } },
        red: { melee: { key: 'minionRedMelee', ratio: 0.635 }, ranged: { key: 'minionRedRanged', ratio: 0.510 } }
      };
      var _minionTex = {};
      function minionTex(key){
        if (!_minionTex[key]) {
          var t = new THREE.TextureLoader().load(window.BOSS_ART[key]);
          t.colorSpace = THREE.SRGBColorSpace;
          _minionTex[key] = t;
        }
        return _minionTex[key];
      }
      function buildMinion(team, lane, offset, kind){
        var g = new THREE.Group();
        var def = MINION_ART[team][kind];
        var mat = new THREE.SpriteMaterial({ map: minionTex(def.key), transparent: true, alphaTest: 0.05 });
        var spr = new THREE.Sprite(mat);
        spr.center.set(0.5, 0);
        var H = 4.1;
        spr.scale.set(H * def.ratio, H, 1);
        g.add(spr);
        var ao = new THREE.Mesh(new THREE.CircleGeometry(1.5, 16),
          new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.26, depthWrite: false }));
        ao.rotation.x = -Math.PI / 2; ao.position.y = 0.07; g.add(ao);
        world.add(g);
        minions.push({ g: g, team: team, lane: lane, t: offset, sprMat: mat });
        return g;
      }
      ['top', 'mid', 'bottom'].forEach(function(lane){
        for (var i = 0; i < 3; i++) buildMinion('blue', lane, i * 0.055, i === 2 ? 'ranged' : 'melee');
        for (var j = 0; j < 3; j++) buildMinion('red', lane, 1 - j * 0.055, j === 2 ? 'ranged' : 'melee');
      });
