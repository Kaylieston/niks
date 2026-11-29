"use client";
/**
 * Cây thông Giáng sinh 3D cao cấp bằng Three.js (tối ưu cho iPhone 16 Pro OLED 120Hz):
 * Áp dụng kỹ thuật từ threejsresources.com (/guides/grass, /guides/materials, /guides/shadows, /guides/raycaster):
 * - ~460 nhánh lá thông 3D điêu khắc bằng InstancedMesh (1 draw call) kèm pine-needle normalMap & phủ tuyết đầu lá
 * - Bản đồ phản chiếu PMREM procedural cho độ bóng pha lê thực thụ + đổ bóng mềm PCFSoftShadowMap
 * - 25 quả châu Mùa Vọng là tâm điểm nổi bật nhất: bọc viền vàng kim (bezel ring), gắn huy hiệu số ngày 1–24 phát sáng,
 *   nhấp nháy chờ mở, toả hào quang vàng routine & phóng to nhẹ khi chạm/di chuột.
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
        renderer.toneMappingExposure = 1.2;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.domElement.className = "advent-3d-canvas";
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        container.innerHTML = "";
        container.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(39, w / h, 0.1, 30);
        camera.position.set(0, 0.24, 6.45);
        camera.lookAt(0, 0.08, 0);

        const disposables: { dispose: () => void }[] = [];
        const track = <T extends { dispose: () => void }>(obj: T): T => {
          disposables.push(obj);
          return obj;
        };

        // Bản đồ phản chiếu môi trường ấm áp bằng PMREMGenerator (không cần tải file HDRI)
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envScene = new THREE.Scene();
        envScene.background = new THREE.Color(0x0b1f1a);
        const envCards: { pos: [number, number, number]; scale: [number, number, number]; col: number }[] = [
          { pos: [4, 4, 4], scale: [4, 4, 0.2], col: 0xffe8b0 },
          { pos: [-4, 2.5, 3], scale: [3.5, 3.5, 0.2], col: 0xaad8ff },
          { pos: [0, 6, -2], scale: [6, 2, 0.2], col: 0xfff5dc },
          { pos: [0, -3, 3], scale: [5, 2, 0.2], col: 0xffb870 },
          { pos: [3, 0, -4], scale: [3, 4, 0.2], col: 0xff758f },
        ];
        const envGeo = new THREE.BoxGeometry(1, 1, 1);
        const envMats: InstanceType<typeof THREE.MeshBasicMaterial>[] = [];
        for (const ec of envCards) {
          const em = new THREE.MeshBasicMaterial({ color: ec.col });
          envMats.push(em);
          const m = new THREE.Mesh(envGeo, em);
          m.position.set(...ec.pos);
          m.scale.set(...ec.scale);
          m.lookAt(0, 0, 0);
          envScene.add(m);
        }
        const envRT = track(pmrem.fromScene(envScene, 0.04));
        scene.environment = envRT.texture;
        envGeo.dispose();
        envMats.forEach((m) => m.dispose());
        pmrem.dispose();

        // Texture hào quang tròn / tia chữ thập procedural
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
              g.save();
              g.translate(64, 64);
              for (const rot of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
                g.save();
                g.rotate(rot);
                const len = rot === 0 || rot === Math.PI / 2 ? 60 : 40;
                const rg = g.createLinearGradient(-len, 0, len, 0);
                rg.addColorStop(0, "rgba(255,244,196,0)");
                rg.addColorStop(0.5, "rgba(255,252,232,0.92)");
                rg.addColorStop(1, "rgba(255,244,196,0)");
                g.fillStyle = rg;
                g.fillRect(-len, -2.2, len * 2, 4.4);
                g.restore();
              }
              g.restore();
            }
          }
          return track(new THREE.CanvasTexture(c));
        };

        // Texture nhánh lá kim thông (albedo lông chim + viền tuyết nhẹ + normalMap gân lá kim)
        const makePineFrondTextures = () => {
          const wTex = 128;
          const hTex = 192;
          const colorCanvas = document.createElement("canvas");
          colorCanvas.width = wTex;
          colorCanvas.height = hTex;
          const cg = colorCanvas.getContext("2d");

          const bumpCanvas = document.createElement("canvas");
          bumpCanvas.width = wTex;
          bumpCanvas.height = hTex;
          const bg = bumpCanvas.getContext("2d");

          if (cg && bg) {
            cg.clearRect(0, 0, wTex, hTex);
            bg.fillStyle = "rgb(128,128,255)";
            bg.fillRect(0, 0, wTex, hTex);

            // Cành gỗ mảnh ở trục giữa
            cg.strokeStyle = "#3B281B";
            cg.lineWidth = 4;
            cg.beginPath();
            cg.moveTo(wTex / 2, hTex - 6);
            cg.lineTo(wTex / 2, 16);
            cg.stroke();

            // 54 đôi lá kim thông toả ra hai bên (càng lên đỉnh càng nhỏ và có ánh tuyết)
            for (let row = 0; row < 54; row++) {
              const t = row / 53; // 0 = gốc cành, 1 = ngọn lá
              const y = hTex - 10 - t * (hTex - 24);
              const spread = (1 - Math.pow(t, 1.35) * 0.85) * 52 + 8;
              const lift = 14 + t * 8;

              for (const side of [-1, 1]) {
                const x2 = wTex / 2 + side * spread;
                const y2 = y - lift;
                const grad = cg.createLinearGradient(wTex / 2, y, x2, y2);
                grad.addColorStop(0, "#103D2E");
                grad.addColorStop(0.58, "#236F54");
                grad.addColorStop(0.86, t > 0.42 ? "#94C8B6" : "#358A6A");
                grad.addColorStop(1, t > 0.35 ? "#F2FAF7" : "#4CA583");

                cg.strokeStyle = grad;
                cg.lineWidth = 3.2 - t * 1.1;
                cg.lineCap = "round";
                cg.beginPath();
                cg.moveTo(wTex / 2, y);
                cg.quadraticCurveTo(wTex / 2 + side * spread * 0.55, y - lift * 0.25, x2, y2);
                cg.stroke();

                // Normal map đơn giản hoá theo hướng lá kim để ánh sáng bắt gân nổi bật
                bg.strokeStyle = side < 0 ? "rgb(92,158,245)" : "rgb(168,158,245)";
                bg.lineWidth = 3.2;
                bg.lineCap = "round";
                bg.beginPath();
                bg.moveTo(wTex / 2, y);
                bg.lineTo(x2, y2);
                bg.stroke();
              }
            }
          }
          const map = track(new THREE.CanvasTexture(colorCanvas));
          map.colorSpace = THREE.SRGBColorSpace;
          const normalMap = track(new THREE.CanvasTexture(bumpCanvas));
          return { map, normalMap };
        };

        // Texture sọc chéo đỏ-trắng cho kẹo gậy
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
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(3, 1);
          return tex;
        };

        // Huy hiệu số ngày (1–24) sắc nét gắn ngay trước mỗi quả châu Mùa Vọng
        const makeDayBadgeTexture = (day: number, state: "opened" | "ready" | "locked") => {
          const c = document.createElement("canvas");
          c.width = 96;
          c.height = 96;
          const g = c.getContext("2d");
          if (g) {
            const cx = 48;
            const cy = 48;
            // Viền sáng ngoài
            const outerBg = state === "ready" ? "#FFE699" : state === "opened" ? "#F7D488" : "rgba(220,235,230,0.45)";
            const fillBg = state === "ready" ? "#B82D40" : state === "opened" ? "#FFFBF2" : "rgba(18,45,38,0.82)";
            const ink = state === "ready" ? "#FFE699" : state === "opened" ? "#7C1C2A" : "#C7DFD7";

            g.beginPath();
            g.arc(cx, cy, 40, 0, Math.PI * 2);
            g.fillStyle = outerBg;
            g.fill();

            g.beginPath();
            g.arc(cx, cy, 34, 0, Math.PI * 2);
            g.fillStyle = fillBg;
            g.fill();

            g.fillStyle = ink;
            g.font = "800 38px Quicksand, -apple-system, BlinkMacSystemFont, sans-serif";
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.fillText(String(day), cx, cy + 2);
          }
          const tex = track(new THREE.CanvasTexture(c));
          tex.colorSpace = THREE.SRGBColorSpace;
          return tex;
        };

        const { map: frondMap, normalMap: frondNormal } = makePineFrondTextures();
        const goldGlowTex = makeGlowTexture("rgba(255,252,226,1)", "rgba(255,218,118,0.65)", "rgba(255,210,90,0)");
        const rubyGlowTex = makeGlowTexture("rgba(255,228,236,1)", "rgba(245,76,106,0.58)", "rgba(230,46,78,0)");
        const blueGlowTex = makeGlowTexture("rgba(226,246,255,1)", "rgba(74,178,255,0.58)", "rgba(56,144,240,0)");
        const mintGlowTex = makeGlowTexture("rgba(224,255,246,1)", "rgba(62,224,186,0.55)", "rgba(38,196,158,0)");
        const snowTex = makeGlowTexture("rgba(255,255,255,0.96)", "rgba(236,246,255,0.48)", "rgba(255,255,255,0)");
        const starCrossTex = makeGlowTexture("rgba(255,254,235,1)", "rgba(255,228,136,0.52)", "rgba(255,224,120,0)", true);
        const candyTex = makeCandyStripeTexture();

        // Ánh sáng 3 điểm + đổ bóng mềm (theo /guides/lighting & /guides/shadows)
        scene.add(new THREE.HemisphereLight(0xd9f0ff, 0x133328, 0.95));

        const keyLight = new THREE.DirectionalLight(0xfff4d8, 1.5);
        keyLight.position.set(3.2, 5.2, 4.2);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(512, 512);
        keyLight.shadow.camera.near = 1;
        keyLight.shadow.camera.far = 14;
        keyLight.shadow.camera.left = -2.8;
        keyLight.shadow.camera.right = 2.8;
        keyLight.shadow.camera.top = 3.2;
        keyLight.shadow.camera.bottom = -2.6;
        keyLight.shadow.bias = -0.001;
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0x9bd6ff, 0.85);
        rimLight.position.set(-3.6, 2.4, -3.2);
        scene.add(rimLight);

        const hearthLight = new THREE.PointLight(0xffcb66, 2.1, 9.5);
        hearthLight.position.set(-1.5, -1.0, 3.0);
        scene.add(hearthLight);

        const starLight = new THREE.PointLight(0xffe699, 0.65, 8.5);
        starLight.position.set(0, 1.98, 0.65);
        scene.add(starLight);

        const treeGroup = new THREE.Group();
        scene.add(treeGroup);

        // Đồi tuyết nhận bóng mềm + viền ánh vàng tinh tế
        const snowBaseGeo = track(new THREE.SphereGeometry(1.92, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.48));
        snowBaseGeo.scale(1, 0.21, 1);
        const snowBaseMat = track(new THREE.MeshStandardMaterial({
          color: 0xf4efe5,
          roughness: 0.7,
          metalness: 0.04,
          emissive: 0x13241f,
        }));
        const snowBase = new THREE.Mesh(snowBaseGeo, snowBaseMat);
        snowBase.position.y = -1.8;
        snowBase.receiveShadow = true;
        treeGroup.add(snowBase);

        const magicRing = new THREE.Mesh(
          track(new THREE.RingGeometry(1.56, 1.66, 48)),
          track(new THREE.MeshBasicMaterial({ color: 0xffe699, transparent: true, opacity: 0.3, side: THREE.DoubleSide })),
        );
        magicRing.rotation.x = -Math.PI / 2;
        magicRing.position.y = -1.49;
        treeGroup.add(magicRing);

        // Thân cây gỗ sần ấm
        const trunk = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.16, 0.27, 0.72, 14)),
          track(new THREE.MeshStandardMaterial({ color: 0x5c361e, roughness: 0.9 })),
        );
        trunk.position.y = -1.42;
        trunk.castShadow = true;
        trunk.receiveShadow = true;
        treeGroup.add(trunk);

        // 7 hộp quà nhỏ gọn dưới gốc cây (có đổ bóng xuống tuyết)
        const giftSpecs = [
          { x: -0.82, z: 0.76, w: 0.34, h: 0.26, d: 0.34, col: 0xb82d40, rib: 0xffe699, rot: 0.28 },
          { x: 0.76, z: 0.7, w: 0.3, h: 0.22, d: 0.28, col: 0x246b5c, rib: 0xfff5dc, rot: -0.35 },
          { x: -0.24, z: 0.98, w: 0.25, h: 0.19, d: 0.25, col: 0x3b78a8, rib: 0xffe699, rot: 0.5 },
          { x: 0.28, z: 0.95, w: 0.23, h: 0.17, d: 0.23, col: 0xd96b87, rib: 0xfff7e6, rot: -0.2 },
          { x: -0.86, z: -0.58, w: 0.3, h: 0.22, d: 0.28, col: 0xe5b55c, rib: 0xa8283b, rot: 0.7 },
          { x: 0.14, z: -0.94, w: 0.32, h: 0.24, d: 0.3, col: 0x7b5ea7, rib: 0xffe699, rot: 0.45 },
          { x: 0.88, z: -0.46, w: 0.26, h: 0.2, d: 0.26, col: 0xfff4e0, rib: 0x1f4f40, rot: -0.6 },
        ];
        const giftBowGeo = track(new THREE.TorusGeometry(0.042, 0.014, 8, 14));
        for (const g of giftSpecs) {
          const box = new THREE.Mesh(
            track(new THREE.BoxGeometry(g.w, g.h, g.d)),
            track(new THREE.MeshStandardMaterial({ color: g.col, roughness: 0.42, metalness: 0.15 })),
          );
          box.position.set(g.x, -1.52 + g.h / 2, g.z);
          box.rotation.y = g.rot;
          box.castShadow = true;
          box.receiveShadow = true;
          const ribMat = track(new THREE.MeshStandardMaterial({ color: g.rib, roughness: 0.25, metalness: 0.55 }));
          const rib1 = new THREE.Mesh(track(new THREE.BoxGeometry(g.w + 0.015, g.h + 0.015, 0.048)), ribMat);
          const rib2 = new THREE.Mesh(track(new THREE.BoxGeometry(0.048, g.h + 0.015, g.d + 0.015)), ribMat);
          const bowL = new THREE.Mesh(giftBowGeo, ribMat);
          bowL.position.set(-0.03, g.h / 2 + 0.022, 0);
          bowL.rotation.set(0.3, 0.4, 0.5);
          const bowR = new THREE.Mesh(giftBowGeo, ribMat);
          bowR.position.set(0.03, g.h / 2 + 0.022, 0);
          bowR.rotation.set(0.3, -0.4, -0.5);
          box.add(rib1, rib2, bowL, bowR);
          treeGroup.add(box);
        }

        // 2 đèn lồng vàng cổ tích toả ấm hai bên chân cây
        const lanternFrameMat = track(new THREE.MeshStandardMaterial({ color: 0x8a2030, roughness: 0.4, metalness: 0.45 }));
        const lanternCoreMat = track(new THREE.MeshBasicMaterial({ color: 0xfff3b8 }));
        for (const lp of [{ x: -1.18, z: 0.24 }, { x: 1.15, z: 0.28 }]) {
          const lg = new THREE.Group();
          lg.position.set(lp.x, -1.42, lp.z);
          const core = new THREE.Mesh(track(new THREE.CylinderGeometry(0.072, 0.072, 0.16, 10)), lanternCoreMat);
          const topCap = new THREE.Mesh(track(new THREE.ConeGeometry(0.11, 0.085, 10)), lanternFrameMat);
          topCap.position.y = 0.12;
          const botCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.095, 0.105, 0.038, 10)), lanternFrameMat);
          botCap.position.y = -0.095;
          const halo = new THREE.Sprite(
            track(new THREE.SpriteMaterial({
              map: goldGlowTex,
              blending: THREE.AdditiveBlending,
              transparent: true,
              depthWrite: false,
              opacity: 0.65,
            })),
          );
          halo.scale.set(0.58, 0.58, 1);
          lg.add(core, topCap, botCap, halo);
          treeGroup.add(lg);
        }

        /* ===== CÂY THÔNG CHI TIẾT CAO: LÕI BÓNG TỐI + ~460 NHÁNH LÁ KIM 3D (INSTANCED MESH) ===== */
        // Lõi thông xanh sẫm bên trong giúp tán cây đặc mượt và chặn raycast xuyên qua mặt sau
        const coreGeo = track(new THREE.ConeGeometry(1.18, 2.95, 24, 6));
        const coreMat = track(new THREE.MeshStandardMaterial({
          color: 0x07231a,
          roughness: 0.92,
          metalness: 0.02,
        }));
        const coreMesh = new THREE.Mesh(coreGeo, coreMat);
        coreMesh.position.y = 0.1;
        coreMesh.castShadow = true;
        coreMesh.receiveShadow = true;
        treeGroup.add(coreMesh);
        const pineMeshes: InstanceType<typeof THREE.Mesh>[] = [coreMesh];

        // Hình học 1 nhánh lá thông cong nhẹ theo chiều dài (gắn texture lá kim + normalMap)
        const frondGeo = track(new THREE.PlaneGeometry(0.52, 0.72, 2, 4));
        const fPos = frondGeo.attributes.position;
        for (let i = 0; i < fPos.count; i++) {
          const fx = fPos.getX(i);
          const fy = fPos.getY(i); // -0.36 (gốc) -> +0.36 (ngọn)
          const t = (fy + 0.36) / 0.72; // 0..1
          // Cong võng tự nhiên ra ngoài & hơi khum chữ V dọc gân lá
          const archZ = Math.sin(t * Math.PI) * 0.1 - Math.abs(fx) * 0.22;
          fPos.setZ(i, archZ);
        }
        frondGeo.translate(0, 0.34, 0); // Đặt tâm xoay ở gốc cành!
        frondGeo.computeVertexNormals();

        const frondMat = track(new THREE.MeshStandardMaterial({
          map: frondMap,
          normalMap: frondNormal,
          normalScale: new THREE.Vector2(1.2, 1.2),
          alphaTest: 0.28,
          side: THREE.DoubleSide,
          roughness: 0.76,
          metalness: 0.04,
        }));

        // Sinh 16 vòng tán thông với tổng cộng ~460 nhánh lá kim mọc đan xen tự nhiên (1 draw call!)
        type FrondPlacement = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; sx: number; sy: number; col: number };
        const placements: FrondPlacement[] = [];
        const frondPalette = [0x154d3a, 0x1d624a, 0x267458, 0x2f8566, 0x3b9474];
        const rings = 17;
        for (let rIdx = 0; rIdx < rings; rIdx++) {
          const p = rIdx / (rings - 1); // 0 (đáy) -> 1 (gần đỉnh)
          const y = -1.36 + p * 2.86;
          const baseRad = treeRadiusAtY(y) * 0.78;
          const countInRing = Math.max(8, Math.round(38 * (1 - p * 0.76)));
          for (let j = 0; j < countInRing; j++) {
            const jitter = ((rIdx * 13 + j * 7) % 11) / 11 - 0.5;
            const angle = (j / countInRing) * Math.PI * 2 + rIdx * 0.43 + jitter * 0.18;
            const innerShift = (j % 2 === 0 ? 0.04 : -0.1) * (1 - p * 0.5);
            const rad = Math.max(0.05, baseRad + innerShift);
            const sx = (1.18 - p * 0.68) * (0.88 + ((j * 5 + rIdx) % 5) * 0.06);
            const sy = (1.15 - p * 0.66) * (0.9 + ((j * 3 + rIdx) % 4) * 0.05);
            // Cành dưới rủ ngang hơn (pitch lớn), cành trên vươn chéo lên đỉnh
            const pitch = 1.22 - p * 0.58 + jitter * 0.14;
            const roll = jitter * 0.25;
            const colIdx = Math.min(frondPalette.length - 1, Math.floor(p * 3.4 + (j % 2)));
            placements.push({
              x: Math.cos(angle) * rad,
              y: y + jitter * 0.05,
              z: Math.sin(angle) * rad,
              yaw: Math.atan2(Math.cos(angle), Math.sin(angle)),
              pitch,
              roll,
              sx,
              sy,
              col: frondPalette[colIdx],
            });
          }
        }

        const frondInst = track(new THREE.InstancedMesh(frondGeo, frondMat, placements.length));
        frondInst.castShadow = true;
        frondInst.receiveShadow = true;
        const dummy = new THREE.Object3D();
        const tmpCol = new THREE.Color();
        placements.forEach((fp, idx) => {
          dummy.position.set(fp.x, fp.y, fp.z);
          dummy.rotation.set(0, 0, 0);
          dummy.rotateY(fp.yaw);
          dummy.rotateX(fp.pitch);
          dummy.rotateZ(fp.roll);
          dummy.scale.set(fp.sx, fp.sy, fp.sx);
          dummy.updateMatrix();
          frondInst.setMatrixAt(idx, dummy.matrix);
          tmpCol.setHex(fp.col);
          frondInst.setColorAt(idx, tmpCol);
        });
        frondInst.instanceMatrix.needsUpdate = true;
        if (frondInst.instanceColor) frondInst.instanceColor.needsUpdate = true;
        treeGroup.add(frondInst);

        /* ===== TRANG TRÍ NỀN TINH TẾ (NẰM SÂU TRONG TÁN ĐỂ KHÔNG TRANH VỚI 25 QUẢ CHÂU MÙA VỌNG) ===== */
        // 1) Dây ruy-băng nhung đỏ mảnh quấn sát tán lá
        const crimsonPts: InstanceType<typeof THREE.Vector3>[] = [];
        for (let i = 0; i <= 110; i++) {
          const p = i / 110;
          const y = -1.32 + p * 2.72;
          const r = treeRadiusAtY(y) + 0.03;
          const a = p * Math.PI * 2 * 4.0;
          crimsonPts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
        }
        const crimsonGeo = track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(crimsonPts), 120, 0.02, 6, false));
        const crimsonMat = track(new THREE.MeshStandardMaterial({
          color: 0xb82438,
          emissive: 0x3b0810,
          emissiveIntensity: 0.35,
          roughness: 0.36,
          metalness: 0.2,
        }));
        treeGroup.add(new THREE.Mesh(crimsonGeo, crimsonMat));

        // 2) Chuỗi 90 hạt ngọc trai vàng mảnh rủ võng cổ điển (1 draw call)
        const beadCount = 90;
        const beadGeo = track(new THREE.SphereGeometry(0.024, 8, 8));
        const beadMat = track(new THREE.MeshStandardMaterial({
          color: 0xf7d57e,
          emissive: 0x5c3e0b,
          emissiveIntensity: 0.35,
          roughness: 0.2,
          metalness: 0.9,
        }));
        const beadInst = track(new THREE.InstancedMesh(beadGeo, beadMat, beadCount));
        for (let i = 0; i < beadCount; i++) {
          const p = i / (beadCount - 1);
          const sag = Math.sin(p * Math.PI * 14) * 0.04;
          const y = -1.26 + p * 2.62 - Math.abs(sag);
          const r = treeRadiusAtY(y) + 0.04;
          const a = p * Math.PI * 2 * 4.4 + Math.PI;
          dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(0.85 + (i % 3 === 0 ? 0.28 : 0));
          dummy.updateMatrix();
          beadInst.setMatrixAt(i, dummy.matrix);
        }
        beadInst.instanceMatrix.needsUpdate = true;
        treeGroup.add(beadInst);

        // 3) 48 chùm quả tầm gửi đỏ nhỏ xinh nằm sát đầu lá (không phải hình cầu lớn nên không lẫn với 25 quả châu Mùa Vọng)
        const berryCount = 48;
        const berryGeo = track(new THREE.SphereGeometry(0.028, 8, 8));
        const berryMat = track(new THREE.MeshStandardMaterial({
          color: 0xd9263c,
          emissive: 0x4a0912,
          roughness: 0.25,
          metalness: 0.15,
        }));
        const berryInst = track(new THREE.InstancedMesh(berryGeo, berryMat, berryCount));
        for (let i = 0; i < berryCount; i++) {
          const p = (i + 0.5) / berryCount;
          const y = -1.28 + p * 2.55;
          const r = treeRadiusAtY(y) + 0.025;
          const a = i * 2.05 + 0.7;
          dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(0.9 + (i % 3) * 0.12);
          dummy.updateMatrix();
          berryInst.setMatrixAt(i, dummy.matrix);
        }
        berryInst.instanceMatrix.needsUpdate = true;
        treeGroup.add(berryInst);

        // 4) 6 cây kẹo gậy sọc đỏ-trắng nhỏ gài sâu trong cành
        const caneCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, -0.11, 0),
          new THREE.Vector3(0, 0.04, 0),
          new THREE.Vector3(0.024, 0.09, 0),
          new THREE.Vector3(0.065, 0.082, 0),
          new THREE.Vector3(0.082, 0.04, 0),
        ]);
        const caneGeo = track(new THREE.TubeGeometry(caneCurve, 18, 0.017, 7, false));
        const caneMat = track(new THREE.MeshStandardMaterial({ map: candyTex, roughness: 0.28, metalness: 0.05 }));
        for (let i = 0; i < 6; i++) {
          const p = (i + 0.55) / 6.3;
          const y = -1.04 + p * 1.95;
          const r = treeRadiusAtY(y) + 0.045;
          const a = i * 2.5 + 0.4;
          const cane = new THREE.Mesh(caneGeo, caneMat);
          cane.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
          cane.lookAt(0, y, 0);
          cane.rotateY(Math.PI);
          cane.rotateZ((i % 2 === 0 ? 1 : -1) * 0.24);
          treeGroup.add(cane);
        }

        // 5) 96 bóng đèn cổ tích nhỏ dịu nhấp nháy trong tán lá (tạo chiều sâu ánh sáng mà không lấn át quả châu)
        const lightTextures = [goldGlowTex, goldGlowTex, rubyGlowTex, blueGlowTex, goldGlowTex, mintGlowTex];
        const fairySprites: { sprite: InstanceType<typeof THREE.Sprite>; phase: number; base: number }[] = [];
        for (let i = 0; i < 96; i++) {
          const p = (i + 0.5) / 96;
          const y = -1.32 + p * 2.75;
          const r = treeRadiusAtY(y) + 0.055;
          const a = p * Math.PI * 2 * 6.8 + (i % 2) * 0.35;
          const mat = track(new THREE.SpriteMaterial({
            map: lightTextures[i % lightTextures.length],
            blending: THREE.AdditiveBlending,
            transparent: true,
            depthWrite: false,
            opacity: 0.72,
          }));
          const sp = new THREE.Sprite(mat);
          sp.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
          const base = i % 4 === 0 ? 0.16 : 0.125;
          sp.scale.set(base, base, 1);
          treeGroup.add(sp);
          fairySprites.push({ sprite: sp, phase: i * 0.58, base });
        }

        /* ===== 25 QUẢ CHÂU MÙA VỌNG TÂM ĐIỂM (VIỀN VÀNG BEZEL + HUY HIỆU SỐ NGÀY 1–24 + NGÔI SAO BÊ-LEM 25) ===== */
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

        const bigStarGeo = makeStarGeo(8, 0.34, 0.14, 0.07);
        const miniStarGeo = makeStarGeo(5, 0.145, 0.068, 0.036);
        const sphereOrnGeo = track(new THREE.SphereGeometry(0.138, 24, 20));
        const diamondOrnGeo = track(new THREE.OctahedronGeometry(0.148, 0));
        const bezelRingGeo = track(new THREE.TorusGeometry(0.162, 0.015, 10, 28));
        const bezelGoldMat = track(new THREE.MeshStandardMaterial({
          color: 0xffe494,
          emissive: 0x996d1a,
          emissiveIntensity: 0.55,
          metalness: 0.94,
          roughness: 0.14,
        }));
        const capGeo = track(new THREE.CylinderGeometry(0.04, 0.044, 0.056, 12));
        const hangerGeo = track(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 6));
        const hitGeo = track(new THREE.SphereGeometry(0.25, 10, 8));
        const hitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
        const readyCoreGeo = track(new THREE.SphereGeometry(0.115, 18, 14));
        const lockedCrystalGeo = track(new THREE.OctahedronGeometry(0.072, 0));

        const slots = advent3DPositions();
        const hitMeshes: InstanceType<typeof THREE.Mesh>[] = [];
        type SlotNode = {
          day: number;
          group: InstanceType<typeof THREE.Group>;
          ornMesh: InstanceType<typeof THREE.Mesh>;
          ornMat: InstanceType<typeof THREE.MeshPhysicalMaterial>;
          bezelRing?: InstanceType<typeof THREE.Mesh>;
          capMesh?: InstanceType<typeof THREE.Mesh>;
          readyMesh: InstanceType<typeof THREE.Mesh>;
          lockedMesh: InstanceType<typeof THREE.Mesh>;
          badgeSprite?: InstanceType<typeof THREE.Sprite>;
          badgeTexOpened?: InstanceType<typeof THREE.CanvasTexture>;
          badgeTexReady?: InstanceType<typeof THREE.CanvasTexture>;
          badgeTexLocked?: InstanceType<typeof THREE.CanvasTexture>;
          glowSprite: InstanceType<typeof THREE.Sprite>;
          beaconHalo: InstanceType<typeof THREE.Sprite>;
          isTopper: boolean;
          baseEmissive: number;
        };
        const slotNodes: SlotNode[] = [];

        const starCrossHaloMat = track(new THREE.SpriteMaterial({
          map: starCrossTex,
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
          opacity: 0.3,
        }));
        const starCrossHalo = new THREE.Sprite(starCrossHaloMat);
        starCrossHalo.position.set(0, 1.78, 0);
        starCrossHalo.scale.set(1.75, 1.75, 1);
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
          const baseEmissive = isTopper ? 0.95 : 0.58;
          const ornMat = track(new THREE.MeshPhysicalMaterial({
            color: s.color,
            emissive: s.emissive,
            emissiveIntensity: baseEmissive,
            roughness: 0.1,
            metalness: isTopper ? 0.88 : 0.42,
            clearcoat: 1.0,
            clearcoatRoughness: 0.06,
            envMapIntensity: 1.5,
          }));
          const ornMesh = new THREE.Mesh(ornGeo, ornMat);
          group.add(ornMesh);

          let bezelRing: InstanceType<typeof THREE.Mesh> | undefined;
          let capMesh: InstanceType<typeof THREE.Mesh> | undefined;
          let badgeSprite: InstanceType<typeof THREE.Sprite> | undefined;
          let badgeTexOpened: InstanceType<typeof THREE.CanvasTexture> | undefined;
          let badgeTexReady: InstanceType<typeof THREE.CanvasTexture> | undefined;
          let badgeTexLocked: InstanceType<typeof THREE.CanvasTexture> | undefined;

          if (!isTopper) {
            // Vòng bezel vàng kim nổi bật hướng vuông góc với bán kính cây, ôm gọn quả châu Mùa Vọng
            bezelRing = new THREE.Mesh(bezelRingGeo, bezelGoldMat);
            bezelRing.lookAt(-s.x, 0, -s.z);
            group.add(bezelRing);

            capMesh = new THREE.Mesh(capGeo, bezelGoldMat);
            capMesh.position.y = 0.142;
            const stem = new THREE.Mesh(hangerGeo, bezelGoldMat);
            stem.position.y = 0.06;
            capMesh.add(stem);
            group.add(capMesh);

            // Huy hiệu số ngày (1–24) đặt nổi phía trước mặt ngoài quả châu (tránh z-fighting)
            badgeTexOpened = makeDayBadgeTexture(s.day, "opened");
            badgeTexReady = makeDayBadgeTexture(s.day, "ready");
            badgeTexLocked = makeDayBadgeTexture(s.day, "locked");
            const badgeMat = track(new THREE.SpriteMaterial({
              map: badgeTexLocked,
              transparent: true,
              depthTest: true,
              depthWrite: false,
            }));
            badgeSprite = new THREE.Sprite(badgeMat);
            const radialLen = Math.hypot(s.x, s.z) || 1;
            badgeSprite.position.set((s.x / radialLen) * 0.19, -0.015, (s.z / radialLen) * 0.19);
            badgeSprite.scale.set(0.22, 0.22, 1);
            group.add(badgeSprite);
          }

          // Quả cầu đỏ-vàng rực chờ mở cho những ngày đã mở khoá
          const readyMesh = new THREE.Mesh(
            readyCoreGeo,
            track(new THREE.MeshPhysicalMaterial({
              color: 0xd62839,
              emissive: 0x991928,
              emissiveIntensity: 0.72,
              roughness: 0.14,
              metalness: 0.35,
              clearcoat: 1.0,
            })),
          );
          group.add(readyMesh);

          // Pha lê sương mờ nhỏ cho ngày chưa tới
          const lockedMesh = new THREE.Mesh(
            lockedCrystalGeo,
            track(new THREE.MeshStandardMaterial({
              color: 0xcbe4dc,
              emissive: 0x2e574c,
              emissiveIntensity: 0.3,
              transparent: true,
              opacity: 0.62,
              roughness: 0.25,
              metalness: 0.5,
            })),
          );
          group.add(lockedMesh);

          const glowSprite = new THREE.Sprite(
            track(new THREE.SpriteMaterial({
              map: goldGlowTex,
              blending: THREE.AdditiveBlending,
              transparent: true,
              depthWrite: false,
              opacity: 0.9,
            })),
          );
          glowSprite.scale.set(isTopper ? 1.2 : 0.62, isTopper ? 1.2 : 0.62, 1);
          group.add(glowSprite);

          const beaconHalo = new THREE.Sprite(
            track(new THREE.SpriteMaterial({
              map: goldGlowTex,
              blending: THREE.AdditiveBlending,
              transparent: true,
              depthWrite: false,
              opacity: 0.85,
            })),
          );
          beaconHalo.scale.set(isTopper ? 0.82 : 0.56, isTopper ? 0.82 : 0.56, 1);
          group.add(beaconHalo);

          const node: SlotNode = {
            day: s.day,
            group,
            ornMesh,
            ornMat,
            bezelRing,
            capMesh,
            readyMesh,
            lockedMesh,
            badgeSprite,
            badgeTexOpened,
            badgeTexReady,
            badgeTexLocked,
            glowSprite,
            beaconHalo,
            isTopper,
            baseEmissive,
          };
          slotNodes.push(node);
        }

        const syncVisuals = () => {
          const { currentDay: curDay, openedSet: opened, glowDays: glows } = stateRef.current;
          const starOpened = opened.has(25);
          starLight.intensity = starOpened ? 3.2 : 0.65;
          starCrossHaloMat.opacity = starOpened ? 0.95 : isDayUnlocked(25, curDay) ? 0.48 : 0.16;

          for (const n of slotNodes) {
            const isOpen = opened.has(n.day);
            const unlocked = isDayUnlocked(n.day, curDay);
            const hasRoutineGlow = isOpen && glows.has(n.day);

            n.ornMesh.visible = isOpen || n.isTopper;
            if (n.isTopper) {
              n.ornMat.emissiveIntensity = isOpen ? 1.3 : unlocked ? 0.55 : 0.2;
              n.ornMat.opacity = isOpen ? 1 : unlocked ? 0.88 : 0.48;
              n.ornMat.transparent = !isOpen;
            }
            if (n.bezelRing) n.bezelRing.visible = isOpen || unlocked;
            if (n.capMesh) n.capMesh.visible = isOpen || unlocked;
            n.readyMesh.visible = !isOpen && unlocked && !n.isTopper;
            n.beaconHalo.visible = !isOpen && unlocked;
            n.lockedMesh.visible = !isOpen && !unlocked && !n.isTopper;

            // Mỗi quả châu Mùa Vọng đã mở đều có ánh hào quang dịu riêng, và rực hơn khi đạt >=80% routine!
            n.glowSprite.visible = isOpen;
            if (isOpen && !n.isTopper) {
              const gScale = hasRoutineGlow ? 0.72 : 0.46;
              n.glowSprite.scale.set(gScale, gScale, 1);
              (n.glowSprite.material as InstanceType<typeof THREE.SpriteMaterial>).opacity = hasRoutineGlow ? 0.95 : 0.52;
            }

            if (n.badgeSprite) {
              const sm = n.badgeSprite.material as InstanceType<typeof THREE.SpriteMaterial>;
              sm.map = isOpen ? (n.badgeTexOpened ?? null) : unlocked ? (n.badgeTexReady ?? null) : (n.badgeTexLocked ?? null);
              sm.opacity = isOpen || unlocked ? 1 : 0.68;
              sm.needsUpdate = true;
              const bs = isOpen ? 0.21 : unlocked ? 0.24 : 0.155;
              n.badgeSprite.scale.set(bs, bs, 1);
            }
          }
        };
        syncVisualsRef.current = syncVisuals;
        syncVisuals();

        // 150 bông tuyết rơi mềm + 54 bụi sao vàng xoắn bay lên đỉnh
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
          size: 0.135,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }));
        scene.add(new THREE.Points(snowGeo, snowMat));

        const dustCount = 54;
        const dustPos = new Float32Array(dustCount * 3);
        const dustPhase = new Float32Array(dustCount);
        for (let i = 0; i < dustCount; i++) dustPhase[i] = i / dustCount;
        const dustGeo = track(new THREE.BufferGeometry());
        dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
        const dustMat = track(new THREE.PointsMaterial({
          map: goldGlowTex,
          color: 0xffe699,
          size: 0.155,
          transparent: true,
          opacity: 0.76,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }));
        const updateDust = (t: number) => {
          const arr = dustGeo.attributes.position.array as Float32Array;
          for (let i = 0; i < dustCount; i++) {
            const p = (dustPhase[i] + t * 0.042) % 1;
            const y = -1.45 + p * 3.35;
            const r = treeRadiusAtY(y) + 0.36 + Math.sin(p * Math.PI) * 0.16;
            const a = p * Math.PI * 6 + i * 0.5;
            arr[i * 3] = Math.cos(a) * r;
            arr[i * 3 + 1] = y;
            arr[i * 3 + 2] = Math.sin(a) * r;
          }
          dustGeo.attributes.position.needsUpdate = true;
        };
        updateDust(0);
        treeGroup.add(new THREE.Points(dustGeo, dustMat));

        // Kéo xoay 360° theo trục X + raycast có che khuất lõi thông + hiệu ứng hover/nhấn nổi bật (/guides/raycaster)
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
        let hoveredDay: number | null = null;
        let lastHoverCheck = 0;

        const pickDayAt = (clientX: number, clientY: number): number | null => {
          const rect = renderer.domElement.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return null;
          pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
          pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster.intersectObjects(rayTargets, false);
          if (hits.length > 0) {
            const day = hits[0].object.userData?.day;
            if (typeof day === "number") return day;
          }
          return null;
        };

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
          hoveredDay = pickDayAt(e.clientX, e.clientY);
        };

        const onPointerMove = (e: PointerEvent) => {
          if (activePointerId === null) {
            // Hover highlighting nhẹ nhàng cho chuột/iPad (throttled ~50ms theo /guides/raycaster)
            const nowMs = performance.now();
            if (e.pointerType !== "touch" && nowMs - lastHoverCheck > 50) {
              lastHoverCheck = nowMs;
              hoveredDay = pickDayAt(e.clientX, e.clientY);
              renderer.domElement.style.cursor = hoveredDay ? "pointer" : "grab";
            }
            return;
          }
          if (e.pointerId !== activePointerId) return;
          const dxTotal = e.clientX - startX;
          const dyTotal = e.clientY - startY;
          moved = Math.max(moved, Math.hypot(dxTotal, dyTotal));

          if (axis === "none" && moved > 8) {
            axis = Math.abs(dxTotal) >= Math.abs(dyTotal) ? "x" : "y";
            hoveredDay = null;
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
          hoveredDay = null;
          releaseCapture(e.pointerId);

          if (wasTap) {
            const day = pickDayAt(e.clientX, e.clientY);
            if (day !== null) onSelectRef.current(day);
          }
        };

        const onPointerCancel = (e: PointerEvent) => {
          if (e.pointerId !== activePointerId) return;
          activePointerId = null;
          axis = "none";
          hoveredDay = null;
          velocity = 0;
          releaseCapture(e.pointerId);
        };

        const onPointerLeave = () => {
          hoveredDay = null;
          renderer.domElement.style.cursor = "grab";
        };

        const dom = renderer.domElement;
        dom.addEventListener("pointerdown", onPointerDown);
        dom.addEventListener("pointermove", onPointerMove);
        dom.addEventListener("pointerup", onPointerUp);
        dom.addEventListener("pointercancel", onPointerCancel);
        dom.addEventListener("pointerleave", onPointerLeave);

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
            treeGroup.rotation.y += (velocity + 0.22) * dt;
            velocity *= Math.pow(0.015, dt);
            if (Math.abs(velocity) < 0.005) velocity = 0;
          }

          // Nhấp nháy 96 bóng đèn cổ tích
          for (let i = 0; i < fairySprites.length; i++) {
            const f = fairySprites[i];
            const pulse = 0.68 + 0.4 * Math.sin(tSec * 2.3 + f.phase);
            f.sprite.scale.set(f.base * pulse, f.base * pulse, 1);
          }

          // Nổi bật 25 quả châu Mùa Vọng: phóng to khi hover/nhấn, nhấp nháy rõ ở ngày sẵn sàng mở
          const hoverLerp = Math.min(1, dt * 12);
          for (const n of slotNodes) {
            const isHovered = hoveredDay === n.day;
            const targetScale = isHovered ? 1.24 : 1.0;
            const curS = n.group.scale.x + (targetScale - n.group.scale.x) * hoverLerp;
            n.group.scale.setScalar(curS);

            if (n.isTopper) {
              n.ornMesh.rotation.y = tSec * 0.95;
              const sPulse = 1 + 0.1 * Math.sin(tSec * 2.6);
              starCrossHalo.scale.set(1.75 * sPulse, 1.75 * sPulse, 1);
            } else {
              if (n.bezelRing?.visible) {
                n.bezelRing.rotation.z = Math.sin(tSec * 1.4 + n.day) * 0.15;
              }
              if (n.beaconHalo.visible) {
                const bPulse = 0.85 + 0.3 * Math.sin(tSec * 3.4 + n.day);
                n.beaconHalo.scale.set(0.56 * bPulse, 0.56 * bPulse, 1);
              }
              if (n.ornMesh.visible) {
                n.ornMat.emissiveIntensity = isHovered ? n.baseEmissive + 0.55 : n.baseEmissive;
              }
            }
          }

          updateDust(tSec);

          const posArr = snowGeo.attributes.position.array as Float32Array;
          for (let i = 0; i < snowCount; i++) {
            posArr[i * 3 + 1] -= snowSpeeds[i] * (dt * 60);
            posArr[i * 3] += Math.sin(tSec * 0.8 + i) * 0.11 * dt;
            if (posArr[i * 3 + 1] < -2.35) posArr[i * 3 + 1] = 2.35;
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
          dom.removeEventListener("pointerleave", onPointerLeave);
          dom.removeEventListener("webglcontextlost", onContextLost);
          scene.environment = null;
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
          aria-label={tr("Cây thông Mùa Vọng 3D — vuốt ngang để xoay, chạm quả châu có số để mở", "Interactive 3D Advent Tree — drag to spin, tap numbered ornaments to open")}
        />
        {!ready && <div className="advent-3d-loading">{tr("Đang thắp đèn cây thông 3D…", "Lighting your 3D tree…")}</div>}
      </div>
      <div className="advent-3d-hint" aria-hidden="true">
        {tr("✦ Vuốt ngang để xoay 360° · Chạm quả châu đánh số 1–25 để mở ✦", "✦ Drag to spin 360° · Tap numbered ornaments 1–25 to open ✦")}
      </div>
      {footer}
    </div>
  );
}
