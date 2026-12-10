/**
 * Google Sheets 免费云端菜单同步模块
 * ---------------------------------------------------------
 * 如果在 config.js 中填写了 googleSheetCsvUrl（Google Sheets 发布为 CSV 的公开链接），
 * 网站会自动拉取最新的价格、库存、是否售罄和新增商品，无需改代码即可管理每周菜单！
 */

import { DEFAULT_PRODUCTS } from './products.js';

function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field.trim());
        field = '';
      } else if (ch === '\n' || (ch === '\r' && next === '\n')) {
        if (ch === '\r') i++;
        row.push(field.trim());
        if (row.some((cell) => cell !== '')) rows.push(row);
        row = [];
        field = '';
      } else if (ch === '\r') {
        row.push(field.trim());
        if (row.some((cell) => cell !== '')) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell !== '')) rows.push(row);
  }
  return rows;
}

function toBool(val) {
  const v = String(val || '').trim().toLowerCase();
  return v === 'true' || v === 'yes' || v === '1' || v === '是' || v === 'ja';
}

export async function loadProducts(csvUrl) {
  if (!csvUrl || !csvUrl.trim()) {
    return { products: DEFAULT_PRODUCTS, synced: false };
  }

  try {
    const res = await fetch(csvUrl, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const csvText = await res.text();
    const rows = parseCSV(csvText);
    if (rows.length < 2) return { products: DEFAULT_PRODUCTS, synced: false };

    const headers = rows[0].map((h) => h.trim().toLowerCase());
    const idx = (name) => headers.indexOf(name);
    const defaultMap = new Map(DEFAULT_PRODUCTS.map((p) => [p.id, p]));

    const parsed = [];
    for (let i = 1; i < rows.length; i++) {
      const cols = rows[i];
      const get = (name) => {
        const colIndex = idx(name);
        return colIndex >= 0 ? (cols[colIndex] || '').trim() : '';
      };

      const id = get('id');
      if (!id) continue;

      const base = defaultMap.get(id);
      const priceVal = parseFloat(get('price').replace(',', '.'));
      const stockVal = parseInt(get('stock'), 10);
      const soldOutFlag = toBool(get('sold_out')) || (!Number.isNaN(stockVal) && stockVal <= 0);

      parsed.push({
        id,
        category: get('category') || base?.category || 'new-breads',
        price: Number.isNaN(priceVal) ? (base?.price ?? 4.5) : priceVal,
        stock: Number.isNaN(stockVal) ? (base?.stock ?? 10) : stockVal,
        soldOut: soldOutFlag,
        isNew: get('is_new') ? toBool(get('is_new')) : (base?.isNew ?? false),
        isPopular: get('is_popular') ? toBool(get('is_popular')) : (base?.isPopular ?? false),
        weight: get('weight') || base?.weight || '100g',
        image: get('image') || base?.image || 'assets/images/cat-newbread.jpg',
        name: {
          zh: get('name_zh') || base?.name?.zh || id,
          en: get('name_en') || base?.name?.en || get('name_zh') || id,
          nl: get('name_nl') || base?.name?.nl || get('name_en') || get('name_zh') || id,
        },
        shortDesc: {
          zh: get('desc_zh') || base?.shortDesc?.zh || '',
          en: get('desc_en') || base?.shortDesc?.en || get('desc_zh') || '',
          nl: get('desc_nl') || base?.shortDesc?.nl || get('desc_en') || get('desc_zh') || '',
        },
        allergens: {
          zh: get('allergens_zh') || base?.allergens?.zh || '含小麦（麸质）、乳制品、鸡蛋。',
          en: get('allergens_en') || base?.allergens?.en || 'Contains wheat (gluten), dairy, eggs.',
          nl: get('allergens_nl') || base?.allergens?.nl || 'Bevat tarwe (gluten), melk, ei.',
        },
        nutrition: base?.nutrition || {
          energy: '310 kcal',
          protein: '8.2g',
          carbs: '45.0g',
          sugar: '10.0g',
          fat: '10.5g',
          salt: '0.8g',
        },
        storage: base?.storage || {
          zh: '常温密封保存 1–2 天，或切片冷冻保存最多 3 周（请勿冷藏）。',
          en: 'Store airtight at room temp for 1–2 days, or freeze up to 3 weeks (do not refrigerate).',
          nl: 'Luchtdicht op kamertemperatuur 1–2 dagen bewaren, of tot 3 weken invriezen (niet in de koelkast).',
        },
        reheat: base?.reheat || {
          zh: '表面轻喷水，烤箱 180°C 烤 3–5 分钟或空气炸锅 165°C 烤 3–4 分钟。',
          en: 'Lightly mist with water: oven 180°C for 3–5 mins or airfryer 165°C for 3–4 mins.',
          nl: 'Licht besprenkelen met water: oven 180°C (3–5 min) of airfryer 165°C (3–4 min).',
        },
      });
    }

    if (parsed.length > 0) {
      return { products: parsed, synced: true };
    }
    return { products: DEFAULT_PRODUCTS, synced: false };
  } catch (err) {
    console.warn('[KaseyBakery] Google Sheet sync fallback to local menu:', err);
    return { products: DEFAULT_PRODUCTS, synced: false };
  }
}
