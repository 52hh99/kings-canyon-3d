/* PartsKit.js — 参数化建筑零件库与静态几何合并（V4.0 阶段二）
   用法：Kit.part(几何, x, y, z, {rx,ry,rz,s,sx,sy,sz}) 生成已变换的几何分片，
   Kit.mesh(分片数组, 材质, castShadow, receiveShadow) 合并为单个 Mesh。
   同材质静态零件合并后只占 1 次绘制调用；带动画的零件（发光件/旗帜）不走合并。 */
      var Kit = (function(){
        var _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(),
            _v = new THREE.Vector3(), _s = new THREE.Vector3();
        function part(geo, x, y, z, o){
          o = o || {};
          _e.set(o.rx || 0, o.ry || 0, o.rz || 0); _q.setFromEuler(_e);
          _v.set(x || 0, y || 0, z || 0);
          if (o.s != null) _s.set(o.s, o.s, o.s);
          else _s.set(o.sx != null ? o.sx : 1, o.sy != null ? o.sy : 1, o.sz != null ? o.sz : 1);
          _m4.compose(_v, _q, _s);
          var g2 = geo.clone();
          if (g2.index) g2 = g2.toNonIndexed(); /* 合并要求统一非索引 */
          g2.applyMatrix4(_m4);
          return g2;
        }
        function merge(parts){
          var BU = THREE.BufferGeometryUtils;
          var fn = BU.mergeGeometries || BU.mergeBufferGeometries;
          return fn(parts, false);
        }
        function mesh(parts, mat, cast, recv){
          var m = new THREE.Mesh(merge(parts), mat);
          m.castShadow = !!cast; m.receiveShadow = !!recv;
          return m;
        }
        /* 常用零件原型（每次调用返回新几何，可直接交给 part 变换） */
        function cyl(rt, rb, h, seg){ return new THREE.CylinderGeometry(rt, rb, h, seg || 8); }
        function box(w, h, d){ return new THREE.BoxGeometry(w, h, d); }
        function cone(r, h, seg){ return new THREE.ConeGeometry(r, h, seg || 5); }
        function rock(r){ return new THREE.DodecahedronGeometry(r); }
        function gem(r){ return new THREE.OctahedronGeometry(r); }
        function ball(r){ return new THREE.IcosahedronGeometry(r, 0); }
        function ring(r, t, seg){ return new THREE.TorusGeometry(r, t, 8, seg || 32); }
        return { part: part, merge: merge, mesh: mesh, cyl: cyl, box: box, cone: cone, rock: rock, gem: gem, ball: ball, ring: ring };
      })();
