/* Weather.js — 天空渐变与雾效 */
      /* 天空竖向渐变（v3.0）：顶部深蓝到地平线浅蓝 */
      var skyC = document.createElement('canvas'); skyC.width = 4; skyC.height = 512;
      var skyX = skyC.getContext('2d');
      var skyG = skyX.createLinearGradient(0, 0, 0, 512);
      skyG.addColorStop(0, '#5f97cc'); skyG.addColorStop(0.55, '#8fb6da'); skyG.addColorStop(1, '#cfdff0');
      skyX.fillStyle = skyG; skyX.fillRect(0, 0, 4, 512);
      var skyTex = new THREE.CanvasTexture(skyC);
      skyTex.colorSpace = THREE.SRGBColorSpace;
      scene.background = skyTex;
      scene.fog = new THREE.Fog(0xa8c6e2, 320, 620);
