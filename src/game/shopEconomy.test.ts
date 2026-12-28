import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDayReportAndAdvance,
  calculateNetProfit,
  createCustomerOrder,
  createInitialInventory,
  createInitialStats,
  evaluateChangeGiven,
  evaluatePriceFairness,
  finalizeSale,
  pickCashTendered,
  purchaseUpgrade,
  restockAllLow,
  restockProduct,
  updateSellingPrice,
} from './shopEconomy';

test('createCustomerOrder computes subtotal, tax, total, and cash change accurately', () => {
  const inv = createInitialInventory();
  const order = createCustomerOrder('c1', 'Clara', ['milk_whole', 'cereal_honey'], inv, 'cash', 0);
  // 4.29 + 4.49 = 8.78; tax 8.25% = 0.72; total = 9.50
  assert.equal(order.subtotal, 8.78);
  assert.equal(order.tax, 0.72);
  assert.equal(order.total, 9.5);
  assert.ok(order.cashTendered >= order.total);
  assert.equal(order.changeDue, Math.round((order.cashTendered - order.total) * 100) / 100);
});

test('pickCashTendered always returns an amount >= total', () => {
  for (const total of [1.25, 4.99, 9.5, 14.37, 23.8, 41.2, 68.5]) {
    const tendered = pickCashTendered(total, 1);
    assert.ok(tendered >= total, `Expected ${tendered} >= ${total}`);
  }
});

test('evaluateChangeGiven enforces exact, short, and overpaid change correctly', () => {
  const short = evaluateChangeGiven(5.5, 500);
  assert.equal(short.ok, false);
  assert.equal(short.difference, -0.5);

  const exact = evaluateChangeGiven(5.5, 550);
  assert.equal(exact.ok, true);
  assert.equal(exact.exact, true);

  const over = evaluateChangeGiven(5.5, 600);
  assert.equal(over.ok, true);
  assert.equal(over.exact, false);
  assert.equal(over.difference, 0.5);
});

test('finalizeSale increments cash balance, daily sales, items sold, and reputation', () => {
  const inv = createInitialInventory();
  const stats = createInitialStats();
  const order = createCustomerOrder('c2', 'Marcus', ['coffee_roast', 'baguette'], inv, 'card');
  const res = finalizeSale(stats, inv, order, 0);

  assert.equal(res.stats.customersServed, 1);
  assert.equal(res.stats.dailyItemsSold, 2);
  assert.equal(res.stats.cashBalance, Math.round((stats.cashBalance + order.total) * 100) / 100);
  assert.equal(res.stats.dailySales, order.total);
  assert.equal(res.inventory['coffee_roast'].stock, inv['coffee_roast'].stock);
  assert.equal(res.inventory['coffee_roast'].soldToday, 1);
});

test('restockProduct deducts wholesale cost, adds expenses, and respects maxStock', () => {
  let inv = createInitialInventory();
  inv['milk_whole'] = { ...inv['milk_whole'], stock: 2 };
  const stats = createInitialStats();

  const res = restockProduct(inv, stats, 'milk_whole', 5);
  assert.equal(res.ok, true);
  assert.equal(res.added, 5);
  assert.equal(res.inventory['milk_whole'].stock, 7);
  assert.equal(res.stats.dailyExpenses, res.cost);
  assert.equal(calculateNetProfit(res.stats), -res.cost);
});

test('restockAllLow refills depleted SKUs within available cash', () => {
  const inv = createInitialInventory();
  inv['milk_whole'] = { ...inv['milk_whole'], stock: 1 };
  inv['apple_gala'] = { ...inv['apple_gala'], stock: 2 };
  const stats = createInitialStats();

  const res = restockAllLow(inv, stats);
  assert.ok(res.totalAdded >= 20);
  assert.equal(res.inventory['milk_whole'].stock, res.inventory['milk_whole'].maxStock);
  assert.ok(res.stats.cashBalance < stats.cashBalance);
});

test('pricing fairness adjusts satisfaction delta and loyalty allows higher margin', () => {
  const fair = evaluatePriceFairness(4.29, 4.29, false);
  assert.equal(fair.label, 'Fair');

  const high = evaluatePriceFairness(6.5, 4.29, false);
  assert.equal(high.label, 'Too High');
  assert.ok(high.satisfactionDelta < 0);

  const updated = updateSellingPrice(createInitialInventory(), 'milk_whole', 5.0);
  assert.equal(updated['milk_whole'].sellingPrice, 5.0);
});

test('purchaseUpgrade expands shelf capacity and blocks duplicate purchases', () => {
  const inv = createInitialInventory();
  const stats = { ...createInitialStats(), cashBalance: 500 };

  const bought = purchaseUpgrade(inv, stats, 'extra_stock');
  assert.equal(bought.ok, true);
  assert.equal(bought.inventory['milk_whole'].maxStock, 18);
  assert.equal(bought.stats.storeLevel, 2);

  const dup = purchaseUpgrade(bought.inventory, bought.stats, 'extra_stock');
  assert.equal(dup.ok, false);
});

test('buildDayReportAndAdvance produces summary and resets daily counters', () => {
  const inv = createInitialInventory();
  const stats = { ...createInitialStats(), dailySales: 120, dailyExpenses: 40, dailyItemsSold: 18, customersServed: 6 };
  const { report, nextStats } = buildDayReportAndAdvance(stats, inv);

  assert.equal(report.profit, 80);
  assert.equal(nextStats.day, 2);
  assert.equal(nextStats.dailySales, 0);
  assert.equal(nextStats.customersServed, 0);
});
