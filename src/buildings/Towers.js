/* Towers.js — 防御塔（Lathe 轮廓塔身/旗帜/台阶） */
      function buildTower(team, pos2){
        var g = new THREE.Group();
        var isBlue = team === 'blue';
        /* 阶段二：静态零件按材质合并（PartsKit），每塔 13→6 个网格 */
        var darkParts = [
          Kit.part(Kit.cyl(4.6, 5.6, 1.4, 8), 0, 0.7, 0),
          Kit.part(Kit.cyl(6.4, 7.2, 0.55, 8), 0, 0.28, 0),
          Kit.part(Kit.cyl(0.09, 0.09, 4.6, 5), 3.4, 16.4, 0)
        ];
        for (var ci = 0; ci < 4; ci++) {
          var a = ci * Math.PI / 2 + Math.PI / 4;
          darkParts.push(Kit.part(Kit.cone(0.85, 2.6, 4), Math.cos(a) * 3.3, 15, Math.sin(a) * 3.3));
        }
        g.add(Kit.mesh(darkParts, MAT.stoneDark, true, true));
        addAO(g, 9, 0.09);
        var shaftPts = [];
        [[3.7, 0], [3.5, 1.4], [2.7, 2.6], [2.5, 6], [2.8, 9.4], [3.2, 10.6], [3.2, 11.8]].forEach(function(p){ shaftPts.push(new THREE.Vector2(p[0], p[1])); });
        g.add(Kit.mesh([
          Kit.part(new THREE.LatheGeometry(shaftPts, 10), 0, 1.2, 0),
          Kit.part(Kit.cyl(4.1, 3.1, 2.2, 8), 0, 12.9, 0)
        ], MAT.stone, true, false));
        var band = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.42, 6, 12), MAT.gold);
        band.rotation.x = Math.PI / 2; band.position.y = 9.6; g.add(band);
        var orb = new THREE.Mesh(new THREE.OctahedronGeometry(1.9), isBlue ? MAT.blueGlow : MAT.redGlow);
        orb.position.y = 15.6; orb.castShadow = true; g.add(orb);
        animCrystals.push({ mesh: orb, baseY: 15.6, phase: Math.random() * 6 });
        var flag = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.9),
          new THREE.MeshStandardMaterial({ color: isBlue ? 0x2f6fd0 : 0xc23b31, roughness: 0.9, side: THREE.DoubleSide }));
        flag.position.set(5.05, 17.6, 0); g.add(flag);
        animFlags.push({ mesh: flag, phase: Math.random() * 6 });
        g.position.set(pos2.x, terrainH(pos2.x, pos2.y), pos2.y);
        world.add(g);
        return g;
      }
