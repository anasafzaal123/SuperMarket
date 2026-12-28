import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  DEFAULT_GRAPHICS_SETTINGS,
  QUALITY_PRESETS,
  TIME_OF_DAY_CONFIGS,
  detectRecommendedQuality,
  type GraphicsSettings,
} from './graphicsSettings';
import {
  PLAYER_CONFIG,
  SKU_BY_ID,
  buildStaticColliders,
  resolveCircleCollisions,
} from './worldLayout';
import {
  buildDayReportAndAdvance,
  calculateNetProfit,
  createCustomerOrder,
  createInitialInventory,
  createInitialStats,
  evaluateChangeGiven,
  finalizeSale,
  getLowStockCount,
  loadGameProgress,
  purchaseUpgrade,
  restockAllLow,
  restockProduct,
  saveGameProgress,
  updateSellingPrice,
  type ActiveCustomerOrder,
  type DaySummaryReport,
  type InventoryItem,
  type PaymentMethod,
  type ShopStats,
  type UpgradeId,
} from './shopEconomy';
import { ProductModelFactory } from './productModels';
import { buildStoreArchitecture } from './storeArchitecture';
import { buildStoreFixtures, type InteractiveTarget } from './storeFixtures';
import { buildCustomerNPCs } from './customerNPC';
import { SoundEngine } from './soundEngine';

export type GameState = 'title' | 'playing' | 'paused' | 'register' | 'manager' | 'dayreport';

export interface HoverPrompt {
  kind: 'product' | 'checkout';
  title: string;
  subtitle: string;
  action: string;
}

export interface HudSnapshot {
  state: GameState;
  stats: ShopStats;
  netProfit: number;
  lowStockCount: number;
  inventory: Record<string, InventoryItem>;
  activeOrder: ActiveCustomerOrder | null;
  queueCount: number;
  dayReport: DaySummaryReport | null;
  hover: HoverPrompt | null;
  toast: string | null;
  aisleHint: string;
  autoQualityNote: string | null;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onSettingsAutoDetected?: (settings: GraphicsSettings) => void;
}

function probeWebGLRenderer(): { gpuString: string; isSoftwareGl: boolean } {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return { gpuString: 'software', isSoftwareGl: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpuString = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuString);
    return { gpuString, isSoftwareGl };
  } catch {
    return { gpuString: 'software', isSoftwareGl: true };
  }
}

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _ndcCenter = new THREE.Vector2(0, 0);
const _projScreenMatrix = new THREE.Matrix4();
const _frustum = new THREE.Frustum();

export class SupermarketEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly pmremGenerator: THREE.PMREMGenerator;
  private readonly envRT: THREE.WebGLRenderTarget;

  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly fillLights: THREE.PointLight[] = [];

  private readonly productFactory: ProductModelFactory;
  private readonly architecture: ReturnType<typeof buildStoreArchitecture>;
  private readonly fixtures: ReturnType<typeof buildStoreFixtures>;
  private readonly customers: ReturnType<typeof buildCustomerNPCs>;
  private readonly sound = new SoundEngine();

  private readonly colliders = buildStaticColliders();
  private readonly raycaster = new THREE.Raycaster();
  private readonly interactableObjects: THREE.Object3D[] = [];
  private readonly targetByUuid = new Map<string, InteractiveTarget>();

  private settings: GraphicsSettings;
  private autoQualityNote: string | null = null;
  private gameState: GameState = 'title';

  // Authoritative shopkeeper economy state (100% independent from rendering/frustum culling!)
  private stats: ShopStats;
  private inventory: Record<string, InventoryItem>;
  private activeOrder: ActiveCustomerOrder | null = null;
  private queueCount = 0;
  private dayReport: DaySummaryReport | null = null;

  private hoverTarget: InteractiveTarget | null = null;
  private toastText: string | null = null;
  private toastTimer = 0;

  // Player kinematic state (start near Checkout Lane 1 facing customer & sunlit aisles!)
  private playerX = -3.95;
  private playerZ = 7.45;
  private yaw = 0.62;
  private pitch = -0.05;
  private currentEyeY: number = PLAYER_CONFIG.eyeHeight;
  private walkBobPhase = 0;
  private strideAccum = 0;

  // Doors animation state
  private doorOpenAmount = 0;
  private doorWasOpen = false;
  private tourTime = 0;

  // Input state (PC keyboard/mouse + mobile touch virtual pad)
  private readonly keys = new Set<string>();
  private virtualMoveX = 0;
  private virtualMoveZ = 0;
  private pointerLocked = false;
  private isDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private activeTouchId: number | null = null;
  private lastTouchX = 0;
  private lastTouchY = 0;
  private raycastTimer = 0;
  private hudThrottleTimer = 0;
  private cullTimer = 0;
  private lastHudKey = '';
  private visualStockDirty = true;

  // Loop management
  private frameId = 0;
  private isTimeoutId = false;
  private lastTime = 0;
  private disposed = false;
  private readonly resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: EngineCallbacks, autostart = false) {
    this.container = container;
    this.callbacks = callbacks;

    const probe = probeWebGLRenderer();
    this.isSoftwareGl = probe.isSoftwareGl;
    const rec = detectRecommendedQuality(probe.gpuString);
    this.settings = {
      ...DEFAULT_GRAPHICS_SETTINGS,
      quality: rec.quality,
    };
    this.autoQualityNote = rec.quality === 'low' ? `Auto: LOW (${rec.reason})` : null;
    this.callbacks.onSettingsAutoDetected?.(this.settings);

    // Load saved progress if available
    const saved = loadGameProgress();
    this.stats = saved ? saved.stats : createInitialStats();
    this.inventory = saved ? saved.inventory : createInitialInventory();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.quality !== 'low',
      powerPreference: this.settings.quality === 'low' ? 'low-power' : 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, QUALITY_PRESETS[this.settings.quality].pixelRatioCap)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && QUALITY_PRESETS[this.settings.quality].shadowsEnabled;

    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'supermarket-canvas');
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#ded9cf');
    this.scene.fog = new THREE.FogExp2(0xded9cf, 0.0042);

    this.camera = new THREE.PerspectiveCamera(this.settings.fov, width / height, 0.1, 110);
    this.camera.position.set(this.playerX, PLAYER_CONFIG.eyeHeight, this.playerZ);

    // Zero-dependency PMREM studio environment reflection map (single bake at boot)
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRT = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;

    // Lightweight physically calibrated lighting rig (1 shadow caster max!)
    this.hemiLight = new THREE.HemisphereLight(0xaec9ec, 0x9c9282, 0.56);
    this.hemiLight.position.set(0, 18, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffebd0, 1.65);
    this.sunLight.position.set(-14, 15, 34);
    this.sunLight.castShadow = !this.isSoftwareGl && QUALITY_PRESETS[this.settings.quality].shadowsEnabled;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 64;
    const d = 17;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    // Compact interior fill pool (3 lights for low-end GPU performance)
    const ceilingLightCoords: Array<[number, number, number, number]> = [
      [-6.5, 3.45, -1.5, 0xfff3de],
      [4.5, 3.45, -1.5, 0xfff7eb],
      [-2.0, 3.45, 5.8, 0xfff1db],
    ];
    for (const [lx, ly, lz, color] of ceilingLightCoords) {
      const pl = new THREE.PointLight(color, 6.2, 22, 1.5);
      pl.position.set(lx, ly, lz);
      this.scene.add(pl);
      this.fillLights.push(pl);
    }

    const anisotropy = this.isSoftwareGl
      ? 1
      : Math.min(QUALITY_PRESETS[this.settings.quality].anisotropyCap, this.renderer.capabilities.getMaxAnisotropy());

    this.productFactory = new ProductModelFactory(anisotropy);
    this.architecture = buildStoreArchitecture(anisotropy, this.isSoftwareGl);
    this.scene.add(this.architecture.group);

    this.fixtures = buildStoreFixtures(this.productFactory, anisotropy, this.isSoftwareGl);
    this.scene.add(this.fixtures.group);

    for (const t of this.fixtures.interactables) {
      this.interactableObjects.push(t.object);
      t.object.traverse((child) => {
        this.targetByUuid.set(child.uuid, t);
      });
    }

    // Buying customer AI connected directly to authoritative inventory & checkout queue
    this.customers = buildCustomerNPCs({
      getInventory: () => this.inventory,
      consumeStock: (skuId) => {
        const item = this.inventory[skuId];
        if (!item || item.stock <= 0) return false;
        this.inventory[skuId] = { ...item, stock: item.stock - 1 };
        this.visualStockDirty = true;
        return true;
      },
      hasLoyalty: () => this.stats.unlockedUpgrades.includes('loyalty_sign'),
      hasFastScanner: () => this.stats.unlockedUpgrades.includes('checkout_belt'),
      hasExpansion: () => this.stats.unlockedUpgrades.includes('store_expansion'),
      onCustomerArrivedAtCheckout: (custId, custName, pickedSkuIds, paymentMethod, seed) => {
        if (this.activeOrder) return;
        const order = createCustomerOrder(custId, custName, pickedSkuIds, this.inventory, paymentMethod, seed);
        this.activeOrder = order;
        this.fixtures.updateBeltItems(order.items.map((it) => it.skuId));
        this.fixtures.updatePosDisplay([], 0);
        if (this.gameState === 'playing') {
          this.sound.playPickup();
          this.showToast(`${custName} ready at Checkout Lane 1 (${order.items.length} items)`);
        }
        this.emitHud(true);
      },
      onCustomerLeftAngry: (custId) => {
        if (this.activeOrder?.customerId === custId) {
          this.activeOrder = null;
          this.fixtures.updateBeltItems([]);
        }
        this.stats = {
          ...this.stats,
          customersLost: this.stats.customersLost + 1,
          reputation: Math.max(5, this.stats.reputation - 5),
        };
        this.showToast('Customer left — checkout took too long!');
        if (this.gameState === 'register') {
          this.setGameState('playing');
        }
        saveGameProgress(this.stats, this.inventory);
        this.emitHud(true);
      },
    });
    this.scene.add(this.customers.group);

    this.fixtures.updateShelfVisualStock(this.inventory);
    this.applySettings(this.settings);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.setGameState(autostart ? 'playing' : 'title', true);
    this.lastTime = performance.now();
    this.tick();
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    dom.addEventListener('touchstart', this.onTouchStart, { passive: true });
    dom.addEventListener('touchmove', this.onTouchMove, { passive: false });
    dom.addEventListener('touchend', this.onTouchEnd);
    dom.addEventListener('touchcancel', this.onTouchEnd);
    dom.addEventListener('webglcontextlost', this.onContextLost);
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private onWindowBlur = (): void => {
    this.keys.clear();
    this.isDragging = false;
    this.virtualMoveX = 0;
    this.virtualMoveZ = 0;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.keys.clear();
      this.isDragging = false;
      this.virtualMoveX = 0;
      this.virtualMoveZ = 0;
    }
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.gameState !== 'playing') return;
    this.sound.unlock();
    this.isDragging = true;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.gameState !== 'playing') return;
    const sens = 0.0024;
    if (this.pointerLocked) {
      this.lookByDelta(-e.movementX * sens, -e.movementY * sens);
    } else if (this.isDragging) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.lookByDelta(-dx * sens * 1.35, -dy * sens * 1.35);
    }
  };

  private onMouseUp = (): void => {
    this.isDragging = false;
  };

  private onTouchStart = (e: TouchEvent): void => {
    if (this.gameState !== 'playing' || this.activeTouchId !== null || e.changedTouches.length === 0) return;
    this.sound.unlock();
    const t = e.changedTouches[0];
    this.activeTouchId = t.identifier;
    this.lastTouchX = t.clientX;
    this.lastTouchY = t.clientY;
  };

  private onTouchMove = (e: TouchEvent): void => {
    if (this.gameState !== 'playing' || this.activeTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.activeTouchId) {
        e.preventDefault();
        const dx = t.clientX - this.lastTouchX;
        const dy = t.clientY - this.lastTouchY;
        this.lastTouchX = t.clientX;
        this.lastTouchY = t.clientY;
        this.lookByDelta(-dx * 0.0042, -dy * 0.0042);
        break;
      }
    }
  };

  private onTouchEnd = (e: TouchEvent): void => {
    if (this.activeTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.activeTouchId) {
        this.activeTouchId = null;
        break;
      }
    }
  };

  public lookByDelta(dYaw: number, dPitch: number): void {
    this.yaw += dYaw;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dPitch, -1.1, 1.1);
  }

  public setVirtualMove(x: number, z: number): void {
    this.virtualMoveX = Math.max(-1, Math.min(1, x));
    this.virtualMoveZ = Math.max(-1, Math.min(1, z));
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (
      e.code === 'Space' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'Tab'
    ) {
      if (this.gameState !== 'title') e.preventDefault();
    }

    if (this.gameState === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') this.startStore();
      return;
    }

    if (e.code === 'KeyM' && !e.repeat) {
      this.toggleMute();
      return;
    }

    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (!e.repeat) {
        if (this.gameState === 'playing') this.setGameState('paused');
        else if (this.gameState === 'paused' || this.gameState === 'register' || this.gameState === 'manager') {
          this.setGameState('playing');
        }
      }
      return;
    }

    if (e.code === 'KeyR' && !e.repeat && (this.gameState === 'playing' || this.gameState === 'register')) {
      if (this.gameState === 'register') this.setGameState('playing');
      else this.openRegister();
      return;
    }

    if (e.code === 'Tab' && !e.repeat && (this.gameState === 'playing' || this.gameState === 'manager')) {
      this.setGameState(this.gameState === 'manager' ? 'playing' : 'manager');
      return;
    }

    if (this.gameState === 'register' && e.code === 'Space' && !e.repeat) {
      this.scanNextItem();
      return;
    }

    if (this.gameState !== 'playing') return;

    this.keys.add(e.code);
    if (e.code === 'KeyE' && !e.repeat) {
      this.interactWithCurrentTarget();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleResize(): void {
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  public startStore(): void {
    this.sound.unlock();
    this.setGameState('playing');
    // Spawn owner right beside Checkout Lane 1 facing both waiting customer and main aisles
    this.playerX = -3.95;
    this.playerZ = 7.45;
    this.yaw = 0.62;
    this.pitch = -0.05;
    this.currentEyeY = PLAYER_CONFIG.eyeHeight;
    this.keys.clear();
  }

  public restartStore(): void {
    this.stats = createInitialStats();
    this.inventory = createInitialInventory();
    this.activeOrder = null;
    this.dayReport = null;
    this.fixtures.updateBeltItems([]);
    this.fixtures.updatePosDisplay([], 0);
    this.fixtures.updateShelfVisualStock(this.inventory);
    this.customers.resetAll();
    saveGameProgress(this.stats, this.inventory);
    this.startStore();
    this.showToast('New store opened! Serve your first customer.');
  }

  public setGameState(next: GameState, silent = false): void {
    this.gameState = next;
    document.body.dataset.state =
      next === 'dayreport' ? 'gameover' : next === 'register' || next === 'manager' ? 'playing' : next;

    if (next !== 'playing') {
      this.keys.clear();
      this.isDragging = false;
      this.virtualMoveX = 0;
      this.virtualMoveZ = 0;
      if (document.pointerLockElement) document.exitPointerLock?.();
    }
    if (!silent) this.emitHud(true);
    else this.lastHudKey = '';
  }

  public openRegister(): void {
    this.sound.unlock();
    this.setGameState('register');
  }

  public openManager(): void {
    this.sound.unlock();
    this.setGameState('manager');
  }

  public applySettings(next: GraphicsSettings): void {
    this.settings = { ...next };
    const q = QUALITY_PRESETS[next.quality];
    const tod = TIME_OF_DAY_CONFIGS[next.timeOfDay];

    this.sound.setMuted(next.muted);
    const pr = this.isSoftwareGl
      ? Math.min(1, q.pixelRatioCap)
      : Math.min(window.devicePixelRatio || 1, q.pixelRatioCap);
    this.renderer.setPixelRatio(pr);
    const shadows = !this.isSoftwareGl && q.shadowsEnabled;
    this.renderer.shadowMap.enabled = shadows;
    this.sunLight.castShadow = shadows;

    this.camera.fov = next.fov;
    this.camera.updateProjectionMatrix();

    this.sunLight.color.setHex(tod.sunColor);
    this.sunLight.intensity = tod.sunIntensity;
    this.sunLight.position.set(...tod.sunPosition);
    this.hemiLight.color.setHex(tod.hemiSky);
    this.hemiLight.groundColor.setHex(tod.hemiGround);
    this.hemiLight.intensity = tod.hemiIntensity;

    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.setHex(tod.fogColor);
    fog.density = tod.fogDensity;
    this.scene.background = new THREE.Color(tod.fogColor);

    this.architecture.skyMat.uniforms.topColor.value.set(tod.skyTop);
    this.architecture.skyMat.uniforms.horizonColor.value.set(tod.skyHorizon);
    this.architecture.ceilingStripMat.emissiveIntensity = tod.ceilingStripEmissive;
    this.architecture.floorMat.envMapIntensity = q.envMapIntensity;

    for (const pl of this.fillLights) {
      pl.intensity = 6.2 * tod.ceilingLightIntensity;
    }

    this.renderer.toneMappingExposure = tod.exposure + q.exposureBoost;
  }

  public toggleMute(): void {
    this.settings.muted = !this.settings.muted;
    this.sound.setMuted(this.settings.muted);
    this.emitHud(true);
  }

  // ── Checkout Cash Register Actions ──
  public scanItem(itemId: string): void {
    if (!this.activeOrder) return;
    const target = this.activeOrder.items.find((i) => i.id === itemId && !i.scanned);
    if (!target) return;
    this.sound.unlock();
    this.sound.playBarcodeBeep();
    this.activeOrder = {
      ...this.activeOrder,
      items: this.activeOrder.items.map((i) => (i.id === itemId ? { ...i, scanned: true } : i)),
    };
    const scannedRows = this.activeOrder.items
      .filter((i) => i.scanned)
      .map((i) => ({ name: i.name, price: i.unitPrice }));
    const scannedTotal = scannedRows.reduce((s, r) => s + r.price, 0);
    this.fixtures.updatePosDisplay(scannedRows, scannedTotal);
    this.emitHud(true);
  }

  public scanNextItem(): void {
    if (!this.activeOrder) return;
    const next = this.activeOrder.items.find((i) => !i.scanned);
    if (next) this.scanItem(next.id);
  }

  public addChangeCents(cents: number): void {
    if (!this.activeOrder || this.activeOrder.paymentMethod !== 'cash') return;
    this.activeOrder = {
      ...this.activeOrder,
      changeGivenCents: Math.max(0, this.activeOrder.changeGivenCents + cents),
    };
    this.emitHud(true);
  }

  public clearChange(): void {
    if (!this.activeOrder) return;
    this.activeOrder = { ...this.activeOrder, changeGivenCents: 0 };
    this.emitHud(true);
  }

  public completePayment(): { ok: boolean; message: string } {
    if (!this.activeOrder) return { ok: false, message: 'No customer at checkout' };
    const unscanned = this.activeOrder.items.some((i) => !i.scanned);
    if (unscanned) return { ok: false, message: 'Scan all items first' };

    let overpayLoss = 0;
    if (this.activeOrder.paymentMethod === 'cash') {
      const check = evaluateChangeGiven(this.activeOrder.changeDue, this.activeOrder.changeGivenCents);
      if (!check.ok) {
        this.showToast(check.message);
        return { ok: false, message: check.message };
      }
      overpayLoss = Math.max(0, check.difference);
    }

    const res = finalizeSale(this.stats, this.inventory, this.activeOrder, overpayLoss);
    this.stats = res.stats;
    this.inventory = res.inventory;
    this.sound.playCheckoutSuccess();

    const finishedId = this.activeOrder.customerId;
    const paidAmount = this.activeOrder.total;
    this.activeOrder = null;
    this.fixtures.updateBeltItems([]);
    this.fixtures.updatePosDisplay([], 0);
    this.customers.completeCheckoutFor(finishedId);

    saveGameProgress(this.stats, this.inventory);
    this.showToast(
      `Sale complete! +$${paidAmount.toFixed(2)} ${overpayLoss > 0 ? `(overpaid -$${overpayLoss.toFixed(2)})` : ''}`
    );
    this.setGameState('playing');
    return { ok: true, message: 'Sale completed' };
  }

  // ── Management Actions ──
  public setSkuPrice(skuId: string, price: number): void {
    this.inventory = updateSellingPrice(this.inventory, skuId, price);
    saveGameProgress(this.stats, this.inventory);
    this.emitHud(true);
  }

  public restockSku(skuId: string, qty = 6): void {
    const res = restockProduct(this.inventory, this.stats, skuId, qty);
    if (res.ok) {
      this.inventory = res.inventory;
      this.stats = res.stats;
      this.visualStockDirty = true;
      this.sound.playPickup();
      this.showToast(`Restocked +${res.added} ${SKU_BY_ID[skuId]?.name ?? skuId} (-$${res.cost.toFixed(2)})`);
      saveGameProgress(this.stats, this.inventory);
    } else if (res.reason) {
      this.showToast(res.reason);
    }
    this.emitHud(true);
  }

  public restockAll(): void {
    const res = restockAllLow(this.inventory, this.stats, 0.55);
    if (res.totalAdded > 0) {
      this.inventory = res.inventory;
      this.stats = res.stats;
      this.visualStockDirty = true;
      this.sound.playPickup();
      this.showToast(`Restocked ${res.totalAdded} items (-$${res.totalCost.toFixed(2)})`);
      saveGameProgress(this.stats, this.inventory);
    } else {
      this.showToast('All shelves are well stocked!');
    }
    this.emitHud(true);
  }

  public buyUpgrade(id: UpgradeId): void {
    const res = purchaseUpgrade(this.inventory, this.stats, id);
    if (res.ok) {
      this.inventory = res.inventory;
      this.stats = res.stats;
      this.visualStockDirty = true;
      this.sound.playCheckoutSuccess();
      this.showToast('Upgrade purchased!');
      saveGameProgress(this.stats, this.inventory);
    } else if (res.reason) {
      this.showToast(res.reason);
    }
    this.emitHud(true);
  }

  public endDay(): void {
    const { report, nextStats, nextInventory } = buildDayReportAndAdvance(this.stats, this.inventory);
    this.dayReport = report;
    this.stats = nextStats;
    this.inventory = nextInventory;
    saveGameProgress(this.stats, this.inventory);
    this.setGameState('dayreport');
  }

  public continueNextDay(): void {
    this.dayReport = null;
    this.setGameState('playing');
    this.showToast(`Day ${this.stats.day} — Store Open!`);
  }

  public interactWithCurrentTarget(): void {
    if (!this.hoverTarget) return;
    this.sound.unlock();

    if (this.hoverTarget.kind === 'checkout') {
      this.openRegister();
    } else if (this.hoverTarget.kind === 'product' && this.hoverTarget.skuId) {
      this.restockSku(this.hoverTarget.skuId, 6);
    }
  }

  private showToast(msg: string): void {
    this.toastText = msg;
    this.toastTimer = 2.8;
    this.emitHud(true);
  }

  private updateFrustumCulling(dt: number): void {
    this.cullTimer += dt;
    if (this.cullTimer < 0.06) return;
    this.cullTimer = 0;

    this.camera.updateMatrixWorld();
    _projScreenMatrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projScreenMatrix);

    // Cull fixture zones outside camera viewing frustum (never deletes inventory/game logic!)
    for (const zone of this.fixtures.cullableZones) {
      zone.object.visible = _frustum.intersectsSphere(zone.sphere);
    }
  }

  private updatePlayer(dt: number): void {
    const moveFwd =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) +
      this.virtualMoveZ;
    const moveStrafe =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) +
      this.virtualMoveX;

    const isCrouching = this.keys.has('KeyC');
    const isSprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const targetSpeed = isCrouching
      ? PLAYER_CONFIG.crouchSpeed
      : isSprinting
        ? PLAYER_CONFIG.sprintSpeed
        : PLAYER_CONFIG.walkSpeed;

    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    let dx = _forward.x * moveFwd + _right.x * moveStrafe;
    let dz = _forward.z * moveFwd + _right.z * moveStrafe;
    const len = Math.hypot(dx, dz);

    if (len > 0.01) {
      const clampedScale = Math.min(1, len);
      dx = (dx / len) * clampedScale * targetSpeed * dt;
      dz = (dz / len) * clampedScale * targetSpeed * dt;
      const next = resolveCircleCollisions(
        this.playerX + dx,
        this.playerZ + dz,
        PLAYER_CONFIG.radius,
        this.colliders,
        true
      );
      const movedDist = Math.hypot(next.x - this.playerX, next.z - this.playerZ);
      this.playerX = next.x;
      this.playerZ = next.z;

      this.walkBobPhase += movedDist * 3.1;
      this.strideAccum += movedDist;
      if (this.strideAccum >= 0.92) {
        this.strideAccum = 0;
        this.sound.playFootstep();
      }
    }

    const baseEye = isCrouching ? PLAYER_CONFIG.crouchEyeHeight : PLAYER_CONFIG.eyeHeight;
    const bobOffset = this.settings.headBob && len > 0.01 ? Math.sin(this.walkBobPhase * 2) * 0.02 : 0;
    this.currentEyeY = THREE.MathUtils.damp(this.currentEyeY, baseEye + bobOffset, 10, dt);

    this.camera.position.set(this.playerX, this.currentEyeY, this.playerZ);
    _euler.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);
  }

  private updateTitleTour(dt: number): void {
    this.tourTime += dt * 0.12;
    const x = 3.2 + Math.sin(this.tourTime * 0.7) * 2.4;
    const z = 8.4 + Math.cos(this.tourTime * 0.5) * 0.9;
    const y = 2.08 + Math.sin(this.tourTime * 0.9) * 0.08;
    this.camera.position.set(x, y, z);
    this.camera.lookAt(-3.6 + Math.sin(this.tourTime * 0.45) * 1.1, 1.32, -2.5);
  }

  private updateRaycast(dt: number): void {
    this.raycastTimer += dt;
    if (this.raycastTimer < 0.09) return;
    this.raycastTimer = 0;

    this.raycaster.setFromCamera(_ndcCenter, this.camera);
    this.raycaster.far = 3.4;

    const hits = this.raycaster.intersectObjects(this.interactableObjects, true);
    let found: InteractiveTarget | null = null;
    for (const hit of hits) {
      const target = this.targetByUuid.get(hit.object.uuid);
      if (!target) continue;
      found = target;
      break;
    }

    if (found !== this.hoverTarget) {
      this.hoverTarget = found;
      this.emitHud(true);
    }
  }

  private updateEnvironment(dt: number): void {
    for (const tex of this.fixtures.conveyorTextures) {
      tex.offset.y = (tex.offset.y - dt * 0.32) % 1;
    }

    const pulse = 0.6 + Math.sin(performance.now() * 0.008) * 0.18;
    for (const laser of this.fixtures.scannerLasers) {
      (laser.material as THREE.MeshBasicMaterial).opacity = pulse;
    }

    const nearDoor =
      (Math.abs(this.playerX) < 3.2 && this.playerZ > 8.2 && this.playerZ < 15.5) ||
      this.customers.getDoorTriggerActive();
    const targetOpen = nearDoor ? 1.0 : 0.0;
    if (nearDoor && !this.doorWasOpen && this.gameState === 'playing') {
      this.sound.playDoorWhoosh();
    }
    this.doorWasOpen = nearDoor;
    this.doorOpenAmount = THREE.MathUtils.damp(this.doorOpenAmount, targetOpen, 4.5, dt);
    this.architecture.leftDoor.position.x = -0.56 - this.doorOpenAmount * 1.08;
    this.architecture.rightDoor.position.x = 0.56 + this.doorOpenAmount * 1.08;
  }

  private getAisleHint(): string {
    if (this.playerZ > 4.2) return 'Checkout & Front Entrance';
    if (this.playerZ < -7.5) return this.playerX < -8 ? 'Artisan Bakery' : 'Dairy & Frozen Coolers';
    if (this.playerX < -8.8) return 'Fresh Produce';
    if (this.playerX > 9.5) return 'Beverages & Cellar';
    if (this.playerX < -4.3) return 'Aisle 1 · Breakfast & Coffee';
    if (this.playerX < 0) return 'Aisle 2 · Pasta & Pantry';
    if (this.playerX < 4.3) return 'Aisle 3 · Snacks & Drinks';
    return 'Aisle 4 · Home & Care';
  }

  private emitHud(force = false): void {
    let hover: HoverPrompt | null = null;
    if (this.hoverTarget && this.gameState === 'playing') {
      if (this.hoverTarget.kind === 'checkout') {
        hover = {
          kind: 'checkout',
          title: this.activeOrder
            ? `${this.activeOrder.customerName} · ${this.activeOrder.items.length} items`
            : 'Checkout Lane 1',
          subtitle: this.activeOrder
            ? `Payment: ${this.activeOrder.paymentMethod.toUpperCase()} · $${this.activeOrder.total.toFixed(2)}`
            : 'Waiting for next shopper',
          action: this.activeOrder ? 'Serve Customer' : 'Open Register',
        };
      } else if (this.hoverTarget.kind === 'product' && this.hoverTarget.skuId) {
        const sku = SKU_BY_ID[this.hoverTarget.skuId];
        const inv = this.inventory[this.hoverTarget.skuId];
        if (sku && inv) {
          hover = {
            kind: 'product',
            title: `${sku.name} · $${inv.sellingPrice.toFixed(2)}`,
            subtitle: `Stock ${inv.stock}/${inv.maxStock} · Wholesale $${inv.wholesaleCost.toFixed(2)}`,
            action: inv.stock < inv.maxStock ? 'Restock +6' : 'Shelf Full',
          };
        }
      }
    }

    const aisleHint = this.getAisleHint();
    const lowStockCount = getLowStockCount(this.inventory);
    const key = `${this.gameState}|${this.stats.cashBalance}|${this.stats.dailySales}|${this.stats.reputation}|${this.queueCount}|${this.activeOrder?.items.filter((i) => i.scanned).length ?? -1}|${this.activeOrder?.changeGivenCents ?? 0}|${lowStockCount}|${hover?.title ?? ''}|${this.toastText ?? ''}|${aisleHint}`;
    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;

    this.callbacks.onHudUpdate({
      state: this.gameState,
      stats: this.stats,
      netProfit: calculateNetProfit(this.stats),
      lowStockCount,
      inventory: this.inventory,
      activeOrder: this.activeOrder,
      queueCount: this.queueCount,
      dayReport: this.dayReport,
      hover,
      toast: this.toastText,
      aisleHint,
      autoQualityNote: this.autoQualityNote,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.isTimeoutId = true;
      this.frameId = window.setTimeout(cb, 90);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.isTimeoutId = true;
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.isTimeoutId = true;
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.isTimeoutId = true;
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastText = null;
        this.emitHud(true);
      }
    }

    const q = QUALITY_PRESETS[this.settings.quality];

    if (this.gameState === 'title') {
      this.updateTitleTour(dt);
      this.updateFrustumCulling(dt);
      this.customers.update(dt, _frustum, this.camera.position, q.animCullDistance, true);
      this.updateEnvironment(dt);
    } else if (this.gameState !== 'paused' && this.gameState !== 'dayreport') {
      if (this.gameState === 'playing') {
        this.updatePlayer(dt);
        this.updateRaycast(dt);
      }
      this.updateFrustumCulling(dt);
      const custMetrics = this.customers.update(dt, _frustum, this.camera.position, q.animCullDistance, true);
      this.queueCount = custMetrics.queueCount;
      if (this.activeOrder && custMetrics.frontCustomerId === this.activeOrder.customerId) {
        this.activeOrder.patience = custMetrics.frontPatience;
      }
      if (this.visualStockDirty) {
        this.fixtures.updateShelfVisualStock(this.inventory);
        this.visualStockDirty = false;
      }
      this.updateEnvironment(dt);

      this.hudThrottleTimer += dt;
      if (this.hudThrottleTimer >= 0.35) {
        this.hudThrottleTimer = 0;
        this.emitHud(false);
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.isTimeoutId = false;
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    if (this.isTimeoutId) clearTimeout(this.frameId);
    else cancelAnimationFrame(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.renderer.domElement.removeEventListener('touchstart', this.onTouchStart);
    this.renderer.domElement.removeEventListener('touchmove', this.onTouchMove);
    this.renderer.domElement.removeEventListener('touchend', this.onTouchEnd);
    this.renderer.domElement.removeEventListener('touchcancel', this.onTouchEnd);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.resizeObserver.disconnect();

    this.sound.dispose();
    this.architecture.dispose();
    this.fixtures.dispose();
    this.customers.dispose();
    this.productFactory.dispose();
    this.envRT.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
