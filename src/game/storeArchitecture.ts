import * as THREE from 'three';
import { STORE_BOUNDS } from './worldLayout';
import {
  createAsphaltTexture,
  createCeramicWallTileTexture,
  createDepartmentBannerTexture,
  createFloorTileTextures,
  createOakWoodTextures,
  createStorefrontLogoTexture,
  createWallPlasterTextures,
} from './proceduralTextures';

export interface StoreArchitectureRefs {
  group: THREE.Group;
  leftDoor: THREE.Group;
  rightDoor: THREE.Group;
  ceilingStripMat: THREE.MeshStandardMaterial;
  skyMat: THREE.ShaderMaterial;
  exteriorGroup: THREE.Group;
  floorMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  dispose: () => void;
}

export function buildStoreArchitecture(
  anisotropy: number,
  isSoftwareGl: boolean
): StoreArchitectureRefs {
  const group = new THREE.Group();
  group.name = 'store_architecture';

  const texturesToDispose: THREE.Texture[] = [];
  const geosToDispose: THREE.BufferGeometry[] = [];
  const matsToDispose: THREE.Material[] = [];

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

  const width = STORE_BOUNDS.maxX - STORE_BOUNDS.minX + 0.8; // 30m
  const depth = STORE_BOUNDS.maxZ - STORE_BOUNDS.minZ + 0.8; // 24m
  const H = STORE_BOUNDS.ceilingHeight; // 4.6m

  // Textures
  const floorTex = createFloorTileTextures(anisotropy);
  trackTex(floorTex.map);
  if (floorTex.bumpMap) trackTex(floorTex.bumpMap);
  if (floorTex.roughnessMap) trackTex(floorTex.roughnessMap);

  const woodTex = createOakWoodTextures(anisotropy);
  trackTex(woodTex.map);
  if (woodTex.bumpMap) trackTex(woodTex.bumpMap);

  const plasterTex = createWallPlasterTextures(anisotropy);
  trackTex(plasterTex.map);
  if (plasterTex.bumpMap) trackTex(plasterTex.bumpMap);

  const wallTileTex = createCeramicWallTileTexture(anisotropy);
  trackTex(wallTileTex.map);
  if (wallTileTex.bumpMap) trackTex(wallTileTex.bumpMap);

  const asphaltTex = trackTex(createAsphaltTexture(anisotropy));

  // Materials
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorTex.map,
      bumpMap: floorTex.bumpMap,
      bumpScale: 0.012,
      roughnessMap: floorTex.roughnessMap,
      roughness: 0.42, // polished tile sheen reflecting ceiling LEDs & windows
      metalness: 0.04,
      envMapIntensity: 0.95,
    })
  );

  const plasterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: plasterTex.map,
      bumpMap: plasterTex.bumpMap,
      bumpScale: 0.008,
      roughness: 0.88,
      metalness: 0.0,
    })
  );

  const tileWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: wallTileTex.map,
      bumpMap: wallTileTex.bumpMap,
      bumpScale: 0.014,
      roughness: 0.32,
      metalness: 0.02,
    })
  );

  const oakMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: woodTex.map,
      bumpMap: woodTex.bumpMap,
      bumpScale: 0.015,
      roughness: 0.62,
      metalness: 0.0,
    })
  );

  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#23282e',
      roughness: 0.38,
      metalness: 0.78,
    })
  );

  const brandGreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#183b2e',
      roughness: 0.56,
      metalness: 0.08,
    })
  );

  const plenumMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#24292e',
      roughness: 0.86,
      metalness: 0.12,
    })
  );

  const hvacMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#a8b0b8',
      roughness: 0.34,
      metalness: 0.82,
    })
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#dbebf5',
      roughness: 0.06,
      metalness: 0.05,
      transparent: true,
      opacity: isSoftwareGl ? 0.24 : 0.28,
      depthWrite: false,
      clearcoat: 1.0,
      reflectivity: 0.9,
      envMapIntensity: 1.35,
    })
  );

  const ceilingStripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#fff6e8',
      emissiveIntensity: 1.25,
      roughness: 0.18,
      metalness: 0.0,
    })
  );

  // ── 1. Polished Terrazzo Floor ──
  const floorGeo = trackGeo(new THREE.PlaneGeometry(width, depth));
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Entrance recessed welcome mat (raised 0.015m above floor to prevent Z-fighting)
  const matMat = trackMat(new THREE.MeshStandardMaterial({ color: '#2b2f33', roughness: 0.96 }));
  const matBorder = trackMat(new THREE.MeshStandardMaterial({ color: '#1b1e21', roughness: 0.85 }));
  const entryMatFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.012, 2.2)), matBorder);
  entryMatFrame.position.set(0, 0.006, 10.65);
  entryMatFrame.receiveShadow = true;
  group.add(entryMatFrame);
  const entryMat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.1, 0.016, 1.95)), matMat);
  entryMat.position.set(0, 0.008, 10.65);
  entryMat.receiveShadow = true;
  group.add(entryMat);

  // ── 2. Perimeter Walls with Ceramic Wainscot & Oak Frieze ──
  const halfW = width / 2;
  const halfD = depth / 2;

  // North Wall (behind glass refrigerator bank)
  const northWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, H, 0.28)), plasterMat);
  northWall.position.set(0, H / 2, -halfD);
  northWall.receiveShadow = true;
  group.add(northWall);

  // North upper green department fascia band
  const northFascia = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, 1.15, 0.34)), brandGreenMat);
  northFascia.position.set(0, H - 0.82, -halfD + 0.05);
  group.add(northFascia);

  // Department signage along north fascia
  const deptBanners: Array<{ text: string; x: number; z: number; ry: number; bg: string; acc: string; w: number }> = [
    { text: 'DAIRY & CHILLED', x: -3.5, z: -halfD + 0.24, ry: 0, bg: '#183b2e', acc: '#d4a652', w: 6.2 },
    { text: 'FROZEN & MEALS', x: 5.5, z: -halfD + 0.24, ry: 0, bg: '#1d364d', acc: '#7bb4db', w: 6.2 },
    { text: 'FRESH PRODUCE', x: -halfW + 0.24, z: -0.5, ry: Math.PI / 2, bg: '#20452e', acc: '#c9a64c', w: 6.8 },
    { text: 'ARTISAN BAKERY', x: -halfW + 0.24, z: -8.6, ry: Math.PI / 2, bg: '#4f3524', acc: '#e0ae63', w: 4.8 },
    { text: 'BEVERAGES & CELLAR', x: halfW - 0.24, z: -2.4, ry: -Math.PI / 2, bg: '#322b36', acc: '#d4a652', w: 6.4 },
  ];
  for (const b of deptBanners) {
    const tex = trackTex(createDepartmentBannerTexture(b.text, b.bg, b.acc, anisotropy));
    const bMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex, roughness: 0.48 }));
    const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(b.w, 1.0)), bMat);
    sign.position.set(b.x, 3.65, b.z);
    sign.rotation.y = b.ry;
    group.add(sign);
  }

  // West Wall (Produce & Bakery side with ceramic tile backsplash + warm oak header)
  const westWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, H, depth)), tileWallMat);
  westWall.position.set(-halfW, H / 2, 0);
  westWall.receiveShadow = true;
  group.add(westWall);

  const westOakBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 1.05, depth)), oakMat);
  westOakBand.position.set(-halfW + 0.04, 3.65, 0);
  group.add(westOakBand);

  // West wall oak dado rail & framed market specials chalkboards
  const westDado = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.1, depth - 1)), oakMat);
  westDado.position.set(-halfW + 0.17, 1.35, 0);
  group.add(westDado);
  const chalkSpecs: Array<{ bz: number; title: string; line1: string; line2: string }> = [
    { bz: -3.5, title: 'ARTISAN BAKERY', line1: 'Warm Baguettes', line2: 'Butter Croissants' },
    { bz: 0.2, title: 'LOCAL HARVEST', line1: 'Crisp Gala Apples', line2: 'Sweet Valencia Oranges' },
    { bz: 3.8, title: 'DAILY SPECIALS', line1: 'Fresh Greens', line2: 'Ripe Vine Tomatoes' },
  ];
  for (const spec of chalkSpecs) {
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 1.0, 2.2)), oakMat);
    frame.position.set(-halfW + 0.18, 2.15, spec.bz);
    group.add(frame);

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 220;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#1b221e';
      ctx.fillRect(0, 0, 512, 220);
      ctx.strokeStyle = 'rgba(212,166,82,0.45)';
      ctx.lineWidth = 4;
      ctx.strokeRect(14, 14, 484, 192);
      ctx.fillStyle = '#e7c976';
      ctx.font = 'bold 34px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(spec.title, 256, 76);
      ctx.fillStyle = '#e7ece8';
      ctx.font = '24px system-ui, sans-serif';
      ctx.fillText(spec.line1, 256, 128);
      ctx.fillStyle = '#b9c9bf';
      ctx.font = '22px system-ui, sans-serif';
      ctx.fillText(spec.line2, 256, 168);
    }
    const chalkTex = trackTex(new THREE.CanvasTexture(canvas));
    chalkTex.colorSpace = THREE.SRGBColorSpace;
    const chalkFaceMat = trackMat(
      new THREE.MeshStandardMaterial({ map: chalkTex, roughness: 0.92 })
    );
    const board = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.86, 2.04)), chalkFaceMat);
    board.position.set(-halfW + 0.185, 2.15, spec.bz);
    group.add(board);
  }

  // East Wall (Beverages & Wine side)
  const eastWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, H, depth)), plasterMat);
  eastWall.position.set(halfW, H / 2, 0);
  eastWall.receiveShadow = true;
  group.add(eastWall);

  const eastOakBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 1.05, depth)), oakMat);
  eastOakBand.position.set(halfW - 0.04, 3.65, 0);
  group.add(eastOakBand);

  // Baseboard cove molding on interior walls
  const baseboardGeoN = trackGeo(new THREE.BoxGeometry(width, 0.14, 0.06));
  const bbN = new THREE.Mesh(baseboardGeoN, darkMetalMat);
  bbN.position.set(0, 0.07, -halfD + 0.17);
  group.add(bbN);
  const baseboardGeoS = trackGeo(new THREE.BoxGeometry(0.06, 0.14, depth));
  const bbW = new THREE.Mesh(baseboardGeoS, darkMetalMat);
  bbW.position.set(-halfW + 0.17, 0.07, 0);
  group.add(bbW);
  const bbE = new THREE.Mesh(baseboardGeoS, darkMetalMat);
  bbE.position.set(halfW - 0.17, 0.07, 0);
  group.add(bbE);

  // ── 3. South Storefront Curtain Wall & Automatic Sliding Glass Doors ──
  const frontZ = halfD;
  // Bulkhead header above glass
  const storefrontHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, 1.15, 0.34)), brandGreenMat);
  storefrontHeader.position.set(0, H - 0.57, frontZ);
  group.add(storefrontHeader);

  // Low knee wall flanking the entrance opening
  const leftKnee = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.2, 0.42, 0.28)), darkMetalMat);
  leftKnee.position.set(-8.6, 0.21, frontZ);
  group.add(leftKnee);
  const rightKnee = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.2, 0.42, 0.28)), darkMetalMat);
  rightKnee.position.set(8.6, 0.21, frontZ);
  group.add(rightKnee);

  // Glazing panes left & right of entrance
  const leftGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(12.2, 3.05)), glassMat);
  leftGlass.position.set(-8.6, 1.94, frontZ);
  leftGlass.rotation.y = Math.PI;
  leftGlass.renderOrder = 3;
  group.add(leftGlass);
  const rightGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(12.2, 3.05)), glassMat);
  rightGlass.position.set(8.6, 1.94, frontZ);
  rightGlass.rotation.y = Math.PI;
  rightGlass.renderOrder = 3;
  group.add(rightGlass);

  // Anodized aluminum vertical mullions
  const mullionGeo = trackGeo(new THREE.BoxGeometry(0.11, 3.45, 0.18));
  for (let mx = -14.6; mx <= 14.6; mx += 2.4) {
    if (Math.abs(mx) < 2.2) continue;
    const m = new THREE.Mesh(mullionGeo, darkMetalMat);
    m.position.set(mx, 1.72, frontZ);
    m.castShadow = true;
    group.add(m);
  }
  // Horizontal transom bar
  const transomGeo = trackGeo(new THREE.BoxGeometry(12.2, 0.08, 0.14));
  const trL = new THREE.Mesh(transomGeo, darkMetalMat);
  trL.position.set(-8.6, 2.75, frontZ);
  group.add(trL);
  const trR = new THREE.Mesh(transomGeo, darkMetalMat);
  trR.position.set(8.6, 2.75, frontZ);
  group.add(trR);

  // Door frame jambs & overhead automatic operator header box
  const jambGeo = trackGeo(new THREE.BoxGeometry(0.16, 2.7, 0.24));
  const jambL = new THREE.Mesh(jambGeo, darkMetalMat);
  jambL.position.set(-2.3, 1.35, frontZ);
  group.add(jambL);
  const jambR = new THREE.Mesh(jambGeo, darkMetalMat);
  jambR.position.set(2.3, 1.35, frontZ);
  group.add(jambR);

  const opBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.9, 0.26, 0.28)), darkMetalMat);
  opBox.position.set(0, 2.76, frontZ);
  group.add(opBox);

  // Transom glass above doors
  const doorTransomGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.6, 0.65)), glassMat);
  doorTransomGlass.position.set(0, 3.16, frontZ);
  doorTransomGlass.rotation.y = Math.PI;
  group.add(doorTransomGlass);

  // Animated sliding doors
  const makeDoorPanel = (): THREE.Group => {
    const d = new THREE.Group();
    const frameH = 2.6;
    const frameW = 1.12;
    const pane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(frameW - 0.14, frameH - 0.24)), glassMat);
    pane.position.y = frameH / 2;
    pane.renderOrder = 4;
    d.add(pane);

    const railBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(frameW, 0.14, 0.05)), darkMetalMat);
    railBot.position.y = 0.07;
    d.add(railBot);
    const railTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(frameW, 0.09, 0.05)), darkMetalMat);
  railTop.position.y = frameH - 0.045;
    d.add(railTop);
    const stileL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, frameH, 0.05)), darkMetalMat);
    stileL.position.set(-frameW / 2 + 0.035, frameH / 2, 0);
    d.add(stileL);
    const stileR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, frameH, 0.05)), darkMetalMat);
    stileR.position.set(frameW / 2 - 0.035, frameH / 2, 0);
    d.add(stileR);
    // Frosted safety bar strip at waist height
    const safetyBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(frameW - 0.1, 0.05, 0.055)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.4, metalness: 0.6 }))
    );
    safetyBar.position.y = 1.05;
    d.add(safetyBar);
    return d;
  };
  const leftDoor = makeDoorPanel();
  leftDoor.position.set(-0.56, 0, frontZ + 0.02);
  group.add(leftDoor);
  const rightDoor = makeDoorPanel();
  rightDoor.position.set(0.56, 0, frontZ + 0.02);
  group.add(rightDoor);

  // Storefront interior brand sign above entrance
  const logoTex = trackTex(createStorefrontLogoTexture(anisotropy));
  const logoMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: logoTex, roughness: 0.42 }));
  const logoInterior = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.6, 1.0)), logoMat);
  logoInterior.position.set(0, 3.92, frontZ - 0.2);
  logoInterior.rotation.y = Math.PI;
  group.add(logoInterior);
  const logoExterior = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.2, 1.3)), logoMat);
  logoExterior.position.set(0, 4.02, frontZ + 0.2);
  group.add(logoExterior);

  // ── 4. Ceiling Plenum, Steel Trusses, HVAC Ductwork & Linear LED Lights ──
  const ceilingDeck = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(width, depth)), plenumMat);
  ceilingDeck.rotation.x = Math.PI / 2;
  ceilingDeck.position.y = H;
  group.add(ceilingDeck);

  // Structural steel roof beams
  const beamGeo = trackGeo(new THREE.BoxGeometry(width, 0.22, 0.18));
  for (let bz = -10; bz <= 10; bz += 5) {
    const beam = new THREE.Mesh(beamGeo, darkMetalMat);
    beam.position.set(0, H - 0.16, bz);
    group.add(beam);
  }

  // Galvanized cylindrical HVAC ducts
  const ductGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.24, depth - 2, 14));
  for (const dx of [-8.8, 0, 8.8]) {
    const duct = new THREE.Mesh(ductGeo, hvacMat);
    duct.rotation.x = Math.PI / 2;
    duct.position.set(dx, H - 0.42, -0.5);
    group.add(duct);
  }

  // Warm oak acoustic slat clouds above Produce & Checkout
  const slatGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.16, 8.4));
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Mesh(slatGeo, oakMat);
    s.position.set(-13.2 + i * 0.42, 3.88, -2.5);
    group.add(s);
  }
  const chkSlatGeo = trackGeo(new THREE.BoxGeometry(11.6, 0.14, 0.08));
  for (let i = 0; i < 7; i++) {
    const s = new THREE.Mesh(chkSlatGeo, oakMat);
    s.position.set(-1.2, 3.82, 5.2 + i * 0.36);
    group.add(s);
  }

  // Suspended architectural linear LED light fixtures (aligned above aisles & front lane)
  const fixtureHousingGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.09, 10.6));
  const fixtureDiffuserGeo = trackGeo(new THREE.BoxGeometry(0.13, 0.02, 10.4));
  const hangerGeo = trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.85, 6));

  for (const lx of [-9.4, -4.3, 0.0, 4.3, 9.4]) {
    const fxGroup = new THREE.Group();
    fxGroup.position.set(lx, 3.72, -1.8);
    const housing = new THREE.Mesh(fixtureHousingGeo, darkMetalMat);
    fxGroup.add(housing);
    const diff = new THREE.Mesh(fixtureDiffuserGeo, ceilingStripMat);
    diff.position.y = -0.05;
    fxGroup.add(diff);

    for (const hz of [-4.2, 0, 4.2]) {
      const hanger = new THREE.Mesh(hangerGeo, darkMetalMat);
      hanger.position.set(0, 0.45, hz);
      fxGroup.add(hanger);
    }
    group.add(fxGroup);
  }

  // Transverse LED strips over checkout and rear chiller walk
  const crossHousingGeo = trackGeo(new THREE.BoxGeometry(18.0, 0.09, 0.18));
  const crossDiffGeo = trackGeo(new THREE.BoxGeometry(17.8, 0.02, 0.13));
  for (const cz of [-9.2, 6.2]) {
    const h = new THREE.Mesh(crossHousingGeo, darkMetalMat);
    h.position.set(0.5, 3.68, cz);
    group.add(h);
    const d = new THREE.Mesh(crossDiffGeo, ceilingStripMat);
    d.position.set(0.5, 3.63, cz);
    group.add(d);
  }

  // ── 5. Exterior Street / Sidewalk / Parking Plaza & Daylight Sky Dome ──
  const exteriorGroup = new THREE.Group();
  exteriorGroup.name = 'exterior_plaza';

  const sidewalkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#c4bfb5', roughness: 0.9 }));
  const sidewalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(56, 0.14, 5.2)), sidewalkMat);
  sidewalk.position.set(0, -0.07, frontZ + 2.7);
  sidewalk.receiveShadow = true;
  exteriorGroup.add(sidewalk);

  const parkingMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: asphaltTex, roughness: 0.92 }));
  const parking = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(80, 42)), parkingMat);
  parking.rotation.x = -Math.PI / 2;
  parking.position.set(0, -0.05, frontZ + 26);
  parking.receiveShadow = true;
  exteriorGroup.add(parking);

  // Parking bay white stripes
  const stripeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#dedbd2', roughness: 0.85 }));
  for (let sx = -18; sx <= 18; sx += 3.0) {
    const stripe = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.14, 4.8)), stripeMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(sx, -0.03, frontZ + 11.5);
    exteriorGroup.add(stripe);
  }

  // Concrete safety bollards along sidewalk edge
  const bollardMat = trackMat(new THREE.MeshStandardMaterial({ color: '#787e85', roughness: 0.65, metalness: 0.25 }));
  const bollardGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.11, 0.92, 12));
  for (const bx of [-5.2, -3.2, 3.2, 5.2, -10.5, 10.5]) {
    const bol = new THREE.Mesh(bollardGeo, bollardMat);
    bol.position.set(bx, 0.46, frontZ + 3.2);
    bol.castShadow = true;
    exteriorGroup.add(bol);
  }

  // Exterior plaza deciduous trees for natural daylight silhouettes outside windows
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#5c4632', roughness: 0.92 }));
  const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: '#476938', roughness: 0.78 }));
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 2.2, 8));
  const crownGeo = trackGeo(new THREE.DodecahedronGeometry(1.45, 1));
  for (const tx of [-12, -5.5, 6.2, 13.5]) {
    const tree = new THREE.Group();
    tree.position.set(tx, 0, frontZ + 8.5 + (Math.abs(tx) > 10 ? 2 : 0));
    const t = new THREE.Mesh(trunkGeo, trunkMat);
    t.position.y = 1.1;
    tree.add(t);
    const c1 = new THREE.Mesh(crownGeo, leafMat);
    c1.position.set(0, 3.1, 0);
    c1.scale.set(1.15, 0.95, 1.0);
    tree.add(c1);
    const c2 = new THREE.Mesh(crownGeo, leafMat);
    c2.position.set(0.75, 2.7, 0.35);
    c2.scale.set(0.7, 0.7, 0.7);
    tree.add(c2);
    exteriorGroup.add(tree);
  }

  // Distant retail strip buildings across the lot so horizon feels grounded
  const bldgColors = ['#cfc8bc', '#a9b3ba', '#d8cfbe', '#b8aca0'];
  bldgColors.forEach((col, i) => {
    const bw = 12 + (i % 2) * 4;
    const bh = 6.5 + (i % 3) * 1.8;
    const bMat = trackMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.88 }));
    const bMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bw, bh, 8)), bMat);
    bMesh.position.set(-22 + i * 15, bh / 2 - 0.1, frontZ + 32);
    exteriorGroup.add(bMesh);
  });

  // Procedural gradient Sky Dome
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color('#5b8dc9') },
        horizonColor: { value: new THREE.Color('#e8dfc9') },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y * 1.5, 0.0, 1.0);
          gl_FragColor = vec4(mix(horizonColor, topColor, pow(h, 0.75)), 1.0);
        }
      `,
    })
  );
  const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(95, 24, 16)), skyMat);
  exteriorGroup.add(skyDome);

  group.add(exteriorGroup);

  return {
    group,
    leftDoor,
    rightDoor,
    ceilingStripMat,
    skyMat,
    exteriorGroup,
    floorMat,
    glassMat,
    dispose: () => {
      texturesToDispose.forEach((t) => t.dispose());
      geosToDispose.forEach((g) => g.dispose());
      matsToDispose.forEach((m) => m.dispose());
    },
  };
}
