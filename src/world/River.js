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
      /* 阶段三：水体着色器（中/高档）——双向流动波纹 + 菲涅尔 + 太阳镜面高光，含雾效；
         自定义着色器不接收阴影（河面在峡谷底部，影响可忽略）。低档保留上面的标准材质。 */
      var riverUniforms = null;
      if (TIER !== 'low' && typeof SUN_DIR !== 'undefined') {
        try {
          /* 用现有地形高度生成轻量深度纹理。与河面共用 UV，不新增网格或绘制调用。 */
          var depthW = 256, depthH = 32;
          var depthBytes = new Uint8Array(depthW * depthH);
          var depthPoint = new THREE.Vector3();
          river.updateMatrix();
          for (var dy = 0; dy < depthH; dy++) {
            for (var dx = 0; dx < depthW; dx++) {
              depthPoint.set(((dx + 0.5) / depthW - 0.5) * riverLen,
                             ((dy + 0.5) / depthH - 0.5) * 21, 0).applyMatrix4(river.matrix);
              var waterDepth = depthPoint.y - terrainH(depthPoint.x, depthPoint.z);
              depthBytes[dy * depthW + dx] = Math.round(255 * Math.max(0, Math.min(1, waterDepth / 4)));
            }
          }
          var depthMap = new THREE.DataTexture(depthBytes, depthW, depthH, THREE.RedFormat);
          depthMap.minFilter = depthMap.magFilter = THREE.LinearFilter;
          depthMap.needsUpdate = true;
          riverUniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
            uTime: { value: 0 },
            uDeep: { value: new THREE.Color(0x174c73) },
            uShallow: { value: new THREE.Color(0x75c8bd) },
            uSunDir: { value: SUN_DIR.clone() },
            uSunColor: { value: new THREE.Color(0xffe9c4) }
          }]);
          riverUniforms.uDepthMap = { value: depthMap };
          var waterMat = new THREE.ShaderMaterial({
            uniforms: riverUniforms,
            transparent: true,
            fog: true,
            vertexShader: [
              'uniform float uTime;',
              'varying vec3 vWorld;',
              'varying vec2 vUvW;',
              '#include <fog_pars_vertex>',
              'void main(){',
              '  vUvW = uv;',
              '  vec3 p = position;',
              '  p.z += sin(p.x * 0.16 + uTime * 1.3) * 0.14 + cos(p.y * 0.22 - uTime * 0.9) * 0.1;',
              '  vec4 wp = modelMatrix * vec4(p, 1.0);',
              '  vWorld = wp.xyz;',
              '  vec4 mvPosition = viewMatrix * wp;',
              '  gl_Position = projectionMatrix * mvPosition;',
              '#include <fog_vertex>',
              '}'
            ].join('\n'),
            fragmentShader: [
              'uniform float uTime;',
              'uniform sampler2D uDepthMap;',
              'uniform vec3 uDeep;',
              'uniform vec3 uShallow;',
              'uniform vec3 uSunDir;',
              'uniform vec3 uSunColor;',
              'varying vec3 vWorld;',
              'varying vec2 vUvW;',
              '#include <fog_pars_fragment>',
              'void main(){',
              '  vec2 fuv = vWorld.xz * 0.055;',
              '  float w1 = sin(fuv.x * 3.1 + uTime * 0.9 + sin(fuv.y * 2.3 - uTime * 0.6) * 1.4);',
              '  float w2 = sin(fuv.y * 4.3 - uTime * 0.7 + sin(fuv.x * 1.7 + uTime * 0.5) * 1.2);',
              '  float ripple = (w1 + w2) * 0.25 + 0.5;',
              '  vec3 V = normalize(cameraPosition - vWorld);',
              '  vec3 N = normalize(vec3(w1 * 0.14, 1.0, w2 * 0.14));',
              '  float fres = pow(1.0 - max(dot(V, N), 0.0), 2.0);',
              '  float depth = texture2D(uDepthMap, vUvW).r;',
              '  float shallow = 1.0 - smoothstep(0.04, 0.83, depth);',
              '  vec3 col = mix(uDeep, uShallow, shallow * 0.82 + ripple * 0.13);',
              '  float foam = smoothstep(0.02, 0.06, depth) * (1.0 - smoothstep(0.13, 0.27, depth));',
              '  foam *= smoothstep(0.63, 0.88, ripple);',
              '  col += vec3(0.35, 0.52, 0.49) * foam * 0.34;',
              '  vec3 R = reflect(-normalize(uSunDir), N);',
              '  float spec = pow(max(dot(R, V), 0.0), 110.0) * 1.1;',
              '  col += uSunColor * spec;',
              '  col += vec3(0.75, 0.88, 1.0) * fres * 0.22;',
              '  gl_FragColor = vec4(col, mix(0.96, 0.80, shallow));',
              '#include <fog_fragment>',
              '}'
            ].join('\n')
          });
          river.material = waterMat;
          river.receiveShadow = false;
        } catch (waterErr) { riverUniforms = null; /* 着色器不可用则回退标准材质 */ }
      }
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
