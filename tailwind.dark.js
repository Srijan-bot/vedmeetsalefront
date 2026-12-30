/**
 * The dark theme. Every colour class (bg-sage-100, text-stone-600, …) keeps its name and changes its value when
 * <html> has the class "dark", so pages do not need a second set of classes.
 *
 * One name can need two values: sage-900 is a dark background in the footer and the colour of headings, which have
 * to turn light. That is why backgrounds, text and lines each have a list. A shade that is in no list is the same
 * in both themes. The light values are in tailwind.config.js.
 */
const PAGE = '#0e1410';

/** The lighter a surface, the closer it is: page, card, then whatever lies on a card. */
const BACKGROUNDS = {
  cream: PAGE,
  white: '#171f19',
  sage: { 50: '#1d261f', 100: '#232e25', 200: '#2e3b30', 300: '#3d4e3f', 700: '#4b7450', 800: '#3a6140', 900: '#203524' },
  earth: { 50: '#14110f', 100: '#2a2420', 200: '#352c27', 300: '#443932' },
  clay: { 100: '#31251f' },
  saffron: { 50: '#211c12', 100: '#302614', 200: '#523c13', 300: '#6d4c12' },
  stone: { 50: '#1a221c', 100: '#252d26', 200: '#333c34', 300: '#485249' },
  green: { 100: '#17392a' },
  red: { 50: '#341c1b', 100: '#472321' },
};

/** Headings and names are the warm ivory of the light theme's page. Green is left for links and icons. */
const TEXT = {
  sage: { 500: '#83a780', 600: '#9dbf98', 700: '#b9d2b3', 800: '#e2e4d5', 900: '#f3efe4' },
  earth: { 900: '#f0dfd5' },
  saffron: { 600: '#eea23f', 700: '#f3b25a', 800: '#f6c07a', 900: '#f9d19b' },
  stone: { 300: '#4a544b', 400: '#7f887d', 500: '#979f93', 600: '#adb3a6', 700: '#cdd0c4', 800: '#e1e2d8' },
  green: { 700: '#7fd19b' },
  red: { 600: '#f28b82', 700: '#f49a92', 800: '#f7b0a9', 900: '#f9c2bc' },
};

/** Borders, focus rings, dividers, underlines, and the colour of checkboxes. */
const LINES = {
  sage: {
    50: '#212b23', 100: '#212b23', 200: '#2a362c', 300: '#3b4a3d', 400: '#526654', 500: '#6d8f6c', 600: '#8bb086', 700: '#9dbf98', 800: '#b7d6ae', 900: '#d5e3cf',
  },
  saffron: { 100: '#453615', 200: '#523c13' },
  stone: { 50: '#212b23', 200: '#333c34', 300: '#485249', 400: '#697268', 600: '#adb3a6' },
  red: { 700: '#f49a92' },
};

/** Lines without a colour of their own, and the gap between a button and its focus ring. */
const DEFAULT_LINE = ['#e5e7eb', '#2a362c'];
const RING_GAP = ['#ffffff', PAGE];

const toChannels = (hex) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)).join(' ');

/** Fills `variables` with the dark values, and returns the colours with the light value as the fallback. */
function connect(kind, darkColors, lightColors, variables) {
  const toColor = (name, light, dark) => {
    variables[`--${kind}-${name}`] = toChannels(dark);
    return `rgb(var(--${kind}-${name}, ${toChannels(light)}) / <alpha-value>)`;
  };
  return Object.fromEntries(
    Object.entries(darkColors).map(([name, dark]) => [
      name,
      typeof dark === 'string'
        ? toColor(name, lightColors[name], dark)
        : Object.fromEntries(Object.entries(dark).map(([shade, hex]) => [shade, toColor(`${name}-${shade}`, lightColors[name][shade], hex)])),
    ]),
  );
}

/** What tailwind.config.js needs: the colours for theme.extend, and the rules that switch them. */
export function createThemes(lightColors) {
  const variables = {};
  const backgrounds = connect('bg', BACKGROUNDS, lightColors, variables);
  const text = connect('text', TEXT, lightColors, variables);
  const lines = connect('line', LINES, lightColors, variables);
  const single = connect('line', { default: DEFAULT_LINE[1], gap: RING_GAP[1] }, { default: DEFAULT_LINE[0], gap: RING_GAP[0] }, variables);

  return {
    colors: {
      backgroundColor: backgrounds,
      textColor: text,
      placeholderColor: text,
      borderColor: { ...lines, DEFAULT: single.default.replace('<alpha-value>', '1') },
      divideColor: { ...lines, DEFAULT: single.default.replace('<alpha-value>', '1') },
      ringColor: lines,
      ringOffsetColor: { DEFAULT: single.gap.replace('<alpha-value>', '1') },
      outlineColor: lines,
      textDecorationColor: lines,
      accentColor: lines,
    },
    rules: {
      // On screens only: paper is always white.
      '@media screen': {
        '.dark': { colorScheme: 'dark', ...variables },
        // Bills look the same in both themes. Without a value, every colour falls back to the light one.
        '.dark .always-light': { colorScheme: 'light', ...Object.fromEntries(Object.keys(variables).map((name) => [name, 'initial'])) },
      },
    },
  };
}
