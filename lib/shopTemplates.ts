// Ready-made Inventory sheets for shops: download, fill in, then use Import on the Inventory page.
// Every column is a normal Inventory field, so the Counter, QR labels and reports use it straight away.

export interface ShopTemplate {
  id: string
  label: string
  headers: string[]
  rows: (string | number)[][]
}

const COMMON = ['Item Name', 'SKU', 'Category', 'Unit', 'Unit Price', 'Cost Price', 'Current Stock', 'Reorder Level', 'Image URL']

export const SHOP_TEMPLATES: ShopTemplate[] = [
  {
    id: 'general',
    label: 'General shop',
    headers: [...COMMON, 'Expiry Date'],
    rows: [
      ['Notebook A5', 'NB-A5', 'Stationery', 'pcs', 40, 28, 120, 20, ''],
      ['Ball pen blue', 'PEN-B', 'Stationery', 'pcs', 10, 6, 300, 50, ''],
      ['Biscuit family pack', 'BIS-FP', 'Snacks', 'pack', 30, 24, 60, 12, ''],
    ].map(r => [...r, '']),
  },
  {
    id: 'grocery',
    label: 'Grocery (sold by weight)',
    headers: [...COMMON, 'Expiry Date'],
    rows: [
      ['Basmati rice', 'RICE-B', 'Grains', 'kg', 110, 92, 80, 20, '', ''],
      ['Sugar', 'SUG-1', 'Grains', 'kg', 46, 40, 60, 15, '', ''],
      ['Sunflower oil', 'OIL-S', 'Oil', 'L', 150, 132, 40, 10, '', ''],
      ['Tea powder', 'TEA-1', 'Beverages', 'pack', 120, 98, 25, 8, '', '2027-06-30'],
    ],
  },
  {
    id: 'cafe',
    label: 'Cafe / ice-cream / food counter',
    headers: [...COMMON, 'Expiry Date'],
    rows: [
      ['Vanilla scoop', 'IC-VAN', 'Ice cream', 'pcs', 60, 22, 200, 40, '', ''],
      ['Chocolate cone', 'IC-CHC', 'Ice cream', 'pcs', 80, 30, 150, 30, '', ''],
      ['Cold coffee', 'CF-COLD', 'Drinks', 'pcs', 110, 40, 100, 20, '', ''],
    ],
  },
  {
    id: 'clothing',
    label: 'Clothing / boutique',
    headers: [...COMMON, 'Size', 'Colour'],
    rows: [
      ['Cotton kurti', 'KUR-M-RED', 'Women', 'pcs', 899, 520, 12, 3, '', 'M', 'Red'],
      ['Denim jeans', 'JEA-32', 'Men', 'pcs', 1499, 900, 8, 2, '', '32', 'Blue'],
    ],
  },
  {
    id: 'pharmacy',
    label: 'Medical / pharmacy',
    headers: [...COMMON, 'Batch No', 'Expiry Date'],
    rows: [
      ['Paracetamol 500mg strip', 'PCM-500', 'Tablets', 'pack', 25, 18, 200, 40, '', 'B2291', '2027-03-31'],
      ['Cough syrup 100ml', 'CSY-100', 'Syrups', 'pcs', 95, 70, 30, 8, '', 'B1180', '2027-01-31'],
    ],
  },
]

export function templateById(id: string): ShopTemplate {
  return SHOP_TEMPLATES.find(t => t.id === id) || SHOP_TEMPLATES[0]
}
