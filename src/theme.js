/**
 * =============================================================================
 * MASTER THEME COLOR CONFIGURATION (SINGLE SOURCE OF TRUTH)
 * =============================================================================
 * The ENTIRE website uses STRICTLY these 4 colors and NO other colors.
 * To change the theme colors across the entire website (both Light and Dark
 * modes, buttons, headers, cards, borders, badges, and print reports),
 * modify only the 4 HEX values below:
 *
 * - primary : Primary component background color (text inside is always white)
 * - accent  : Accent component background color (text inside is always black)
 * - white   : Pure white (Light Mode background & primary/black component text)
 * - black   : Pure black (Dark Mode background & accent/white component text)
 * =============================================================================
 */

export const THEME_COLORS = {

  //1 Teal Ocean
  // primary: '#0fa3a8',
  // accent: '#82ece4',
  // white: '#d9faf6',
  // black: '#062c30',

  //2 Midnight Emerald
  // primary: '#174d38',
  // accent: '#5ebe97',
  // white: '#d6f7e8',
  // black: '#071d16',
  
  //3 Deep Space
  // primary: '#0f1c2e',
  // accent: '#3e5c76',
  // white: '#d9e6f2',
  // black: '#0a101a',

  
  //4 Deep Space
  // primary: '#e25454',
  // accent: '#ffb29d',
  // white: '#ffe5de',
  // black: '#351016',

  //5 Artic Ice
  // primary: '#1e7ea0',
  // accent: '#a9e4f7',
  // white: '#e6f8ff',
  // black: '#0b2a3d',

  //Champagne Gold
  // primary: '#a66b2a',
  // accent: '#f2d7a4',
  // white: '#fff5e1',
  // black: '#2e1a05',

  //cyber lime
  //  primary: '#4a7c0e',
  //  accent: '#c7f45b',
  //  white: '#eafed6',
  //  black: '#0b1405',

   //Amethyst
  //  primary: '#7038a5',
  //  accent: '#d6b6f5',
  //  white: '#f3e8ff',
  //  black: '#24103d',

  
  //  4col
      primary: '#10b981',
      accent: '#6ee7b7',
      white: '#f0f7f2',
      black: '#111a17',
};

/**
 * Applies the 4 master theme colors to CSS custom properties on :root.
 */
export const applyThemeColors = () => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--theme-primary', THEME_COLORS.primary);
  root.style.setProperty('--theme-accent', THEME_COLORS.accent);
  root.style.setProperty('--theme-white', THEME_COLORS.white);
  root.style.setProperty('--theme-black', THEME_COLORS.black);
};

export default THEME_COLORS;
