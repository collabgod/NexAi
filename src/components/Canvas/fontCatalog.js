export const WEIGHT_STOPS = [100, 200, 300, 400, 500, 600, 700, 800, 900];

export const WEIGHT_LABELS = {
  100: 'Thin',
  200: 'Extra Light',
  300: 'Light',
  400: 'Regular',
  500: 'Medium',
  600: 'Semi Bold',
  700: 'Bold',
  800: 'Extra Bold',
  900: 'Black',
};

export const FONT_LIST = [
  { name: 'Inter', family: 'Inter', category: '英文', system: true },
  { name: 'Arial', family: 'Arial', category: '英文', system: true },
  { name: 'Georgia', family: 'Georgia', category: '英文', system: true },
  { name: 'Times New Roman', family: 'Times New Roman', category: '英文', system: true },
  { name: 'Courier New', family: 'Courier New', category: '英文', system: true },
  { name: 'Impact', family: 'Impact', category: '英文', system: true },

  { name: 'Roboto', family: 'Roboto', category: '英文', system: false },
  { name: 'Open Sans', family: 'Open Sans', category: '英文', system: false },
  { name: 'Lato', family: 'Lato', category: '英文', system: false },
  { name: 'Montserrat', family: 'Montserrat', category: '英文', system: false },
  { name: 'Poppins', family: 'Poppins', category: '英文', system: false },
  { name: 'Raleway', family: 'Raleway', category: '英文', system: false },
  { name: 'Oswald', family: 'Oswald', category: '英文', system: false },
  { name: 'Merriweather', family: 'Merriweather', category: '英文', system: false },
  { name: 'Playfair Display', family: 'Playfair Display', category: '英文', system: false },
  { name: 'Bebas Neue', family: 'Bebas Neue', category: '英文', system: false },
  { name: 'Dancing Script', family: 'Dancing Script', category: '英文', system: false },
  { name: 'Pacifico', family: 'Pacifico', category: '英文', system: false },
  { name: 'Nunito', family: 'Nunito', category: '英文', system: false },
  { name: 'Ubuntu', family: 'Ubuntu', category: '英文', system: false },
  { name: 'PT Sans', family: 'PT Sans', category: '英文', system: false },
  { name: 'Fira Sans', family: 'Fira Sans', category: '英文', system: false },
  { name: 'Work Sans', family: 'Work Sans', category: '英文', system: false },
  { name: 'Source Sans 3', family: 'Source Sans 3', category: '英文', system: false },
  { name: 'Source Serif 4', family: 'Source Serif 4', category: '英文', system: false },
  { name: 'DM Sans', family: 'DM Sans', category: '英文', system: false },
  { name: 'Manrope', family: 'Manrope', category: '英文', system: false },
  { name: 'Rubik', family: 'Rubik', category: '英文', system: false },
  { name: 'Cabin', family: 'Cabin', category: '英文', system: false },
  { name: 'Inconsolata', family: 'Inconsolata', category: '英文', system: false },
  { name: 'JetBrains Mono', family: 'JetBrains Mono', category: '英文', system: false },
  { name: 'Archivo', family: 'Archivo', category: '英文', system: false },
  { name: 'Karla', family: 'Karla', category: '英文', system: false },

  { name: '思源黑体', family: 'Noto Sans SC', category: '中文', system: false },
  { name: '思源宋体', family: 'Noto Serif SC', category: '中文', system: false },
  { name: '站酷小薇', family: 'ZCOOL XiaoWei', category: '中文', system: false },
  { name: '庆科黄油', family: 'ZCOOL QingKe HuangYou', category: '中文', system: false },
  { name: '站酷快乐体', family: 'ZCOOL KuaiLe', category: '中文', system: false },
  { name: '马善政楷书', family: 'Ma Shan Zheng', category: '中文', system: false },
  { name: '龙藏体', family: 'Long Cang', category: '中文', system: false },
  { name: 'Noto Sans TC', family: 'Noto Sans TC', category: '中文', system: false },
  { name: 'Noto Sans HK', family: 'Noto Sans HK', category: '中文', system: false },
  { name: 'Noto Serif TC', family: 'Noto Serif TC', category: '中文', system: false },
  { name: 'Noto Serif HK', family: 'Noto Serif HK', category: '中文', system: false },
  { name: '知漫行书', family: 'Zhi Mang Xing', category: '中文', system: false },
];

export const SYSTEM_FONT_FAMILIES = FONT_LIST.filter((font) => font.system).map((font) => font.family);

export const FONT_WEIGHT_SUPPORT = {
  Inter: { weights: WEIGHT_STOPS, italic: true },
  Arial: { weights: [400, 700], italic: true },
  Georgia: { weights: [400, 700], italic: true },
  'Times New Roman': { weights: [400, 700], italic: true },
  'Courier New': { weights: [400, 700], italic: true },
  Impact: { weights: [400], italic: false },

  Roboto: { weights: WEIGHT_STOPS, italic: true },
  'Open Sans': { weights: WEIGHT_STOPS, italic: true },
  Lato: { weights: WEIGHT_STOPS, italic: true },
  Montserrat: { weights: WEIGHT_STOPS, italic: true },
  Poppins: { weights: WEIGHT_STOPS, italic: true },
  Raleway: { weights: WEIGHT_STOPS, italic: true },
  Oswald: { weights: WEIGHT_STOPS, italic: false },
  Merriweather: { weights: [300, 400, 700, 900], italic: true },
  'Playfair Display': { weights: [400, 500, 600, 700, 800, 900], italic: true },
  'Bebas Neue': { weights: [400], italic: false },
  'Dancing Script': { weights: [400, 500, 600, 700], italic: false },
  Pacifico: { weights: [400], italic: false },
  Nunito: { weights: WEIGHT_STOPS, italic: true },
  Ubuntu: { weights: [300, 400, 500, 700], italic: true },
  'PT Sans': { weights: [400, 700], italic: true },
  'Fira Sans': { weights: WEIGHT_STOPS, italic: true },
  'Work Sans': { weights: WEIGHT_STOPS, italic: true },
  'Source Sans 3': { weights: WEIGHT_STOPS, italic: true },
  'Source Serif 4': { weights: WEIGHT_STOPS, italic: true },
  'DM Sans': { weights: WEIGHT_STOPS, italic: true },
  Manrope: { weights: WEIGHT_STOPS, italic: false },
  Rubik: { weights: WEIGHT_STOPS, italic: true },
  Cabin: { weights: [400, 500, 600, 700], italic: true },
  Inconsolata: { weights: [200, 300, 400, 500, 600, 700, 800, 900], italic: false },
  'JetBrains Mono': { weights: [100, 200, 300, 400, 500, 600, 700, 800], italic: true },
  Archivo: { weights: WEIGHT_STOPS, italic: true },
  Karla: { weights: [200, 300, 400, 500, 600, 700, 800], italic: true },

  'Noto Sans SC': { weights: WEIGHT_STOPS, italic: false },
  'Noto Serif SC': { weights: WEIGHT_STOPS, italic: false },
  'ZCOOL XiaoWei': { weights: [400], italic: false },
  'ZCOOL QingKe HuangYou': { weights: [400], italic: false },
  'ZCOOL KuaiLe': { weights: [400], italic: false },
  'Ma Shan Zheng': { weights: [400], italic: false },
  'Long Cang': { weights: [400], italic: false },
  'Noto Sans TC': { weights: WEIGHT_STOPS, italic: false },
  'Noto Sans HK': { weights: WEIGHT_STOPS, italic: false },
  'Noto Serif TC': { weights: WEIGHT_STOPS, italic: false },
  'Noto Serif HK': { weights: WEIGHT_STOPS, italic: false },
  'Zhi Mang Xing': { weights: [400], italic: false },
};

export const getFontWeightProfile = (family) => {
  const profile = FONT_WEIGHT_SUPPORT[family];
  if (!profile) return { weights: [400], italic: false };
  const uniqueSorted = [...new Set(profile.weights || [400])].sort((a, b) => a - b);
  return { weights: uniqueSorted.length ? uniqueSorted : [400], italic: !!profile.italic };
};

export const getWeightOptionsForFamily = (family) => {
  const { weights, italic } = getFontWeightProfile(family);
  const normal = weights.map((weight) => ({
    key: `${weight}-normal`,
    weight,
    italic: false,
    label: WEIGHT_LABELS[weight] || String(weight),
  }));

  if (!italic) return normal;

  const italicOptions = weights.map((weight) => ({
    key: `${weight}-italic`,
    weight,
    italic: true,
    label: `${WEIGHT_LABELS[weight] || String(weight)} Italic`,
  }));

  return [...normal, ...italicOptions];
};

export const normalizeFontWeight = (value) => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.min(900, Math.max(100, Math.round(value / 100) * 100));
  }
  if (typeof value === 'string') {
    const lowered = value.toLowerCase();
    if (lowered === 'normal') return 400;
    if (lowered === 'bold') return 700;
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return Math.min(900, Math.max(100, Math.round(parsed / 100) * 100));
    }
  }
  return 400;
};

export const findWeightOption = (options, fontWeight, fontStyle) => {
  const normalizedWeight = normalizeFontWeight(fontWeight);
  const isItalic = String(fontStyle || 'normal').toLowerCase() === 'italic';

  return options.find((opt) => opt.weight === normalizedWeight && opt.italic === isItalic)
    || options.find((opt) => opt.weight === normalizedWeight && !opt.italic)
    || options.find((opt) => !opt.italic)
    || options[0];
};
