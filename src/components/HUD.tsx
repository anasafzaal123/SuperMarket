import {
  Pause,
  RotateCcw,
  Settings,
  Volume2,
  VolumeX,
  ScanBarcode,
  ClipboardList,
  X,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type { GraphicsQuality, GraphicsSettings, TimeOfDay } from '../game/graphicsSettings';
import { QUALITY_PRESETS, TIME_OF_DAY_CONFIGS } from '../game/graphicsSettings';
import type { HudSnapshot } from '../game/SupermarketEngine';

interface HUDProps {
  hud: HudSnapshot;
  settings: GraphicsSettings;
  settingsOpen: boolean;
  onToggleSettings: () => void;
  onChangeSettings: (next: GraphicsSettings) => void;
  onToggleMute: () => void;
  onPauseToggle: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onOpenRegister: () => void;
  onOpenManager: () => void;
  onInteract: () => void;
  onContinueNextDay: () => void;
  onVirtualMove: (x: number, z: number) => void;
}

const QUALITY_ORDER: GraphicsQuality[] = ['low', 'medium', 'high'];
const TOD_ORDER: TimeOfDay[] = ['morning', 'noon', 'golden', 'evening'];

export function HUD({
  hud,
  settings,
  settingsOpen,
  onToggleSettings,
  onChangeSettings,
  onToggleMute,
  onPauseToggle,
  onRestart,
  onReturnTitle,
  onOpenRegister,
  onOpenManager,
  onInteract,
  onContinueNextDay,
  onVirtualMove,
}: HUDProps) {
  const isPlaying = hud.state === 'playing';
  const isPaused = hud.state === 'paused';
  const isDayReport = hud.state === 'dayreport';
  const waitingAtCheckout = Boolean(hud.activeOrder) || hud.queueCount > 0;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* ── Center Reticle & Contextual Interaction Prompt ── */}
      {isPlaying && !settingsOpen && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
          <div
            className={`w-2 h-2 rounded-full transition-transform duration-150 ${
              hud.hover
                ? 'bg-[#e7c976] scale-125 ring-2 ring-[#183b2e]'
                : 'bg-white/85 ring-1 ring-black/50'
            }`}
          />
          {hud.hover && (
            <div
              className="mt-5 px-4 py-2.5 rounded-md text-left shadow-lg whitespace-nowrap"
              style={{
                backgroundColor: 'rgba(19, 32, 26, 0.92)',
                border: '1px solid rgba(212, 166, 82, 0.42)',
              }}
            >
              <div className="flex items-center gap-2.5">
                <span className="px-1.5 py-0.5 text-[11px] font-mono-num font-semibold bg-[#f4efe4] text-[#142920] rounded">
                  E
                </span>
                <span className="text-sm font-semibold text-[#f7f4ec]">{hud.hover.action}</span>
                <span className="text-sm text-[#dce5de]">·</span>
                <span className="text-sm font-medium text-[#e7c976] font-mono-num">
                  {hud.hover.title}
                </span>
              </div>
              <div className="text-[11px] text-[#bfd0c5] mt-0.5 pl-8">{hud.hover.subtitle}</div>
            </div>
          )}
        </div>
      )}

      {/* ── Top-Left Compact Owner Readout ── */}
      {isPlaying && (
        <div className="fixed top-3 left-3 sm:top-4 sm:left-4 flex flex-col gap-2 pointer-events-auto max-w-[calc(100vw-13.8rem)] sm:max-w-none">
          <div
            className="px-2.5 py-2 sm:px-4 sm:py-2.5 rounded-md flex flex-wrap items-center gap-x-2.5 sm:gap-x-3 gap-y-1 shadow-md text-[#f5f2ea]"
            style={{
              backgroundColor: 'rgba(18, 29, 24, 0.88)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
            }}
          >
            <div className="flex items-baseline gap-1 sm:gap-1.5">
              <span className="text-[9px] sm:text-[10px] uppercase tracking-wider text-[#b5c9bc]">Cash</span>
              <span className="text-xs sm:text-sm font-bold font-mono-num text-[#e7c976]">
                ${hud.stats.cashBalance.toFixed(2)}
              </span>
            </div>
            <span className="text-white/25 text-xs hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <div className="flex items-baseline gap-1 sm:gap-1.5">
              <span className="text-[9px] sm:text-[10px] uppercase tracking-wider text-[#b5c9bc]">Day</span>
              <span className="text-xs sm:text-sm font-semibold font-mono-num">{hud.stats.day}</span>
            </div>
            <span className="text-white/25 text-xs hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <div className="flex items-baseline gap-1.5 hidden sm:flex">
              <span className="text-[10px] uppercase tracking-wider text-[#b5c9bc]">Profit</span>
              <span
                className={`text-sm font-semibold font-mono-num ${
                  hud.netProfit >= 0 ? 'text-[#7cc49b]' : 'text-[#eb877a]'
                }`}
              >
                {hud.netProfit < 0 ? '-' : ''}${Math.abs(hud.netProfit).toFixed(2)}
              </span>
            </div>
            <span className="text-white/25 text-xs hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <div className="flex items-baseline gap-1.5 hidden md:flex">
              <span className="text-[10px] uppercase tracking-wider text-[#b5c9bc]">Rep</span>
              <span className="text-sm font-semibold font-mono-num">{hud.stats.reputation}%</span>
            </div>
          </div>

          {waitingAtCheckout && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenRegister();
              }}
              className="self-start px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-2 bg-[#d4a652] text-[#142920] hover:bg-[#e3ba6c] shadow-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <ScanBarcode className="w-3.5 h-3.5 shrink-0" />
              <span>
                {hud.activeOrder
                  ? `Serve ${hud.activeOrder.customerName} (${hud.activeOrder.items.length} items)`
                  : `${hud.queueCount} waiting at checkout`}
              </span>
            </button>
          )}
        </div>
      )}

      {/* ── Top-Right Utility Controls ── */}
      {(isPlaying || isPaused) && (
        <div className="fixed top-3 right-3 sm:top-4 sm:right-4 flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
          {isPlaying && (
            <>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Open cash register"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenRegister();
                }}
                className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-md flex items-center gap-1.5 text-xs font-semibold text-[#f5f2ea] hover:bg-[#233b30] transition-colors cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'rgba(18, 29, 24, 0.88)',
                  border: waitingAtCheckout
                    ? '1px solid rgba(212, 166, 82, 0.65)'
                    : '1px solid rgba(255, 255, 255, 0.14)',
                }}
              >
                <ScanBarcode className="w-4 h-4 text-[#d4a652]" />
                <span className="hidden sm:inline">Register</span>
                <span className="hidden lg:inline text-[10px] font-mono-num text-[#b5c9bc]">
                  [R]
                </span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Open store manager"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenManager();
                }}
                className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-md flex items-center gap-1.5 text-xs font-semibold text-[#f5f2ea] hover:bg-[#233b30] transition-colors cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'rgba(18, 29, 24, 0.88)',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                }}
              >
                <ClipboardList className="w-4 h-4 text-[#7cc49b]" />
                <span className="hidden sm:inline">Manage</span>
                {hud.lowStockCount > 0 && (
                  <span className="font-mono-num text-[11px] text-[#eb9a8d]">
                    ({hud.lowStockCount})
                  </span>
                )}
              </button>
            </>
          )}

          <button
            type="button"
            tabIndex={-1}
            aria-label="Graphics settings"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleSettings();
            }}
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
              settingsOpen
                ? 'bg-[#d4a652] text-[#16261e]'
                : 'text-[#f5f2ea] hover:bg-[#233b30]'
            }`}
            style={{
              backgroundColor: settingsOpen ? undefined : 'rgba(18, 29, 24, 0.88)',
              border: '1px solid rgba(255, 255, 255, 0.14)',
            }}
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-md flex items-center justify-center text-[#f5f2ea] hover:bg-[#233b30] transition-colors cursor-pointer"
            style={{
              backgroundColor: 'rgba(18, 29, 24, 0.88)',
              border: '1px solid rgba(255, 255, 255, 0.14)',
            }}
          >
            {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause simulation"
            onClick={(e) => {
              e.currentTarget.blur();
              onPauseToggle();
            }}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-md flex items-center justify-center text-[#f5f2ea] hover:bg-[#233b30] transition-colors cursor-pointer"
            style={{
              backgroundColor: 'rgba(18, 29, 24, 0.88)',
              border: '1px solid rgba(255, 255, 255, 0.14)',
            }}
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ── Toast Notification ── */}
      {isPlaying && hud.toast && (
        <div
          className="fixed bottom-40 md:bottom-14 left-1/2 -translate-x-1/2 max-w-[88vw] px-4 py-2 rounded-md text-xs font-medium text-[#f7f4ec] shadow-md text-center"
          style={{
            backgroundColor: 'rgba(20, 41, 32, 0.94)',
            border: '1px solid rgba(212, 166, 82, 0.38)',
          }}
        >
          {hud.toast}
        </div>
      )}

      {/* ── Desktop Subtle Control Line ── */}
      {isPlaying && !settingsOpen && (
        <div
          className="hidden md:flex fixed bottom-3.5 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded text-[11px] text-[#e5ebe7]/90 items-center gap-3 whitespace-nowrap"
          style={{ backgroundColor: 'rgba(18, 29, 24, 0.76)' }}
        >
          <span>{hud.aisleHint}</span>
          <span aria-hidden="true">·</span>
          <span>WASD Move</span>
          <span aria-hidden="true">·</span>
          <span>E Interact</span>
          <span aria-hidden="true">·</span>
          <span>R Register</span>
          <span aria-hidden="true">·</span>
          <span>Tab Manage</span>
          <span aria-hidden="true">·</span>
          <span>G Graphics</span>
        </div>
      )}

      {/* ── Responsive Mobile Touch Controls ── */}
      {isPlaying && !settingsOpen && (
        <div className="md:hidden fixed bottom-4 inset-x-4 flex items-end justify-between pointer-events-none">
          {/* Virtual D-Pad */}
          <div className="grid grid-cols-3 gap-1 pointer-events-auto">
            <div />
            <button
              type="button"
              aria-label="Move forward"
              onTouchStart={(e) => {
                e.preventDefault();
                onVirtualMove(0, 1);
              }}
              onTouchEnd={() => onVirtualMove(0, 0)}
              onMouseDown={() => onVirtualMove(0, 1)}
              onMouseUp={() => onVirtualMove(0, 0)}
              onMouseLeave={() => onVirtualMove(0, 0)}
              className="w-11 h-11 rounded bg-[#14211b]/85 border border-white/20 text-[#f5f2ea] flex items-center justify-center active:bg-[#244234]"
            >
              <ChevronUp className="w-5 h-5" />
            </button>
            <div />
            <button
              type="button"
              aria-label="Move left"
              onTouchStart={(e) => {
                e.preventDefault();
                onVirtualMove(-1, 0);
              }}
              onTouchEnd={() => onVirtualMove(0, 0)}
              onMouseDown={() => onVirtualMove(-1, 0)}
              onMouseUp={() => onVirtualMove(0, 0)}
              onMouseLeave={() => onVirtualMove(0, 0)}
              className="w-11 h-11 rounded bg-[#14211b]/85 border border-white/20 text-[#f5f2ea] flex items-center justify-center active:bg-[#244234]"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label="Move backward"
              onTouchStart={(e) => {
                e.preventDefault();
                onVirtualMove(0, -1);
              }}
              onTouchEnd={() => onVirtualMove(0, 0)}
              onMouseDown={() => onVirtualMove(0, -1)}
              onMouseUp={() => onVirtualMove(0, 0)}
              onMouseLeave={() => onVirtualMove(0, 0)}
              className="w-11 h-11 rounded bg-[#14211b]/85 border border-white/20 text-[#f5f2ea] flex items-center justify-center active:bg-[#244234]"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label="Move right"
              onTouchStart={(e) => {
                e.preventDefault();
                onVirtualMove(1, 0);
              }}
              onTouchEnd={() => onVirtualMove(0, 0)}
              onMouseDown={() => onVirtualMove(1, 0)}
              onMouseUp={() => onVirtualMove(0, 0)}
              onMouseLeave={() => onVirtualMove(0, 0)}
              className="w-11 h-11 rounded bg-[#14211b]/85 border border-white/20 text-[#f5f2ea] flex items-center justify-center active:bg-[#244234]"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Right Quick Actions */}
          <div className="flex flex-col gap-2 pointer-events-auto">
            {hud.hover && (
              <button
                type="button"
                onClick={onInteract}
                className="px-4 py-2.5 rounded bg-[#f4efe4] text-[#142920] font-semibold text-xs shadow-md"
              >
                {hud.hover.action}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenRegister}
              className="px-4 py-2.5 rounded bg-[#d4a652] text-[#142920] font-semibold text-xs shadow-md"
            >
              Register
            </button>
            <button
              type="button"
              onClick={onOpenManager}
              className="px-4 py-2 rounded bg-[#14211b]/90 border border-white/20 text-[#f5f2ea] font-semibold text-xs shadow-md"
            >
              Manage
            </button>
          </div>
        </div>
      )}

      {/* ── Collapsible Graphics & Lighting Drawer (3 Exact Modes) ── */}
      {settingsOpen && (
        <div
          className="fixed top-16 right-3 sm:right-4 w-72 sm:w-80 p-5 rounded-md shadow-2xl pointer-events-auto text-[#f5f2ea]"
          style={{
            backgroundColor: 'rgba(16, 26, 22, 0.96)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
          }}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-base">Graphics &amp; Lighting</h2>
            <button
              type="button"
              aria-label="Close settings"
              onClick={onToggleSettings}
              className="p-1 rounded hover:bg-white/10 text-[#c9d6cd] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <div className="text-xs text-[#b5c9bc] mb-2">Graphics Quality</div>
              <div className="grid grid-cols-3 gap-1 p-1 rounded bg-black/30">
                {QUALITY_ORDER.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onChangeSettings({ ...settings, quality: q })}
                    className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                      settings.quality === q
                        ? 'bg-[#f4efe4] text-[#142920]'
                        : 'text-[#cad7cf] hover:text-white'
                    }`}
                  >
                    {QUALITY_PRESETS[q].label}
                  </button>
                ))}
              </div>
              <div className="text-[11px] text-[#9fb5a7] mt-1.5">
                {QUALITY_PRESETS[settings.quality].description}
              </div>
              {hud.autoQualityNote && (
                <div className="text-[11px] text-[#e7c976] mt-1">{hud.autoQualityNote}</div>
              )}
            </div>

            <div>
              <div className="text-xs text-[#b5c9bc] mb-2">Daylight Time</div>
              <div className="grid grid-cols-2 gap-1.5">
                {TOD_ORDER.map((tod) => (
                  <button
                    key={tod}
                    type="button"
                    onClick={() => onChangeSettings({ ...settings, timeOfDay: tod })}
                    className={`py-1.5 px-2.5 text-xs font-medium rounded border transition-colors cursor-pointer whitespace-nowrap ${
                      settings.timeOfDay === tod
                        ? 'bg-[#1f5942] border-[#d4a652] text-white'
                        : 'bg-black/20 border-white/10 text-[#cad7cf] hover:bg-white/10'
                    }`}
                  >
                    {TIME_OF_DAY_CONFIGS[tod].label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-[#b5c9bc]">Field of View</span>
                <span className="font-mono-num text-[#f5f2ea]">{settings.fov}°</span>
              </div>
              <input
                type="range"
                min={54}
                max={85}
                value={settings.fov}
                onChange={(e) =>
                  onChangeSettings({ ...settings, fov: Number(e.target.value) })
                }
                className="sim-slider"
              />
            </div>

            <label className="flex items-center justify-between text-xs text-[#d6e0d9] cursor-pointer pt-1">
              <span>Camera Walking Bob</span>
              <input
                type="checkbox"
                checked={settings.headBob}
                onChange={(e) =>
                  onChangeSettings({ ...settings, headBob: e.target.checked })
                }
                className="accent-[#d4a652] w-4 h-4 cursor-pointer"
              />
            </label>
          </div>
        </div>
      )}

      {/* ── Pause Modal ── */}
      {isPaused && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4 pointer-events-auto"
          style={{ backgroundColor: 'rgba(10, 16, 13, 0.72)' }}
        >
          <div
            className="w-full max-w-sm p-7 rounded-md shadow-2xl text-[#f5f2ea]"
            style={{
              backgroundColor: '#14211b',
              border: '1px solid rgba(255, 255, 255, 0.14)',
            }}
          >
            <h2 className="font-display font-bold text-2xl mb-1">Paused</h2>
            <p className="text-xs text-[#b5c9bc] mb-5">
              Day {hud.stats.day} · {hud.aisleHint}
            </p>

            <div className="space-y-2 py-3 mb-6 border-y border-white/10 text-sm font-mono-num">
              <div className="flex items-center justify-between">
                <span className="text-[#c5d4cb] font-sans">Cash Balance</span>
                <span className="font-semibold text-[#e7c976]">
                  ${hud.stats.cashBalance.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#c5d4cb] font-sans">Daily Sales</span>
                <span className="font-semibold text-[#7cc49b]">
                  ${hud.stats.dailySales.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#c5d4cb] font-sans">Customers Served</span>
                <span className="font-semibold text-[#f5f2ea]">{hud.stats.customersServed}</span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onPauseToggle}
                className="w-full py-2.5 rounded bg-[#f4efe4] text-[#142920] font-semibold text-sm hover:bg-white transition-colors cursor-pointer"
              >
                Resume Store
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="w-full py-2.5 rounded bg-white/10 text-[#f5f2ea] font-medium text-sm hover:bg-white/15 transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset &amp; New Store
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="w-full py-2 rounded text-[#b5c9bc] text-xs font-medium hover:text-white transition-colors cursor-pointer"
              >
                Return to Title
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── End of Day Summary Report Modal ── */}
      {isDayReport && hud.dayReport && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4 pointer-events-auto"
          style={{ backgroundColor: 'rgba(10, 16, 13, 0.78)' }}
        >
          <div
            className="w-full max-w-sm p-6 rounded-md shadow-2xl bg-[#f5f2ea] text-[#1c2320]"
            style={{ border: '1px solid #d4cfc3' }}
          >
            <div className="text-center border-b border-dashed border-[#a6a092] pb-4 mb-4">
              <h2 className="font-display font-bold text-xl tracking-wide">
                DAY {hud.dayReport.day} REPORT
              </h2>
              <div className="text-[11px] text-[#5c635e] mt-0.5">
                Supermarket Empire 3D · Daily Closeout
              </div>
            </div>

            <div className="space-y-2 text-sm font-mono-num mb-5">
              <div className="flex justify-between">
                <span className="font-sans text-[#525a54]">Total Sales</span>
                <span className="font-semibold text-[#183b2e]">
                  ${hud.dayReport.sales.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-sans text-[#525a54]">Total Expenses</span>
                <span className="font-semibold text-[#8a352a]">
                  -${hud.dayReport.expenses.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-dashed border-[#a6a092] text-base font-bold">
                <span className="font-sans">Net Profit</span>
                <span className={hud.dayReport.profit >= 0 ? 'text-[#183b2e]' : 'text-[#8a352a]'}>
                  {hud.dayReport.profit < 0 ? '-' : ''}${Math.abs(hud.dayReport.profit).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-xs pt-2 text-[#525a54]">
                <span className="font-sans">Items Sold</span>
                <span>{hud.dayReport.itemsSold}</span>
              </div>
              <div className="flex justify-between text-xs text-[#525a54]">
                <span className="font-sans">Customers Served</span>
                <span>{hud.dayReport.customersServed}</span>
              </div>
              <div className="flex justify-between text-xs text-[#525a54]">
                <span className="font-sans">Reputation</span>
                <span>{hud.dayReport.reputation}%</span>
              </div>
            </div>

            <button
              type="button"
              data-start="true"
              onClick={onContinueNextDay}
              className="w-full py-2.5 rounded bg-[#183b2e] text-[#f5f2ea] font-semibold text-sm hover:bg-[#1f4d3c] transition-colors cursor-pointer"
            >
              Open Day {hud.dayReport.day + 1}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
