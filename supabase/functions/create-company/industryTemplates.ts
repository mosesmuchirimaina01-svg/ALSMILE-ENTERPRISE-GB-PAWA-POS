// Industry-based product catalogue templates.
// Each product seeds with stock_quantity = 0 and cost_price = 0.
export interface TemplateProduct {
  code: string;       // barcode/code (unique within company)
  name: string;
  price: number;      // retail
  wholesale_price?: number;
  category: string;
}

export const INDUSTRY_TEMPLATES: Record<string, { categories: string[]; products: TemplateProduct[] }> = {
  chemist: {
    categories: ['Pain Relief', 'Antibiotics', 'Vitamins', 'First Aid', 'Personal Care'],
    products: [
      { code: 'CHM001', name: 'Panadol Extra 500mg', price: 50, wholesale_price: 40, category: 'Pain Relief' },
      { code: 'CHM002', name: 'Brufen 400mg', price: 80, wholesale_price: 65, category: 'Pain Relief' },
      { code: 'CHM003', name: 'Hedex 500mg', price: 30, wholesale_price: 25, category: 'Pain Relief' },
      { code: 'CHM004', name: 'Amoxicillin 500mg', price: 200, wholesale_price: 170, category: 'Antibiotics' },
      { code: 'CHM005', name: 'Ciprofloxacin 500mg', price: 250, wholesale_price: 210, category: 'Antibiotics' },
      { code: 'CHM006', name: 'Vitamin C 1000mg', price: 150, wholesale_price: 120, category: 'Vitamins' },
      { code: 'CHM007', name: 'Multivitamin Tabs', price: 350, wholesale_price: 290, category: 'Vitamins' },
      { code: 'CHM008', name: 'Bandage Roll', price: 100, wholesale_price: 80, category: 'First Aid' },
      { code: 'CHM009', name: 'Cotton Wool 100g', price: 120, wholesale_price: 95, category: 'First Aid' },
      { code: 'CHM010', name: 'Surgical Spirit 100ml', price: 90, wholesale_price: 70, category: 'First Aid' },
      { code: 'CHM011', name: 'Dettol Antiseptic 250ml', price: 280, wholesale_price: 240, category: 'Personal Care' },
      { code: 'CHM012', name: 'Face Mask (Box)', price: 500, wholesale_price: 400, category: 'Personal Care' },
    ],
  },
  liquor: {
    categories: ['Beer', 'Spirits', 'Wine', 'Soft Drinks', 'Cigarettes'],
    products: [
      { code: 'LIQ001', name: 'Tusker Lager 500ml', price: 250, wholesale_price: 220, category: 'Beer' },
      { code: 'LIQ002', name: 'Pilsner 500ml', price: 250, wholesale_price: 220, category: 'Beer' },
      { code: 'LIQ003', name: 'Guinness 500ml', price: 300, wholesale_price: 270, category: 'Beer' },
      { code: 'LIQ004', name: 'White Cap 500ml', price: 250, wholesale_price: 220, category: 'Beer' },
      { code: 'LIQ005', name: 'Johnnie Walker Black 750ml', price: 4500, wholesale_price: 4100, category: 'Spirits' },
      { code: 'LIQ006', name: 'Smirnoff Vodka 750ml', price: 1800, wholesale_price: 1600, category: 'Spirits' },
      { code: 'LIQ007', name: 'Captain Morgan 750ml', price: 1500, wholesale_price: 1300, category: 'Spirits' },
      { code: 'LIQ008', name: 'Kenya Cane 750ml', price: 950, wholesale_price: 850, category: 'Spirits' },
      { code: 'LIQ009', name: 'Four Cousins Wine 750ml', price: 1200, wholesale_price: 1050, category: 'Wine' },
      { code: 'LIQ010', name: 'Coca Cola 500ml', price: 80, wholesale_price: 65, category: 'Soft Drinks' },
      { code: 'LIQ011', name: 'Sprite 500ml', price: 80, wholesale_price: 65, category: 'Soft Drinks' },
      { code: 'LIQ012', name: 'Sportsman 20s', price: 350, wholesale_price: 320, category: 'Cigarettes' },
    ],
  },
  agrovet: {
    categories: ['Animal Feeds', 'Veterinary Drugs', 'Seeds', 'Fertilizers', 'Pesticides'],
    products: [
      { code: 'AGV001', name: 'Layers Mash 70kg', price: 3500, wholesale_price: 3300, category: 'Animal Feeds' },
      { code: 'AGV002', name: 'Dairy Meal 70kg', price: 2800, wholesale_price: 2600, category: 'Animal Feeds' },
      { code: 'AGV003', name: 'Chick Mash 50kg', price: 2400, wholesale_price: 2250, category: 'Animal Feeds' },
      { code: 'AGV004', name: 'Pig Finisher 70kg', price: 3200, wholesale_price: 3000, category: 'Animal Feeds' },
      { code: 'AGV005', name: 'Newcastle Vaccine', price: 350, wholesale_price: 300, category: 'Veterinary Drugs' },
      { code: 'AGV006', name: 'Dewormer 100ml', price: 450, wholesale_price: 400, category: 'Veterinary Drugs' },
      { code: 'AGV007', name: 'Maize Seed 2kg', price: 650, wholesale_price: 580, category: 'Seeds' },
      { code: 'AGV008', name: 'Bean Seed 1kg', price: 350, wholesale_price: 320, category: 'Seeds' },
      { code: 'AGV009', name: 'DAP Fertilizer 50kg', price: 6500, wholesale_price: 6200, category: 'Fertilizers' },
      { code: 'AGV010', name: 'CAN Fertilizer 50kg', price: 5500, wholesale_price: 5200, category: 'Fertilizers' },
      { code: 'AGV011', name: 'Roundup Herbicide 1L', price: 1800, wholesale_price: 1650, category: 'Pesticides' },
      { code: 'AGV012', name: 'Karate Insecticide 100ml', price: 850, wholesale_price: 750, category: 'Pesticides' },
    ],
  },
  retail: {
    categories: ['Groceries', 'Beverages', 'Cleaning', 'Bakery', 'Snacks'],
    products: [
      { code: 'RET001', name: 'Maize Flour 2kg', price: 220, wholesale_price: 200, category: 'Groceries' },
      { code: 'RET002', name: 'Wheat Flour 2kg', price: 240, wholesale_price: 220, category: 'Groceries' },
      { code: 'RET003', name: 'Sugar 2kg', price: 380, wholesale_price: 360, category: 'Groceries' },
      { code: 'RET004', name: 'Rice 2kg', price: 360, wholesale_price: 340, category: 'Groceries' },
      { code: 'RET005', name: 'Cooking Oil 1L', price: 320, wholesale_price: 295, category: 'Groceries' },
      { code: 'RET006', name: 'Milk 500ml', price: 60, wholesale_price: 52, category: 'Beverages' },
      { code: 'RET007', name: 'Tea Leaves 250g', price: 180, wholesale_price: 160, category: 'Beverages' },
      { code: 'RET008', name: 'Soap Bar 800g', price: 220, wholesale_price: 195, category: 'Cleaning' },
      { code: 'RET009', name: 'Detergent 1kg', price: 280, wholesale_price: 250, category: 'Cleaning' },
      { code: 'RET010', name: 'Bread 400g', price: 70, wholesale_price: 60, category: 'Bakery' },
      { code: 'RET011', name: 'Biscuits Pack', price: 50, wholesale_price: 42, category: 'Snacks' },
      { code: 'RET012', name: 'Crisps 50g', price: 60, wholesale_price: 50, category: 'Snacks' },
    ],
  },
  electronics: {
    categories: ['Mobile Phones', 'Accessories', 'Audio', 'Computing', 'Home Electronics'],
    products: [
      { code: 'ELC001', name: 'Smartphone Entry 4G', price: 8500, wholesale_price: 7800, category: 'Mobile Phones' },
      { code: 'ELC002', name: 'Smartphone Mid-Range', price: 22000, wholesale_price: 20500, category: 'Mobile Phones' },
      { code: 'ELC003', name: 'Feature Phone Dual SIM', price: 1800, wholesale_price: 1600, category: 'Mobile Phones' },
      { code: 'ELC004', name: 'Phone Charger Type-C', price: 350, wholesale_price: 280, category: 'Accessories' },
      { code: 'ELC005', name: 'USB Cable 1m', price: 150, wholesale_price: 110, category: 'Accessories' },
      { code: 'ELC006', name: 'Power Bank 10000mAh', price: 1500, wholesale_price: 1300, category: 'Accessories' },
      { code: 'ELC007', name: 'Bluetooth Earbuds', price: 1800, wholesale_price: 1550, category: 'Audio' },
      { code: 'ELC008', name: 'Bluetooth Speaker', price: 2500, wholesale_price: 2200, category: 'Audio' },
      { code: 'ELC009', name: 'Wired Headphones', price: 600, wholesale_price: 500, category: 'Audio' },
      { code: 'ELC010', name: 'USB Flash Drive 32GB', price: 800, wholesale_price: 680, category: 'Computing' },
      { code: 'ELC011', name: 'Wireless Mouse', price: 750, wholesale_price: 620, category: 'Computing' },
      { code: 'ELC012', name: 'Extension Cable 4-Way', price: 950, wholesale_price: 820, category: 'Home Electronics' },
    ],
  },
};

export function getTemplate(businessType?: string) {
  if (!businessType) return null;
  return INDUSTRY_TEMPLATES[businessType.toLowerCase()] || null;
}
