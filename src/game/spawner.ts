import { SeededRandom } from './random';
import { LANES, LaneIndex, SPAWN_Z, TrackObjectKind } from './types';

export interface SpawnBlueprint {
  kind: TrackObjectKind;
  lane: LaneIndex;
  z: number;
  y: number;
  waveId: number;
}

export class FairnessSpawner {
  private rng: SeededRandom;
  private waveCounter = 0;
  private nextSpawnZ = -132;
  private lastPrimarySafeLane: LaneIndex = 0;
  private wavesSincePowerup = 0;

  constructor(rng: SeededRandom) {
    this.rng = rng;
  }

  public reset(rng: SeededRandom): SpawnBlueprint[] {
    this.rng = rng;
    this.waveCounter = 0;
    this.lastPrimarySafeLane = 0;
    this.wavesSincePowerup = 0;

    const initial: SpawnBlueprint[] = [];

    // Welcoming line of 5 golden Energy Crystals right in center lane (hits within 0.65s - 1.55s!)
    for (let i = 0; i < 5; i += 1) {
      initial.push({
        kind: 'crystal',
        lane: 0,
        z: -24 - i * 8,
        y: 1.05,
        waveId: 0,
      });
    }

    // First gentle teaching wave at z = -104 (center + right safe, left wall)
    this.waveCounter = 1;
    initial.push({
      kind: 'wall',
      lane: -1,
      z: -104,
      y: 0,
      waveId: this.waveCounter,
    });
    // Inviting crystal guide down right-safe or center-safe lane
    for (let i = 0; i < 3; i += 1) {
      initial.push({
        kind: 'crystal',
        lane: 1,
        z: -96 - i * 7.5,
        y: 1.05,
        waveId: this.waveCounter,
      });
    }

    // Second wave at z = -148: low laser hurdle in center with aerial crystal + open left & right lanes
    this.waveCounter = 2;
    initial.push({
      kind: 'hurdle',
      lane: 0,
      z: -148,
      y: 0,
      waveId: this.waveCounter,
    });
    initial.push({
      kind: 'crystal',
      lane: 0,
      z: -148,
      y: 2.55, // aerial reward for thruster-jumping over the low laser hurdle!
      waveId: this.waveCounter,
    });
    initial.push({
      kind: 'crystal',
      lane: -1,
      z: -144,
      y: 1.05,
      waveId: this.waveCounter,
    });
    initial.push({
      kind: 'crystal',
      lane: -1,
      z: -152,
      y: 1.05,
      waveId: this.waveCounter,
    });

    this.lastPrimarySafeLane = -1;
    this.nextSpawnZ = SPAWN_Z;
    return initial;
  }

  /**
   * Advance the virtual spawn cursor as the track moves toward +Z and return any new blueprints.
   */
  public advance(
    dz: number,
    speed: number,
    distance: number,
    hasShield: boolean,
    magnetActive: boolean,
  ): SpawnBlueprint[] {
    this.nextSpawnZ += dz;
    const spawned: SpawnBlueprint[] = [];

    while (this.nextSpawnZ >= SPAWN_Z) {
      const waveZ = this.nextSpawnZ;
      const items = this.generateWave(waveZ, speed, distance, hasShield, magnetActive);
      spawned.push(...items);

      // Compute fair, readable inter-wave gap scaling smoothly with current warp speed
      const difficulty = Math.min(1, distance / 1800);
      const minGap = Math.max(27, speed * (0.76 - difficulty * 0.14));
      const maxGap = Math.max(36, speed * (0.98 - difficulty * 0.16));
      this.nextSpawnZ -= this.rng.range(minGap, maxGap);
    }

    return spawned;
  }

  private generateWave(
    z: number,
    _speed: number,
    distance: number,
    hasShield: boolean,
    magnetActive: boolean,
  ): SpawnBlueprint[] {
    this.waveCounter += 1;
    this.wavesSincePowerup += 1;
    const waveId = this.waveCounter;
    const result: SpawnBlueprint[] = [];

    // Pick a guaranteed completely open primary safe lane reachable smoothly from previous wave
    const reachableCandidates = LANES.filter(
      (lane) => Math.abs(lane - this.lastPrimarySafeLane) <= 1,
    );
    const primarySafeLane: LaneIndex =
      this.rng.next() < 0.78 ? this.rng.pick(reachableCandidates) : this.rng.pick(LANES);
    this.lastPrimarySafeLane = primarySafeLane;

    // Recovery Crystal Sprint beat every 6th wave: light hazard + rich crystal chain
    if (waveId % 6 === 0) {
      const edgeWallLane: LaneIndex = primarySafeLane === 0 ? (this.rng.next() < 0.5 ? -1 : 1) : (-primarySafeLane as LaneIndex);
      if (edgeWallLane !== primarySafeLane) {
        result.push({
          kind: 'wall',
          lane: edgeWallLane,
          z,
          y: 0,
          waveId,
        });
      }
      for (let i = 0; i < 4; i += 1) {
        result.push({
          kind: 'crystal',
          lane: primarySafeLane,
          z: z + 9 - i * 6.5,
          y: 1.05,
          waveId,
        });
      }
      this.maybeSpawnPowerup(result, primarySafeLane, z - 16, waveId, hasShield, magnetActive);
      return result;
    }

    const otherLanes = LANES.filter((l) => l !== primarySafeLane);
    const difficulty = Math.min(1, distance / 1500);

    // Decide 1-obstacle vs 2-obstacle wave based on progression; NEVER block all 3 lanes!
    const twoObstacleChance = Math.min(0.76, 0.34 + difficulty * 0.42);
    const blockTwoLanes = this.rng.next() < twoObstacleChance;

    const blockedLanes: LaneIndex[] = blockTwoLanes
      ? [...otherLanes]
      : [this.rng.pick(otherLanes)];

    let hurdleLane: LaneIndex | null = null;
    for (const lane of blockedLanes) {
      const isHurdle = this.rng.next() < 0.44;
      result.push({
        kind: isHurdle ? 'hurdle' : 'wall',
        lane,
        z,
        y: 0,
        waveId,
      });
      if (isHurdle) {
        hurdleLane = lane;
      }
    }

    // Place enticing Energy Crystals either through the safe corridor OR arcing over a low hurdle!
    if (hurdleLane !== null && this.rng.next() < 0.48) {
      // Bonus aerial crystal right over the low laser hurdle + safe-lane crystals
      result.push({
        kind: 'crystal',
        lane: hurdleLane,
        z,
        y: 2.58,
        waveId,
      });
      for (let i = 0; i < 2; i += 1) {
        result.push({
          kind: 'crystal',
          lane: primarySafeLane,
          z: z + 4 - i * 8,
          y: 1.05,
          waveId,
        });
      }
    } else {
      const count = this.rng.int(2, 4);
      for (let i = 0; i < count; i += 1) {
        result.push({
          kind: 'crystal',
          lane: primarySafeLane,
          z: z + 6 - i * 6.8,
          y: 1.05,
          waveId,
        });
      }
    }

    // Rare Shield Orb or Magnet Orb placed cleanly in the open lane slightly after the wave
    this.maybeSpawnPowerup(result, primarySafeLane, z - 15, waveId, hasShield, magnetActive);

    return result;
  }

  private maybeSpawnPowerup(
    out: SpawnBlueprint[],
    safeLane: LaneIndex,
    z: number,
    waveId: number,
    hasShield: boolean,
    magnetActive: boolean,
  ): void {
    const readyForPowerup =
      (this.waveCounter === 4 && this.wavesSincePowerup >= 4) ||
      (this.wavesSincePowerup >= 5 && this.rng.next() < 0.42);

    if (!readyForPowerup) return;

    let kind: 'shield' | 'magnet' | null = null;
    if (!hasShield && !magnetActive) {
      kind = this.rng.next() < 0.52 ? 'shield' : 'magnet';
    } else if (!hasShield) {
      kind = 'shield';
    } else if (!magnetActive) {
      kind = 'magnet';
    }

    if (!kind) return;

    this.wavesSincePowerup = 0;
    out.push({
      kind,
      lane: safeLane,
      z,
      y: 1.25,
      waveId,
    });
  }
}
