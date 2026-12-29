import * as THREE from 'three';
import { GRID_SIZE, TERRAIN } from '../config.js';
import { getWorldPosition } from './coordinates.js';
import { getRoutePoint, planDrive } from './drive-plan.js';
import { clearDust, spawnDust } from './dust.js';
import { sampleGround } from './ground-shape.js';
import { clearTracks, drawTrack } from './tracks.js';

const START_ANGLE = Math.PI / 4;
/** Distances between the outer wheels, in tiles. */
const WHEEL_BASE = { length: 0.59, width: 0.55 };
const TILT_SMOOTHING = 3; // In 60ths of a second. Hides small bumps.
const HOVER_TILT = 0.4; // Share of the ground's slope that a hovering rover follows
const DUST_PER_TILE = { [TERRAIN.SAND]: 7, [TERRAIN.CRATER]: 2, [TERRAIN.CRUST]: 0.7 };

/** Height and tilt of the ground below the four outer wheels. */
function measureGround(grid, x, z, angle) {
    const forward = { x: Math.sin(angle) * WHEEL_BASE.length / 2, z: Math.cos(angle) * WHEEL_BASE.length / 2 };
    const left = { x: Math.cos(angle) * WHEEL_BASE.width / 2, z: -Math.sin(angle) * WHEEL_BASE.width / 2 };
    const heightAt = (front, side) => sampleGround(
        grid, x + forward.x * front + left.x * side, z + forward.z * front + left.z * side
    ).height;
    const [frontLeft, frontRight, rearLeft, rearRight] = [heightAt(1, 1), heightAt(1, -1), heightAt(-1, 1), heightAt(-1, -1)];

    return {
        height: (frontLeft + frontRight + rearLeft + rearRight) / 4,
        pitch: -Math.atan2((frontLeft + frontRight - rearLeft - rearRight) / 2, WHEEL_BASE.length),
        roll: Math.atan2((frontLeft + rearLeft - frontRight - rearRight) / 2, WHEEL_BASE.width)
    };
}

/** @param {number} blend How far to move toward the new tilt, from 0 to 1. */
function placeOnGround(rover, grid, { x, z }, angle, blend) {
    const { height, pitch, roll } = measureGround(grid, x, z, angle);
    const tilt = rover.userData.isHovering ? HOVER_TILT : 1;
    rover.position.set(x, height, z);
    rover.rotation.set(
        THREE.MathUtils.lerp(rover.rotation.x, pitch * tilt, blend),
        angle,
        THREE.MathUtils.lerp(rover.rotation.z, roll * tilt, blend),
        'YXZ' // First the direction, then the tilt
    );
}

/** Puts a rover on the starting tile and removes the traces of an earlier drive. */
export function placeAtStart(rover, { grid, start }) {
    clearTracks();
    clearDust();
    placeOnGround(rover, grid, getWorldPosition(start, TERRAIN.CRUST), START_ANGLE, 1);
}

/** Smallest turn from one angle to another, from -π to π. */
const getTurn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * Starts a drive along a route.
 *
 * @param {THREE.Object3D} rover
 * @param {number[][]} grid
 * @param {{ r: number, c: number }[]} route
 * @returns {(step: number) => boolean} Moves the rover on. Returns true when it has arrived.
 */
export function startDrive(rover, grid, route) {
    const { duration, getProgress } = planDrive(route.length - 1);
    const { trackOffset, isHovering } = rover.userData;
    const firstDirection = getRoutePoint(route, 0).direction;
    const firstTurn = getTurn(Math.atan2(firstDirection.c, firstDirection.r), START_ANGLE);
    let time = 0;
    let distance = 0;
    let previousPrints = null;

    return (step) => {
        time += step;
        const progress = getProgress(time);
        const { r, c, direction } = getRoutePoint(route, progress);
        const position = getWorldPosition({ r, c }, TERRAIN.CRUST);
        // The rover is parked at an angle, and turns into the route's direction as it starts.
        const angle = Math.atan2(direction.c, direction.r)
            + firstTurn * (1 - THREE.MathUtils.smoothstep(progress, 0, 0.5));

        const moved = Math.hypot(position.x - rover.position.x, position.z - rover.position.z);
        placeOnGround(rover, grid, position, angle, 1 - Math.exp(-step / TILT_SMOOTHING));
        for (const { object, radius } of rover.userData.wheels) object.rotation.x += moved / radius;

        if (!isHovering && moved > 0) {
            const terrain = grid[THREE.MathUtils.clamp(Math.round(r), 0, GRID_SIZE - 1)][THREE.MathUtils.clamp(Math.round(c), 0, GRID_SIZE - 1)];
            const prints = [1, -1].map((side) => new THREE.Vector3(side * trackOffset, 0, -WHEEL_BASE.length / 2)
                .applyEuler(rover.rotation).add(rover.position));
            prints.forEach((print, i) => {
                if (previousPrints) drawTrack(previousPrints[i], print, terrain, distance);
                if (Math.random() < DUST_PER_TILE[terrain] / 2 * moved) spawnDust(print);
            });
            previousPrints = prints;
        }
        distance += moved;
        return time >= duration;
    };
}
