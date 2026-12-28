import * as THREE from 'three';
import { createShoppingCartMesh } from './storeFixtures';
import { createContactShadowTexture } from './proceduralTextures';
import {
  evaluatePriceFairness,
  type ActiveCustomerOrder,
  type InventoryItem,
  type PaymentMethod,
} from './shopEconomy';
import { PRODUCT_CATALOG } from './worldLayout';

export type CustomerStage = 'entering' | 'shopping' | 'queuing' | 'at_checkout' | 'leaving';

interface CustomerAppearance {
  name: string;
  hasCart: boolean;
  heightScale: number;
  skinColor: string;
  hairColor: string;
  shirtColor: string;
  pantsColor: string;
  shoeColor: string;
  hairStyle: 'short' | 'bob' | 'bun' | 'parted';
}

const CUSTOMER_POOL_LOOKS: CustomerAppearance[] = [
  { name: 'Clara', hasCart: true, heightScale: 0.99, skinColor: '#dfb494', hairColor: '#4c3222', shirtColor: '#2c4c63', pantsColor: '#2a2e35', shoeColor: '#d9d7d0', hairStyle: 'bob' },
  { name: 'Marcus', hasCart: false, heightScale: 1.05, skinColor: '#7c5339', hairColor: '#1b1815', shirtColor: '#495a42', pantsColor: '#3a352f', shoeColor: '#252629', hairStyle: 'short' },
  { name: 'Hannah', hasCart: true, heightScale: 0.96, skinColor: '#ebd0ba', hairColor: '#9c7143', shirtColor: '#7d3b3a', pantsColor: '#28364a', shoeColor: '#e2dcd2', hairStyle: 'bun' },
  { name: 'David', hasCart: false, heightScale: 1.04, skinColor: '#d0a382', hairColor: '#2d241e', shirtColor: '#b7a994', pantsColor: '#2d333b', shoeColor: '#3a2b20', hairStyle: 'parted' },
  { name: 'Priya', hasCart: false, heightScale: 0.95, skinColor: '#9f6c4c', hairColor: '#181412', shirtColor: '#2e4a52', pantsColor: '#1e1f22', shoeColor: '#c9c1b4', hairStyle: 'bun' },
  { name: 'Elena', hasCart: false, heightScale: 0.98, skinColor: '#e7c3a8', hairColor: '#693c28', shirtColor: '#3a4b63', pantsColor: '#c4b8a4', shoeColor: '#2b2927', hairStyle: 'bob' },
];

// Clear walkable shelf browsing positions guaranteed outside static fixture colliders
const BROWSE_SPOTS: Array<{ x: number; z: number; lookYaw: number; categoryHint: string }> = [
  { x: -4.3, z: -2.0, lookYaw: -Math.PI / 2, categoryHint: 'Breakfast' },
  { x: -4.3, z: -5.4, lookYaw: Math.PI / 2, categoryHint: 'Pantry' },
  { x: 0.0, z: -1.8, lookYaw: -Math.PI / 2, categoryHint: 'Pantry' },
  { x: 0.0, z: -5.2, lookYaw: Math.PI / 2, categoryHint: 'Snacks' },
  { x: 4.3, z: -2.0, lookYaw: -Math.PI / 2, categoryHint: 'Snacks' },
  { x: 4.3, z: -5.0, lookYaw: Math.PI / 2, categoryHint: 'Home Care' },
  { x: -9.1, z: -2.4, lookYaw: -Math.PI / 2, categoryHint: 'Produce' },
  { x: -9.1, z: 1.0, lookYaw: -Math.PI / 2, categoryHint: 'Produce' },
  { x: -0.5, z: -8.9, lookYaw: Math.PI, categoryHint: 'Dairy' },
  { x: 3.6, z: -8.9, lookYaw: Math.PI, categoryHint: 'Frozen' },
  { x: -12.8, z: -7.6, lookYaw: Math.PI, categoryHint: 'Bakery' },
];

// Checkout Lane 1 sits at (-5.4, 6.2)
const CHECKOUT_QUEUE_BASE_X = -7.08; // Customer & cart stay cleanly on customer side of Lane 1 counter
const CHECKOUT_QUEUE_BASE_Z = 5.4;

interface ShopperActor {
  id: string;
  look: CustomerAppearance;
  root: THREE.Group;
  bagMesh: THREE.Mesh;
  cartMesh: THREE.Group | null;
  boundSphere: THREE.Sphere;
  leftHip: THREE.Group;
  rightHip: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  headGroup: THREE.Group;
  torsoGroup: THREE.Group;
  stage: CustomerStage;
  targetX: number;
  targetZ: number;
  browseTargets: Array<{ x: number; z: number; lookYaw: number }>;
  pickedSkuIds: string[];
  pauseTimer: number;
  gaitPhase: number;
  currentYaw: number;
  speed: number;
  patience: number;
  orderId: string | null;
}

export interface CustomerSystemCallbacks {
  getInventory: () => Record<string, InventoryItem>;
  consumeStock: (skuId: string) => boolean;
  hasLoyalty: () => boolean;
  hasFastScanner: () => boolean;
  hasExpansion: () => boolean;
  onCustomerArrivedAtCheckout: (
    customerId: string,
    customerName: string,
    pickedSkuIds: string[],
    paymentMethod: PaymentMethod,
    seed: number
  ) => void;
  onCustomerLeftAngry: (customerId: string) => void;
}

export interface CustomerSystemRefs {
  group: THREE.Group;
  update: (
    dt: number,
    frustum: THREE.Frustum,
    camPos: THREE.Vector3,
    animCullDist: number,
    useFrustumCulling: boolean
  ) => { queueCount: number; frontCustomerId: string | null; frontPatience: number; animatedCount: number; visibleCount: number };
  completeCheckoutFor: (customerId: string) => void;
  getDoorTriggerActive: () => boolean;
  resetAll: () => void;
  dispose: () => void;
}

const _tmpVec = new THREE.Vector3();

export function buildCustomerNPCs(callbacks: CustomerSystemCallbacks): CustomerSystemRefs {
  const group = new THREE.Group();
  group.name = 'customer_npcs';

  const geosToDispose: THREE.BufferGeometry[] = [];
  const matsToDispose: THREE.Material[] = [];
  const contactTex = createContactShadowTexture();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geosToDispose.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    matsToDispose.push(m);
    return m;
  };

  // Shared human anatomy geometries (reused across all shoppers to save RAM/VRAM)
  const headGeo = trackGeo(new THREE.SphereGeometry(0.104, 14, 11));
  headGeo.scale(0.92, 1.12, 0.98);
  const neckGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.056, 0.11, 10));
  const collarGeo = trackGeo(new THREE.TorusGeometry(0.088, 0.022, 6, 12));
  collarGeo.rotateX(Math.PI / 2);
  const torsoGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.135, 0),
        new THREE.Vector2(0.145, 0.14),
        new THREE.Vector2(0.168, 0.34),
        new THREE.Vector2(0.195, 0.44),
        new THREE.Vector2(0.145, 0.49),
        new THREE.Vector2(0.068, 0.51),
      ],
      12
    )
  );
  torsoGeo.scale(1.1, 1.0, 0.68);
  const pelvisGeo = trackGeo(new THREE.SphereGeometry(0.155, 10, 8));
  pelvisGeo.scale(1.06, 0.62, 0.72);
  const beltGeo = trackGeo(new THREE.CylinderGeometry(0.144, 0.144, 0.036, 12));
  beltGeo.scale(1.08, 1.0, 0.70);

  const shoulderCapGeo = trackGeo(new THREE.SphereGeometry(0.062, 10, 8));
  const upperArmGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.042, 0.27, 8));
  const elbowGeo = trackGeo(new THREE.SphereGeometry(0.042, 8, 6));
  const lowerArmGeo = trackGeo(new THREE.CylinderGeometry(0.040, 0.031, 0.25, 8));
  const handGeo = trackGeo(new THREE.SphereGeometry(0.034, 8, 6));
  handGeo.scale(0.85, 1.15, 0.68);

  const hipJointGeo = trackGeo(new THREE.SphereGeometry(0.072, 10, 8));
  const thighGeo = trackGeo(new THREE.CylinderGeometry(0.076, 0.058, 0.40, 8));
  const kneeJointGeo = trackGeo(new THREE.SphereGeometry(0.056, 8, 6));
  const calfGeo = trackGeo(new THREE.CylinderGeometry(0.056, 0.042, 0.39, 8));
  const shoeUpperGeo = trackGeo(new THREE.CapsuleGeometry(0.042, 0.11, 4, 8));
  shoeUpperGeo.rotateX(Math.PI / 2);
  shoeUpperGeo.scale(1.05, 0.85, 1.0);
  const shoeSoleGeo = trackGeo(new THREE.BoxGeometry(0.092, 0.022, 0.215));
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.01, 5, 5));
  const noseGeo = trackGeo(new THREE.ConeGeometry(0.013, 0.035, 5));
  const paperBagGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.28, 0.15));

  const cartChromeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#d8dee4', roughness: 0.22, metalness: 0.9 }));
  const cartAccentMat = trackMat(new THREE.MeshStandardMaterial({ color: '#183b2e', roughness: 0.5 }));
  const cartWheelMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1f2326', roughness: 0.85 }));
  const beltMat = trackMat(new THREE.MeshStandardMaterial({ color: '#2b241d', roughness: 0.55 }));
  const soleMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ebe7df', roughness: 0.78 }));
  const bagMat = trackMat(new THREE.MeshStandardMaterial({ color: '#c49f6c', roughness: 0.9 }));
  const eyeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1c1815', roughness: 0.25 }));
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: 0.52, depthWrite: false })
  );
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(0.84, 0.84));

  const actors: ShopperActor[] = [];
  const queueIds: string[] = [];
  let orderCounter = 0;

  function pickAvailableSku(preferCategory?: string): string | null {
    const inv = callbacks.getInventory();
    const loyalty = callbacks.hasLoyalty();
    const candidates = PRODUCT_CATALOG.filter((sku) => (inv[sku.id]?.stock ?? 0) > 0);
    if (candidates.length === 0) return null;

    const preferred = preferCategory
      ? candidates.filter((s) => s.category === preferCategory)
      : candidates;
    const pool = preferred.length > 0 ? preferred : candidates;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const invItem = inv[chosen.id];
    if (!invItem) return chosen.id;

    // Respect player's selling price fairness!
    const fairness = evaluatePriceFairness(invItem.sellingPrice, invItem.marketPrice, loyalty);
    if (Math.random() > fairness.buyChance) {
      return null;
    }
    return chosen.id;
  }

  function assignNewShoppingTrip(actor: ShopperActor, startImmediateAtCheckout = false): void {
    actor.pickedSkuIds = [];
    actor.patience = 100;
    actor.orderId = null;
    actor.bagMesh.visible = false;

    if (startImmediateAtCheckout) {
      // Immediately start 1 shopper walking straight to Checkout Lane 1 so player serves fast!
      const itemsToBuy = 2 + (Math.floor(Math.random() * 2));
      for (let i = 0; i < itemsToBuy; i++) {
        const sku = pickAvailableSku();
        if (sku && callbacks.consumeStock(sku)) {
          actor.pickedSkuIds.push(sku);
        }
      }
      if (actor.pickedSkuIds.length === 0) {
        actor.pickedSkuIds.push('milk_whole', 'cereal_honey');
      }
      actor.browseTargets = [];
      actor.stage = 'queuing';
      actor.root.position.set(CHECKOUT_QUEUE_BASE_X, 0, 4.75);
      enqueueActor(actor);
      return;
    }

    // Normal trip: enter through storefront sliding doors, visit 2-3 shelves, then queue!
    const count = 2 + (Math.random() > 0.55 ? 1 : 0);
    const shuffled = [...BROWSE_SPOTS].sort(() => Math.random() - 0.5);
    actor.browseTargets = shuffled.slice(0, count).map((s) => ({
      x: s.x,
      z: s.z,
      lookYaw: s.lookYaw,
    }));
    actor.stage = 'entering';
    actor.root.position.set((Math.random() - 0.5) * 1.4, 0, 14.2 + Math.random() * 2.5);
    actor.targetX = (Math.random() - 0.5) * 1.2;
    actor.targetZ = 8.4;
    actor.currentYaw = Math.PI;
    actor.root.rotation.y = Math.PI;
  }

  function enqueueActor(actor: ShopperActor): void {
    if (!queueIds.includes(actor.id)) {
      queueIds.push(actor.id);
    }
    const qIdx = queueIds.indexOf(actor.id);
    actor.stage = 'queuing';
    actor.targetX = CHECKOUT_QUEUE_BASE_X;
    actor.targetZ = CHECKOUT_QUEUE_BASE_Z - qIdx * 1.28;
  }

  // Create 5 reusable pooled shopper actors (zero runtime GC allocation!)
  for (let i = 0; i < 5; i++) {
    const look = CUSTOMER_POOL_LOOKS[i % CUSTOMER_POOL_LOOKS.length];
    const root = new THREE.Group();
    root.name = `shopper_${look.name.toLowerCase()}_${i}`;

    const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: look.skinColor, roughness: 0.65 }));
    const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: look.hairColor, roughness: 0.82 }));
    const shirtMat = trackMat(new THREE.MeshStandardMaterial({ color: look.shirtColor, roughness: 0.88 }));
    const pantsMat = trackMat(new THREE.MeshStandardMaterial({ color: look.pantsColor, roughness: 0.90 }));
    const shoeMat = trackMat(new THREE.MeshStandardMaterial({ color: look.shoeColor, roughness: 0.68 }));

    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    root.add(shadow);

    const body = new THREE.Group();
    body.scale.setScalar(look.heightScale);
    root.add(body);

    const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
    pelvis.position.y = 0.89;
    pelvis.castShadow = true;
    body.add(pelvis);

    const belt = new THREE.Mesh(beltGeo, beltMat);
    belt.position.y = 0.96;
    body.add(belt);

    const torsoGroup = new THREE.Group();
    torsoGroup.position.y = 0.95;
    body.add(torsoGroup);

    const torso = new THREE.Mesh(torsoGeo, shirtMat);
    torso.castShadow = true;
    torsoGroup.add(torso);

    const collar = new THREE.Mesh(collarGeo, shirtMat);
    collar.position.y = 0.49;
    torsoGroup.add(collar);

    const headGroup = new THREE.Group();
    headGroup.position.y = 0.50;
    torsoGroup.add(headGroup);

    const neck = new THREE.Mesh(neckGeo, skinMat);
    neck.position.y = 0.05;
    headGroup.add(neck);

    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 0.17;
    head.castShadow = true;
    headGroup.add(head);

    for (const ex of [-0.034, 0.034]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(ex, 0.175, 0.095);
      headGroup.add(eye);
    }
    const nose = new THREE.Mesh(noseGeo, skinMat);
    nose.position.set(0, 0.15, 0.104);
    nose.rotation.x = Math.PI / 2;
    headGroup.add(nose);

    const hairCap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.111, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)),
      hairMat
    );
    hairCap.position.set(0, 0.185, -0.01);
    hairCap.scale.set(0.96, 1.08, 1.04);
    headGroup.add(hairCap);
    if (look.hairStyle === 'bob') {
      const bob = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.088, 0.11, 4, 10)), hairMat);
      bob.position.set(0, 0.13, -0.045);
      bob.scale.set(1.22, 1.0, 0.72);
      headGroup.add(bob);
    } else if (look.hairStyle === 'bun') {
      const bun = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.052, 8, 6)), hairMat);
      bun.position.set(0, 0.225, -0.108);
      headGroup.add(bun);
    }

    const makeArm = (side: -1 | 1): { shoulder: THREE.Group; elbow: THREE.Group } => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.215, 0.435, 0);
      shoulder.add(new THREE.Mesh(shoulderCapGeo, shirtMat));
      const upper = new THREE.Mesh(upperArmGeo, shirtMat);
      upper.position.y = -0.135;
      upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.y = -0.27;
      shoulder.add(elbow);
      elbow.add(new THREE.Mesh(elbowGeo, shirtMat));
      const forearm = new THREE.Mesh(lowerArmGeo, skinMat);
      forearm.position.y = -0.125;
      elbow.add(forearm);
      const hand = new THREE.Mesh(handGeo, skinMat);
      hand.position.y = -0.265;
      elbow.add(hand);
      elbow.rotation.x = -0.2;

      torsoGroup.add(shoulder);
      return { shoulder, elbow };
    };
    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);

    const makeLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.092, 0.86, 0);
      hip.add(new THREE.Mesh(hipJointGeo, pantsMat));
      const thigh = new THREE.Mesh(thighGeo, pantsMat);
      thigh.position.y = -0.20;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.40;
      hip.add(knee);
      knee.add(new THREE.Mesh(kneeJointGeo, pantsMat));
      const calf = new THREE.Mesh(calfGeo, pantsMat);
      calf.position.y = -0.195;
      knee.add(calf);

      const shoe = new THREE.Group();
      shoe.position.set(0, -0.415, 0.045);
      shoe.add(new THREE.Mesh(shoeUpperGeo, shoeMat));
      const sole = new THREE.Mesh(shoeSoleGeo, soleMat);
      sole.position.set(0, -0.029, 0);
      shoe.add(sole);
      knee.add(shoe);

      body.add(hip);
      return { hip, knee };
    };
    const leftLeg = makeLeg(-1);
    const rightLeg = makeLeg(1);

    // Carried paper grocery bag (visible after completing checkout!)
    const bagMesh = new THREE.Mesh(paperBagGeo, bagMat);
    bagMesh.position.set(0.28, 0.92, 0.16);
    bagMesh.visible = false;
    root.add(bagMesh);

    let cartMesh: THREE.Group | null = null;
    if (look.hasCart) {
      cartMesh = createShoppingCartMesh(cartChromeMat, cartAccentMat, cartWheelMat);
      cartMesh.position.set(0, 0, 0.86);
      cartMesh.rotation.y = Math.PI;
      root.add(cartMesh);
      leftArm.shoulder.rotation.x = -0.78;
      rightArm.shoulder.rotation.x = -0.78;
      leftArm.elbow.rotation.x = -0.35;
      rightArm.elbow.rotation.x = -0.35;
    }

    const actor: ShopperActor = {
      id: `cust_${i}_${look.name}`,
      look,
      root,
      bagMesh,
      cartMesh,
      boundSphere: new THREE.Sphere(new THREE.Vector3(), 1.35),
      leftHip: leftLeg.hip,
      rightHip: rightLeg.hip,
      leftKnee: leftLeg.knee,
      rightKnee: rightLeg.knee,
      leftShoulder: leftArm.shoulder,
      rightShoulder: rightArm.shoulder,
      leftElbow: leftArm.elbow,
      rightElbow: rightArm.elbow,
      headGroup,
      torsoGroup,
      stage: 'entering',
      targetX: 0,
      targetZ: 8,
      browseTargets: [],
      pickedSkuIds: [],
      pauseTimer: 0,
      gaitPhase: i * 1.1,
      currentYaw: Math.PI,
      speed: 1.18 + (i % 3) * 0.12,
      patience: 100,
      orderId: null,
    };

    if (i === 0) {
      // First customer walks directly to checkout on start!
      assignNewShoppingTrip(actor, true);
    } else if (i <= 2) {
      // Two shoppers already browsing inside aisles!
      assignNewShoppingTrip(actor, false);
      actor.stage = 'shopping';
      const spot = actor.browseTargets[0] ?? BROWSE_SPOTS[i];
      actor.root.position.set(spot.x, 0, spot.z + 2.2);
      actor.targetX = spot.x;
      actor.targetZ = spot.z;
    } else {
      assignNewShoppingTrip(actor, false);
      actor.root.position.z = 16 + i * 3.5;
    }

    group.add(root);
    actors.push(actor);
  }

  function advanceQueuePositions(): void {
    queueIds.forEach((id, idx) => {
      const a = actors.find((x) => x.id === id);
      if (a && (a.stage === 'queuing' || a.stage === 'at_checkout')) {
        a.targetX = CHECKOUT_QUEUE_BASE_X;
        a.targetZ = CHECKOUT_QUEUE_BASE_Z - idx * 1.28;
      }
    });
  }

  function completeCheckoutFor(customerId: string): void {
    const actor = actors.find((a) => a.id === customerId);
    if (!actor) return;
    const idx = queueIds.indexOf(customerId);
    if (idx >= 0) queueIds.splice(idx, 1);

    actor.stage = 'leaving';
    actor.bagMesh.visible = true;
    actor.targetX = 0;
    actor.targetZ = 16.5;
    advanceQueuePositions();
  }

  function resetAll(): void {
    queueIds.length = 0;
    actors.forEach((actor, i) => {
      if (i === 0) assignNewShoppingTrip(actor, true);
      else assignNewShoppingTrip(actor, false);
    });
  }

  function getDoorTriggerActive(): boolean {
    for (const a of actors) {
      if (Math.abs(a.root.position.x) < 2.6 && a.root.position.z > 8.6 && a.root.position.z < 14.8) {
        return true;
      }
    }
    return false;
  }

  const update = (
    dt: number,
    frustum: THREE.Frustum,
    camPos: THREE.Vector3,
    animCullDist: number,
    useFrustumCulling: boolean
  ) => {
    const maxActiveCustomers = callbacks.hasExpansion() ? actors.length : 4;
    let animatedCount = 0;
    let visibleCount = 0;
    let frontPatience = 100;

    for (let i = 0; i < actors.length; i++) {
      const s = actors[i];
      const activeSlot = i < maxActiveCustomers || s.stage === 'queuing' || s.stage === 'at_checkout' || s.stage === 'leaving';

      // ── 1. Simulation Logic (runs independently of frustum culling!) ──
      if (!activeSlot) {
        s.root.visible = false;
        continue;
      }

      const dx = s.targetX - s.root.position.x;
      const dz = s.targetZ - s.root.position.z;
      const dist = Math.hypot(dx, dz);

      if (s.pauseTimer > 0) {
        s.pauseTimer -= dt;
        if (s.pauseTimer <= 0 && s.stage === 'shopping') {
          // Pick product from shelf inventory
          const picked = pickAvailableSku();
          if (picked && callbacks.consumeStock(picked)) {
            s.pickedSkuIds.push(picked);
          }
          s.browseTargets.shift();
          if (s.browseTargets.length > 0) {
            s.targetX = s.browseTargets[0].x;
            s.targetZ = s.browseTargets[0].z;
          } else if (s.pickedSkuIds.length > 0) {
            enqueueActor(s);
          } else {
            // Walked away if store was completely empty / overpriced
            s.stage = 'leaving';
            s.targetX = 0;
            s.targetZ = 16.5;
          }
        }
      } else if (dist > 0.18) {
        const step = Math.min(dist, s.speed * dt);
        s.root.position.x += (dx / dist) * step;
        s.root.position.z += (dz / dist) * step;
        const targetYaw = Math.atan2(dx, dz);
        s.currentYaw = lerpAngle(s.currentYaw, targetYaw, Math.min(1, dt * 6));
        s.root.rotation.y = s.currentYaw;
        s.gaitPhase += step * 4.4;
      } else {
        // Reached destination
        if (s.stage === 'entering') {
          s.stage = 'shopping';
          const next = s.browseTargets[0];
          if (next) {
            s.targetX = next.x;
            s.targetZ = next.z;
          } else {
            enqueueActor(s);
          }
        } else if (s.stage === 'shopping') {
          s.pauseTimer = 1.8 + Math.random() * 1.4;
          const b = s.browseTargets[0];
          if (b) {
            s.currentYaw = b.lookYaw;
            s.root.rotation.y = s.currentYaw;
          }
        } else if (s.stage === 'queuing') {
          // Face toward checkout counter (+X)
          s.currentYaw = lerpAngle(s.currentYaw, Math.PI / 2, Math.min(1, dt * 5));
          s.root.rotation.y = s.currentYaw;
          if (queueIds[0] === s.id) {
            s.stage = 'at_checkout';
            orderCounter++;
            const paymentMethod: PaymentMethod = Math.random() < 0.56 ? 'cash' : 'card';
            callbacks.onCustomerArrivedAtCheckout(
              s.id,
              s.look.name,
              [...s.pickedSkuIds],
              paymentMethod,
              orderCounter
            );
          }
        } else if (s.stage === 'at_checkout') {
          s.currentYaw = lerpAngle(s.currentYaw, Math.PI / 2, Math.min(1, dt * 5));
          s.root.rotation.y = s.currentYaw;
          const patienceDrain = callbacks.hasFastScanner() ? 0.55 : 0.9;
          s.patience = Math.max(0, s.patience - dt * patienceDrain);
          frontPatience = s.patience;
          if (s.patience <= 0) {
            callbacks.onCustomerLeftAngry(s.id);
            const idx = queueIds.indexOf(s.id);
            if (idx >= 0) queueIds.splice(idx, 1);
            s.stage = 'leaving';
            s.targetX = 0;
            s.targetZ = 16.5;
            advanceQueuePositions();
          }
        } else if (s.stage === 'leaving') {
          assignNewShoppingTrip(s, false);
        }
      }

      // ── 2. View-Frustum Culling & Distance-Based Animation LOD ──
      s.boundSphere.center.set(s.root.position.x, 1.0, s.root.position.z);
      const inView = !useFrustumCulling || frustum.intersectsSphere(s.boundSphere);
      s.root.visible = inView;
      if (!inView) continue;
      visibleCount++;

      _tmpVec.set(s.root.position.x, 1.0, s.root.position.z);
      const camDist = _tmpVec.distanceTo(camPos);
      if (camDist > animCullDist) continue; // Pause skeletal limb updates when far away!
      animatedCount++;

      if (s.pauseTimer > 0 || dist <= 0.18) {
        s.headGroup.rotation.y = Math.sin(performance.now() * 0.0014 + i) * 0.18;
        s.leftHip.rotation.x *= 0.86;
        s.rightHip.rotation.x *= 0.86;
        s.leftKnee.rotation.x *= 0.86;
        s.rightKnee.rotation.x *= 0.86;
      } else {
        const swing = Math.sin(s.gaitPhase);
        s.leftHip.rotation.x = swing * 0.38;
        s.rightHip.rotation.x = -swing * 0.38;
        s.leftKnee.rotation.x = Math.max(0, -swing) * 0.44;
        s.rightKnee.rotation.x = Math.max(0, swing) * 0.44;
        s.torsoGroup.rotation.y = swing * 0.04;
        s.torsoGroup.position.y = 0.95 + Math.abs(swing) * 0.012;
        if (!s.look.hasCart) {
          s.leftShoulder.rotation.x = -swing * 0.32;
          s.rightShoulder.rotation.x = swing * 0.32;
        }
      }
    }

    return {
      queueCount: queueIds.length,
      frontCustomerId: queueIds[0] ?? null,
      frontPatience,
      animatedCount,
      visibleCount,
    };
  };

  return {
    group,
    update,
    completeCheckoutFor,
    getDoorTriggerActive,
    resetAll,
    dispose: () => {
      contactTex.dispose();
      geosToDispose.forEach((g) => g.dispose());
      matsToDispose.forEach((m) => m.dispose());
    },
  };
}

function lerpAngle(current: number, target: number, t: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * t;
}

export type { ActiveCustomerOrder };
