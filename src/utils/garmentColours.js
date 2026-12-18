export const GARMENT_COLOUR_HEX = {
  red: '#e32636', scarlet: '#ff2400', crimson: '#dc143c', maroon: '#800000',
  burgundy: '#800020',
  orange: '#ff8c00', amber: '#ffbf00', yellow: '#ffd900', gold: '#d4af37',
  green: '#228b22', lime: '#84cc16', olive: '#808000', teal: '#008080',
  turquoise: '#40e0d0', cyan: '#00bcd4', blue: '#1769d2', navy: '#001f5b',
  royal: '#4169e1', sky: '#87ceeb', purple: '#800080', violet: '#8f00ff',
  pink: '#ff69b4', magenta: '#ff00ff', fuchsia: '#ff00ff',
  brown: '#8b4513', tan: '#d2b48c', beige: '#f5f5dc', cream: '#fffdd0',
  white: '#f5f5f5', ivory: '#fffff0', black: '#17191d', grey: '#92979f',
  gray: '#92979f', silver: '#c0c0c0', charcoal: '#41464e',
};

export const NEON_GARMENT_COLOUR_HEX = {
  red: '#ff1744', orange: '#ff6d00', yellow: '#efff00', green: '#39ff14',
  lime: '#b7ff00', blue: '#00b7ff', pink: '#ff00a8', purple: '#d500f9',
  cyan: '#00ffff', magenta: '#ff00ff',
};

export function getGarmentColourMap(customColours = []) {
  const colourMap = { ...GARMENT_COLOUR_HEX };
  customColours.forEach((colour) => {
    const key = String(colour?.name || '').trim().toLowerCase();
    const hex = String(colour?.hex || '').trim();
    if (key && !colourMap[key] && /^#[0-9a-f]{6}$/i.test(hex)) {
      colourMap[key] = hex;
    }
  });
  return colourMap;
}

export function getGarmentColourSwatch(name, customColours = []) {
  const words = String(name || '').toLowerCase().match(/[a-z]+/g) || [];
  const neon = words[0] === 'neon';
  const colourWords = words.filter((word) => word !== 'neon');
  const firstWord = colourWords[0];
  const secondWord = colourWords[1];
  const colourMap = getGarmentColourMap(customColours);
  const first = (neon && NEON_GARMENT_COLOUR_HEX[firstWord])
    || colourMap[firstWord];
  const second = secondWord ? colourMap[secondWord] : first;
  if (!first || !second) return null;
  return { first, second };
}

export function getUnrecognisedGarmentColourWords(name, customColours = []) {
  const words = String(name || '').toLowerCase().match(/[a-z]+/g) || [];
  const neon = words[0] === 'neon';
  const colourWords = words.filter((word) => word !== 'neon').slice(0, 2);
  const colourMap = getGarmentColourMap(customColours);
  return colourWords.flatMap((word, index) => {
    const recognised = (neon && index === 0 && NEON_GARMENT_COLOUR_HEX[word])
      || colourMap[word];
    return recognised ? [] : [{ word, index }];
  });
}

export function getVariantColourSwatch(variant, customColours = []) {
  const calculated = getGarmentColourSwatch(variant?.name, customColours);
  if (!calculated) return null;
  const stored = variant?.swatchColors;
  return stored && stored.first !== '#647080' ? stored : calculated;
}

export function getColourInputHex(value, fallback = '#808080') {
  const source = String(value || '').trim();
  if (/^#[0-9a-f]{6}$/i.test(source)) return source.toLowerCase();
  const rgb = source.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (!rgb) return fallback;
  return `#${[rgb[1], rgb[2], rgb[3]]
    .map((part) => Math.min(255, Number(part)).toString(16).padStart(2, '0'))
    .join('')}`;
}

export function replaceGarmentColourWord(name, colourWordIndex, replacement) {
  let currentIndex = 0;
  return String(name || '').replace(/[a-z]+/gi, (word) => {
    if (word.toLowerCase() === 'neon') return word;
    const matchedIndex = currentIndex;
    currentIndex += 1;
    return matchedIndex === colourWordIndex ? replacement : word;
  });
}
