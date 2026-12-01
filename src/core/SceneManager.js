/* SceneManager.js — 场景、相机、轨道控制与世界根节点 */
      var scene = new THREE.Scene();

      var camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.5, 1200);
      var HOME_POS = new THREE.Vector3(-8, 168, 208);
      var HOME_TGT = new THREE.Vector3(0, 0, -6);
      camera.position.copy(HOME_POS);

      var controls = new THREE.OrbitControls(camera, renderer.domElement);
      controls.target.copy(HOME_TGT);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.maxPolarAngle = Math.PI * 0.46;
      controls.minDistance = 22;
      controls.maxDistance = 330;
      controls.update();


      /* ================= 地面与地形 ================= */
      var MAP = 218;           /* 地图边长 */
      var HALF = MAP / 2;
      var world = new THREE.Group();
      scene.add(world);
