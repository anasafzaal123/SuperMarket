import { useCallback, useEffect, useRef, useState } from 'react';
import { SupermarketEngine, type HudSnapshot } from './game/SupermarketEngine';
import { DEFAULT_GRAPHICS_SETTINGS, type GraphicsSettings } from './game/graphicsSettings';
import {
  createInitialInventory,
  createInitialStats,
  getLowStockCount,
  type UpgradeId,
} from './game/shopEconomy';
import { TitleOverlay } from './components/TitleOverlay';
import { HUD } from './components/HUD';
import { RegisterModal } from './components/RegisterModal';
import { ManagerPanel } from './components/ManagerPanel';

const INITIAL_INVENTORY = createInitialInventory();
const INITIAL_STATS = createInitialStats();

const INITIAL_HUD: HudSnapshot = {
  state: 'title',
  stats: INITIAL_STATS,
  netProfit: 0,
  lowStockCount: getLowStockCount(INITIAL_INVENTORY),
  inventory: INITIAL_INVENTORY,
  activeOrder: null,
  queueCount: 0,
  dayReport: null,
  hover: null,
  toast: null,
  aisleHint: 'Checkout & Front Entrance',
  autoQualityNote: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SupermarketEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [settings, setSettings] = useState<GraphicsSettings>(DEFAULT_GRAPHICS_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const engine = new SupermarketEngine(
      container,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onSettingsAutoDetected: (detected) => {
          setSettings(detected);
        },
      },
      autostart
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keyboard shortcut G to toggle graphics/lighting drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyG' && !e.repeat && hud.state === 'playing') {
        setSettingsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.state]);

  const handleStart = useCallback(() => {
    engineRef.current?.startStore();
  }, []);

  const handleSettingsChange = useCallback((next: GraphicsSettings) => {
    setSettings(next);
    engineRef.current?.applySettings(next);
  }, []);

  const handleToggleMute = useCallback(() => {
    setSettings((prev) => {
      const next = { ...prev, muted: !prev.muted };
      engineRef.current?.applySettings(next);
      return next;
    });
  }, []);

  const handlePauseToggle = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (hud.state === 'playing') engine.setGameState('paused');
    else if (hud.state === 'paused') engine.setGameState('playing');
  }, [hud.state]);

  const handleRestart = useCallback(() => {
    setSettingsOpen(false);
    engineRef.current?.restartStore();
  }, []);

  const handleReturnTitle = useCallback(() => {
    setSettingsOpen(false);
    engineRef.current?.setGameState('title');
  }, []);

  const handleOpenRegister = useCallback(() => {
    setSettingsOpen(false);
    engineRef.current?.openRegister();
  }, []);

  const handleOpenManager = useCallback(() => {
    setSettingsOpen(false);
    engineRef.current?.openManager();
  }, []);

  const handleCloseModal = useCallback(() => {
    engineRef.current?.setGameState('playing');
  }, []);

  const handleInteract = useCallback(() => {
    engineRef.current?.interactWithCurrentTarget();
  }, []);

  const handleVirtualMove = useCallback((x: number, z: number) => {
    engineRef.current?.setVirtualMove(x, z);
  }, []);

  const handleScanItem = useCallback((itemId: string) => {
    engineRef.current?.scanItem(itemId);
  }, []);

  const handleScanNext = useCallback(() => {
    engineRef.current?.scanNextItem();
  }, []);

  const handleAddChangeCents = useCallback((cents: number) => {
    engineRef.current?.addChangeCents(cents);
  }, []);

  const handleClearChange = useCallback(() => {
    engineRef.current?.clearChange();
  }, []);

  const handleCompletePayment = useCallback(() => {
    engineRef.current?.completePayment();
  }, []);

  const handleSetSkuPrice = useCallback((skuId: string, price: number) => {
    engineRef.current?.setSkuPrice(skuId, price);
  }, []);

  const handleRestockSku = useCallback((skuId: string, qty = 6) => {
    engineRef.current?.restockSku(skuId, qty);
  }, []);

  const handleRestockAll = useCallback(() => {
    engineRef.current?.restockAll();
  }, []);

  const handleBuyUpgrade = useCallback((id: UpgradeId) => {
    engineRef.current?.buyUpgrade(id);
  }, []);

  const handleEndDay = useCallback(() => {
    engineRef.current?.endDay();
  }, []);

  const handleContinueNextDay = useCallback(() => {
    engineRef.current?.continueNextDay();
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#14171a]">
      {/* Dedicated isolated WebGL canvas container outside sibling HUD overlays */}
      <div ref={mountRef} className="w-full h-full outline-none touch-none" />

      {hud.state === 'title' && <TitleOverlay onStart={handleStart} />}

      {hud.state !== 'title' && (
        <HUD
          hud={hud}
          settings={settings}
          settingsOpen={settingsOpen}
          onToggleSettings={() => setSettingsOpen((p) => !p)}
          onChangeSettings={handleSettingsChange}
          onToggleMute={handleToggleMute}
          onPauseToggle={handlePauseToggle}
          onRestart={handleRestart}
          onReturnTitle={handleReturnTitle}
          onOpenRegister={handleOpenRegister}
          onOpenManager={handleOpenManager}
          onInteract={handleInteract}
          onContinueNextDay={handleContinueNextDay}
          onVirtualMove={handleVirtualMove}
        />
      )}

      {hud.state === 'register' && (
        <RegisterModal
          order={hud.activeOrder}
          queueCount={hud.queueCount}
          onScanItem={handleScanItem}
          onScanNext={handleScanNext}
          onAddChangeCents={handleAddChangeCents}
          onClearChange={handleClearChange}
          onCompletePayment={handleCompletePayment}
          onClose={handleCloseModal}
        />
      )}

      {hud.state === 'manager' && (
        <ManagerPanel
          stats={hud.stats}
          netProfit={hud.netProfit}
          inventory={hud.inventory}
          lowStockCount={hud.lowStockCount}
          onSetSkuPrice={handleSetSkuPrice}
          onRestockSku={handleRestockSku}
          onRestockAll={handleRestockAll}
          onBuyUpgrade={handleBuyUpgrade}
          onEndDay={handleEndDay}
          onClose={handleCloseModal}
        />
      )}
    </main>
  );
}
