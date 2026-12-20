import * as THREE from 'three';
import { HIGHWAY_HALF_WIDTH, LANE_WIDTH } from './types';
import { SeededRandom } from './random';

export interface HighwayRig {
  group: THREE.Group;
  deckUniforms: {
    uScroll: { value: number };
    uTime: { value: number };
    uSpeedRatio: { value: number };
  };
  pylons: THREE.Mesh[];
  pylonSpan: number;
}

export interface WarpArchItem {
  group: THREE.Group;
  rimMat: THREE.MeshBasicMaterial;
  baseColor: THREE.Color;
  phaseOffset: number;
}

export interface SkylineItem {
  mesh: THREE.Group;
  side: -1 | 1;
}

export interface StarfighterRig {
  root: THREE.Group;
  visualPivot: THREE.Group;
  leftFlame: THREE.Group;
  rightFlame: THREE.Group;
  shieldShell: THREE.Group;
  magnetRings: THREE.Group;
  holoShadow: THREE.Mesh;
  holoShadowUniforms: { uOpacity: { value: number } };
  hullMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  leftNozzleLocal: THREE.Vector3;
  rightNozzleLocal: THREE.Vector3;
}

export interface SharedEntityAssets {
  crystalGeo: THREE.OctahedronGeometry;
  crystalCoreGeo: THREE.OctahedronGeometry;
  crystalRingGeo: THREE.TorusGeometry;
  crystalMat: THREE.MeshStandardMaterial;
  crystalCoreMat: THREE.MeshBasicMaterial;
  crystalRingMat: THREE.MeshBasicMaterial;

  wallBaseGeo: THREE.BoxGeometry;
  wallPillarGeo: THREE.BoxGeometry;
  wallPaneGeo: THREE.BoxGeometry;
  wallBarGeo: THREE.BoxGeometry;
  wallArmorMat: THREE.MeshStandardMaterial;
  wallCoreMat: THREE.MeshStandardMaterial;
  wallGlowMat: THREE.MeshBasicMaterial;
  wallStripeMat: THREE.MeshBasicMaterial;

  hurdleEmitterGeo: THREE.CylinderGeometry;
  hurdleBeamGeo: THREE.CylinderGeometry;
  hurdleStripGeo: THREE.BoxGeometry;
  hurdleEmitterMat: THREE.MeshStandardMaterial;
  hurdleBeamMat: THREE.MeshBasicMaterial;
  hurdleBeamOuterMat: THREE.MeshBasicMaterial;

  shieldCoreGeo: THREE.OctahedronGeometry;
  shieldCageGeo: THREE.IcosahedronGeometry;
  shieldRingGeo: THREE.TorusGeometry;
  shieldCoreMat: THREE.MeshBasicMaterial;
  shieldCageMat: THREE.MeshBasicMaterial;

  magnetCoreGeo: THREE.OctahedronGeometry;
  magnetRingGeo: THREE.TorusGeometry;
  magnetCoreMat: THREE.MeshBasicMaterial;
  magnetRingAMat: THREE.MeshBasicMaterial;
  magnetRingBMat: THREE.MeshBasicMaterial;
}

export function createSharedEntityAssets(): SharedEntityAssets {
  return {
    crystalGeo: new THREE.OctahedronGeometry(0.62, 0),
    crystalCoreGeo: new THREE.OctahedronGeometry(0.32, 0),
    crystalRingGeo: new THREE.TorusGeometry(0.86, 0.045, 6, 20),
    crystalMat: new THREE.MeshStandardMaterial({
      color: 0xffd740,
      emissive: 0xff9d00,
      emissiveIntensity: 1.15,
      metalness: 0.35,
      roughness: 0.18,
      flatShading: true,
    }),
    crystalCoreMat: new THREE.MeshBasicMaterial({
      color: 0xb8ffff,
    }),
    crystalRingMat: new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.85,
    }),

    wallBaseGeo: new THREE.BoxGeometry(2.96, 0.42, 1.16),
    wallPillarGeo: new THREE.BoxGeometry(0.32, 3.45, 1.08),
    wallPaneGeo: new THREE.BoxGeometry(2.44, 2.9, 0.36),
    wallBarGeo: new THREE.BoxGeometry(2.58, 0.16, 0.46),
    wallArmorMat: new THREE.MeshStandardMaterial({
      color: 0x1e132b,
      emissive: 0x2a0818,
      emissiveIntensity: 0.65,
      metalness: 0.65,
      roughness: 0.3,
      flatShading: true,
    }),
    wallCoreMat: new THREE.MeshStandardMaterial({
      color: 0xff0038,
      emissive: 0xe60032,
      emissiveIntensity: 1.85,
      metalness: 0.15,
      roughness: 0.18,
      transparent: true,
      opacity: 0.94,
    }),
    wallGlowMat: new THREE.MeshBasicMaterial({
      color: 0xff2957,
    }),
    wallStripeMat: new THREE.MeshBasicMaterial({
      color: 0xffc4d2,
    }),

    hurdleEmitterGeo: new THREE.CylinderGeometry(0.18, 0.26, 1.24, 6),
    hurdleBeamGeo: new THREE.CylinderGeometry(0.085, 0.085, 2.9, 8),
    hurdleStripGeo: new THREE.BoxGeometry(2.92, 0.08, 0.42),
    hurdleEmitterMat: new THREE.MeshStandardMaterial({
      color: 0x261836,
      emissive: 0x5c1124,
      emissiveIntensity: 0.7,
      metalness: 0.6,
      roughness: 0.3,
      flatShading: true,
    }),
    hurdleBeamMat: new THREE.MeshBasicMaterial({
      color: 0xff5233,
    }),
    hurdleBeamOuterMat: new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.72,
    }),

    shieldCoreGeo: new THREE.OctahedronGeometry(0.48, 0),
    shieldCageGeo: new THREE.IcosahedronGeometry(0.95, 0),
    shieldRingGeo: new THREE.TorusGeometry(1.12, 0.045, 6, 24),
    shieldCoreMat: new THREE.MeshBasicMaterial({
      color: 0xd8ffff,
    }),
    shieldCageMat: new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      wireframe: true,
    }),

    magnetCoreGeo: new THREE.OctahedronGeometry(0.46, 0),
    magnetRingGeo: new THREE.TorusGeometry(0.94, 0.065, 8, 24),
    magnetCoreMat: new THREE.MeshBasicMaterial({
      color: 0xffe885,
    }),
    magnetRingAMat: new THREE.MeshBasicMaterial({
      color: 0xe845ff,
    }),
    magnetRingBMat: new THREE.MeshBasicMaterial({
      color: 0xffca28,
    }),
  };
}

export function createSkyDome(): { mesh: THREE.Mesh; uniforms: { uTime: { value: number } } } {
  const uniforms = {
    uTime: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldDir;

      void main() {
        float h = clamp(vWorldDir.y, -0.25, 1.0);
        vec3 zenith = vec3(0.016, 0.020, 0.085);
        vec3 upper = vec3(0.082, 0.032, 0.215);
        vec3 mid = vec3(0.245, 0.052, 0.365);
        vec3 horizon = vec3(0.86, 0.16, 0.48);
        vec3 lowerGlow = vec3(0.06, 0.025, 0.14);

        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.18, h));
        col = mix(col, upper, smoothstep(0.14, 0.46, h));
        col = mix(col, zenith, smoothstep(0.42, 0.88, h));
        col = mix(lowerGlow, col, smoothstep(-0.18, 0.02, h));

        // Forward synthwave sunset glow concentrated down -Z
        float forwardGlow = pow(max(0.0, -vWorldDir.z), 4.0) * exp(-abs(h - 0.04) * 7.5);
        col += vec3(1.0, 0.36, 0.56) * forwardGlow * 0.55;

        // Subtle cyber aurora waves in the upper sky
        float auroraWave = sin(vWorldDir.x * 7.0 + uTime * 0.35) * cos(vWorldDir.z * 5.0 - uTime * 0.22);
        float auroraBand = smoothstep(0.16, 0.42, h) * (1.0 - smoothstep(0.44, 0.78, h));
        col += vec3(0.0, 0.55, 0.75) * max(0.0, auroraWave) * auroraBand * 0.12;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(340, 28, 18), mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

export function createHorizonSun(): { group: THREE.Group; uniforms: { uTime: { value: number } } } {
  const group = new THREE.Group();
  const uniforms = { uTime: { value: 0 } };

  const sunMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        // Synthwave solar gradient: warm gold top -> neon coral -> hot magenta bottom
        vec3 topCol = vec3(1.0, 0.93, 0.48);
        vec3 midCol = vec3(1.0, 0.42, 0.26);
        vec3 botCol = vec3(1.0, 0.10, 0.55);
        vec3 col = mix(botCol, midCol, smoothstep(-0.7, 0.15, p.y));
        col = mix(col, topCol, smoothstep(0.1, 0.85, p.y));

        // Retro horizontal scanline cutouts across lower half
        float alpha = 1.0 - smoothstep(0.955, 1.0, r);
        if (p.y < 0.12) {
          float stripePos = fract((p.y + 1.0) * 8.5 - uTime * 0.18);
          float gapWidth = mix(0.46, 0.07, smoothstep(-0.85, 0.12, p.y));
          float stripeMask = smoothstep(gapWidth, gapWidth + 0.05, stripePos);
          alpha *= stripeMask;
        }

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const sunDisc = new THREE.Mesh(new THREE.PlaneGeometry(78, 78), sunMat);
  group.add(sunDisc);

  // Soft additive outer glow behind the sun
  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float glow = exp(-r * 2.45) * 0.72;
        vec3 col = mix(vec3(1.0, 0.16, 0.58), vec3(1.0, 0.65, 0.25), clamp(1.0 - r, 0.0, 1.0));
        gl_FragColor = vec4(col * glow, glow);
      }
    `,
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(175, 175), haloMat);
  halo.position.z = -2;
  group.add(halo);

  group.position.set(0, 27, -238);
  return { group, uniforms };
}

export function createStarfield(rng: SeededRandom): THREE.Points {
  const count = 420;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  const palette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0x9bf6ff),
    new THREE.Color(0xffb3e6),
    new THREE.Color(0xffe58f),
  ];

  for (let i = 0; i < count; i += 1) {
    const theta = rng.range(0, Math.PI * 2);
    const phi = rng.range(0.08, Math.PI * 0.48);
    const radius = rng.range(210, 310);

    positions[i * 3] = radius * Math.cos(theta) * Math.cos(phi);
    positions[i * 3 + 1] = Math.abs(radius * Math.sin(phi)) + 6;
    positions[i * 3 + 2] = radius * Math.sin(theta) * Math.cos(phi) - 40;

    const c = rng.pick(palette);
    const brightness = rng.range(0.55, 1.0);
    colors[i * 3] = c.r * brightness;
    colors[i * 3 + 1] = c.g * brightness;
    colors[i * 3 + 2] = c.b * brightness;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.PointsMaterial({
    size: 1.5,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    fog: false,
    depthWrite: false,
  });

  return new THREE.Points(geo, mat);
}

export function createHighwayDeck(): HighwayRig {
  const group = new THREE.Group();

  const deckUniforms = {
    uScroll: { value: 0 },
    uTime: { value: 0 },
    uSpeedRatio: { value: 0 },
  };

  const deckWidth = HIGHWAY_HALF_WIDTH * 2;
  const deckLength = 264;

  const deckMat = new THREE.ShaderMaterial({
    uniforms: deckUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uScroll;
      uniform float uTime;
      uniform float uSpeedRatio;
      varying vec3 vWorldPos;

      float bandLine(float coord, float halfWidth, float feather) {
        return 1.0 - smoothstep(halfWidth, halfWidth + feather, abs(coord));
      }

      void main() {
        float x = vWorldPos.x;
        float z = vWorldPos.z;
        float zScrolled = z - uScroll;

        // Deep glossy cyber carbon roadbed with subtle sunset sheen
        vec3 baseCol = vec3(0.025, 0.032, 0.088);
        float centerSheen = exp(-abs(x) * 0.24) * 0.08;
        baseCol += vec3(0.28, 0.05, 0.34) * centerSheen;

        // Crisp lane divider rails at x = +/- 1.7 (between the 3 lanes)
        float divL = bandLine(x + 1.7, 0.045, 0.09);
        float divR = bandLine(x - 1.7, 0.045, 0.09);
        float laneDividers = max(divL, divR);

        // Outer neon curbs at x = +/- 5.35
        float outerL = bandLine(x + 5.35, 0.11, 0.22);
        float outerR = bandLine(x - 5.35, 0.11, 0.22);
        float outerCurbs = max(outerL, outerR);

        // Subtle lane center pulse tracks at -3.4, 0.0, +3.4
        float laneMod = mod(x + 1.7, 3.4) - 1.7;
        float centerGuide = bandLine(laneMod, 0.025, 0.08) * 0.22;

        // Scrolling transverse synthwave grid lines every 6.0 units
        float gridCell = fract(zScrolled / 6.0);
        float gridDist = min(gridCell, 1.0 - gridCell);
        float crossLine = 1.0 - smoothstep(0.015, 0.055, gridDist);

        // Fine sub-grid lines every 1.5 units
        float subCell = fract(zScrolled / 1.5);
        float subDist = min(subCell, 1.0 - subCell);
        float subLine = (1.0 - smoothstep(0.01, 0.035, subDist)) * 0.18;

        // Forward-flowing energy chevron pulse along each lane
        float chevronWave = fract((zScrolled + abs(laneMod) * 1.15) / 14.0);
        float chevron = (1.0 - smoothstep(0.0, 0.08, abs(chevronWave - 0.5))) * (1.0 - smoothstep(0.65, 1.25, abs(laneMod)));

        vec3 cyanGlow = vec3(0.0, 0.94, 1.0);
        vec3 magentaGlow = vec3(1.0, 0.16, 0.78);
        vec3 violetGrid = vec3(0.42, 0.26, 0.98);

        vec3 col = baseCol;
        col += violetGrid * (crossLine * 0.58 + subLine);
        col += cyanGlow * (laneDividers * 1.15 + centerGuide + chevron * (0.28 + 0.18 * uSpeedRatio));
        col += mix(magentaGlow, cyanGlow, 0.35 + 0.25 * sin(uTime * 1.8 - z * 0.04)) * outerCurbs * 1.25;

        // Smooth atmospheric horizon fog matching scene fog (#120729)
        float dist = max(0.0, -z);
        float fogFactor = smoothstep(75.0, 232.0, dist);
        vec3 fogColor = vec3(0.075, 0.032, 0.168);
        col = mix(col, fogColor, fogFactor);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const deckMesh = new THREE.Mesh(new THREE.PlaneGeometry(deckWidth, deckLength, 1, 1), deckMat);
  deckMesh.rotation.x = -Math.PI / 2;
  deckMesh.position.set(0, 0, -108);
  group.add(deckMesh);

  // Under-deck glowing cyber apron so outer edges look elevated above the neon abyss
  const sideRailGeo = new THREE.BoxGeometry(0.32, 0.36, deckLength);
  const sideRailMat = new THREE.MeshStandardMaterial({
    color: 0x161232,
    emissive: 0x00d9ff,
    emissiveIntensity: 0.7,
    metalness: 0.65,
    roughness: 0.25,
  });
  for (const side of [-1, 1] as const) {
    const rail = new THREE.Mesh(sideRailGeo, sideRailMat);
    rail.position.set(side * (HIGHWAY_HALF_WIDTH + 0.16), 0.16, -108);
    group.add(rail);
  }

  // Scrolling glowing edge light pylons along both sides
  const pylons: THREE.Mesh[] = [];
  const pylonGeo = new THREE.BoxGeometry(0.24, 1.35, 0.28);
  const pylonCyanMat = new THREE.MeshBasicMaterial({ color: 0x00f5ff });
  const pylonMagMat = new THREE.MeshBasicMaterial({ color: 0xff2bd6 });
  const pylonCountPerSide = 16;
  const pylonSpacing = 15;
  const pylonSpan = pylonCountPerSide * pylonSpacing;

  for (let i = 0; i < pylonCountPerSide; i += 1) {
    const z = 14 - i * pylonSpacing;
    const mat = i % 2 === 0 ? pylonCyanMat : pylonMagMat;
    for (const side of [-1, 1] as const) {
      const pylon = new THREE.Mesh(pylonGeo, mat);
      pylon.position.set(side * (HIGHWAY_HALF_WIDTH + 0.38), 0.72, z);
      group.add(pylon);
      pylons.push(pylon);
    }
  }

  return { group, deckUniforms, pylons, pylonSpan };
}

export function createWarpArchPool(count = 12, spacing = 22): {
  group: THREE.Group;
  arches: WarpArchItem[];
  span: number;
} {
  const group = new THREE.Group();
  const arches: WarpArchItem[] = [];
  const span = count * spacing;

  const frameGeo = new THREE.TorusGeometry(9.6, 0.34, 6, 8);
  const rimGeo = new THREE.TorusGeometry(9.05, 0.14, 6, 8);
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x141730,
    emissive: 0x160a33,
    emissiveIntensity: 0.6,
    metalness: 0.72,
    roughness: 0.25,
    flatShading: true,
  });

  const cyanCol = new THREE.Color(0x00f5ff);
  const magCol = new THREE.Color(0xff2bd6);
  const violetCol = new THREE.Color(0x8b5cf6);

  for (let i = 0; i < count; i += 1) {
    const archGroup = new THREE.Group();
    const baseColor = i % 3 === 0 ? cyanCol.clone() : i % 3 === 1 ? magCol.clone() : violetCol.clone();
    const rimMat = new THREE.MeshBasicMaterial({
      color: baseColor.clone(),
    });

    const frame = new THREE.Mesh(frameGeo, frameMat);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    // Align octagon so flat sides sit neatly horizontal/vertical
    frame.rotation.z = Math.PI / 8;
    rim.rotation.z = Math.PI / 8;

    archGroup.add(frame);
    archGroup.add(rim);
    archGroup.position.set(0, 3.35, 16 - i * spacing);
    group.add(archGroup);

    arches.push({
      group: archGroup,
      rimMat,
      baseColor,
      phaseOffset: i * 0.7,
    });
  }

  return { group, arches, span };
}

export function createCyberSkyline(rng: SeededRandom, countPerSide = 14, spacing = 18): {
  group: THREE.Group;
  items: SkylineItem[];
  span: number;
} {
  const group = new THREE.Group();
  const items: SkylineItem[] = [];
  const span = countPerSide * spacing;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x0d0b24,
    emissive: 0x1b0b3d,
    emissiveIntensity: 0.55,
    metalness: 0.5,
    roughness: 0.45,
    flatShading: true,
  });
  const neonEdgeCyan = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.72 });
  const neonEdgeMag = new THREE.MeshBasicMaterial({ color: 0xff2a85, transparent: true, opacity: 0.72 });

  for (let i = 0; i < countPerSide; i += 1) {
    const z = 12 - i * spacing;
    for (const side of [-1, 1] as const) {
      const tower = new THREE.Group();
      const h = rng.range(7.5, 24);
      const w = rng.range(2.6, 5.4);
      const d = rng.range(2.8, 5.6);

      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
      box.position.y = h * 0.5 - 3.5;
      tower.add(box);

      // Luminous top crown beacon bar
      const crownMat = (i + (side > 0 ? 1 : 0)) % 2 === 0 ? neonEdgeCyan : neonEdgeMag;
      const crown = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.24, d + 0.16), crownMat);
      crown.position.y = h - 3.6;
      tower.add(crown);

      // Vertical neon spire strip facing the highway
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, h * 0.78, 0.18), crownMat);
      strip.position.set(-side * (w * 0.5 + 0.04), h * 0.45 - 3.5, 0);
      tower.add(strip);

      const xOffset = rng.range(15.5, 32.0);
      tower.position.set(side * xOffset, 0, z);
      group.add(tower);
      items.push({ mesh: tower, side });
    }
  }

  return { group, items, span };
}

export function createStarfighter(): StarfighterRig {
  const root = new THREE.Group();
  const visualPivot = new THREE.Group();
  root.add(visualPivot);

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x35477d,
    emissive: 0x10295c,
    emissiveIntensity: 0.72,
    metalness: 0.72,
    roughness: 0.22,
    flatShading: true,
  });

  const accentDarkMat = new THREE.MeshStandardMaterial({
    color: 0x101730,
    emissive: 0x080c24,
    emissiveIntensity: 0.4,
    metalness: 0.82,
    roughness: 0.28,
    flatShading: true,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x00f5ff,
    emissive: 0x00e5ff,
    emissiveIntensity: 1.55,
    metalness: 0.2,
    roughness: 0.15,
  });

  const magentaTrimMat = new THREE.MeshBasicMaterial({
    color: 0xff2bd6,
  });

  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x56f7ff,
    emissive: 0x19d8ff,
    emissiveIntensity: 0.95,
    metalness: 0.9,
    roughness: 0.08,
    flatShading: true,
  });

  // 1. Sleek faceted nosecone pointing along -Z
  const noseGeo = new THREE.ConeGeometry(0.46, 1.95, 4);
  noseGeo.rotateX(-Math.PI / 2);
  noseGeo.rotateZ(Math.PI / 4);
  noseGeo.scale(1.15, 0.58, 1.0);
  const nose = new THREE.Mesh(noseGeo, hullMat);
  nose.position.set(0, 0.04, -1.42);
  visualPivot.add(nose);

  // 2. Central faceted fuselage spine
  const bodyGeo = new THREE.BoxGeometry(0.92, 0.42, 1.75);
  const body = new THREE.Mesh(bodyGeo, hullMat);
  body.position.set(0, 0.02, -0.05);
  visualPivot.add(body);

  // Dorsal cyber ridge + luminous cyan centerline strip
  const dorsalStrip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 2.35), trimMat);
  dorsalStrip.position.set(0, 0.26, -0.45);
  visualPivot.add(dorsalStrip);

  // 3. Faceted glowing cockpit canopy
  const canopyGeo = new THREE.OctahedronGeometry(0.44, 0);
  canopyGeo.scale(0.9, 0.62, 1.85);
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(0, 0.26, -0.42);
  visualPivot.add(canopy);

  // 4. Swept delta main wings (sculpted faceted triangles)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.38, 0.55);
  wingShape.lineTo(1.88, -0.68);
  wingShape.lineTo(1.66, -0.95);
  wingShape.lineTo(0.42, -0.78);
  wingShape.closePath();

  const wingExtrude = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 1,
  });
  wingExtrude.rotateX(-Math.PI / 2);

  const rightWing = new THREE.Mesh(wingExtrude, hullMat);
  rightWing.position.set(0, -0.04, 0.1);
  visualPivot.add(rightWing);

  const leftWing = rightWing.clone();
  leftWing.scale.x = -1;
  visualPivot.add(leftWing);

  // Glowing wing leading-edge neon strips + vertical canted wingtip stabilizers
  const tipFinGeo = new THREE.BoxGeometry(0.08, 0.48, 0.72);
  const tipGlowGeo = new THREE.BoxGeometry(0.11, 0.12, 0.78);
  const wingStripGeo = new THREE.BoxGeometry(0.09, 0.07, 1.78);

  for (const side of [-1, 1] as const) {
    const fin = new THREE.Mesh(tipFinGeo, accentDarkMat);
    fin.position.set(side * 1.76, 0.18, 0.66);
    fin.rotation.z = -side * 0.28;
    visualPivot.add(fin);

    const tipLight = new THREE.Mesh(tipGlowGeo, side < 0 ? trimMat : magentaTrimMat);
    tipLight.position.set(side * 1.82, 0.36, 0.68);
    tipLight.rotation.z = -side * 0.28;
    visualPivot.add(tipLight);

    const edgeStrip = new THREE.Mesh(wingStripGeo, trimMat);
    edgeStrip.position.set(side * 1.12, 0.06, 0.12);
    edgeStrip.rotation.y = side * 0.68;
    visualPivot.add(edgeStrip);
  }

  // Twin dorsal tail fins
  const tailFinGeo = new THREE.BoxGeometry(0.08, 0.56, 0.85);
  for (const side of [-1, 1] as const) {
    const tFin = new THREE.Mesh(tailFinGeo, accentDarkMat);
    tFin.position.set(side * 0.44, 0.32, 0.62);
    tFin.rotation.z = -side * 0.24;
    visualPivot.add(tFin);
  }

  // 5. Twin rear engine nacelles + animated cyan thruster flame cones
  const nacelleGeo = new THREE.CylinderGeometry(0.21, 0.24, 0.92, 8);
  nacelleGeo.rotateX(Math.PI / 2);
  const nozzleRingGeo = new THREE.TorusGeometry(0.18, 0.04, 6, 12);

  const createFlameGroup = (): THREE.Group => {
    const fg = new THREE.Group();
    const outerGeo = new THREE.ConeGeometry(0.22, 1.35, 8);
    outerGeo.rotateX(Math.PI / 2);
    outerGeo.translate(0, 0, 0.68);
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const innerGeo = new THREE.ConeGeometry(0.11, 0.82, 8);
    innerGeo.rotateX(Math.PI / 2);
    innerGeo.translate(0, 0, 0.42);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xeaffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    fg.add(new THREE.Mesh(outerGeo, outerMat));
    fg.add(new THREE.Mesh(innerGeo, innerMat));
    return fg;
  };

  const leftNozzleLocal = new THREE.Vector3(-0.34, 0.0, 1.05);
  const rightNozzleLocal = new THREE.Vector3(0.34, 0.0, 1.05);

  const leftFlame = createFlameGroup();
  const rightFlame = createFlameGroup();

  for (const [side, flame] of [
    [-1, leftFlame],
    [1, rightFlame],
  ] as const) {
    const nacelle = new THREE.Mesh(nacelleGeo, accentDarkMat);
    nacelle.position.set(side * 0.34, 0.0, 0.66);
    visualPivot.add(nacelle);

    const ring = new THREE.Mesh(nozzleRingGeo, trimMat);
    ring.position.set(side * 0.34, 0.0, 1.1);
    visualPivot.add(ring);

    flame.position.set(side * 0.34, 0.0, 1.08);
    visualPivot.add(flame);
  }

  // 6. Shield Bubble Aura (hidden until Shield Orb collected)
  const shieldShell = new THREE.Group();
  const shieldWire = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.98, 1),
    new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const shieldInner = new THREE.Mesh(
    new THREE.SphereGeometry(1.92, 20, 16),
    new THREE.MeshBasicMaterial({
      color: 0x00d9ff,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  shieldShell.add(shieldWire, shieldInner);
  shieldShell.position.set(0, 0.12, -0.1);
  shieldShell.visible = false;
  visualPivot.add(shieldShell);

  // 7. Magnet Field Orbiting Rings (hidden until Magnet Orb collected)
  const magnetRings = new THREE.Group();
  const magRingA = new THREE.Mesh(
    new THREE.TorusGeometry(2.05, 0.055, 8, 32),
    new THREE.MeshBasicMaterial({
      color: 0xe845ff,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  magRingA.rotation.x = Math.PI / 2;
  const magRingB = new THREE.Mesh(
    new THREE.TorusGeometry(1.78, 0.045, 8, 32),
    new THREE.MeshBasicMaterial({
      color: 0xffd54f,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  magRingB.rotation.x = Math.PI / 3;
  magRingB.rotation.y = Math.PI / 5;
  magnetRings.add(magRingA, magRingB);
  magnetRings.position.set(0, 0.18, -0.1);
  magnetRings.visible = false;
  visualPivot.add(magnetRings);

  // 8. Soft Radial Plasma Under-Glow projected onto the highway deck (no hard disc edge)
  const holoShadowUniforms = { uOpacity: { value: 0.45 } };
  const holoShadowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: holoShadowUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r2 = dot(p, p);
        float glow = exp(-r2 * 4.2) * (1.0 - smoothstep(0.65, 1.0, sqrt(r2)));
        vec3 col = mix(vec3(0.0, 0.72, 1.0), vec3(0.65, 0.98, 1.0), glow);
        gl_FragColor = vec4(col * glow * uOpacity, glow * uOpacity);
      }
    `,
  });
  const holoShadow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 4.6), holoShadowMat);
  holoShadow.rotation.x = -Math.PI / 2;
  holoShadow.position.set(0, 0.04, 0.15);
  root.add(holoShadow);

  return {
    root,
    visualPivot,
    leftFlame,
    rightFlame,
    shieldShell,
    magnetRings,
    holoShadow,
    holoShadowUniforms,
    hullMat,
    trimMat,
    leftNozzleLocal,
    rightNozzleLocal,
  };
}

export function buildCrystalMesh(assets: SharedEntityAssets): THREE.Group {
  const g = new THREE.Group();
  const outer = new THREE.Mesh(assets.crystalGeo, assets.crystalMat);
  outer.scale.set(0.88, 1.32, 0.88);
  const core = new THREE.Mesh(assets.crystalCoreGeo, assets.crystalCoreMat);
  core.scale.set(0.85, 1.35, 0.85);
  const halo = new THREE.Mesh(assets.crystalRingGeo, assets.crystalRingMat);
  halo.rotation.x = Math.PI * 0.36;
  halo.name = 'halo';
  g.add(outer, core, halo);
  return g;
}

export function buildBarrierWallMesh(assets: SharedEntityAssets): THREE.Group {
  const g = new THREE.Group();

  const base = new THREE.Mesh(assets.wallBaseGeo, assets.wallArmorMat);
  base.position.y = 0.21;
  g.add(base);

  const leftPillar = new THREE.Mesh(assets.wallPillarGeo, assets.wallArmorMat);
  leftPillar.position.set(-1.32, 1.72, 0);
  const rightPillar = new THREE.Mesh(assets.wallPillarGeo, assets.wallArmorMat);
  rightPillar.position.set(1.32, 1.72, 0);
  g.add(leftPillar, rightPillar);

  const pane = new THREE.Mesh(assets.wallPaneGeo, assets.wallCoreMat);
  pane.position.y = 1.85;
  g.add(pane);

  // High-contrast warning bars across the crimson energy wall
  for (const barY of [0.85, 1.75, 2.65]) {
    const bar = new THREE.Mesh(assets.wallBarGeo, assets.wallGlowMat);
    bar.position.y = barY;
    g.add(bar);
  }
  const topCap = new THREE.Mesh(assets.wallBarGeo, assets.wallStripeMat);
  topCap.position.y = 3.38;
  g.add(topCap);

  return g;
}

export function buildLaserHurdleMesh(assets: SharedEntityAssets): THREE.Group {
  const g = new THREE.Group();

  for (const side of [-1, 1] as const) {
    const emitter = new THREE.Mesh(assets.hurdleEmitterGeo, assets.hurdleEmitterMat);
    emitter.position.set(side * (LANE_WIDTH * 0.44), 0.62, 0);
    g.add(emitter);
  }

  for (const beamY of [0.46, 0.96]) {
    const beam = new THREE.Mesh(assets.hurdleBeamGeo, assets.hurdleBeamMat);
    beam.rotation.z = Math.PI / 2;
    beam.position.y = beamY;
    g.add(beam);

    const glow = new THREE.Mesh(assets.hurdleBeamGeo, assets.hurdleBeamOuterMat);
    glow.rotation.z = Math.PI / 2;
    glow.scale.set(1.75, 1, 1.75);
    glow.position.y = beamY;
    g.add(glow);
  }

  const deckStrip = new THREE.Mesh(assets.hurdleStripGeo, assets.wallGlowMat);
  deckStrip.position.y = 0.05;
  g.add(deckStrip);

  return g;
}

export function buildShieldOrbMesh(assets: SharedEntityAssets): THREE.Group {
  const g = new THREE.Group();
  const core = new THREE.Mesh(assets.shieldCoreGeo, assets.shieldCoreMat);
  const cage = new THREE.Mesh(assets.shieldCageGeo, assets.shieldCageMat);
  cage.name = 'cage';
  const ring = new THREE.Mesh(assets.shieldRingGeo, assets.crystalRingMat);
  ring.rotation.x = Math.PI / 2;
  ring.name = 'ring';
  g.add(core, cage, ring);
  return g;
}

export function buildMagnetOrbMesh(assets: SharedEntityAssets): THREE.Group {
  const g = new THREE.Group();
  const core = new THREE.Mesh(assets.magnetCoreGeo, assets.magnetCoreMat);
  const ringA = new THREE.Mesh(assets.magnetRingGeo, assets.magnetRingAMat);
  ringA.rotation.x = Math.PI / 3;
  ringA.name = 'ringA';
  const ringB = new THREE.Mesh(assets.magnetRingGeo, assets.magnetRingBMat);
  ringB.rotation.y = Math.PI / 3;
  ringB.name = 'ringB';
  g.add(core, ringA, ringB);
  return g;
}
