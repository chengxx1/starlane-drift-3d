import * as THREE from 'three';
import { SynthAudio } from '../audio/synthAudio';
import { easeOutBack, easeOutCubic, HitstopController, ShakeRig, TweenManager } from './feel';
import { createSeededRandom, SeededRandom } from './random';
import { FairnessSpawner, SpawnBlueprint } from './spawner';
import {
  BASE_SPEED,
  COMBO_TIMEOUT_SEC,
  DESPAWN_Z,
  GameCallbacks,
  GameDebugSnapshot,
  GamePhase,
  HudState,
  JUMP_GRAVITY,
  JUMP_VELOCITY,
  LANES,
  LaneIndex,
  laneToX,
  LayoutMode,
  MAGNET_DURATION_SEC,
  MAX_COMBO,
  MAX_SPEED,
  SHIP_BASE_Y,
  SPEED_ACCEL_PER_SEC,
  TrackObjectKind,
} from './types';
import {
  buildBarrierWallMesh,
  buildCrystalMesh,
  buildLaserHurdleMesh,
  buildMagnetOrbMesh,
  buildShieldOrbMesh,
  createCyberSkyline,
  createHighwayDeck,
  createHorizonSun,
  createSharedEntityAssets,
  createSkyDome,
  createStarfighter,
  createStarfield,
  createWarpArchPool,
  HighwayRig,
  SharedEntityAssets,
  SkylineItem,
  StarfighterRig,
  WarpArchItem,
} from './worldBuilder';

interface TrackEntity {
  id: number;
  kind: TrackObjectKind;
  lane: LaneIndex;
  waveId: number;
  mesh: THREE.Group;
  x: number;
  y: number;
  baseY: number;
  z: number;
  active: boolean;
  collected: boolean;
  bobPhase: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  life: number;
  maxLife: number;
  active: boolean;
}

interface SpeedStreak {
  mesh: THREE.Mesh;
  speedMult: number;
}

interface TrailRibbon {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  positions: Float32Array;
  history: THREE.Vector3[];
}

const TRAIL_SEGMENTS = 18;
const PARTICLE_POOL_SIZE = 92;

export class StarlaneGame {
  private readonly hostEl: HTMLElement;
  private readonly audio: SynthAudio;
  private readonly callbacks: GameCallbacks;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;

  private readonly skyUniforms: { uTime: { value: number } };
  private readonly sunUniforms: { uTime: { value: number } };
  private readonly highway: HighwayRig;
  private readonly warpArches: WarpArchItem[];
  private readonly warpArchSpan: number;
  private readonly skyline: SkylineItem[];
  private readonly skylineSpan: number;
  private readonly starfield: THREE.Points;
  private readonly starfighter: StarfighterRig;
  private readonly shipEngineLight: THREE.PointLight;
  private readonly sharedAssets: SharedEntityAssets;

  private readonly leftTrail: TrailRibbon;
  private readonly rightTrail: TrailRibbon;
  private readonly particles: SparkParticle[] = [];
  private readonly speedStreaks: SpeedStreak[] = [];
  private readonly shockwaveMesh: THREE.Mesh;
  private readonly shockwaveMat: THREE.MeshBasicMaterial;
  private shockwaveLife = 0;
  private shockwaveMaxLife = 0.42;

  private readonly tweens = new TweenManager();
  private readonly shakeRig = new ShakeRig();
  private readonly hitstop = new HitstopController();

  private rng: SeededRandom = createSeededRandom(0x57a41a4e);
  private readonly spawner: FairnessSpawner;
  private entities: TrackEntity[] = [];
  private nextEntityId = 1;

  // Game state
  private phase: GamePhase = 'title';
  private phaseBeforeHostPause: GamePhase = 'title';
  private pausedByHost = false;
  private layoutMode: LayoutMode = 'landscape';

  private scoreFloat = 0;
  private score = 0;
  private bestScore = 0;
  private lastMilestoneSavedScore = 0;
  private distance = 0;
  private nextSectorDist = 250;
  private sectorIndex = 1;
  private crystals = 0;
  private combo = 1;
  private comboTimer = 0;

  private lane: LaneIndex = 0;
  private shipX = 0;
  private shipY = SHIP_BASE_Y;
  private shipVelY = 0;
  private isJumping = false;
  private jumpBufferTimer = 0;
  private currentRoll = 0;
  private currentPitch = 0;

  private hasShield = false;
  private magnetRemaining = 0;
  private invulnTimer = 0;
  private speed = BASE_SPEED;
  private runElapsed = 0;
  private worldElapsed = 0;
  private highwayScroll = 0;

  // Camera framing
  private baseFov = 58;
  private fovPunch = 0;
  private camFollowX = 0;
  private camFollowY = 4.6;
  private camFollowZ = 9.2;

  // Loop management
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private firstFrameSignaled = false;
  private hudSyncAccumulator = 0;
  private runCounter = 0;

  // Reusable scratch vectors (avoid per-frame GC)
  private readonly tmpVecA = new THREE.Vector3();
  private readonly tmpVecB = new THREE.Vector3();

  constructor(hostEl: HTMLElement, audio: SynthAudio, callbacks: GameCallbacks) {
    this.hostEl = hostEl;
    this.audio = audio;
    this.callbacks = callbacks;
    this.spawner = new FairnessSpawner(this.rng);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.hostEl.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c0520);
    this.scene.fog = new THREE.FogExp2(0x13082b, 0.0052);

    this.camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.25, 420);

    // Three-point synthwave lighting + thruster glow
    const hemi = new THREE.HemisphereLight(0x8be9ff, 0x3b0764, 1.25);
    this.scene.add(hemi);

    const horizonSunLight = new THREE.DirectionalLight(0xff7ec8, 1.45);
    horizonSunLight.position.set(0, 20, -48);
    this.scene.add(horizonSunLight);

    const keyCyanLight = new THREE.DirectionalLight(0x45f3ff, 1.15);
    keyCyanLight.position.set(-10, 16, 16);
    this.scene.add(keyCyanLight);

    // Build atmospheric world layers
    const sky = createSkyDome();
    this.skyUniforms = sky.uniforms;
    this.scene.add(sky.mesh);

    const sun = createHorizonSun();
    this.sunUniforms = sun.uniforms;
    this.scene.add(sun.group);

    this.starfield = createStarfield(createSeededRandom(0x1984a0));
    this.scene.add(this.starfield);

    this.highway = createHighwayDeck();
    this.scene.add(this.highway.group);

    const archPool = createWarpArchPool(12, 22);
    this.warpArches = archPool.arches;
    this.warpArchSpan = archPool.span;
    this.scene.add(archPool.group);

    const skylinePool = createCyberSkyline(createSeededRandom(0x77b012), 14, 18);
    this.skyline = skylinePool.items;
    this.skylineSpan = skylinePool.span;
    this.scene.add(skylinePool.group);

    // Speed streak lines around the warp tunnel
    this.initSpeedStreaks();

    // Shared entity geometry/materials
    this.sharedAssets = createSharedEntityAssets();

    // Player cyber starfighter + twin engine glow
    this.starfighter = createStarfighter();
    this.starfighter.root.position.set(0, SHIP_BASE_Y, 0);
    this.scene.add(this.starfighter.root);

    this.shipEngineLight = new THREE.PointLight(0x00f5ff, 3.0, 14, 1.6);
    this.shipEngineLight.position.set(0, 0.9, 1.8);
    this.scene.add(this.shipEngineLight);

    // Twin dynamic plasma exhaust ribbons
    this.leftTrail = this.createTrailRibbon(0x00f5ff);
    this.rightTrail = this.createTrailRibbon(0x38f9ff);
    this.scene.add(this.leftTrail.mesh, this.rightTrail.mesh);

    // Shockwave ring + pooled 3D spark particles
    this.shockwaveMat = new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.shockwaveMesh = new THREE.Mesh(new THREE.RingGeometry(0.65, 1.25, 32), this.shockwaveMat);
    this.shockwaveMesh.visible = false;
    this.scene.add(this.shockwaveMesh);

    this.initParticlePool();
    this.resetTrails();
    this.handleResize();
    this.updateCamera(0);
    this.renderFrame();
  }

  public get canvasElement(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public get currentPhase(): GamePhase {
    return this.phase;
  }

  public get isPausedByHost(): boolean {
    return this.pausedByHost;
  }

  public hydrateSavedBestScore(savedBest: number): void {
    const clean = Math.max(0, Math.floor(savedBest));
    if (clean > this.bestScore) {
      this.bestScore = clean;
      this.lastMilestoneSavedScore = clean;
    }
    this.emitHudState();
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastFrameMs = performance.now();
    const tick = (nowMs: number): void => {
      this.rafId = window.requestAnimationFrame(tick);
      const rawDt = (nowMs - this.lastFrameMs) / 1000;
      this.lastFrameMs = nowMs;
      const realDelta = Math.min(0.05, Math.max(0.001, rawDt));
      this.update(realDelta);
      this.renderFrame();
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public handleResize(): void {
    const width = Math.max(1, this.hostEl.clientWidth || window.innerWidth);
    const height = Math.max(1, this.hostEl.clientHeight || window.innerHeight);
    const aspect = width / height;

    this.layoutMode = aspect < 0.85 ? 'portrait' : 'landscape';
    this.baseFov = this.layoutMode === 'portrait' ? 74 : 58;

    this.camera.aspect = aspect;
    this.camera.fov = this.baseFov + this.fovPunch;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.emitHudState();
  }

  public startGame(): void {
    if (this.pausedByHost) return;
    this.audio.unlock();
    this.audio.playUiClick();
    this.beginNewRun();
  }

  public restartGame(): void {
    if (this.pausedByHost) return;
    this.audio.unlock();
    this.audio.playUiClick();
    this.beginNewRun();
  }

  public pauseManual(): void {
    if (this.pausedByHost || this.phase !== 'playing') return;
    this.phase = 'paused';
    this.audio.setPaused(true);
    this.callbacks.onSaveRequested(
      'pause',
      this.score,
      this.bestScore,
      Math.floor(this.distance),
      this.crystals,
    );
    this.emitHudState();
  }

  public resumeManual(): void {
    if (this.pausedByHost || this.phase !== 'paused') return;
    this.phase = 'playing';
    this.audio.setPaused(false);
    this.audio.setPlayingPhase(true);
    this.lastFrameMs = performance.now();
    this.emitHudState();
  }

  public toggleManualPause(): void {
    if (this.pausedByHost) return;
    if (this.phase === 'playing') {
      this.pauseManual();
    } else if (this.phase === 'paused') {
      this.resumeManual();
    }
  }

  public setHostPaused(hostPaused: boolean): void {
    if (hostPaused) {
      if (!this.pausedByHost) {
        this.phaseBeforeHostPause = this.phase;
      }
      this.pausedByHost = true;
      if (this.phase === 'playing') {
        this.phase = 'paused';
      }
      this.audio.setPaused(true);
      this.callbacks.onSaveRequested(
        'pause',
        this.score,
        this.bestScore,
        Math.floor(this.distance),
        this.crystals,
      );
      this.emitHudState();
    } else {
      if (!this.pausedByHost) return;
      this.pausedByHost = false;
      this.phase = this.phaseBeforeHostPause;
      this.lastFrameMs = performance.now();
      const shouldUnpauseAudio = this.phase === 'playing';
      this.audio.setPaused(!shouldUnpauseAudio);
      this.audio.setPlayingPhase(this.phase === 'playing');
      this.emitHudState();
    }
  }

  public steer(delta: -1 | 1): void {
    if (this.pausedByHost || this.phase !== 'playing') return;
    this.audio.unlock();
    const next = Math.max(-1, Math.min(1, this.lane + delta)) as LaneIndex;
    if (next === this.lane) return;

    this.lane = next;
    this.audio.playLaneShift(delta, this.rng.range(-1, 1));
    this.punchFov(1.1);
  }

  public jump(): void {
    if (this.pausedByHost || this.phase !== 'playing') return;
    this.audio.unlock();
    if (!this.isJumping) {
      this.executeJump();
    } else {
      // Input buffer so an early tap right before touchdown launches seamlessly
      this.jumpBufferTimer = 0.15;
    }
  }

  public getDebugSnapshot(): GameDebugSnapshot {
    const { safeLanes, nextObstacleZ } = this.computeNextObstacleInfo();
    return {
      phase: this.phase,
      score: this.score,
      bestScore: this.bestScore,
      distance: Number(this.distance.toFixed(1)),
      crystals: this.crystals,
      combo: this.combo,
      lane: this.lane,
      isJumping: this.isJumping,
      hasShield: this.hasShield,
      magnetActive: this.magnetRemaining > 0,
      speed: Number(this.speed.toFixed(1)),
      safeLanes,
      nextObstacleZ,
      pausedByHost: this.pausedByHost,
      layoutMode: this.layoutMode,
    };
  }

  private beginNewRun(): void {
    this.runCounter += 1;
    // Fresh deterministic seed per run (stable yet varied across retries)
    this.rng = createSeededRandom(0x57a41a4e + this.runCounter * 7919);

    this.clearTrackEntities();
    this.tweens.clear();
    this.shakeRig.reset();
    this.hitstop.reset();
    this.audio.setDuck(1);

    this.phase = 'playing';
    this.scoreFloat = 0;
    this.score = 0;
    this.distance = 0;
    this.nextSectorDist = 250;
    this.sectorIndex = 1;
    this.crystals = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.lastMilestoneSavedScore = Math.max(this.bestScore, 0);

    this.lane = 0;
    this.shipX = 0;
    this.shipY = SHIP_BASE_Y;
    this.shipVelY = 0;
    this.isJumping = false;
    this.jumpBufferTimer = 0;
    this.currentRoll = 0;
    this.currentPitch = 0;

    this.hasShield = false;
    this.magnetRemaining = 0;
    this.invulnTimer = 0;
    this.speed = BASE_SPEED;
    this.runElapsed = 0;
    this.fovPunch = 2.8;

    this.starfighter.root.visible = true;
    this.starfighter.visualPivot.scale.set(1, 1, 1);
    this.starfighter.visualPivot.rotation.set(0, 0, 0);
    this.starfighter.root.position.set(0, SHIP_BASE_Y, 0);
    this.starfighter.shieldShell.visible = false;
    this.starfighter.magnetRings.visible = false;
    this.resetTrails();

    const initialSpawns = this.spawner.reset(this.rng);
    for (const bp of initialSpawns) {
      this.spawnFromBlueprint(bp);
    }

    this.audio.setPaused(false);
    this.audio.setPlayingPhase(true);
    this.emitHudState();
  }

  private executeJump(): void {
    this.isJumping = true;
    this.shipVelY = JUMP_VELOCITY;
    this.jumpBufferTimer = 0;
    this.audio.playJump();
    this.punchFov(2.4);
    this.squashShip(1.2, 0.17);
    this.emitBurst(this.shipX, this.shipY - 0.15, 0.7, 0x00f5ff, 8, 5.5);
  }

  private squashShip(targetY: number, durationSec: number): void {
    const startXZ = 1 / Math.sqrt(targetY);
    this.tweens.tween(
      durationSec,
      (t) => {
        const y = targetY + (1 - targetY) * t;
        const xz = startXZ + (1 - startXZ) * t;
        this.starfighter.visualPivot.scale.set(xz, y, xz);
      },
      easeOutBack,
      () => {
        this.starfighter.visualPivot.scale.set(1, 1, 1);
      },
    );
  }

  private punchFov(degrees: number): void {
    this.fovPunch = Math.min(11, this.fovPunch + degrees);
  }

  private update(realDelta: number): void {
    if (this.pausedByHost || this.phase === 'paused') {
      return;
    }

    const timeScale = this.hitstop.step(realDelta);
    this.audio.setDuck(this.hitstop.isActive ? 0.65 : 1);
    const gameplayDelta = realDelta * timeScale;

    this.worldElapsed += realDelta;
    this.skyUniforms.uTime.value = this.worldElapsed;
    this.sunUniforms.uTime.value = this.worldElapsed;

    // Feedback layers run in real delta so shake, tweens, and shockwaves stay alive during hitstop
    this.tweens.update(realDelta);
    this.updateParticles(realDelta);
    this.updateShockwave(realDelta);

    if (this.phase === 'title') {
      this.updateTitleBackdrop(realDelta);
    } else if (this.phase === 'playing') {
      this.updateActiveRun(gameplayDelta, realDelta);
    } else if (this.phase === 'gameover') {
      this.updateGameOverBackdrop(gameplayDelta);
    }

    this.updateCamera(realDelta);
    this.updateTrails(realDelta);

    // Sync HUD smoothly at ~20 Hz during play to keep DOM lightweight
    this.hudSyncAccumulator += realDelta;
    if (this.hudSyncAccumulator >= 0.05) {
      this.hudSyncAccumulator = 0;
      this.emitHudState();
    }
  }

  private updateTitleBackdrop(dt: number): void {
    const cruiseSpeed = 24;
    this.advanceEnvironment(cruiseSpeed * dt, 0.15, dt);

    // Gentle heroic cruise hover on the live title backdrop
    this.shipX = Math.sin(this.worldElapsed * 0.85) * 1.15;
    this.shipY = SHIP_BASE_Y + 0.18 + Math.sin(this.worldElapsed * 2.4) * 0.12;
    this.starfighter.root.visible = true;
    this.starfighter.root.position.set(this.shipX, this.shipY, 0);
    this.starfighter.visualPivot.rotation.set(
      Math.sin(this.worldElapsed * 1.7) * 0.04,
      -Math.cos(this.worldElapsed * 0.85) * 0.06,
      -Math.cos(this.worldElapsed * 0.85) * 0.24,
    );
    this.animateThrusters(dt, 0.35);
    this.updateHoloShadow();
  }

  private updateGameOverBackdrop(dt: number): void {
    const coastSpeed = Math.max(4, this.speed * 0.14);
    this.advanceEnvironment(coastSpeed * dt, 0.05, dt);
  }

  private updateActiveRun(gameplayDelta: number, realDelta: number): void {
    this.runElapsed += gameplayDelta;
    this.speed = Math.min(MAX_SPEED, BASE_SPEED + this.runElapsed * SPEED_ACCEL_PER_SEC);
    const speedRatio = (this.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED);
    const dz = this.speed * gameplayDelta;

    // Advance distance & score
    this.distance += dz * 0.44;
    this.scoreFloat += dz * 0.52;
    const nextScore = Math.floor(this.scoreFloat);
    if (nextScore > this.score) {
      this.score = nextScore;
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
      }
    }

    // Warp sector milestone celebration every 250m
    if (this.distance >= this.nextSectorDist) {
      this.sectorIndex += 1;
      this.nextSectorDist += 250;
      this.audio.playSpeedMilestone();
      this.punchFov(3.8);
      this.callbacks.onBanner(`WARP SECTOR ${this.sectorIndex}`, 'cyan');
    }

    // Powerup & combo timers
    if (this.combo > 1) {
      this.comboTimer -= gameplayDelta;
      if (this.comboTimer <= 0) {
        this.combo = 1;
        this.comboTimer = 0;
      }
    }
    if (this.magnetRemaining > 0) {
      this.magnetRemaining = Math.max(0, this.magnetRemaining - gameplayDelta);
      if (this.magnetRemaining <= 0) {
        this.starfighter.magnetRings.visible = false;
      }
    }
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - realDelta);
      this.starfighter.visualPivot.visible = Math.floor(this.invulnTimer * 22) % 2 === 0;
      if (this.invulnTimer <= 0) {
        this.starfighter.visualPivot.visible = true;
      }
    }

    // Advance scrolling cyber highway, warp arches, skyline, speed streaks
    this.advanceEnvironment(dz, speedRatio, realDelta);

    // Update starfighter lateral spring + crisp roll/banking + thruster jump arc
    const targetX = laneToX(this.lane);
    const prevX = this.shipX;
    const blend = 1 - Math.exp(-18.5 * gameplayDelta);
    this.shipX += (targetX - this.shipX) * blend;
    const lateralVel = gameplayDelta > 0.0001 ? (this.shipX - prevX) / gameplayDelta : 0;

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - realDelta);
    }

    if (this.isJumping) {
      this.shipVelY -= JUMP_GRAVITY * gameplayDelta;
      this.shipY += this.shipVelY * gameplayDelta;
      if (this.shipY <= SHIP_BASE_Y) {
        this.shipY = SHIP_BASE_Y;
        this.shipVelY = 0;
        this.isJumping = false;
        this.audio.playLand();
        this.squashShip(0.86, 0.16);
        this.shakeRig.addTrauma(0.14);
        this.emitBurst(this.shipX, 0.18, 0.2, 0x00e5ff, 6, 3.8);
        if (this.jumpBufferTimer > 0) {
          this.executeJump();
        }
      }
    } else {
      // Subtle hover bob when cruising on deck
      this.shipY = SHIP_BASE_Y + Math.sin(this.worldElapsed * 6.5) * 0.05;
    }

    const desiredRoll = THREE.MathUtils.clamp(-lateralVel * 0.042, -0.56, 0.56);
    const desiredPitch = this.isJumping
      ? THREE.MathUtils.clamp(this.shipVelY * 0.025, -0.22, 0.34)
      : Math.sin(this.worldElapsed * 6.5) * 0.02;
    this.currentRoll += (desiredRoll - this.currentRoll) * (1 - Math.exp(-16 * realDelta));
    this.currentPitch += (desiredPitch - this.currentPitch) * (1 - Math.exp(-14 * realDelta));

    this.starfighter.root.position.set(this.shipX, this.shipY, 0);
    this.starfighter.visualPivot.rotation.set(
      this.currentPitch,
      THREE.MathUtils.clamp(-lateralVel * 0.012, -0.18, 0.18),
      this.currentRoll,
    );

    // Animate powerup auras on ship
    if (this.starfighter.shieldShell.visible) {
      this.starfighter.shieldShell.rotation.y += realDelta * 1.4;
      this.starfighter.shieldShell.rotation.x += realDelta * 0.65;
    }
    if (this.starfighter.magnetRings.visible) {
      this.starfighter.magnetRings.rotation.y += realDelta * 3.2;
      this.starfighter.magnetRings.rotation.z += realDelta * 1.8;
    }

    this.animateThrusters(realDelta, speedRatio + (this.isJumping ? 0.55 : 0));
    this.updateHoloShadow();

    // Spawn new fairness-guaranteed waves as track advances
    const newlySpawned = this.spawner.advance(
      dz,
      this.speed,
      this.distance,
      this.hasShield,
      this.magnetRemaining > 0,
    );
    for (const bp of newlySpawned) {
      this.spawnFromBlueprint(bp);
    }

    // Move & check collisions for all track objects
    this.updateTrackEntities(dz, gameplayDelta, realDelta);
  }

  private advanceEnvironment(dz: number, speedRatio: number, realDelta: number): void {
    this.highwayScroll += dz;
    this.highway.deckUniforms.uScroll.value = this.highwayScroll;
    this.highway.deckUniforms.uTime.value = this.worldElapsed;
    this.highway.deckUniforms.uSpeedRatio.value = speedRatio;

    for (const pylon of this.highway.pylons) {
      pylon.position.z += dz;
      if (pylon.position.z > 20) {
        pylon.position.z -= this.highway.pylonSpan;
      }
    }

    for (const arch of this.warpArches) {
      arch.group.position.z += dz;
      if (arch.group.position.z > 11.5) {
        arch.group.position.z -= this.warpArchSpan;
      }
      const pulse = 0.78 + 0.25 * Math.sin(this.worldElapsed * 3.4 + arch.phaseOffset);
      arch.rimMat.color.copy(arch.baseColor).multiplyScalar(pulse);
    }

    for (const tower of this.skyline) {
      tower.mesh.position.z += dz * 0.78;
      if (tower.mesh.position.z > 24) {
        tower.mesh.position.z -= this.skylineSpan;
      }
    }

    // Warp streaks race faster with speed
    const streakScaleZ = 1 + speedRatio * 1.65;
    for (const streak of this.speedStreaks) {
      streak.mesh.position.z += dz * streak.speedMult;
      streak.mesh.scale.z = streakScaleZ;
      if (streak.mesh.position.z > 16) {
        streak.mesh.position.z -= 210;
      }
    }

    this.starfield.rotation.z += realDelta * 0.008;
  }

  private animateThrusters(_dt: number, boostFactor: number): void {
    const flicker = 0.9 + 0.16 * Math.sin(this.worldElapsed * 42) + 0.08 * Math.cos(this.worldElapsed * 67);
    const len = (0.95 + boostFactor * 0.55) * flicker;
    const rad = 0.92 + boostFactor * 0.18;
    this.starfighter.leftFlame.scale.set(rad, rad, len);
    this.starfighter.rightFlame.scale.set(rad, rad, len);

    this.shipEngineLight.position.set(this.shipX, this.shipY + 0.2, 1.8);
    this.shipEngineLight.intensity = 2.6 + boostFactor * 1.4 * flicker;
  }

  private updateHoloShadow(): void {
    const altitude = Math.max(0, this.shipY - SHIP_BASE_Y);
    const scaleFactor = Math.max(0.42, 1 - altitude * 0.16);
    this.starfighter.holoShadow.position.set(0, -this.shipY + 0.04, 0.18);
    this.starfighter.holoShadow.scale.set(scaleFactor, scaleFactor, 1);
    this.starfighter.holoShadowUniforms.uOpacity.value = Math.max(0.1, 0.56 * scaleFactor);
  }

  private updateTrackEntities(dz: number, gameplayDelta: number, realDelta: number): void {
    const magnetOn = this.magnetRemaining > 0;

    for (let i = this.entities.length - 1; i >= 0; i -= 1) {
      const e = this.entities[i];
      if (!e.active) {
        this.scene.remove(e.mesh);
        this.entities.splice(i, 1);
        continue;
      }

      e.z += dz;

      // Animate collectibles & powerups
      if (e.kind === 'crystal') {
        e.mesh.rotation.y += realDelta * 2.8;
        e.y = e.baseY + Math.sin(this.worldElapsed * 4.4 + e.bobPhase) * 0.18;
        const halo = e.mesh.getObjectByName('halo');
        if (halo) halo.rotation.z += realDelta * 3.4;

        // Magnet pulls nearby & adjacent-lane crystals smoothly into the starfighter!
        if (magnetOn && !e.collected && e.z > -30 && e.z < 2.6 && Math.abs(e.x - this.shipX) <= 6.2) {
          const pull = 1 - Math.exp(-14 * gameplayDelta);
          e.x += (this.shipX - e.x) * pull;
          e.y += (this.shipY + 0.22 - e.y) * pull;
          e.z += (0 - e.z) * Math.min(1, pull * 0.55);
        }
      } else if (e.kind === 'shield') {
        e.mesh.rotation.y += realDelta * 2.2;
        e.y = e.baseY + Math.sin(this.worldElapsed * 3.6 + e.bobPhase) * 0.22;
        const cage = e.mesh.getObjectByName('cage');
        if (cage) cage.rotation.x += realDelta * 1.9;
      } else if (e.kind === 'magnet') {
        e.mesh.rotation.y += realDelta * 2.4;
        e.y = e.baseY + Math.sin(this.worldElapsed * 3.8 + e.bobPhase) * 0.22;
        const rA = e.mesh.getObjectByName('ringA');
        const rB = e.mesh.getObjectByName('ringB');
        if (rA) rA.rotation.z += realDelta * 3.0;
        if (rB) rB.rotation.x += realDelta * 2.7;
      }

      e.mesh.position.set(e.x, e.y, e.z);

      // Collision checks near ship (ship centered at z = 0)
      if (!e.collected && e.z > -2.1 && e.z < 2.1) {
        if (e.kind === 'crystal') {
          if (Math.abs(e.z) < 1.72 && Math.abs(e.x - this.shipX) < 1.52 && Math.abs(e.y - this.shipY) < 1.95) {
            this.handleCrystalCollect(e);
          }
        } else if (e.kind === 'shield' || e.kind === 'magnet') {
          if (Math.abs(e.z) < 1.85 && Math.abs(e.x - this.shipX) < 1.58 && Math.abs(e.y - this.shipY) < 2.1) {
            this.handlePowerupCollect(e);
          }
        } else if (e.kind === 'wall' || e.kind === 'hurdle') {
          if (this.invulnTimer <= 0 && Math.abs(e.z) < 1.05 && Math.abs(e.x - this.shipX) < 1.3) {
            const clearedHurdle = e.kind === 'hurdle' && this.shipY >= 1.32;
            if (!clearedHurdle) {
              this.handleObstacleImpact(e);
              if (this.phase !== 'playing') return;
            }
          }
        }
      }

      if (e.z > DESPAWN_Z) {
        e.active = false;
        this.scene.remove(e.mesh);
        this.entities.splice(i, 1);
      }
    }
  }

  private handleCrystalCollect(entity: TrackEntity): void {
    entity.collected = true;
    entity.active = false;
    this.scene.remove(entity.mesh);

    this.crystals += 1;
    this.combo = Math.min(MAX_COMBO, this.combo + 1);
    this.comboTimer = COMBO_TIMEOUT_SEC;

    const bonus = 25 * this.combo;
    this.scoreFloat += bonus;
    this.score = Math.floor(this.scoreFloat);

    let crossedNewBestMilestone = false;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      if (this.bestScore >= this.lastMilestoneSavedScore + 150 || this.lastMilestoneSavedScore === 0) {
        this.lastMilestoneSavedScore = this.bestScore;
        crossedNewBestMilestone = true;
      }
    }

    this.audio.playCrystal(this.combo, this.rng.range(-1, 1));
    this.shakeRig.addTrauma(0.11);
    this.emitBurst(entity.x, entity.y, entity.z, 0xffd740, 8, 7.5);
    this.emitBurst(entity.x, entity.y, entity.z, 0x00f5ff, 4, 6.2);
    this.callbacks.onScorePunch();
    this.emitHudState();

    if (crossedNewBestMilestone) {
      this.callbacks.onSaveRequested(
        'milestone',
        this.score,
        this.bestScore,
        Math.floor(this.distance),
        this.crystals,
      );
    }
  }

  private handlePowerupCollect(entity: TrackEntity): void {
    entity.collected = true;
    entity.active = false;
    this.scene.remove(entity.mesh);

    if (entity.kind === 'shield') {
      this.hasShield = true;
      this.starfighter.shieldShell.visible = true;
      this.audio.playPowerup('shield');
      this.callbacks.onBanner('SHIELD ONLINE', 'cyan');
      this.emitBurst(this.shipX, this.shipY, 0, 0x00f5ff, 18, 9.5);
      this.triggerShockwave(this.shipX, this.shipY, 0, 0x00f5ff, 4.5, 0.36);
    } else {
      this.magnetRemaining = MAGNET_DURATION_SEC;
      this.starfighter.magnetRings.visible = true;
      this.audio.playPowerup('magnet');
      this.callbacks.onBanner('MAGNET PULSE ACTIVE', 'magenta');
      this.emitBurst(this.shipX, this.shipY, 0, 0xe845ff, 14, 9.0);
      this.emitBurst(this.shipX, this.shipY, 0, 0xffd54f, 10, 8.2);
      this.triggerShockwave(this.shipX, this.shipY, 0, 0xe845ff, 4.8, 0.36);
    }

    this.punchFov(4.2);
    this.shakeRig.addTrauma(0.24);
    this.emitHudState();
  }

  private handleObstacleImpact(entity: TrackEntity): void {
    entity.collected = true;
    entity.active = false;
    this.scene.remove(entity.mesh);

    if (this.hasShield) {
      // Dramatic shield shockwave shatter!
      this.hasShield = false;
      this.starfighter.shieldShell.visible = false;
      this.invulnTimer = 0.95;

      this.hitstop.trigger(0.078, 0.045);
      this.shakeRig.addTrauma(0.8);
      this.punchFov(6.8);
      this.audio.playShieldShatter();
      this.triggerShockwave(this.shipX, this.shipY + 0.3, -0.4, 0x00f5ff, 9.2, 0.45);
      this.emitBurst(this.shipX, this.shipY + 0.4, -0.4, 0x00f5ff, 22, 14.5);
      this.emitBurst(entity.x, 1.3, entity.z, 0xff2957, 16, 12.0);
      this.callbacks.onBanner('SHIELD SHATTER!', 'cyan');
      this.emitHudState();
      return;
    }

    // Fatal hull impact -> Game Over
    this.phase = 'gameover';
    this.hitstop.trigger(0.115, 0.04);
    this.shakeRig.addTrauma(0.96);
    this.punchFov(8.5);
    this.audio.playCrash();
    this.audio.setPlayingPhase(false);

    this.starfighter.root.visible = false;
    this.starfighter.magnetRings.visible = false;
    this.starfighter.shieldShell.visible = false;
    this.magnetRemaining = 0;

    this.triggerShockwave(this.shipX, this.shipY + 0.3, 0, 0xff1744, 10.5, 0.52);
    this.emitBurst(this.shipX, this.shipY + 0.3, 0, 0xff2957, 26, 15.0);
    this.emitBurst(this.shipX, this.shipY + 0.3, 0, 0x00f5ff, 18, 13.5);
    this.emitBurst(this.shipX, this.shipY + 0.3, 0, 0xffd54f, 12, 11.5);

    this.score = Math.floor(this.scoreFloat);
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
    }
    this.lastMilestoneSavedScore = this.bestScore;

    this.callbacks.onSaveRequested(
      'gameover',
      this.score,
      this.bestScore,
      Math.floor(this.distance),
      this.crystals,
    );
    this.emitHudState();
  }

  private spawnFromBlueprint(bp: SpawnBlueprint): void {
    let mesh: THREE.Group;
    switch (bp.kind) {
      case 'crystal':
        mesh = buildCrystalMesh(this.sharedAssets);
        break;
      case 'wall':
        mesh = buildBarrierWallMesh(this.sharedAssets);
        break;
      case 'hurdle':
        mesh = buildLaserHurdleMesh(this.sharedAssets);
        break;
      case 'shield':
        mesh = buildShieldOrbMesh(this.sharedAssets);
        break;
      case 'magnet':
        mesh = buildMagnetOrbMesh(this.sharedAssets);
        break;
    }

    const x = laneToX(bp.lane);
    mesh.position.set(x, bp.y, bp.z);
    this.scene.add(mesh);

    this.entities.push({
      id: this.nextEntityId++,
      kind: bp.kind,
      lane: bp.lane,
      waveId: bp.waveId,
      mesh,
      x,
      y: bp.y,
      baseY: bp.y,
      z: bp.z,
      active: true,
      collected: false,
      bobPhase: bp.z * 0.25 + bp.lane * 1.1,
    });
  }

  private clearTrackEntities(): void {
    for (const e of this.entities) {
      this.scene.remove(e.mesh);
    }
    this.entities.length = 0;
  }

  private computeNextObstacleInfo(): { safeLanes: LaneIndex[]; nextObstacleZ: number | null } {
    let closestZ = -Infinity;
    for (const e of this.entities) {
      if (!e.active || e.collected) continue;
      if (e.kind !== 'wall' && e.kind !== 'hurdle') continue;
      if (e.z <= 1.15 && e.z > closestZ) {
        closestZ = e.z;
      }
    }

    if (!Number.isFinite(closestZ)) {
      return { safeLanes: [-1, 0, 1], nextObstacleZ: null };
    }

    const blocked = new Set<LaneIndex>();
    for (const e of this.entities) {
      if (!e.active || e.collected) continue;
      if (e.kind !== 'wall' && e.kind !== 'hurdle') continue;
      if (Math.abs(e.z - closestZ) <= 6.5) {
        blocked.add(e.lane);
      }
    }

    const safe = LANES.filter((l) => !blocked.has(l));
    return {
      safeLanes: safe.length > 0 ? safe : [0],
      nextObstacleZ: Number(closestZ.toFixed(2)),
    };
  }

  private updateCamera(realDelta: number): void {
    const isPortrait = this.layoutMode === 'portrait';
    const targetCamX = this.shipX * (isPortrait ? 0.56 : 0.48);
    const targetCamY = (isPortrait ? 5.65 : 4.55) + Math.max(0, this.shipY - SHIP_BASE_Y) * 0.26;
    const targetCamZ = isPortrait ? 12.6 : 8.9;

    const lag = realDelta > 0 ? 1 - Math.exp(-9.5 * realDelta) : 1;
    this.camFollowX += (targetCamX - this.camFollowX) * lag;
    this.camFollowY += (targetCamY - this.camFollowY) * lag;
    this.camFollowZ += (targetCamZ - this.camFollowZ) * lag;

    this.camera.position.set(this.camFollowX, this.camFollowY, this.camFollowZ);
    this.camera.lookAt(this.shipX * 0.24, 1.55 + Math.max(0, this.shipY - SHIP_BASE_Y) * 0.22, -24);

    // Subtle speed-based FOV expansion + decaying dynamic FOV punch
    const speedRatio =
      this.phase === 'playing'
        ? Math.max(0, Math.min(1, (this.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)))
        : 0;
    if (this.fovPunch > 0.001) {
      this.fovPunch *= Math.exp(-realDelta / 0.22);
      if (this.fovPunch < 0.001) this.fovPunch = 0;
    }
    const desiredFov = this.baseFov + speedRatio * 8.5 + this.fovPunch;
    if (Math.abs(this.camera.fov - desiredFov) > 0.01) {
      this.camera.fov = desiredFov;
      this.camera.updateProjectionMatrix();
    }

    // Apply trauma^2 screenshake AFTER base follow & lookAt
    this.shakeRig.apply(realDelta, this.camera);
  }

  private createTrailRibbon(colorHex: number): TrailRibbon {
    const vertexCount = TRAIL_SEGMENTS * 2;
    const positions = new Float32Array(vertexCount * 3);
    const colors = new Float32Array(vertexCount * 3);
    const indices: number[] = [];
    const baseCol = new THREE.Color(colorHex);

    for (let i = 0; i < TRAIL_SEGMENTS; i += 1) {
      const fade = Math.pow(1 - i / (TRAIL_SEGMENTS - 1), 1.6);
      const r = baseCol.r * fade;
      const g = baseCol.g * fade;
      const b = baseCol.b * fade;
      const vi = i * 2;
      colors[vi * 3] = r;
      colors[vi * 3 + 1] = g;
      colors[vi * 3 + 2] = b;
      colors[(vi + 1) * 3] = r;
      colors[(vi + 1) * 3 + 1] = g;
      colors[(vi + 1) * 3 + 2] = b;

      if (i < TRAIL_SEGMENTS - 1) {
        const a = vi;
        const bIdx = vi + 1;
        const c = vi + 2;
        const d = vi + 3;
        indices.push(a, bIdx, c, bIdx, d, c);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setIndex(indices);

    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const mesh = new THREE.Mesh(geometry, mat);
    mesh.frustumCulled = false;

    const history: THREE.Vector3[] = [];
    for (let i = 0; i < TRAIL_SEGMENTS; i += 1) {
      history.push(new THREE.Vector3(0, SHIP_BASE_Y, 1.1 + i * 0.45));
    }
    return { mesh, geometry, positions, history };
  }

  private resetTrails(): void {
    const resetOne = (ribbon: TrailRibbon, xOff: number): void => {
      for (let i = 0; i < TRAIL_SEGMENTS; i += 1) {
        ribbon.history[i].set(xOff, SHIP_BASE_Y, 1.1 + i * 0.42);
      }
      this.syncRibbonGeometry(ribbon);
    };
    resetOne(this.leftTrail, -0.34);
    resetOne(this.rightTrail, 0.34);
  }

  private updateTrails(realDelta: number): void {
    const show = this.starfighter.root.visible;
    this.leftTrail.mesh.visible = show;
    this.rightTrail.mesh.visible = show;
    if (!show) return;

    this.starfighter.root.updateMatrixWorld(true);
    this.tmpVecA.copy(this.starfighter.leftNozzleLocal);
    this.starfighter.visualPivot.localToWorld(this.tmpVecA);

    this.tmpVecB.copy(this.starfighter.rightNozzleLocal);
    this.starfighter.visualPivot.localToWorld(this.tmpVecB);

    const dzBack = (this.phase === 'playing' ? this.speed : 24) * realDelta;
    this.stepRibbon(this.leftTrail, this.tmpVecA, dzBack);
    this.stepRibbon(this.rightTrail, this.tmpVecB, dzBack);
  }

  private stepRibbon(ribbon: TrailRibbon, headPos: THREE.Vector3, dzBack: number): void {
    for (let i = TRAIL_SEGMENTS - 1; i > 0; i -= 1) {
      ribbon.history[i].copy(ribbon.history[i - 1]);
      ribbon.history[i].z += dzBack * 0.72;
    }
    ribbon.history[0].copy(headPos);
    this.syncRibbonGeometry(ribbon);
  }

  private syncRibbonGeometry(ribbon: TrailRibbon): void {
    const pos = ribbon.positions;
    for (let i = 0; i < TRAIL_SEGMENTS; i += 1) {
      const pt = ribbon.history[i];
      const halfW = 0.14 * (1 - i / TRAIL_SEGMENTS);
      const idx = i * 6;
      pos[idx] = pt.x - halfW;
      pos[idx + 1] = pt.y;
      pos[idx + 2] = pt.z;
      pos[idx + 3] = pt.x + halfW;
      pos[idx + 4] = pt.y;
      pos[idx + 5] = pt.z;
    }
    (ribbon.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  private initSpeedStreaks(): void {
    const rng = createSeededRandom(0x2099f1);
    const geo = new THREE.BoxGeometry(0.05, 0.05, 4.6);
    const cyanMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const magMat = new THREE.MeshBasicMaterial({
      color: 0xff2bd6,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    for (let i = 0; i < 48; i += 1) {
      const angle = rng.range(0.08, Math.PI - 0.08);
      const radius = rng.range(8.2, 13.8);
      const mesh = new THREE.Mesh(geo, i % 3 === 0 ? magMat : cyanMat);
      mesh.position.set(
        Math.cos(angle) * radius,
        Math.sin(angle) * radius * 0.78 + 1.2,
        rng.range(-195, 14),
      );
      this.scene.add(mesh);
      this.speedStreaks.push({
        mesh,
        speedMult: rng.range(1.25, 1.85),
      });
    }
  }

  private initParticlePool(): void {
    const geo = new THREE.OctahedronGeometry(0.18, 0);
    for (let i = 0; i < PARTICLE_POOL_SIZE; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
        spinX: 0,
        spinY: 0,
        life: 0,
        maxLife: 0.4,
        active: false,
      });
    }
  }

  private emitBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    speed: number,
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i += 1) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.mesh.visible = true;
      p.mesh.position.set(x, y, z);
      p.mesh.scale.setScalar(this.rng.range(0.7, 1.45));
      p.mat.color.setHex(colorHex);
      p.mat.opacity = 1;

      const theta = this.rng.range(0, Math.PI * 2);
      const up = this.rng.range(-0.25, 1.0);
      const mag = this.rng.range(0.45, 1.1) * speed;
      p.vx = Math.cos(theta) * mag;
      p.vy = up * mag + 2.2;
      p.vz = Math.sin(theta) * mag * 0.7;
      p.spinX = this.rng.range(-8, 8);
      p.spinY = this.rng.range(-8, 8);
      p.maxLife = this.rng.range(0.28, 0.58);
      p.life = p.maxLife;
      spawned += 1;
    }
  }

  private updateParticles(realDelta: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= realDelta;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 18 * realDelta;
      p.mesh.position.x += p.vx * realDelta;
      p.mesh.position.y += p.vy * realDelta;
      p.mesh.position.z += p.vz * realDelta;
      p.mesh.rotation.x += p.spinX * realDelta;
      p.mesh.rotation.y += p.spinY * realDelta;

      const k = p.life / p.maxLife;
      p.mat.opacity = k;
      p.mesh.scale.setScalar(0.35 + k * 0.95);
    }
  }

  private triggerShockwave(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    targetRadius: number,
    durationSec: number,
  ): void {
    this.shockwaveMesh.visible = true;
    this.shockwaveMesh.position.set(x, y, z);
    this.shockwaveMesh.scale.setScalar(0.2);
    this.shockwaveMat.color.setHex(colorHex);
    this.shockwaveMat.opacity = 0.95;
    this.shockwaveMaxLife = durationSec;
    this.shockwaveLife = durationSec;
    this.shockwaveMesh.userData.targetRadius = targetRadius;
  }

  private updateShockwave(realDelta: number): void {
    if (this.shockwaveLife <= 0) return;
    this.shockwaveLife -= realDelta;
    if (this.shockwaveLife <= 0) {
      this.shockwaveLife = 0;
      this.shockwaveMesh.visible = false;
      return;
    }
    const progress = 1 - this.shockwaveLife / this.shockwaveMaxLife;
    const eased = easeOutCubic(progress);
    const maxR = (this.shockwaveMesh.userData.targetRadius as number | undefined) ?? 6;
    this.shockwaveMesh.scale.setScalar(0.3 + eased * maxR);
    this.shockwaveMat.opacity = (1 - progress) * 0.9;
  }

  private renderFrame(): void {
    this.renderer.render(this.scene, this.camera);
    if (!this.firstFrameSignaled) {
      this.firstFrameSignaled = true;
      this.callbacks.onFirstFrameRendered();
    }
  }

  private emitHudState(): void {
    const hud: HudState = {
      phase: this.phase,
      score: this.score,
      bestScore: this.bestScore,
      distance: Math.floor(this.distance),
      crystals: this.crystals,
      combo: this.combo,
      hasShield: this.hasShield,
      magnetRemaining: this.magnetRemaining,
      speed: Math.round(this.speed),
      pausedByHost: this.pausedByHost,
      layoutMode: this.layoutMode,
    };
    this.callbacks.onHudUpdate(hud);
  }
}
