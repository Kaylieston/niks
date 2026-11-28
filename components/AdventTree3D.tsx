"use client";
/**
 * Cây thông Giáng sinh 3D cao cấp bằng Three.js (tải lười khi mở Lịch Mùa Vọng, tối ưu 120Hz OLED iPhone 16 Pro):
 * - 8 tầng tán thông điêu khắc phủ tuyết, chuỗi 96 hạt ngọc trai vàng & ruy-băng nhung đỏ quấn quanh cây
 * - 36 quả châu pha lê đa sắc (InstancedMesh), 8 cây kẹo gậy sọc đỏ-trắng, 6 nơ nhung đỏ, 7 hộp quà & 2 đèn lồng chân cây
 * - 120 bóng đèn cổ tích 5 màu lấp lánh, 150 bông tuyết + vòng xoắn bụi sao vàng bay lên đỉnh Ngôi Sao Bê-lem
 * - 25 quả châu Mùa Vọng tương tác (chạm mở câu Kinh Thánh, raycast có che khuất tán thông, vuốt xoay 360° không chặn cuộn dọc).
 */
import React, { useEffect, useRef, useState } from "react";
import { advent3DPositions, treeRadiusAtY } from "@/lib/advent-3d";
import { isDayUnlocked } from "@/lib/advent-logic";
import { useI18n } from "@/lib/i18n";

export function AdventTree3D({
  currentDay,
  openedSet,
  glowDays,
  paused = false,
  onSelectDay,
  footer,
  fallback,
}: {
  currentDay: number;
  openedSet: Set<number>;
  glowDays: Set<number>;
  paused?: boolean;
  onSelectDay: (day: number) => void;
  footer?: React.ReactNode;
  fallback: React.ReactNode;
}) {
  const { tr } = useI18n();
  const mountRef = useRef<HTMLDivElement>(null);
  const [useFallback, setUseFallback] = useState(false);
  const [ready, setReady] = useState(false);

  const onSelectRef = useRef(onSelectDay);
  onSelectRef.current = onSelectDay;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const stateRef = useRef({ currentDay, openedSet, glowDays });
  stateRef.current = { currentDay, openedSet, glowDays };
  const syncVisualsRef = useRef<(() => void) | null>(null);
  const syncLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    syncVisualsRef.current?.();
  }, [currentDay, openedSet, glowDays]);

  useEffect(() => {
    syncLoopRef.current?.();
  }, [paused]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setUseFallback(true);
      return;
    }

    let cancelled = false;
    let cleanup: (() => void) | undefined;

    import("three")
      .then((THREE) => {
        if (cancelled) return;
        const container = mountRef.current;
        if (!container) return;

        let renderer: InstanceType<typeof THREE.WebGLRenderer>;
        try {
          renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: "high-performance",
          });
        } catch {
          setUseFallback(true);
          return;
        }

        const w = Math.max(260, container.clientWidth || 340);
        const h = Math.max(280, container.clientHeight || 312);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.24;
        renderer.domElement.className = "advent-3d-canvas";
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        container.innerHTML = "";
        container.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(39, w / h, 0.1, 30);
        camera.position.set(0, 0.22, 6.25);
        camera.lookAt(0, 0.1, 0);

        const disposables: { dispose: () => void }[] = [];
        const track = <T extends { dispose: () => void }>(obj: T): T => {
          disposables.push(obj);
          return obj;
        };

        // Procedural radial glow sprite textures (100% offline)
        const makeGlowTexture = (inner: string, mid: string, outer: string, cross = false) => {
          const c = document.createElement("canvas");
          c.width = 128;
          c.height = 128;
          const g = c.getContext("2d");
          if (g) {
            const grad = g.createRadialGradient(64, 64, 2, 64, 64, 60);
            grad.addColorStop(0, inner);
            grad.addColorStop(0.32, mid);
            grad.addColorStop(1, outer);
            g.fillStyle = grad;
            g.fillRect(0, 0, 128, 128);
            if (cross) {
              // Tia sáng chữ thập lấp lánh cho Ngôi Sao Bê-lem
              g.save();
              g.translate(64, 64);
              for (const rot of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
                g.save();
                g.rotate(rot);
                const len = rot === 0 || rot === Math.PI / 2 ? 60 : 38;
                const rg = g.createLinearGradient(-len, 0, len, 0);
                rg.addColorStop(0, "rgba(255,244,196,0)");
                rg.addColorStop(0.5, "rgba(255,250,224,0.85)");
                rg.addColorStop(1, "rgba(255,244,196,0)");
                g.fillStyle = rg;
                g.fillRect(-len, -2, len * 2, 4);
                g.restore();
              }
              g.restore();
            }
          }
          return track(new THREE.CanvasTexture(c));
        };

        // Texture sọc chéo đỏ-trắng cho kẹo gậy Giáng Sinh
        const makeCandyStripeTexture = () => {
          const c = document.createElement("canvas");
          c.width = 64;
          c.height = 64;
          const g = c.getContext("2d");
          if (g) {
            g.fillStyle = "#FFFBF4";
            g.fillRect(0, 0, 64, 64);
            g.fillStyle = "#D62839";
            for (let i = -64; i < 128; i += 16) {
              g.beginPath();
              g.moveTo(i, 0);
              g.lineTo(i + 8, 0);
              g.lineTo(i + 72, 64);
              g.lineTo(i + 64, 64);
              g.closePath();
              g.fill();
            }
          }
          const tex = track(new THREE.CanvasTexture(c));
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(3, 1);
          return tex;
        };

        const goldGlowTex = makeGlowTexture("rgba(255,252,226,1)", "rgba(255,218,118,0.62)", "rgba(255,210,90,0)");
        const rubyGlowTex = makeGlowTexture("rgba(255,228,236,1)", "rgba(245,76,106,0.62)", "rgba(230,46,78,0)");
        const blueGlowTex = makeGlowTexture("rgba(226,246,255,1)", "rgba(74,178,255,0.62)", "rgba(56,144,240,0)");
        const mintGlowTex = makeGlowTexture("rgba(224,255,246,1)", "rgba(62,224,186,0.6)", "rgba(38,196,158,0)");
        const roseGlowTex = makeGlowTexture("rgba(255,232,248,1)", "rgba(232,126,238,0.58)", "rgba(196,90,224,0)");
        const snowTex = makeGlowTexture("rgba(255,255,255,0.96)", "rgba(236,246,255,0.48)", "rgba(255,255,255,0)");
        const starCrossTex = makeGlowTexture("rgba(255,254,235,1)", "rgba(255,228,136,0.48)", "rgba(255,224,120,0)", true);
        const candyTex = makeCandyStripeTexture();

        // Hệ thống ánh sáng ấm áp + phản xạ ngọc bích cho màn hình OLED
        scene.add(new THREE.HemisphereLight(0xdff2ff, 0x16382c, 1.05));
        const keyLight = new THREE.DirectionalLight(0xfff5dc, 1.45);
        keyLight.position.set(3.4, 4.8, 4.4);
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0x9bd6ff, 0.75);
        rimLight.position.set(-3.6, 2.2, -3.2);
        scene.add(rimLight);

        const hearthLight = new THREE.PointLight(0xffcb66, 2.3, 10);
        hearthLight.position.set(-1.5, -1.05, 2.9);
        scene.add(hearthLight);

        const rightWarmLight = new THREE.PointLight(0xff8fa3, 1.1, 8);
        rightWarmLight.position.set(2.2, -0.4, 2.3);
        scene.add(rightWarmLight);

        const starLight = new THREE.PointLight(0xffe699, 0.55, 8.5);
        starLight.position.set(0, 1.95, 0.65);
        scene.add(starLight);

        const treeGroup = new THREE.Group();
        scene.add(treeGroup);

        // Đồi tuyết pha lê lấp lánh dưới chân cây + viền sáng vàng nhẹ
        const snowBaseGeo = track(new THREE.SphereGeometry(1.88, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.48));
        snowBaseGeo.scale(1, 0.21, 1);
        const snowBaseMat = track(new THREE.MeshStandardMaterial({
          color: 0xf6f1e7,
          roughness: 0.65,
          metalness: 0.08,
          emissive: 0x1c2e28,
        }));
        const snowBase = new THREE.Mesh(snowBaseGeo, snowBaseMat);
        snowBase.position.y = -1.8;
        treeGroup.add(snowBase);

        const magicRingGeo = track(new THREE.RingGeometry(1.52, 1.66, 48));
        const magicRingMat = track(new THREE.MeshBasicMaterial({
          color: 0xffe699,
          transparent: true,
          opacity: 0.34,
          side: THREE.DoubleSide,
        }));
        const magicRing = new THREE.Mesh(magicRingGeo, magicRingMat);
        magicRing.rotation.x = -Math.PI / 2;
        magicRing.position.y = -1.49;
        treeGroup.add(magicRing);

        // Thân cây gỗ ấm
        const trunkGeo = track(new THREE.CylinderGeometry(0.18, 0.26, 0.66, 14));
        const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x623a22, roughness: 0.88 }));
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = -1.42;
        treeGroup.add(trunk);

        // 7 hộp quà rực rỡ kèm ruy-băng & nơ nhỏ trên nắp
        const giftSpecs = [
          { x: -0.78, z: 0.74, w: 0.36, h: 0.28, d: 0.36, col: 0xd62839, rib: 0xffe699, rot: 0.28 },
          { x: 0.72, z: 0.68, w: 0.32, h: 0.24, d: 0.3, col: 0x2a9d8f, rib: 0xfff5dc, rot: -0.35 },
          { x: -0.22, z: 0.96, w: 0.26, h: 0.2, d: 0.26, col: 0x4ea8de, rib: 0xffe699, rot: 0.5 },
          { x: 0.26, z: 0.94, w: 0.24, h: 0.18, d: 0.24, col: 0xff6b9d, rib: 0xfff7e6, rot: -0.2 },
          { x: -0.84, z: -0.58, w: 0.32, h: 0.24, d: 0.3, col: 0xf4cb78, rib: 0xc9283e, rot: 0.7 },
          { x: 0.14, z: -0.92, w: 0.34, h: 0.26, d: 0.32, col: 0x9b5de5, rib: 0xffe699, rot: 0.45 },
          { x: 0.86, z: -0.46, w: 0.28, h: 0.22, d: 0.28, col: 0xfff5e4, rib: 0x245646, rot: -0.6 },
        ];
        const giftBowGeo = track(new THREE.TorusGeometry(0.045, 0.015, 8, 14));
        for (const g of giftSpecs) {
          const box = new THREE.Mesh(
            track(new THREE.BoxGeometry(g.w, g.h, g.d)),
            track(new THREE.MeshStandardMaterial({ color: g.col, roughness: 0.38, metalness: 0.18 })),
          );
          box.position.set(g.x, -1.52 + g.h / 2, g.z);
          box.rotation.y = g.rot;
          const ribMat = track(new THREE.MeshStandardMaterial({ color: g.rib, roughness: 0.25, metalness: 0.55 }));
          const rib1 = new THREE.Mesh(track(new THREE.BoxGeometry(g.w + 0.016, g.h + 0.016, 0.05)), ribMat);
          const rib2 = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, g.h + 0.016, g.d + 0.016)), ribMat);
          const bowL = new THREE.Mesh(giftBowGeo, ribMat);
          bowL.position.set(-0.032, g.h / 2 + 0.025, 0);
          bowL.rotation.set(0.3, 0.4, 0.5);
          const bowR = new THREE.Mesh(giftBowGeo, ribMat);
          bowR.position.set(0.032, g.h / 2 + 0.025, 0);
          bowR.rotation.set(0.3, -0.4, -0.5);
          box.add(rib1, rib2, bowL, bowR);
          treeGroup.add(box);
        }

        // 2 đèn lồng vàng cổ tích toả ấm ở hai bên chân cây
        const lanternFrameMat = track(new THREE.MeshStandardMaterial({ color: 0x8f2030, roughness: 0.4, metalness: 0.45 }));
        const lanternCoreMat = track(new THREE.MeshBasicMaterial({ color: 0xfff3b8 }));
        const lanternPositions = [
          { x: -1.16, z: 0.22 },
          { x: 1.12, z: 0.26 },
        ];
        for (const lp of lanternPositions) {
          const lg = new THREE.Group();
          lg.position.set(lp.x, -1.42, lp.z);
          const core = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.075, 0.17, 10)), lanternCoreMat);
          const topCap = new THREE.Mesh(track(new THREE.ConeGeometry(0.115, 0.09, 10)), lanternFrameMat);
          topCap.position.y = 0.125;
          const botCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.1, 0.11, 0.04, 10)), lanternFrameMat);
          botCap.position.y = -0.1;
          const halo = new THREE.Sprite(
            track(new THREE.SpriteMaterial({
              map: goldGlowTex,
              blending: THREE.AdditiveBlending,
              transparent: true,
              depthWrite: false,
              opacity: 0.72,
            })),
          );
          halo.scale.set(0.62, 0.62, 1);
          lg.add(core, topCap, botCap, halo);
          treeGroup.add(lg);
        }

        // 8 tầng tán thông điêu khắc sâu, phủ tuyết ở viền lá xanh lục bảo
        const tierConfigs = [
          { y: -1.14, h: 0.72, rBot: 1.5, rTop: 0.72, lobes: 14, col: 0x0b382b },
          { y: -0.76, h: 0.7, rBot: 1.34, rTop: 0.62, lobes: 13, col: 0x0f4434 },
          { y: -0.38, h: 0.68, rBot: 1.16, rTop: 0.52, lobes: 12, col: 0x134f3d },
          { y: -0.02, h: 0.64, rBot: 0.98, rTop: 0.42, lobes: 11, col: 0x185b46 },
          { y: 0.34, h: 0.6, rBot: 0.8, rTop: 0.32, lobes: 10, col: 0x1e6851 },
          { y: 0.68, h: 0.56, rBot: 0.62, rTop: 0.22, lobes: 9, col: 0x24745b },
          { y: 1.0, h: 0.52, rBot: 0.44, rTop: 0.12, lobes: 8, col: 0x2c8266 },
          { y: 1.32, h: 0.48, rBot: 0.26, rTop: 0.02, lobes: 6, col: 0x349172 },
        ];
        const snowTipColor = new THREE.Color(0xf2f9f7);
        const pineMat = track(new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.68,
          metalness: 0.06,
          flatShading: true,
        }));
        const pineMeshes: InstanceType<typeof THREE.Mesh>[] = [];

        tierConfigs.forEach((t, ti) => {
          const geo = track(new THREE.CylinderGeometry(t.rTop, t.rBot, t.h, 42, 5));
          const pos = geo.attributes.position;
          const colors = new Float32Array(pos.count * 3);
          const baseCol = new THREE.Color(t.col);
          const tmpCol = new THREE.Color();

          for (let i = 0; i < pos.count; i++) {
            const vx = pos.getX(i);
            const vy = pos.getY(i);
            const vz = pos.getZ(i);
            const angle = Math.atan2(vz, vx);
            const normalizedY = (vy + t.h / 2) / t.h;
            const lobeWave = Math.sin(angle * t.lobes + ti * 1.15);
            const subWave = Math.cos(angle * t.lobes * 2 - ti * 0.7) * 0.3;
            const edgeFactor = Math.pow(1 - normalizedY, 1.15);
            const rScale = 1 + (lobeWave * 0.1 + subWave * 0.04) * edgeFactor;
            const droop = edgeFactor * -0.058 * (0.55 + 0.45 * lobeWave);
            pos.setXYZ(i, vx * rScale, vy + droop, vz * rScale);

            const snowMix = Math.max(0, edgeFactor * 0.56 * Math.max(0, lobeWave * 0.62 + 0.38));
            tmpCol.copy(baseCol).lerp(snowTipColor, snowMix);
            colors[i * 3] = tmpCol.r;
            colors[i * 3 + 1] = tmpCol.g;
            colors[i * 3 + 2] = tmpCol.b;
          }
          geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
          geo.computeVertexNormals();

          const mesh = new THREE.Mesh(geo, pineMat);
          mesh.position.y = t.y;
          treeGroup.add(mesh);
          pineMeshes.push(mesh);
        });

        // 1) Ruy-băng nhung đỏ lấp lánh quấn xoắn ốc mềm mại quanh cây
        const crimsonPts: InstanceType<typeof THREE.Vector3>[] = [];
        for (let i = 0; i <= 120; i++) {
          const p = i / 120;
          const y = -1.32 + p * 2.74;
          const r = treeRadiusAtY(y) + 0.055;
          const a = p * Math.PI * 2 * 4.2;
          crimsonPts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
        }
        const crimsonGeo = track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(crimsonPts), 140, 0.028, 7, false));
        const crimsonMat = track(new THREE.MeshPhysicalMaterial({
          color: 0xd62839,
          emissive: 0x5c0e18,
          emissiveIntensity: 0.45,
          roughness: 0.28,
          metalness: 0.25,
          clearcoat: 0.7,
        }));
        treeGroup.add(new THREE.Mesh(crimsonGeo, crimsonMat));

        // 2) Chuỗi 96 hạt ngọc trai vàng champagne rủ võng kiểu cổ điển (InstancedMesh -> 1 draw call!)
        const beadCount = 96;
        const beadGeo = track(new THREE.SphereGeometry(0.032, 10, 8));
        const beadMat = track(new THREE.MeshStandardMaterial({
          color: 0xffdf85,
          emissive: 0x704d0e,
          emissiveIntensity: 0.42,
          roughness: 0.18,
          metalness: 0.88,
        }));
        const beadInst = track(new THREE.InstancedMesh(beadGeo, beadMat, beadCount));
        const dummy = new THREE.Object3D();
        for (let i = 0; i < beadCount; i++) {
          const p = i / (beadCount - 1);
          const sag = Math.sin(p * Math.PI * 16) * 0.045;
          const y = -1.28 + p * 2.68 - Math.abs(sag);
          const r = treeRadiusAtY(y) + 0.085;
          const a = p * Math.PI * 2 * 4.6 + Math.PI;
          dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
          const sc = 0.82 + (i % 3 === 0 ? 0.35 : 0);
          dummy.scale.setScalar(sc);
          dummy.updateMatrix();
          beadInst.setMatrixAt(i, dummy.matrix);
        }
        beadInst.instanceMatrix.needsUpdate = true;
        treeGroup.add(beadInst);

        // 3) 36 quả châu pha lê đa sắc trang trí (InstancedMesh clearcoat -> 1 draw call!)
        const microCount = 36;
        const microGeo = track(new THREE.SphereGeometry(0.068, 16, 12));
        const microMat = track(new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          roughness: 0.14,
          metalness: 0.42,
          clearcoat: 1.0,
          clearcoatRoughness: 0.1,
        }));
        const microInst = track(new THREE.InstancedMesh(microGeo, microMat, microCount));
        const microPalette = [0xf2385a, 0x3fa7f5, 0x2ec4b6, 0xffd166, 0xff7597, 0xb07cff];
        const tmpMicroCol = new THREE.Color();
        for (let i = 0; i < microCount; i++) {
          const p = (i + 0.5) / microCount;
          const y = -1.26 + p * 2.52;
          const r = treeRadiusAtY(y) + 0.075;
          const a = i * 1.92 + 0.85;
          dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
          dummy.scale.setScalar(0.85 + (i % 4) * 0.1);
          dummy.updateMatrix();
          microInst.setMatrixAt(i, dummy.matrix);
          tmpMicroCol.setHex(microPalette[i % microPalette.length]);
          microInst.setColorAt(i, tmpMicroCol);
        }
        microInst.instanceMatrix.needsUpdate = true;
        if (microInst.instanceColor) microInst.instanceColor.needsUpdate = true;
        treeGroup.add(microInst);

        // 4) 8 cây kẹo gậy Giáng Sinh sọc đỏ-trắng treo quanh tán cây
        const caneCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, -0.14, 0),
          new THREE.Vector3(0, 0.05, 0),
          new THREE.Vector3(0.03, 0.11, 0),
          new THREE.Vector3(0.08, 0.1, 0),
          new THREE.Vector3(0.1, 0.05, 0),
        ]);
        const caneGeo = track(new THREE.TubeGeometry(caneCurve, 22, 0.022, 8, false));
        const caneMat = track(new THREE.MeshStandardMaterial({ map: candyTex, roughness: 0.25, metalness: 0.08 }));
        for (let i = 0; i < 8; i++) {
          const p = (i + 0.5) / 8;
          const y = -1.08 + p * 2.05;
          const r = treeRadiusAtY(y) + 0.1;
          const a = i * 2.15 + 0.35;
          const cane = new THREE.Mesh(caneGeo, caneMat);
          cane.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
          cane.lookAt(0, y, 0);
          cane.rotateY(Math.PI);
          cane.rotateZ((i % 2 === 0 ? 1 : -1) * 0.28);
          treeGroup.add(cane);
        }

        // 5) 6 chiếc nơ nhung đỏ điểm vàng nổi bật quanh cây
        const bowLoopGeo = track(new THREE.TorusGeometry(0.068, 0.022, 8, 16));
        const bowKnotGeo = track(new THREE.SphereGeometry(0.032, 10, 8));
        const bowMat = track(new THREE.MeshStandardMaterial({
          color: 0xe63946,
          emissive: 0x4f0c14,
          roughness: 0.35,
          metalness: 0.2,
        }));
        const bowGoldMat = track(new THREE.MeshStandardMaterial({ color: 0xffe699, metalness: 0.85, roughness: 0.2 }));
        for (let i = 0; i < 6; i++) {
          const p = (i + 0.6) / 6.5;
          const y = -1.0 + p * 1.95;
          const r = treeRadiusAtY(y) + 0.1;
          const a = i * 2.6 + 1.2;
          const bow = new THREE.Group();
          bow.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
          bow.lookAt(0, y, 0);
          bow.rotateY(Math.PI);
          const l = new THREE.Mesh(bowLoopGeo, bowMat);
          l.position.x = -0.055;
          l.scale.set(1.1, 0.72, 0.6);
          const ri = new THREE.Mesh(bowLoopGeo, bowMat);
          ri.position.x = 0.055;
          ri.scale.set(1.1, 0.72, 0.6);
          const knot = new THREE.Mesh(bowKnotGeo, bowGoldMat);
          bow.add(l, ri, knot);
          treeGroup.add(bow);
        }

        // 6) 120 bóng đèn cổ tích 5 màu ngọc (vàng, ruby, sapphire, ngọc bích, hồng tím)
        const lightTextures = [goldGlowTex, rubyGlowTex, blueGlowTex, goldGlowTex, mintGlowTex, roseGlowTex];
        const fairySprites: { sprite: InstanceType<typeof THREE.Sprite>; phase: number; base: number }[] = [];
        for (let i = 0; i < 120; i++) {
          const p = (i + 0.5) / 120;
          const y = -1.34 + p * 2.8;
          const r = treeRadiusAtY(y) + 0.095 + (i % 3) * 0.015;
          const a = p * Math.PI * 2 * 7.8 + (i % 2) * 0.4;
          const tex = lightTextures[i % lightTextures.length];
          const mat = track(new THREE.SpriteMaterial({
            map: tex,
            blending: THREE.AdditiveBlending,
            transparent: true,
            depthWrite: false,
            opacity: 0.9,
          }));
          const sp = new THREE.Sprite(mat);
          sp.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
          const base = i % 3 === 0 ? 0.24 : 0.19;
          sp.scale.set(base, base, 1);
          treeGroup.add(sp);
          fairySprites.push({ sprite: sp, phase: i * 0.52, base });
        }

        // Hình học Ngôi Sao 5 cánh & 8 cánh điêu khắc nổi
        const makeStarGeo = (points: number, outerR: number, innerR: number, depth: number) => {
          const shape = new THREE.Shape();
          for (let i = 0; i < points * 2; i++) {
            const rad = i % 2 === 0 ? outerR : innerR;
            const ang = (i * Math.PI) / points - Math.PI / 2;
            const sx = Math.cos(ang) * rad;
            const sy = Math.sin(ang) * rad;
            if (i === 0) shape.moveTo(sx, sy);
            else shape.lineTo(sx, sy);
          }
          shape.closePath();
          const geo = new THREE.ExtrudeGeometry(shape, {
            depth,
            bevelEnabled: true,
            bevelThickness: depth * 0.35,
            bevelSize: depth * 0.26,
            bevelSegments: 2,
          });
          geo.center();
          return track(geo);
        };

        const bigStarGeo = makeStarGeo(8, 0.31, 0.125, 0.065);
        const miniStarGeo = makeStarGeo(5, 0.12, 0.055, 0.032);
        const sphereOrnGeo = track(new THREE.SphereGeometry(0.115, 22, 18));
        const diamondOrnGeo = track(new THREE.OctahedronGeometry(0.125, 0));
        const capGeo = track(new THREE.CylinderGeometry(0.036, 0.04, 0.05, 10));
        const capMat = track(new THREE.MeshStandardMaterial({ color: 0xffe08a, metalness: 0.9, roughness: 0.16 }));
        const hitGeo = track(new THREE.SphereGeometry(0.24, 10, 8));
        const hitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
        const beaconGeo = track(new THREE.SphereGeometry(0.068, 12, 10));
        const lockedGeo = track(new THREE.SphereGeometry(0.034, 8, 8));

        // 25 vị trí quả châu Mùa Vọng tương tác + Ngôi Sao Bê-lem ngày 25
        const slots = advent3DPositions();
        const hitMeshes: InstanceType<typeof THREE.Mesh>[] = [];
        type SlotNode = {
          day: number;
          ornMesh: InstanceType<typeof THREE.Mesh>;
          ornMat: InstanceType<typeof THREE.MeshPhysicalMaterial>;
          capMesh?: InstanceType<typeof THREE.Mesh>;
          beaconMesh: InstanceType<typeof THREE.Mesh>;
          lockedMesh: InstanceType<typeof THREE.Mesh>;
          glowSprite: InstanceType<typeof THREE.Sprite>;
          beaconHalo: InstanceType<typeof THREE.Sprite>;
          isTopper: boolean;
        };
        const slotNodes: SlotNode[] = [];

        const starCrossHaloMat = track(new THREE.SpriteMaterial({
          map: starCrossTex,
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
          opacity: 0.25,
        }));
        const starCrossHalo = new THREE.Sprite(starCrossHaloMat);
        starCrossHalo.position.set(0, 1.78, 0);
        starCrossHalo.scale.set(1.6, 1.6, 1);
        treeGroup.add(starCrossHalo);

        for (const s of slots) {
          const isTopper = s.day === 25;
          const group = new THREE.Group();
          group.position.set(s.x, s.y, s.z);
          treeGroup.add(group);

          const hit = new THREE.Mesh(hitGeo, hitMat);
          hit.userData = { day: s.day };
          if (isTopper) hit.scale.setScalar(1.45);
          group.add(hit);
          hitMeshes.push(hit);

          const ornGeo = isTopper
            ? bigStarGeo
            : s.shape === "star"
              ? miniStarGeo
              : s.shape === "diamond"
                ? diamondOrnGeo
                : sphereOrnGeo;
          const ornMat = track(new THREE.MeshPhysicalMaterial({
            color: s.color,
            emissive: s.emissive,
            emissiveIntensity: isTopper ? 0.85 : 0.45,
            roughness: isTopper ? 0.12 : 0.14,
            metalness: isTopper ? 0.88 : 0.48,
            clearcoat: 1.0,
            clearcoatRoughness: 0.08,
          }));
          const ornMesh = new THREE.Mesh(ornGeo, ornMat);
          group.add(ornMesh);

          let capMesh: InstanceType<typeof THREE.Mesh> | undefined;
          if (!isTopper) {
            capMesh = new THREE.Mesh(capGeo, capMat);
            capMesh.position.y = 0.12;
            group.add(capMesh);
          }

          const beaconMesh = new THREE.Mesh(
            beaconGeo,
            track(new THREE.MeshStandardMaterial({
              color: 0xffe699,
              emissive: 0xffc845,
              emissiveIntensity: 1.0,
              roughness: 0.18,
            })),
          );
          group.add(beaconMesh);

          const lockedMesh = new THREE.Mesh(
            lockedGeo,
            track(new THREE.MeshStandardMaterial({
              color: 0xe6f0ec,
              emissive: 0x5c7c72,
              emissiveIntensity: 0.28,
              transparent: true,
              opacity: 0.56,
            })),
          );
          group.add(lockedMesh);

          const glowSprite = new THREE.Sprite(
            track(new THREE.SpriteMaterial({
              map: goldGlowTex,
              blending: THREE.AdditiveBlending,
              transparent: true,
              depthWrite: false,
              opacity: 0.88,
            })),
          );
          glowSprite.scale.set(isTopper ? 1.1 : 0.56, isTopper ? 1.1 : 0.56, 1);
          group.add(glowSprite);

          const beaconHalo = new THREE.Sprite(
            track(new THREE.SpriteMaterial({
              map: goldGlowTex,
              blending: THREE.AdditiveBlending,
              transparent: true,
              depthWrite: false,
              opacity: 0.72,
            })),
          );
          beaconHalo.scale.set(isTopper ? 0.72 : 0.42, isTopper ? 0.72 : 0.42, 1);
          group.add(beaconHalo);

          slotNodes.push({ day: s.day, ornMesh, ornMat, capMesh, beaconMesh, lockedMesh, glowSprite, beaconHalo, isTopper });
        }

        const syncVisuals = () => {
          const { currentDay: curDay, openedSet: opened, glowDays: glows } = stateRef.current;
          const starOpened = opened.has(25);
          starLight.intensity = starOpened ? 3.1 : 0.55;
          starCrossHaloMat.opacity = starOpened ? 0.94 : isDayUnlocked(25, curDay) ? 0.42 : 0.14;

          for (const n of slotNodes) {
            const isOpen = opened.has(n.day);
            const unlocked = isDayUnlocked(n.day, curDay);
            n.ornMesh.visible = isOpen || n.isTopper;
            if (n.isTopper) {
              n.ornMat.emissiveIntensity = isOpen ? 1.25 : unlocked ? 0.5 : 0.16;
              n.ornMat.opacity = isOpen ? 1 : unlocked ? 0.88 : 0.45;
              n.ornMat.transparent = !isOpen;
            }
            if (n.capMesh) n.capMesh.visible = isOpen;
            n.beaconMesh.visible = !isOpen && unlocked && !n.isTopper;
            n.beaconHalo.visible = !isOpen && unlocked;
            n.lockedMesh.visible = !isOpen && !unlocked && !n.isTopper;
            n.glowSprite.visible = isOpen && (glows.has(n.day) || n.isTopper);
          }
        };
        syncVisualsRef.current = syncVisuals;
        syncVisuals();

        // 150 bông tuyết rơi mềm + 52 hạt bụi sao vàng xoắn bay lên đỉnh cây
        const snowCount = 150;
        const snowPos = new Float32Array(snowCount * 3);
        const snowSpeeds = new Float32Array(snowCount);
        for (let i = 0; i < snowCount; i++) {
          snowPos[i * 3] = (Math.random() - 0.5) * 6.8;
          snowPos[i * 3 + 1] = (Math.random() - 0.5) * 4.8;
          snowPos[i * 3 + 2] = (Math.random() - 0.5) * 5.0;
          snowSpeeds[i] = 0.004 + Math.random() * 0.008;
        }
        const snowGeo = track(new THREE.BufferGeometry());
        snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
        const snowMat = track(new THREE.PointsMaterial({
          map: snowTex,
          color: 0xfffbf4,
          size: 0.14,
          transparent: true,
          opacity: 0.86,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }));
        scene.add(new THREE.Points(snowGeo, snowMat));

        const dustCount = 52;
        const dustPos = new Float32Array(dustCount * 3);
        const dustPhase = new Float32Array(dustCount);
        for (let i = 0; i < dustCount; i++) {
          dustPhase[i] = i / dustCount;
        }
        const dustGeo = track(new THREE.BufferGeometry());
        dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
        const dustMat = track(new THREE.PointsMaterial({
          map: goldGlowTex,
          color: 0xffe699,
          size: 0.16,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }));
        const updateDust = (t: number) => {
          const arr = dustGeo.attributes.position.array as Float32Array;
          for (let i = 0; i < dustCount; i++) {
            const p = (dustPhase[i] + t * 0.045) % 1;
            const y = -1.45 + p * 3.35;
            const r = treeRadiusAtY(y) + 0.32 + Math.sin(p * Math.PI) * 0.16;
            const a = p * Math.PI * 6 + i * 0.5;
            arr[i * 3] = Math.cos(a) * r;
            arr[i * 3 + 1] = y;
            arr[i * 3 + 2] = Math.sin(a) * r;
          }
          dustGeo.attributes.position.needsUpdate = true;
        };
        updateDust(0);
        treeGroup.add(new THREE.Points(dustGeo, dustMat));

        // Kéo xoay 360° theo trục X (giữ mượt cuộn dọc pan-y iOS) + raycast có che khuất tán thông
        const raycaster = new THREE.Raycaster();
        const pointer = new THREE.Vector2();
        const rayTargets: InstanceType<typeof THREE.Object3D>[] = [...hitMeshes, ...pineMeshes];
        let activePointerId: number | null = null;
        let axis: "none" | "x" | "y" = "none";
        let startX = 0;
        let startY = 0;
        let lastX = 0;
        let moved = 0;
        let velocity = 0;

        const releaseCapture = (id: number) => {
          try {
            if (renderer.domElement.hasPointerCapture?.(id)) {
              renderer.domElement.releasePointerCapture(id);
            }
          } catch {}
        };

        const onPointerDown = (e: PointerEvent) => {
          if (activePointerId !== null) return;
          activePointerId = e.pointerId;
          axis = "none";
          startX = e.clientX;
          startY = e.clientY;
          lastX = e.clientX;
          moved = 0;
        };

        const onPointerMove = (e: PointerEvent) => {
          if (e.pointerId !== activePointerId) return;
          const dxTotal = e.clientX - startX;
          const dyTotal = e.clientY - startY;
          moved = Math.max(moved, Math.hypot(dxTotal, dyTotal));

          if (axis === "none" && moved > 8) {
            axis = Math.abs(dxTotal) >= Math.abs(dyTotal) ? "x" : "y";
            if (axis === "x") {
              velocity = 0;
              try { renderer.domElement.setPointerCapture?.(e.pointerId); } catch {}
            }
          }
          if (axis !== "x") return;

          const dx = e.clientX - lastX;
          lastX = e.clientX;
          treeGroup.rotation.y += dx * 0.011;
          velocity = Math.max(-8, Math.min(8, dx * 0.55));
        };

        const onPointerUp = (e: PointerEvent) => {
          if (e.pointerId !== activePointerId) return;
          const wasTap = moved <= 9 && axis !== "y";
          activePointerId = null;
          axis = "none";
          releaseCapture(e.pointerId);

          if (wasTap) {
            const rect = renderer.domElement.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) return;
            pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
            raycaster.setFromCamera(pointer, camera);
            const hits = raycaster.intersectObjects(rayTargets, false);
            if (hits.length > 0) {
              const day = hits[0].object.userData?.day;
              if (typeof day === "number") onSelectRef.current(day);
            }
          }
        };

        const onPointerCancel = (e: PointerEvent) => {
          if (e.pointerId !== activePointerId) return;
          activePointerId = null;
          axis = "none";
          velocity = 0;
          releaseCapture(e.pointerId);
        };

        const dom = renderer.domElement;
        dom.addEventListener("pointerdown", onPointerDown);
        dom.addEventListener("pointermove", onPointerMove);
        dom.addEventListener("pointerup", onPointerUp);
        dom.addEventListener("pointercancel", onPointerCancel);

        const onResize = () => {
          const nw = Math.max(260, container.clientWidth || 340);
          const nh = Math.max(280, container.clientHeight || 312);
          camera.aspect = nw / nh;
          camera.updateProjectionMatrix();
          renderer.setSize(nw, nh, false);
          if (pausedRef.current) renderer.render(scene, camera);
        };
        const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
        ro?.observe(container);

        let rafId = 0;
        let disposed = false;
        let tSec = 0;
        let lastTs = performance.now();

        const stopLoop = () => {
          if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
          }
        };

        const renderFrame = (ts: number) => {
          rafId = 0;
          if (disposed || document.visibilityState === "hidden" || pausedRef.current) return;

          const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
          lastTs = ts;
          tSec += dt;

          if (axis !== "x") {
            treeGroup.rotation.y += (velocity + 0.24) * dt;
            velocity *= Math.pow(0.015, dt);
            if (Math.abs(velocity) < 0.005) velocity = 0;
          }

          // Nhấp nháy 120 bóng đèn đa sắc
          for (let i = 0; i < fairySprites.length; i++) {
            const f = fairySprites[i];
            const pulse = 0.68 + 0.42 * Math.sin(tSec * 2.4 + f.phase);
            f.sprite.scale.set(f.base * pulse, f.base * pulse, 1);
          }

          // Xoay nhẹ Ngôi Sao Bê-lem & nhấp nháy đèn chờ mở
          for (const n of slotNodes) {
            if (n.isTopper) {
              n.ornMesh.rotation.y = tSec * 0.95;
              const sPulse = 1 + 0.1 * Math.sin(tSec * 2.6);
              starCrossHalo.scale.set(1.6 * sPulse, 1.6 * sPulse, 1);
            } else if (n.beaconHalo.visible) {
              const bPulse = 0.84 + 0.28 * Math.sin(tSec * 3.1 + n.day);
              n.beaconHalo.scale.set(0.42 * bPulse, 0.42 * bPulse, 1);
            }
          }

          // Bụi sao vàng xoắn lên đỉnh cây
          updateDust(tSec);

          // Tuyết rơi 3D mượt (chuẩn hoá theo dt)
          const posArr = snowGeo.attributes.position.array as Float32Array;
          for (let i = 0; i < snowCount; i++) {
            posArr[i * 3 + 1] -= snowSpeeds[i] * (dt * 60);
            posArr[i * 3] += Math.sin(tSec * 0.8 + i) * 0.11 * dt;
            if (posArr[i * 3 + 1] < -2.35) {
              posArr[i * 3 + 1] = 2.35;
            }
          }
          snowGeo.attributes.position.needsUpdate = true;

          renderer.render(scene, camera);
          rafId = requestAnimationFrame(renderFrame);
        };

        const syncLoop = () => {
          if (disposed) return;
          if (document.visibilityState === "hidden" || pausedRef.current) {
            stopLoop();
          } else if (!rafId) {
            lastTs = performance.now();
            rafId = requestAnimationFrame(renderFrame);
          }
        };
        syncLoopRef.current = syncLoop;
        document.addEventListener("visibilitychange", syncLoop);

        const teardown = (forceLose: boolean) => {
          if (disposed) return;
          disposed = true;
          stopLoop();
          ro?.disconnect();
          document.removeEventListener("visibilitychange", syncLoop);
          dom.removeEventListener("pointerdown", onPointerDown);
          dom.removeEventListener("pointermove", onPointerMove);
          dom.removeEventListener("pointerup", onPointerUp);
          dom.removeEventListener("pointercancel", onPointerCancel);
          dom.removeEventListener("webglcontextlost", onContextLost);
          disposables.forEach((d) => { try { d.dispose(); } catch {} });
          renderer.dispose();
          if (forceLose) {
            try { renderer.forceContextLoss(); } catch {}
          }
          if (dom.parentNode === container) container.removeChild(dom);
          syncVisualsRef.current = null;
          syncLoopRef.current = null;
        };

        const onContextLost = (e: Event) => {
          e.preventDefault();
          teardown(false);
          setUseFallback(true);
        };
        dom.addEventListener("webglcontextlost", onContextLost);

        renderer.render(scene, camera);
        setReady(true);
        syncLoop();

        cleanup = () => teardown(true);
      })
      .catch(() => {
        if (!cancelled) setUseFallback(true);
      });

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, []);

  if (useFallback) return <>{fallback}</>;

  return (
    <div className="advent-tree-stage is-3d">
      <div className="advent-3d-wrap">
        <div
          ref={mountRef}
          role="img"
          className={`advent-3d-mount ${ready ? "is-ready" : ""}`}
          aria-label={tr("Cây thông Mùa Vọng 3D — vuốt ngang để xoay, chạm quả châu để mở", "Interactive 3D Advent Tree — drag to spin, tap ornaments to open")}
        />
        {!ready && <div className="advent-3d-loading">{tr("Đang thắp đèn cây thông 3D…", "Lighting your 3D tree…")}</div>}
      </div>
      <div className="advent-3d-hint" aria-hidden="true">
        {tr("✦ Vuốt ngang để xoay 360° · Chạm quả châu để mở ✦", "✦ Drag to spin 360° · Tap ornaments to open ✦")}
      </div>
      {footer}
    </div>
  );
}
