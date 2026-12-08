/* LocationManager.js — 地点数据、建筑回填、发光标记与地点聚焦 */
      /* ================= 地点数据 ================= */
      var LOCATIONS = [];
      function addLoc(o){ LOCATIONS.push(o); return o; }

      addLoc({ id: 'blue-crystal', name: '蓝方水晶', tag: '蓝方基地', team: 'blue', color: 0x4f9dff,
        pos: BLUE_BASE, focusY: 10, camDist: 46, major: true,
        desc: '蓝方的核心建筑，坐落在地图左下角的基地中央。水晶被摧毁意味着对局结束——守住它，也想办法打碎对面那颗。' });
      addLoc({ id: 'red-crystal', name: '红方水晶', tag: '红方基地', team: 'red', color: 0xff5f52,
        pos: RED_BASE, focusY: 10, camDist: 46, major: true,
        desc: '红方的核心建筑，坐落在地图右上角的基地中央。推掉三路高地之后，最终目标就是它。' });

      var LANE_CN = { top: '上路', mid: '中路', bottom: '下路' };
      var TIER_CN = ['一塔', '二塔', '高地塔']; /* 原名 TIER 与设备档位变量冲突，已改名 */
      ['top', 'mid', 'bottom'].forEach(function(lane){
        [0.16, 0.335, 0.475].forEach(function(t, i){
          var p = lanePoint(lane, t);
          addLoc({ id: 'bt-' + lane + i, name: '蓝方' + LANE_CN[lane] + TIER_CN[2 - i], tag: '蓝方防御塔', team: 'blue', color: 0x4f9dff,
            pos: p, focusY: 9, camDist: 34, tower: { team: 'blue' },
            desc: '蓝方' + LANE_CN[lane] + '的' + TIER_CN[2 - i] + '。防御塔会优先攻击踏入范围的敌方英雄，越塔强攻前先等一波兵线进塔。' });
        });
        [0.525, 0.665, 0.84].forEach(function(t, i){
          var p = lanePoint(lane, t);
          addLoc({ id: 'rt-' + lane + i, name: '红方' + LANE_CN[lane] + TIER_CN[i], tag: '红方防御塔', team: 'red', color: 0xff5f52,
            pos: p, focusY: 9, camDist: 34, tower: { team: 'red' },
            desc: '红方' + LANE_CN[lane] + '的' + TIER_CN[i] + '。防御塔会优先攻击踏入范围的敌方英雄，越塔强攻前先等一波兵线进塔。' });
        });
      });

      var PIT_ZHUZAI = new THREE.Vector2(-46, -46);
      var PIT_BAOJUN = new THREE.Vector2(46, 46);
      addLoc({ id: 'pit-zhuzai', name: '主宰坑', tag: '河道 · 大型野怪', team: '', color: 0xb78bff,
        pos: PIT_ZHUZAI, focusY: 4, camDist: 42, major: true,
        desc: '位于河道左上段的主宰巢穴。击杀主宰后，全队获得增益并召唤主宰先锋沿三路推进，是中后期打开局面的关键资源。' });
      addLoc({ id: 'pit-baojun', name: '暴君坑', tag: '河道 · 大型野怪', team: '', color: 0xffa63f,
        pos: PIT_BAOJUN, focusY: 4, camDist: 42, major: true,
        desc: '位于河道右下段的暴君巢穴。击杀暴君为全队提供经验与金币，前期打野路过时顺手收掉，能帮全队抢先升到四级。' });

      var BUFFS = [
        { id: 'buff-blue-b', name: '蓝方 · 蓝 BUFF', tag: '野区营地', team: 'blue', color: 0x4f9dff, pos: new THREE.Vector2(-46, 12), kind: 'blue',
          desc: '蓝方野区的蔚蓝石像营地。击杀后获得蓝 BUFF：大幅缩短技能冷却并加快回蓝，法师和打野开局的第一个目标。' },
        { id: 'buff-blue-r', name: '蓝方 · 红 BUFF', tag: '野区营地', team: 'blue', color: 0xff5f52, pos: new THREE.Vector2(-12, 46), kind: 'red',
          desc: '蓝方野区的绯红石像营地。击杀后获得红 BUFF：普攻附带减速与真实灼伤，射手和打野黏人抓单的利器。' },
        { id: 'buff-red-b', name: '红方 · 蓝 BUFF', tag: '野区营地', team: 'red', color: 0x4f9dff, pos: new THREE.Vector2(46, -12), kind: 'blue',
          desc: '红方野区的蔚蓝石像营地。击杀后获得蓝 BUFF：大幅缩短技能冷却并加快回蓝，法师和打野开局的第一个目标。' },
        { id: 'buff-red-r', name: '红方 · 红 BUFF', tag: '野区营地', team: 'red', color: 0xff5f52, pos: new THREE.Vector2(12, -46), kind: 'red',
          desc: '红方野区的绯红石像营地。击杀后获得红 BUFF：普攻附带减速与真实灼伤，射手和打野黏人抓单的利器。' }
      ];
      BUFFS.forEach(function(b){ addLoc(Object.assign({ focusY: 4, camDist: 36, major: true }, b)); });

      /* 建建筑并回填地点的三维引用 */
      var locById = {};
      LOCATIONS.forEach(function(l){ locById[l.id] = l; });
      LOCATIONS.forEach(function(l){
        if (l.id === 'blue-crystal') l.obj = buildCrystal('blue', l.pos);
        else if (l.id === 'red-crystal') l.obj = buildCrystal('red', l.pos);
        else if (l.tower) l.obj = buildTower(l.tower.team, l.pos);
      });


      /* ================= 发光标记 ================= */
      function makeGlowTexture(){
        var c = document.createElement('canvas'); c.width = c.height = 128;
        var x = c.getContext('2d');
        var grad = x.createRadialGradient(64, 64, 2, 64, 64, 62);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = grad; x.fillRect(0, 0, 128, 128);
        return new THREE.CanvasTexture(c);
      }
      var glowTex = makeGlowTexture();
      var markers = [];
      var hitMeshes = [];
      function makeLabel(text, colorCss){
        var c = document.createElement('canvas'); c.width = 256; c.height = 72;
        var x = c.getContext('2d');
        x.fillStyle = 'rgba(8,14,22,0.78)';
        var w = Math.min(246, 30 + text.length * 34);
        x.beginPath(); x.roundRect((256 - w) / 2, 10, w, 46, 10); x.fill();
        x.strokeStyle = colorCss; x.lineWidth = 2.5;
        x.beginPath(); x.roundRect((256 - w) / 2, 10, w, 46, 10); x.stroke();
        x.fillStyle = '#f2f6fa'; x.font = 'bold 30px "PingFang SC","Microsoft YaHei",sans-serif';
        x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText(text, 128, 34);
        var tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
        sp.scale.set(16, 4.55, 1);
        return sp;
      }
      LOCATIONS.forEach(function(l){
        var g = new THREE.Group();
        var col = new THREE.Color(l.color);
        var beamMat = new THREE.MeshBasicMaterial({ color: l.color, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        var beamH = l.major ? 30 : 20;
        var beam = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.5, beamH, 10, 1, true), beamMat);
        beam.position.y = beamH / 2; beam.renderOrder = 3; g.add(beam);
        if (['pit-zhuzai', 'pit-baojun', 'buff-blue-b', 'buff-blue-r', 'buff-red-b', 'buff-red-r'].indexOf(l.id) >= 0) beam.visible = false; /* V4.2：野怪点关导航光柱，免得压住立绘 */
        var gemMat = new THREE.MeshStandardMaterial({ color: l.color, emissive: l.color, emissiveIntensity: 1.5, roughness: 0.25, flatShading: true });
        var gem = new THREE.Mesh(new THREE.OctahedronGeometry(l.major ? 1.9 : 1.35), gemMat);
        gem.position.y = l.major ? 21 : 14.5; g.add(gem);
        var spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: l.color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
        spr.scale.set(l.major ? 15 : 10, l.major ? 15 : 10, 1);
        spr.position.y = gem.position.y; spr.renderOrder = 4; g.add(spr);
        var ring = new THREE.Mesh(new THREE.TorusGeometry(l.major ? 4.6 : 3.4, 0.22, 6, 28),
          new THREE.MeshBasicMaterial({ color: l.color, transparent: true, opacity: 0.75 }));
        ring.rotation.x = Math.PI / 2; ring.position.y = 0.35; g.add(ring);
        if (l.major) {
          var css = '#' + col.getHexString();
          var label = makeLabel(l.name.replace(' · ', '·'), css);
          label.position.y = 27.5;
          g.add(label);
        }
        var hit = new THREE.Mesh(new THREE.SphereGeometry(l.major ? 8 : 6.4, 8, 8),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
        hit.position.y = gem.position.y;
        hit.userData.locId = l.id;
        g.add(hit);
        hitMeshes.push(hit);
        g.position.set(l.pos.x, terrainH(l.pos.x, l.pos.y), l.pos.y);
        world.add(g);
        markers.push({ g: g, gem: gem, spr: spr, ring: ring, beam: beamMat, loc: l, baseGemY: gem.position.y, phase: Math.random() * 6.28 });
        l.markerGroup = g;
      });
      /* 建筑本体也可点击 */
      LOCATIONS.forEach(function(l){
        if (l.obj) l.obj.traverse(function(ch){
          if (ch.isMesh) { ch.userData.locId = l.id; hitMeshes.push(ch); }
        });
      });


      function focusLocation(l, fromTour){
        selectedId = l.id;
        document.querySelectorAll('.loc-btn').forEach(function(b){ b.classList.toggle('active', b.dataset.id === l.id); });
        infoTag.textContent = l.tag;
        infoTag.className = 'tag' + (l.team ? ' ' + l.team : '');
        infoName.textContent = l.name;
        infoDesc.textContent = l.desc;
        if (infoMeta) infoMeta.textContent = '分区：' + l.tag + ' · 坐标 x ' + Math.round(l.pos.x) + ' / z ' + Math.round(l.pos.y) + ' · 第 ' + (LOCATIONS.indexOf(l) + 1) + ' / ' + LOCATIONS.length + ' 处';
        infoCard.classList.add('show');
        var gy = terrainH(l.pos.x, l.pos.y);
        var target = new THREE.Vector3(l.pos.x, gy + (l.focusY || 4), l.pos.y);
        var dir = target.clone().setY(0);
        if (dir.lengthSq() < 4) dir.set(l.team === 'red' ? -1 : 1, 0, l.team === 'red' ? 1 : -1);
        dir.normalize();
        var dist = l.camDist || 38;
        var camPos = target.clone().add(dir.multiplyScalar(dist * 0.78));
        camPos.y = gy + (l.focusY || 4) + dist * 0.62;
        lastInteract = performance.now();
        flyTo(camPos, target, REDUCED ? 500 : 1500);
        if (fromTour) { /* 阶段四：观光停靠时恢复观光状态并同步播报到当前停靠点 */
          touring = true;
          controls.enabled = false;
          tourToast.textContent = '自动观光中 · ' + l.name + ' · 触摸画面可随时接管';
          tourToast.classList.add('show');
        }
      }
