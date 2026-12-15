export const GARAGE_ITEM_IDS = [
  'kratip',
  'speakers',
  'siren',
  'amulet',
  'side_mirrors',
  'nitro',
  'cap_rainbow',
  'cap_yellow',
  'cap_black',
  'glasses_black',
  'glasses_orange',
  'glasses_clear',
  'glasses_blue',
  'doll_1',
  'doll_2',
  'doll_3',
] as const;

export const DOLL_ITEM_IDS = ['doll_1', 'doll_2', 'doll_3'] as const;
export type DollItemId = (typeof DOLL_ITEM_IDS)[number];
export const DOLL_UNIT_PRICE = 500;
export const MAX_DOLL_COUNT = 3;

export const BOMB_UNIT_PRICE = 100;
export const MAX_BOMB_COUNT = 10;
export const PAINT_CHANGE_PRICE = 100;

export const TUKTUK_PAINT_PART_IDS = [
  'body',
  'roof',
  'trim',
  'seat',
  'wheels',
  'underglow',
] as const;

export type TukTukPaintPartId = (typeof TUKTUK_PAINT_PART_IDS)[number];

export interface TukTukPaintConfig {
  body: number;
  roof: number;
  trim: number;
  seat: number;
  wheels: number;
  underglow: number;
}

export const DEFAULT_PAINT_CONFIG: TukTukPaintConfig = {
  body: 0x1e66ff,
  roof: 0x1b202c,
  trim: 0xffdf2b,
  seat: 0xf4223a,
  wheels: 0xe2e8f0,
  underglow: 0,
};

export interface PaintSwatchOption {
  hex: number;
  nameEn: string;
  nameTh: string;
}

export const PAINT_PART_PALETTES: Record<TukTukPaintPartId, readonly PaintSwatchOption[]> = {
  body: [
    { hex: 0x1e66ff, nameEn: 'Royal Blue', nameTh: 'น้ำเงินรอยัล' },
    { hex: 0xef233c, nameEn: 'Crimson Red', nameTh: 'แดงเรซซิ่ง' },
    { hex: 0x10b981, nameEn: 'Emerald', nameTh: 'เขียวมรกต' },
    { hex: 0xf97316, nameEn: 'Tangerine', nameTh: 'ส้มจี๊ด' },
    { hex: 0xfacc15, nameEn: 'Sun Gold', nameTh: 'เหลืองทอง' },
    { hex: 0x8b5cf6, nameEn: 'Violet', nameTh: 'ม่วงไวโอเล็ต' },
    { hex: 0xec4899, nameEn: 'Hot Pink', nameTh: 'ชมพูนีออน' },
    { hex: 0xf8fafc, nameEn: 'Pearl White', nameTh: 'ขาวมุก' },
    { hex: 0x1e293b, nameEn: 'Obsidian', nameTh: 'ดำด้าน' },
  ],
  roof: [
    { hex: 0x1b202c, nameEn: 'Jet Black', nameTh: 'ดำคาร์บอน' },
    { hex: 0xf1f5f9, nameEn: 'Cream Canvas', nameTh: 'ขาวครีม' },
    { hex: 0xdc2626, nameEn: 'Racing Red', nameTh: 'แดงสด' },
    { hex: 0x1d4ed8, nameEn: 'Cobalt Blue', nameTh: 'น้ำเงินเข้ม' },
    { hex: 0xeab308, nameEn: 'Taxi Gold', nameTh: 'เหลืองทอง' },
    { hex: 0x15803d, nameEn: 'Forest Green', nameTh: 'เขียวป่า' },
    { hex: 0x7c3aed, nameEn: 'Royal Purple', nameTh: 'ม่วงเข้ม' },
    { hex: 0xf43f5e, nameEn: 'Coral Rose', nameTh: 'ชมพูคอรัล' },
  ],
  trim: [
    { hex: 0xffdf2b, nameEn: 'Rally Yellow', nameTh: 'เหลืองแรลลี่' },
    { hex: 0xf8fafc, nameEn: 'Chrome White', nameTh: 'ขาวโครเมียม' },
    { hex: 0x06b6d4, nameEn: 'Cyber Cyan', nameTh: 'ฟ้าไซเบอร์' },
    { hex: 0x84cc16, nameEn: 'Neon Lime', nameTh: 'เขียวมะนาว' },
    { hex: 0xfb923c, nameEn: 'Blaze Orange', nameTh: 'ส้มสว่าง' },
    { hex: 0xfb7185, nameEn: 'Rose Gold', nameTh: 'โรสโกลด์' },
    { hex: 0x3b82f6, nameEn: 'Electric Blue', nameTh: 'น้ำเงินสว่าง' },
    { hex: 0x334155, nameEn: 'Graphite', nameTh: 'เทาเข้ม' },
  ],
  seat: [
    { hex: 0xf4223a, nameEn: 'Scarlet Red', nameTh: 'แดงสการ์เล็ต' },
    { hex: 0xb45309, nameEn: 'Saddle Tan', nameTh: 'น้ำตาลหนัง' },
    { hex: 0x1e293b, nameEn: 'Midnight', nameTh: 'ดำด้าน' },
    { hex: 0xfef3c7, nameEn: 'Cream Leather', nameTh: 'เบจครีม' },
    { hex: 0x0284c7, nameEn: 'Ocean Blue', nameTh: 'น้ำเงินทะเล' },
    { hex: 0x9333ea, nameEn: 'Grape Purple', nameTh: 'ม่วงองุ่น' },
    { hex: 0x14b8a6, nameEn: 'Mint Teal', nameTh: 'เขียวมิ้นต์' },
    { hex: 0xea580c, nameEn: 'Sunset Orange', nameTh: 'ส้มซันเซ็ต' },
  ],
  wheels: [
    { hex: 0xe2e8f0, nameEn: 'Chrome Silver', nameTh: 'เงินโครเมียม' },
    { hex: 0xfacc15, nameEn: 'Rally Gold', nameTh: 'ทองแรลลี่' },
    { hex: 0x1e293b, nameEn: 'Matte Black', nameTh: 'ดำด้าน' },
    { hex: 0xef4444, nameEn: 'Racing Red', nameTh: 'แดงเรซซิ่ง' },
    { hex: 0x22d3ee, nameEn: 'Ice Cyan', nameTh: 'ฟ้าไอซ์' },
    { hex: 0x4ade80, nameEn: 'Toxic Green', nameTh: 'เขียวนีออน' },
    { hex: 0xf97316, nameEn: 'Copper Orange', nameTh: 'ส้มทองแดง' },
    { hex: 0xffffff, nameEn: 'Pure White', nameTh: 'ขาวล้วน' },
  ],
  underglow: [
    { hex: 0, nameEn: 'Off', nameTh: 'ปิดไฟ' },
    { hex: 0x22d3ee, nameEn: 'Neon Cyan', nameTh: 'ฟ้าไซเบอร์' },
    { hex: 0x3b82f6, nameEn: 'Electric Blue', nameTh: 'น้ำเงินนีออน' },
    { hex: 0xec4899, nameEn: 'Hot Magenta', nameTh: 'ชมพูมาเจนต้า' },
    { hex: 0x4ade80, nameEn: 'Neon Green', nameTh: 'เขียวนีออน' },
    { hex: 0xfacc15, nameEn: 'Amber Gold', nameTh: 'เหลืองทอง' },
    { hex: 0xef4444, nameEn: 'Crimson', nameTh: 'แดงนีออน' },
    { hex: 0xa855f7, nameEn: 'Ultraviolet', nameTh: 'ม่วงอัลตรา' },
    { hex: 0xf8fafc, nameEn: 'Ice White', nameTh: 'ขาวไอซ์' },
  ],
};

function sanitizeHexInt(val: unknown, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  const clamped = Math.floor(num);
  if (clamped < 0 || clamped > 0xffffff) return fallback;
  return clamped;
}

export function sanitizePaintConfig(raw: Partial<TukTukPaintConfig> | null | undefined): TukTukPaintConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_PAINT_CONFIG };
  }
  return {
    body: sanitizeHexInt(raw.body, DEFAULT_PAINT_CONFIG.body),
    roof: sanitizeHexInt(raw.roof, DEFAULT_PAINT_CONFIG.roof),
    trim: sanitizeHexInt(raw.trim, DEFAULT_PAINT_CONFIG.trim),
    seat: sanitizeHexInt(raw.seat, DEFAULT_PAINT_CONFIG.seat),
    wheels: sanitizeHexInt(raw.wheels, DEFAULT_PAINT_CONFIG.wheels),
    underglow: sanitizeHexInt(raw.underglow, DEFAULT_PAINT_CONFIG.underglow),
  };
}

export function arePaintConfigsEqual(a: TukTukPaintConfig, b: TukTukPaintConfig): boolean {
  return (
    a.body === b.body &&
    a.roof === b.roof &&
    a.trim === b.trim &&
    a.seat === b.seat &&
    a.wheels === b.wheels &&
    a.underglow === b.underglow
  );
}

export type GarageItemId = (typeof GARAGE_ITEM_IDS)[number];

export type CapItemId = 'cap_rainbow' | 'cap_yellow' | 'cap_black';

export type GlassesItemId =
  | 'glasses_black'
  | 'glasses_orange'
  | 'glasses_clear'
  | 'glasses_blue';

export type GarageSlotCategory = 'utility' | 'cap' | 'glasses' | 'doll';

export interface GarageItemDefinition {
  id: GarageItemId;
  category: GarageSlotCategory;
  nameTh: string;
  nameEn: string;
  mountLocationTh: string;
  mountLocationEn: string;
  effectTh: string;
  effectEn: string;
  price: number;
  accentHex: string;
  badgeText: string;
}

export interface EquippedLoadout {
  kratip: boolean;
  speakers: boolean;
  siren: boolean;
  amulet: boolean;
  sideMirrors: boolean;
  nitro: boolean;
  dollCount: number;
  cap: CapItemId | null;
  glasses: GlassesItemId | null;
}

export const DEFAULT_EQUIPPED_LOADOUT: EquippedLoadout = {
  kratip: false,
  speakers: false,
  siren: false,
  amulet: false,
  sideMirrors: false,
  nitro: false,
  dollCount: 0,
  cap: null,
  glasses: null,
};

export interface PlayerGarageProfile {
  coins: number;
  ownedItems: GarageItemId[];
  equippedItems: GarageItemId[];
  bombCount: number;
  paintConfig: TukTukPaintConfig;
}

export const GARAGE_CATALOG: readonly GarageItemDefinition[] = [
  {
    id: 'kratip',
    category: 'utility',
    nameTh: 'กระติ๊บข้าวเหนียว',
    nameEn: 'Sticky Rice Kratip',
    mountLocationTh: 'แขวนเหนือหัวคนขับ',
    mountLocationEn: 'Hanging above driver',
    effectTh: 'เพิ่มหัวใจสูงสุดเป็น 5 ดวง',
    effectEn: 'Increases max HP from 3 to 5',
    price: 500,
    accentHex: '#f59e0b',
    badgeText: '+2 HP',
  },
  {
    id: 'speakers',
    category: 'utility',
    nameTh: 'ลำโพงคู่ท้ายรถ',
    nameEn: 'Dual Rear Speakers',
    mountLocationTh: 'ท้ายรถ ซ้าย-ขวา',
    mountLocationEn: 'Rear left & right deck',
    effectTh: 'ชนสัตว์ไม่เสียเลือด ฟรี 3 ครั้ง/ด่าน',
    effectEn: '3x free animal collision shields/stage',
    price: 100,
    accentHex: '#06b6d4',
    badgeText: '3x SHIELD',
  },
  {
    id: 'siren',
    category: 'utility',
    nameTh: 'ไฟฉุกเฉินหลังคา',
    nameEn: 'Roof Emergency Beacon',
    mountLocationTh: 'หลังคารถฝั่งคนขับ',
    mountLocationEn: 'Front roof above driver',
    effectTh: 'กดใช้อมตะ 5 วิ (1 ครั้ง/ด่าน)',
    effectEn: 'Activate 5s invincibility (1x/stage)',
    price: 1000,
    accentHex: '#ef4444',
    badgeText: '5s INVULN',
  },
  {
    id: 'amulet',
    category: 'utility',
    nameTh: 'สร้อยคอพระเครื่อง',
    nameEn: 'Sacred Amulet Necklace',
    mountLocationTh: 'สวมที่คอคนขับ',
    mountLocationEn: 'Worn by driver',
    effectTh: 'ฟื้นเล่นต่อจากจุดเดิม (1/ด่าน)',
    effectEn: 'Continue from checkpoint (1x/stage)',
    price: 2500,
    accentHex: '#fbbf24',
    badgeText: '1x REVIVE',
  },
  {
    id: 'side_mirrors',
    category: 'utility',
    nameTh: 'กระจกมองข้าง รถตุ๊กๆ',
    nameEn: 'Tuk-Tuk Side Mirrors',
    mountLocationTh: 'เสาหน้ารถ ซ้าย-ขวา',
    mountLocationEn: 'Front pillars (left & right)',
    effectTh: 'กดใช้ Slow-Mo 5 วิ (2 ครั้ง/ด่าน)',
    effectEn: 'Activate 5s Slow-Mo (2x/stage)',
    price: 1500,
    accentHex: '#38bdf8',
    badgeText: '2x SLOW-MO',
  },
  {
    id: 'nitro',
    category: 'utility',
    nameTh: 'ถัง Nitro',
    nameEn: 'Rear-Left Nitro Tank',
    mountLocationTh: 'ข้างหลังทางซ้ายของรถ',
    mountLocationEn: 'Rear-left side mount',
    effectTh: 'เร่งความเร็ว ยกล้อไฟออกท่อ 5 วิ (3 ครั้ง/ด่าน)',
    effectEn: '5s wheelie speed boost + exhaust flame (3x/stage)',
    price: 1500,
    accentHex: '#22c55e',
    badgeText: '3x NITRO',
  },
  ...DOLL_ITEM_IDS.map((dollId) => ({
    id: dollId,
    category: 'doll' as const,
    nameTh: 'ตุ๊กตาพลาสติกท้ายรถ',
    nameEn: 'Rear Plastic Doll',
    mountLocationTh: 'ท้ายรถ เหนือป้ายทะเบียน',
    mountLocationEn: 'Rear deck above license plate',
    effectTh: 'ติดเท่ๆ เฉยๆ (เรียงสูงสุด 3 ตัว)',
    effectEn: 'Cosmetic style (row of up to 3)',
    price: DOLL_UNIT_PRICE,
    accentHex: '#38bdf8',
    badgeText: 'MAX 3',
  })),
  {
    id: 'cap_rainbow',
    category: 'cap',
    nameTh: 'หมวก Gap สายรุ้ง',
    nameEn: 'Rainbow Cap',
    mountLocationTh: 'สวมบนหัวคนขับ',
    mountLocationEn: 'Driver headwear',
    effectTh: 'ปรับแต่งลุคเท่ (ไม่มีผลต่อการเล่น)',
    effectEn: 'Cosmetic style (no gameplay stat)',
    price: 1,
    accentHex: '#ec4899',
    badgeText: 'STYLE',
  },
  {
    id: 'cap_yellow',
    category: 'cap',
    nameTh: 'หมวก Gap สีเหลือง',
    nameEn: 'Yellow Cap',
    mountLocationTh: 'สวมบนหัวคนขับ',
    mountLocationEn: 'Driver headwear',
    effectTh: 'ปรับแต่งลุคเท่ (ไม่มีผลต่อการเล่น)',
    effectEn: 'Cosmetic style (no gameplay stat)',
    price: 1,
    accentHex: '#eab308',
    badgeText: 'STYLE',
  },
  {
    id: 'cap_black',
    category: 'cap',
    nameTh: 'หมวก Gap สีดำ',
    nameEn: 'Black Cap',
    mountLocationTh: 'สวมบนหัวคนขับ',
    mountLocationEn: 'Driver headwear',
    effectTh: 'ปรับแต่งลุคเท่ (ไม่มีผลต่อการเล่น)',
    effectEn: 'Cosmetic style (no gameplay stat)',
    price: 1,
    accentHex: '#94a3b8',
    badgeText: 'STYLE',
  },
  {
    id: 'glasses_black',
    category: 'glasses',
    nameTh: 'แว่นตากันแดดสีดำ',
    nameEn: 'Black Sunglasses',
    mountLocationTh: 'สวมบนหน้าคนขับ',
    mountLocationEn: 'Driver eyewear',
    effectTh: 'ปรับแต่งลุคเท่ (ไม่มีผลต่อการเล่น)',
    effectEn: 'Cosmetic eyewear (no gameplay stat)',
    price: 1,
    accentHex: '#64748b',
    badgeText: 'GLASSES',
  },
  {
    id: 'glasses_orange',
    category: 'glasses',
    nameTh: 'แว่นตากันแดดขอบดำเลนส์สีส้ม',
    nameEn: 'Orange Lens Shades',
    mountLocationTh: 'สวมบนหน้าคนขับ',
    mountLocationEn: 'Driver eyewear',
    effectTh: 'ปรับแต่งลุคเท่ (ไม่มีผลต่อการเล่น)',
    effectEn: 'Cosmetic eyewear (no gameplay stat)',
    price: 1,
    accentHex: '#f97316',
    badgeText: 'GLASSES',
  },
  {
    id: 'glasses_clear',
    category: 'glasses',
    nameTh: 'แว่นตาใสขอบสีน้ำตาลเลนส์สีใส',
    nameEn: 'Brown Frame Clear Glasses',
    mountLocationTh: 'สวมบนหน้าคนขับ',
    mountLocationEn: 'Driver eyewear',
    effectTh: 'ปรับแต่งลุคเท่ (ไม่มีผลต่อการเล่น)',
    effectEn: 'Cosmetic eyewear (no gameplay stat)',
    price: 1,
    accentHex: '#b45309',
    badgeText: 'GLASSES',
  },
  {
    id: 'glasses_blue',
    category: 'glasses',
    nameTh: 'แว่นตาฟ้าขอบสีขาวเลนส์สีฟ้า',
    nameEn: 'White Rim Blue Shades',
    mountLocationTh: 'สวมบนหน้าคนขับ',
    mountLocationEn: 'Driver eyewear',
    effectTh: 'ปรับแต่งลุคเท่ (ไม่มีผลต่อการเล่น)',
    effectEn: 'Cosmetic eyewear (no gameplay stat)',
    price: 1,
    accentHex: '#0ea5e9',
    badgeText: 'GLASSES',
  },
];

export function isValidGarageItemId(value: unknown): value is GarageItemId {
  return typeof value === 'string' && (GARAGE_ITEM_IDS as readonly string[]).includes(value);
}

export function sanitizeGarageItemList(raw: unknown): GarageItemId[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<GarageItemId>();
  for (const item of raw) {
    if (isValidGarageItemId(item)) {
      seen.add(item);
    }
  }
  return Array.from(seen);
}

export function itemIdsToLoadout(ids: readonly GarageItemId[]): EquippedLoadout {
  let cap: CapItemId | null = null;
  if (ids.includes('cap_rainbow')) cap = 'cap_rainbow';
  else if (ids.includes('cap_yellow')) cap = 'cap_yellow';
  else if (ids.includes('cap_black')) cap = 'cap_black';

  let glasses: GlassesItemId | null = null;
  if (ids.includes('glasses_black')) glasses = 'glasses_black';
  else if (ids.includes('glasses_orange')) glasses = 'glasses_orange';
  else if (ids.includes('glasses_clear')) glasses = 'glasses_clear';
  else if (ids.includes('glasses_blue')) glasses = 'glasses_blue';

  return {
    kratip: ids.includes('kratip'),
    speakers: ids.includes('speakers'),
    siren: ids.includes('siren'),
    amulet: ids.includes('amulet'),
    sideMirrors: ids.includes('side_mirrors'),
    nitro: ids.includes('nitro'),
    dollCount: DOLL_ITEM_IDS.filter((id) => ids.includes(id)).length,
    cap,
    glasses,
  };
}

export function loadoutToItemIds(loadout: EquippedLoadout): GarageItemId[] {
  const result: GarageItemId[] = [];
  if (loadout.kratip) result.push('kratip');
  if (loadout.speakers) result.push('speakers');
  if (loadout.siren) result.push('siren');
  if (loadout.amulet) result.push('amulet');
  if (loadout.sideMirrors) result.push('side_mirrors');
  if (loadout.nitro) result.push('nitro');
  const cleanDolls = Math.max(0, Math.min(MAX_DOLL_COUNT, Math.floor(loadout.dollCount || 0)));
  for (let i = 0; i < cleanDolls; i++) {
    result.push(DOLL_ITEM_IDS[i]);
  }
  if (loadout.cap) result.push(loadout.cap);
  if (loadout.glasses) result.push(loadout.glasses);
  return result;
}

export function isDollItemId(id: GarageItemId): id is DollItemId {
  return (DOLL_ITEM_IDS as readonly string[]).includes(id);
}

export function getDollCountFromIds(ids: readonly GarageItemId[]): number {
  return DOLL_ITEM_IDS.filter((id) => ids.includes(id)).length;
}

export function getNextBuyableDollId(ownedIds: readonly GarageItemId[]): DollItemId | null {
  return DOLL_ITEM_IDS.find((id) => !ownedIds.includes(id)) ?? null;
}

export function cycleEquippedDolls(
  ownedIds: readonly GarageItemId[],
  equippedIds: readonly GarageItemId[]
): GarageItemId[] {
  const ownedDolls = DOLL_ITEM_IDS.filter((id) => ownedIds.includes(id));
  if (ownedDolls.length === 0) {
    return equippedIds.filter((id) => !isDollItemId(id));
  }
  const currentEquippedCount = DOLL_ITEM_IDS.filter((id) => equippedIds.includes(id)).length;
  const nextCount = (currentEquippedCount + 1) % (ownedDolls.length + 1);
  return [
    ...equippedIds.filter((id) => !isDollItemId(id)),
    ...ownedDolls.slice(0, nextCount),
  ];
}

export function toggleGarageItemEquip(
  equippedIds: readonly GarageItemId[],
  itemId: GarageItemId
): GarageItemId[] {
  const isAlreadyEquipped = equippedIds.includes(itemId);
  if (isAlreadyEquipped) {
    return equippedIds.filter((id) => id !== itemId);
  }
  const isCap = itemId === 'cap_rainbow' || itemId === 'cap_yellow' || itemId === 'cap_black';
  if (isCap) {
    return [
      ...equippedIds.filter(
        (id) => id !== 'cap_rainbow' && id !== 'cap_yellow' && id !== 'cap_black'
      ),
      itemId,
    ];
  }
  const isGlasses =
    itemId === 'glasses_black' ||
    itemId === 'glasses_orange' ||
    itemId === 'glasses_clear' ||
    itemId === 'glasses_blue';
  if (isGlasses) {
    return [
      ...equippedIds.filter(
        (id) =>
          id !== 'glasses_black' &&
          id !== 'glasses_orange' &&
          id !== 'glasses_clear' &&
          id !== 'glasses_blue'
      ),
      itemId,
    ];
  }
  return [...equippedIds, itemId];
}

export function getGarageItemById(id: GarageItemId): GarageItemDefinition {
  return GARAGE_CATALOG.find((item) => item.id === id) ?? GARAGE_CATALOG[0];
}
