import { createSeededRng } from './prng';
import {
  BaubleData,
  FoliageData,
  FairyLightData,
  GroundData,
  StarData,
  TreeConfig,
  TreeGeometry,
  TrunkData,
} from './types';

// Proportions: tall, noble vertical spruce silhouette (~1.65:1 foliage, ~2.0:1 overall)
const TREE_TOP_Y = -19.8;
const TREE_BOT_Y = 10.6;
const TREE_H = TREE_BOT_Y - TREE_TOP_Y; // 30.4 units
const MAX_RADIUS = 9.5;

function buildFoliage(config: TreeConfig, rng: () => number): FoliageData {
  const fList: number[] = [];
  const tiers = config.tiers + 2; // Extra tiers for the taller vertical silhouette
  const density = config.foliageDensity;

  // 1a. Inner dark foliage core so no hollow background gaps peek through
  const coreRows = Math.round(68 * density);
  for (let rIdx = 0; rIdx <= coreRows; rIdx++) {
    const globalH = rIdx / coreRows;
    const y = TREE_TOP_Y + 0.8 + globalH * (TREE_H - 1.0);
    const coreR = 0.20 + Math.pow(globalH, 0.88) * MAX_RADIUS * 0.66;
    const segs = Math.max(14, Math.floor(coreR * 13 * density));

    for (let s = 0; s < segs; s++) {
      const theta = (s / segs) * Math.PI * 2 + rIdx * 0.31;
      const rr = coreR * (0.70 + rng() * 0.30);
      const x = Math.cos(theta) * rr;
      const z = Math.sin(theta) * rr;
      const nx0 = Math.cos(theta);
      const nz0 = Math.sin(theta);
      const ny0 = -0.25;
      const nLen = Math.hypot(nx0, ny0, nz0) || 1;
      const ao = 0.28 + globalH * 0.08 + rng() * 0.08;
      // edge = 0 (inner core), heightFrac = globalH
      fList.push(x, y, z, nx0 / nLen, ny0 / nLen, nz0 / nLen, ao, 0.0, globalH);
    }
  }

  // 1b. Overlapping, drooping, scalloped pine bough tiers
  const layersY = Math.round(20 * density);
  for (let tier = 0; tier < tiers; tier++) {
    const frac0 = tier / tiers;
    const frac1 = Math.min(1.0, (tier + 1.42) / tiers);
    const y0 = TREE_TOP_Y + frac0 * TREE_H * 0.91;
    const y1 = TREE_TOP_Y + frac1 * TREE_H;
    const lobes = 5 + Math.floor(tier * 0.68);
    const tierPhase = tier * 1.93 + rng() * 0.25;

    for (let ly = 0; ly <= layersY; ly++) {
      const u = ly / layersY; // 0 = upper shelf of bough, 1 = drooping outer skirt
      const yBase = y0 + u * (y1 - y0);
      const globalH = Math.max(0, Math.min(1, (yBase - TREE_TOP_Y) / TREE_H));

      // Tapered top crown opening smoothly into full lower boughs
      const coneEnvelope = 0.22 + Math.pow(globalH, 0.86) * MAX_RADIUS;
      const boughFlare = 0.34 + 0.74 * Math.pow(u, 0.7);
      const baseRadius = coneEnvelope * boughFlare;

      const ringSamples = Math.max(24, Math.floor(baseRadius * 28 * density));

      for (let s = 0; s < ringSamples; s++) {
        const theta = (s / ringSamples) * Math.PI * 2 + ly * 0.17 + tierPhase;
        const lobeWave =
          Math.sin(theta * lobes + tierPhase) * 0.16 +
          Math.cos(theta * (lobes * 2 - 1) - tierPhase) * 0.065;

        const depthJitter = (rng() - 0.38) * 0.44;
        const r = Math.max(0.08, baseRadius * (1 + lobeWave) + depthJitter);

        const droop =
          Math.pow(u, 1.75) * (0.55 + lobeWave * 0.98) + (rng() - 0.5) * 0.18;
        const x = Math.cos(theta) * r;
        const z = Math.sin(theta) * r;
        const y = yBase + droop;

        const nx0 = Math.cos(theta) + Math.cos(theta * lobes + tierPhase) * 0.22;
        const nz0 = Math.sin(theta) + Math.sin(theta * lobes + tierPhase) * 0.22;
        const ny0 = -0.54 + u * 0.4;
        const nLen = Math.hypot(nx0, ny0, nz0) || 1;

        // Ambient occlusion: darker deep under-skirt, brighter upper bough crest
        const ao = Math.min(
          1.0,
          Math.max(0.36, 0.62 + lobeWave * 1.15 + (1 - u) * 0.26 - globalH * 0.06)
        );
        const edge = Math.min(1.0, Math.max(0.15, u * 0.75 + Math.max(0, lobeWave) * 1.6));

        fList.push(x, y, z, nx0 / nLen, ny0 / nLen, nz0 / nLen, ao, edge, globalH);
      }
    }
  }

  const count = fList.length / 9;
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const z = new Float32Array(count);
  const nx = new Float32Array(count);
  const ny = new Float32Array(count);
  const nz = new Float32Array(count);
  const ao = new Float32Array(count);
  const edge = new Float32Array(count);
  const heightFrac = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const k = i * 9;
    x[i] = fList[k];
    y[i] = fList[k + 1];
    z[i] = fList[k + 2];
    nx[i] = fList[k + 3];
    ny[i] = fList[k + 4];
    nz[i] = fList[k + 5];
    ao[i] = fList[k + 6];
    edge[i] = fList[k + 7];
    heightFrac[i] = fList[k + 8];
  }

  return { count, x, y, z, nx, ny, nz, ao, edge, heightFrac };
}

function buildTrunk(): { trunk: TrunkData; trunkBotY: number } {
  const tList: number[] = [];
  const trunkTop = TREE_BOT_Y - 1.0;
  const trunkBot = TREE_BOT_Y + 7.2;
  const span = trunkBot - trunkTop;

  for (let y = trunkTop; y <= trunkBot; y += 0.10) {
    const frac = (y - trunkTop) / span;
    const taper = 1.28 + frac * 0.28;
    const flare = frac > 0.72 ? Math.pow((frac - 0.72) / 0.28, 1.85) * 0.85 : 0;
    const baseR = taper + flare;
    const segs = 68;

    for (let s = 0; s < segs; s++) {
      const th = (s / segs) * Math.PI * 2;
      const ridge =
        Math.sin(th * 11 + Math.sin(y * 0.7) * 0.65) * 0.52 +
        Math.cos(th * 23 - y * 0.45) * 0.28;
      const r = baseR + ridge * 0.09;
      // Under-bough ambient occlusion at top of trunk
      const topShadow = frac < 0.25 ? 0.62 + (frac / 0.25) * 0.38 : 1.0;
      const barkShade = (0.76 + 0.24 * ridge) * topShadow;

      const nx0 = Math.cos(th) + Math.cos(th * 11) * 0.14;
      const nz0 = Math.sin(th) + Math.sin(th * 11) * 0.14;
      const ny0 = 0.04;
      const nLen = Math.hypot(nx0, ny0, nz0) || 1;

      tList.push(
        Math.cos(th) * r,
        y,
        Math.sin(th) * r,
        nx0 / nLen,
        ny0 / nLen,
        nz0 / nLen,
        barkShade,
        frac
      );
    }
  }

  const count = tList.length / 8;
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const z = new Float32Array(count);
  const nx = new Float32Array(count);
  const ny = new Float32Array(count);
  const nz = new Float32Array(count);
  const bark = new Float32Array(count);
  const heightFrac = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const k = i * 8;
    x[i] = tList[k];
    y[i] = tList[k + 1];
    z[i] = tList[k + 2];
    nx[i] = tList[k + 3];
    ny[i] = tList[k + 4];
    nz[i] = tList[k + 5];
    bark[i] = tList[k + 6];
    heightFrac[i] = tList[k + 7];
  }

  return {
    trunk: { count, x, y, z, nx, ny, nz, bark, heightFrac },
    trunkBotY: trunkBot,
  };
}

function buildBaubles(config: TreeConfig, rng: () => number): BaubleData {
  const bList: number[] = [];
  const baubleCount = config.ornamentCount;
  const goldenAngle = 2.399963229728653;

  for (let i = 0; i < baubleCount; i++) {
    const hFrac = 0.12 + (i / (baubleCount - 1)) * 0.81;
    const cy = TREE_TOP_Y + hFrac * TREE_H + (rng() - 0.5) * 0.22;
    const coneR = 0.22 + Math.pow(hFrac, 0.86) * MAX_RADIUS;
    const theta = i * goldenAngle + 0.35;

    const rPlace = coneR * 0.96 + 0.28;
    const cx = Math.cos(theta) * rPlace;
    const cz = Math.sin(theta) * rPlace;
    const radius = 0.55 + (i % 3) * 0.065;
    // Alternate mostly crimson red (0) with warm burnished gold (1)
    const kind = i % 3 === 1 ? 1 : 0;

    const spherePts = 72;
    for (let p = 0; p < spherePts; p++) {
      const phi = Math.acos(1 - (2 * (p + 0.5)) / spherePts);
      const lam = Math.PI * (1 + Math.sqrt(5)) * p;
      const snx = Math.sin(phi) * Math.cos(lam);
      const sny = Math.cos(phi);
      const snz = Math.sin(phi) * Math.sin(lam);

      bList.push(
        cx + snx * radius,
        cy + sny * radius,
        cz + snz * radius,
        snx,
        sny,
        snz,
        kind
      );
    }
  }

  const count = bList.length / 7;
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const z = new Float32Array(count);
  const nx = new Float32Array(count);
  const ny = new Float32Array(count);
  const nz = new Float32Array(count);
  const kind = new Uint8Array(count);

  for (let i = 0; i < count; i++) {
    const k = i * 7;
    x[i] = bList[k];
    y[i] = bList[k + 1];
    z[i] = bList[k + 2];
    nx[i] = bList[k + 3];
    ny[i] = bList[k + 4];
    nz[i] = bList[k + 5];
    kind[i] = bList[k + 6];
  }

  return { count, x, y, z, nx, ny, nz, kind };
}

function buildStar(): { star: StarData; starCenterY: number } {
  const sList: number[] = [];
  const starCenterY = TREE_TOP_Y - 1.25;
  const outerR = 2.25;
  const innerR = 0.92;
  const depthZ = 0.62;
  const points = 5;

  // Build 10 triangular bevel facets on front (+Z) and back (-Z)
  for (let side of [1, -1]) {
    for (let i = 0; i < points * 2; i++) {
      const a0 = -Math.PI / 2 + (i * Math.PI) / points;
      const a1 = -Math.PI / 2 + ((i + 1) * Math.PI) / points;
      const r0 = i % 2 === 0 ? outerR : innerR;
      const r1 = (i + 1) % 2 === 0 ? outerR : innerR;

      const x0 = Math.cos(a0) * r0;
      const y0 = Math.sin(a0) * r0;
      const x1 = Math.cos(a1) * r1;
      const y1 = Math.sin(a1) * r1;

      // Compute outward facet normal for beveled 3D star
      const ux = x0;
      const uy = y0;
      const uz = -depthZ * side;
      const vx = x1;
      const vy = y1;
      const vz = -depthZ * side;
      let fnx = uy * vz - uz * vy;
      let fny = uz * vx - ux * vz;
      let fnz = ux * vy - uy * vx;
      if (fnz * side < 0) {
        fnx = -fnx;
        fny = -fny;
        fnz = -fnz;
      }
      const nLen = Math.hypot(fnx, fny, fnz) || 1;
      fnx /= nLen;
      fny /= nLen;
      fnz /= nLen;

      const steps = 20;
      for (let u = 0; u <= steps; u++) {
        for (let v = 0; v <= steps - u; v++) {
          const fu = u / steps;
          const fv = v / steps;
          const fw = 1 - fu - fv;

          const px = fu * x0 + fv * x1;
          const py = starCenterY + fu * y0 + fv * y1;
          const pz = fw * (depthZ * side);
          const radial = Math.min(1, Math.hypot(px, py - starCenterY) / outerR);

          sList.push(px, py, pz, fnx, fny, fnz, radial);
        }
      }
    }
  }

  const count = sList.length / 7;
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const z = new Float32Array(count);
  const nx = new Float32Array(count);
  const ny = new Float32Array(count);
  const nz = new Float32Array(count);
  const radial = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const k = i * 7;
    x[i] = sList[k];
    y[i] = sList[k + 1];
    z[i] = sList[k + 2];
    nx[i] = sList[k + 3];
    ny[i] = sList[k + 4];
    nz[i] = sList[k + 5];
    radial[i] = sList[k + 6];
  }

  return {
    star: { count, x, y, z, nx, ny, nz, radial },
    starCenterY,
  };
}

function buildFairyLights(config: TreeConfig, rng: () => number): FairyLightData {
  const count = config.fairyLightCount;
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const z = new Float32Array(count);
  const phase = new Float32Array(count);

  // Spiral garland wrapping gently down the tree
  const turns = 6.5;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const hFrac = 0.08 + t * 0.87;
    const py = TREE_TOP_Y + hFrac * TREE_H + (rng() - 0.5) * 0.35;
    const coneR = 0.24 + Math.pow(hFrac, 0.86) * MAX_RADIUS;
    const theta = t * Math.PI * 2 * turns + (rng() - 0.5) * 0.3;
    const rr = coneR * (1.02 + rng() * 0.13);

    x[i] = Math.cos(theta) * rr;
    y[i] = py;
    z[i] = Math.sin(theta) * rr;
    phase[i] = rng() * Math.PI * 2;
  }

  return { count, x, y, z, phase };
}

function buildGround(trunkBotY: number, rng: () => number): GroundData {
  const gList: number[] = [];
  const floorY = trunkBotY + 0.16;
  const maxRx = 19.6;
  const maxRz = 15.8;
  const rings = 58;

  for (let rIdx = 2; rIdx <= rings; rIdx++) {
    const u = rIdx / rings;
    const pts = Math.floor(46 + u * 240);
    for (let s = 0; s < pts; s++) {
      const th = (s / pts) * Math.PI * 2 + rIdx * 0.05;
      const jitter = 0.96 + rng() * 0.08;
      const rNorm = Math.min(1, u * jitter);
      const px = Math.cos(th) * maxRx * rNorm;
      const pz = Math.sin(th) * maxRz * rNorm;
      const py = floorY + (rng() - 0.5) * 0.05;

      // Wider, more spread-out golden spirals and broken concentric arcs
      const spiralA = Math.sin(rNorm * Math.PI * 3.1 - th * 1.5 + 0.4);
      const spiralB = Math.sin(rNorm * Math.PI * 2.4 + th * 1.0 - 0.7);
      const ringWave = Math.cos(rNorm * Math.PI * 4.2 + Math.sin(th * 2.0) * 0.35);
      const arcMask = Math.sin(th * 3.0 + rNorm * 4.0) * 0.5 + 0.5;

      let gold = 0;
      if (rNorm > 0.18) {
        if (spiralA > 0.62) {
          gold = Math.max(gold, (spiralA - 0.62) / 0.38);
        }
        if (ringWave > 0.70 && arcMask > 0.36) {
          gold = Math.max(gold, ((ringWave - 0.70) / 0.30) * 0.88);
        }
        if (rNorm > 0.72 && spiralB > 0.72) {
          gold = Math.max(gold, ((spiralB - 0.72) / 0.28) * 0.80);
        }
      }

      // Softly fade outer perimeter
      const edgeFade = rNorm > 0.86 ? Math.max(0, 1 - (rNorm - 0.86) / 0.14) : 1;
      gold = Math.min(1, gold * edgeFade);

      gList.push(px, py, pz, rNorm, gold);
    }
  }

  const count = gList.length / 5;
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const z = new Float32Array(count);
  const dist = new Float32Array(count);
  const gold = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const k = i * 5;
    x[i] = gList[k];
    y[i] = gList[k + 1];
    z[i] = gList[k + 2];
    dist[i] = gList[k + 3];
    gold[i] = gList[k + 4];
  }

  return { count, x, y, z, dist, gold };
}

export function buildTreeGeometry(config: TreeConfig): TreeGeometry {
  const rng = createSeededRng(config.seed);
  const foliage = buildFoliage(config, rng);
  const { trunk, trunkBotY } = buildTrunk();
  const baubles = buildBaubles(config, rng);
  const { star, starCenterY } = buildStar();
  const fairyLights = buildFairyLights(config, rng);
  const ground = buildGround(trunkBotY, rng);

  return {
    config,
    topY: TREE_TOP_Y,
    botY: TREE_BOT_Y,
    trunkBotY,
    starCenterY,
    foliage,
    trunk,
    baubles,
    star,
    fairyLights,
    ground,
  };
}
