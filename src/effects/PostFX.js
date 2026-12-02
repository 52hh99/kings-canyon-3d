/* PostFX.js — 阶段三后期链：EffectComposer + UnrealBloom（仅发光件过阈值泛光）
   前置组件缺失、低档设备或最低画质档时自动关闭，主循环回退直渲。 */
      var composer = null, bloomPass = null, postOn = false;
      try {
        if (THREE.EffectComposer && THREE.RenderPass && THREE.UnrealBloomPass && THREE.OutputPass && TIER !== 'low') {
          composer = new THREE.EffectComposer(renderer);
          composer.addPass(new THREE.RenderPass(scene, camera));
          bloomPass = new THREE.UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.32, 0.55, 0.8);
          composer.addPass(bloomPass);
          composer.addPass(new THREE.OutputPass());
        }
      } catch (postErr) { composer = null; bloomPass = null; }
      function updatePostState(){
        var eco = (typeof prIdx !== 'undefined' && prIdx === 0 && typeof shadowLevel !== 'undefined' && shadowLevel === 0)
          || (typeof qualityMode !== 'undefined' && (qualityMode === 'low' || qualityMode === 'eco')); /* 手动低/省电档强制关后期 */
        postOn = !!composer && TIER !== 'low' && !eco;
        if (composer) composer.setSize(window.innerWidth, window.innerHeight);
      }
      if (composer) {
        window.addEventListener('resize', function(){ composer.setSize(window.innerWidth, window.innerHeight); });
        renderer.domElement.addEventListener('webglcontextrestored', function(){
          try { if (composer.reset) composer.reset(); } catch (e) {}
        });
        updatePostState();
      }
