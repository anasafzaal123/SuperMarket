import { PRODUCT_CATALOG, SKU_BY_ID, TAX_RATE, type ProductSku } from './worldLayout';

export interface InventoryItem {
  skuId: string;
  stock: number;
  maxStock: number;
  wholesaleCost: number;
  sellingPrice: number;
  marketPrice: number;
  soldToday: number;
}

export type UpgradeId = 'checkout_belt' | 'extra_stock' | 'store_expansion' | 'loyalty_sign';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  description: string;
  cost: number;
}

export const STORE_UPGRADES: UpgradeDef[] = [
  {
    id: 'checkout_belt',
    name: 'Pro Laser Scanner',
    description: 'Boosts scan speed bonus and increases customer patience at checkout.',
    cost: 140,
  },
  {
    id: 'extra_stock',
    name: 'Deep Shelf Racks',
    description: 'Increases maximum shelf capacity by 50% across all products.',
    cost: 190,
  },
  {
    id: 'loyalty_sign',
    name: 'Loyalty Signage',
    description: 'Raises customer satisfaction and lets you charge higher margins.',
    cost: 240,
  },
  {
    id: 'store_expansion',
    name: 'Store Expansion',
    description: 'Attracts more shoppers faster and expands store floor capacity.',
    cost: 320,
  },
];

export type PaymentMethod = 'cash' | 'card';

export interface CheckoutItem {
  id: string;
  skuId: string;
  name: string;
  unitPrice: number;
  scanned: boolean;
}

export interface ActiveCustomerOrder {
  customerId: string;
  customerName: string;
  items: CheckoutItem[];
  paymentMethod: PaymentMethod;
  subtotal: number;
  tax: number;
  total: number;
  cashTendered: number; // 0 when card
  changeDue: number;    // 0 when card
  changeGivenCents: number;
  patience: number;     // 0..100
}

export interface ShopStats {
  day: number;
  cashBalance: number;
  dailySales: number;
  dailyExpenses: number;
  dailyItemsSold: number;
  reputation: number; // 0..100
  customersServed: number;
  customersLost: number;
  totalLifetimeSales: number;
  storeLevel: number;
  unlockedUpgrades: UpgradeId[];
}

export interface DaySummaryReport {
  day: number;
  sales: number;
  expenses: number;
  profit: number;
  itemsSold: number;
  customersServed: number;
  reputation: number;
}

export const SAVE_STORAGE_KEY = 'supermarket_empire_save_v1';

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function createInitialInventory(): Record<string, InventoryItem> {
  const inv: Record<string, InventoryItem> = {};
  for (const sku of PRODUCT_CATALOG) {
    const wholesale = roundMoney(sku.price * 0.58);
    inv[sku.id] = {
      skuId: sku.id,
      stock: 10,
      maxStock: 12,
      wholesaleCost: wholesale,
      sellingPrice: sku.price,
      marketPrice: sku.price,
      soldToday: 0,
    };
  }
  return inv;
}

export function createInitialStats(): ShopStats {
  return {
    day: 1,
    cashBalance: 240.0,
    dailySales: 0,
    dailyExpenses: 0,
    dailyItemsSold: 0,
    reputation: 74,
    customersServed: 0,
    customersLost: 0,
    totalLifetimeSales: 0,
    storeLevel: 1,
    unlockedUpgrades: [],
  };
}

export function calculateNetProfit(stats: ShopStats): number {
  return roundMoney(stats.dailySales - stats.dailyExpenses);
}

export interface PriceFairness {
  label: 'Deal' | 'Fair' | 'Pricey' | 'Too High';
  ratio: number;
  satisfactionDelta: number;
  buyChance: number;
}

export function evaluatePriceFairness(
  sellingPrice: number,
  marketPrice: number,
  hasLoyalty = false
): PriceFairness {
  const safeMarket = Math.max(0.01, marketPrice);
  const ratio = sellingPrice / safeMarket;
  const bonus = hasLoyalty ? 0.08 : 0;

  if (ratio <= 0.94 + bonus) {
    return { label: 'Deal', ratio, satisfactionDelta: 4, buyChance: 1.0 };
  }
  if (ratio <= 1.08 + bonus) {
    return { label: 'Fair', ratio, satisfactionDelta: 2, buyChance: 0.96 };
  }
  if (ratio <= 1.24 + bonus) {
    return { label: 'Pricey', ratio, satisfactionDelta: -2, buyChance: 0.72 };
  }
  return { label: 'Too High', ratio, satisfactionDelta: -7, buyChance: 0.35 };
}

export function updateSellingPrice(
  inventory: Record<string, InventoryItem>,
  skuId: string,
  newPrice: number
): Record<string, InventoryItem> {
  const existing = inventory[skuId];
  if (!existing) return inventory;
  const clamped = roundMoney(Math.max(0.25, Math.min(99.99, newPrice)));
  return {
    ...inventory,
    [skuId]: {
      ...existing,
      sellingPrice: clamped,
    },
  };
}

export function restockProduct(
  inventory: Record<string, InventoryItem>,
  stats: ShopStats,
  skuId: string,
  requestedQty: number
): { ok: boolean; inventory: Record<string, InventoryItem>; stats: ShopStats; cost: number; added: number; reason?: string } {
  const item = inventory[skuId];
  if (!item) {
    return { ok: false, inventory, stats, cost: 0, added: 0, reason: 'Unknown product' };
  }
  const space = Math.max(0, item.maxStock - item.stock);
  const added = Math.min(space, Math.max(0, Math.floor(requestedQty)));
  if (added <= 0) {
    return { ok: false, inventory, stats, cost: 0, added: 0, reason: 'Shelf is already full' };
  }
  const cost = roundMoney(added * item.wholesaleCost);
  if (stats.cashBalance + 0.0001 < cost) {
    return { ok: false, inventory, stats, cost, added: 0, reason: `Need $${cost.toFixed(2)} cash` };
  }

  return {
    ok: true,
    cost,
    added,
    inventory: {
      ...inventory,
      [skuId]: {
        ...item,
        stock: item.stock + added,
      },
    },
    stats: {
      ...stats,
      cashBalance: roundMoney(stats.cashBalance - cost),
      dailyExpenses: roundMoney(stats.dailyExpenses + cost),
    },
  };
}

export function restockAllLow(
  inventory: Record<string, InventoryItem>,
  stats: ShopStats,
  thresholdRatio = 0.5
): { inventory: Record<string, InventoryItem>; stats: ShopStats; totalAdded: number; totalCost: number } {
  let curInv = { ...inventory };
  let curStats = { ...stats };
  let totalAdded = 0;
  let totalCost = 0;

  for (const skuId of Object.keys(curInv)) {
    const item = curInv[skuId];
    if (item.stock <= Math.ceil(item.maxStock * thresholdRatio)) {
      const need = item.maxStock - item.stock;
      const res = restockProduct(curInv, curStats, skuId, need);
      if (res.ok) {
        curInv = res.inventory;
        curStats = res.stats;
        totalAdded += res.added;
        totalCost = roundMoney(totalCost + res.cost);
      }
    }
  }
  return { inventory: curInv, stats: curStats, totalAdded, totalCost };
}

export function purchaseUpgrade(
  inventory: Record<string, InventoryItem>,
  stats: ShopStats,
  upgradeId: UpgradeId
): { ok: boolean; inventory: Record<string, InventoryItem>; stats: ShopStats; reason?: string } {
  const def = STORE_UPGRADES.find((u) => u.id === upgradeId);
  if (!def) return { ok: false, inventory, stats, reason: 'Invalid upgrade' };
  if (stats.unlockedUpgrades.includes(upgradeId)) {
    return { ok: false, inventory, stats, reason: 'Already owned' };
  }
  if (stats.cashBalance + 0.0001 < def.cost) {
    return { ok: false, inventory, stats, reason: `Need $${def.cost.toFixed(2)}` };
  }

  let nextInv = inventory;
  if (upgradeId === 'extra_stock') {
    nextInv = {};
    for (const [id, item] of Object.entries(inventory)) {
      nextInv[id] = {
        ...item,
        maxStock: Math.round(item.maxStock * 1.5),
      };
    }
  }

  const nextUpgrades = [...stats.unlockedUpgrades, upgradeId];
  return {
    ok: true,
    inventory: nextInv,
    stats: {
      ...stats,
      cashBalance: roundMoney(stats.cashBalance - def.cost),
      dailyExpenses: roundMoney(stats.dailyExpenses + def.cost),
      unlockedUpgrades: nextUpgrades,
      storeLevel: 1 + nextUpgrades.length,
      reputation: Math.min(100, stats.reputation + 4),
    },
  };
}

export function calculateOrderTotals(items: CheckoutItem[]): {
  subtotal: number;
  tax: number;
  total: number;
} {
  let subtotal = 0;
  for (const item of items) {
    subtotal += item.unitPrice;
  }
  subtotal = roundMoney(subtotal);
  const tax = roundMoney(subtotal * TAX_RATE);
  const total = roundMoney(subtotal + tax);
  return { subtotal, tax, total };
}

/**
 * Chooses realistic bill payment tendered by a cash customer (always >= total).
 */
export function pickCashTendered(total: number, seed = 0): number {
  const roundedUpDollar = Math.ceil(total);
  const options: number[] = [];
  for (const bill of [5, 10, 20, 40, 50, 100]) {
    if (bill >= total) options.push(bill);
  }
  // Occasionally pay with exact dollar + $10 or next $5 multiple
  const nextFive = Math.ceil(total / 5) * 5;
  if (nextFive >= total && !options.includes(nextFive)) options.unshift(nextFive);
  if (roundedUpDollar >= total && !options.includes(roundedUpDollar)) options.push(roundedUpDollar);

  if (options.length === 0) return Math.ceil(total / 10) * 10;
  const idx = Math.abs(Math.floor(seed)) % Math.min(3, options.length);
  return options[idx];
}

export function createCustomerOrder(
  customerId: string,
  customerName: string,
  pickedSkuIds: string[],
  inventory: Record<string, InventoryItem>,
  paymentMethod: PaymentMethod,
  seed = 0
): ActiveCustomerOrder {
  const items: CheckoutItem[] = pickedSkuIds.map((skuId, idx) => {
    const sku: ProductSku | undefined = SKU_BY_ID[skuId];
    const inv = inventory[skuId];
    const unitPrice = inv ? inv.sellingPrice : sku?.price ?? 2.99;
    return {
      id: `${customerId}_${idx}_${skuId}`,
      skuId,
      name: sku?.name ?? skuId,
      unitPrice: roundMoney(unitPrice),
      scanned: false,
    };
  });

  const { subtotal, tax, total } = calculateOrderTotals(items);
  const cashTendered = paymentMethod === 'cash' ? pickCashTendered(total, seed) : 0;
  const changeDue = paymentMethod === 'cash' ? roundMoney(Math.max(0, cashTendered - total)) : 0;

  return {
    customerId,
    customerName,
    items,
    paymentMethod,
    subtotal,
    tax,
    total,
    cashTendered,
    changeDue,
    changeGivenCents: 0,
    patience: 100,
  };
}

export interface ChangeCheckResult {
  ok: boolean;
  exact: boolean;
  changeGiven: number;
  difference: number; // positive = overpaid, negative = short
  message: string;
}

export function evaluateChangeGiven(changeDue: number, changeGivenCents: number): ChangeCheckResult {
  const changeGiven = roundMoney(changeGivenCents / 100);
  const diff = roundMoney(changeGiven - changeDue);

  if (Math.abs(diff) < 0.005) {
    return {
      ok: true,
      exact: true,
      changeGiven,
      difference: 0,
      message: 'Exact change! Customer delighted.',
    };
  }
  if (diff < 0) {
    return {
      ok: false,
      exact: false,
      changeGiven,
      difference: diff,
      message: `Short by $${Math.abs(diff).toFixed(2)}. Add more change.`,
    };
  }
  return {
    ok: true,
    exact: false,
    changeGiven,
    difference: diff,
    message: `Overpaid by $${diff.toFixed(2)} (deducted from profit).`,
  };
}

export function finalizeSale(
  stats: ShopStats,
  inventory: Record<string, InventoryItem>,
  order: ActiveCustomerOrder,
  overpayLoss = 0
): { stats: ShopStats; inventory: Record<string, InventoryItem>; satisfactionGain: number } {
  const hasLoyalty = stats.unlockedUpgrades.includes('loyalty_sign');
  let priceSatSum = 0;
  const nextInv: Record<string, InventoryItem> = { ...inventory };

  for (const item of order.items) {
    const inv = nextInv[item.skuId];
    if (inv) {
      priceSatSum += evaluatePriceFairness(inv.sellingPrice, inv.marketPrice, hasLoyalty).satisfactionDelta;
      nextInv[item.skuId] = {
        ...inv,
        soldToday: inv.soldToday + 1,
      };
    }
  }

  const avgPriceSat = order.items.length > 0 ? priceSatSum / order.items.length : 1;
  const patienceBonus = order.patience > 65 ? 2 : order.patience < 25 ? -2 : 0;
  const exactBonus = order.paymentMethod === 'cash' && overpayLoss === 0 ? 1 : overpayLoss > 0 ? -1 : 0;
  const satisfactionGain = Math.round(avgPriceSat + patienceBonus + exactBonus);

  const netCashIn = roundMoney(order.total - Math.max(0, overpayLoss));

  return {
    satisfactionGain,
    inventory: nextInv,
    stats: {
      ...stats,
      cashBalance: roundMoney(stats.cashBalance + netCashIn),
      dailySales: roundMoney(stats.dailySales + order.total),
      dailyExpenses: roundMoney(stats.dailyExpenses + Math.max(0, overpayLoss)),
      dailyItemsSold: stats.dailyItemsSold + order.items.length,
      customersServed: stats.customersServed + 1,
      totalLifetimeSales: roundMoney(stats.totalLifetimeSales + order.total),
      reputation: Math.max(5, Math.min(100, stats.reputation + satisfactionGain)),
    },
  };
}

export function buildDayReportAndAdvance(
  stats: ShopStats,
  inventory: Record<string, InventoryItem>
): { report: DaySummaryReport; nextStats: ShopStats; nextInventory: Record<string, InventoryItem> } {
  const report: DaySummaryReport = {
    day: stats.day,
    sales: stats.dailySales,
    expenses: stats.dailyExpenses,
    profit: calculateNetProfit(stats),
    itemsSold: stats.dailyItemsSold,
    customersServed: stats.customersServed,
    reputation: stats.reputation,
  };

  // Fixed daily rent/electricity utility fee scaled mildly by level
  const dailyRent = 15 + (stats.storeLevel - 1) * 5;
  const nextInventory: Record<string, InventoryItem> = {};
  for (const [id, item] of Object.entries(inventory)) {
    nextInventory[id] = { ...item, soldToday: 0 };
  }

  return {
    report,
    nextInventory,
    nextStats: {
      ...stats,
      day: stats.day + 1,
      cashBalance: roundMoney(Math.max(0, stats.cashBalance - dailyRent)),
      dailySales: 0,
      dailyExpenses: dailyRent,
      dailyItemsSold: 0,
      customersServed: 0,
      customersLost: 0,
    },
  };
}

export function getLowStockCount(inventory: Record<string, InventoryItem>): number {
  let count = 0;
  for (const item of Object.values(inventory)) {
    if (item.stock <= Math.max(2, Math.floor(item.maxStock * 0.3))) count++;
  }
  return count;
}

export function saveGameProgress(stats: ShopStats, inventory: Record<string, InventoryItem>): void {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify({ stats, inventory }));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadGameProgress(): { stats: ShopStats; inventory: Record<string, InventoryItem> } | null {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.stats || !parsed?.inventory) return null;
    return {
      stats: { ...createInitialStats(), ...parsed.stats },
      inventory: { ...createInitialInventory(), ...parsed.inventory },
    };
  } catch {
    return null;
  }
}
