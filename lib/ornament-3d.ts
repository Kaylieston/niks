/**
 * Bộ dựng 25 mô hình 3D mini tương ứng chính xác với 25 biểu tượng 2D trong Lịch Mùa Vọng (lib/advent.ts)
 * + hộp quà 3D mini cho các ngày đã mở khoá chờ bóc.
 * Mọi geometry & material được quản lý chung qua `track` để giải phóng GPU sạch khi đóng modal.
 */
import type * as THREE_NS from "three";
import type { OrnamentKey } from "./advent";

type THREE = typeof THREE_NS;

export type OrnamentFactory = {
  buildOrnament: (kind: OrnamentKey) => THREE_NS.Group;
  buildReadyGift: (isLetterDay: boolean) => THREE_NS.Group;
};

export function createOrnamentFactory(
  THREE: THREE,
  track: <T extends { dispose: () => void }>(obj: T) => T,
): OrnamentFactory {
  // Vật liệu chia sẻ độ bóng cao (phản chiếu PMREM ấm áp)
  const goldMat = track(new THREE.MeshPhysicalMaterial({
    color: 0xffdf82,
    emissive: 0x8f6214,
    emissiveIntensity: 0.45,
    metalness: 0.88,
    roughness: 0.16,
    clearcoat: 0.8,
  }));
  const brightGoldMat = track(new THREE.MeshPhysicalMaterial({
    color: 0xffe89e,
    emissive: 0xc48b1c,
    emissiveIntensity: 0.72,
    metalness: 0.85,
    roughness: 0.14,
    clearcoat: 1.0,
  }));
  const creamMat = track(new THREE.MeshStandardMaterial({
    color: 0xfffaf0,
    emissive: 0x3b3124,
    emissiveIntensity: 0.2,
    roughness: 0.35,
    metalness: 0.05,
  }));
  const crimsonMat = track(new THREE.MeshPhysicalMaterial({
    color: 0xd9293e,
    emissive: 0x610d18,
    emissiveIntensity: 0.42,
    roughness: 0.2,
    metalness: 0.18,
    clearcoat: 1.0,
  }));
  const pineMat = track(new THREE.MeshStandardMaterial({
    color: 0x24785b,
    emissive: 0x0d3628,
    emissiveIntensity: 0.32,
    roughness: 0.48,
    metalness: 0.06,
  }));
  const woodMat = track(new THREE.MeshStandardMaterial({
    color: 0x9b643b,
    emissive: 0x2b170b,
    roughness: 0.75,
  }));
  const gingerMat = track(new THREE.MeshStandardMaterial({
    color: 0xc47b40,
    emissive: 0x3d200b,
    roughness: 0.65,
  }));
  const flameMat = track(new THREE.MeshBasicMaterial({ color: 0xfff0a6 }));
  const snowIceMat = track(new THREE.MeshPhysicalMaterial({
    color: 0xf0fbff,
    emissive: 0x6fa8c4,
    emissiveIntensity: 0.45,
    roughness: 0.12,
    metalness: 0.2,
    clearcoat: 1.0,
  }));
  const violetMat = track(new THREE.MeshPhysicalMaterial({
    color: 0x6f4da8,
    emissive: 0x2e1a52,
    emissiveIntensity: 0.48,
    roughness: 0.25,
    metalness: 0.2,
    clearcoat: 0.9,
  }));
  const catInkMat = track(new THREE.MeshStandardMaterial({
    color: 0x262024,
    emissive: 0x100d0f,
    roughness: 0.42,
  }));
  const blushMat = track(new THREE.MeshStandardMaterial({
    color: 0xf7a8b8,
    emissive: 0x5c2734,
    roughness: 0.4,
  }));

  // Hình học cơ bản chia sẻ
  const loopGeo = track(new THREE.TorusGeometry(0.036, 0.009, 8, 16));
  const dotGeo = track(new THREE.SphereGeometry(0.022, 8, 8));
  const tinyDotGeo = track(new THREE.SphereGeometry(0.015, 8, 8));
  const flameGeo = track(new THREE.ConeGeometry(0.028, 0.075, 10));

  const makeStarGeo = (
    points: number,
    outerR: number,
    innerR: number,
    depth: number,
    anchor: "center" | "bottomNotch" = "center",
  ) => {
    const shape = new THREE.Shape();
    for (let i = 0; i < points * 2; i++) {
      const rad = i % 2 === 0 ? outerR : innerR;
      const ang = (i * Math.PI) / points + Math.PI / 2;
      const sx = Math.cos(ang) * rad;
      const sy = Math.sin(ang) * rad;
      if (i === 0) shape.moveTo(sx, sy);
      else shape.lineTo(sx, sy);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: depth * 0.3,
      bevelSize: depth * 0.2,
      bevelSegments: 2,
    });
    if (anchor === "bottomNotch") {
      geo.translate(0, innerR, -depth / 2);
    } else {
      geo.center();
    }
    return track(geo);
  };

  const makeHeartGeo = () => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.11);
    s.bezierCurveTo(-0.14, -0.02, -0.15, 0.11, -0.06, 0.12);
    s.bezierCurveTo(-0.01, 0.12, 0, 0.07, 0, 0.06);
    s.bezierCurveTo(0, 0.07, 0.01, 0.12, 0.06, 0.12);
    s.bezierCurveTo(0.15, 0.11, 0.14, -0.02, 0, -0.11);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.045,
      bevelEnabled: true,
      bevelThickness: 0.024,
      bevelSize: 0.018,
      bevelSegments: 2,
    });
    geo.center();
    return track(geo);
  };

  const makeCrescentGeo = () => {
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.125, -Math.PI * 0.72, Math.PI * 0.72, false);
    s.absarc(0.055, 0, 0.095, Math.PI * 0.56, -Math.PI * 0.56, true);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    geo.center();
    return track(geo);
  };

  const star5Geo = makeStarGeo(5, 0.145, 0.064, 0.036);
  const miniStarGeo = makeStarGeo(5, 0.055, 0.024, 0.018);
  const bethlehemGeo = makeStarGeo(5, 0.3, 0.125, 0.058, "bottomNotch");
  const heartGeo = makeHeartGeo();
  const crescentGeo = makeCrescentGeo();

  // Hình chuông LatheGeometry mượt
  const bellPts = [
    new THREE.Vector2(0.01, 0.11),
    new THREE.Vector2(0.055, 0.09),
    new THREE.Vector2(0.075, 0.02),
    new THREE.Vector2(0.105, -0.07),
    new THREE.Vector2(0.125, -0.095),
    new THREE.Vector2(0.11, -0.105),
  ];
  const bellGeo = track(new THREE.LatheGeometry(bellPts, 20));

  // Gậy người chăn chiên
  const crookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, -0.13, 0),
    new THREE.Vector3(-0.02, 0.06, 0),
    new THREE.Vector3(0.01, 0.12, 0),
    new THREE.Vector3(0.065, 0.11, 0),
    new THREE.Vector3(0.08, 0.055, 0),
  ]);
  const crookGeo = track(new THREE.TubeGeometry(crookCurve, 22, 0.018, 8, false));

  // Cành ô-liu uốn mềm
  const oliveStemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.1, -0.09, 0),
    new THREE.Vector3(-0.02, -0.01, 0.01),
    new THREE.Vector3(0.09, 0.09, 0),
  ]);
  const oliveStemGeo = track(new THREE.TubeGeometry(oliveStemCurve, 14, 0.013, 6, false));
  const leafGeo = track(new THREE.SphereGeometry(0.044, 10, 8));
  leafGeo.scale(1.2, 0.45, 0.45);

  const giftBoxGeo = track(new THREE.BoxGeometry(0.18, 0.16, 0.18));
  const giftRibAGeo = track(new THREE.BoxGeometry(0.192, 0.172, 0.042));
  const giftRibBGeo = track(new THREE.BoxGeometry(0.042, 0.172, 0.192));
  const bowLoopGeo = track(new THREE.TorusGeometry(0.042, 0.014, 8, 16));

  const addLoop = (g: THREE_NS.Group, y: number) => {
    const loop = new THREE.Mesh(loopGeo, goldMat);
    loop.position.y = y;
    g.add(loop);
  };

  const buildGiftMesh = (boxMat: THREE_NS.Material, ribMat: THREE_NS.Material, scale = 1): THREE_NS.Group => {
    const g = new THREE.Group();
    const box = new THREE.Mesh(giftBoxGeo, boxMat);
    const r1 = new THREE.Mesh(giftRibAGeo, ribMat);
    const r2 = new THREE.Mesh(giftRibBGeo, ribMat);
    const bL = new THREE.Mesh(bowLoopGeo, ribMat);
    bL.position.set(-0.032, 0.095, 0);
    bL.rotation.set(0.25, 0.35, 0.45);
    const bR = new THREE.Mesh(bowLoopGeo, ribMat);
    bR.position.set(0.032, 0.095, 0);
    bR.rotation.set(0.25, -0.35, -0.45);
    g.add(box, r1, r2, bL, bR);
    g.scale.setScalar(scale);
    return g;
  };

  const buildReadyGift = (isLetterDay: boolean): THREE_NS.Group => {
    const g = buildGiftMesh(isLetterDay ? brightGoldMat : crimsonMat, isLetterDay ? crimsonMat : brightGoldMat, 0.96);
    addLoop(g, 0.135);
    return g;
  };

  const buildOrnament = (kind: OrnamentKey): THREE_NS.Group => {
    const g = new THREE.Group();

    switch (kind) {
      case "candle": {
        const base = new THREE.Mesh(track(new THREE.CylinderGeometry(0.088, 0.1, 0.032, 16)), crimsonMat);
        base.position.y = -0.1;
        const body = new THREE.Mesh(track(new THREE.CylinderGeometry(0.048, 0.052, 0.16, 16)), creamMat);
        body.position.y = -0.01;
        const flame = new THREE.Mesh(flameGeo, flameMat);
        flame.position.y = 0.11;
        g.add(base, body, flame);
        addLoop(g, 0.155);
        break;
      }

      case "evecandle": {
        const base = new THREE.Mesh(track(new THREE.CylinderGeometry(0.095, 0.11, 0.036, 16)), violetMat);
        base.position.y = -0.105;
        const rim = new THREE.Mesh(track(new THREE.TorusGeometry(0.092, 0.012, 8, 18)), goldMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = -0.088;
        const body = new THREE.Mesh(track(new THREE.CylinderGeometry(0.052, 0.056, 0.165, 16)), creamMat);
        body.position.y = -0.005;
        const flame = new THREE.Mesh(flameGeo, flameMat);
        flame.scale.setScalar(1.22);
        flame.position.y = 0.12;
        g.add(base, rim, body, flame);
        addLoop(g, 0.165);
        break;
      }

      case "star": {
        g.add(new THREE.Mesh(star5Geo, brightGoldMat));
        addLoop(g, 0.15);
        break;
      }

      case "bethlehem": {
        const star = new THREE.Mesh(bethlehemGeo, brightGoldMat);
        g.add(star);
        break;
      }

      case "dove": {
        const body = new THREE.Mesh(track(new THREE.SphereGeometry(0.082, 16, 14)), creamMat);
        body.scale.set(1.35, 0.85, 0.85);
        const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.048, 14, 12)), creamMat);
        head.position.set(0.085, 0.055, 0);
        const beak = new THREE.Mesh(track(new THREE.ConeGeometry(0.016, 0.042, 8)), goldMat);
        beak.rotation.z = -Math.PI / 2;
        beak.position.set(0.14, 0.05, 0);
        const wingGeo = track(new THREE.BoxGeometry(0.11, 0.018, 0.14));
        const wingL = new THREE.Mesh(wingGeo, creamMat);
        wingL.position.set(-0.01, 0.055, 0.075);
        wingL.rotation.set(0.45, 0.25, 0.35);
        const wingR = new THREE.Mesh(wingGeo, creamMat);
        wingR.position.set(-0.01, 0.055, -0.075);
        wingR.rotation.set(-0.45, -0.25, 0.35);
        const tail = new THREE.Mesh(track(new THREE.ConeGeometry(0.05, 0.09, 6)), creamMat);
        tail.rotation.z = Math.PI / 2.2;
        tail.position.set(-0.12, 0.01, 0);
        g.add(body, head, beak, wingL, wingR, tail);
        addLoop(g, 0.13);
        break;
      }

      case "angel": {
        const dress = new THREE.Mesh(track(new THREE.ConeGeometry(0.092, 0.18, 16)), goldMat);
        dress.position.y = -0.04;
        const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.048, 14, 12)), blushMat);
        head.position.y = 0.085;
        const halo = new THREE.Mesh(track(new THREE.TorusGeometry(0.045, 0.009, 8, 18)), brightGoldMat);
        halo.rotation.x = Math.PI / 2;
        halo.position.y = 0.142;
        const wingGeo = track(new THREE.SphereGeometry(0.075, 12, 10));
        wingGeo.scale(1.2, 0.55, 0.22);
        const wL = new THREE.Mesh(wingGeo, creamMat);
        wL.position.set(-0.09, 0.02, -0.025);
        wL.rotation.z = 0.35;
        const wR = new THREE.Mesh(wingGeo, creamMat);
        wR.position.set(0.09, 0.02, -0.025);
        wR.rotation.z = -0.35;
        g.add(dress, head, halo, wL, wR);
        addLoop(g, 0.165);
        break;
      }

      case "wreath": {
        const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.105, 0.036, 12, 24)), pineMat);
        g.add(ring);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const b = new THREE.Mesh(dotGeo, i % 2 === 0 ? crimsonMat : brightGoldMat);
          b.position.set(Math.cos(a) * 0.105, Math.sin(a) * 0.105, 0.032);
          g.add(b);
        }
        const bowL = new THREE.Mesh(bowLoopGeo, crimsonMat);
        bowL.position.set(-0.032, 0.11, 0.025);
        bowL.rotation.z = 0.4;
        const bowR = new THREE.Mesh(bowLoopGeo, crimsonMat);
        bowR.position.set(0.032, 0.11, 0.025);
        bowR.rotation.z = -0.4;
        g.add(bowL, bowR);
        addLoop(g, 0.16);
        break;
      }

      case "lantern": {
        const core = new THREE.Mesh(track(new THREE.CylinderGeometry(0.068, 0.068, 0.15, 10)), flameMat);
        const top = new THREE.Mesh(track(new THREE.ConeGeometry(0.098, 0.075, 10)), crimsonMat);
        top.position.y = 0.105;
        const bot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.088, 0.096, 0.034, 10)), crimsonMat);
        bot.position.y = -0.09;
        const postGeo = track(new THREE.CylinderGeometry(0.008, 0.008, 0.155, 6));
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          const p = new THREE.Mesh(postGeo, goldMat);
          p.position.set(Math.cos(a) * 0.074, 0, Math.sin(a) * 0.074);
          g.add(p);
        }
        g.add(core, top, bot);
        addLoop(g, 0.16);
        break;
      }

      case "bell": {
        const bell = new THREE.Mesh(bellGeo, brightGoldMat);
        const clapper = new THREE.Mesh(track(new THREE.SphereGeometry(0.034, 12, 10)), goldMat);
        clapper.position.y = -0.105;
        g.add(bell, clapper);
        addLoop(g, 0.135);
        break;
      }

      case "manger": {
        const legGeo = track(new THREE.BoxGeometry(0.024, 0.15, 0.024));
        for (const z of [-0.05, 0.05]) {
          const l1 = new THREE.Mesh(legGeo, woodMat);
          l1.position.set(0, -0.06, z);
          l1.rotation.z = 0.55;
          const l2 = new THREE.Mesh(legGeo, woodMat);
          l2.position.set(0, -0.06, z);
          l2.rotation.z = -0.55;
          g.add(l1, l2);
        }
        const hay = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.04, 0.12)), goldMat);
        hay.position.y = -0.02;
        const baby = new THREE.Mesh(track(new THREE.SphereGeometry(0.044, 12, 10)), creamMat);
        baby.scale.set(1.25, 0.85, 0.9);
        baby.position.y = 0.015;
        const star = new THREE.Mesh(miniStarGeo, brightGoldMat);
        star.position.y = 0.115;
        g.add(hay, baby, star);
        addLoop(g, 0.165);
        break;
      }

      case "heart": {
        const heart = new THREE.Mesh(heartGeo, crimsonMat);
        const star = new THREE.Mesh(miniStarGeo, brightGoldMat);
        star.position.set(0, 0.01, 0.048);
        g.add(heart, star);
        addLoop(g, 0.145);
        break;
      }

      case "crown": {
        const band = new THREE.Mesh(track(new THREE.CylinderGeometry(0.105, 0.095, 0.042, 16)), crimsonMat);
        band.position.y = -0.065;
        const rim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.115, 0.102, 0.065, 16, 1, true)), brightGoldMat);
        rim.position.y = -0.015;
        const peakGeo = track(new THREE.ConeGeometry(0.032, 0.085, 6));
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          const pk = new THREE.Mesh(peakGeo, brightGoldMat);
          pk.position.set(Math.cos(a) * 0.092, 0.05, Math.sin(a) * 0.092);
          const gem = new THREE.Mesh(tinyDotGeo, creamMat);
          gem.position.set(Math.cos(a) * 0.092, 0.098, Math.sin(a) * 0.092);
          g.add(pk, gem);
        }
        g.add(band, rim);
        addLoop(g, 0.14);
        break;
      }

      case "snowflake": {
        const armGeo = track(new THREE.CylinderGeometry(0.012, 0.012, 0.25, 6));
        for (let i = 0; i < 3; i++) {
          const arm = new THREE.Mesh(armGeo, snowIceMat);
          arm.rotation.z = (i * Math.PI) / 3;
          g.add(arm);
        }
        const gem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.042, 0)), brightGoldMat);
        g.add(gem);
        addLoop(g, 0.15);
        break;
      }

      case "pine": {
        const trk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.032, 0.065, 8)), woodMat);
        trk.position.y = -0.1;
        const t1 = new THREE.Mesh(track(new THREE.ConeGeometry(0.11, 0.13, 10)), pineMat);
        t1.position.y = -0.02;
        const t2 = new THREE.Mesh(track(new THREE.ConeGeometry(0.082, 0.11, 10)), pineMat);
        t2.position.y = 0.06;
        const top = new THREE.Mesh(miniStarGeo, brightGoldMat);
        top.position.y = 0.13;
        const d1 = new THREE.Mesh(tinyDotGeo, crimsonMat);
        d1.position.set(-0.055, -0.03, 0.068);
        const d2 = new THREE.Mesh(tinyDotGeo, brightGoldMat);
        d2.position.set(0.05, 0.02, 0.055);
        g.add(trk, t1, t2, top, d1, d2);
        addLoop(g, 0.17);
        break;
      }

      case "scroll": {
        const paper = new THREE.Mesh(track(new THREE.BoxGeometry(0.145, 0.165, 0.032)), creamMat);
        const rollGeo = track(new THREE.CylinderGeometry(0.024, 0.024, 0.185, 12));
        rollGeo.rotateZ(Math.PI / 2);
        const rTop = new THREE.Mesh(rollGeo, goldMat);
        rTop.position.y = 0.088;
        const rBot = new THREE.Mesh(rollGeo, goldMat);
        rBot.position.y = -0.088;
        const seal = new THREE.Mesh(dotGeo, crimsonMat);
        seal.position.set(0, 0, 0.02);
        g.add(paper, rTop, rBot, seal);
        addLoop(g, 0.13);
        break;
      }

      case "cocoa": {
        const mug = new THREE.Mesh(track(new THREE.CylinderGeometry(0.082, 0.072, 0.145, 16)), crimsonMat);
        mug.position.y = -0.015;
        const handle = new THREE.Mesh(track(new THREE.TorusGeometry(0.046, 0.014, 8, 14, Math.PI)), goldMat);
        handle.rotation.z = -Math.PI / 2;
        handle.position.set(0.078, -0.015, 0);
        const cocoaTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.072, 0.072, 0.014, 14)), woodMat);
        cocoaTop.position.y = 0.055;
        const m1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.028, 10)), creamMat);
        m1.position.set(-0.024, 0.072, 0.012);
        const m2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.028, 10)), creamMat);
        m2.position.set(0.024, 0.072, -0.012);
        g.add(mug, handle, cocoaTop, m1, m2);
        addLoop(g, 0.13);
        break;
      }

      case "olive": {
        const stem = new THREE.Mesh(oliveStemGeo, woodMat);
        g.add(stem);
        const lSpecs: [number, number, number][] = [
          [-0.06, -0.02, 0.6],
          [0.01, -0.04, -0.5],
          [0.0, 0.04, 0.55],
          [0.06, 0.03, -0.45],
        ];
        for (const [lx, ly, rz] of lSpecs) {
          const lf = new THREE.Mesh(leafGeo, pineMat);
          lf.position.set(lx, ly, 0.015);
          lf.rotation.z = rz;
          g.add(lf);
        }
        const berry = new THREE.Mesh(dotGeo, brightGoldMat);
        berry.position.set(0.05, 0.08, 0.02);
        g.add(berry);
        addLoop(g, 0.145);
        break;
      }

      case "shepherd": {
        const staff = new THREE.Mesh(crookGeo, brightGoldMat);
        const star = new THREE.Mesh(miniStarGeo, creamMat);
        star.position.set(0.075, 0.01, 0);
        g.add(staff, star);
        addLoop(g, 0.155);
        break;
      }

      case "music": {
        const headGeo = track(new THREE.SphereGeometry(0.042, 12, 10));
        headGeo.scale(1.15, 0.85, 0.85);
        const h1 = new THREE.Mesh(headGeo, brightGoldMat);
        h1.position.set(-0.06, -0.075, 0);
        const h2 = new THREE.Mesh(headGeo, brightGoldMat);
        h2.position.set(0.055, -0.05, 0);
        const stemGeo = track(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8));
        const s1 = new THREE.Mesh(stemGeo, brightGoldMat);
        s1.position.set(-0.032, 0.005, 0);
        const s2 = new THREE.Mesh(stemGeo, brightGoldMat);
        s2.position.set(0.082, 0.03, 0);
        const beam = new THREE.Mesh(track(new THREE.BoxGeometry(0.135, 0.03, 0.022)), brightGoldMat);
        beam.position.set(0.025, 0.09, 0);
        beam.rotation.z = 0.22;
        g.add(h1, h2, s1, s2, beam);
        addLoop(g, 0.145);
        break;
      }

      case "chalet": {
        const wall = new THREE.Mesh(track(new THREE.BoxGeometry(0.155, 0.115, 0.13)), crimsonMat);
        wall.position.y = -0.055;
        const roof = new THREE.Mesh(track(new THREE.ConeGeometry(0.145, 0.11, 4)), creamMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 0.055;
        const win = new THREE.Mesh(track(new THREE.BoxGeometry(0.058, 0.055, 0.016)), flameMat);
        win.position.set(0, -0.05, 0.065);
        const chimney = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.065, 0.032)), woodMat);
        chimney.position.set(0.048, 0.072, -0.02);
        g.add(wall, roof, win, chimney);
        addLoop(g, 0.145);
        break;
      }

      case "moonstar": {
        const moon = new THREE.Mesh(crescentGeo, brightGoldMat);
        const star = new THREE.Mesh(miniStarGeo, creamMat);
        star.position.set(0.065, 0.03, 0.01);
        g.add(moon, star);
        addLoop(g, 0.155);
        break;
      }

      case "ribbon": {
        const l = new THREE.Mesh(bowLoopGeo, crimsonMat);
        l.position.set(-0.052, 0.02, 0);
        l.scale.set(1.25, 0.85, 0.7);
        const r = new THREE.Mesh(bowLoopGeo, crimsonMat);
        r.position.set(0.052, 0.02, 0);
        r.scale.set(1.25, 0.85, 0.7);
        const tailGeo = track(new THREE.BoxGeometry(0.036, 0.115, 0.016));
        const tL = new THREE.Mesh(tailGeo, crimsonMat);
        tL.position.set(-0.038, -0.065, 0);
        tL.rotation.z = -0.28;
        const tR = new THREE.Mesh(tailGeo, crimsonMat);
        tR.position.set(0.038, -0.065, 0);
        tR.rotation.z = 0.28;
        const knot = new THREE.Mesh(track(new THREE.SphereGeometry(0.035, 12, 10)), brightGoldMat);
        knot.position.y = 0.02;
        g.add(l, r, tL, tR, knot);
        addLoop(g, 0.115);
        break;
      }

      case "gift": {
        const gift = buildGiftMesh(crimsonMat, brightGoldMat, 0.98);
        g.add(gift);
        addLoop(g, 0.135);
        break;
      }

      case "catstar": {
        // Mèo Niks đội nón Noel 3D siêu dễ thương!
        const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.095, 16, 14)), catInkMat);
        head.scale.set(1.06, 0.94, 0.92);
        head.position.y = -0.02;
        const earGeo = track(new THREE.ConeGeometry(0.036, 0.068, 4));
        const eL = new THREE.Mesh(earGeo, catInkMat);
        eL.position.set(-0.064, 0.065, 0);
        eL.rotation.z = 0.28;
        const eR = new THREE.Mesh(earGeo, catInkMat);
        eR.position.set(0.064, 0.065, 0);
        eR.rotation.z = -0.28;
        const eyeL = new THREE.Mesh(tinyDotGeo, creamMat);
        eyeL.position.set(-0.036, -0.005, 0.082);
        const eyeR = new THREE.Mesh(tinyDotGeo, creamMat);
        eyeR.position.set(0.036, -0.005, 0.082);
        const nose = new THREE.Mesh(tinyDotGeo, blushMat);
        nose.scale.setScalar(0.8);
        nose.position.set(0, -0.028, 0.088);
        const brim = new THREE.Mesh(track(new THREE.TorusGeometry(0.072, 0.02, 8, 16)), creamMat);
        brim.rotation.x = Math.PI / 2;
        brim.position.y = 0.058;
        const hat = new THREE.Mesh(track(new THREE.ConeGeometry(0.072, 0.115, 12)), crimsonMat);
        hat.position.set(0.015, 0.115, 0);
        hat.rotation.z = -0.25;
        const pom = new THREE.Mesh(dotGeo, creamMat);
        pom.position.set(0.05, 0.165, 0);
        g.add(head, eL, eR, eyeL, eyeR, nose, brim, hat, pom);
        addLoop(g, 0.175);
        break;
      }

      case "gingerbread": {
        const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.056, 14, 12)), gingerMat);
        head.position.y = 0.075;
        const torso = new THREE.Mesh(track(new THREE.BoxGeometry(0.095, 0.105, 0.04)), gingerMat);
        torso.position.y = -0.015;
        const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.036, 0.034)), gingerMat);
        arm.position.y = 0.015;
        const legGeo = track(new THREE.BoxGeometry(0.038, 0.075, 0.034));
        const legL = new THREE.Mesh(legGeo, gingerMat);
        legL.position.set(-0.032, -0.09, 0);
        legL.rotation.z = -0.16;
        const legR = new THREE.Mesh(legGeo, gingerMat);
        legR.position.set(0.032, -0.09, 0);
        legR.rotation.z = 0.16;
        const eyeL = new THREE.Mesh(tinyDotGeo, creamMat);
        eyeL.scale.setScalar(0.65);
        eyeL.position.set(-0.02, 0.085, 0.05);
        const eyeR = new THREE.Mesh(tinyDotGeo, creamMat);
        eyeR.scale.setScalar(0.65);
        eyeR.position.set(0.02, 0.085, 0.05);
        const btn1 = new THREE.Mesh(tinyDotGeo, crimsonMat);
        btn1.scale.setScalar(0.75);
        btn1.position.set(0, 0.005, 0.024);
        const btn2 = new THREE.Mesh(tinyDotGeo, pineMat);
        btn2.scale.setScalar(0.75);
        btn2.position.set(0, -0.035, 0.024);
        g.add(head, torso, arm, legL, legR, eyeL, eyeR, btn1, btn2);
        addLoop(g, 0.155);
        break;
      }
    }

    return g;
  };

  return { buildOrnament, buildReadyGift };
}
