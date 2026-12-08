/* Towers.js — 防御塔（Lathe 轮廓塔身/旗帜/台阶） */
      function buildTower(team, pos2){
        var g = new THREE.Group();
        var isBlue = team === 'blue';
        addAO(g, 9, 0.09);
        /* V4.2：塔身改 2.5D 立绘（蓝/红防御塔，含塔顶宝石与旗帜），塔基 AO 保留 */
        var ttex = new THREE.TextureLoader().load(window.BOSS_ART[isBlue ? 'towerBlue' : 'towerRed']);
        ttex.colorSpace = THREE.SRGBColorSpace;
        var tspr = new THREE.Sprite(new THREE.SpriteMaterial({ map: ttex, transparent: true, alphaTest: 0.05 }));
        tspr.center.set(0.5, 0);
        var tH = 19;
        tspr.scale.set(tH * (isBlue ? 0.482 : 0.505), tH, 1);
        g.add(tspr);
        g.position.set(pos2.x, terrainH(pos2.x, pos2.y), pos2.y);
        world.add(g);
        return g;
      }
