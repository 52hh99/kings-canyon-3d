/* Gameplay.js — 玩法层（V4.1）：打野怪（主宰/暴君 Boss 战）、兵线对战、竞速环线
   自带 rAF  tick（尊重后台暂停/上下文丢失）；兵线对战通过 window.__battleTick 接管 Engine 的小兵更新。 */
(function(){
  'use strict';
  function $(id){ return document.getElementById(id); }
  function store(k, v){ try { if (v == null) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function fmtTime(s){
    var m = Math.floor(s / 60), ss = s - m * 60;
    return m + ':' + (ss < 10 ? '0' : '') + ss.toFixed(1);
  }
  var toastTimer = 0;
  function gameToast(msg, holdMs){
    var el = $('gameToast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ el.classList.remove('show'); }, holdMs || 2200);
  }

  /* ================= 打野怪 ================= */
  var bosses = [];
  (function findBosses(){
    var defs = [
      { key: 'zhuzai', locId: 'pit-zhuzai', name: '主宰', pit: PIT_ZHUZAI, maxHp: 1200, reward: 150, css: '' },
      { key: 'baojun', locId: 'pit-baojun', name: '暴君', pit: PIT_BAOJUN, maxHp: 900, reward: 100, css: 'baojun' }
    ];
    if (typeof BUFFS !== 'undefined') BUFFS.forEach(function(camp){
      var red = camp.kind === 'red';
      defs.push({
        key: camp.id, locId: camp.id, name: camp.name, pit: camp.pos, maxHp: red ? 440 : 360,
        reward: red ? 45 : 35, css: red ? 'hunt-red' : 'hunt-blue', color: camp.color,
        camp: true, radius: red ? 4.2 : 5.1, hitHeight: 10,
        minDamage: red ? 5 : 4, maxDamage: red ? 8 : 7, respawnMs: 20000
      });
    });
    defs.forEach(function(d){
      var beast = null;
      for (var i = 0; i < animIdles.length; i++) {
        var p = animIdles[i].g.parent;
        if (p && Math.abs(p.position.x - d.pit.x) < 0.6 && Math.abs(p.position.z - d.pit.y) < 0.6) { beast = animIdles[i].g; break; }
      }
      if (!beast) return;
      var radius = d.radius || 10.5, hitHeight = d.hitHeight || 20;
      var proxy = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, hitHeight, 10),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      proxy.position.set(d.pit.x, terrainH(d.pit.x, d.pit.y) + (d.camp ? hitHeight / 2 : 9), d.pit.y);
      proxy.userData.bossKey = d.key;
      world.add(proxy);
      bosses.push({
        key: d.key, locId: d.locId, name: d.name, pit: d.pit, g: beast, proxy: proxy,
        maxHp: d.maxHp, hp: d.maxHp, reward: d.reward, css: d.css,
        camp: !!d.camp, minDamage: d.minDamage || 8, maxDamage: d.maxDamage || 15,
        respawnMs: d.respawnMs || 30000,
        color: d.color || (d.key === 'zhuzai' ? 0xb78bff : 0xffa63f),
        baseScale: beast.scale.x || 1, alive: true, respawnAt: 0, deathT: -1,
        engaged: false, lastHitAt: 0, lastAtkAt: 0, flinch: 0, lunge: 0, regen: false
      });
      if (d.camp && typeof locById !== 'undefined' && locById[d.locId]) {
        locById[d.locId].desc = '开启「打野怪」后，点营地里站着的野怪攻击。击败后得 ' +
          d.reward + ' 金币并回满血，20 秒后重生。';
      }
    });
  })();
  function bossByKey(k){ for (var i = 0; i < bosses.length; i++) if (bosses[i].key === k) return bosses[i]; return null; }

  var huntOn = false, currentBoss = null;
  var PLAYER_MAX_HP = 100;
  var BOSS_COUNTER_INTERVAL_MS = 2600;
  var playerHp = PLAYER_MAX_HP, gold = parseInt(store('kc_gold') || '0', 10) || 0;
  var bossBar = $('bossBar'), bossName = $('bossName'), bossHpFill = $('bossHpFill'),
      playerHpFill = $('playerHpFill'), goldText = $('goldText'), bossHint = $('bossHint');
  function showBossBar(b){
    currentBoss = b;
    bossBar.className = 'hud plate show' + (b.css ? ' ' + b.css : '');
    bossName.textContent = b.name;
    updateBossBar();
  }
  function hideBossBar(){ bossBar.classList.remove('show'); currentBoss = null; }
  function updateBossBar(){
    if (!currentBoss) return;
    goldText.textContent = '金币 ' + gold;
    playerHpFill.style.width = Math.max(0, playerHp / PLAYER_MAX_HP * 100) + '%';
    bossHpFill.style.background = currentBoss.camp ? '#' + currentBoss.color.toString(16).padStart(6, '0') : '';
    if (!currentBoss.alive) {
      bossHpFill.style.width = '0%';
      bossHint.textContent = Math.max(0, Math.ceil((currentBoss.respawnAt - performance.now()) / 1000)) + ' 秒后重生';
    } else {
      bossHpFill.style.width = Math.max(0, currentBoss.hp / currentBoss.maxHp * 100) + '%';
      bossHint.textContent = currentBoss.engaged ? '它会反击，小心你的血量' : '点击野怪攻击';
    }
  }

  var dmgLayer = $('dmgLayer');
  var _v3 = new THREE.Vector3();
  function spawnDmgNum(b, dmg, crit){
    _v3.set(b.pit.x, terrainH(b.pit.x, b.pit.y) + 13.5 * b.baseScale, b.pit.y).project(camera);
    if (_v3.z > 1) return;
    var el = document.createElement('div');
    el.className = 'dmg-num' + (crit ? ' crit' : '');
    el.textContent = (crit ? '暴击 ' : '-') + dmg;
    el.style.left = ((_v3.x * 0.5 + 0.5) * window.innerWidth + (Math.random() * 36 - 18)) + 'px';
    el.style.top = ((-_v3.y * 0.5 + 0.5) * window.innerHeight) + 'px';
    dmgLayer.appendChild(el);
    setTimeout(function(){ el.remove(); }, 950);
  }

  var waves = [];
  function spawnWave(b, color){
    var m = new THREE.Mesh(
      new THREE.TorusGeometry(3, 0.32, 6, 36),
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.85, depthWrite: false })
    );
    m.rotation.x = Math.PI / 2;
    m.position.set(b.pit.x, terrainH(b.pit.x, b.pit.y) + 0.7, b.pit.y);
    world.add(m);
    waves.push({ mesh: m, t0: performance.now(), maxR: 15 });
  }

  function hitBoss(b){
    var now = performance.now();
    /* 只让当前正在攻击的野怪反击，切换营地时不在远处叠加伤害。 */
    bosses.forEach(function(other){
      if (other !== b && other.engaged) { other.engaged = false; other.regen = true; }
    });
    var crit = Math.random() < 0.15;
    var dmg = Math.round((85 + Math.random() * 50) * (crit ? 1.8 : 1));
    b.hp -= dmg;
    /* 交战开始时重置反击计时，给玩家完整的第一段输出窗口。 */
    if (!b.engaged) b.lastAtkAt = now;
    b.engaged = true; b.regen = false;
    b.lastHitAt = now; b.flinch = 1;
    spawnDmgNum(b, dmg, crit);
    showBossBar(b);
    if (b.hp <= 0) killBoss(b);
    else updateBossBar();
  }
  function killBoss(b){
    b.hp = 0; b.alive = false; b.engaged = false;
    b.deathT = 0; b.respawnAt = performance.now() + b.respawnMs;
    if (b.camp) { b.g.visible = false; b.deathT = -1; }
    /* 击杀后的恢复让下一场挑战不继承上一场的残血。 */
    playerHp = PLAYER_MAX_HP;
    gold += b.reward; store('kc_gold', String(gold));
    spawnWave(b, 0xffc84f);
    gameToast('击杀' + b.name + '！+' + b.reward + ' 金币');
    updateBossBar();
  }
  function bossTick(dt){
    var now = performance.now();
    for (var i = 0; i < bosses.length; i++) {
      var b = bosses[i];
      if (!b.alive) {
        if (b.deathT >= 0 && b.deathT < 1) {
          b.deathT = Math.min(1, b.deathT + dt * 1.6);
          b.g.rotation.x = -Math.PI / 2 * b.deathT;
          var sc = b.baseScale * (1 - 0.35 * b.deathT);
          b.g.scale.setScalar(sc);
        }
        if (now >= b.respawnAt) {
          b.alive = true; b.hp = b.maxHp; b.deathT = -1;
          b.g.rotation.x = 0; b.g.scale.setScalar(b.baseScale);
          b.g.visible = true;
          spawnWave(b, b.color);
          gameToast(b.name + ' 已重生');
          if (currentBoss === b) updateBossBar();
        }
        continue;
      }
      if (b.regen && b.hp < b.maxHp) {
        b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.12 * dt);
        if (currentBoss === b) updateBossBar();
      }
      if (b.engaged) {
        if (now - b.lastHitAt > 6000) {
          b.engaged = false; b.regen = true;
          if (currentBoss === b) { updateBossBar(); }
        } else if (now - b.lastAtkAt > BOSS_COUNTER_INTERVAL_MS) {
          b.lastAtkAt = now; b.lunge = 1;
          spawnWave(b, b.color);
          playerHp -= b.minDamage + Math.round(Math.random() * (b.maxDamage - b.minDamage));
          var hf = $('hurtFlash');
          hf.style.opacity = '1';
          setTimeout(function(){ hf.style.opacity = '0'; }, 160);
          if (playerHp <= 0) {
            playerHp = PLAYER_MAX_HP;
            b.engaged = false; b.hp = b.maxHp;
            gameToast('你被' + b.name + '击退了！');
          }
          if (currentBoss === b) updateBossBar();
        }
      }
      if (b.flinch > 0.003 || b.lunge > 0.003) {
        b.flinch *= Math.pow(0.002, dt);
        b.lunge *= Math.pow(0.004, dt);
        b.g.scale.setScalar(b.baseScale * (1 + 0.07 * b.flinch + 0.05 * b.lunge));
        b.g.rotation.x = -0.16 * b.lunge;
        b.g.position.z = -2.1 * b.lunge;
      } else if (b.g.scale.x !== b.baseScale) {
        b.g.scale.setScalar(b.baseScale);
        b.g.rotation.x = 0; b.g.position.z = 0;
      }
    }
    for (var w = waves.length - 1; w >= 0; w--) {
      var wv = waves[w], k = (now - wv.t0) / 750;
      if (k >= 1) { world.remove(wv.mesh); wv.mesh.geometry.dispose(); wv.mesh.material.dispose(); waves.splice(w, 1); continue; }
      var r = 3 + (wv.maxR - 3) * k;
      wv.mesh.scale.set(r / 3, r / 3, 1);
      wv.mesh.material.opacity = 0.85 * (1 - k);
    }
    if (currentBoss && !currentBoss.alive) updateBossBar(); /* 重生倒计时刷新 */
  }

  var btnHunt = $('btnHunt');
  btnHunt.setAttribute('title', '开启后可点击红蓝 BUFF、主宰或暴君本体进行攻击');
  btnHunt.addEventListener('click', function(){
    huntOn = !huntOn;
    btnHunt.classList.toggle('on', huntOn);
    btnHunt.setAttribute('aria-pressed', String(huntOn));
    if (huntOn) {
      var best = null, bd = 1e18;
      bosses.forEach(function(b){
        if (!b.alive) return;
        var d = camera.position.distanceTo(_v3.set(b.pit.x, 0, b.pit.y));
        if (d < bd) { bd = d; best = b; }
      });
      if (best) {
        showBossBar(best);
        focusLocation(locById[best.locId]);
        gameToast('狩猎模式：点击' + best.name + '本体攻击！');
      } else gameToast('野怪都在重生中，稍等一下');
    } else {
      bosses.forEach(function(b){ if (b.engaged) { b.engaged = false; b.regen = true; } });
      hideBossBar();
    }
  });

  var ray2 = new THREE.Raycaster(), ptr2 = new THREE.Vector2(), downXY = null;
  renderer.domElement.addEventListener('pointerdown', function(e){ downXY = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', function(e){
    if (!downXY) return;
    var moved = Math.hypot(e.clientX - downXY[0], e.clientY - downXY[1]);
    downXY = null;
    if (moved > 7 || !huntOn) return;
    ptr2.x = (e.clientX / window.innerWidth) * 2 - 1;
    ptr2.y = -(e.clientY / window.innerHeight) * 2 + 1;
    ray2.setFromCamera(ptr2, camera);
    var proxies = bosses.map(function(b){ return b.proxy; });
    var hits = ray2.intersectObjects(proxies, false);
    if (hits.length) {
      var b = bossByKey(hits[0].object.userData.bossKey);
      if (b && b.alive) hitBoss(b);
      else if (b) gameToast(b.name + ' 正在重生…');
    }
  });

  /* ================= 兵线对战 ================= */
  var battleOn = false;
  var kills = { blue: 0, red: 0 }, breaks = { blue: 0, red: 0 };
  var btnBattle = $('btnBattle');
  function battleLabel(){
    btnBattle.textContent = battleOn
      ? '兵线对战 · 蓝 ' + kills.blue + ' : ' + kills.red + ' 红'
      : '兵线对战';
  }
  function resetMinion(m, slotIdx){
    m.bHp = 30; m.bDead = false; m.bDying = 0; m.bCd = Math.random() * 0.5;
    m.bFlash = 0; m.bRespawnAt = 0;
    m.bHomeT = m.team === 'blue' ? 0.03 + slotIdx * 0.045 : 0.97 - slotIdx * 0.045;
    m.t = m.bHomeT;
    m.g.visible = true; m.g.rotation.x = 0; m.g.scale.setScalar(1);
    if (m.sprMat) m.sprMat.rotation = 0;
  }
  btnBattle.addEventListener('click', function(){
    battleOn = !battleOn;
    btnBattle.classList.toggle('on', battleOn);
    btnBattle.setAttribute('aria-pressed', String(battleOn));
    if (battleOn) {
      kills = { blue: 0, red: 0 }; breaks = { blue: 0, red: 0 };
      var slots = {};
      minions.forEach(function(m){
        var k = m.team + '-' + m.lane;
        slots[k] = (slots[k] || 0);
        resetMinion(m, slots[k]++);
      });
      window.__battleTick = battleTick;
      gameToast('兵线对战开始！三路小兵真实交战');
    } else {
      window.__battleTick = null;
      minions.forEach(function(m){
        m.g.visible = true; m.g.rotation.x = 0; m.g.scale.setScalar(1);
        if (m.sprMat) m.sprMat.rotation = 0;
      });
      gameToast('兵线对战结束 · 蓝 ' + kills.blue + ' : ' + kills.red + ' 红');
    }
    battleLabel();
  });
  var _pa = new THREE.Vector2(), _pb = new THREE.Vector2();
  function minionPos(m, out){ return lanePoint(m.lane, m.t, out); }
  function battleTick(dt, tNow){
    var now = performance.now();
    for (var i = 0; i < minions.length; i++) {
      var m = minions[i];
      if (m.bDead) {
        if (m.bDying > 0) {
          m.bDying += dt;
          var dk = Math.min(1, m.bDying / 0.35);
          m.g.rotation.x = -Math.PI / 2 * dk;
          if (m.sprMat) m.sprMat.rotation = -Math.PI / 2 * dk * (m.team === 'blue' ? 1 : -1); /* 立绘版死亡倒地：精灵在画面内倒转 */
          if (m.bDying > 0.6) m.g.position.y -= dt * 2.4;
          if (m.bDying > 1.15) { m.g.visible = false; m.bDying = 0; }
        } else if (now >= m.bRespawnAt) {
          m.bHp = 30; m.bDead = false; m.t = m.bHomeT;
          m.g.visible = true; m.g.rotation.x = 0; m.g.scale.setScalar(1);
          if (m.sprMat) m.sprMat.rotation = 0;
        }
        continue;
      }
      minionPos(m, _pa);
      var foe = null, foeD = 1e9;
      for (var j = 0; j < minions.length; j++) {
        var o = minions[j];
        if (o === m || o.team === m.team || o.lane !== m.lane || o.bDead) continue;
        minionPos(o, _pb);
        var d = Math.hypot(_pa.x - _pb.x, _pa.y - _pb.y);
        if (d < foeD) { foeD = d; foe = o; }
      }
      var dir = m.team === 'blue' ? 1 : -1;
      if (foe && foeD < 6.5) {
        minionPos(foe, _pb);
        m.g.rotation.y = Math.atan2(_pb.x - _pa.x, _pb.y - _pa.y);
        if (foeD > 4.1) m.t += dir * (3.2 / laneSegs(m.lane).total) * dt;
        else {
          m.bCd -= dt;
          if (m.bCd <= 0) {
            m.bCd = 0.85;
            foe.bHp -= 5 + Math.random() * 5;
            foe.bFlash = 1;
            if (foe.bHp <= 0 && !foe.bDead) {
              foe.bDead = true; foe.bDying = 0.0001; foe.bRespawnAt = now + 4000;
              kills[m.team]++;
              battleLabel();
            }
          }
        }
      } else {
        m.t += dir * (5.4 / laneSegs(m.lane).total) * dt * (REDUCED ? 0.5 : 1);
        if ((dir > 0 && m.t >= 0.985) || (dir < 0 && m.t <= 0.015)) {
          breaks[m.team]++;
          m.bDead = true; m.bDying = 0; m.g.visible = false; m.bRespawnAt = now + 3000;
          battleLabel();
          continue;
        }
        var ahead = lanePoint(m.lane, m.t + dir * 0.01, _pb);
        m.g.rotation.y = Math.atan2(ahead.x - _pa.x, ahead.y - _pa.y);
      }
      minionPos(m, _pa);
      m.g.position.set(_pa.x, terrainH(_pa.x, _pa.y) + Math.abs(Math.sin(tNow * 7 + i)) * 0.16, _pa.y);
      if (m.bFlash > 0) { m.bFlash = Math.max(0, m.bFlash - dt * 4); m.g.scale.setScalar(1 + 0.3 * m.bFlash); }
    }
  }

  /* ================= 竞速环线 ================= */
  var raceOn = false, raceIdx = 0, raceStartAt = 0, raceDone = false, prevTourEnabled = true;
  var raceRings = [], raceHud = $('raceHud');
  var btnRace = $('btnRace');
  function raceBest(){ var v = parseFloat(store('kc_race_best') || '0'); return v > 0 ? v : 0; }
  function buildRaceRings(){
    TOUR_STOPS.forEach(function(l, i){
      var ring = new THREE.Mesh(
        new THREE.TorusGeometry(9, 0.5, 8, 40),
        new THREE.MeshBasicMaterial({ color: 0x8fa3b8, transparent: true, opacity: 0.45, depthWrite: false })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(l.pos.x, terrainH(l.pos.x, l.pos.y) + 7, l.pos.y);
      world.add(ring);
      raceRings.push(ring);
    });
  }
  function clearRaceRings(){
    raceRings.forEach(function(r){ world.remove(r); r.geometry.dispose(); r.material.dispose(); });
    raceRings = [];
  }
  function raceHudText(now){
    var best = raceBest();
    var bestTxt = best ? ' · 最佳 ' + fmtTime(best) : '';
    if (raceDone) return '竞速完成！用时 ' + fmtTime((raceFinishAt - raceStartAt) / 1000) + bestTxt;
    if (!raceStartAt) return '竞速环线 · 飞向第 1 个光圈开始计时' + bestTxt;
    return '竞速中 ' + fmtTime((now - raceStartAt) / 1000) + ' · 检查点 ' + raceIdx + ' / ' + TOUR_STOPS.length + bestTxt;
  }
  var raceFinishAt = 0;
  btnRace.addEventListener('click', function(){
    raceOn = !raceOn;
    btnRace.classList.toggle('on', raceOn);
    btnRace.setAttribute('aria-pressed', String(raceOn));
    if (raceOn) {
      raceIdx = 0; raceStartAt = 0; raceDone = false; raceFinishAt = 0;
      buildRaceRings();
      prevTourEnabled = tourEnabled;
      tourEnabled = false; touring = false; controls.enabled = true;
      tourToast.classList.remove('show');
      if (typeof setTourBtn === 'function') setTourBtn();
      raceHud.textContent = raceHudText(performance.now());
      raceHud.classList.add('show');
      gameToast('竞速开始：依次穿过 8 个光圈！');
    } else {
      clearRaceRings();
      raceHud.classList.remove('show');
      tourEnabled = prevTourEnabled;
      if (typeof setTourBtn === 'function') setTourBtn();
    }
  });
  function raceTick(now){
    if (!raceOn) return;
    lastInteract = now; /* 竞速中不让自动观光接管 */
    for (var i = 0; i < raceRings.length; i++) {
      var ring = raceRings[i], mat = ring.material;
      if (raceDone || i < raceIdx) { mat.color.setHex(0x4ade80); mat.opacity = 0.5; }
      else if (i === raceIdx) {
        mat.color.setHex(0xffc84f); mat.opacity = 0.95;
        var s = 1 + Math.sin(now * 0.006) * 0.07;
        ring.scale.set(s, s, 1);
      } else { mat.color.setHex(0x8fa3b8); mat.opacity = 0.3; ring.scale.set(1, 1, 1); }
    }
    if (!raceDone && raceIdx < TOUR_STOPS.length) {
      var l = TOUR_STOPS[raceIdx];
      var d = Math.hypot(camera.position.x - l.pos.x, camera.position.z - l.pos.y);
      if (d < 15) {
        if (raceIdx === 0 && !raceStartAt) raceStartAt = now;
        raceIdx++;
        if (raceIdx >= TOUR_STOPS.length) {
          raceDone = true; raceFinishAt = now;
          var total = (raceFinishAt - raceStartAt) / 1000;
          var best = raceBest();
          if (!best || total < best) { store('kc_race_best', String(total)); gameToast('新纪录！用时 ' + fmtTime(total)); }
          else gameToast('完赛！用时 ' + fmtTime(total));
        } else gameToast('检查点 ' + raceIdx + ' / ' + TOUR_STOPS.length);
      }
    }
    raceHud.textContent = raceHudText(now);
  }

  /* ================= 主 tick ================= */
  var lastMs = performance.now();
  function tick(){
    requestAnimationFrame(tick);
    var now = performance.now();
    var dt = Math.min((now - lastMs) / 1000, 0.05);
    lastMs = now;
    if (appPaused || glLost) return;
    bossTick(dt);
    raceTick(now);
  }
  requestAnimationFrame(tick);
})();
