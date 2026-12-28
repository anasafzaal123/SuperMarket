import * as THREE from 'three';
import {
  AISLES,
  BAKERY_COUNTER,
  CART_CORRAL,
  CHECKOUT_LANES,
  EAST_BEVERAGE_WALL,
  FRIDGE_BANK,
  PRODUCE_TABLES,
  SELF_CHECKOUT_BANK,
  SKU_BY_ID,
} from './worldLayout';
import type { ProductModelFactory } from './productModels';
import {
  createAisleSignTexture,
  createConveyorTexture,
  createLaneSignTexture,
  createOakWoodTextures,
  createPosScreenTexture,
  createShelfPriceStripTexture,
  drawPosScreenCanvas,
} from './proceduralTextures';

export interface InteractiveTarget {
  object: THREE.Object3D;
  kind: 'product' | 'checkout' | 'cart';
  skuId?: string;
  laneId?: string;
  label?: string;
  stockMesh?: THREE.Object3D;
}

export interface CullableZone {
  name: string;
  object: THREE.Object3D;
  sphere: THREE.Sphere;
}

export interface StoreFixturesRefs {
  group: THREE.Group;
  interactables: InteractiveTarget[];
  cullableZones: CullableZone[];
  beltItemsGroup: THREE.Group;
  conveyorTextures: THREE.CanvasTexture[];
  scannerLasers: THREE.Mesh[];
  posScreenCtx: CanvasRenderingContext2D;
  posScreenTex: THREE.CanvasTexture;
  updatePosDisplay: (items: Array<{ name: string; price: number }>, total: number) => void;
  updateBeltItems: (skuIds: string[]) => void;
  updateShelfVisualStock: (inventory: Record<string, { stock: number; maxStock: number }>) => void;
  dispose: () => void;
}

export function createShoppingCartMesh(
  chromeMat: THREE.Material,
  plasticAccentMat: THREE.Material,
  wheelMat: THREE.Material
): THREE.Group {
  const cart = new THREE.Group();
  // Base tubular chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.72), chromeMat);
  chassis.position.set(0, 0.16, 0);
  cart.add(chassis);

  // 4 caster wheels
  const wheelGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.032, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const wx of [-0.21, 0.21]) {
    for (const wz of [-0.28, 0.28]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, 0.055, wz);
      cart.add(w);
      const fork = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.04), chromeMat);
      fork.position.set(wx, 0.11, wz);
      cart.add(fork);
    }
  }

  // Lower shelf rack bars
  const strutGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8);
  for (const wx of [-0.21, 0.21]) {
    const s = new THREE.Mesh(strutGeo, chromeMat);
    s.position.set(wx, 0.33, 0.25);
    cart.add(s);
    const sFront = new THREE.Mesh(strutGeo, chromeMat);
    sFront.position.set(wx, 0.33, -0.25);
    cart.add(sFront);
  }

  // Tapered basket wire walls
  const basketBottom = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.016, 0.68), chromeMat);
  basketBottom.position.set(0, 0.48, 0);
  cart.add(basketBottom);

  const wireGeoH = new THREE.CylinderGeometry(0.006, 0.006, 0.48, 6);
  wireGeoH.rotateZ(Math.PI / 2);
  const wireGeoD = new THREE.CylinderGeometry(0.006, 0.006, 0.72, 6);
  wireGeoD.rotateX(Math.PI / 2);

  for (let row = 0; row < 4; row++) {
    const y = 0.54 + row * 0.11;
    const expand = row * 0.015;
    const wFront = new THREE.Mesh(wireGeoH, chromeMat);
    wFront.position.set(0, y, -0.34 - expand);
    cart.add(wFront);
    const wBack = new THREE.Mesh(wireGeoH, chromeMat);
    wBack.position.set(0, y, 0.34 + expand);
    cart.add(wBack);
    const wL = new THREE.Mesh(wireGeoD, chromeMat);
    wL.position.set(-0.23 - expand * 0.6, y, 0);
    cart.add(wL);
    const wR = new THREE.Mesh(wireGeoD, chromeMat);
    wR.position.set(0.23 + expand * 0.6, y, 0);
    cart.add(wR);
  }

  // Vertical corner cage posts
  const vPostGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.44, 6);
  for (const wx of [-0.24, 0.24]) {
    for (const wz of [-0.36, 0.36]) {
      const vp = new THREE.Mesh(vPostGeo, chromeMat);
      vp.position.set(wx, 0.70, wz);
      cart.add(vp);
    }
  }

  // Vertical push handle riser & branded comfort grip
  const riserGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.24, 8);
  for (const wx of [-0.23, 0.23]) {
    const r = new THREE.Mesh(riserGeo, chromeMat);
    r.position.set(wx, 0.96, 0.42);
    r.rotation.x = 0.36;
    cart.add(r);
  }
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 10), plasticAccentMat);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, 1.05, 0.47);
  cart.add(handle);

  // Child seat plastic flap
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.022), plasticAccentMat);
  seat.position.set(0, 0.78, 0.30);
  seat.rotation.x = -0.2;
  cart.add(seat);

  return cart;
}

export function buildStoreFixtures(
  productFactory: ProductModelFactory,
  anisotropy: number,
  isSoftwareGl: boolean
): StoreFixturesRefs {
  const group = new THREE.Group();
  group.name = 'store_fixtures';

  const interactables: InteractiveTarget[] = [];
  const cullableZones: CullableZone[] = [];
  const skuMeshes = new Map<string, THREE.Object3D[]>();
  const beltItemsGroup = new THREE.Group();
  beltItemsGroup.name = 'lane1_belt_items';
  const conveyorTextures: THREE.CanvasTexture[] = [];
  const scannerLasers: THREE.Mesh[] = [];
  const texturesToDispose: THREE.Texture[] = [];
  const geosToDispose: THREE.BufferGeometry[] = [];
  const matsToDispose: THREE.Material[] = [];

  const registerCullable = (name: string, obj: THREE.Object3D, center: [number, number, number], radius: number) => {
    cullableZones.push({
      name,
      object: obj,
      sphere: new THREE.Sphere(new THREE.Vector3(...center), radius),
    });
  };

  const trackTex = <T extends THREE.Texture>(t: T): T => {
    texturesToDispose.push(t);
    return t;
  };
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geosToDispose.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    matsToDispose.push(m);
    return m;
  };

  // Shared PBR commercial fixture materials
  const shelfSteelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#d7dbe0', roughness: 0.42, metalness: 0.32 })
  );
  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#272c33', roughness: 0.38, metalness: 0.76 })
  );
  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#dce2e8', roughness: 0.18, metalness: 0.94 })
  );
  const brandGreenMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#183b2e', roughness: 0.48, metalness: 0.12 })
  );
  const oakTex = createOakWoodTextures(anisotropy);
  trackTex(oakTex.map);
  if (oakTex.bumpMap) trackTex(oakTex.bumpMap);
  const oakMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: oakTex.map,
      bumpMap: oakTex.bumpMap,
      bumpScale: 0.015,
      roughness: 0.58,
      metalness: 0.0,
    })
  );
  const priceStripTex = trackTex(createShelfPriceStripTexture(anisotropy));
  const priceStripMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: priceStripTex, roughness: 0.45 })
  );
  const rubberMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1e2124', roughness: 0.88, metalness: 0.05 })
  );
  const fridgeGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#e5f2fa',
      roughness: 0.06,
      metalness: 0.06,
      transparent: true,
      opacity: isSoftwareGl ? 0.22 : 0.28,
      depthWrite: false,
      clearcoat: 1.0,
      envMapIntensity: 1.4,
    })
  );
  const ledStripCoolMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f2f9ff',
      emissive: '#d8f0ff',
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );
  const ledStripWarmMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fff8ec',
      emissive: '#ffd59a',
      emissiveIntensity: 1.4,
      roughness: 0.2,
    })
  );
  const graniteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#2b2f35', roughness: 0.28, metalness: 0.14 })
  );
  const laserMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ff2424',
      transparent: true,
      opacity: 0.72,
    })
  );

  // Shared live POS screen texture
  const posScreenTex = trackTex(createPosScreenTexture([], 0, anisotropy));
  const posScreenCtx = (posScreenTex.image as HTMLCanvasElement).getContext('2d')!;
  const posScreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: posScreenTex,
      emissiveMap: posScreenTex,
      emissive: '#ffffff',
      emissiveIntensity: 0.55,
      roughness: 0.2,
    })
  );

  const registerProduct = (mesh: THREE.Object3D, skuId: string): void => {
    interactables.push({
      object: mesh,
      kind: 'product',
      skuId,
      stockMesh: mesh,
    });
    let arr = skuMeshes.get(skuId);
    if (!arr) {
      arr = [];
      skuMeshes.set(skuId, arr);
    }
    arr.push(mesh);
  };

  // ── 1. Double-Sided Gondola Aisles with Stocked SKUs & Hanging Signage ──
  const shelfHeights = [0.22, 0.64, 1.04, 1.44, 1.82];
  for (const aisle of AISLES) {
    const len = aisle.zEnd - aisle.zStart;
    const midZ = (aisle.zStart + aisle.zEnd) / 2;
    const aGroup = new THREE.Group();
    aGroup.position.set(aisle.x, 0, midZ);

    // Solid center backing spine + lower plinth kickplate
    const spine = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.06, aisle.height, len)),
      shelfSteelMat
    );
    spine.position.y = aisle.height / 2;
    spine.castShadow = true;
    spine.receiveShadow = true;
    aGroup.add(spine);

    const plinth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(aisle.width - 0.08, 0.2, len)),
      darkSteelMat
    );
    plinth.position.y = 0.1;
    aGroup.add(plinth);

    // Top trim cap rail
    const topCap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 0.06, len + 0.08)),
      darkSteelMat
    );
    topCap.position.y = aisle.height + 0.03;
    aGroup.add(topCap);

    // Vertical slotted upright posts along spine
    const postGeo = trackGeo(new THREE.BoxGeometry(0.1, aisle.height, 0.06));
    for (let pz = -len / 2; pz <= len / 2 + 0.01; pz += len / 4) {
      const p = new THREE.Mesh(postGeo, darkSteelMat);
      p.position.set(0, aisle.height / 2, pz);
      aGroup.add(p);
    }

    // 5 shelf decks on each side + perforated price strip moldings
    const deckGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.032, len));
    const lipGeo = trackGeo(new THREE.BoxGeometry(0.015, 0.045, len));
    for (const sy of shelfHeights) {
      for (const side of [-1, 1]) {
        const deck = new THREE.Mesh(deckGeo, shelfSteelMat);
        deck.position.set(side * 0.26, sy, 0);
        deck.receiveShadow = true;
        aGroup.add(deck);

        const lip = new THREE.Mesh(lipGeo, priceStripMat);
        lip.position.set(side * 0.495, sy - 0.005, 0);
        aGroup.add(lip);

        // Populate shelf with neatly aligned product rows (two facing depths!)
        const skus = side === -1 ? aisle.westSkus : aisle.eastSkus;
        const bayLen = len / skus.length;
        skus.forEach((skuId, bayIdx) => {
          const sku = SKU_BY_ID[skuId];
          if (!sku) return;
          const bayZStart = -len / 2 + bayIdx * bayLen + 0.14;
          const countPerBay = Math.max(3, Math.floor((bayLen - 0.2) / (sku.width + 0.08)));
          const spacing = (bayLen - 0.24) / countPerBay;

          for (let c = 0; c < countPerBay; c++) {
            const zPos = bayZStart + c * spacing + spacing / 2;
            // Front row item (interactive pickup!)
            const prod = productFactory.createProduct(sku);
            prod.position.set(side * 0.34, sy + 0.016, zPos);
            prod.rotation.y = side === -1 ? -Math.PI / 2 : Math.PI / 2;
            aGroup.add(prod);
            registerProduct(prod, sku.id);

            // Second depth row on lower 3 shelves for dense realistic shelf volume
            if (sy <= 1.1 && c % 2 === 0) {
              const backProd = productFactory.createProduct(sku);
              backProd.position.set(side * 0.16, sy + 0.016, zPos);
              backProd.rotation.y = side === -1 ? -Math.PI / 2 : Math.PI / 2;
              aGroup.add(backProd);
            }
          }
        });
      }
    }

    // Promotional Endcap facing +Z (toward checkout & storefront)
    const endcapBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(aisle.width - 0.06, 0.2, 0.48)), brandGreenMat);
    endcapBase.position.set(0, 0.1, len / 2 + 0.24);
    aGroup.add(endcapBase);
    const endSku = SKU_BY_ID[aisle.endcapSku];
    for (const sy of [0.22, 0.68, 1.14, 1.56]) {
      const eDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(aisle.width - 0.06, 0.032, 0.44)), shelfSteelMat);
      eDeck.position.set(0, sy, len / 2 + 0.24);
      aGroup.add(eDeck);
      const eLip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(aisle.width - 0.06, 0.042, 0.015)), priceStripMat);
      eLip.position.set(0, sy - 0.004, len / 2 + 0.465);
      aGroup.add(eLip);

      if (endSku) {
        const cols = 3;
        for (let i = 0; i < cols; i++) {
          const ep = productFactory.createProduct(endSku);
          ep.position.set((i - 1) * 0.28, sy + 0.016, len / 2 + 0.30);
          aGroup.add(ep);
          registerProduct(ep, endSku.id);
        }
      }
    }

    // Suspended overhead Aisle Number Signage
    const signTex = trackTex(createAisleSignTexture(aisle.number, aisle.label, aisle.subtitle, anisotropy));
    const signMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: signTex, roughness: 0.4 }));
    const signBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.46, 0.07)), [
      darkSteelMat,
      darkSteelMat,
      darkSteelMat,
      darkSteelMat,
      signMat,
      signMat,
    ]);
    signBox.position.set(0, 3.02, len / 2 - 0.2);
    aGroup.add(signBox);

    // Thin steel suspension rods up to ceiling truss
    const rodGeo = trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 1.45, 6));
    for (const rx of [-0.65, 0.65]) {
      const rod = new THREE.Mesh(rodGeo, darkSteelMat);
      rod.position.set(rx, 3.92, len / 2 - 0.2);
      aGroup.add(rod);
    }

    group.add(aGroup);
    registerCullable(aisle.id, aGroup, [aisle.x, 1.4, midZ], 5.6);
  }

  // ── 2. North Wall Commercial Glass-Door Reach-In Refrigerators ──
  const fridgeTotalW = FRIDGE_BANK.xEnd - FRIDGE_BANK.xStart;
  const fridgeMidX = (FRIDGE_BANK.xStart + FRIDGE_BANK.xEnd) / 2;
  const fridgeBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1b2126', roughness: 0.34, metalness: 0.74 }));
  const fridgeInteriorMat = trackMat(new THREE.MeshStandardMaterial({ color: '#b7c9d4', roughness: 0.42, metalness: 0.14 }));

  const fGroup = new THREE.Group();
  fGroup.position.set(fridgeMidX, 0, FRIDGE_BANK.z);

  // Outer carcass back, top, bottom, side panels
  const backPanel = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(fridgeTotalW, FRIDGE_BANK.height, 0.12)),
    fridgeInteriorMat
  );
  backPanel.position.set(0, FRIDGE_BANK.height / 2, -FRIDGE_BANK.depth / 2 + 0.06);
  fGroup.add(backPanel);

  const fTop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(fridgeTotalW, 0.24, FRIDGE_BANK.depth)),
    fridgeBodyMat
  );
  fTop.position.set(0, FRIDGE_BANK.height - 0.12, 0);
  fGroup.add(fTop);

  const fBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(fridgeTotalW, 0.32, FRIDGE_BANK.depth)),
    fridgeBodyMat
  );
  fBase.position.set(0, 0.16, 0);
  fGroup.add(fBase);

  for (const side of [-1, 1]) {
    const fSide = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.12, FRIDGE_BANK.height, FRIDGE_BANK.depth)),
      fridgeBodyMat
    );
    fSide.position.set(side * (fridgeTotalW / 2 - 0.06), FRIDGE_BANK.height / 2, 0);
    fGroup.add(fSide);
  }

  // Interior horizontal wire shelves
  const fridgeShelfYs = [0.36, 0.78, 1.18, 1.58, 1.94];
  const fShelfGeo = trackGeo(new THREE.BoxGeometry(fridgeTotalW - 0.28, 0.025, FRIDGE_BANK.depth - 0.28));
  for (const fy of fridgeShelfYs) {
    const fs = new THREE.Mesh(fShelfGeo, shelfSteelMat);
    fs.position.set(0, fy, -0.02);
    fGroup.add(fs);
  }

  // 14 Hinged Glass Doors with Mullions, Vertical LED strips & Chrome Handles
  const numDoors = 14;
  const doorW = (fridgeTotalW - 0.24) / numDoors;
  const fridgeSkus = ['milk_whole', 'oj_fresh', 'oat_milk', 'spring_water', 'pizza_margherita', 'icecream_vanilla', 'soda_cola'];
  for (let d = 0; d < numDoors; d++) {
    const dx = -fridgeTotalW / 2 + 0.12 + doorW * d + doorW / 2;
    const isFrozen = d >= 8;

    // Vertical frame stile & glowing interior LED tube
    const stile = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.055, FRIDGE_BANK.height - 0.56, 0.06)),
      chromeMat
    );
    stile.position.set(dx - doorW / 2, FRIDGE_BANK.height / 2 - 0.04, FRIDGE_BANK.depth / 2 - 0.03);
    fGroup.add(stile);

    const ledTube = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.022, FRIDGE_BANK.height - 0.64, 0.02)),
      isFrozen ? ledStripCoolMat : ledStripWarmMat
    );
    ledTube.position.set(dx - doorW / 2 + 0.035, FRIDGE_BANK.height / 2 - 0.04, FRIDGE_BANK.depth / 2 - 0.08);
    fGroup.add(ledTube);

    // Glass pane
    const pane = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(doorW - 0.09, FRIDGE_BANK.height - 0.62)),
      fridgeGlassMat
    );
    pane.position.set(dx, FRIDGE_BANK.height / 2 - 0.04, FRIDGE_BANK.depth / 2 - 0.02);
    pane.renderOrder = 2;
    fGroup.add(pane);

    // Vertical chrome handle
    const handle = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.68, 8)),
      chromeMat
    );
    handle.position.set(dx + doorW * 0.34, 1.26, FRIDGE_BANK.depth / 2 + 0.045);
    fGroup.add(handle);

    // Stock chilled products inside each shelf bay
    fridgeShelfYs.forEach((fy, si) => {
      const skuId = isFrozen
        ? (si % 2 === 0 ? 'pizza_margherita' : 'icecream_vanilla')
        : fridgeSkus[(d + si) % 4];
      const sku = SKU_BY_ID[skuId];
      if (!sku) return;
      const itemsAcross = sku.shape === 'pizza' ? 2 : 3;
      const spread = doorW - 0.34;
      for (let c = 0; c < itemsAcross; c++) {
        const px = dx - spread / 2 + (c / (itemsAcross - 1)) * spread;
        const prod = productFactory.createProduct(sku);
        prod.position.set(px, fy + 0.013, 0.05);
        fGroup.add(prod);
        registerProduct(prod, sku.id);
      }
    });
  }

  group.add(fGroup);
  registerCullable('fridge_bank', fGroup, [fridgeMidX, 1.3, FRIDGE_BANK.z], 10.2);

  // ── 3. West Fresh Produce Slatted Wooden Tables ──
  const crateMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4d3a27', roughness: 0.82 }));
  for (const pt of PRODUCE_TABLES) {
    const pGroup = new THREE.Group();
    pGroup.position.set(pt.x, 0, pt.z);

    // Wooden base cabinet
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(pt.width, 0.82, pt.depth)), oakMat);
    base.position.y = 0.41;
    base.castShadow = true;
    base.receiveShadow = true;
    pGroup.add(base);

    // Top angled crate tray rim
    const topRim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(pt.width + 0.08, 0.14, pt.depth + 0.08)), darkSteelMat);
    topRim.position.y = 0.86;
    pGroup.add(topRim);

    // Stacked produce baskets populated with modeled fruit/vegetables
    pt.skus.forEach((skuId, halfIdx) => {
      const sku = SKU_BY_ID[skuId];
      if (!sku) return;
      const zCenter = halfIdx === 0 ? -pt.depth * 0.24 : pt.depth * 0.24;
      const crate = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(pt.width - 0.2, 0.16, pt.depth * 0.44)),
        crateMat
      );
      crate.position.set(0, 0.94, zCenter);
      pGroup.add(crate);

      const cols = sku.shape === 'watermelon' ? 3 : 4;
      const rows = sku.shape === 'watermelon' ? 2 : 3;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const item = productFactory.createProduct(sku);
          const lx = -0.5 + (c / (cols - 1)) * 1.0;
          const lz = zCenter - 0.34 + (r / (rows - 1)) * 0.68;
          item.position.set(lx, 1.02, lz);
          item.rotation.y = (r * 1.3 + c * 0.9) % (Math.PI * 2);
          pGroup.add(item);
          registerProduct(item, sku.id);
        }
      }
    });

    group.add(pGroup);
    registerCullable(pt.id, pGroup, [pt.x, 1.0, pt.z], 2.2);
  }

  // ── 4. Artisan Bakery Curved-Glass Display Counter ──
  const bkGroup = new THREE.Group();
  bkGroup.position.set(BAKERY_COUNTER.x, 0, BAKERY_COUNTER.z);
  const bkBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(BAKERY_COUNTER.width, 0.86, BAKERY_COUNTER.depth)),
    oakMat
  );
  bkBase.position.y = 0.43;
  bkBase.castShadow = true;
  bkGroup.add(bkBase);

  const bkCounterTop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(BAKERY_COUNTER.width + 0.06, 0.06, BAKERY_COUNTER.depth + 0.06)),
    graniteMat
  );
  bkCounterTop.position.y = 0.89;
  bkGroup.add(bkCounterTop);

  // Illuminated bakery glass vitrine
  const bkGlass = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(BAKERY_COUNTER.width - 0.1, 0.52, BAKERY_COUNTER.depth - 0.12)),
    fridgeGlassMat
  );
  bkGlass.position.y = 1.18;
  bkGlass.renderOrder = 2;
  bkGroup.add(bkGlass);

  // Warm interior light bar
  const bkLed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(BAKERY_COUNTER.width - 0.3, 0.025, 0.06)), ledStripWarmMat);
  bkLed.position.set(0, 1.41, 0);
  bkGroup.add(bkLed);

  // Stock baguettes and croissants inside display case
  for (let i = 0; i < 4; i++) {
    const bag = productFactory.createProduct(SKU_BY_ID['baguette']);
    bag.position.set(-1.1 + i * 0.48, 0.92, -0.15);
    bag.rotation.y = Math.PI / 2;
    bkGroup.add(bag);
    registerProduct(bag, 'baguette');
  }
  for (let i = 0; i < 5; i++) {
    const cr = productFactory.createProduct(SKU_BY_ID['croissant']);
    cr.position.set(0.45 + i * 0.24, 0.92, 0.18);
    bkGroup.add(cr);
    registerProduct(cr, 'croissant');
  }
  group.add(bkGroup);
  registerCullable('bakery_counter', bkGroup, [BAKERY_COUNTER.x, 1.0, BAKERY_COUNTER.z], 3.1);

  // ── 5. East Wall Beverage & Pantry Shelving ──
  const ewLen = EAST_BEVERAGE_WALL.zEnd - EAST_BEVERAGE_WALL.zStart;
  const ewMidZ = (EAST_BEVERAGE_WALL.zStart + EAST_BEVERAGE_WALL.zEnd) / 2;
  const ewGroup = new THREE.Group();
  ewGroup.position.set(EAST_BEVERAGE_WALL.x, 0, ewMidZ);
  const ewBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, EAST_BEVERAGE_WALL.height, ewLen)), oakMat);
  ewBack.position.set(0.36, EAST_BEVERAGE_WALL.height / 2, 0);
  ewGroup.add(ewBack);

  const ewSkus = ['olive_oil', 'spring_water', 'soda_cola', 'coffee_roast', 'sauce_marinara'];
  shelfHeights.forEach((sy, sIdx) => {
    const ewDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.7, 0.035, ewLen)), darkSteelMat);
    ewDeck.position.set(0.02, sy, 0);
    ewGroup.add(ewDeck);
    const sku = SKU_BY_ID[ewSkus[sIdx % ewSkus.length]];
    if (sku) {
      for (let z = -ewLen / 2 + 0.35; z < ewLen / 2 - 0.25; z += 0.38) {
        const p = productFactory.createProduct(sku);
        p.position.set(-0.08, sy + 0.018, z);
        p.rotation.y = -Math.PI / 2;
        ewGroup.add(p);
        registerProduct(p, sku.id);
      }
    }
  });
  group.add(ewGroup);
  registerCullable('east_beverage_wall', ewGroup, [EAST_BEVERAGE_WALL.x, 1.3, ewMidZ], 7.4);

  // ── 6. Checkout Lanes with Animated Conveyor, Laser Scanner, Dual POS & Cash Drawer ──
  for (const lane of CHECKOUT_LANES) {
    const cGroup = new THREE.Group();
    cGroup.position.set(lane.x, 0, lane.z);

    // Main dark granite & steel checkout counter cabinet
    const body = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(lane.width - 0.14, 0.88, lane.depth)),
      graniteMat
    );
    body.position.y = 0.44;
    body.castShadow = true;
    body.receiveShadow = true;
    cGroup.add(body);

    // Green accent side fascia panel + warm oak slat decorative front
    const sideAccent = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(lane.width - 0.1, 0.14, lane.depth + 0.02)),
      brandGreenMat
    );
    sideAccent.position.y = 0.08;
    cGroup.add(sideAccent);

    const oakPanel = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.035, 0.56, lane.depth - 0.36)),
      oakMat
    );
    oakPanel.position.set(lane.width / 2 - 0.06, 0.52, 0);
    cGroup.add(oakPanel);

    const oakPanelL = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.035, 0.56, lane.depth - 0.36)),
      oakMat
    );
    oakPanelL.position.set(-lane.width / 2 + 0.06, 0.52, 0);
    cGroup.add(oakPanelL);

    // Chrome stainless bumper rails protecting counter corners
    const bumperGeoZ = trackGeo(new THREE.CylinderGeometry(0.02, 0.02, lane.depth + 0.02, 8));
    bumperGeoZ.rotateX(Math.PI / 2);
    for (const bx of [-lane.width / 2 + 0.055, lane.width / 2 - 0.055]) {
      const bumper = new THREE.Mesh(bumperGeoZ, chromeMat);
      bumper.position.set(bx, 0.24, 0);
      cGroup.add(bumper);
    }

    // Small impulse snack rack facing shopper queue (stocked mini bars)
    const rackFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.62, 0.62, 0.26)),
      darkSteelMat
    );
    rackFrame.position.set(-0.18, 0.52, -lane.depth / 2 - 0.14);
    cGroup.add(rackFrame);
    const barColors = ['#b83226', '#1e3a6e', '#d99b26', '#246b45'];
    const barGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.07, 0.06));
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        const barMat = trackMat(
          new THREE.MeshStandardMaterial({ color: barColors[(r + c) % barColors.length], roughness: 0.38 })
        );
        const bar = new THREE.Mesh(barGeo, barMat);
        bar.position.set(-0.36 + c * 0.125, 0.36 + r * 0.14, -lane.depth / 2 - 0.26);
        cGroup.add(bar);
      }
    }

    // Paper grocery bag stack on bagging deck
    const bagMat = trackMat(new THREE.MeshStandardMaterial({ color: '#c49f6c', roughness: 0.9 }));
    const bag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.26, 0.15)), bagMat);
    bag.position.set(0.32, 1.03, 1.15);
    bag.rotation.y = 0.12;
    cGroup.add(bag);

    // Next-customer divider bar resting on conveyor belt
    const divider = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.025, 0.03)),
      brandGreenMat
    );
    divider.position.set(-0.16, 0.922, -0.78);
    cGroup.add(divider);

    // Ribbed moving conveyor belt on top
    const convTex = trackTex(createConveyorTexture(anisotropy));
    conveyorTextures.push(convTex);
    const convMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: convTex, roughness: 0.72 }));
    const belt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.03, 1.8)), convMat);
    belt.position.set(-0.16, 0.895, -0.52);
    cGroup.add(belt);

    // Stainless steel bagging deck at exit end
    const bagDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(lane.width - 0.12, 0.032, 0.92)), chromeMat);
    bagDeck.position.set(0, 0.895, 1.02);
    cGroup.add(bagDeck);

    // Flush barcode scanner plate with glowing laser line
    const scannerBed = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.025, 0.34)),
      darkSteelMat
    );
    scannerBed.position.set(-0.16, 0.905, 0.46);
    cGroup.add(scannerBed);

    const laser = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.008, 0.012)), laserMat);
    laser.position.set(-0.16, 0.922, 0.46);
    cGroup.add(laser);
    scannerLasers.push(laser);

    // Cash register drawer under bagging side
    const drawer = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.11, 0.42)), darkSteelMat);
    drawer.position.set(0.28, 0.88, 0.65);
    cGroup.add(drawer);

    // Pole-mounted dual touchscreen POS monitor
    const posPole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.025, 0.52, 8)), darkSteelMat);
    posPole.position.set(0.32, 1.15, 0.38);
    cGroup.add(posPole);

    const monitorHousing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.28, 0.04)), darkSteelMat);
    monitorHousing.position.set(0.32, 1.44, 0.38);
    monitorHousing.rotation.y = 0.28;
    monitorHousing.rotation.x = -0.14;
    cGroup.add(monitorHousing);

    const monitorScreen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.34, 0.24)), posScreenMat);
    monitorScreen.position.set(0, 0, 0.022);
    monitorHousing.add(monitorScreen);

    // Card payment keypad terminal on swivel arm facing customer
    const termBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.018, 0.28, 8)), darkSteelMat);
    termBase.position.set(0.46, 1.02, 0.1);
    cGroup.add(termBase);
    const termBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.04, 0.18)), darkSteelMat);
    termBody.position.set(0.46, 1.17, 0.1);
    termBody.rotation.x = 0.52;
    cGroup.add(termBody);

    // Interactive checkout trigger zone (entire counter top)
    const triggerZone = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(lane.width, 0.85, lane.depth)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    triggerZone.position.y = 1.05;
    triggerZone.userData = { interactive: 'checkout', laneId: lane.id };
    cGroup.add(triggerZone);
    interactables.push({
      object: triggerZone,
      kind: 'checkout',
      laneId: lane.id,
      label: `Checkout Lane ${lane.number}`,
    });

    // Hanging overhead illuminated Lane sign (mounted on far customer corner out of sightline)
    const signPole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 2.0, 8)), chromeMat);
    signPole.position.set(-0.48, 1.9, -1.28);
    cGroup.add(signPole);

    const laneTex = trackTex(createLaneSignTexture(lane.number, anisotropy));
    const laneMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: laneTex,
        emissiveMap: laneTex,
        emissive: '#e8e2d0',
        emissiveIntensity: 0.35,
        roughness: 0.35,
      })
    );
    const laneSign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.42, 0.42)), laneMat);
    laneSign.position.set(-0.48, 2.86, -1.28);
    cGroup.add(laneSign);

    if (lane.id === 'lane_1') {
      beltItemsGroup.position.set(0, 0.915, 0);
      cGroup.add(beltItemsGroup);
    }

    group.add(cGroup);
    registerCullable(lane.id, cGroup, [lane.x, 1.2, lane.z], 2.9);
  }

  // ── 7. Self-Checkout Kiosk Bank ──
  const scGroup = new THREE.Group();
  scGroup.position.set(SELF_CHECKOUT_BANK.x, 0, SELF_CHECKOUT_BANK.z);
  for (let i = 0; i < 3; i++) {
    const kx = -1.6 + i * 1.6;
    const pedestal = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 1.0, 0.65)), darkSteelMat);
    pedestal.position.set(kx, 0.5, 0);
    pedestal.castShadow = true;
    scGroup.add(pedestal);
    const screenFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 0.36, 0.05)), darkSteelMat);
    screenFrame.position.set(kx, 1.28, -0.18);
    screenFrame.rotation.x = -0.18;
    scGroup.add(screenFrame);
    const screenFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.44, 0.3)), posScreenMat);
    screenFace.position.set(0, 0, 0.028);
    screenFrame.add(screenFace);
  }
  group.add(scGroup);
  registerCullable('self_checkout_bank', scGroup, [SELF_CHECKOUT_BANK.x, 1.0, SELF_CHECKOUT_BANK.z], 3.4);

  // ── 8. Nested Shopping Cart Corral & Hand Baskets Stack ──
  const corralGroup = new THREE.Group();
  corralGroup.position.set(CART_CORRAL.x, 0, CART_CORRAL.z);
  const railGeo = trackGeo(new THREE.BoxGeometry(CART_CORRAL.width, 0.06, 0.06));
  const frontRail = new THREE.Mesh(railGeo, darkSteelMat);
  frontRail.position.set(0, 0.85, -CART_CORRAL.depth / 2);
  corralGroup.add(frontRail);
  const backRail = new THREE.Mesh(railGeo, darkSteelMat);
  backRail.position.set(0, 0.85, CART_CORRAL.depth / 2);
  corralGroup.add(backRail);

  for (let i = 0; i < 5; i++) {
    const cart = createShoppingCartMesh(chromeMat, brandGreenMat, rubberMat);
    cart.position.set(-1.1 + i * 0.54, 0, 0);
    cart.rotation.y = Math.PI / 2;
    corralGroup.add(cart);
  }
  group.add(corralGroup);
  registerCullable('cart_corral', corralGroup, [CART_CORRAL.x, 0.9, CART_CORRAL.z], 2.8);

  // Hand basket stack beside entrance
  const basketMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1b5740', roughness: 0.48 }));
  const basketGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.22, 0.31));
  for (let b = 0; b < 5; b++) {
    const bk = new THREE.Mesh(basketGeo, basketMat);
    bk.position.set(3.4, 0.12 + b * 0.09, 10.35);
    bk.castShadow = true;
    group.add(bk);
  }

  const updateBeltItems = (skuIds: string[]): void => {
    while (beltItemsGroup.children.length > 0) {
      beltItemsGroup.remove(beltItemsGroup.children[0]);
    }
    skuIds.slice(0, 6).forEach((skuId, idx) => {
      const sku = SKU_BY_ID[skuId];
      if (!sku) return;
      const m = productFactory.createProduct(sku);
      m.position.set(-0.16, 0, -0.95 + idx * 0.32);
      beltItemsGroup.add(m);
    });
  };

  const updateShelfVisualStock = (inventory: Record<string, { stock: number; maxStock: number }>): void => {
    skuMeshes.forEach((meshes, skuId) => {
      const inv = inventory[skuId];
      if (!inv) return;
      const ratio = inv.maxStock > 0 ? Math.max(0, Math.min(1, inv.stock / inv.maxStock)) : 0;
      const visibleCount = inv.stock <= 0 ? 0 : Math.max(1, Math.ceil(meshes.length * ratio));
      for (let i = 0; i < meshes.length; i++) {
        meshes[i].visible = i < visibleCount;
      }
    });
  };

  return {
    group,
    interactables,
    cullableZones,
    beltItemsGroup,
    conveyorTextures,
    scannerLasers,
    posScreenCtx,
    posScreenTex,
    updatePosDisplay: (items, total) => {
      drawPosScreenCanvas(posScreenCtx, items, total);
      posScreenTex.needsUpdate = true;
    },
    updateBeltItems,
    updateShelfVisualStock,
    dispose: () => {
      texturesToDispose.forEach((t) => t.dispose());
      geosToDispose.forEach((g) => g.dispose());
      matsToDispose.forEach((m) => m.dispose());
    },
  };
}
