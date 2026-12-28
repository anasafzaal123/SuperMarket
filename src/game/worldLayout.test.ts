import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AISLES,
  CHECKOUT_LANES,
  NPC_ROUTES,
  PLAYER_CONFIG,
  PRODUCT_CATALOG,
  SKU_BY_ID,
  STORE_BOUNDS,
  aabbOverlap,
  buildStaticColliders,
  calculateReceipt,
  resolveCircleCollisions,
} from './worldLayout';

test('static fixtures never overlap each other', () => {
  const colliders = buildStaticColliders();
  assert.ok(colliders.length >= 10, 'Expected at least 10 static colliders');

  for (let i = 0; i < colliders.length; i++) {
    for (let j = i + 1; j < colliders.length; j++) {
      assert.equal(
        aabbOverlap(colliders[i], colliders[j], 0.05),
        false,
        `Overlap detected between ${colliders[i].id} and ${colliders[j].id}`
      );
    }
  }
});

test('player spawn sits on an open clear path facing the main aisles', () => {
  const colliders = buildStaticColliders();
  const resolved = resolveCircleCollisions(
    PLAYER_CONFIG.spawnX,
    PLAYER_CONFIG.spawnZ,
    PLAYER_CONFIG.radius,
    colliders
  );
  assert.equal(resolved.x, PLAYER_CONFIG.spawnX);
  assert.equal(resolved.z, PLAYER_CONFIG.spawnZ);
  assert.ok(PLAYER_CONFIG.spawnZ > CHECKOUT_LANES[0].z + 1.5);
});

test('circle vs AABB pushes player smoothly out of aisle shelving', () => {
  const colliders = buildStaticColliders();
  const aisle1 = AISLES[0];
  const inside = resolveCircleCollisions(aisle1.x, 0, PLAYER_CONFIG.radius, colliders);
  assert.ok(
    Math.abs(inside.x - aisle1.x) >= aisle1.width / 2 + PLAYER_CONFIG.radius - 0.001,
    `Expected player pushed out of aisle 1, got x=${inside.x}`
  );
});

test('store walls clamp player inside interior bounds', () => {
  const colliders = buildStaticColliders();
  const farWest = resolveCircleCollisions(-50, 0, PLAYER_CONFIG.radius, colliders);
  assert.ok(farWest.x >= STORE_BOUNDS.minX + PLAYER_CONFIG.radius - 0.001);

  const farNorth = resolveCircleCollisions(0, -50, PLAYER_CONFIG.radius, colliders);
  assert.ok(farNorth.z >= STORE_BOUNDS.minZ + PLAYER_CONFIG.radius - 0.001);
});

test('all aisle and produce SKU references resolve to valid catalog items', () => {
  assert.ok(PRODUCT_CATALOG.length >= 25);
  for (const aisle of AISLES) {
    for (const id of [...aisle.westSkus, ...aisle.eastSkus, aisle.endcapSku]) {
      assert.ok(SKU_BY_ID[id], `Missing SKU ${id} referenced in ${aisle.id}`);
      assert.ok(SKU_BY_ID[id].price > 0);
    }
  }
});

test('receipt calculation computes subtotal, tax, and total accurately', () => {
  const summary = calculateReceipt([
    { skuId: 'milk_whole', quantity: 2, unitPrice: 4.29, scanned: true },
    { skuId: 'apple_gala', quantity: 3, unitPrice: 0.99, scanned: false },
  ]);
  assert.equal(summary.itemCount, 5);
  assert.equal(summary.scannedCount, 2);
  assert.equal(summary.subtotal, 11.55);
  assert.equal(summary.tax, 0.95);
  assert.equal(summary.total, 12.5);
});

test('NPC waypoints remain inside clear walkable store floor', () => {
  const colliders = buildStaticColliders();
  for (const route of NPC_ROUTES) {
    for (const wp of route.waypoints) {
      const resolved = resolveCircleCollisions(wp.x, wp.z, 0.25, colliders);
      const drift = Math.hypot(resolved.x - wp.x, resolved.z - wp.z);
      assert.ok(
        drift < 0.15,
        `NPC ${route.id} waypoint (${wp.x}, ${wp.z}) collides with fixture (drift=${drift.toFixed(2)})`
      );
    }
  }
});
