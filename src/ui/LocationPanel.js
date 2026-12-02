/* LocationPanel.js — 地点列表面板与地点信息卡 */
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
