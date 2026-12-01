/* Towers.js — 防御塔（Lathe 轮廓塔身/旗帜/台阶） */
      function buildTower(team, pos2){
        var g = new THREE.Group();
        var isBlue = team === 'blue';
        var base = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.6, 1.4, 8), MAT.stoneDark);
        base.position.y = 0.7; base.castShadow = true; base.receiveShadow = true; g.add(base);
        addAO(g, 9, 0.09);
        var tstep = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 7.2, 0.55, 8), MAT.stoneDark);
        tstep.position.y = 0.28; tstep.receiveShadow = true; tstep.castShadow = true; g.add(tstep);
        var shaftPts = [];
        [[3.7, 0], [3.5, 1.4], [2.7, 2.6], [2.5, 6], [2.8, 9.4], [3.2, 10.6], [3.2, 11.8]].forEach(function(p){ shaftPts.push(new THREE.Vector2(p[0], p[1])); });
        var shaft = new THREE.Mesh(new THREE.LatheGeometry(shaftPts, 10), MAT.stone);
        shaft.position.y = 1.2; shaft.castShadow = true; g.add(shaft);
        var band = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.42, 6, 12), MAT.gold);
        band.rotation.x = Math.PI / 2; band.position.y = 9.6; g.add(band);
        var crown = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 3.1, 2.2, 8), MAT.stone);
        crown.position.y = 12.9; crown.castShadow = true; g.add(crown);
        for (var ci = 0; ci < 4; ci++) {
          var spike = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.6, 4), MAT.stoneDark);
          var a = ci * Math.PI / 2 + Math.PI / 4;
          spike.position.set(Math.cos(a) * 3.3, 15, Math.sin(a) * 3.3);
          spike.castShadow = true; g.add(spike);
        }
        var orb = new THREE.Mesh(new THREE.OctahedronGeometry(1.9), isBlue ? MAT.blueGlow : MAT.redGlow);
        orb.position.y = 15.6; orb.castShadow = true; g.add(orb);
        animCrystals.push({ mesh: orb, baseY: 15.6, phase: Math.random() * 6 });
        var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 4.6, 5), MAT.stoneDark);
        pole.position.set(3.4, 16.4, 0); g.add(pole);
        var flag = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.9),
          new THREE.MeshStandardMaterial({ color: isBlue ? 0x2f6fd0 : 0xc23b31, roughness: 0.9, side: THREE.DoubleSide }));
        flag.position.set(5.05, 17.6, 0); g.add(flag);
        animFlags.push({ mesh: flag, phase: Math.random() * 6 });
        g.position.set(pos2.x, terrainH(pos2.x, pos2.y), pos2.y);
        world.add(g);
        return g;
      }
