"use client";
/**
 * Cây thông Giáng sinh 3D phong cách Storybook / Pixar bằng Three.js (tối ưu 120Hz OLED iPhone 16 Pro):
 * - 9 tầng tán thông xanh lục bảo rủ mềm phủ tuyết trắng kem + 140 chùm cành thông 3D rủ xuống tạo khối tự nhiên (InstancedMesh)
 * - Dây ngọc trai vàng champagne rủ võng, ruy-băng nhung đỏ, 120 đèn cổ tích đa sắc toả sáng, 7 hộp quà & 2 đèn lồng sáng rõ ở chân cây
 * - 25 quả châu Mùa Vọng là tâm điểm nổi bật nhất: vẽ hoa văn vàng kim & số ngày (1–24) trực tiếp lên mặt thuỷ tinh bóng (không dán nhãn nổi rời),
 *   toả hào quang ấm, phồng nhẹ khi sẵn sàng mở & phản chiếu ánh sáng thật nhờ PMREMGenerator + bóng mềm PCFSoftShadowMap.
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
        renderer.toneMappingExposure = 1.28;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.domElement.className = "advent-3d-canvas";
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        container.innerHTML = "";
        container.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 30);
        camera.position.set(0, 0.2, 6.45);
        camera.lookAt(0, 0.08, 0);

        const disposables: { dispose: () => void }[] = [];
        const track = <T extends { dispose: () => void }>(obj: T): T => {
          disposables.push(obj);
          return obj;
        };

        // Bản đồ phản chiếu môi trường ấm áp bằng PMREMGenerator (làm quả châu thuỷ tinh & ngọc trai sáng lung linh)
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envScene = new THREE.Scene();
        envScene.background = new THREE.Color(0x16382f);
        const envCards: { pos: [number, number, number]; scale: [number, number, number]; col: number }[] = [
          { pos: [4, 4.5, 4], scale: [4.5, 4.5, 0.2], col: 0xffefc2 },
          { pos: [-4, 3, 3], scale: [4, 4, 0.2], col: 0xc2e6ff },
          { pos: [0, 6, -2], scale: [6, 2.5, 0.2], col: 0xfff8e6 },
          { pos: [0, -3, 3.5], scale: [5.5, 2.5, 0.2], col: 0xffcf87 },
          { pos: [3.5, 0.5, -4], scale: [3.5, 4, 0.2], col: 0xff9eb5 },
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
                const len = rot === 0 || rot === Math.PI / 2 ? 60 : 38;
                const rg = g.createLinearGradient(-len, 0, len, 0);
                rg.addColorStop(0, "rgba(255,244,196,0)");
                rg.addColorStop(0.5, "rgba(255,252,232,0.92)");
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

        // Texture hoa văn vàng kim + số ngày vẽ TRỰC TIẾP lên bề mặt quả châu thuỷ tinh (không phải nhãn dán nổi rời)
        const makeOrnamentTexture = (day: number, hexColor: number, mode: "opened" | "ready") => {
          const c = document.createElement("canvas");
          c.width = 256;
          c.height = 128;
          const g = c.getContext("2d");
          if (g) {
            const baseHex = mode === "ready" ? "#C92A3E" : `#${hexColor.toString(16).padStart(6, "0")}`;
            const grad = g.createLinearGradient(0, 0, 0, 128);
            grad.addColorStop(0, "#FFF4D2");
            grad.addColorStop(0.16, baseHex);
            grad.addColorStop(0.84, baseHex);
            grad.addColorStop(1, "#2A1219");
            g.fillStyle = grad;
            g.fillRect(0, 0, 256, 128);

            // 2 dải hoa văn vàng kim chạy quanh xích đạo quả châu
            g.strokeStyle = "rgba(255, 232, 156, 0.85)";
            g.lineWidth = 3;
            g.beginPath();
            g.moveTo(0, 34);
            g.lineTo(256, 34);
            g.moveTo(0, 94);
            g.lineTo(256, 94);
            g.stroke();

            // Chấm sao vàng lấp lánh chạy quanh dải giữa
            g.fillStyle = "#FFE699";
            for (let x = 16; x < 256; x += 32) {
              g.beginPath();
              g.arc(x, 26, 2.2, 0, Math.PI * 2);
              g.arc(x, 102, 2.2, 0, Math.PI * 2);
              g.fill();
            }

            // Vẽ huy hiệu số ngày thanh lịch ngay hai mặt đối diện (u=0.25 & u=0.75) để xoay góc nào cũng thấy sắc nét!
            for (const cx of [64, 192]) {
              g.beginPath();
              g.arc(cx, 64, 24, 0, Math.PI * 2);
              g.fillStyle = mode === "ready" ? "rgba(255, 230, 153, 0.96)" : "rgba(255, 251, 242, 0.93)";
              g.fill();
              g.lineWidth = 2.6;
              g.strokeStyle = "#E5B55C";
              g.stroke();

              g.fillStyle = mode === "ready" ? "#7E1725" : "#2D1F22";
              g.font = "800 26px Quicksand, -apple-system, BlinkMacSystemFont, sans-serif";
              g.textAlign = "center";
              g.textBaseline = "middle";
              g.fillText(String(day), cx, 65.5);
            }
          }
          const tex = track(new THREE.CanvasTexture(c));
          tex.colorSpace = THREE.SRGBColorSpace;
          return tex;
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

        // NormalMap gân lá thông mịn cho các tầng tán để ánh sáng tạo chiều sâu tự nhiên
        const makePineBarkNormalTexture = () => {
          const c = document.createElement("canvas");
          c.width = 128;
          c.height = 128;
          const g = c.getContext("2d");
          if (g) {
            g.fillStyle = "rgb(128,128,255)";
            g.fillRect(0, 0, 128, 128);
            for (let y = 0; y < 128; y += 6) {
              for (let x = 0; x < 128; x += 8) {
                const off = (y % 12 === 0) ? 0 : 4;
                g.strokeStyle = "rgb(100,158,248)";
                g.lineWidth = 2;
                g.beginPath();
                g.moveTo(x + off, y);
                g.lineTo(x + off - 3, y + 6);
                g.stroke();
                g.strokeStyle = "rgb(156,158,248)";
                g.beginPath();
                g.moveTo(x + off, y);
                g.lineTo(x + off + 3, y + 6);
                g.stroke();
              }
            }
          }
          const tex = track(new THREE.CanvasTexture(c));
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(6, 2);
          return tex;
        };

        const pineNormalTex = makePineBarkNormalTexture();
        const goldGlowTex = makeGlowTexture("rgba(255,252,226,1)", "rgba(255,218,118,0.68)", "rgba(255,210,90,0)");
        const rubyGlowTex = makeGlowTexture("rgba(255,228,236,1)", "rgba(245,76,106,0.65)", "rgba(230,46,78,0)");
        const blueGlowTex = makeGlowTexture("rgba(226,246,255,1)", "rgba(74,178,255,0.62)", "rgba(56,144,240,0)");
        const mintGlowTex = makeGlowTexture("rgba(224,255,246,1)", "rgba(62,224,186,0.6)", "rgba(38,196,158,0)");
        const roseGlowTex = makeGlowTexture("rgba(255,232,248,1)", "rgba(240,126,216,0.6)", "rgba(206,86,184,0)");
        const snowTex = makeGlowTexture("rgba(255,255,255,0.96)", "rgba(236,246,255,0.48)", "rgba(255,255,255,0)");
        const starCrossTex = makeGlowTexture("rgba(255,254,235,1)", "rgba(255,228,136,0.55)", "rgba(255,224,120,0)", true);
        const candyTex = makeCandyStripeTexture();

        // Ánh sáng 3 điểm ấm sáng (cây thông tươi xanh nổi bật chứ không tối đen)
        scene.add(new THREE.AmbientLight(0xd9f2e8, 0.55));
        scene.add(new THREE.HemisphereLight(0xe6f4ff, 0x265947, 1.15));

        const keyLight = new THREE.DirectionalLight(0xfff5dc, 1.55);
        keyLight.position.set(3.2, 5.2, 4.4);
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

        const rimLight = new THREE.DirectionalLight(0xaad8ff, 0.85);
        rimLight.position.set(-3.6, 2.4, -3.2);
        scene.add(rimLight);

        const hearthLight = new THREE.PointLight(0xffcf6e, 2.2, 10);
        hearthLight.position.set(-1.5, -0.8, 3.2);
        scene.add(hearthLight);

        const starLight = new THREE.PointLight(0xffe699, 0.75, 8.5);
        starLight.position.set(0, 1.96, 0.65);
        scene.add(starLight);

        const treeGroup = new THREE.Group();
        scene.add(treeGroup);

        // Đồi tuyết mềm sáng ấm + vòng ánh vàng cổ tích
        const snowBaseGeo = track(new THREE.SphereGeometry(1.94, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.48));
        snowBaseGeo.scale(1, 0.19, 1);
        const snowBaseMat = track(new THREE.MeshStandardMaterial({
          color: 0xf7f2e8,
          roughness: 0.65,
          metalness: 0.04,
          emissive: 0x1e332c,
        }));
        const snowBase = new THREE.Mesh(snowBaseGeo, snowBaseMat);
        snowBase.position.y = -1.78;
        snowBase.receiveShadow = true;
        treeGroup.add(snowBase);

        const magicRing = new THREE.Mesh(
          track(new THREE.RingGeometry(1.58, 1.69, 48)),
          track(new THREE.MeshBasicMaterial({ color: 0xffe699, transparent: true, opacity: 0.36, side: THREE.DoubleSide })),
        );
        magicRing.rotation.x = -Math.PI / 2;
        magicRing.position.y = -1.49;
        treeGroup.add(magicRing);

        // Thân cây gỗ ấm cao rõ phía dưới tán đầu tiên
        const trunk = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.18, 0.27, 0.78, 16)),
          track(new THREE.MeshStandardMaterial({ color: 0x6e4226, roughness: 0.85 })),
        );
        trunk.position.y = -1.24;
        trunk.castShadow = true;
        trunk.receiveShadow = true;
        treeGroup.add(trunk);

        // 7 hộp quà rực rỡ xếp rõ ràng xung quanh gốc cây (không bị tán lá che mất!)
        const giftSpecs = [
          { x: -0.92, z: 0.76, w: 0.36, h: 0.28, d: 0.34, col: 0xd62839, rib: 0xffe699, rot: 0.26 },
          { x: 0.86, z: 0.72, w: 0.32, h: 0.24, d: 0.3, col: 0x2a9d8f, rib: 0xfff5dc, rot: -0.35 },
          { x: -0.28, z: 1.04, w: 0.28, h: 0.22, d: 0.26, col: 0x4ea8de, rib: 0xffe699, rot: 0.42 },
          { x: 0.3, z: 1.0, w: 0.26, h: 0.2, d: 0.25, col: 0xff6b9d, rib: 0xfff7e6, rot: -0.22 },
          { x: -0.94, z: -0.58, w: 0.32, h: 0.24, d: 0.3, col: 0xf4cb78, rib: 0xc9283e, rot: 0.65 },
          { x: 0.12, z: -1.0, w: 0.34, h: 0.26, d: 0.32, col: 0x9b5de5, rib: 0xffe699, rot: 0.4 },
          { x: 0.94, z: -0.46, w: 0.28, h: 0.22, d: 0.28, col: 0xfff4e0, rib: 0x1f5c4a, rot: -0.55 },
        ];
        const giftBowGeo = track(new THREE.TorusGeometry(0.045, 0.015, 8, 14));
        for (const g of giftSpecs) {
          const box = new THREE.Mesh(
            track(new THREE.BoxGeometry(g.w, g.h, g.d)),
            track(new THREE.MeshStandardMaterial({ color: g.col, roughness: 0.36, metalness: 0.16 })),
          );
          box.position.set(g.x, -1.52 + g.h / 2, g.z);
          box.rotation.y = g.rot;
          box.castShadow = true;
          box.receiveShadow = true;
          const ribMat = track(new THREE.MeshStandardMaterial({ color: g.rib, roughness: 0.24, metalness: 0.55 }));
          const rib1 = new THREE.Mesh(track(new THREE.BoxGeometry(g.w + 0.016, g.h + 0.016, 0.05)), ribMat);
          const rib2 = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, g.h + 0.016, g.d + 0.016)), ribMat);
          const bowL = new THREE.Mesh(giftBowGeo, ribMat);
          bowL.position.set(-0.032, g.h / 2 + 0.024, 0);
          bowL.rotation.set(0.3, 0.4, 0.5);
          const bowR = new THREE.Mesh(giftBowGeo, ribMat);
          bowR.position.set(0.032, g.h / 2 + 0.024, 0);
          bowR.rotation.set(0.3, -0.4, -0.5);
          box.add(rib1, rib2, bowL, bowR);
          treeGroup.add(box);
        }

        // 2 đèn lồng vàng cổ tích toả ấm rõ ràng hai bên chân cây
        const lanternFrameMat = track(new THREE.MeshStandardMaterial({ color: 0xa02234, roughness: 0.38, metalness: 0.45 }));
        const lanternCoreMat = track(new THREE.MeshBasicMaterial({ color: 0xfff5c2 }));
        for (const lp of [{ x: -1.32, z: 0.22 }, { x: 1.3, z: 0.26 }]) {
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
          halo.scale.set(0.65, 0.65, 1);
          lg.add(core, topCap, botCap, halo);
          treeGroup.add(lg);
        }

        /* ===== CÂY THÔNG STORYBOOK CHI TIẾT: 9 TẦNG TÁN XANH TƯƠI PHỦ TUYẾT + 144 CHÙM CÀNH 3D RỦ MỀM ===== */
        const tierConfigs = [
          { y: -0.92, h: 0.62, rBot: 1.44, rTop: 0.72, lobes: 14, col: 0x165944 },
          { y: -0.58, h: 0.6, rBot: 1.28, rTop: 0.62, lobes: 13, col: 0x1a634b },
          { y: -0.24, h: 0.58, rBot: 1.12, rTop: 0.52, lobes: 12, col: 0x1f6e54 },
          { y: 0.08, h: 0.56, rBot: 0.96, rTop: 0.43, lobes: 11, col: 0x24795d },
          { y: 0.38, h: 0.54, rBot: 0.8, rTop: 0.34, lobes: 10, col: 0x298566 },
          { y: 0.66, h: 0.5, rBot: 0.64, rTop: 0.25, lobes: 9, col: 0x2f9070 },
          { y: 0.92, h: 0.46, rBot: 0.48, rTop: 0.16, lobes: 8, col: 0x359b79 },
          { y: 1.16, h: 0.42, rBot: 0.32, rTop: 0.08, lobes: 7, col: 0x3ca682 },
          { y: 1.38, h: 0.38, rBot: 0.18, rTop: 0.02, lobes: 6, col: 0x45b28c },
        ];
        const snowTipColor = new THREE.Color(0xf6fbf9);
        const pineMat = track(new THREE.MeshStandardMaterial({
          vertexColors: true,
          normalMap: pineNormalTex,
          normalScale: new THREE.Vector2(0.75, 0.75),
          roughness: 0.62,
          metalness: 0.05,
        }));
        const pineMeshes: InstanceType<typeof THREE.Mesh>[] = [];

        tierConfigs.forEach((t, ti) => {
          const geo = track(new THREE.CylinderGeometry(t.rTop, t.rBot, t.h, 48, 6));
          const pos = geo.attributes.position;
          const colors = new Float32Array(pos.count * 3);
          const baseCol = new THREE.Color(t.col);
          const deepCol = baseCol.clone().multiplyScalar(0.68);
          const tmpCol = new THREE.Color();

          for (let i = 0; i < pos.count; i++) {
            const vx = pos.getX(i);
            const vy = pos.getY(i);
            const vz = pos.getZ(i);
            const angle = Math.atan2(vz, vx);
            const normalizedY = (vy + t.h / 2) / t.h; // 0 = mép dưới rủ ra, 1 = đỉnh tầng
            const lobeWave = Math.sin(angle * t.lobes + ti * 1.1);
            const detailWave = Math.cos(angle * t.lobes * 2 - ti * 0.6) * 0.28;
            const edgeFactor = Math.pow(1 - normalizedY, 1.25);
            const rScale = 1 + (lobeWave * 0.11 + detailWave * 0.04) * edgeFactor;
            // Mép dưới cành thông uốn rủ mềm mại xuống dưới (không vểnh ngược lên!)
            const droop = edgeFactor * -0.065 * (0.55 + 0.45 * lobeWave);
            pos.setXYZ(i, vx * rScale, vy + droop, vz * rScale);

            // Chuyển sắc mượt từ xanh sâu phía trong ra xanh lục bảo tươi & tuyết trắng phủ nhẹ viền rủ
            tmpCol.copy(deepCol).lerp(baseCol, Math.min(1, 0.45 + edgeFactor * 0.8));
            const snowMix = Math.max(0, edgeFactor * 0.62 * Math.max(0, lobeWave * 0.65 + 0.35));
            tmpCol.lerp(snowTipColor, snowMix);
            colors[i * 3] = tmpCol.r;
            colors[i * 3 + 1] = tmpCol.g;
            colors[i * 3 + 2] = tmpCol.b;
          }
          geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
          geo.computeVertexNormals();

          const mesh = new THREE.Mesh(geo, pineMat);
          mesh.position.y = t.y;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          treeGroup.add(mesh);
          pineMeshes.push(mesh);
        });

        // 144 chùm cành thông 3D rủ xuống mềm mại (InstancedMesh, 1 draw call) tạo đường nét cành lá sống động!
        const boughGeo = track(new THREE.ConeGeometry(0.11, 0.34, 6, 1));
        boughGeo.rotateX(Math.PI / 2); // Mũi cành hướng ra +Z
        boughGeo.scale(1.15, 0.58, 1);
        boughGeo.translate(0, 0, 0.14);
        const boughMat = track(new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.65,
          metalness: 0.04,
          flatShading: true,
        }));
        const boughList: { x: number; y: number; z: number; angle: number; scale: number; col: number }[] = [];
        const boughCols = [0x1f6e54, 0x288263, 0x329472, 0x3ea37f];
        for (let ti = 0; ti < tierConfigs.length - 1; ti++) {
          const t = tierConfigs[ti];
          const count = Math.max(8, Math.round(t.lobes * 1.5));
          for (let j = 0; j < count; j++) {
            const a = (j / count) * Math.PI * 2 + ti * 0.45;
            const rad = t.rBot * 0.82;
            boughList.push({
              x: Math.cos(a) * rad,
              y: t.y - t.h * 0.32,
              z: Math.sin(a) * rad,
              angle: a,
              scale: 0.95 - (ti / tierConfigs.length) * 0.45,
              col: boughCols[(ti + j) % boughCols.length],
            });
          }
        }
        const boughInst = track(new THREE.InstancedMesh(boughGeo, boughMat, boughList.length));
        const dummy = new THREE.Object3D();
        const tmpCol = new THREE.Color();
        boughList.forEach((b, idx) => {
          dummy.position.set(b.x, b.y, b.z);
          // Hướng mũi cành ra ngoài và rủ nhẹ XUỐNG DƯỚI (+0.32 rad)
          dummy.lookAt(b.x * 2, b.y - 0.14, b.z * 2);
          dummy.scale.setScalar(b.scale);
          dummy.updateMatrix();
          boughInst.setMatrixAt(idx, dummy.matrix);
          tmpCol.setHex(b.col);
          boughInst.setColorAt(idx, tmpCol);
        });
        boughInst.instanceMatrix.needsUpdate = true;
        if (boughInst.instanceColor) boughInst.instanceColor.needsUpdate = true;
        treeGroup.add(boughInst);

        /* ===== DÂY KIM TUYẾN, RUY-BĂNG & 120 ĐÈN CỔ TÍCH ĐA SẮC NỔI TRÊN TÁN LÁ ===== */
        // 1) Ruy-băng nhung đỏ lấp lánh quấn xoắn ốc bên ngoài tán lá
        const crimsonPts: InstanceType<typeof THREE.Vector3>[] = [];
        for (let i = 0; i <= 120; i++) {
          const p = i / 120;
          const y = -1.12 + p * 2.54;
          const r = treeRadiusAtY(y) + 0.045;
          const a = p * Math.PI * 2 * 4.2;
          crimsonPts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
        }
        const crimsonGeo = track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(crimsonPts), 140, 0.025, 7, false));
        const crimsonMat = track(new THREE.MeshPhysicalMaterial({
          color: 0xd62839,
          emissive: 0x5c0e18,
          emissiveIntensity: 0.42,
          roughness: 0.28,
          metalness: 0.25,
          clearcoat: 0.75,
        }));
        treeGroup.add(new THREE.Mesh(crimsonGeo, crimsonMat));

        // 2) Chuỗi 96 hạt ngọc trai vàng champagne rủ võng cổ điển (1 draw call)
        const beadCount = 96;
        const beadGeo = track(new THREE.SphereGeometry(0.028, 10, 8));
        const beadMat = track(new THREE.MeshStandardMaterial({
          color: 0xffe08a,
          emissive: 0x704d0e,
          emissiveIntensity: 0.45,
          roughness: 0.16,
          metalness: 0.92,
        }));
        const beadInst = track(new THREE.InstancedMesh(beadGeo, beadMat, beadCount));
        for (let i = 0; i < beadCount; i++) {
          const p = i / (beadCount - 1);
          const sag = Math.sin(p * Math.PI * 16) * 0.045;
          const y = -1.08 + p * 2.48 - Math.abs(sag);
          const r = treeRadiusAtY(y) + 0.065;
          const a = p * Math.PI * 2 * 4.5 + Math.PI;
          dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(0.85 + (i % 3 === 0 ? 0.3 : 0));
          dummy.updateMatrix();
          beadInst.setMatrixAt(i, dummy.matrix);
        }
        beadInst.instanceMatrix.needsUpdate = true;
        treeGroup.add(beadInst);

        // 3) 6 cây kẹo gậy sọc đỏ-trắng nhỏ gài gọn trong tán lá (tạo nét Giáng Sinh mà không lẫn với quả châu tròn)
        const caneCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, -0.11, 0),
          new THREE.Vector3(0, 0.04, 0),
          new THREE.Vector3(0.024, 0.09, 0),
          new THREE.Vector3(0.065, 0.082, 0),
          new THREE.Vector3(0.082, 0.04, 0),
        ]);
        const caneGeo = track(new THREE.TubeGeometry(caneCurve, 18, 0.018, 7, false));
        const caneMat = track(new THREE.MeshStandardMaterial({ map: candyTex, roughness: 0.26, metalness: 0.08 }));
        for (let i = 0; i < 6; i++) {
          const p = (i + 0.5) / 6.3;
          const y = -0.84 + p * 1.85;
          const r = treeRadiusAtY(y) + 0.065;
          const a = i * 2.55 + 0.45;
          const cane = new THREE.Mesh(caneGeo, caneMat);
          cane.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
          cane.lookAt(0, y, 0);
          cane.rotateY(Math.PI);
          cane.rotateZ((i % 2 === 0 ? 1 : -1) * 0.25);
          treeGroup.add(cane);
        }

        // 4) 120 bóng đèn cổ tích 5 màu lấp lánh (nằm ngay đầu cành nên rực rỡ mà không bị che)
        const lightTextures = [goldGlowTex, goldGlowTex, rubyGlowTex, blueGlowTex, mintGlowTex, roseGlowTex];
        const fairySprites: { sprite: InstanceType<typeof THREE.Sprite>; phase: number; base: number }[] = [];
        for (let i = 0; i < 120; i++) {
          const p = (i + 0.5) / 120;
          const y = -1.1 + p * 2.55;
          const r = treeRadiusAtY(y) + 0.075;
          const a = p * Math.PI * 2 * 7.6 + (i % 2) * 0.35;
          const mat = track(new THREE.SpriteMaterial({
            map: lightTextures[i % lightTextures.length],
            blending: THREE.AdditiveBlending,
            transparent: true,
            depthWrite: false,
            opacity: 0.88,
          }));
          const sp = new THREE.Sprite(mat);
          sp.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
          const base = i % 3 === 0 ? 0.21 : 0.16;
          sp.scale.set(base, base, 1);
          treeGroup.add(sp);
          fairySprites.push({ sprite: sp, phase: i * 0.52, base });
        }

        /* ===== 25 QUẢ CHÂU MÙA VỌNG TÂM ĐIỂM (SỐ NGÀY VẼ TRỰC TIẾP TRÊN MẶT THUỶ TINH + HÀO QUANG ẤM) ===== */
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
            bevelThickness: depth * 0.32,
            bevelSize: depth * 0.22,
            bevelSegments: 2,
          });
          geo.center();
          return track(geo);
        };

        const bigStarGeo = makeStarGeo(5, 0.3, 0.125, 0.055);
        const sphereOrnGeo = track(new THREE.SphereGeometry(0.142, 28, 22));
        const diamondOrnGeo = track(new THREE.OctahedronGeometry(0.15, 0));
        const capGeo = track(new THREE.CylinderGeometry(0.042, 0.046, 0.056, 12));
        const capRingGeo = track(new THREE.TorusGeometry(0.032, 0.008, 8, 16));
        const capGoldMat = track(new THREE.MeshStandardMaterial({
          color: 0xffe494,
          emissive: 0x8c6216,
          emissiveIntensity: 0.5,
          metalness: 0.94,
          roughness: 0.14,
        }));
        const hitGeo = track(new THREE.SphereGeometry(0.25, 10, 8));
        const hitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
        const lockedCrystalGeo = track(new THREE.OctahedronGeometry(0.075, 0));

        const slots = advent3DPositions();
        const hitMeshes: InstanceType<typeof THREE.Mesh>[] = [];
        type SlotNode = {
          day: number;
          group: InstanceType<typeof THREE.Group>;
          ornMesh: InstanceType<typeof THREE.Mesh>;
          ornMat: InstanceType<typeof THREE.MeshPhysicalMaterial>;
          readyMesh?: InstanceType<typeof THREE.Mesh>;
          capMesh?: InstanceType<typeof THREE.Mesh>;
          lockedMesh: InstanceType<typeof THREE.Mesh>;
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
          opacity: 0.35,
        }));
        const starCrossHalo = new THREE.Sprite(starCrossHaloMat);
        starCrossHalo.position.set(0, 1.76, 0);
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

          // Xoay quả châu sao cho mặt in số ngày hướng thẳng ra phía ngoài tán cây!
          const faceAngle = Math.atan2(s.x, s.z);

          const openedTex = !isTopper ? makeOrnamentTexture(s.day, s.color, "opened") : null;
          const ornGeo = isTopper ? bigStarGeo : s.shape === "diamond" ? diamondOrnGeo : sphereOrnGeo;
          const baseEmissive = isTopper ? 0.95 : 0.42;
          const ornMat = track(new THREE.MeshPhysicalMaterial({
            color: openedTex ? 0xffffff : s.color,
            map: openedTex,
            emissive: s.emissive,
            emissiveIntensity: baseEmissive,
            roughness: 0.1,
            metalness: isTopper ? 0.88 : 0.3,
            clearcoat: 1.0,
            clearcoatRoughness: 0.06,
            envMapIntensity: 1.45,
          }));
          const ornMesh = new THREE.Mesh(ornGeo, ornMat);
          if (!isTopper) ornMesh.rotation.y = faceAngle;
          group.add(ornMesh);

          let readyMesh: InstanceType<typeof THREE.Mesh> | undefined;
          let capMesh: InstanceType<typeof THREE.Mesh> | undefined;

          if (!isTopper) {
            const readyTex = makeOrnamentTexture(s.day, 0xd62839, "ready");
            readyMesh = new THREE.Mesh(
              sphereOrnGeo,
              track(new THREE.MeshPhysicalMaterial({
                color: 0xffffff,
                map: readyTex,
                emissive: 0x9c1b2c,
                emissiveIntensity: 0.58,
                roughness: 0.12,
                metalness: 0.25,
                clearcoat: 1.0,
                clearcoatRoughness: 0.06,
                envMapIntensity: 1.5,
              })),
            );
            readyMesh.rotation.y = faceAngle;
            group.add(readyMesh);

            capMesh = new THREE.Mesh(capGeo, capGoldMat);
            capMesh.position.y = 0.145;
            const ring = new THREE.Mesh(capRingGeo, capGoldMat);
            ring.position.y = 0.042;
            capMesh.add(ring);
            group.add(capMesh);
          }

          const lockedMesh = new THREE.Mesh(
            lockedCrystalGeo,
            track(new THREE.MeshStandardMaterial({
              color: 0xd9f0e8,
              emissive: 0x3a6e5e,
              emissiveIntensity: 0.35,
              transparent: true,
              opacity: 0.65,
              roughness: 0.22,
              metalness: 0.55,
            })),
          );
          group.add(lockedMesh);

          const glowSprite = new THREE.Sprite(
            track(new THREE.SpriteMaterial({
              map: goldGlowTex,
              blending: THREE.AdditiveBlending,
              transparent: true,
              depthWrite: false,
              opacity: 0.85,
            })),
          );
          glowSprite.scale.set(isTopper ? 1.15 : 0.6, isTopper ? 1.15 : 0.6, 1);
          group.add(glowSprite);

          const beaconHalo = new THREE.Sprite(
            track(new THREE.SpriteMaterial({
              map: goldGlowTex,
              blending: THREE.AdditiveBlending,
              transparent: true,
              depthWrite: false,
              opacity: 0.82,
            })),
          );
          beaconHalo.scale.set(isTopper ? 0.85 : 0.58, isTopper ? 0.85 : 0.58, 1);
          group.add(beaconHalo);

          slotNodes.push({
            day: s.day,
            group,
            ornMesh,
            ornMat,
            readyMesh,
            capMesh,
            lockedMesh,
            glowSprite,
            beaconHalo,
            isTopper,
            baseEmissive,
          });
        }

        const syncVisuals = () => {
          const { currentDay: curDay, openedSet: opened, glowDays: glows } = stateRef.current;
          const starOpened = opened.has(25);
          starLight.intensity = starOpened ? 3.2 : 0.75;
          starCrossHaloMat.opacity = starOpened ? 0.95 : isDayUnlocked(25, curDay) ? 0.52 : 0.2;

          for (const n of slotNodes) {
            const isOpen = opened.has(n.day);
            const unlocked = isDayUnlocked(n.day, curDay);
            const hasRoutineGlow = isOpen && glows.has(n.day);

            n.ornMesh.visible = isOpen || n.isTopper;
            if (n.isTopper) {
              n.ornMat.emissiveIntensity = isOpen ? 1.25 : unlocked ? 0.58 : 0.22;
              n.ornMat.opacity = isOpen ? 1 : unlocked ? 0.9 : 0.52;
              n.ornMat.transparent = !isOpen;
            }
            if (n.readyMesh) n.readyMesh.visible = !isOpen && unlocked;
            if (n.capMesh) n.capMesh.visible = isOpen || unlocked;
            n.beaconHalo.visible = !isOpen && unlocked;
            n.lockedMesh.visible = !isOpen && !unlocked && !n.isTopper;

            n.glowSprite.visible = isOpen;
            if (isOpen && !n.isTopper) {
              const gScale = hasRoutineGlow ? 0.72 : 0.48;
              n.glowSprite.scale.set(gScale, gScale, 1);
              (n.glowSprite.material as InstanceType<typeof THREE.SpriteMaterial>).opacity = hasRoutineGlow ? 0.94 : 0.54;
            }
          }
        };
        syncVisualsRef.current = syncVisuals;
        syncVisuals();

        // 150 bông tuyết rơi mềm + 54 hạt bụi sao vàng xoắn bay lên đỉnh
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
          opacity: 0.78,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }));
        const updateDust = (t: number) => {
          const arr = dustGeo.attributes.position.array as Float32Array;
          for (let i = 0; i < dustCount; i++) {
            const p = (dustPhase[i] + t * 0.042) % 1;
            const y = -1.35 + p * 3.25;
            const r = treeRadiusAtY(y) + 0.34 + Math.sin(p * Math.PI) * 0.15;
            const a = p * Math.PI * 6 + i * 0.5;
            arr[i * 3] = Math.cos(a) * r;
            arr[i * 3 + 1] = y;
            arr[i * 3 + 2] = Math.sin(a) * r;
          }
          dustGeo.attributes.position.needsUpdate = true;
        };
        updateDust(0);
        treeGroup.add(new THREE.Points(dustGeo, dustMat));

        // Kéo xoay 360° theo trục X (không chặn cuộn dọc iOS pan-y) + raycast có che khuất tán thông + hover highlight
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

          for (let i = 0; i < fairySprites.length; i++) {
            const f = fairySprites[i];
            const pulse = 0.68 + 0.42 * Math.sin(tSec * 2.4 + f.phase);
            f.sprite.scale.set(f.base * pulse, f.base * pulse, 1);
          }

          const hoverLerp = Math.min(1, dt * 12);
          for (const n of slotNodes) {
            const isHovered = hoveredDay === n.day;
            const targetScale = isHovered ? 1.24 : 1.0;
            const curS = n.group.scale.x + (targetScale - n.group.scale.x) * hoverLerp;
            n.group.scale.setScalar(curS);

            if (n.isTopper) {
              n.ornMesh.rotation.y = tSec * 0.9;
              const sPulse = 1 + 0.1 * Math.sin(tSec * 2.6);
              starCrossHalo.scale.set(1.75 * sPulse, 1.75 * sPulse, 1);
            } else {
              if (n.beaconHalo.visible) {
                const bPulse = 0.84 + 0.3 * Math.sin(tSec * 3.2 + n.day);
                n.beaconHalo.scale.set(0.58 * bPulse, 0.58 * bPulse, 1);
              }
              if (n.ornMesh.visible) {
                n.ornMat.emissiveIntensity = isHovered ? n.baseEmissive + 0.5 : n.baseEmissive;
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
