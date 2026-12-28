/**
 * Pure supermarket layout, SKU catalog, collision math, and receipt calculations.
 * Intentionally free of Three.js imports so it can be unit tested directly with node:test.
 */

export const STORE_BOUNDS = {
  minX: -14.6,
  maxX: 14.6,
  minZ: -11.6,
  maxZ: 11.6,
  exteriorMaxZ: 28,
  ceilingHeight: 4.6,
} as const;

export const PLAYER_CONFIG = {
  radius: 0.36,
  eyeHeight: 1.66,
  crouchEyeHeight: 1.12,
  walkSpeed: 3.1,
  sprintSpeed: 5.0,
  crouchSpeed: 1.75,
  spawnX: 0.0,
  spawnZ: 9.6,
  spawnYaw: 0.0, // Looking toward -Z (straight into the main sunlit aisles & glass coolers)
} as const;

export type ProductShape =
  | 'carton'
  | 'jug'
  | 'bottle'
  | 'can'
  | 'jar'
  | 'chipbag'
  | 'detergent'
  | 'box_tall'
  | 'box_wide'
  | 'apple'
  | 'orange'
  | 'banana'
  | 'watermelon'
  | 'lettuce'
  | 'baguette'
  | 'croissant'
  | 'pizza'
  | 'icecream'
  | 'coffee';

export interface ProductSku {
  id: string;
  name: string;
  brand: string;
  size: string;
  category: 'Breakfast' | 'Pantry' | 'Snacks' | 'Home Care' | 'Dairy' | 'Produce' | 'Bakery' | 'Frozen' | 'Beverages';
  price: number;
  shape: ProductShape;
  width: number;
  height: number;
  depth: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  barcode: string;
}

export const PRODUCT_CATALOG: ProductSku[] = [
  // Dairy & Refrigerated
  {
    id: 'milk_whole',
    name: 'Whole Milk',
    brand: 'MeadowVale',
    size: '1 gal',
    category: 'Dairy',
    price: 4.29,
    shape: 'jug',
    width: 0.16,
    height: 0.27,
    depth: 0.16,
    primaryColor: '#f6f5f0',
    secondaryColor: '#2563eb',
    accentColor: '#93c5fd',
    barcode: '0142001001',
  },
  {
    id: 'oj_fresh',
    name: 'Orange Juice',
    brand: 'SunPress',
    size: '1.5 L',
    category: 'Dairy',
    price: 4.99,
    shape: 'carton',
    width: 0.105,
    height: 0.26,
    depth: 0.105,
    primaryColor: '#f5821f',
    secondaryColor: '#ffffff',
    accentColor: '#1f7a43',
    barcode: '0142001002',
  },
  {
    id: 'oat_milk',
    name: 'Barista Oat Milk',
    brand: 'Oatlyke',
    size: '1 L',
    category: 'Dairy',
    price: 3.79,
    shape: 'carton',
    width: 0.095,
    height: 0.245,
    depth: 0.095,
    primaryColor: '#e8e0cf',
    secondaryColor: '#2e3832',
    accentColor: '#c48f3d',
    barcode: '0142001003',
  },
  {
    id: 'spring_water',
    name: 'Alpine Water',
    brand: 'ClearPeak',
    size: '1 L',
    category: 'Beverages',
    price: 1.89,
    shape: 'bottle',
    width: 0.085,
    height: 0.26,
    depth: 0.085,
    primaryColor: '#cfe8f7',
    secondaryColor: '#145a9e',
    accentColor: '#ffffff',
    barcode: '0142001004',
  },
  {
    id: 'pizza_margherita',
    name: 'Margherita Pizza',
    brand: 'Forno Nero',
    size: '420 g',
    category: 'Frozen',
    price: 6.49,
    shape: 'pizza',
    width: 0.28,
    height: 0.045,
    depth: 0.28,
    primaryColor: '#b33226',
    secondaryColor: '#f4efe6',
    accentColor: '#2b6e44',
    barcode: '0142001005',
  },
  {
    id: 'icecream_vanilla',
    name: 'Vanilla Bean Gelato',
    brand: 'Crema Viva',
    size: '500 ml',
    category: 'Frozen',
    price: 5.29,
    shape: 'icecream',
    width: 0.125,
    height: 0.125,
    depth: 0.125,
    primaryColor: '#f2e8d5',
    secondaryColor: '#3a4f7a',
    accentColor: '#d4a13f',
    barcode: '0142001006',
  },

  // Aisle 1: Breakfast & Cereal
  {
    id: 'cereal_honey',
    name: 'Honey Oat Loops',
    brand: 'GoldGrain',
    size: '510 g',
    category: 'Breakfast',
    price: 4.49,
    shape: 'box_tall',
    width: 0.21,
    height: 0.30,
    depth: 0.075,
    primaryColor: '#eab308',
    secondaryColor: '#7c2d12',
    accentColor: '#fef9c3',
    barcode: '0142002001',
  },
  {
    id: 'cereal_berry',
    name: 'Berry Crunch Flakes',
    brand: 'NorthMill',
    size: '450 g',
    category: 'Breakfast',
    price: 4.79,
    shape: 'box_tall',
    width: 0.21,
    height: 0.30,
    depth: 0.075,
    primaryColor: '#9f1239',
    secondaryColor: '#fff1f2',
    accentColor: '#f59e0b',
    barcode: '0142002002',
  },
  {
    id: 'cereal_cocoa',
    name: 'Cocoa Puffs Granola',
    brand: 'HearthCo',
    size: '480 g',
    category: 'Breakfast',
    price: 4.99,
    shape: 'box_tall',
    width: 0.21,
    height: 0.29,
    depth: 0.08,
    primaryColor: '#3f2718',
    secondaryColor: '#d6a46d',
    accentColor: '#f8fafc',
    barcode: '0142002003',
  },
  {
    id: 'coffee_roast',
    name: 'House Blend Coffee',
    brand: 'RoastWorks',
    size: '340 g',
    category: 'Breakfast',
    price: 8.99,
    shape: 'coffee',
    width: 0.11,
    height: 0.21,
    depth: 0.075,
    primaryColor: '#1f2428',
    secondaryColor: '#c9975a',
    accentColor: '#efe7d8',
    barcode: '0142002004',
  },

  // Aisle 2: Pantry, Pasta, Canned Goods & Oils
  {
    id: 'soup_tomato',
    name: 'Roasted Tomato Soup',
    brand: 'KitchenBell',
    size: '400 g',
    category: 'Pantry',
    price: 2.29,
    shape: 'can',
    width: 0.095,
    height: 0.135,
    depth: 0.095,
    primaryColor: '#c8342a',
    secondaryColor: '#faf5ec',
    accentColor: '#d9a441',
    barcode: '0142003001',
  },
  {
    id: 'beans_black',
    name: 'Organic Black Beans',
    brand: 'GreenField',
    size: '425 g',
    category: 'Pantry',
    price: 1.79,
    shape: 'can',
    width: 0.095,
    height: 0.135,
    depth: 0.095,
    primaryColor: '#27313d',
    secondaryColor: '#3f8f5f',
    accentColor: '#f3efe6',
    barcode: '0142003002',
  },
  {
    id: 'sauce_marinara',
    name: 'San Marzano Marinara',
    brand: 'Villa Rosa',
    size: '680 g',
    category: 'Pantry',
    price: 5.49,
    shape: 'jar',
    width: 0.105,
    height: 0.185,
    depth: 0.105,
    primaryColor: '#b3281d',
    secondaryColor: '#f8f2e4',
    accentColor: '#245c38',
    barcode: '0142003003',
  },
  {
    id: 'olive_oil',
    name: 'Extra Virgin Olive Oil',
    brand: 'Olea Sol',
    size: '750 ml',
    category: 'Pantry',
    price: 11.49,
    shape: 'bottle',
    width: 0.095,
    height: 0.285,
    depth: 0.095,
    primaryColor: '#3e5225',
    secondaryColor: '#f4ecd8',
    accentColor: '#b58d33',
    barcode: '0142003004',
  },
  {
    id: 'pasta_spaghetti',
    name: 'Bronze-Cut Spaghetti',
    brand: 'Piazza D’Oro',
    size: '500 g',
    category: 'Pantry',
    price: 2.89,
    shape: 'box_wide',
    width: 0.26,
    height: 0.085,
    depth: 0.075,
    primaryColor: '#1e3a6e',
    secondaryColor: '#e7c162',
    accentColor: '#ffffff',
    barcode: '0142003005',
  },

  // Aisle 3: Snacks & Drinks
  {
    id: 'chips_seasalt',
    name: 'Kettle Sea Salt Chips',
    brand: 'CrispMill',
    size: '200 g',
    category: 'Snacks',
    price: 3.99,
    shape: 'chipbag',
    width: 0.19,
    height: 0.26,
    depth: 0.095,
    primaryColor: '#2274a5',
    secondaryColor: '#f6f8fa',
    accentColor: '#f4c542',
    barcode: '0142004001',
  },
  {
    id: 'chips_bbq',
    name: 'Smoked Paprika Chips',
    brand: 'CrispMill',
    size: '200 g',
    category: 'Snacks',
    price: 3.99,
    shape: 'chipbag',
    width: 0.19,
    height: 0.26,
    depth: 0.095,
    primaryColor: '#b83b26',
    secondaryColor: '#1d1d1f',
    accentColor: '#f5b841',
    barcode: '0142004002',
  },
  {
    id: 'chips_lime',
    name: 'Lime & Chili Tortillas',
    brand: 'SolMesa',
    size: '220 g',
    category: 'Snacks',
    price: 4.19,
    shape: 'chipbag',
    width: 0.19,
    height: 0.26,
    depth: 0.095,
    primaryColor: '#257d4a',
    secondaryColor: '#f4f7f2',
    accentColor: '#e3a529',
    barcode: '0142004003',
  },
  {
    id: 'soda_cola',
    name: 'Craft Cola Can',
    brand: 'FizzyPop',
    size: '355 ml',
    category: 'Beverages',
    price: 1.49,
    shape: 'can',
    width: 0.08,
    height: 0.14,
    depth: 0.08,
    primaryColor: '#b91c1c',
    secondaryColor: '#f8fafc',
    accentColor: '#111827',
    barcode: '0142004004',
  },
  {
    id: 'cookies_choco',
    name: 'Sea Salt Choco Cookies',
    brand: 'BakeHouse',
    size: '280 g',
    category: 'Snacks',
    price: 4.59,
    shape: 'box_wide',
    width: 0.22,
    height: 0.12,
    depth: 0.085,
    primaryColor: '#2b477a',
    secondaryColor: '#f5efe6',
    accentColor: '#b87d3b',
    barcode: '0142004005',
  },

  // Aisle 4: Home & Personal Care
  {
    id: 'detergent_blue',
    name: 'Liquid Laundry Soap',
    brand: 'FreshWave',
    size: '1.8 L',
    category: 'Home Care',
    price: 9.99,
    shape: 'detergent',
    width: 0.175,
    height: 0.285,
    depth: 0.115,
    primaryColor: '#2563a6',
    secondaryColor: '#ffffff',
    accentColor: '#f97316',
    barcode: '0142005001',
  },
  {
    id: 'detergent_green',
    name: 'Botanical Wash',
    brand: 'PureLeaf',
    size: '1.5 L',
    category: 'Home Care',
    price: 10.49,
    shape: 'detergent',
    width: 0.175,
    height: 0.285,
    depth: 0.115,
    primaryColor: '#247353',
    secondaryColor: '#f0f7f2',
    accentColor: '#d9a441',
    barcode: '0142005002',
  },
  {
    id: 'dish_soap',
    name: 'Citrus Dish Liquid',
    brand: 'BrightClean',
    size: '700 ml',
    category: 'Home Care',
    price: 3.49,
    shape: 'bottle',
    width: 0.095,
    height: 0.25,
    depth: 0.095,
    primaryColor: '#e6b831',
    secondaryColor: '#ffffff',
    accentColor: '#1f6f50',
    barcode: '0142005003',
  },

  // Produce
  {
    id: 'apple_gala',
    name: 'Honeycrisp Apples',
    brand: 'Orchard Select',
    size: 'each',
    category: 'Produce',
    price: 0.99,
    shape: 'apple',
    width: 0.1,
    height: 0.1,
    depth: 0.1,
    primaryColor: '#b92b27',
    secondaryColor: '#e3b23c',
    accentColor: '#3f5a2b',
    barcode: '0142006001',
  },
  {
    id: 'orange_navel',
    name: 'Navel Oranges',
    brand: 'Citrus Grove',
    size: 'each',
    category: 'Produce',
    price: 0.89,
    shape: 'orange',
    width: 0.1,
    height: 0.1,
    depth: 0.1,
    primaryColor: '#e6781e',
    secondaryColor: '#f5a623',
    accentColor: '#2d5a27',
    barcode: '0142006002',
  },
  {
    id: 'banana_bunch',
    name: 'Organic Bananas',
    brand: 'TropicSun',
    size: 'bunch',
    category: 'Produce',
    price: 1.49,
    shape: 'banana',
    width: 0.18,
    height: 0.12,
    depth: 0.14,
    primaryColor: '#e8c42a',
    secondaryColor: '#8d6e2d',
    accentColor: '#5c7c29',
    barcode: '0142006003',
  },
  {
    id: 'watermelon',
    name: 'Seedless Watermelon',
    brand: 'FarmDirect',
    size: 'each',
    category: 'Produce',
    price: 5.99,
    shape: 'watermelon',
    width: 0.28,
    height: 0.22,
    depth: 0.24,
    primaryColor: '#2b5e2e',
    secondaryColor: '#4e8a48',
    accentColor: '#1a3a1d',
    barcode: '0142006004',
  },
  {
    id: 'lettuce_head',
    name: 'Crisp Romaine Head',
    brand: 'Valley Greens',
    size: 'each',
    category: 'Produce',
    price: 2.19,
    shape: 'lettuce',
    width: 0.16,
    height: 0.14,
    depth: 0.16,
    primaryColor: '#4d8b31',
    secondaryColor: '#86ba5c',
    accentColor: '#2c521c',
    barcode: '0142006005',
  },

  // Bakery
  {
    id: 'baguette',
    name: 'French Baguette',
    brand: 'Artisan Bake',
    size: '250 g',
    category: 'Bakery',
    price: 2.99,
    shape: 'baguette',
    width: 0.44,
    height: 0.08,
    depth: 0.1,
    primaryColor: '#c48742',
    secondaryColor: '#e3bc84',
    accentColor: '#87511e',
    barcode: '0142007001',
  },
  {
    id: 'croissant',
    name: 'Butter Croissant',
    brand: 'Artisan Bake',
    size: 'each',
    category: 'Bakery',
    price: 2.49,
    shape: 'croissant',
    width: 0.14,
    height: 0.065,
    depth: 0.09,
    primaryColor: '#c98536',
    secondaryColor: '#e8b66c',
    accentColor: '#8b4d1b',
    barcode: '0142007002',
  },
];

export const SKU_BY_ID: Record<string, ProductSku> = Object.fromEntries(
  PRODUCT_CATALOG.map((sku) => [sku.id, sku])
);

export interface ColliderAABB {
  id: string;
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

export interface AisleDef {
  id: string;
  number: string;
  label: string;
  subtitle: string;
  x: number;
  zStart: number;
  zEnd: number;
  width: number;
  height: number;
  westSkus: string[];
  eastSkus: string[];
  endcapSku: string;
}

export const AISLES: AisleDef[] = [
  {
    id: 'aisle_1',
    number: '1',
    label: 'Breakfast & Coffee',
    subtitle: 'Cereals · Granola · Roast Coffee',
    x: -6.4,
    zStart: -6.8,
    zEnd: 2.4,
    width: 1.06,
    height: 2.15,
    westSkus: ['cereal_honey', 'cereal_berry', 'cereal_cocoa', 'coffee_roast'],
    eastSkus: ['cereal_cocoa', 'coffee_roast', 'cereal_honey', 'cereal_berry'],
    endcapSku: 'coffee_roast',
  },
  {
    id: 'aisle_2',
    number: '2',
    label: 'Pasta & Pantry',
    subtitle: 'Sauces · Oils · Canned Goods',
    x: -2.2,
    zStart: -6.8,
    zEnd: 2.4,
    width: 1.06,
    height: 2.15,
    westSkus: ['soup_tomato', 'beans_black', 'sauce_marinara', 'pasta_spaghetti'],
    eastSkus: ['olive_oil', 'sauce_marinara', 'pasta_spaghetti', 'soup_tomato'],
    endcapSku: 'olive_oil',
  },
  {
    id: 'aisle_3',
    number: '3',
    label: 'Snacks & Drinks',
    subtitle: 'Chips · Cookies · Sparkling Cans',
    x: 2.2,
    zStart: -6.8,
    zEnd: 2.4,
    width: 1.06,
    height: 2.15,
    westSkus: ['chips_seasalt', 'chips_bbq', 'chips_lime', 'cookies_choco'],
    eastSkus: ['soda_cola', 'chips_seasalt', 'cookies_choco', 'chips_bbq'],
    endcapSku: 'chips_seasalt',
  },
  {
    id: 'aisle_4',
    number: '4',
    label: 'Home & Care',
    subtitle: 'Laundry · Dish Soap · Essentials',
    x: 6.4,
    zStart: -6.8,
    zEnd: 2.4,
    width: 1.06,
    height: 2.15,
    westSkus: ['detergent_blue', 'detergent_green', 'dish_soap', 'detergent_blue'],
    eastSkus: ['dish_soap', 'detergent_blue', 'detergent_green', 'spring_water'],
    endcapSku: 'detergent_blue',
  },
];

export interface CheckoutLaneDef {
  id: string;
  number: string;
  x: number;
  z: number;
  width: number;
  depth: number;
}

export const CHECKOUT_LANES: CheckoutLaneDef[] = [
  { id: 'lane_1', number: '1', x: -5.4, z: 6.2, width: 1.28, depth: 3.1 },
  { id: 'lane_2', number: '2', x: -1.4, z: 6.2, width: 1.28, depth: 3.1 },
  { id: 'lane_3', number: '3', x: 2.6, z: 6.2, width: 1.28, depth: 3.1 },
];

export interface ProduceTableDef {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  skus: string[];
}

export const PRODUCE_TABLES: ProduceTableDef[] = [
  { id: 'produce_1', x: -11.4, z: -2.5, width: 1.65, depth: 2.6, skus: ['apple_gala', 'orange_navel'] },
  { id: 'produce_2', x: -11.4, z: 1.2, width: 1.65, depth: 2.6, skus: ['banana_bunch', 'lettuce_head'] },
  { id: 'produce_3', x: -11.4, z: -6.0, width: 1.65, depth: 2.2, skus: ['watermelon', 'apple_gala'] },
];

export const BAKERY_COUNTER = {
  id: 'bakery_counter',
  x: -13.1,
  z: -8.9,
  width: 3.4,
  depth: 1.15,
  height: 1.38,
} as const;

export const FRIDGE_BANK = {
  id: 'fridge_bank',
  xStart: -8.4,
  xEnd: 10.6,
  z: -11.35,
  depth: 1.12,
  height: 2.45,
} as const;

export const EAST_BEVERAGE_WALL = {
  id: 'east_beverages',
  x: 13.75,
  zStart: -8.0,
  zEnd: 3.0,
  depth: 0.9,
  height: 2.3,
} as const;

export const CART_CORRAL = {
  id: 'cart_corral',
  x: -8.6,
  z: 10.35,
  width: 3.4,
  depth: 1.25,
} as const;

export const SELF_CHECKOUT_BANK = {
  id: 'self_checkout',
  x: 8.6,
  z: 6.2,
  width: 4.8,
  depth: 1.5,
} as const;

export function buildStaticColliders(): ColliderAABB[] {
  const colliders: ColliderAABB[] = [];

  for (const aisle of AISLES) {
    colliders.push({
      id: aisle.id,
      label: `Aisle ${aisle.number}`,
      minX: aisle.x - aisle.width / 2,
      maxX: aisle.x + aisle.width / 2,
      minZ: aisle.zStart - 0.35, // account for endcap shelf
      maxZ: aisle.zEnd + 0.55,
      height: aisle.height,
    });
  }

  for (const lane of CHECKOUT_LANES) {
    colliders.push({
      id: lane.id,
      label: `Checkout Lane ${lane.number}`,
      minX: lane.x - lane.width / 2,
      maxX: lane.x + lane.width / 2,
      minZ: lane.z - lane.depth / 2,
      maxZ: lane.z + lane.depth / 2,
      height: 1.1,
    });
  }

  for (const table of PRODUCE_TABLES) {
    colliders.push({
      id: table.id,
      label: 'Produce Display',
      minX: table.x - table.width / 2,
      maxX: table.x + table.width / 2,
      minZ: table.z - table.depth / 2,
      maxZ: table.z + table.depth / 2,
      height: 1.1,
    });
  }

  // Bakery counter
  colliders.push({
    id: BAKERY_COUNTER.id,
    label: 'Bakery Counter',
    minX: BAKERY_COUNTER.x - BAKERY_COUNTER.width / 2,
    maxX: BAKERY_COUNTER.x + BAKERY_COUNTER.width / 2,
    minZ: BAKERY_COUNTER.z - BAKERY_COUNTER.depth / 2,
    maxZ: BAKERY_COUNTER.z + BAKERY_COUNTER.depth / 2,
    height: BAKERY_COUNTER.height,
  });

  // North glass refrigerator wall
  colliders.push({
    id: FRIDGE_BANK.id,
    label: 'Chiller Bank',
    minX: FRIDGE_BANK.xStart,
    maxX: FRIDGE_BANK.xEnd,
    minZ: FRIDGE_BANK.z - FRIDGE_BANK.depth / 2,
    maxZ: FRIDGE_BANK.z + FRIDGE_BANK.depth / 2,
    height: FRIDGE_BANK.height,
  });

  // East beverage & wine wall
  colliders.push({
    id: EAST_BEVERAGE_WALL.id,
    label: 'Beverage Wall',
    minX: EAST_BEVERAGE_WALL.x - EAST_BEVERAGE_WALL.depth / 2,
    maxX: EAST_BEVERAGE_WALL.x + EAST_BEVERAGE_WALL.depth / 2,
    minZ: EAST_BEVERAGE_WALL.zStart,
    maxZ: EAST_BEVERAGE_WALL.zEnd,
    height: EAST_BEVERAGE_WALL.height,
  });

  // Cart corral
  colliders.push({
    id: CART_CORRAL.id,
    label: 'Shopping Carts',
    minX: CART_CORRAL.x - CART_CORRAL.width / 2,
    maxX: CART_CORRAL.x + CART_CORRAL.width / 2,
    minZ: CART_CORRAL.z - CART_CORRAL.depth / 2,
    maxZ: CART_CORRAL.z + CART_CORRAL.depth / 2,
    height: 1.05,
  });

  // Self-checkout bank
  colliders.push({
    id: SELF_CHECKOUT_BANK.id,
    label: 'Self Checkout',
    minX: SELF_CHECKOUT_BANK.x - SELF_CHECKOUT_BANK.width / 2,
    maxX: SELF_CHECKOUT_BANK.x + SELF_CHECKOUT_BANK.width / 2,
    minZ: SELF_CHECKOUT_BANK.z - SELF_CHECKOUT_BANK.depth / 2,
    maxZ: SELF_CHECKOUT_BANK.z + SELF_CHECKOUT_BANK.depth / 2,
    height: 1.5,
  });

  return colliders;
}

export interface Point2D {
  x: number;
  z: number;
}

/**
 * Resolves a circular actor against store boundary walls and static AABB fixtures.
 * Returns the adjusted non-overlapping (x, z) position with smooth wall sliding.
 */
export function resolveCircleCollisions(
  x: number,
  z: number,
  radius: number,
  colliders: ColliderAABB[],
  allowExitDoor = false
): Point2D {
  let rx = x;
  let rz = z;

  // Store perimeter bounds
  rx = Math.max(STORE_BOUNDS.minX + radius, Math.min(STORE_BOUNDS.maxX - radius, rx));
  rz = Math.max(STORE_BOUNDS.minZ + radius, rz);

  // Automatic sliding entrance door opening centered at X = [-2.1, 2.1] on south wall
  const inDoorway = allowExitDoor && Math.abs(rx) < 1.85;
  const maxAllowedZ = inDoorway ? STORE_BOUNDS.exteriorMaxZ - radius : STORE_BOUNDS.maxZ - radius;
  rz = Math.min(maxAllowedZ, rz);

  // Two relaxation passes ensure clean sliding in tight corners
  for (let pass = 0; pass < 2; pass++) {
    for (const box of colliders) {
      const closestX = Math.max(box.minX, Math.min(rx, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(rz, box.maxZ));
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          rx += (dx / dist) * overlap;
          rz += (dz / dist) * overlap;
        } else {
          // Inside the box: push out along nearest edge
          const penLeft = Math.abs(rx - box.minX);
          const penRight = Math.abs(box.maxX - rx);
          const penTop = Math.abs(rz - box.minZ);
          const penBottom = Math.abs(box.maxZ - rz);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) rx = box.minX - radius;
          else if (minPen === penRight) rx = box.maxX + radius;
          else if (minPen === penTop) rz = box.minZ - radius;
          else rz = box.maxZ + radius;
        }
      }
    }
  }

  return { x: rx, z: rz };
}

export function aabbOverlap(a: ColliderAABB, b: ColliderAABB, margin = 0): boolean {
  return (
    a.minX - margin < b.maxX &&
    a.maxX + margin > b.minX &&
    a.minZ - margin < b.maxZ &&
    a.maxZ + margin > b.minZ
  );
}

export interface BasketItem {
  skuId: string;
  quantity: number;
  unitPrice: number;
  scanned: boolean;
}

export interface ReceiptSummary {
  itemCount: number;
  scannedCount: number;
  subtotal: number;
  tax: number;
  total: number;
}

export const TAX_RATE = 0.0825;

export function calculateReceipt(items: BasketItem[]): ReceiptSummary {
  let itemCount = 0;
  let scannedCount = 0;
  let subtotal = 0;
  for (const item of items) {
    itemCount += item.quantity;
    if (item.scanned) scannedCount += item.quantity;
    subtotal += item.quantity * item.unitPrice;
  }
  subtotal = Math.round(subtotal * 100) / 100;
  const tax = Math.round(subtotal * TAX_RATE * 100) / 100;
  const total = Math.round((subtotal + tax) * 100) / 100;
  return { itemCount, scannedCount, subtotal, tax, total };
}

export interface NpcWaypoint {
  x: number;
  z: number;
  pauseSeconds?: number;
  lookAngle?: number;
}

export interface NpcRouteDef {
  id: string;
  name: string;
  hasCart: boolean;
  heightScale: number;
  skinColor: string;
  hairColor: string;
  shirtColor: string;
  pantsColor: string;
  shoeColor: string;
  hairStyle: 'short' | 'bob' | 'bun' | 'parted';
  waypoints: NpcWaypoint[];
  speed: number;
}

export const NPC_ROUTES: NpcRouteDef[] = [
  {
    id: 'shopper_1',
    name: 'Clara',
    hasCart: true,
    heightScale: 1.0,
    skinColor: '#dfb494',
    hairColor: '#4c3222',
    shirtColor: '#2c4c63',
    pantsColor: '#2a2e35',
    shoeColor: '#d9d7d0',
    hairStyle: 'bob',
    speed: 1.05,
    waypoints: [
      { x: -4.3, z: 3.8 },
      { x: -4.3, z: -2.0, pauseSeconds: 3.2, lookAngle: -Math.PI / 2 },
      { x: -4.3, z: -8.6 },
      { x: 0.0, z: -8.9, pauseSeconds: 3.6, lookAngle: Math.PI },
      { x: 4.3, z: -8.6 },
      { x: 4.3, z: -1.4, pauseSeconds: 2.8, lookAngle: Math.PI / 2 },
      { x: 4.3, z: 3.8 },
      { x: 0.2, z: 3.8 },
    ],
  },
  {
    id: 'shopper_2',
    name: 'Marcus',
    hasCart: false,
    heightScale: 1.06,
    skinColor: '#7c5339',
    hairColor: '#1b1815',
    shirtColor: '#495a42',
    pantsColor: '#3a352f',
    shoeColor: '#252629',
    hairStyle: 'short',
    speed: 1.2,
    waypoints: [
      { x: 0.0, z: -1.2, pauseSeconds: 2.5, lookAngle: Math.PI / 2 },
      { x: 0.0, z: -8.5 },
      { x: -8.5, z: -8.5 },
      { x: -9.1, z: -2.4, pauseSeconds: 3.4, lookAngle: -Math.PI / 2 },
      { x: -9.1, z: 3.5 },
      { x: 0.0, z: 3.5 },
    ],
  },
  {
    id: 'shopper_3',
    name: 'Hannah',
    hasCart: true,
    heightScale: 0.96,
    skinColor: '#ebd0ba',
    hairColor: '#9c7143',
    shirtColor: '#7d3b3a',
    pantsColor: '#28364a',
    shoeColor: '#e2dcd2',
    hairStyle: 'bun',
    speed: 0.98,
    waypoints: [
      { x: 8.8, z: 2.4 },
      { x: 8.8, z: -4.2, pauseSeconds: 3.0, lookAngle: -Math.PI / 2 },
      { x: 11.4, z: -8.4, pauseSeconds: 3.0, lookAngle: Math.PI / 2 },
      { x: 4.3, z: -8.4 },
      { x: 0.0, z: -8.4 },
      { x: 0.0, z: 3.0 },
      { x: 8.8, z: 3.0 },
    ],
  },
  {
    id: 'shopper_4',
    name: 'David',
    hasCart: false,
    heightScale: 1.04,
    skinColor: '#d0a382',
    hairColor: '#2d241e',
    shirtColor: '#b7a994',
    pantsColor: '#2d333b',
    shoeColor: '#3a2b20',
    hairStyle: 'parted',
    speed: 1.08,
    waypoints: [
      { x: -9.0, z: 1.0, pauseSeconds: 2.8, lookAngle: -Math.PI / 2 },
      { x: -9.0, z: -5.4, pauseSeconds: 2.4, lookAngle: -Math.PI / 2 },
      { x: -4.3, z: -5.2 },
      { x: -4.3, z: 1.2, pauseSeconds: 2.2, lookAngle: Math.PI / 2 },
      { x: -4.3, z: 4.0 },
      { x: -9.0, z: 3.8 },
    ],
  },
  {
    id: 'shopper_5',
    name: 'Priya',
    hasCart: false,
    heightScale: 0.95,
    skinColor: '#9f6c4c',
    hairColor: '#181412',
    shirtColor: '#2e4a52',
    pantsColor: '#1e1f22',
    shoeColor: '#c9c1b4',
    hairStyle: 'bun',
    speed: 1.0,
    waypoints: [
      { x: 4.3, z: -4.5, pauseSeconds: 3.0, lookAngle: Math.PI / 2 },
      { x: 4.3, z: 1.8, pauseSeconds: 2.2, lookAngle: -Math.PI / 2 },
      { x: 1.0, z: 3.6 },
      { x: -3.2, z: 5.5, pauseSeconds: 4.0, lookAngle: -Math.PI / 2 },
      { x: 0.5, z: 3.6 },
      { x: 4.3, z: 3.2 },
    ],
  },
  {
    id: 'shopper_6',
    name: 'Elena',
    hasCart: false,
    heightScale: 0.99,
    skinColor: '#e7c3a8',
    hairColor: '#693c28',
    shirtColor: '#3a4b63',
    pantsColor: '#c4b8a4',
    shoeColor: '#2b2927',
    hairStyle: 'bob',
    speed: 0.92,
    waypoints: [
      { x: -13.0, z: -7.9, pauseSeconds: 4.5, lookAngle: Math.PI },
      { x: -9.5, z: -8.5 },
      { x: -3.0, z: -8.8, pauseSeconds: 3.5, lookAngle: Math.PI },
      { x: 2.5, z: -8.8, pauseSeconds: 3.0, lookAngle: Math.PI },
      { x: -9.5, z: -8.5 },
    ],
  },
];
