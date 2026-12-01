/* River.js — 河道水面与高光层 */
      /* ================= 河道 ================= */
      var riverCanvas = document.createElement('canvas');
      riverCanvas.width = 256; riverCanvas.height = 64;
      var rctx = riverCanvas.getContext('2d');
      rctx.fillStyle = '#2e7cc4'; rctx.fillRect(0, 0, 256, 64);
      rctx.strokeStyle = 'rgba(190,225,255,0.5)'; rctx.lineWidth = 3;
      for (var ri = -2; ri < 8; ri++) {
        rctx.beginPath(); rctx.moveTo(ri * 40, 70); rctx.lineTo(ri * 40 + 26, -6); rctx.stroke();
      }
      var riverTex = new THREE.CanvasTexture(riverCanvas);
      riverTex.wrapS = riverTex.wrapT = THREE.RepeatWrapping;
      riverTex.repeat.set(7, 1);
      var riverLen = Math.SQRT2 * MAP + 30;
      var river = new THREE.Mesh(
        new THREE.PlaneGeometry(riverLen, 21),
        new THREE.MeshStandardMaterial({ map: riverTex, color: 0x9fd0ff, roughness: 0.14, metalness: 0.12, transparent: true, opacity: 0.94 })
      );
      river.rotation.x = -Math.PI / 2;
      river.rotation.z = -Math.PI / 4;
      river.position.y = -3.6;
      river.receiveShadow = true;
      world.add(river);
      /* 河面高光层（v3.0）：闪点纹理，与主河面反向流动 */
      var sparkC = document.createElement('canvas'); sparkC.width = 256; sparkC.height = 64;
      var sctx = sparkC.getContext('2d');
      sctx.clearRect(0, 0, 256, 64);
      sctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (var si2 = 0; si2 < 90; si2++) { sctx.fillRect(Math.random() * 256, Math.random() * 64, 3 + Math.random() * 9, 1.4); }
      var riverSparkTex = new THREE.CanvasTexture(sparkC);
      riverSparkTex.wrapS = riverSparkTex.wrapT = THREE.RepeatWrapping;
      riverSparkTex.repeat.set(9, 1);
      var riverSpark = new THREE.Mesh(
        new THREE.PlaneGeometry(riverLen, 20),
        new THREE.MeshBasicMaterial({ map: riverSparkTex, transparent: true, opacity: 0.33, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      riverSpark.rotation.x = -Math.PI / 2;
      riverSpark.rotation.z = -Math.PI / 4;
      riverSpark.position.y = -3.45;
      riverSpark.renderOrder = 2;
      world.add(riverSpark);
      /* 河岸由峡谷地形本身形成（V4.0 移除浮空石箱） */
