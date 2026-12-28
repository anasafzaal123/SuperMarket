import * as THREE from 'three';
import type { ProductSku } from './worldLayout';
import { createProductLabelTexture } from './proceduralTextures';

/**
 * Factory creating recognizable multi-part procedural 3D meshes for every grocery SKU.
 * Every returned Group has its origin pivoted at bottom-center (y = 0) so products sit flush on shelves.
 */
export class ProductModelFactory {
  private readonly anisotropy: number;
  private readonly labelCache = new Map<string, THREE.CanvasTexture>();
  private readonly geoCache = new Map<string, THREE.BufferGeometry>();
  private readonly matCache = new Map<string, THREE.Material>();

  constructor(anisotropy: number) {
    this.anisotropy = anisotropy;
  }

  private getLabel(sku: ProductSku): THREE.CanvasTexture {
    let tex = this.labelCache.get(sku.id);
    if (!tex) {
      tex = createProductLabelTexture(sku, this.anisotropy);
      this.labelCache.set(sku.id, tex);
    }
    return tex;
  }

  private getMat(key: string, create: () => THREE.Material): THREE.Material {
    let m = this.matCache.get(key);
    if (!m) {
      m = create();
      this.matCache.set(key, m);
    }
    return m;
  }

  private getGeo(key: string, create: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let g = this.geoCache.get(key);
    if (!g) {
      g = create();
      this.geoCache.set(key, g);
    }
    return g;
  }

  createProduct(sku: ProductSku): THREE.Group {
    const group = new THREE.Group();
    group.name = `product_${sku.id}`;
    group.userData = { skuId: sku.id, interactive: 'product' };

    const labelTex = this.getLabel(sku);

    switch (sku.shape) {
      case 'box_tall':
      case 'box_wide':
      case 'pizza':
      case 'coffee':
        this.buildCartonBox(group, sku, labelTex);
        break;
      case 'carton':
        this.buildGableCarton(group, sku, labelTex);
        break;
      case 'jug':
        this.buildMilkJug(group, sku, labelTex);
        break;
      case 'detergent':
        this.buildDetergentJug(group, sku, labelTex);
        break;
      case 'can':
        this.buildMetalCan(group, sku, labelTex);
        break;
      case 'bottle':
        this.buildBottle(group, sku, labelTex);
        break;
      case 'jar':
        this.buildSauceJar(group, sku, labelTex);
        break;
      case 'chipbag':
        this.buildChipBag(group, sku, labelTex);
        break;
      case 'icecream':
        this.buildIceCreamTub(group, sku, labelTex);
        break;
      case 'apple':
        this.buildApple(group, sku);
        break;
      case 'orange':
        this.buildOrange(group, sku);
        break;
      case 'banana':
        this.buildBananaBunch(group, sku);
        break;
      case 'watermelon':
        this.buildWatermelon(group, sku);
        break;
      case 'lettuce':
        this.buildLettuce(group, sku);
        break;
      case 'baguette':
        this.buildBaguette(group, sku);
        break;
      case 'croissant':
        this.buildCroissant(group, sku);
        break;
      default:
        this.buildCartonBox(group, sku, labelTex);
    }

    return group;
  }

  private buildCartonBox(group: THREE.Group, sku: ProductSku, labelTex: THREE.CanvasTexture): void {
    const geo = this.getGeo(`box_${sku.id}`, () => new THREE.BoxGeometry(sku.width, sku.height, sku.depth));
    const sideMat = this.getMat(`box_side_${sku.id}`, () =>
      new THREE.MeshStandardMaterial({
        color: sku.primaryColor,
        roughness: sku.shape === 'coffee' ? 0.55 : 0.68,
        metalness: sku.shape === 'coffee' ? 0.12 : 0.0,
      })
    );
    const faceMat = this.getMat(`box_face_${sku.id}`, () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: labelTex,
        roughness: 0.52,
        metalness: 0.02,
      })
    );
    const materials =
      sku.shape === 'pizza'
        ? [sideMat, sideMat, faceMat, sideMat, sideMat, sideMat]
        : [sideMat, sideMat, sideMat, sideMat, faceMat, faceMat];
    const mesh = new THREE.Mesh(geo, materials);
    mesh.position.y = sku.height / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Subtle folded top flap lip for coffee bag / cereal carton silhouette
    if (sku.shape === 'coffee') {
      const crimpGeo = this.getGeo('coffee_crimp', () => new THREE.BoxGeometry(0.114, 0.022, 0.014));
      const crimp = new THREE.Mesh(crimpGeo, sideMat);
      crimp.position.y = sku.height + 0.008;
      group.add(crimp);
    }
  }

  private buildGableCarton(group: THREE.Group, sku: ProductSku, labelTex: THREE.CanvasTexture): void {
    const bodyH = sku.height * 0.78;
    const bodyGeo = this.getGeo(`gbody_${sku.id}`, () => new THREE.BoxGeometry(sku.width, bodyH, sku.depth));
    const faceMat = this.getMat(`gface_${sku.id}`, () =>
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: labelTex, roughness: 0.42, metalness: 0.0 })
    );
    const sideMat = this.getMat(`gside_${sku.id}`, () =>
      new THREE.MeshStandardMaterial({ color: sku.primaryColor, roughness: 0.48, metalness: 0.0 })
    );
    const body = new THREE.Mesh(bodyGeo, [faceMat, sideMat, sideMat, sideMat, faceMat, faceMat]);
    body.position.y = bodyH / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Gable roof wedge
    const roofGeo = this.getGeo(`groof_${sku.id}`, () => {
      const shape = new THREE.Shape();
      shape.moveTo(-sku.depth / 2, 0);
      shape.lineTo(sku.depth / 2, 0);
      shape.lineTo(0, sku.height * 0.2);
      shape.closePath();
      const g = new THREE.ExtrudeGeometry(shape, { depth: sku.width, bevelEnabled: false });
      g.center();
      g.rotateY(Math.PI / 2);
      return g;
    });
    const roof = new THREE.Mesh(roofGeo, sideMat);
    roof.position.y = bodyH + sku.height * 0.095;
    group.add(roof);

    // Sealed top ridge
    const ridgeGeo = this.getGeo(`gridge_${sku.id}`, () => new THREE.BoxGeometry(sku.width, 0.022, 0.014));
    const ridge = new THREE.Mesh(ridgeGeo, sideMat);
    ridge.position.y = sku.height - 0.008;
    group.add(ridge);

    // Screw cap spout
    const capMat = this.getMat(`gcap_${sku.id}`, () =>
      new THREE.MeshStandardMaterial({ color: sku.accentColor, roughness: 0.32, metalness: 0.05 })
    );
    const capGeo = this.getGeo('carton_cap', () => new THREE.CylinderGeometry(0.018, 0.019, 0.018, 12));
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.set(sku.width * 0.14, bodyH + 0.03, sku.depth * 0.22);
    cap.rotation.x = 0.55;
    group.add(cap);
  }

  private buildMilkJug(group: THREE.Group, sku: ProductSku, labelTex: THREE.CanvasTexture): void {
    const plasticMat = this.getMat(`jug_plastic_${sku.id}`, () =>
      new THREE.MeshPhysicalMaterial({
        color: '#f2f1ea',
        roughness: 0.36,
        metalness: 0.0,
        clearcoat: 0.35,
      })
    );
    const capMat = this.getMat(`jug_cap_${sku.id}`, () =>
      new THREE.MeshStandardMaterial({ color: sku.secondaryColor, roughness: 0.34, metalness: 0.05 })
    );
    const labelMat = this.getMat(`jug_lbl_${sku.id}`, () =>
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: labelTex, roughness: 0.45 })
    );

    // Main lower jug body
    const bodyGeo = this.getGeo('jug_body', () => new THREE.BoxGeometry(0.145, 0.18, 0.145));
    const body = new THREE.Mesh(bodyGeo, [plasticMat, plasticMat, plasticMat, plasticMat, labelMat, plasticMat]);
    body.position.y = 0.09;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Tapered shoulder
    const shoulderGeo = this.getGeo('jug_shoulder', () => new THREE.CylinderGeometry(0.042, 0.095, 0.065, 8));
    const shoulder = new THREE.Mesh(shoulderGeo, plasticMat);
    shoulder.position.y = 0.21;
    shoulder.rotation.y = Math.PI / 8;
    group.add(shoulder);

    // Neck + cap
    const capGeo = this.getGeo('jug_cap', () => new THREE.CylinderGeometry(0.024, 0.024, 0.026, 12));
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = 0.255;
    group.add(cap);

    // Molded side handle curve
    const handleGeo = this.getGeo('jug_handle', () => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.068, 0.12, 0),
        new THREE.Vector3(0.098, 0.145, 0),
        new THREE.Vector3(0.092, 0.20, 0),
        new THREE.Vector3(0.045, 0.215, 0),
      ]);
      return new THREE.TubeGeometry(curve, 8, 0.012, 6, false);
    });
    const handle = new THREE.Mesh(handleGeo, plasticMat);
    group.add(handle);
  }

  private buildDetergentJug(group: THREE.Group, sku: ProductSku, labelTex: THREE.CanvasTexture): void {
    const plasticMat = this.getMat(`det_body_${sku.id}`, () =>
      new THREE.MeshPhysicalMaterial({
        color: sku.primaryColor,
        roughness: 0.28,
        metalness: 0.0,
        clearcoat: 0.55,
      })
    );
    const capMat = this.getMat(`det_cap_${sku.id}`, () =>
      new THREE.MeshStandardMaterial({ color: sku.accentColor, roughness: 0.25 })
    );
    const labelMat = this.getMat(`det_lbl_${sku.id}`, () =>
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: labelTex, roughness: 0.35 })
    );

    const bodyGeo = this.getGeo('det_main', () => {
      const shape = new THREE.Shape();
      shape.moveTo(-0.075, 0);
      shape.lineTo(0.075, 0);
      shape.lineTo(0.082, 0.18);
      shape.lineTo(0.04, 0.24);
      shape.lineTo(-0.062, 0.24);
      shape.lineTo(-0.082, 0.18);
      shape.closePath();
      const g = new THREE.ExtrudeGeometry(shape, {
        depth: 0.09,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.01,
        bevelSegments: 2,
      });
      g.center();
      return g;
    });
    const body = new THREE.Mesh(bodyGeo, plasticMat);
    body.position.y = 0.13;
    body.castShadow = true;
    group.add(body);

    // Front sticker label panel
    const lblGeo = this.getGeo('det_lbl_plane', () => new THREE.PlaneGeometry(0.12, 0.16));
    const lblFront = new THREE.Mesh(lblGeo, labelMat);
    lblFront.position.set(0, 0.125, 0.058);
    group.add(lblFront);
    const lblBack = new THREE.Mesh(lblGeo, labelMat);
    lblBack.position.set(0, 0.125, -0.058);
    lblBack.rotation.y = Math.PI;
    group.add(lblBack);

    // Pour spout cap
    const capGeo = this.getGeo('det_cap_geo', () => new THREE.CylinderGeometry(0.025, 0.028, 0.05, 14));
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.set(-0.025, 0.268, 0);
    group.add(cap);

    // Sculpted handle arch
    const handleGeo = this.getGeo('det_handle', () => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.06, 0.10, 0),
        new THREE.Vector3(0.095, 0.14, 0),
        new THREE.Vector3(0.092, 0.20, 0),
        new THREE.Vector3(0.042, 0.225, 0),
      ]);
      return new THREE.TubeGeometry(curve, 8, 0.015, 7, false);
    });
    const handle = new THREE.Mesh(handleGeo, plasticMat);
    group.add(handle);
  }

  private buildMetalCan(group: THREE.Group, sku: ProductSku, labelTex: THREE.CanvasTexture): void {
    const r = sku.width / 2;
    const h = sku.height;

    const metalMat = this.getMat('can_metal', () =>
      new THREE.MeshStandardMaterial({ color: '#d6d9de', roughness: 0.22, metalness: 0.92 })
    );
    const labelMat = this.getMat(`can_lbl_${sku.id}`, () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: labelTex,
        roughness: sku.id === 'soda_cola' ? 0.26 : 0.48,
        metalness: sku.id === 'soda_cola' ? 0.45 : 0.05,
      })
    );

    const bodyGeo = this.getGeo(`can_body_${sku.id}`, () => new THREE.CylinderGeometry(r, r, h * 0.92, 16));
    const body = new THREE.Mesh(bodyGeo, [labelMat, metalMat, metalMat]);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Crimped metallic rims top & bottom
    const rimGeo = this.getGeo(`can_rim_${sku.id}`, () => new THREE.TorusGeometry(r * 0.99, 0.0035, 6, 16));
    const rimTop = new THREE.Mesh(rimGeo, metalMat);
    rimTop.rotation.x = Math.PI / 2;
    rimTop.position.y = h - 0.004;
    group.add(rimTop);

    const rimBot = new THREE.Mesh(rimGeo, metalMat);
    rimBot.rotation.x = Math.PI / 2;
    rimBot.position.y = 0.004;
    group.add(rimBot);
  }

  private buildBottle(group: THREE.Group, sku: ProductSku, labelTex: THREE.CanvasTexture): void {
    const isWater = sku.id === 'spring_water';
    const r = sku.width / 2;
    const h = sku.height;

    const glassMat = this.getMat(`bottle_glass_${sku.id}`, () =>
      new THREE.MeshPhysicalMaterial({
        color: sku.primaryColor,
        roughness: isWater ? 0.08 : 0.14,
        metalness: 0.0,
        transparent: true,
        opacity: isWater ? 0.62 : 0.9,
        clearcoat: 1.0,
      })
    );
    const labelMat = this.getMat(`bottle_lbl_${sku.id}`, () =>
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: labelTex, roughness: 0.44 })
    );
    const capMat = this.getMat(`bottle_cap_${sku.id}`, () =>
      new THREE.MeshStandardMaterial({ color: sku.secondaryColor, roughness: 0.35 })
    );

    // Lathe realistic bottle profile
    const bottleGeo = this.getGeo(`bottle_lathe_${sku.id}`, () => {
      const pts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(r * 0.92, 0),
        new THREE.Vector2(r, 0.015),
        new THREE.Vector2(r, h * 0.56),
        new THREE.Vector2(r * 0.72, h * 0.7),
        new THREE.Vector2(r * 0.34, h * 0.8),
        new THREE.Vector2(r * 0.32, h * 0.94),
        new THREE.Vector2(0, h * 0.94),
      ];
      return new THREE.LatheGeometry(pts, 14);
    });
    const bottle = new THREE.Mesh(bottleGeo, glassMat);
    bottle.castShadow = true;
    bottle.receiveShadow = true;
    group.add(bottle);

    // Printed wrap-around label sleeve
    const lblGeo = this.getGeo(`bottle_sleeve_${sku.id}`, () =>
      new THREE.CylinderGeometry(r * 1.02, r * 1.02, h * 0.38, 14, 1, true)
    );
    const lbl = new THREE.Mesh(lblGeo, labelMat);
    lbl.position.y = h * 0.31;
    group.add(lbl);

    // Screw cap
    const capGeo = this.getGeo(`bottle_capgeo_${sku.id}`, () =>
      new THREE.CylinderGeometry(r * 0.37, r * 0.37, h * 0.08, 12)
    );
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = h * 0.96;
    group.add(cap);
  }

  private buildSauceJar(group: THREE.Group, sku: ProductSku, labelTex: THREE.CanvasTexture): void {
    const r = sku.width / 2;
    const h = sku.height;

    const jarMat = this.getMat(`jar_sauce_${sku.id}`, () =>
      new THREE.MeshPhysicalMaterial({
        color: sku.primaryColor,
        roughness: 0.12,
        clearcoat: 1.0,
      })
    );
    const lidMat = this.getMat(`jar_lid_${sku.id}`, () =>
      new THREE.MeshStandardMaterial({ color: sku.accentColor, roughness: 0.28, metalness: 0.82 })
    );
    const lblMat = this.getMat(`jar_lbl_${sku.id}`, () =>
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: labelTex, roughness: 0.55 })
    );

    const jarGeo = this.getGeo(`jar_lathe_${sku.id}`, () => {
      const pts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(r * 0.92, 0),
        new THREE.Vector2(r, 0.015),
        new THREE.Vector2(r, h * 0.68),
        new THREE.Vector2(r * 0.78, h * 0.84),
        new THREE.Vector2(r * 0.78, h * 0.92),
        new THREE.Vector2(0, h * 0.92),
      ];
      return new THREE.LatheGeometry(pts, 14);
    });
    const jar = new THREE.Mesh(jarGeo, jarMat);
    jar.castShadow = true;
    group.add(jar);

    const lblGeo = this.getGeo(`jar_sleeve_${sku.id}`, () =>
      new THREE.CylinderGeometry(r * 1.015, r * 1.015, h * 0.45, 14, 1, true)
    );
    const lbl = new THREE.Mesh(lblGeo, lblMat);
    lbl.position.y = h * 0.36;
    group.add(lbl);

    const lidGeo = this.getGeo(`jar_lidgeo_${sku.id}`, () =>
      new THREE.CylinderGeometry(r * 0.83, r * 0.83, 0.022, 16)
    );
    const lid = new THREE.Mesh(lidGeo, lidMat);
    lid.position.y = h * 0.94;
    group.add(lid);
  }

  private buildChipBag(group: THREE.Group, sku: ProductSku, labelTex: THREE.CanvasTexture): void {
    // Custom pillow-shaped pouch with pinched top and bottom seals!
    const geo = this.getGeo(`chipbag_${sku.id}`, () => {
      const g = new THREE.BoxGeometry(sku.width, sku.height, sku.depth, 6, 10, 2);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const ny = y / (sku.height / 2); // -1 to 1
        const nx = x / (sku.width / 2); // -1 to 1
        // Puff out in center, pinch flat along top and bottom seals
        const puffY = Math.max(0.06, Math.cos(ny * Math.PI * 0.49));
        const puffX = 0.82 + 0.18 * Math.cos(nx * Math.PI * 0.45);
        const newZ = z * puffY * puffX;
        const flareX = x * (1.0 + 0.04 * (1 - Math.abs(ny)));
        pos.setXYZ(i, flareX, y, newZ);
      }
      g.computeVertexNormals();
      return g;
    });

    const bagMat = this.getMat(`chipbag_mat_${sku.id}`, () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: labelTex,
        roughness: 0.34,
        metalness: 0.28,
        clearcoat: 0.35,
      })
    );
    const edgeMat = this.getMat(`chipbag_edge_${sku.id}`, () =>
      new THREE.MeshStandardMaterial({ color: sku.primaryColor, roughness: 0.35, metalness: 0.3 })
    );

    const mesh = new THREE.Mesh(geo, [edgeMat, edgeMat, edgeMat, edgeMat, bagMat, bagMat]);
    mesh.position.y = sku.height / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  private buildIceCreamTub(group: THREE.Group, sku: ProductSku, labelTex: THREE.CanvasTexture): void {
    const tubMat = this.getMat(`ice_tub_${sku.id}`, () =>
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: labelTex, roughness: 0.42 })
    );
    const lidMat = this.getMat(`ice_lid_${sku.id}`, () =>
      new THREE.MeshStandardMaterial({ color: sku.secondaryColor, roughness: 0.3 })
    );
    const tubGeo = this.getGeo('ice_tub_geo', () => new THREE.CylinderGeometry(0.062, 0.048, 0.11, 14));
    const tub = new THREE.Mesh(tubGeo, [tubMat, lidMat, lidMat]);
    tub.position.y = 0.055;
    tub.castShadow = true;
    group.add(tub);

    const lidGeo = this.getGeo('ice_lid_geo', () => new THREE.CylinderGeometry(0.066, 0.066, 0.018, 14));
    const lid = new THREE.Mesh(lidGeo, lidMat);
    lid.position.y = 0.114;
    group.add(lid);
  }

  private buildApple(group: THREE.Group, sku: ProductSku): void {
    const mat = this.getMat(`apple_mat_${sku.id}`, () =>
      new THREE.MeshPhysicalMaterial({ color: sku.primaryColor, roughness: 0.32, clearcoat: 0.4 })
    );
    const stemMat = this.getMat('stem_mat', () =>
      new THREE.MeshStandardMaterial({ color: '#4d3a24', roughness: 0.85 })
    );
    const geo = this.getGeo('apple_geo', () => {
      const g = new THREE.SphereGeometry(0.046, 12, 10);
      g.scale(1.0, 0.92, 1.0);
      return g;
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.042;
    mesh.castShadow = true;
    group.add(mesh);

    const stemGeo = this.getGeo('apple_stem', () => new THREE.CylinderGeometry(0.003, 0.004, 0.02, 6));
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.y = 0.085;
    stem.rotation.z = 0.25;
    group.add(stem);
  }

  private buildOrange(group: THREE.Group, sku: ProductSku): void {
    const mat = this.getMat(`orange_mat_${sku.id}`, () =>
      new THREE.MeshStandardMaterial({ color: sku.primaryColor, roughness: 0.58, metalness: 0.0 })
    );
    const geo = this.getGeo('orange_geo', () => new THREE.SphereGeometry(0.048, 12, 10));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.048;
    mesh.castShadow = true;
    group.add(mesh);
  }

  private buildBananaBunch(group: THREE.Group, sku: ProductSku): void {
    const mat = this.getMat(`banana_mat_${sku.id}`, () =>
      new THREE.MeshStandardMaterial({ color: sku.primaryColor, roughness: 0.55 })
    );
    const geo = this.getGeo('banana_geo', () => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.08, 0.03, 0),
        new THREE.Vector3(-0.02, 0.06, 0),
        new THREE.Vector3(0.04, 0.048, 0),
        new THREE.Vector3(0.085, 0.015, 0),
      ]);
      return new THREE.TubeGeometry(curve, 10, 0.016, 7, false);
    });
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(geo, mat);
      b.position.set(0, 0.022 + i * 0.004, (i - 1.5) * 0.028);
      b.rotation.z = (i - 1.5) * 0.07;
      b.castShadow = true;
      group.add(b);
    }
  }

  private buildWatermelon(group: THREE.Group, sku: ProductSku): void {
    const mat = this.getMat('watermelon_mat', () =>
      new THREE.MeshStandardMaterial({ color: sku.primaryColor, roughness: 0.44 })
    );
    const stripeMat = this.getMat('watermelon_stripe', () =>
      new THREE.MeshStandardMaterial({ color: sku.accentColor, roughness: 0.48 })
    );
    const geo = this.getGeo('watermelon_geo', () => {
      const g = new THREE.SphereGeometry(0.115, 16, 12);
      g.scale(1.22, 0.92, 0.98);
      return g;
    });
    const body = new THREE.Mesh(geo, mat);
    body.position.y = 0.105;
    body.castShadow = true;
    group.add(body);

    const bandGeo = this.getGeo('watermelon_band', () => new THREE.TorusGeometry(0.113, 0.006, 5, 16));
    for (let i = -1; i <= 1; i++) {
      const band = new THREE.Mesh(bandGeo, stripeMat);
      band.rotation.y = i * 0.55;
      band.scale.set(1.2, 0.92, 1.0);
      band.position.y = 0.105;
      group.add(band);
    }
  }

  private buildLettuce(group: THREE.Group, sku: ProductSku): void {
    const mat = this.getMat('lettuce_mat', () =>
      new THREE.MeshStandardMaterial({ color: sku.primaryColor, roughness: 0.72 })
    );
    const coreMat = this.getMat('lettuce_core', () =>
      new THREE.MeshStandardMaterial({ color: sku.secondaryColor, roughness: 0.65 })
    );
    const coreGeo = this.getGeo('lettuce_core_geo', () => new THREE.DodecahedronGeometry(0.058, 1));
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.y = 0.055;
    group.add(core);

    const leafGeo = this.getGeo('lettuce_leaf', () => {
      const g = new THREE.SphereGeometry(0.045, 7, 6);
      g.scale(1.1, 0.48, 0.85);
      return g;
    });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const leaf = new THREE.Mesh(leafGeo, mat);
      leaf.position.set(Math.cos(ang) * 0.045, 0.048, Math.sin(ang) * 0.045);
      leaf.rotation.set(0.35, -ang, 0.25);
      group.add(leaf);
    }
  }

  private buildBaguette(group: THREE.Group, sku: ProductSku): void {
    const mat = this.getMat('baguette_mat', () =>
      new THREE.MeshStandardMaterial({ color: sku.primaryColor, roughness: 0.82 })
    );
    const scoreMat = this.getMat('baguette_score', () =>
      new THREE.MeshStandardMaterial({ color: sku.secondaryColor, roughness: 0.85 })
    );
    const geo = this.getGeo('baguette_geo', () => new THREE.CapsuleGeometry(0.036, 0.34, 6, 12));
    const bread = new THREE.Mesh(geo, mat);
    bread.rotation.z = Math.PI / 2;
    bread.scale.set(1.0, 1.0, 1.25);
    bread.position.y = 0.036;
    bread.castShadow = true;
    group.add(bread);

    const slashGeo = this.getGeo('baguette_slash', () => new THREE.BoxGeometry(0.045, 0.008, 0.014));
    for (let i = -2; i <= 2; i++) {
      const s = new THREE.Mesh(slashGeo, scoreMat);
      s.position.set(i * 0.068, 0.071, 0);
      s.rotation.y = 0.55;
      group.add(s);
    }
  }

  private buildCroissant(group: THREE.Group, sku: ProductSku): void {
    const mat = this.getMat('croissant_mat', () =>
      new THREE.MeshStandardMaterial({ color: sku.primaryColor, roughness: 0.68 })
    );
    const geo = this.getGeo('croissant_geo', () => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.06, 0.014, 0.02),
        new THREE.Vector3(-0.03, 0.032, -0.015),
        new THREE.Vector3(0, 0.038, -0.024),
        new THREE.Vector3(0.03, 0.032, -0.015),
        new THREE.Vector3(0.06, 0.014, 0.02),
      ]);
      return new THREE.TubeGeometry(curve, 12, 0.022, 8, false);
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    group.add(mesh);
  }

  dispose(): void {
    this.labelCache.forEach((t) => t.dispose());
    this.geoCache.forEach((g) => g.dispose());
    this.matCache.forEach((m) => m.dispose());
    this.labelCache.clear();
    this.geoCache.clear();
    this.matCache.clear();
  }
}
