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

function getWords(value) {
  return String(value || '').toLowerCase().match(/[a-z]+/g) || [];
}

function getCustomColourMatches(customColours = []) {
  return customColours
    .map((colour) => ({
      words: getWords(colour?.name),
      hex: String(colour?.hex || '').trim().toLowerCase(),
    }))
    .filter((colour) => colour.words.length && /^#[0-9a-f]{6}$/.test(colour.hex))
    .sort((a, b) => b.words.length - a.words.length);
}

function findCustomColourAt(words, start, customMatches) {
  return customMatches.find((colour) =>
    colour.words.every((word, offset) => words[start + offset] === word)
  ) || null;
}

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
  const words = getWords(name);
  const customMatches = getCustomColourMatches(customColours);
  const colours = [];
  let wordIndex = 0;
  let cursor = 0;

  while (cursor < words.length && colours.length < 2) {
    const custom = findCustomColourAt(words, cursor, customMatches);
    if (custom) {
      colours.push(custom.hex);
      const matchedWords = custom.words;
      wordIndex += matchedWords.filter((word) => word !== 'neon').length;
      cursor += matchedWords.length;
      continue;
    }

    const word = words[cursor];
    if (word === 'neon') {
      const next = words[cursor + 1];
      if (next && NEON_GARMENT_COLOUR_HEX[next]) {
        colours.push(NEON_GARMENT_COLOUR_HEX[next]);
        wordIndex += 1;
        cursor += 2;
      } else {
        cursor += 1;
      }
      continue;
    }

    const hex = GARMENT_COLOUR_HEX[word];
    colours.push(hex || null);
    wordIndex += 1;
    cursor += 1;
  }

  if (!colours.length || !colours[0] || (colours.length > 1 && !colours[1])) return null;
  const first = colours[0];
  const second = colours[1] || first;
  return { first, second };
}

export function getUnrecognisedGarmentColourWords(name, customColours = []) {
  const words = getWords(name);
  const customMatches = getCustomColourMatches(customColours);
  const unrecognised = [];
  let wordIndex = 0;
  let colourTermCount = 0;
  let cursor = 0;

  while (cursor < words.length && colourTermCount < 2) {
    const custom = findCustomColourAt(words, cursor, customMatches);
    if (custom) {
      wordIndex += custom.words.filter((word) => word !== 'neon').length;
      cursor += custom.words.length;
      colourTermCount += 1;
      continue;
    }

    const word = words[cursor];
    if (word === 'neon') {
      const next = words[cursor + 1];
      if (next && NEON_GARMENT_COLOUR_HEX[next]) {
        wordIndex += 1;
        cursor += 2;
        colourTermCount += 1;
      } else {
        cursor += 1;
      }
      continue;
    }

    if (!GARMENT_COLOUR_HEX[word]) {
      unrecognised.push({ word, index: wordIndex });
    }
    wordIndex += 1;
    cursor += 1;
    colourTermCount += 1;
  }

  return unrecognised;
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
  const source = String(name || '');
  const words = [...source.matchAll(/[a-z]+/gi)];
  const colourWords = words.filter((match) => match[0].toLowerCase() !== 'neon');
  const target = colourWords[colourWordIndex];
  if (!target) return source;

  let start = target.index;
  if (
    /^neon\s+/i.test(String(replacement || '').trim()) &&
    words.some((match) =>
      match[0].toLowerCase() === 'neon' &&
      match.index + match[0].length <= target.index &&
      source.slice(match.index + match[0].length, target.index).trim() === ''
    )
  ) {
    const neonPrefix = words.find((match) =>
      match[0].toLowerCase() === 'neon' &&
      match.index + match[0].length <= target.index &&
      source.slice(match.index + match[0].length, target.index).trim() === ''
    );
    if (neonPrefix) start = neonPrefix.index;
  }

  return `${source.slice(0, start)}${String(replacement || '').trim()}${source.slice(target.index + target[0].length)}`;
}
