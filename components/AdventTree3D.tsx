"use client";
/**
 * Cây thông Giáng sinh 3D tương tác bằng Three.js (tải lười khi mở Lịch Mùa Vọng):
 * - 6 tầng tán thông điêu khắc phủ tuyết, dây kim tuyến vàng xoắn ốc, 64 bóng đèn phát sáng & 130 hạt tuyết 3D
 * - 25 quả châu Mùa Vọng treo quanh tán cây (chạm để mở câu Kinh Thánh, có hào quang vàng khi đạt >=80% routine)
 * - Đỉnh Ngôi Sao Bê-lem toả tia sáng ngày 25/12, vuốt ngang để xoay 360° mượt mà.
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
        renderer.toneMappingExposure = 1.18;
        renderer.domElement.className = "advent-3d-canvas";
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        container.innerHTML = "";
        container.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 30);
        camera.position.set(0, 0.25, 6.2);
        camera.lookAt(0, 0.12, 0);

        // Theo dõi tài nguyên để giải phóng sạch khi unmount
        const disposables: { dispose: () => void }[] = [];
        const track = <T extends { dispose: () => void }>(obj: T): T => {
          disposables.push(obj);
          return obj;
        };

        // Texture hào quang tròn mềm (procedural, 100% offline)
        const makeGlowTexture = (inner: string, mid: string, outer: string) => {
          const c = document.createElement("canvas");
          c.width = 96;
          c.height = 96;
          const g = c.getContext("2d");
          if (g) {
            const grad = g.createRadialGradient(48, 48, 2, 48, 48, 46);
            grad.addColorStop(0, inner);
            grad.addColorStop(0.35, mid);
            grad.addColorStop(1, outer);
            g.fillStyle = grad;
            g.fillRect(0, 0, 96, 96);
          }
          return track(new THREE.CanvasTexture(c));
        };

        const warmGlowTex = makeGlowTexture("rgba(255,250,224,1)", "rgba(255,222,125,0.58)", "rgba(255,214,102,0)");
        const rubyGlowTex = makeGlowTexture("rgba(255,220,228,1)", "rgba(235,88,110,0.55)", "rgba(220,54,78,0)");
        const snowTex = makeGlowTexture("rgba(255,255,255,0.95)", "rgba(240,248,255,0.45)", "rgba(255,255,255,0)");
        const starBeamTex = makeGlowTexture("rgba(255,252,230,0.95)", "rgba(255,230,153,0.4)", "rgba(255,230,153,0)");

        // Ánh sáng ấm áp chuẩn màn hình OLED
        scene.add(new THREE.HemisphereLight(0xd9ecff, 0x16362b, 0.95));
        const moonLight = new THREE.DirectionalLight(0xfff4d6, 1.35);
        moonLight.position.set(3.2, 4.5, 4.2);
        scene.add(moonLight);

        const hearthLight = new THREE.PointLight(0xffcd6b, 2.0, 9);
        hearthLight.position.set(-1.6, -1.0, 2.8);
        scene.add(hearthLight);

        const starLight = new THREE.PointLight(0xffe699, 0.4, 7.5);
        starLight.position.set(0, 1.9, 0.6);
        scene.add(starLight);

        // Nhóm cây thông có thể xoay 360°
        const treeGroup = new THREE.Group();
        scene.add(treeGroup);

        // Đồi tuyết dưới gốc cây
        const snowBaseGeo = track(new THREE.SphereGeometry(1.75, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.48));
        snowBaseGeo.scale(1, 0.22, 1);
        const snowBaseMat = track(new THREE.MeshStandardMaterial({
          color: 0xf4eee2,
          roughness: 0.72,
          metalness: 0.05,
          emissive: 0x1c2c27,
        }));
        const snowBase = new THREE.Mesh(snowBaseGeo, snowBaseMat);
        snowBase.position.y = -1.78;
        treeGroup.add(snowBase);

        // Thân gỗ ấm áp
        const trunkGeo = track(new THREE.CylinderGeometry(0.18, 0.25, 0.62, 14));
        const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x623a22, roughness: 0.88 }));
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = -1.42;
        treeGroup.add(trunk);

        // 3 hộp quà nhỏ xinh dưới gốc cây
        const giftSpecs = [
          { x: -0.62, z: 0.68, w: 0.34, h: 0.26, d: 0.34, col: 0xb82d40, rib: 0xffe699, rot: 0.3 },
          { x: 0.58, z: 0.62, w: 0.3, h: 0.22, d: 0.28, col: 0xe5b55c, rib: 0xb82d40, rot: -0.4 },
          { x: 0.08, z: -0.78, w: 0.32, h: 0.24, d: 0.32, col: 0xfff5e4, rib: 0x245646, rot: 0.6 },
        ];
        for (const g of giftSpecs) {
          const box = new THREE.Mesh(
            track(new THREE.BoxGeometry(g.w, g.h, g.d)),
            track(new THREE.MeshStandardMaterial({ color: g.col, roughness: 0.45, metalness: 0.15 })),
          );
          box.position.set(g.x, -1.5 + g.h / 2, g.z);
          box.rotation.y = g.rot;
          const rib1 = new THREE.Mesh(
            track(new THREE.BoxGeometry(g.w + 0.015, g.h + 0.015, 0.055)),
            track(new THREE.MeshStandardMaterial({ color: g.rib, roughness: 0.3, metalness: 0.45 })),
          );
          const rib2 = new THREE.Mesh(
            track(new THREE.BoxGeometry(0.055, g.h + 0.015, g.d + 0.015)),
            track(new THREE.MeshStandardMaterial({ color: g.rib, roughness: 0.3, metalness: 0.45 })),
          );
          box.add(rib1, rib2);
          treeGroup.add(box);
        }

        // 6 tầng tán thông điêu khắc uốn lượn & phủ tuyết ở viền lá
        const tierConfigs = [
          { y: -1.04, h: 0.88, rBot: 1.46, rTop: 0.58, lobes: 11, col: 0x0e3b2e },
          { y: -0.52, h: 0.84, rBot: 1.24, rTop: 0.48, lobes: 10, col: 0x134737 },
          { y: -0.02, h: 0.8, rBot: 1.02, rTop: 0.38, lobes: 9, col: 0x185341 },
          { y: 0.44, h: 0.74, rBot: 0.8, rTop: 0.28, lobes: 8, col: 0x1e604b },
          { y: 0.88, h: 0.66, rBot: 0.58, rTop: 0.18, lobes: 7, col: 0x266e57 },
          { y: 1.28, h: 0.6, rBot: 0.36, rTop: 0.03, lobes: 6, col: 0x2f7d64 },
        ];
        const snowTipColor = new THREE.Color(0xeef5f2);
        const pineMat = track(new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.72,
          metalness: 0.06,
          flatShading: true,
        }));
        const pineMeshes: InstanceType<typeof THREE.Mesh>[] = [];

        tierConfigs.forEach((t, ti) => {
          const geo = track(new THREE.CylinderGeometry(t.rTop, t.rBot, t.h, 36, 4));
          const pos = geo.attributes.position;
          const colors = new Float32Array(pos.count * 3);
          const baseCol = new THREE.Color(t.col);
          const tmpCol = new THREE.Color();

          for (let i = 0; i < pos.count; i++) {
            const vx = pos.getX(i);
            const vy = pos.getY(i);
            const vz = pos.getZ(i);
            const angle = Math.atan2(vz, vx);
            const normalizedY = (vy + t.h / 2) / t.h; // 0 = mép dưới, 1 = đỉnh tầng
            const boughWave = Math.sin(angle * t.lobes + ti * 0.9) * 0.08 * (1 - normalizedY);
            const rScale = 1 + boughWave;
            const droop = (1 - normalizedY) * -0.045 * (0.5 + 0.5 * Math.sin(angle * t.lobes + ti * 0.9));
            pos.setXYZ(i, vx * rScale, vy + droop, vz * rScale);

            const snowMix = Math.max(0, (1 - normalizedY) * 0.48 * Math.max(0, Math.sin(angle * t.lobes + ti * 0.9) * 0.6 + 0.4));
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

        // Dây kim tuyến champagne-gold xoắn ốc quanh cây
        const ribbonPts: InstanceType<typeof THREE.Vector3>[] = [];
        for (let i = 0; i <= 110; i++) {
          const p = i / 110;
          const y = -1.32 + p * 2.78;
          const r = treeRadiusAtY(y) + 0.06;
          const a = p * Math.PI * 2 * 4.5;
          ribbonPts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
        }
        const ribbonCurve = new THREE.CatmullRomCurve3(ribbonPts);
        const ribbonGeo = track(new THREE.TubeGeometry(ribbonCurve, 130, 0.022, 6, false));
        const ribbonMat = track(new THREE.MeshStandardMaterial({
          color: 0xf4cb78,
          emissive: 0x694711,
          emissiveIntensity: 0.55,
          roughness: 0.24,
          metalness: 0.78,
        }));
        treeGroup.add(new THREE.Mesh(ribbonGeo, ribbonMat));

        // 64 bóng đèn cổ tích phát sáng dịu nhấp nháy dọc tán cây
        const fairySprites: { sprite: InstanceType<typeof THREE.Sprite>; phase: number; base: number }[] = [];
        for (let i = 0; i < 64; i++) {
          const p = (i + 0.5) / 64;
          const y = -1.3 + p * 2.75;
          const r = treeRadiusAtY(y) + 0.09;
          const a = p * Math.PI * 2 * 5.2 + 0.55;
          const isRuby = i % 5 === 2;
          const mat = track(new THREE.SpriteMaterial({
            map: isRuby ? rubyGlowTex : warmGlowTex,
            blending: THREE.AdditiveBlending,
            transparent: true,
            depthWrite: false,
            opacity: 0.85,
          }));
          const sp = new THREE.Sprite(mat);
          sp.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
          const base = isRuby ? 0.2 : 0.23;
          sp.scale.set(base, base, 1);
          treeGroup.add(sp);
          fairySprites.push({ sprite: sp, phase: i * 0.7, base });
        }

        // Tạo hình học Ngôi Sao 5 cánh điêu khắc nổi 3D
        const makeStarGeo = (outerR: number, innerR: number, depth: number) => {
          const shape = new THREE.Shape();
          for (let i = 0; i < 10; i++) {
            const rad = i % 2 === 0 ? outerR : innerR;
            const ang = (i * Math.PI) / 5 - Math.PI / 2;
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
            bevelSize: depth * 0.28,
            bevelSegments: 2,
          });
          geo.center();
          return track(geo);
        };

        const bigStarGeo = makeStarGeo(0.28, 0.12, 0.06);
        const miniStarGeo = makeStarGeo(0.11, 0.05, 0.03);
        const sphereOrnGeo = track(new THREE.SphereGeometry(0.105, 20, 16));
        const diamondOrnGeo = track(new THREE.OctahedronGeometry(0.115, 0));
        const capGeo = track(new THREE.CylinderGeometry(0.032, 0.036, 0.045, 10));
        const capMat = track(new THREE.MeshStandardMaterial({ color: 0xf4cb78, metalness: 0.85, roughness: 0.2 }));
        const hitGeo = track(new THREE.SphereGeometry(0.24, 10, 8));
        const hitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
        const beaconGeo = track(new THREE.SphereGeometry(0.062, 12, 10));
        const lockedGeo = track(new THREE.SphereGeometry(0.032, 8, 8));

        // 25 vị trí quả châu Mùa Vọng tương tác + hào quang routine
        const slots = advent3DPositions();
        const hitMeshes: InstanceType<typeof THREE.Mesh>[] = [];
        type SlotNode = {
          day: number;
          ornMesh: InstanceType<typeof THREE.Mesh>;
          ornMat: InstanceType<typeof THREE.MeshStandardMaterial>;
          capMesh?: InstanceType<typeof THREE.Mesh>;
          beaconMesh: InstanceType<typeof THREE.Mesh>;
          lockedMesh: InstanceType<typeof THREE.Mesh>;
          glowSprite: InstanceType<typeof THREE.Sprite>;
          beaconHalo: InstanceType<typeof THREE.Sprite>;
          isTopper: boolean;
        };
        const slotNodes: SlotNode[] = [];

        // Hào quang mở rộng đặc biệt cho Ngôi Sao Bê-lem ngày 25
        const starBigHaloMat = track(new THREE.SpriteMaterial({
          map: starBeamTex,
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
          opacity: 0.2,
        }));
        const starBigHalo = new THREE.Sprite(starBigHaloMat);
        starBigHalo.position.set(0, 1.78, 0);
        starBigHalo.scale.set(1.25, 1.25, 1);
        treeGroup.add(starBigHalo);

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
          const ornMat = track(new THREE.MeshStandardMaterial({
            color: s.color,
            emissive: s.emissive,
            emissiveIntensity: isTopper ? 0.7 : 0.35,
            roughness: isTopper ? 0.14 : 0.2,
            metalness: isTopper ? 0.85 : 0.55,
          }));
          const ornMesh = new THREE.Mesh(ornGeo, ornMat);
          group.add(ornMesh);

          let capMesh: InstanceType<typeof THREE.Mesh> | undefined;
          if (!isTopper) {
            capMesh = new THREE.Mesh(capGeo, capMat);
            capMesh.position.y = 0.11;
            group.add(capMesh);
          }

          const beaconMesh = new THREE.Mesh(
            beaconGeo,
            track(new THREE.MeshStandardMaterial({
              color: 0xffe699,
              emissive: 0xffc845,
              emissiveIntensity: 0.9,
              roughness: 0.2,
            })),
          );
          group.add(beaconMesh);

          const lockedMesh = new THREE.Mesh(
            lockedGeo,
            track(new THREE.MeshStandardMaterial({
              color: 0xe6f0ec,
              emissive: 0x5c7c72,
              emissiveIntensity: 0.25,
              transparent: true,
              opacity: 0.52,
            })),
          );
          group.add(lockedMesh);

          const glowSprite = new THREE.Sprite(
            track(new THREE.SpriteMaterial({
              map: warmGlowTex,
              blending: THREE.AdditiveBlending,
              transparent: true,
              depthWrite: false,
              opacity: 0.85,
            })),
          );
          glowSprite.scale.set(isTopper ? 0.95 : 0.48, isTopper ? 0.95 : 0.48, 1);
          group.add(glowSprite);

          const beaconHalo = new THREE.Sprite(
            track(new THREE.SpriteMaterial({
              map: warmGlowTex,
              blending: THREE.AdditiveBlending,
              transparent: true,
              depthWrite: false,
              opacity: 0.65,
            })),
          );
          beaconHalo.scale.set(isTopper ? 0.65 : 0.36, isTopper ? 0.65 : 0.36, 1);
          group.add(beaconHalo);

          slotNodes.push({ day: s.day, ornMesh, ornMat, capMesh, beaconMesh, lockedMesh, glowSprite, beaconHalo, isTopper });
        }

        const syncVisuals = () => {
          const { currentDay: curDay, openedSet: opened, glowDays: glows } = stateRef.current;
          const starOpened = opened.has(25);
          starLight.intensity = starOpened ? 2.6 : 0.45;
          starBigHaloMat.opacity = starOpened ? 0.82 : isDayUnlocked(25, curDay) ? 0.35 : 0.1;

          for (const n of slotNodes) {
            const isOpen = opened.has(n.day);
            const unlocked = isDayUnlocked(n.day, curDay);
            n.ornMesh.visible = isOpen || n.isTopper;
            if (n.isTopper) {
              n.ornMat.emissiveIntensity = isOpen ? 1.15 : unlocked ? 0.45 : 0.12;
              n.ornMat.opacity = isOpen ? 1 : unlocked ? 0.85 : 0.42;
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

        // 130 hạt tuyết & bụi sao vàng rơi nhẹ trong không gian 3D
        const snowCount = 130;
        const snowPos = new Float32Array(snowCount * 3);
        const snowSpeeds = new Float32Array(snowCount);
        for (let i = 0; i < snowCount; i++) {
          snowPos[i * 3] = (Math.random() - 0.5) * 6.4;
          snowPos[i * 3 + 1] = (Math.random() - 0.5) * 4.6;
          snowPos[i * 3 + 2] = (Math.random() - 0.5) * 4.8;
          snowSpeeds[i] = 0.004 + Math.random() * 0.008;
        }
        const snowGeo = track(new THREE.BufferGeometry());
        snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
        const snowMat = track(new THREE.PointsMaterial({
          map: snowTex,
          color: 0xfffaf0,
          size: 0.14,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }));
        const snowPoints = new THREE.Points(snowGeo, snowMat);
        scene.add(snowPoints);

        // Xử lý kéo xoay 360° theo trục X (không chặn cuộn dọc iOS pan-y) + raycast có che khuất tán thông
        const raycaster = new THREE.Raycaster();
        const pointer = new THREE.Vector2();
        const rayTargets: InstanceType<typeof THREE.Object3D>[] = [...hitMeshes, ...pineMeshes];
        let activePointerId: number | null = null;
        let axis: "none" | "x" | "y" = "none";
        let startX = 0;
        let startY = 0;
        let lastX = 0;
        let moved = 0;
        let velocity = 0; // rad/s (độc lập tần số quét 60Hz/120Hz)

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
              const nearest = hits[0];
              const day = nearest.object.userData?.day;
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

        // Resize tự động theo container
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

        // Vòng lặp hoạt ảnh dừng hẳn khi ẩn tab hoặc đang mở thẻ đọc (0% GPU khi tạm dừng)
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

          // Nhấp nháy đèn cổ tích
          for (let i = 0; i < fairySprites.length; i++) {
            const f = fairySprites[i];
            const pulse = 0.72 + 0.35 * Math.sin(tSec * 2.1 + f.phase);
            f.sprite.scale.set(f.base * pulse, f.base * pulse, 1);
          }

          // Xoay nhẹ Ngôi Sao Bê-lem & nhấp nháy đèn chờ mở
          for (const n of slotNodes) {
            if (n.isTopper) {
              n.ornMesh.rotation.y = tSec * 0.9;
              const sPulse = 1 + 0.08 * Math.sin(tSec * 2.4);
              starBigHalo.scale.set(1.25 * sPulse, 1.25 * sPulse, 1);
            } else if (n.beaconHalo.visible) {
              const bPulse = 0.85 + 0.25 * Math.sin(tSec * 3.1 + n.day);
              n.beaconHalo.scale.set(0.36 * bPulse, 0.36 * bPulse, 1);
            }
          }

          // Tuyết rơi 3D xoay nhẹ (chuẩn hoá theo dt cho 60Hz & 120Hz ProMotion)
          const posArr = snowGeo.attributes.position.array as Float32Array;
          for (let i = 0; i < snowCount; i++) {
            posArr[i * 3 + 1] -= snowSpeeds[i] * (dt * 60);
            posArr[i * 3] += Math.sin(tSec * 0.8 + i) * 0.11 * dt;
            if (posArr[i * 3 + 1] < -2.3) {
              posArr[i * 3 + 1] = 2.3;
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

        // Vẽ khung hình đầu tiên ngay lập tức (kể cả khi đang mở thẻ đọc initialDay)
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
