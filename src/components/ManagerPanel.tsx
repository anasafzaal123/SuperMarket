import { useState } from 'react';
import {
  Package,
  TrendingUp,
  ArrowUpCircle,
  X,
  Plus,
  Minus,
  RefreshCw,
  CalendarCheck,
  Check,
} from 'lucide-react';
import {
  STORE_UPGRADES,
  evaluatePriceFairness,
  type InventoryItem,
  type ShopStats,
  type UpgradeId,
} from '../game/shopEconomy';
import { PRODUCT_CATALOG } from '../game/worldLayout';

interface ManagerPanelProps {
  stats: ShopStats;
  netProfit: number;
  inventory: Record<string, InventoryItem>;
  lowStockCount: number;
  onSetSkuPrice: (skuId: string, price: number) => void;
  onRestockSku: (skuId: string, qty?: number) => void;
  onRestockAll: () => void;
  onBuyUpgrade: (id: UpgradeId) => void;
  onEndDay: () => void;
  onClose: () => void;
}

type ManagerTab = 'inventory' | 'finances' | 'upgrades';

export function ManagerPanel({
  stats,
  netProfit,
  inventory,
  lowStockCount,
  onSetSkuPrice,
  onRestockSku,
  onRestockAll,
  onBuyUpgrade,
  onEndDay,
  onClose,
}: ManagerPanelProps) {
  const [tab, setTab] = useState<ManagerTab>('inventory');
  const hasLoyalty = stats.unlockedUpgrades.includes('loyalty_sign');

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5 pointer-events-auto"
      style={{ backgroundColor: 'rgba(10, 16, 13, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Store Manager"
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-md shadow-2xl overflow-hidden text-[#f5f2ea]"
        style={{
          backgroundColor: '#14211b',
          border: '1px solid rgba(255, 255, 255, 0.14)',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-[#101a15] shrink-0">
          <div>
            <h2 className="font-display font-bold text-lg leading-tight">Store Manager</h2>
            <div className="text-xs text-[#b5c9bc] flex items-center gap-2 font-mono-num">
              <span>Day {stats.day}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#e7c976]">Cash ${stats.cashBalance.toFixed(2)}</span>
              <span aria-hidden="true">·</span>
              <span>Level {stats.storeLevel}</span>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close manager"
            onClick={onClose}
            className="p-2 rounded hover:bg-white/10 text-[#c9d6cd] hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-4 py-2 border-b border-white/10 bg-[#0e1713] overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => setTab('inventory')}
            className={`px-3.5 py-2 rounded text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'inventory'
                ? 'bg-[#f4efe4] text-[#142920]'
                : 'text-[#c3d3c8] hover:bg-white/10'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            Inventory &amp; Pricing
            {lowStockCount > 0 && (
              <span className="font-mono-num text-[11px] opacity-80">({lowStockCount} low)</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab('finances')}
            className={`px-3.5 py-2 rounded text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'finances'
                ? 'bg-[#f4efe4] text-[#142920]'
                : 'text-[#c3d3c8] hover:bg-white/10'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            Finances &amp; Day
          </button>
          <button
            type="button"
            onClick={() => setTab('upgrades')}
            className={`px-3.5 py-2 rounded text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'upgrades'
                ? 'bg-[#f4efe4] text-[#142920]'
                : 'text-[#c3d3c8] hover:bg-white/10'
            }`}
          >
            <ArrowUpCircle className="w-3.5 h-3.5" />
            Expansion &amp; Upgrades
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {tab === 'inventory' && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="text-xs text-[#b5c9bc]">
                  Adjust retail prices carefully — lower prices boost reputation and sales speed.
                </div>
                <button
                  type="button"
                  onClick={onRestockAll}
                  className="px-3.5 py-2 rounded bg-[#d4a652] text-[#142920] font-semibold text-xs hover:bg-[#e3ba6c] transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Restock All Low
                </button>
              </div>

              <div className="divide-y divide-white/10 border border-white/10 rounded bg-[#101c17]">
                {PRODUCT_CATALOG.map((sku) => {
                  const inv = inventory[sku.id];
                  if (!inv) return null;
                  const fairness = evaluatePriceFairness(
                    inv.sellingPrice,
                    inv.marketPrice,
                    hasLoyalty
                  );
                  const pct = inv.maxStock > 0 ? Math.min(100, (inv.stock / inv.maxStock) * 100) : 0;
                  const isLow = inv.stock <= Math.max(2, Math.floor(inv.maxStock * 0.3));
                  const full = inv.stock >= inv.maxStock;
                  const fairnessColor =
                    fairness.label === 'Deal'
                      ? 'text-[#7cc49b]'
                      : fairness.label === 'Fair'
                        ? 'text-[#d8e3db]'
                        : fairness.label === 'Pricey'
                          ? 'text-[#e7c976]'
                          : 'text-[#eb877a]';

                  return (
                    <div
                      key={sku.id}
                      className="p-3 flex flex-col sm:flex-row sm:items-center gap-3 justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-[#f5f2ea] truncate">
                            {sku.name}
                          </span>
                          <span className={`text-[11px] font-medium ${fairnessColor}`}>
                            {fairness.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-[11px] font-mono-num text-[#a6bbb0]">
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-1.5 bg-black/40 rounded-sm overflow-hidden">
                              <div
                                className="h-full"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: isLow ? '#d65d4f' : '#56a67c',
                                }}
                              />
                            </div>
                            <span className={isLow ? 'text-[#f2a89e]' : undefined}>
                              {inv.stock}/{inv.maxStock}
                            </span>
                          </div>
                          <span>Cost ${inv.wholesaleCost.toFixed(2)}</span>
                          <span>Market ${inv.marketPrice.toFixed(2)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="flex items-center rounded border border-white/15 bg-black/30">
                          <button
                            type="button"
                            aria-label={`Decrease ${sku.name} price`}
                            onClick={() =>
                              onSetSkuPrice(sku.id, Math.max(0.25, inv.sellingPrice - 0.25))
                            }
                            className="p-1.5 hover:bg-white/10 text-[#dce5de] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <input
                            type="number"
                            step="0.25"
                            min="0.25"
                            max="99.99"
                            aria-label={`${sku.name} selling price`}
                            value={inv.sellingPrice.toFixed(2)}
                            onChange={(e) => {
                              const parsed = parseFloat(e.target.value);
                              if (!Number.isNaN(parsed)) onSetSkuPrice(sku.id, parsed);
                            }}
                            className="w-16 bg-transparent text-center text-xs font-mono-num text-[#f5f2ea] outline-none"
                          />
                          <button
                            type="button"
                            aria-label={`Increase ${sku.name} price`}
                            onClick={() => onSetSkuPrice(sku.id, inv.sellingPrice + 0.25)}
                            className="p-1.5 hover:bg-white/10 text-[#dce5de] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={full}
                          onClick={() => onRestockSku(sku.id, 6)}
                          className={`px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap transition-colors ${
                            full
                              ? 'bg-white/5 text-white/35 cursor-default'
                              : 'bg-[#1f4d3a] text-[#e7f3ec] hover:bg-[#28634b] cursor-pointer'
                          }`}
                        >
                          {full ? 'Full' : 'Restock +6'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'finances' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded bg-[#101c17] border border-white/10">
                  <div className="text-[11px] uppercase tracking-wider text-[#9fb5a7] mb-1">
                    Cash Balance
                  </div>
                  <div className="text-xl font-bold font-mono-num text-[#e7c976]">
                    ${stats.cashBalance.toFixed(2)}
                  </div>
                </div>
                <div className="p-4 rounded bg-[#101c17] border border-white/10">
                  <div className="text-[11px] uppercase tracking-wider text-[#9fb5a7] mb-1">
                    Daily Sales
                  </div>
                  <div className="text-xl font-bold font-mono-num text-[#7cc49b]">
                    ${stats.dailySales.toFixed(2)}
                  </div>
                </div>
                <div className="p-4 rounded bg-[#101c17] border border-white/10">
                  <div className="text-[11px] uppercase tracking-wider text-[#9fb5a7] mb-1">
                    Daily Expenses
                  </div>
                  <div className="text-xl font-bold font-mono-num text-[#eb9a8d]">
                    ${stats.dailyExpenses.toFixed(2)}
                  </div>
                </div>
                <div className="p-4 rounded bg-[#101c17] border border-white/10">
                  <div className="text-[11px] uppercase tracking-wider text-[#9fb5a7] mb-1">
                    Net Profit
                  </div>
                  <div
                    className={`text-xl font-bold font-mono-num ${
                      netProfit >= 0 ? 'text-[#7cc49b]' : 'text-[#eb877a]'
                    }`}
                  >
                    {netProfit < 0 ? '-' : ''}${Math.abs(netProfit).toFixed(2)}
                  </div>
                </div>
              </div>

              <div className="p-5 rounded bg-[#101c17] border border-white/10 space-y-4">
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <div className="text-xs text-[#9fb5a7]">Items Sold</div>
                    <div className="font-mono-num font-semibold text-base">
                      {stats.dailyItemsSold}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#9fb5a7]">Customers Served</div>
                    <div className="font-mono-num font-semibold text-base text-[#7cc49b]">
                      {stats.customersServed}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#9fb5a7]">Customers Lost</div>
                    <div className="font-mono-num font-semibold text-base text-[#eb9a8d]">
                      {stats.customersLost}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-[#b5c9bc]">Store Reputation</span>
                    <span className="font-mono-num font-semibold text-[#e7c976]">
                      {stats.reputation}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-sm bg-black/40 overflow-hidden">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${stats.reputation}%`,
                        backgroundColor:
                          stats.reputation >= 65
                            ? '#56a67c'
                            : stats.reputation >= 35
                              ? '#d4a652'
                              : '#d65d4f',
                      }}
                    />
                  </div>
                </div>

                <div className="text-xs text-[#a6bbb0] flex justify-between pt-2">
                  <span>Lifetime Store Sales</span>
                  <span className="font-mono-num text-[#f5f2ea]">
                    ${stats.totalLifetimeSales.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded bg-[#182921] border border-[#d4a652]/30">
                <div className="text-xs text-[#d6e0d9]">
                  Close out Day {stats.day} to review your daily report and begin tomorrow. A small
                  utility rent fee applies each morning.
                </div>
                <button
                  type="button"
                  onClick={onEndDay}
                  className="px-4 py-2.5 rounded bg-[#d4a652] text-[#142920] font-semibold text-xs hover:bg-[#e3ba6c] transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <CalendarCheck className="w-4 h-4" />
                  End Day &amp; Report
                </button>
              </div>
            </div>
          )}

          {tab === 'upgrades' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {STORE_UPGRADES.map((upg) => {
                const owned = stats.unlockedUpgrades.includes(upg.id);
                const canAfford = stats.cashBalance + 0.0001 >= upg.cost;
                return (
                  <div
                    key={upg.id}
                    className={`p-5 rounded border flex flex-col justify-between gap-4 ${
                      owned
                        ? 'bg-[#172d23] border-[#56a67c]/40'
                        : 'bg-[#101c17] border-white/12'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <h3 className="font-display font-semibold text-base text-[#f5f2ea]">
                          {upg.name}
                        </h3>
                        <span className="font-mono-num text-sm font-semibold text-[#e7c976] shrink-0">
                          {owned ? 'Owned' : `$${upg.cost}`}
                        </span>
                      </div>
                      <p className="text-xs text-[#b5c9bc] leading-relaxed">{upg.description}</p>
                    </div>

                    {owned ? (
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#7cc49b]">
                        <Check className="w-4 h-4" />
                        Active in your supermarket
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyUpgrade(upg.id)}
                        className={`w-full py-2.5 rounded text-xs font-semibold transition-colors ${
                          canAfford
                            ? 'bg-[#f4efe4] text-[#142920] hover:bg-white cursor-pointer'
                            : 'bg-white/10 text-white/40 cursor-not-allowed'
                        }`}
                      >
                        {canAfford ? `Buy Upgrade ($${upg.cost})` : `Need $${upg.cost}`}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
