import * as THREE from 'three';
import {
  getEchoPreview,
  getSwapEndpoints,
  getValidSwapTargets,
  posKey,
  samePos,
} from '../core/engine.ts';
import type {
  ChannelId,
  GameSnapshot,
  LevelDef,
  Pos,
  RegionId,
} from '../core/types.ts';
import { REGIONS, type RegionPalette } from '../data/regions.ts';
import {
  createClockFaceTexture,
  createGlowTexture,
  createMasonryTexture,
  createPlateSymbolTexture,
  createSkyGradientTexture,
  createStoneTexture,
} from './textures.ts';

export interface SceneCallbacks {
  onTileTap: (pos: Pos) => void;
  onShadowTap: (shadowId: string) => void;
  onPlayerTap: () => void;
}

interface Tween {
  t: number;
  dur: number;
  update: (k: number) => void;
  done?: () => void;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale0: number;
}

interface GateVisual {
  group: THREE.Group;
  bar: THREE.Mesh;
  glow: THREE.Mesh;
  channel: ChannelId;
  openProgress: number;
}

interface PlateVisual {
  mesh: THREE.Mesh;
  channel: ChannelId;
  kind: 'plate' | 'echo_plate' | 'shadow_plate';
  pos: Pos;
  active: boolean;
  texOn: THREE.CanvasTexture;
  texOff: THREE.CanvasTexture;
}

interface ShadowVisual {
  id: string;
  kind: 'twin' | 'bridge';
  group: THREE.Group;
  frame: THREE.Mesh;
  targetPos: THREE.Vector3;
  visualPos: THREE.Vector3;
}

const TILE_SIZE = 1.0;
const FLOOR_THICK = 0.72;
const CHANNEL_COLORS: Record<ChannelId, number> = {
  amber: 0xf4b654,
  cyan: 0x4ef2e8,
  violet: 0xc293ff,
};

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/** Build the iconic hooded cloaked traveler character mesh */
function buildTravelerMesh(variant: 'player' | 'echo' | 'twin'): THREE.Group {
  const g = new THREE.Group();

  const bodyMat =
    variant === 'player'
      ? new THREE.MeshStandardMaterial({
          color: 0xf7efe4,
          roughness: 0.65,
          metalness: 0.04,
          emissive: 0x2e231c,
          emissiveIntensity: 0.18,
        })
      : variant === 'echo'
        ? new THREE.MeshStandardMaterial({
            color: 0x62f4ff,
            emissive: 0x28d6e8,
            emissiveIntensity: 1.05,
            roughness: 0.2,
            metalness: 0.1,
            transparent: true,
            opacity: 0.72,
          })
        : new THREE.MeshStandardMaterial({
            color: 0x1e1b2d,
            emissive: 0x2b2042,
            emissiveIntensity: 0.4,
            roughness: 0.9,
            metalness: 0.15,
          });

  // Flowing cloak cone
  const cloak = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.66, 16, 1, false),
    bodyMat
  );
  cloak.position.y = 0.34;
  cloak.castShadow = variant !== 'echo';
  cloak.receiveShadow = true;
  g.add(cloak);

  // Rounded mantle/shoulders
  const shoulders = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 16, 12),
    bodyMat
  );
  shoulders.scale.set(1.05, 0.72, 1.05);
  shoulders.position.y = 0.5;
  shoulders.castShadow = variant !== 'echo';
  g.add(shoulders);

  // Hood
  const hood = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 18, 14),
    bodyMat
  );
  hood.scale.set(1, 1.08, 1.08);
  hood.position.y = 0.74;
  hood.castShadow = variant !== 'echo';
  g.add(hood);

  // Pointed hood tip leaning slightly back
  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.28, 12),
    bodyMat
  );
  tip.position.set(0, 0.92, -0.1);
  tip.rotation.x = -0.58;
  g.add(tip);

  // Dark inner face opening
  const faceMat = new THREE.MeshBasicMaterial({
    color: variant === 'echo' ? 0x0b5266 : 0x13111c,
    transparent: variant === 'echo',
    opacity: variant === 'echo' ? 0.85 : 1,
  });
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), faceMat);
  face.scale.set(0.92, 0.82, 0.6);
  face.position.set(0, 0.72, 0.12);
  g.add(face);

  // Glowing eyes
  const eyeColor =
    variant === 'player' ? 0xffdfa0 : variant === 'echo' ? 0xe0ffff : 0xffcf6e;
  const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColor });
  const eyeGeo = new THREE.SphereGeometry(0.028, 8, 8);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.048, 0.73, 0.195);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.048, 0.73, 0.195);
  g.add(eyeL, eyeR);

  // Player carries a warm glowing lantern!
  if (variant === 'player') {
    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.155, 0.032, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0x3b8f9c, roughness: 0.7 })
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.56;
    g.add(scarf);

    const lantern = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.075, 0),
      new THREE.MeshBasicMaterial({ color: 0xffdf8e })
    );
    lantern.position.set(0.24, 0.42, 0.16);
    g.add(lantern);

    const lLight = new THREE.PointLight(0xffcb78, 1.4, 4.2, 1.8);
    lLight.position.set(0.24, 0.48, 0.2);
    g.add(lLight);
  }

  // Soft floor ring halo for echo
  if (variant === 'echo') {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.41, 28),
      new THREE.MeshBasicMaterial({
        color: 0x62f4ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    g.add(ring);
  }

  // Grounding contact shadow disc for player & twin
  if (variant !== 'echo') {
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(variant === 'twin' ? 0.34 : 0.28, 20),
      new THREE.MeshBasicMaterial({
        color: variant === 'twin' ? 0x0e0b1a : 0x1a152e,
        transparent: true,
        opacity: variant === 'twin' ? 0.65 : 0.36,
      })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.02;
    g.add(disc);
  }

  return g;
}

/** Build a crisp glowing square frame that identifies interactive shadow objects */
function buildGoldFrame(size = 0.92, color = 0xffd466, thickness = 0.085): THREE.Mesh {
  const outer = size / 2;
  const inner = outer - thickness;
  const shape = new THREE.Shape();
  shape.moveTo(-outer, -outer);
  shape.lineTo(outer, -outer);
  shape.lineTo(outer, outer);
  shape.lineTo(-outer, outer);
  shape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-inner, -inner);
  hole.lineTo(inner, -inner);
  hole.lineTo(inner, inner);
  hole.lineTo(-inner, inner);
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ShapeGeometry(shape);
  const mat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.96,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.068;
  return mesh;
}

export class AfterimageScene {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  private rootGroup = new THREE.Group();
  private levelGroup = new THREE.Group();
  private bgGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private overlayGroup = new THREE.Group();
  private trailGroup = new THREE.Group();

  private pickables: THREE.Object3D[] = [];
  private plates: PlateVisual[] = [];
  private gates: GateVisual[] = [];
  private shadows = new Map<string, ShadowVisual>();
  private conduits: Array<{ mesh: THREE.Mesh; channel: ChannelId }> = [];

  private playerGroup: THREE.Group | null = null;
  private echoGroup: THREE.Group | null = null;
  private exitSwirl: THREE.Mesh | null = null;
  private exitGlowSprite: THREE.Sprite | null = null;
  private exitLight: THREE.PointLight | null = null;
  private hintMarker: THREE.Mesh | null = null;
  private skyMesh: THREE.Mesh | null = null;
  private armillary: THREE.Group | null = null;
  private gears: Array<{ mesh: THREE.Mesh; speed: number }> = [];
  private pendulum: THREE.Group | null = null;
  private floatingIslands: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
  private motes: THREE.Points | null = null;

  private level: LevelDef | null = null;
  private snapshot: GameSnapshot | null = null;
  private selectedId: string | null = null;
  private hintAltPos: Pos | null = null;

  private cameraAngle = Math.PI * 0.25; // classic 45° isometric angle
  private targetCameraAngle = Math.PI * 0.25;
  private zoomSize = 6.6;

  private playerVisualPos = new THREE.Vector3();
  private playerTargetPos = new THREE.Vector3();
  private echoVisualPos = new THREE.Vector3();
  private echoTargetPos = new THREE.Vector3();
  private playerFacing = 0;

  private tweens: Tween[] = [];
  private particles: Particle[] = [];
  private clock = new THREE.Clock();
  private rafId = 0;
  private disposed = false;

  // Pointer drag vs tap tracking
  private isPointerDown = false;
  private pointerStartX = 0;
  private pointerStartY = 0;
  private pointerMoved = false;
  private dragStartAngle = 0;

  // Hover tile indicator
  private hoverRing: THREE.Mesh;
  private glowTex: THREE.CanvasTexture;
  private ambientLight: THREE.AmbientLight;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x2c2957, 0.013);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const aspect = w / h;
    this.camera = new THREE.OrthographicCamera(
      -this.zoomSize * aspect,
      this.zoomSize * aspect,
      this.zoomSize,
      -this.zoomSize,
      0.1,
      140
    );

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    // Lights
    this.ambientLight = new THREE.AmbientLight(0x8d93d6, 0.65);
    this.hemiLight = new THREE.HemisphereLight(0x7e8dd4, 0x24213e, 0.72);
    this.sunLight = new THREE.DirectionalLight(0xffe0b3, 1.55);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.left = -11;
    this.sunLight.shadow.camera.right = 11;
    this.sunLight.shadow.camera.top = 11;
    this.sunLight.shadow.camera.bottom = -11;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 40;
    this.sunLight.shadow.bias = -0.0005;
    this.rimLight = new THREE.DirectionalLight(0x48d6cf, 0.9);
    this.rimLight.position.set(10, 6, -9);

    this.scene.add(this.ambientLight, this.hemiLight, this.sunLight, this.rimLight);
    this.scene.add(this.bgGroup, this.rootGroup);
    this.rootGroup.add(this.levelGroup, this.trailGroup, this.overlayGroup, this.fxGroup);

    this.glowTex = createGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)');

    this.hoverRing = buildGoldFrame(0.94, 0xffffff);
    this.hoverRing.visible = false;
    (this.hoverRing.material as THREE.MeshBasicMaterial).opacity = 0.38;
    this.overlayGroup.add(this.hoverRing);

    this.updateCameraPosition();
    this.bindEvents();
    this.animate();
  }

  private gridToWorld(level: LevelDef, p: Pos): THREE.Vector3 {
    return new THREE.Vector3(
      (p.x - (level.width - 1) / 2) * TILE_SIZE,
      0,
      (p.y - (level.height - 1) / 2) * TILE_SIZE
    );
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.style.touchAction = 'none';

    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('resize', this.handleResize);
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / h;
    this.camera.left = -this.zoomSize * aspect;
    this.camera.right = this.zoomSize * aspect;
    this.camera.top = this.zoomSize;
    this.camera.bottom = -this.zoomSize;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private setPointerNDC(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.isPointerDown = true;
    this.pointerStartX = e.clientX;
    this.pointerStartY = e.clientY;
    this.pointerMoved = false;
    this.dragStartAngle = this.targetCameraAngle;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    this.setPointerNDC(e.clientX, e.clientY);
    if (this.isPointerDown) {
      const dx = e.clientX - this.pointerStartX;
      const dy = e.clientY - this.pointerStartY;
      if (Math.hypot(dx, dy) > 9) {
        this.pointerMoved = true;
        this.targetCameraAngle = this.dragStartAngle - dx * 0.0065;
      }
      return;
    }

    // Hover feedback for mouse users
    if (!this.level) return;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    if (hits.length > 0) {
      const ud = hits[0].object.userData;
      if (ud.kind === 'tile' || ud.kind === 'shadow' || ud.kind === 'player') {
        const p: Pos = ud.pos ?? (ud.shadowId ? this.snapshot?.shadows.find((s) => s.id === ud.shadowId)?.pos : this.snapshot?.player);
        if (p && this.level) {
          const wp = this.gridToWorld(this.level, p);
          this.hoverRing.position.set(wp.x, 0.045, wp.z);
          this.hoverRing.visible = true;
          this.renderer.domElement.style.cursor = 'pointer';
          return;
        }
      }
    }
    this.hoverRing.visible = false;
    this.renderer.domElement.style.cursor = 'grab';
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.isPointerDown) return;
    this.isPointerDown = false;
    if (this.pointerMoved || !this.level || !this.snapshot) return;

    this.setPointerNDC(e.clientX, e.clientY);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    if (hits.length === 0) return;

    // Prioritize interactive shadows & player over the tile underneath!
    const shadowHit = hits.find((h) => h.object.userData.kind === 'shadow');
    const playerHit = hits.find((h) => h.object.userData.kind === 'player');
    const tileHit = hits.find((h) => h.object.userData.kind === 'tile');

    if (playerHit) {
      this.callbacks.onPlayerTap();
      return;
    }
    if (shadowHit) {
      this.callbacks.onShadowTap(shadowHit.object.userData.shadowId as string);
      return;
    }
    if (tileHit) {
      this.callbacks.onTileTap(tileHit.object.userData.pos as Pos);
    }
  };

  public rotateCameraQuarter(): void {
    this.targetCameraAngle += Math.PI / 2;
  }

  public setRegionShowcase(region: RegionId): void {
    this.applyRegionEnvironment(REGIONS[region]);
  }

  private clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
    }
  }

  private applyRegionEnvironment(pal: RegionPalette): void {
    this.clearGroup(this.bgGroup);
    this.armillary = null;
    this.gears = [];
    this.pendulum = null;
    this.floatingIslands = [];
    this.motes = null;

    this.scene.fog = new THREE.FogExp2(pal.fogColor, pal.fogDensity);
    this.ambientLight.color.set(pal.ambientColor);
    this.ambientLight.intensity = pal.ambientIntensity;
    this.hemiLight.color.set(pal.hemiSky);
    this.hemiLight.groundColor.set(pal.hemiGround);
    this.hemiLight.intensity = pal.hemiIntensity;
    this.sunLight.color.set(pal.sunColor);
    this.sunLight.intensity = pal.sunIntensity;
    this.sunLight.position.set(...pal.sunPos);
    this.rimLight.color.set(pal.rimColor);
    this.rimLight.intensity = pal.rimIntensity;

    // Sky dome gradient
    const skyTex = createSkyGradientTexture(pal.skyTop, pal.skyMid, pal.skyBottom);
    const skyGeo = new THREE.SphereGeometry(65, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.bgGroup.add(this.skyMesh);

    // Moon disk — framed in upper-left background along camera sightline
    if (pal.moonVisible) {
      const moon = new THREE.Mesh(
        new THREE.CircleGeometry(pal.id === 'twilight_sanctum' ? 2.6 : 1.9, 32),
        new THREE.MeshBasicMaterial({ color: pal.moonColor, fog: false, transparent: true, opacity: 0.88 })
      );
      moon.position.set(-14.5, 4.8, -8.5);
      moon.lookAt(16, 12, 16);
      this.bgGroup.add(moon);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: pal.moonColor,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
          fog: false,
        })
      );
      halo.position.copy(moon.position);
      halo.scale.set(11, 11, 1);
      this.bgGroup.add(halo);
    }

    // Soft dreamy horizon clouds strictly below the floating island deck
    const cloudMat = new THREE.MeshStandardMaterial({
      color: pal.cloudColor,
      roughness: 1,
      metalness: 0,
      transparent: true,
      opacity: 0.34,
    });
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2;
      const dist = 8.5 + (i % 3) * 3.8;
      const cg = new THREE.Group();
      const puffs = 2 + (i % 2);
      for (let p = 0; p < puffs; p++) {
        const s = 1.6 + (p === 0 ? 0.8 : 0.2);
        const m = new THREE.Mesh(new THREE.SphereGeometry(s, 14, 10), cloudMat);
        m.scale.set(1.65, 0.38, 1.25);
        m.position.set((p - 0.5) * 1.9, (p % 2) * 0.22, (p % 2 - 0.5) * 0.6);
        cg.add(m);
      }
      const baseY = -4.6 - (i % 3) * 1.25;
      cg.position.set(Math.cos(angle) * dist, baseY, Math.sin(angle) * dist);
      this.bgGroup.add(cg);
      this.floatingIslands.push({ group: cg, baseY, phase: i * 0.9 });
    }

    // Distant floating ruin islands gently framing the left/right edges below horizon
    const islandMat = new THREE.MeshStandardMaterial({
      color: pal.wallSide,
      roughness: 0.9,
      metalness: 0.05,
    });
    const islandSpots: Array<[number, number, number, number]> = [
      [-10.2, -2.8, 0.8, 0.72],
      [1.2, -2.9, -11.0, 0.68],
      [-7.8, -3.5, -7.2, 0.58],
    ];
    for (const [idx, [x, y, z, sc]] of islandSpots.entries()) {
      const ig = new THREE.Group();
      const rock = new THREE.Mesh(new THREE.ConeGeometry(1.4 * sc, 2.5 * sc, 6), islandMat);
      rock.rotation.x = Math.PI;
      rock.position.y = -1.25 * sc;
      ig.add(rock);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.0 * sc, 0.3 * sc, 2.0 * sc), islandMat);
      ig.add(cap);

      const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.28 * sc, 1.5 * sc, 0.28 * sc), islandMat);
      p1.position.set(-0.5 * sc, 0.85 * sc, 0);
      const p2 = p1.clone();
      p2.position.x = 0.5 * sc;
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.45 * sc, 0.22 * sc, 0.34 * sc), islandMat);
      lintel.position.set(0, 1.65 * sc, 0);
      ig.add(p1, p2, lintel);

      ig.position.set(x, y, z);
      this.bgGroup.add(ig);
      this.floatingIslands.push({ group: ig, baseY: y, phase: idx * 1.6 });
    }

    // REGION-SPECIFIC HERO MONUMENT (centered cleanly behind the island!)
    if (pal.id === 'delay_temple') {
      // Giant brass armillary sphere enclosing a glowing cyan hourglass (photo-1.jpg!)
      const arm = new THREE.Group();
      const brass = new THREE.MeshStandardMaterial({
        color: 0xd9ad5c,
        metalness: 0.72,
        roughness: 0.28,
        emissive: 0x3b2a10,
        emissiveIntensity: 0.28,
      });
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.08, 10, 48), brass);
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.065, 10, 42), brass);
      r2.rotation.y = Math.PI / 3;
      const r3 = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.05, 10, 36), brass);
      r3.rotation.x = Math.PI / 3;
      arm.add(r1, r2, r3);

      const glassMat = new THREE.MeshStandardMaterial({
        color: 0x6ef6e7,
        emissive: 0x22bdb5,
        emissiveIntensity: 0.95,
        transparent: true,
        opacity: 0.72,
      });
      const coneTop = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.62, 12), glassMat);
      coneTop.rotation.x = Math.PI;
      coneTop.position.y = 0.34;
      const coneBot = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.62, 12), glassMat);
      coneBot.position.y = -0.34;
      arm.add(coneTop, coneBot);

      arm.position.set(-1.6, 1.35, -6.4);
      this.bgGroup.add(arm);
      this.armillary = arm;
    } else if (pal.id === 'shadow_observatory') {
      // Interlocking brass clockwork gears + swinging pendulum (photo-2.jpg!)
      const brass = new THREE.MeshStandardMaterial({
        color: 0xd9a84f,
        metalness: 0.6,
        roughness: 0.34,
        emissive: 0x3a280b,
        emissiveIntensity: 0.28,
      });
      const gearSpecs: Array<[number, number, number, number, number]> = [
        [-6.6, 0.8, -1.8, 1.15, 0.24],
        [-5.2, 2.0, -3.4, 0.82, -0.38],
        [-1.8, 1.2, -6.2, 1.05, -0.2],
      ];
      for (const [x, y, z, r, spd] of gearSpecs) {
        const gear = this.buildGearMesh(r, brass);
        gear.position.set(x, y, z);
        gear.lookAt(16, 12, 16);
        this.bgGroup.add(gear);
        this.gears.push({ mesh: gear, speed: spd });
      }

      const pend = new THREE.Group();
      pend.position.set(-3.6, 2.6, -5.0);
      pend.lookAt(16, 12, 16);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.2, 8), brass);
      rod.position.y = -1.1;
      const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 20), brass);
      bob.rotation.x = Math.PI / 2;
      bob.position.y = -2.2;
      pend.add(rod, bob);
      this.bgGroup.add(pend);
      this.pendulum = pend;
    } else if (pal.id === 'twilight_sanctum') {
      // Distant soft clock tower silhouette framed in the upper sky behind the island (photo-3.jpg!)
      const tower = new THREE.Group();
      const stone = new THREE.MeshStandardMaterial({
        color: 0x766894,
        roughness: 0.9,
        transparent: true,
        opacity: 0.86,
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 4.4, 1.6), stone);
      body.position.y = 0.0;
      tower.add(body);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.35, 4), stone);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 2.85;
      tower.add(roof);

      const clockTex = createClockFaceTexture();
      const face = new THREE.Mesh(
        new THREE.CircleGeometry(0.58, 28),
        new THREE.MeshBasicMaterial({ map: clockTex, fog: false })
      );
      face.position.set(0, 1.15, 0.82);
      tower.add(face);

      // Subtle royal crimson banners beside the tower
      const bannerMat = new THREE.MeshStandardMaterial({ color: 0x994a63, roughness: 0.85 });
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.25, 0.05), bannerMat);
      b1.position.set(-1.12, 0.85, 0.2);
      const b2 = b1.clone();
      b2.position.x = -1.55;
      b2.scale.y = 0.78;
      tower.add(b1, b2);

      tower.position.set(-6.0, -0.5, -2.0);
      tower.lookAt(16, -0.5, 16);
      this.bgGroup.add(tower);
    }

    // Floating dust motes / fireflies
    const count = 90;
    const posArr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      posArr[i * 3] = (Math.random() - 0.5) * 18;
      posArr[i * 3 + 1] = Math.random() * 7 - 1.5;
      posArr[i * 3 + 2] = (Math.random() - 0.5) * 18;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    const pMat = new THREE.PointsMaterial({
      color: pal.accentGlow,
      size: 0.14,
      transparent: true,
      opacity: 0.72,
      map: this.glowTex,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.motes = new THREE.Points(pGeo, pMat);
    this.bgGroup.add(this.motes);
  }

  private buildGearMesh(radius: number, mat: THREE.Material): THREE.Mesh {
    const teeth = 12;
    const shape = new THREE.Shape();
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i / (teeth * 2)) * Math.PI * 2;
      const r = i % 2 === 0 ? radius : radius * 0.84;
      if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    shape.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, 0, radius * 0.42, 0, Math.PI * 2, true);
    shape.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: false });
    return new THREE.Mesh(geo, mat);
  }

  public loadLevel(level: LevelDef, snapshot: GameSnapshot): void {
    this.level = level;
    this.snapshot = snapshot;
    this.selectedId = null;
    this.hintAltPos = null;
    this.tweens = [];

    const pal = REGIONS[level.region];
    this.applyRegionEnvironment(pal);

    // Clear previous level objects
    this.clearGroup(this.levelGroup);
    this.clearGroup(this.trailGroup);
    this.clearGroup(this.overlayGroup);
    this.clearGroup(this.fxGroup);
    this.overlayGroup.add(this.hoverRing);

    this.pickables = [];
    this.plates = [];
    this.gates = [];
    this.shadows.clear();
    this.conduits = [];
    this.exitSwirl = null;
    this.exitGlowSprite = null;
    this.exitLight = null;
    this.hintMarker = null;

    // Fit camera cleanly to island footprint (lush diorama framing!)
    const maxDim = Math.max(level.width, level.height);
    this.zoomSize = Math.max(3.9, maxDim * 0.46 + 1.05);
    this.handleResize();

    // Shared procedural textures & materials
    const lightFloorTex = createStoneTexture(pal.tileLight, pal.trimColor, 1);
    const darkFloorTex = createStoneTexture(pal.tileDark, pal.trimColor, 2);
    const wallTopTex = createStoneTexture(pal.wallTop, pal.trimColor, 0);
    const masonryTex = createMasonryTexture(pal.tileSide);
    const wallSideTex = createMasonryTexture(pal.wallSide);

    const lightFloorMat = new THREE.MeshStandardMaterial({ map: lightFloorTex, roughness: 0.85, metalness: 0.05 });
    const darkFloorMat = new THREE.MeshStandardMaterial({ map: darkFloorTex, roughness: 0.85, metalness: 0.05 });
    const sideMat = new THREE.MeshStandardMaterial({ map: masonryTex, roughness: 0.92, metalness: 0.04 });
    const wallTopMat = new THREE.MeshStandardMaterial({ map: wallTopTex, roughness: 0.82, metalness: 0.06 });
    const wallSideMat = new THREE.MeshStandardMaterial({ map: wallSideTex, roughness: 0.9, metalness: 0.05 });
    const brassMat = new THREE.MeshStandardMaterial({
      color: pal.trimColor,
      emissive: 0x3a250b,
      emissiveIntensity: 0.28,
      metalness: 0.36,
      roughness: 0.45,
    });

    // Island underside tapered rock strata (gives floating monument silhouette!)
    const rockGeo = new THREE.ConeGeometry(Math.max(level.width, level.height) * 0.6, 2.7, 7);
    const rockMat = new THREE.MeshStandardMaterial({ color: pal.tileSide, roughness: 0.95 });
    const underRock = new THREE.Mesh(rockGeo, rockMat);
    underRock.rotation.x = Math.PI;
    underRock.position.y = -FLOOR_THICK - 1.32;
    underRock.scale.set(level.width / Math.max(level.width, level.height), 1, level.height / Math.max(level.width, level.height));
    this.levelGroup.add(underRock);

    // Underside glowing crystals (photo-1.jpg!)
    const crystalMat = new THREE.MeshStandardMaterial({
      color: pal.accentGlow,
      emissive: pal.accentGlow,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      const cry = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), crystalMat);
      cry.scale.set(0.65, 1.5, 0.65);
      cry.position.set(
        Math.cos(a) * (level.width * 0.36),
        -FLOOR_THICK - 0.55 - (i % 2) * 0.35,
        Math.sin(a) * (level.height * 0.36)
      );
      this.levelGroup.add(cry);
    }

    // Track plate & gate positions for glowing floor conduits
    const channelSources: Record<ChannelId, Pos[]> = { amber: [], cyan: [], violet: [] };
    const channelTargets: Record<ChannelId, Pos[]> = { amber: [], cyan: [], violet: [] };
    if (level.exitChannel) channelTargets[level.exitChannel].push(level.exit);

    // Build grid tiles (sleek lower parapet walls keep player & plates 100% readable!)
    const WALL_H = 0.5;
    const tileGeo = new THREE.BoxGeometry(TILE_SIZE * 0.985, FLOOR_THICK, TILE_SIZE * 0.985);
    const wallGeo = new THREE.BoxGeometry(TILE_SIZE * 0.96, WALL_H, TILE_SIZE * 0.96);

    for (let y = 0; y < level.height; y++) {
      for (let x = 0; x < level.width; x++) {
        const tile = level.tiles[y][x];
        if (tile.kind === 'void') continue;
        const p = { x, y };
        const wp = this.gridToWorld(level, p);

        // Chasm / Gap tile: empty air with subtle dashed border rim!
        if (tile.kind === 'gap') {
          const rim = buildGoldFrame(0.86, 0x5d5a7f, 0.05);
          rim.position.set(wp.x, -0.02, wp.z);
          (rim.material as THREE.MeshBasicMaterial).opacity = 0.42;
          this.levelGroup.add(rim);
          // Invisible click collider for tapping empty gap sockets
          const hit = new THREE.Mesh(
            new THREE.BoxGeometry(TILE_SIZE * 0.92, 0.14, TILE_SIZE * 0.92),
            new THREE.MeshBasicMaterial({ visible: false })
          );
          hit.position.set(wp.x, -0.02, wp.z);
          hit.userData = { kind: 'tile', pos: p };
          this.levelGroup.add(hit);
          this.pickables.push(hit);
          continue;
        }

        // Standard checkerboard floor block
        const topMat = (x + y) % 2 === 0 ? lightFloorMat : darkFloorMat;
        const floorMesh = new THREE.Mesh(tileGeo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
        floorMesh.position.set(wp.x, -FLOOR_THICK / 2, wp.z);
        floorMesh.receiveShadow = true;
        floorMesh.castShadow = true;
        floorMesh.userData = { kind: 'tile', pos: p };
        this.levelGroup.add(floorMesh);
        this.pickables.push(floorMesh);

        // Raised stone walls & decorative props
        if (tile.kind === 'wall') {
          const wMesh = new THREE.Mesh(wallGeo, [wallSideMat, wallSideMat, wallTopMat, wallSideMat, wallSideMat, wallSideMat]);
          wMesh.position.set(wp.x, WALL_H / 2, wp.z);
          wMesh.castShadow = true;
          wMesh.receiveShadow = true;
          this.levelGroup.add(wMesh);

          // Decorative brass cornice trim on walls
          const cap = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 1.0, 0.055, TILE_SIZE * 1.0), brassMat);
          cap.position.set(wp.x, WALL_H + 0.015, wp.z);
          this.levelGroup.add(cap);

          const propY = WALL_H + 0.04;
          if (tile.decor === 'lantern') {
            this.addLantern(wp.x, propY, wp.z, pal);
          } else if (tile.decor === 'moss') {
            this.addMossTuft(wp.x, propY, wp.z);
          } else if (tile.decor === 'pillar_short') {
            const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.56, 10), wallSideMat);
            p.position.set(wp.x, propY + 0.28, wp.z);
            p.castShadow = true;
            this.levelGroup.add(p);
          } else if (tile.decor === 'sundial') {
            const base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.08, 16), brassMat);
            base.position.set(wp.x, propY + 0.04, wp.z);
            const needle = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.45, 6), brassMat);
            needle.position.set(wp.x, propY + 0.24, wp.z);
            needle.rotation.z = -0.35;
            this.levelGroup.add(base, needle);
          } else if (tile.decor === 'gear_inlay') {
            const g = this.buildGearMesh(0.34, brassMat);
            g.rotation.x = Math.PI / 2;
            g.position.set(wp.x, propY + 0.08, wp.z);
            this.levelGroup.add(g);
          }
          continue;
        }

        // Pressure plates (Standard Amber, Echo Cyan Hourglass, Shadow Violet Moon)
        if (tile.kind === 'plate' || tile.kind === 'echo_plate' || tile.kind === 'shadow_plate') {
          const ch = tile.channel ?? 'amber';
          channelSources[ch].push(p);
          const texOff = createPlateSymbolTexture(tile.kind, false);
          const texOn = createPlateSymbolTexture(tile.kind, true);
          const pMesh = new THREE.Mesh(
            new THREE.BoxGeometry(TILE_SIZE * 0.86, 0.07, TILE_SIZE * 0.86),
            new THREE.MeshStandardMaterial({
              map: texOff,
              roughness: 0.45,
              metalness: 0.25,
              emissive: CHANNEL_COLORS[ch],
              emissiveIntensity: 0.14,
            })
          );
          pMesh.position.set(wp.x, 0.035, wp.z);
          pMesh.receiveShadow = true;
          pMesh.userData = { kind: 'tile', pos: p };
          this.levelGroup.add(pMesh);
          this.pickables.push(pMesh);
          this.plates.push({ mesh: pMesh, channel: ch, kind: tile.kind, pos: p, active: false, texOn, texOff });
        }

        // Linked Gate Archway
        if (tile.kind === 'gate') {
          const ch = tile.channel ?? 'amber';
          channelTargets[ch].push(p);
          const gateVisual = this.buildGateArch(wp.x, wp.z, ch, wallSideMat, brassMat);
          this.levelGroup.add(gateVisual.group);
          this.gates.push(gateVisual);
        }

        // Exit Portal Archway
        if (tile.kind === 'exit') {
          this.buildExitPortal(wp.x, wp.z, pal, brassMat);
        }
      }
    }

    // Add Empty Shadow Anchor socket frames
    for (const anchor of level.anchors) {
      const wp = this.gridToWorld(level, anchor.pos);
      const isGap = level.tiles[anchor.pos.y][anchor.pos.x].kind === 'gap';
      const color = anchor.accepts === 'bridge' ? 0x99d6ff : 0xffcf64;
      const frame = buildGoldFrame(0.82, color);
      frame.position.set(wp.x, isGap ? 0.02 : 0.06, wp.z);
      (frame.material as THREE.MeshBasicMaterial).opacity = isGap ? 0.85 : 0.6;
      this.levelGroup.add(frame);

      // Subtle dark inner socket disc
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(0.28, 20),
        new THREE.MeshBasicMaterial({
          color: 0x1a1530,
          transparent: true,
          opacity: 0.62,
        })
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(wp.x, isGap ? 0.01 : 0.055, wp.z);
      this.levelGroup.add(disc);
    }

    // Subtle glowing floor conduit ribbons linking each plate to its gate / exit!
    for (const ch of ['amber', 'cyan', 'violet'] as ChannelId[]) {
      for (const src of channelSources[ch]) {
        for (const dst of channelTargets[ch]) {
          this.buildConduitLine(level, src, dst, ch);
        }
      }
    }

    // Create interactive Shadow entities
    for (const sh of snapshot.shadows) {
      const group = new THREE.Group();
      const wp = this.gridToWorld(level, sh.pos);
      let frame: THREE.Mesh;

      if (sh.kind === 'twin') {
        const twinMesh = buildTravelerMesh('twin');
        group.add(twinMesh);
        frame = buildGoldFrame(0.92, 0xffd166);
        group.add(frame);

        // Large forgiving invisible tap cylinder for mobile touch!
        const hit = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.45, 1.15, 12),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hit.position.y = 0.55;
        hit.userData = { kind: 'shadow', shadowId: sh.id };
        group.add(hit);
        this.pickables.push(hit);
      } else {
        // Obsidian Shadow Bridge slab with crisp inlaid gold frame!
        const slab = new THREE.Mesh(
          new THREE.BoxGeometry(TILE_SIZE * 0.92, 0.16, TILE_SIZE * 0.92),
          new THREE.MeshStandardMaterial({
            color: 0x1c182e,
            emissive: 0x3b2c63,
            emissiveIntensity: 0.45,
            roughness: 0.35,
            metalness: 0.4,
          })
        );
        slab.position.y = -0.02;
        slab.castShadow = true;
        slab.receiveShadow = true;
        group.add(slab);

        frame = buildGoldFrame(0.9, 0x9cecff);
        frame.position.y = 0.075;
        group.add(frame);

        const hit = new THREE.Mesh(
          new THREE.BoxGeometry(TILE_SIZE * 0.94, 0.28, TILE_SIZE * 0.94),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hit.position.y = 0.06;
        hit.userData = { kind: 'shadow', shadowId: sh.id };
        group.add(hit);
        this.pickables.push(hit);
      }

      group.position.copy(wp);
      this.levelGroup.add(group);
      this.shadows.set(sh.id, {
        id: sh.id,
        kind: sh.kind,
        group,
        frame,
        targetPos: wp.clone(),
        visualPos: wp.clone(),
      });
    }

    // Create Player character
    this.playerGroup = buildTravelerMesh('player');
    const playerHit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 1.15, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    playerHit.position.y = 0.55;
    playerHit.userData = { kind: 'player' };
    this.playerGroup.add(playerHit);
    this.pickables.push(playerHit);

    const startWP = this.gridToWorld(level, snapshot.player);
    this.playerVisualPos.copy(startWP);
    this.playerTargetPos.copy(startWP);
    this.playerGroup.position.copy(startWP);
    this.levelGroup.add(this.playerGroup);

    // Create Time Echo character (hidden until turn >= echoDelay)
    this.echoGroup = buildTravelerMesh('echo');
    this.echoGroup.visible = false;
    this.levelGroup.add(this.echoGroup);

    // Hint spotlight ring
    this.hintMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.38, 0.52, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffe484,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    );
    this.hintMarker.rotation.x = -Math.PI / 2;
    this.hintMarker.visible = false;
    this.overlayGroup.add(this.hintMarker);

    this.applySnapshotVisuals(snapshot, true);
  }

  private addLantern(x: number, y: number, z: number, pal: RegionPalette): void {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.07, 0.45, 6),
      new THREE.MeshStandardMaterial({ color: 0x3b354d, roughness: 0.7 })
    );
    post.position.set(x, y + 0.22, z);
    const bulb = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.22, 0.18),
      new THREE.MeshBasicMaterial({ color: 0xffd578 })
    );
    bulb.position.set(x, y + 0.52, z);
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.14, 4),
      new THREE.MeshStandardMaterial({ color: pal.trimColor, metalness: 0.6, roughness: 0.35 })
    );
    cap.rotation.y = Math.PI / 4;
    cap.position.set(x, y + 0.68, z);

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: 0xffb85c,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glow.position.set(x, y + 0.52, z);
    glow.scale.set(1.3, 1.3, 1);

    const light = new THREE.PointLight(0xffb85c, 1.1, 4.5, 1.8);
    light.position.set(x, y + 0.56, z);

    this.levelGroup.add(post, bulb, cap, glow, light);
  }

  private addMossTuft(x: number, y: number, z: number): void {
    const mat = new THREE.MeshStandardMaterial({ color: 0x568265, roughness: 0.92 });
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16 + i * 0.03, 0), mat);
      m.position.set(x + (i - 1) * 0.18, y + 0.06, z + (i % 2 ? 0.12 : -0.1));
      m.scale.y = 0.6;
      this.levelGroup.add(m);
    }
  }

  private buildGateArch(
    x: number,
    z: number,
    channel: ChannelId,
    stoneMat: THREE.Material,
    brassMat: THREE.Material
  ): GateVisual {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const pillarGeo = new THREE.BoxGeometry(0.18, 1.28, 0.24);
    const left = new THREE.Mesh(pillarGeo, stoneMat);
    left.position.set(-0.36, 0.64, 0);
    left.castShadow = true;
    const right = left.clone();
    right.position.x = 0.36;

    const top = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.2, 0.28), brassMat);
    top.position.set(0, 1.26, 0);
    top.castShadow = true;

    const col = CHANNEL_COLORS[channel];
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 1.05, 0.1),
      new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.78,
        roughness: 0.2,
      })
    );
    bar.position.set(0, 0.55, 0);

    const glow = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.16, 0.32),
      new THREE.MeshBasicMaterial({ color: col })
    );
    glow.position.set(0, 1.28, 0);

    group.add(left, right, top, bar, glow);
    return { group, bar, glow, channel, openProgress: 0 };
  }

  private buildExitPortal(x: number, z: number, pal: RegionPalette, brassMat: THREE.Material): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const stoneMat = new THREE.MeshStandardMaterial({ color: pal.portalColor, roughness: 0.55, metalness: 0.25 });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.13, 12, 24, Math.PI), stoneMat);
    arch.position.y = 0.72;
    arch.castShadow = true;
    group.add(arch);

    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.75, 0.26), stoneMat);
    pL.position.set(-0.58, 0.37, 0);
    pL.castShadow = true;
    const pR = pL.clone();
    pR.position.x = 0.58;
    group.add(pL, pR);

    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.04, 8, 24, Math.PI), brassMat);
    trim.position.set(0, 0.72, 0.11);
    group.add(trim);

    const swirl = new THREE.Mesh(
      new THREE.CircleGeometry(0.52, 24),
      new THREE.MeshBasicMaterial({
        color: pal.portalInner,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
      })
    );
    swirl.position.set(0, 0.66, 0);
    group.add(swirl);
    this.exitSwirl = swirl;

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: pal.portalInner,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glow.position.set(0, 0.7, 0);
    glow.scale.set(2.4, 2.4, 1);
    group.add(glow);
    this.exitGlowSprite = glow;

    const light = new THREE.PointLight(pal.portalInner, 1.8, 5.2, 1.6);
    light.position.set(0, 0.9, 0.2);
    group.add(light);
    this.exitLight = light;

    this.levelGroup.add(group);
  }

  private buildConduitLine(level: LevelDef, a: Pos, b: Pos, channel: ChannelId): void {
    const wa = this.gridToWorld(level, a);
    const wb = this.gridToWorld(level, b);
    const mid = new THREE.Vector3((wa.x + wb.x) / 2, 0.018, (wa.z + wb.z) / 2);
    const len = wa.distanceTo(wb);
    const angle = Math.atan2(wb.x - wa.x, wb.z - wa.z);

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.01, len),
      new THREE.MeshBasicMaterial({
        color: CHANNEL_COLORS[channel],
        transparent: true,
        opacity: 0.26,
      })
    );
    mesh.position.copy(mid);
    mesh.rotation.y = angle;
    this.levelGroup.add(mesh);
    this.conduits.push({ mesh, channel });
  }

  public setSelectedId(id: string | null): void {
    this.selectedId = id;
    this.rebuildSwapOverlays();
  }

  public setHintTargets(primary: Pos | null, secondary: Pos | null = null): void {
    this.hintAltPos = secondary;
    if (this.hintMarker && this.level && primary) {
      const wp = this.gridToWorld(this.level, primary);
      this.hintMarker.position.set(wp.x, 0.09, wp.z);
      this.hintMarker.visible = true;
    } else if (this.hintMarker) {
      this.hintMarker.visible = false;
    }
    this.rebuildSwapOverlays();
  }

  private rebuildSwapOverlays(): void {
    // Keep hoverRing and hintMarker; clear transient rings/arcs
    for (let i = this.overlayGroup.children.length - 1; i >= 0; i--) {
      const ch = this.overlayGroup.children[i];
      if (ch !== this.hoverRing && ch !== this.hintMarker) {
        this.overlayGroup.remove(ch);
      }
    }

    if (!this.level || !this.snapshot) return;

    if (this.hintAltPos) {
      const wp = this.gridToWorld(this.level, this.hintAltPos);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.38, 0.52, 28),
        new THREE.MeshBasicMaterial({
          color: 0xffe484,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(wp.x, 0.09, wp.z);
      this.overlayGroup.add(ring);
    }

    if (!this.selectedId) return;

    const endpoints = getSwapEndpoints(this.level, this.snapshot);
    const sel = endpoints.find((e) => e.id === this.selectedId);
    if (!sel) return;

    const selWP = this.gridToWorld(this.level, sel.pos);
    const selHalo = buildGoldFrame(1.02, 0xfff2a6);
    selHalo.position.set(selWP.x, 0.095, selWP.z);
    this.overlayGroup.add(selHalo);

    const targets = getValidSwapTargets(this.level, this.snapshot, this.selectedId);
    for (const tgt of targets) {
      const tgtWP = this.gridToWorld(this.level, tgt.pos);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.36, 0.49, 28),
        new THREE.MeshBasicMaterial({
          color: 0xffd166,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(tgtWP.x, 0.09, tgtWP.z);
      this.overlayGroup.add(ring);

      // Curved golden arc linking selected shadow and valid target!
      const mid = selWP.clone().lerp(tgtWP, 0.5);
      mid.y += Math.max(0.8, selWP.distanceTo(tgtWP) * 0.34);
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(selWP.x, 0.55, selWP.z),
        mid,
        new THREE.Vector3(tgtWP.x, 0.55, tgtWP.z)
      );
      const pts = curve.getPoints(24);
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.72 })
      );
      this.overlayGroup.add(line);
    }
  }

  private rebuildEchoTrail(level: LevelDef, snapshot: GameSnapshot): void {
    this.clearGroup(this.trailGroup);
    if (level.echoDelay <= 0) return;

    const preview = getEchoPreview(level, snapshot, 4);
    let prevPos: THREE.Vector3 | null = snapshot.echo ? this.gridToWorld(level, snapshot.echo) : null;

    for (const step of preview) {
      const wp = this.gridToWorld(level, step.pos);
      const opacity = Math.max(0.22, 0.85 - step.inTurns * 0.16);

      // Translucent glowing step pad indicator
      const pad = new THREE.Mesh(
        new THREE.RingGeometry(0.16, 0.28, 20),
        new THREE.MeshBasicMaterial({
          color: 0x5ef2ff,
          side: THREE.DoubleSide,
          transparent: true,
          opacity,
        })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(wp.x, 0.065, wp.z);
      this.trailGroup.add(pad);

      // Draw graceful dotted curve when echo will warp across a chasm!
      if (prevPos && step.isWarp) {
        const mid = prevPos.clone().lerp(wp, 0.5);
        mid.y += Math.max(1.0, prevPos.distanceTo(wp) * 0.35);
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(prevPos.x, 0.35, prevPos.z),
          mid,
          new THREE.Vector3(wp.x, 0.35, wp.z)
        );
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(curve.getPoints(24)),
          new THREE.LineBasicMaterial({
            color: 0x6ef6ff,
            transparent: true,
            opacity: opacity * 0.9,
          })
        );
        this.trailGroup.add(line);
      }

      prevPos = wp;
    }
  }

  public spawnBurst(pos: Pos, colorHex: number, count = 14): void {
    if (!this.level) return;
    const wp = this.gridToWorld(this.level, pos);
    const geo = new THREE.OctahedronGeometry(0.08, 0);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(wp.x, 0.45, wp.z);
      const a = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.2;
      const vel = new THREE.Vector3(Math.cos(a) * spd, 1.5 + Math.random() * 2.6, Math.sin(a) * spd);
      this.fxGroup.add(mesh);
      this.particles.push({ mesh, vel, life: 0, maxLife: 0.45 + Math.random() * 0.35, scale0: 0.7 + Math.random() * 0.7 });
    }
  }

  public applySnapshotVisuals(snapshot: GameSnapshot, instant = false): void {
    if (!this.level) return;
    this.snapshot = snapshot;
    const level = this.level;

    // Move Player smoothly
    const nextPlayerWP = this.gridToWorld(level, snapshot.player);
    if (instant) {
      this.playerVisualPos.copy(nextPlayerWP);
      this.playerTargetPos.copy(nextPlayerWP);
      if (this.playerGroup) this.playerGroup.position.copy(nextPlayerWP);
    } else {
      const start = this.playerVisualPos.clone();
      const dx = nextPlayerWP.x - start.x;
      const dz = nextPlayerWP.z - start.z;
      if (Math.hypot(dx, dz) > 0.05) {
        this.playerFacing = Math.atan2(dx, dz);
      }
      const isSwap = snapshot.lastAction?.type === 'swap';
      const arcH = isSwap ? 0.95 : 0.28;
      this.playerTargetPos.copy(nextPlayerWP);
      this.tweens.push({
        t: 0,
        dur: isSwap ? 0.32 : 0.19,
        update: (k) => {
          const e = easeInOutCubic(k);
          this.playerVisualPos.lerpVectors(start, nextPlayerWP, e);
          this.playerVisualPos.y = Math.sin(k * Math.PI) * arcH;
        },
        done: () => {
          this.playerVisualPos.copy(nextPlayerWP);
        },
      });
      if (isSwap) this.spawnBurst(snapshot.player, 0xffd166, 16);
    }

    // Move Time Echo smoothly (or shimmer-warp!)
    if (this.echoGroup) {
      if (snapshot.echo) {
        const nextEchoWP = this.gridToWorld(level, snapshot.echo);
        const wasHidden = !this.echoGroup.visible;
        this.echoGroup.visible = true;
        if (instant || wasHidden) {
          this.echoVisualPos.copy(nextEchoWP);
          this.echoTargetPos.copy(nextEchoWP);
          this.echoGroup.position.copy(nextEchoWP);
          if (wasHidden && !instant) this.spawnBurst(snapshot.echo, 0x62f4ff, 12);
        } else {
          const start = this.echoVisualPos.clone();
          this.echoTargetPos.copy(nextEchoWP);
          if (snapshot.echoWarped) {
            this.spawnBurst(snapshot.echo, 0x62f4ff, 16);
          }
          this.tweens.push({
            t: 0,
            dur: snapshot.echoWarped ? 0.3 : 0.2,
            update: (k) => {
              const e = easeInOutCubic(k);
              this.echoVisualPos.lerpVectors(start, nextEchoWP, e);
              this.echoVisualPos.y = Math.sin(k * Math.PI) * (snapshot.echoWarped ? 0.9 : 0.2);
            },
          });
        }
      } else {
        this.echoGroup.visible = false;
      }
    }

    // Move interactive Shadow entities
    for (const sh of snapshot.shadows) {
      const sv = this.shadows.get(sh.id);
      if (!sv) continue;
      const wp = this.gridToWorld(level, sh.pos);
      if (instant) {
        sv.visualPos.copy(wp);
        sv.targetPos.copy(wp);
        sv.group.position.copy(wp);
      } else if (!sv.targetPos.equals(wp)) {
        const start = sv.visualPos.clone();
        sv.targetPos.copy(wp);
        const arcH = sh.kind === 'twin' ? 0.95 : 0.65;
        this.spawnBurst(sh.pos, sh.kind === 'twin' ? 0xffcf64 : 0x9cecff, 12);
        this.tweens.push({
          t: 0,
          dur: 0.32,
          update: (k) => {
            const e = easeInOutCubic(k);
            sv.visualPos.lerpVectors(start, wp, e);
            sv.visualPos.y = Math.sin(k * Math.PI) * arcH;
          },
          done: () => {
            sv.visualPos.copy(wp);
          },
        });
      }
    }

    // Update Pressure Plates
    const activeSet = new Set(snapshot.activePlates);
    for (const pl of this.plates) {
      const isNowActive = activeSet.has(posKey(pl.pos));
      if (isNowActive !== pl.active || instant) {
        pl.active = isNowActive;
        const mat = pl.mesh.material as THREE.MeshStandardMaterial;
        mat.map = isNowActive ? pl.texOn : pl.texOff;
        mat.emissiveIntensity = isNowActive ? 0.95 : 0.14;
        mat.needsUpdate = true;
        pl.mesh.position.y = isNowActive ? 0.015 : 0.04;
        if (isNowActive && !instant) {
          this.spawnBurst(pl.pos, CHANNEL_COLORS[pl.channel], 10);
        }
      }
    }

    // Update Conduits
    for (const c of this.conduits) {
      const mat = c.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = snapshot.channels[c.channel] ? 0.88 : 0.22;
    }

    // Update Exit Portal glow
    if (this.exitSwirl && this.exitGlowSprite && this.exitLight) {
      const open = snapshot.exitOpen;
      (this.exitSwirl.material as THREE.MeshBasicMaterial).opacity = open ? 0.92 : 0.22;
      (this.exitGlowSprite.material as THREE.SpriteMaterial).opacity = open ? 0.62 : 0.1;
      this.exitLight.intensity = open ? 2.2 : 0.3;
    }

    // Rebuild echo forecast trail & swap overlays
    this.rebuildEchoTrail(level, snapshot);
    this.rebuildSwapOverlays();

    if (snapshot.won && !instant) {
      this.spawnBurst(snapshot.player, 0xffe484, 32);
    }
  }

  private updateCameraPosition(): void {
    const dist = 16;
    const elev = 12.2;
    this.camera.position.set(
      Math.cos(this.cameraAngle) * dist,
      elev,
      Math.sin(this.cameraAngle) * dist
    );
    this.camera.lookAt(0, 0.15, 0);
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;

    // Smooth camera orbit
    const angleDiff = this.targetCameraAngle - this.cameraAngle;
    if (Math.abs(angleDiff) > 0.0005) {
      this.cameraAngle += angleDiff * Math.min(1, dt * 8);
      this.updateCameraPosition();
    }

    // Advance tweens
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i];
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur);
      tw.update(k);
      if (k >= 1) {
        tw.done?.();
        this.tweens.splice(i, 1);
      }
    }

    // Gentle living bob on Player
    if (this.playerGroup) {
      this.playerGroup.position.set(
        this.playerVisualPos.x,
        this.playerVisualPos.y + Math.sin(t * 2.6) * 0.025,
        this.playerVisualPos.z
      );
      this.playerGroup.rotation.y += (this.playerFacing - this.playerGroup.rotation.y) * Math.min(1, dt * 10);
    }

    // Ethereal hover on Time Echo
    if (this.echoGroup && this.echoGroup.visible) {
      this.echoGroup.position.set(
        this.echoVisualPos.x,
        this.echoVisualPos.y + 0.04 + Math.sin(t * 3.4 + 1.2) * 0.04,
        this.echoVisualPos.z
      );
    }

    // Shadows subtle pulse
    for (const sv of this.shadows.values()) {
      const selected = sv.id === this.selectedId;
      sv.group.position.set(
        sv.visualPos.x,
        sv.visualPos.y + (selected ? 0.14 + Math.sin(t * 5) * 0.04 : 0),
        sv.visualPos.z
      );
      const fm = sv.frame.material as THREE.MeshBasicMaterial;
      fm.opacity = selected ? 1 : 0.72 + Math.sin(t * 2.8) * 0.18;
    }

    // Gates retract smoothly into stone floor when active
    if (this.snapshot) {
      for (const gv of this.gates) {
        const goal = this.snapshot.channels[gv.channel] ? 1 : 0;
        gv.openProgress += (goal - gv.openProgress) * Math.min(1, dt * 7);
        const closed = 1 - gv.openProgress;
        gv.bar.scale.y = Math.max(0.01, closed);
        gv.bar.position.y = 0.55 * closed;
        gv.bar.visible = closed > 0.03;
        (gv.glow.material as THREE.MeshBasicMaterial).color.setHex(
          gv.openProgress > 0.7 ? 0xffe484 : CHANNEL_COLORS[gv.channel]
        );
      }
    }

    // Exit portal shimmer pulse
    if (this.exitSwirl && this.snapshot?.exitOpen) {
      const s = 0.96 + Math.sin(t * 3.2) * 0.05;
      this.exitSwirl.scale.set(s, s, 1);
    }

    // Hint ring breathing pulse
    if (this.hintMarker && this.hintMarker.visible) {
      const s = 0.92 + Math.sin(t * 4.5) * 0.12;
      this.hintMarker.scale.set(s, s, 1);
    }

    // Background living monuments
    if (this.armillary) {
      this.armillary.rotation.y = t * 0.14;
      this.armillary.children[1].rotation.x = t * 0.22;
      this.armillary.children[2].rotation.z = -t * 0.18;
    }
    for (const g of this.gears) {
      g.mesh.rotation.z = t * g.speed;
    }
    if (this.pendulum) {
      this.pendulum.rotation.z = Math.sin(t * 1.1) * 0.26;
    }
    for (const isl of this.floatingIslands) {
      isl.group.position.y = isl.baseY + Math.sin(t * 0.55 + isl.phase) * 0.28;
    }
    if (this.motes) {
      this.motes.rotation.y = t * 0.025;
      this.motes.position.y = Math.sin(t * 0.4) * 0.25;
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.fxGroup.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const k = p.life / p.maxLife;
      p.vel.y -= 5.4 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 4;
      p.mesh.rotation.y += dt * 3;
      const sc = p.scale0 * (1 - k);
      p.mesh.scale.setScalar(Math.max(0.01, sc));
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - k;
    }

    // Soft celebratory bounce when level completed
    if (this.snapshot?.won && this.playerGroup) {
      this.playerGroup.position.y += 0.22 * easeOutBack(Math.min(1, (Math.sin(t * 4) + 1) * 0.5));
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
    dom.remove();
  }
}

export { samePos };
