import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

/**
 * NATO Vanguard — Photorealistic Camouflage Flat-Lay Wallpaper Generator
 *
 * Uses the original photorealistic overhead camouflage + topographic contour
 * studio template (rifle, fighting knife, military compass, subdued embroidered
 * Velcro flag patch on full-bleed woven camo fabric with clean left icon space):
 *   - Flagship 4K NATO Alliance wallpaper (nato_alliance_wallpaper_*.jpg)
 *   - NATO Vanguard SDDM Login Backdrop (nato_sddm_backdrop_*.jpg)
 *   - United Kingdom (exact original british_vanguard_wallpaper_*.jpg untouched)
 *   - United States (bespoke M4A1 SOPMOD + USMC KA-BAR + Cammenga compass render)
 *   - All other 30 NATO member nations: matched photorealistic rifle/knife/compass
 *     camouflage base with nation-specific camo tone grade and realistic subdued
 *     stitched embroidered Velcro national flag patch.
 */

export type BaseKitTemplate = 'uk_bullpup' | 'us_carbine';

export interface NatoCountrySpec {
  slug: string;
  name: string;
  code: string;
  joined: number;
  camoName: string;
  rifleName: string;
  knifeName: string;
  compassName: string;
  baseKit: BaseKitTemplate;
  /** Subtle camo cloth tone shift matching the nation's field pattern */
  camoGrade?: { brightness?: number; saturation?: number; hue?: number };
  /** True when a dedicated direct studio render exists for this nation */
  bespokeRender?: boolean;
}

export const NATO_COUNTRIES: NatoCountrySpec[] = [
  {
    slug: 'albania',
    name: 'Albania',
    code: 'ALB',
    joined: 2009,
    camoName: 'Albanian Woodland Digital',
    rifleName: 'Beretta ARX160 / M4A1',
    knifeName: 'Extrema Ratio Fulcrum Bayonet',
    compassName: 'Silva Ranger Military',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 0.98, saturation: 1.04, hue: -6 },
  },
  {
    slug: 'belgium',
    name: 'Belgium',
    code: 'BEL',
    joined: 1949,
    camoName: 'Belgian Multicam / Jigsaw',
    rifleName: 'FN SCAR-L',
    knifeName: 'FN Combat Bayonet / Dagger',
    compassName: 'Silva Expedition Military',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 1.0, saturation: 1.05, hue: -8 },
  },
  {
    slug: 'bulgaria',
    name: 'Bulgaria',
    code: 'BGR',
    joined: 2004,
    camoName: 'M18 Bulgarian Splinter',
    rifleName: 'Arsenal AR-M1 / M5F',
    knifeName: 'AK-74 / M9 Combat Knife',
    compassName: 'Adrianov / Military Lensatic',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 0.96, saturation: 0.95, hue: 4 },
  },
  {
    slug: 'canada',
    name: 'Canada',
    code: 'CAN',
    joined: 1949,
    camoName: 'CADPAT Temperate Woodland',
    rifleName: 'Colt Canada C7A2 / C8',
    knifeName: 'CANEX / C7 Fighting Bayonet',
    compassName: 'Silva Ranger 515 Military',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 0.96, saturation: 1.14, hue: 14 },
  },
  {
    slug: 'croatia',
    name: 'Croatia',
    code: 'HRV',
    joined: 2009,
    camoName: 'CROPAT Digital Woodland',
    rifleName: 'HS Produkt VHS-2',
    knifeName: 'VHS-K2 Combat Knife',
    compassName: 'Silva Field Military Compass',
    baseKit: 'uk_bullpup',
    camoGrade: { brightness: 0.98, saturation: 1.04, hue: 6 },
  },
  {
    slug: 'czechia',
    name: 'Czechia',
    code: 'CZE',
    joined: 1999,
    camoName: 'vz. 95 Leaf Woodland',
    rifleName: 'CZ BREN 2',
    knifeName: 'Mikov UTON vz. 75',
    compassName: 'Buzola Military Prismatic',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 0.97, saturation: 1.08, hue: 10 },
  },
  {
    slug: 'denmark',
    name: 'Denmark',
    code: 'DNK',
    joined: 1949,
    camoName: 'M/11 Multicam / M/84',
    rifleName: 'Colt Canada M/10 (C8 IUR)',
    knifeName: 'M/95 Combat Bayonet Knife',
    compassName: 'Silva Expedition 4 Military',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 0.99, saturation: 1.02, hue: 8 },
  },
  {
    slug: 'estonia',
    name: 'Estonia',
    code: 'EST',
    joined: 2004,
    camoName: 'ESTDCU Digital Boreal',
    rifleName: 'LMT R-20 Rahe',
    knifeName: 'Glock FM 78 / Field Knife',
    compassName: 'Suunto MC-2G Military',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 0.95, saturation: 0.96, hue: 16 },
  },
  {
    slug: 'finland',
    name: 'Finland',
    code: 'FIN',
    joined: 2023,
    camoName: 'M05 Finnish Boreal Woodland',
    rifleName: 'Sako RK 62M / M23',
    knifeName: 'Peltonen M95 Sissipuukko',
    compassName: 'Suunto MC-2G / M-9',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 0.94, saturation: 1.12, hue: 20 },
  },
  {
    slug: 'france',
    name: 'France',
    code: 'FRA',
    joined: 1949,
    camoName: 'French CCE Woodland',
    rifleName: 'HK416F-S',
    knifeName: 'Wildsteer / Poignard Mle',
    compassName: 'Morin / Silva Military Compass',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 0.98, saturation: 1.06, hue: -5 },
  },
  {
    slug: 'germany',
    name: 'Germany',
    code: 'DEU',
    joined: 1955,
    camoName: 'Bundeswehr Flecktarn',
    rifleName: 'HK G36 / HK416A8 (G95A1)',
    knifeName: 'Eickhorn KM2000 Tanto',
    compassName: 'Breithaupt CONAT / Recta DP-6',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 0.97, saturation: 1.08, hue: -10 },
  },
  {
    slug: 'greece',
    name: 'Greece',
    code: 'GRC',
    joined: 1952,
    camoName: 'Greek Lizard Woodland',
    rifleName: 'M4A1 / HK G3A3',
    knifeName: 'M7 / Hellenic Combat Knife',
    compassName: 'Cammenga / Lensatic Military',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 1.02, saturation: 0.98, hue: -12 },
  },
  {
    slug: 'hungary',
    name: 'Hungary',
    code: 'HUN',
    joined: 1999,
    camoName: 'Hungarian 2015M Multicam',
    rifleName: 'CZ BREN 2',
    knifeName: 'M9 / Honvéd Combat Knife',
    compassName: 'MOM / Military Lensatic',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 1.0, saturation: 0.98, hue: -4 },
  },
  {
    slug: 'iceland',
    name: 'Iceland',
    code: 'ISL',
    joined: 1949,
    camoName: 'North Atlantic Maritime Slate',
    rifleName: 'HK MP5 / NATO Patrol Carbine',
    knifeName: 'Nordic Maritime Utility Knife',
    compassName: 'Silva Expedition Marine',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 0.92, saturation: 0.82, hue: 26 },
  },
  {
    slug: 'italy',
    name: 'Italy',
    code: 'ITA',
    joined: 1949,
    camoName: 'Italian Vegetato Woodland',
    rifleName: 'Beretta ARX160 A1',
    knifeName: 'Extrema Ratio Fulcrum',
    compassName: 'Konus / Recta Military Compass',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 1.02, saturation: 1.08, hue: -14 },
  },
  {
    slug: 'latvia',
    name: 'Latvia',
    code: 'LVA',
    joined: 2004,
    camoName: 'WoodLatPat / M20 Pixel',
    rifleName: 'HK G36V',
    knifeName: 'Glock FM 78 Field Knife',
    compassName: 'Suunto MC-2G Military',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 0.97, saturation: 1.04, hue: 8 },
  },
  {
    slug: 'lithuania',
    name: 'Lithuania',
    code: 'LTU',
    joined: 2004,
    camoName: 'M05 / M11 Lithuanian Forest',
    rifleName: 'HK G36KA4M1',
    knifeName: 'KM2000 / Field Combat Knife',
    compassName: 'Silva Ranger Military',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 0.96, saturation: 1.06, hue: 12 },
  },
  {
    slug: 'luxembourg',
    name: 'Luxembourg',
    code: 'LUX',
    joined: 1949,
    camoName: 'Luxembourg Temperate Camo',
    rifleName: 'Steyr AUG A1 / HK416',
    knifeName: 'Glock FM 78 Field Knife',
    compassName: 'Recta DP-6 Military',
    baseKit: 'uk_bullpup',
    camoGrade: { brightness: 0.99, saturation: 1.02, hue: 2 },
  },
  {
    slug: 'montenegro',
    name: 'Montenegro',
    code: 'MNE',
    joined: 2017,
    camoName: 'Montenegrin Digital Woodland',
    rifleName: 'HK G36 / Tara TM-4',
    knifeName: 'Tactical Field Fighting Knife',
    compassName: 'Military Lensatic Compass',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 0.97, saturation: 1.02, hue: -4 },
  },
  {
    slug: 'netherlands',
    name: 'Netherlands',
    code: 'NLD',
    joined: 1949,
    camoName: 'Dutch NFP Green Fractal',
    rifleName: 'Colt Canada C7NLD / C8NLD',
    knifeName: 'Eickhorn KCB-77 / Field Knife',
    compassName: 'Recta DP-6 / Silva Military',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 0.98, saturation: 1.1, hue: 10 },
  },
  {
    slug: 'north-macedonia',
    name: 'North Macedonia',
    code: 'MKD',
    joined: 2020,
    camoName: 'Macedonian Woodland Camo',
    rifleName: 'M4A1 Carbine',
    knifeName: 'M9 Military Combat Knife',
    compassName: 'Military Lensatic Compass',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 0.99, saturation: 1.0, hue: -8 },
  },
  {
    slug: 'norway',
    name: 'Norway',
    code: 'NOR',
    joined: 1949,
    camoName: 'Norwegian M/98 Woodland',
    rifleName: 'HK416N',
    knifeName: 'Strømeng Samekniv / KM Combat',
    compassName: 'Silva Expedition 4 Military',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 0.95, saturation: 1.05, hue: 16 },
  },
  {
    slug: 'poland',
    name: 'Poland',
    code: 'POL',
    joined: 1999,
    camoName: 'wz. 93 Pantera Woodland',
    rifleName: 'FB MSBS Grot C16',
    knifeName: 'Gerlach wz. 98 Military Dagger',
    compassName: 'Polish Military Lensatic Compass',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 0.97, saturation: 1.08, hue: 4 },
  },
  {
    slug: 'portugal',
    name: 'Portugal',
    code: 'PRT',
    joined: 1949,
    camoName: 'M18 Portuguese Multicam',
    rifleName: 'FN SCAR-L STD',
    knifeName: 'Aitor / Combat Field Knife',
    compassName: 'Silva Ranger Military',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 1.01, saturation: 1.04, hue: -10 },
  },
  {
    slug: 'romania',
    name: 'Romania',
    code: 'ROU',
    joined: 2004,
    camoName: 'M2017 Romanian Mosaic',
    rifleName: 'PA md. 86 / NATO Carbine',
    knifeName: 'Romanian Combat Bayonet Knife',
    compassName: 'Military Prismatic Compass',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 0.99, saturation: 1.02, hue: -6 },
  },
  {
    slug: 'slovakia',
    name: 'Slovakia',
    code: 'SVK',
    joined: 2004,
    camoName: 'vz. 2007 Digital Forest',
    rifleName: 'CZ BREN 2',
    knifeName: 'UTON vz. 75 Combat Knife',
    compassName: 'Buzola Military Sighting Compass',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 0.96, saturation: 1.06, hue: 12 },
  },
  {
    slug: 'slovenia',
    name: 'Slovenia',
    code: 'SVN',
    joined: 2004,
    camoName: 'SLOCAM Multicam',
    rifleName: 'FN F2000S',
    knifeName: 'Extrema Ratio / Combat Knife',
    compassName: 'Recta / Silva Military Compass',
    baseKit: 'uk_bullpup',
    camoGrade: { brightness: 1.0, saturation: 1.02, hue: 4 },
  },
  {
    slug: 'spain',
    name: 'Spain',
    code: 'ESP',
    joined: 1982,
    camoName: 'M09 Spanish Pixelado Boscoso',
    rifleName: 'HK G36E',
    knifeName: 'Aitor Oso Negro Combat Knife',
    compassName: 'Recta DP-6 Military Compass',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 1.02, saturation: 1.04, hue: -14 },
  },
  {
    slug: 'sweden',
    name: 'Sweden',
    code: 'SWE',
    joined: 2024,
    camoName: 'Swedish M90 Splinter Camo',
    rifleName: 'Bofors Ak 5C / Ak 24',
    knifeName: 'Mora 2000 / Fällkniven F1',
    compassName: 'Silva Expedition 4 Military',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 0.96, saturation: 1.12, hue: 18 },
  },
  {
    slug: 'turkiye',
    name: 'Türkiye',
    code: 'TUR',
    joined: 1952,
    camoName: 'M2021 Turkish Woodland',
    rifleName: 'MKE MPT-76',
    knifeName: 'Bora M2000 Tactical Knife',
    compassName: 'Silva / MKE Military Compass',
    baseKit: 'us_carbine',
    camoGrade: { brightness: 1.01, saturation: 1.0, hue: -12 },
  },
  {
    slug: 'united-kingdom',
    name: 'United Kingdom',
    code: 'GBR',
    joined: 1949,
    camoName: 'British MTP Multi-Terrain',
    rifleName: 'SA80 L85A3',
    knifeName: 'Fairbairn-Sykes Commando Dagger',
    compassName: 'Francis Barker M73 Prismatic',
    baseKit: 'uk_bullpup',
    bespokeRender: true,
  },
  {
    slug: 'united-states',
    name: 'United States',
    code: 'USA',
    joined: 1949,
    camoName: 'US Army OCP Multicam',
    rifleName: 'M4A1 SOPMOD',
    knifeName: 'USMC KA-BAR Fighting Knife',
    compassName: 'Cammenga 3H Tritium Lensatic',
    baseKit: 'us_carbine',
    bespokeRender: true,
  },
];

function starPoints(cx: number, cy: number, rOuter: number, rInner: number, points = 5, startDeg = -90): string {
  const coords: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const rad = ((startDeg + (i * 180) / points) * Math.PI) / 180;
    const r = i % 2 === 0 ? rOuter : rInner;
    coords.push(`${(cx + r * Math.cos(rad)).toFixed(2)},${(cy + r * Math.sin(rad)).toFixed(2)}`);
  }
  return coords.join(' ');
}

/**
 * Accurate national flag vector geometry in (0..600, 0..360) space.
 */
function renderRawFlagGraphics(slug: string): string {
  const W = 600;
  const H = 360;

  switch (slug) {
    case 'albania':
      return `
        <rect width="${W}" height="${H}" fill="#DA291C"/>
        <g transform="translate(300,182)" fill="#111111">
          <path d="M0,-84 L-12,-70 L-36,-86 L-56,-76 L-44,-62 L-24,-62 L-16,-44 L-48,-56 L-108,-68 L-82,-42 L-116,-36 L-76,-18 L-106,-6 L-64,6 L-88,22 L-42,20 L-22,42 L-48,74 L-26,76 L-12,56 L-16,88 L0,74 L16,88 L12,56 L26,76 L48,74 L22,42 L42,20 L88,22 L64,6 L106,-6 L76,-18 L116,-36 L82,-42 L108,-68 L48,-56 L16,-44 L24,-62 L44,-62 L56,-76 L36,-86 L12,-70 Z"/>
          <path d="M-28,-74 L-50,-72 L-38,-65 Z M28,-74 L50,-72 L38,-65 Z" fill="#DA291C"/>
        </g>`;

    case 'belgium':
      return `
        <rect x="0" y="0" width="200" height="${H}" fill="#141414"/>
        <rect x="200" y="0" width="200" height="${H}" fill="#FDDA24"/>
        <rect x="400" y="0" width="200" height="${H}" fill="#EF3340"/>`;

    case 'bulgaria':
      return `
        <rect x="0" y="0" width="${W}" height="120" fill="#FFFFFF"/>
        <rect x="0" y="120" width="${W}" height="120" fill="#00966E"/>
        <rect x="0" y="240" width="${W}" height="120" fill="#D62612"/>`;

    case 'canada':
      return `
        <rect x="0" y="0" width="150" height="${H}" fill="#D80621"/>
        <rect x="150" y="0" width="300" height="${H}" fill="#FFFFFF"/>
        <rect x="450" y="0" width="150" height="${H}" fill="#D80621"/>
        <path d="M300,66 L282,112 L262,104 L270,154 L232,126 L224,144 L194,138 L206,174 L188,186 L236,222 L228,242 L294,234 L292,294 L308,294 L306,234 L372,242 L364,222 L412,186 L394,174 L406,138 L376,144 L368,126 L330,154 L338,104 L318,112 Z" fill="#D80621"/>`;

    case 'croatia': {
      let checks = '';
      const sx = 248, sy = 128, cw = 20.8, ch = 20.8;
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          const fill = (r + c) % 2 === 0 ? '#FF0000' : '#FFFFFF';
          checks += `<rect x="${(sx + c * cw).toFixed(1)}" y="${(sy + r * ch).toFixed(1)}" width="${(cw + 0.5).toFixed(1)}" height="${(ch + 0.5).toFixed(1)}" fill="${fill}"/>`;
        }
      }
      return `
        <rect x="0" y="0" width="${W}" height="120" fill="#FF0000"/>
        <rect x="0" y="120" width="${W}" height="120" fill="#FFFFFF"/>
        <rect x="0" y="240" width="${W}" height="120" fill="#171796"/>
        <defs><clipPath id="hrShield"><path d="M248,128 H352 V198 C352,232 326,252 300,262 C274,252 248,232 248,198 Z"/></clipPath></defs>
        <polygon points="244,126 266,126 262,98 248,106" fill="#0093DD" stroke="#D4A843" stroke-width="2"/>
        <polygon points="266,126 289,126 287,94 268,98" fill="#171796" stroke="#D4A843" stroke-width="2"/>
        <polygon points="289,126 311,126 311,92 289,92" fill="#0093DD" stroke="#D4A843" stroke-width="2"/>
        <polygon points="311,126 334,126 332,98 313,94" fill="#171796" stroke="#D4A843" stroke-width="2"/>
        <polygon points="334,126 356,126 352,106 338,98" fill="#0093DD" stroke="#D4A843" stroke-width="2"/>
        <g clip-path="url(#hrShield)">${checks}</g>
        <path d="M248,128 H352 V198 C352,232 326,252 300,262 C274,252 248,232 248,198 Z" fill="none" stroke="#FF0000" stroke-width="3"/>`;
    }

    case 'czechia':
      return `
        <rect x="0" y="0" width="${W}" height="180" fill="#FFFFFF"/>
        <rect x="0" y="180" width="${W}" height="180" fill="#D7141A"/>
        <polygon points="0,0 300,180 0,360" fill="#11457E"/>`;

    case 'denmark':
      return `
        <rect width="${W}" height="${H}" fill="#C8102E"/>
        <rect x="176" y="0" width="52" height="${H}" fill="#FFFFFF"/>
        <rect x="0" y="154" width="${W}" height="52" fill="#FFFFFF"/>`;

    case 'estonia':
      return `
        <rect x="0" y="0" width="${W}" height="120" fill="#0072CE"/>
        <rect x="0" y="120" width="${W}" height="120" fill="#111111"/>
        <rect x="0" y="240" width="${W}" height="120" fill="#FFFFFF"/>`;

    case 'finland':
      return `
        <rect width="${W}" height="${H}" fill="#FFFFFF"/>
        <rect x="166" y="0" width="84" height="${H}" fill="#003580"/>
        <rect x="0" y="138" width="${W}" height="84" fill="#003580"/>`;

    case 'france':
      return `
        <rect x="0" y="0" width="200" height="${H}" fill="#002654"/>
        <rect x="200" y="0" width="200" height="${H}" fill="#FFFFFF"/>
        <rect x="400" y="0" width="200" height="${H}" fill="#CE1126"/>`;

    case 'germany':
      return `
        <rect x="0" y="0" width="${W}" height="120" fill="#111111"/>
        <rect x="0" y="120" width="${W}" height="120" fill="#DD0000"/>
        <rect x="0" y="240" width="${W}" height="120" fill="#FFCE00"/>`;

    case 'greece': {
      let stripes = '';
      for (let i = 0; i < 9; i++) {
        stripes += `<rect x="0" y="${i * 40}" width="${W}" height="40.5" fill="${i % 2 === 0 ? '#0D5EAF' : '#FFFFFF'}"/>`;
      }
      return `
        ${stripes}
        <rect x="0" y="0" width="200" height="200" fill="#0D5EAF"/>
        <rect x="80" y="0" width="40" height="200" fill="#FFFFFF"/>
        <rect x="0" y="80" width="200" height="40" fill="#FFFFFF"/>`;
    }

    case 'hungary':
      return `
        <rect x="0" y="0" width="${W}" height="120" fill="#CE2939"/>
        <rect x="0" y="120" width="${W}" height="120" fill="#FFFFFF"/>
        <rect x="0" y="240" width="${W}" height="120" fill="#477050"/>`;

    case 'iceland':
      return `
        <rect width="${W}" height="${H}" fill="#02529C"/>
        <rect x="160" y="0" width="84" height="${H}" fill="#FFFFFF"/>
        <rect x="0" y="138" width="${W}" height="84" fill="#FFFFFF"/>
        <rect x="180" y="0" width="44" height="${H}" fill="#DC1E35"/>
        <rect x="0" y="158" width="${W}" height="44" fill="#DC1E35"/>`;

    case 'italy':
      return `
        <rect x="0" y="0" width="200" height="${H}" fill="#009246"/>
        <rect x="200" y="0" width="200" height="${H}" fill="#FFFFFF"/>
        <rect x="400" y="0" width="200" height="${H}" fill="#CE2B37"/>`;

    case 'latvia':
      return `
        <rect x="0" y="0" width="${W}" height="144" fill="#9E3039"/>
        <rect x="0" y="144" width="${W}" height="72" fill="#FFFFFF"/>
        <rect x="0" y="216" width="${W}" height="144" fill="#9E3039"/>`;

    case 'lithuania':
      return `
        <rect x="0" y="0" width="${W}" height="120" fill="#FDB913"/>
        <rect x="0" y="120" width="${W}" height="120" fill="#006A44"/>
        <rect x="0" y="240" width="${W}" height="120" fill="#C1272D"/>`;

    case 'luxembourg':
      return `
        <rect x="0" y="0" width="${W}" height="120" fill="#ED2939"/>
        <rect x="0" y="120" width="${W}" height="120" fill="#FFFFFF"/>
        <rect x="0" y="240" width="${W}" height="120" fill="#00A1DE"/>`;

    case 'montenegro':
      return `
        <rect width="${W}" height="${H}" fill="#D4AF37"/>
        <rect x="22" y="22" width="${W - 44}" height="${H - 44}" fill="#C40308"/>
        <g transform="translate(300,184)" fill="#D4AF37">
          <path d="M-22,-92 L-16,-74 L16,-74 L22,-92 L8,-82 L0,-98 L-8,-82 Z"/>
          <path d="M0,-68 L-10,-56 L-34,-66 L-44,-54 L-20,-44 L-18,-28 L-96,-48 L-86,-16 L-106,0 L-68,14 L-92,32 L-42,26 L-24,52 L-54,84 L-26,82 L-10,60 L0,88 L10,60 L26,82 L54,84 L24,52 L42,26 L92,32 L68,14 L106,0 L86,-16 L96,-48 L18,-28 L20,-44 L44,-54 L34,-66 L10,-56 Z"/>
          <path d="M-24,-22 H24 V16 C24,34 0,44 0,44 C0,44 -24,34 -24,16 Z" fill="#1C5CA8" stroke="#D4AF37" stroke-width="3"/>
          <rect x="-24" y="14" width="48" height="22" fill="#2E7D32"/>
          <circle cx="0" cy="-2" r="10" fill="#D4AF37"/>
        </g>`;

    case 'netherlands':
      return `
        <rect x="0" y="0" width="${W}" height="120" fill="#AE1C28"/>
        <rect x="0" y="120" width="${W}" height="120" fill="#FFFFFF"/>
        <rect x="0" y="240" width="${W}" height="120" fill="#21468B"/>`;

    case 'north-macedonia':
      return `
        <rect width="${W}" height="${H}" fill="#D20000"/>
        <polygon points="300,180 0,0 90,0" fill="#FFE600"/>
        <polygon points="300,180 510,0 600,0" fill="#FFE600"/>
        <polygon points="300,180 600,144 600,216" fill="#FFE600"/>
        <polygon points="300,180 600,360 510,360" fill="#FFE600"/>
        <polygon points="300,180 342,360 258,360" fill="#FFE600"/>
        <polygon points="300,180 90,360 0,360" fill="#FFE600"/>
        <polygon points="300,180 0,216 0,144" fill="#FFE600"/>
        <polygon points="300,180 258,0 342,0" fill="#FFE600"/>
        <circle cx="300" cy="180" r="64" fill="#D20000"/>
        <circle cx="300" cy="180" r="52" fill="#FFE600"/>`;

    case 'norway':
      return `
        <rect width="${W}" height="${H}" fill="#BA0C2F"/>
        <rect x="158" y="0" width="90" height="${H}" fill="#FFFFFF"/>
        <rect x="0" y="135" width="${W}" height="90" fill="#FFFFFF"/>
        <rect x="180" y="0" width="46" height="${H}" fill="#00205B"/>
        <rect x="0" y="157" width="${W}" height="46" fill="#00205B"/>`;

    case 'poland':
      return `
        <rect x="0" y="0" width="${W}" height="180" fill="#FFFFFF"/>
        <rect x="0" y="180" width="${W}" height="180" fill="#DC143C"/>`;

    case 'portugal':
      return `
        <rect x="0" y="0" width="240" height="${H}" fill="#006600"/>
        <rect x="240" y="0" width="360" height="${H}" fill="#FF0000"/>
        <g transform="translate(240,180)">
          <circle cx="0" cy="0" r="78" fill="none" stroke="#FFCC00" stroke-width="8"/>
          <ellipse cx="0" cy="0" rx="78" ry="30" fill="none" stroke="#FFCC00" stroke-width="6"/>
          <ellipse cx="0" cy="0" rx="36" ry="78" fill="none" stroke="#FFCC00" stroke-width="6"/>
          <path d="M-40,-46 H40 V12 C40,42 0,56 0,56 C0,56 -40,42 -40,12 Z" fill="#DA291C" stroke="#FFCC00" stroke-width="4"/>
          <path d="M-24,-30 H24 V8 C24,28 0,38 0,38 C0,38 -24,28 -24,8 Z" fill="#FFFFFF"/>
          <rect x="-5" y="-22" width="10" height="12" rx="2" fill="#003399"/>
          <rect x="-5" y="-4" width="10" height="12" rx="2" fill="#003399"/>
          <rect x="-5" y="14" width="10" height="12" rx="2" fill="#003399"/>
          <rect x="-19" y="-4" width="10" height="12" rx="2" fill="#003399"/>
          <rect x="9" y="-4" width="10" height="12" rx="2" fill="#003399"/>
        </g>`;

    case 'romania':
      return `
        <rect x="0" y="0" width="200" height="${H}" fill="#002B7F"/>
        <rect x="200" y="0" width="200" height="${H}" fill="#FCD116"/>
        <rect x="400" y="0" width="200" height="${H}" fill="#CE1126"/>`;

    case 'slovakia':
      return `
        <rect x="0" y="0" width="${W}" height="120" fill="#FFFFFF"/>
        <rect x="0" y="120" width="${W}" height="120" fill="#0B4EA2"/>
        <rect x="0" y="240" width="${W}" height="120" fill="#EE1C25"/>
        <g transform="translate(184,180)">
          <path d="M-52,-76 H52 V14 C52,58 0,80 0,80 C0,80 -52,58 -52,14 Z" fill="#EE1C25" stroke="#FFFFFF" stroke-width="6"/>
          <path d="M-46,34 Q-26,10 -12,30 Q0,4 12,30 Q26,10 46,34 C36,60 0,74 0,74 C0,74 -36,60 -46,34 Z" fill="#0B4EA2"/>
          <rect x="-7" y="-56" width="14" height="82" fill="#FFFFFF"/>
          <rect x="-24" y="-42" width="48" height="12" rx="2" fill="#FFFFFF"/>
          <rect x="-32" y="-16" width="64" height="13" rx="2" fill="#FFFFFF"/>
        </g>`;

    case 'slovenia':
      return `
        <rect x="0" y="0" width="${W}" height="120" fill="#FFFFFF"/>
        <rect x="0" y="120" width="${W}" height="120" fill="#005DA4"/>
        <rect x="0" y="240" width="${W}" height="120" fill="#ED1C24"/>
        <g transform="translate(154,120)">
          <path d="M-38,-50 H38 V10 C38,38 0,52 0,52 C0,52 -38,38 -38,10 Z" fill="#005DA4" stroke="#ED1C24" stroke-width="5"/>
          <polygon points="-32,20 -16,-6 -8,6 0,-18 8,6 16,-6 32,20 0,44" fill="#FFFFFF"/>
          <polygon points="${starPoints(-14, -30, 8, 3.5, 6)}" fill="#FFCC00"/>
          <polygon points="${starPoints(14, -30, 8, 3.5, 6)}" fill="#FFCC00"/>
          <polygon points="${starPoints(0, -18, 8, 3.5, 6)}" fill="#FFCC00"/>
        </g>`;

    case 'spain':
      return `
        <rect x="0" y="0" width="${W}" height="90" fill="#AA151B"/>
        <rect x="0" y="90" width="${W}" height="180" fill="#F1BF00"/>
        <rect x="0" y="270" width="${W}" height="90" fill="#AA151B"/>
        <g transform="translate(186,180)">
          <rect x="-56" y="-42" width="12" height="84" fill="#D4D8E0" stroke="#AA151B" stroke-width="2"/>
          <rect x="44" y="-42" width="12" height="84" fill="#D4D8E0" stroke="#AA151B" stroke-width="2"/>
          <path d="M-28,-56 Q0,-80 28,-56 L22,-42 H-22 Z" fill="#AA151B" stroke="#F1BF00" stroke-width="3"/>
          <path d="M-34,-40 H34 V14 C34,42 0,56 0,56 C0,56 -34,42 -34,14 Z" fill="#AA151B" stroke="#F1BF00" stroke-width="3"/>
          <rect x="0" y="-40" width="34" height="44" fill="#F5F5F5"/>
          <rect x="-34" y="4" width="34" height="44" fill="#F1BF00"/>
          <circle cx="0" cy="4" r="11" fill="#003893" stroke="#F1BF00" stroke-width="2"/>
        </g>`;

    case 'sweden':
      return `
        <rect width="${W}" height="${H}" fill="#006AA7"/>
        <rect x="172" y="0" width="72" height="${H}" fill="#FECC00"/>
        <rect x="0" y="144" width="${W}" height="72" fill="#FECC00"/>`;

    case 'turkiye':
      return `
        <rect width="${W}" height="${H}" fill="#E30A17"/>
        <circle cx="220" cy="180" r="88" fill="#FFFFFF"/>
        <circle cx="242" cy="180" r="71" fill="#E30A17"/>
        <polygon points="${starPoints(334, 180, 44, 17, 5, -18)}" fill="#FFFFFF"/>`;

    case 'united-kingdom':
      return `
        <rect width="${W}" height="${H}" fill="#012169"/>
        <line x1="0" y1="0" x2="${W}" y2="${H}" stroke="#FFFFFF" stroke-width="72"/>
        <line x1="${W}" y1="0" x2="0" y2="${H}" stroke="#FFFFFF" stroke-width="72"/>
        <polygon points="0,0 264,158 224,158 0,24" fill="#C8102E"/>
        <polygon points="600,0 560,0 336,134 336,158" fill="#C8102E"/>
        <polygon points="0,360 40,360 264,226 264,202" fill="#C8102E"/>
        <polygon points="600,360 336,202 376,202 600,336" fill="#C8102E"/>
        <rect x="240" y="0" width="120" height="${H}" fill="#FFFFFF"/>
        <rect x="0" y="120" width="${W}" height="120" fill="#FFFFFF"/>
        <rect x="264" y="0" width="72" height="${H}" fill="#C8102E"/>
        <rect x="0" y="144" width="${W}" height="72" fill="#C8102E"/>`;

    default:
      return `<rect width="${W}" height="${H}" fill="#004990"/>`;
  }
}

/**
 * Remaps vivid national flag colors to realistic subdued tactical embroidery
 * thread tones (olive-khaki white, muted crimson, muted slate navy, dull brass,
 * deep tactical olive, charcoal black) matching the studio flat-lay lighting.
 */
function subdueFlagThreadColors(svg: string): string {
  const threadMap: Record<string, string> = {
    '#FFFFFF': '#968F6D',
    '#F5F5F5': '#968F6D',
    '#D4D8E0': '#848468',
    '#111111': '#1A1F18',
    '#141414': '#1A1F18',
    // Subdued tactical crimson reds
    '#DA291C': '#76312D',
    '#EF3340': '#7A3430',
    '#D62612': '#76312D',
    '#D80621': '#79312F',
    '#FF0000': '#7A322E',
    '#D7141A': '#76312D',
    '#C8102E': '#742F30',
    '#CE1126': '#76302E',
    '#DD0000': '#79322E',
    '#CE2939': '#773332',
    '#DC1E35': '#7A3231',
    '#CE2B37': '#783332',
    '#9E3039': '#682D2F',
    '#C1272D': '#74312E',
    '#ED2939': '#7B3432',
    '#C40308': '#742E2B',
    '#AE1C28': '#6F2E2D',
    '#D20000': '#77302C',
    '#BA0C2F': '#722E30',
    '#DC143C': '#7A3233',
    '#EE1C25': '#7A322F',
    '#ED1C24': '#7A322F',
    '#AA151B': '#6E2D2B',
    '#E30A17': '#7A302E',
    '#B22234': '#723030',
    // Subdued tactical navy / slate blues
    '#0072CE': '#334E63',
    '#003580': '#253549',
    '#002654': '#212F42',
    '#0D5EAF': '#2D475D',
    '#02529C': '#294257',
    '#00A1DE': '#415D6E',
    '#1C5CA8': '#2D445A',
    '#21468B': '#283B52',
    '#00205B': '#202E42',
    '#003399': '#263850',
    '#002B7F': '#24354C',
    '#0B4EA2': '#2B4259',
    '#005DA4': '#2C465B',
    '#006AA7': '#2F4A5C',
    '#012169': '#212F44',
    '#3C3B6E': '#2C3349',
    '#171796': '#283254',
    '#11457E': '#273D52',
    '#0093DD': '#395668',
    '#003893': '#263951',
    // Subdued tactical brass / gold yellows
    '#FDDA24': '#8F8042',
    '#FFCE00': '#8D7E40',
    '#FDB913': '#8B793E',
    '#D4AF37': '#8A7A42',
    '#FFE600': '#918445',
    '#FFCC00': '#8D7E40',
    '#FCD116': '#8E7F41',
    '#F1BF00': '#8B7B3F',
    '#FECC00': '#8E7F41',
    '#D4A843': '#8C7A42',
    // Subdued tactical forest greens
    '#00966E': '#3A5842',
    '#477050': '#3F543D',
    '#009246': '#39553B',
    '#006A44': '#334E3A',
    '#2E7D32': '#385235',
    '#006600': '#324A30',
  };

  return svg.replace(/#[0-9A-Fa-f]{6}/g, (hex) => {
    const upper = hex.toUpperCase();
    return threadMap[upper] || hex;
  });
}

/**
 * Renders a photorealistic embroidered subdued Velcro flag patch positioned at
 * the exact coordinates (cx=1103, cy=513, +7.2° tilt) matching the studio
 * reference templates (1376x768) so it seamlessly replaces the template patch
 * with realistic twill stitch texture, merrowed olive border, and soft cast shadow.
 */
function buildEmbroideredPatchOverlaySvg(slug: string, width = 1376, height = 768): string {
  const subduedFlag = subdueFlagThreadColors(renderRawFlagGraphics(slug));

  // Patch geometry in local coordinates centered at (0, 0)
  // Sized slightly larger (154x84) than the reference patch (146x76) so it covers
  // 100% of the underlying patch pixels + border cleanly with zero edge ghosting.
  const pw = 154;
  const ph = 84;
  const hw = pw / 2;
  const hh = ph / 2;
  const border = 6;
  const iw = pw - border * 2;
  const ih = ph - border * 2;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <clipPath id="patchInnerClip">
      <rect x="${-iw / 2}" y="${-ih / 2}" width="${iw}" height="${ih}" rx="2"/>
    </clipPath>
    <clipPath id="patchOuterClip">
      <rect x="${-hw}" y="${-hh}" width="${pw}" height="${ph}" rx="5"/>
    </clipPath>

    <!-- Diagonal woven embroidery thread stitch texture -->
    <pattern id="embroideryWeave" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
      <rect width="6" height="2" fill="#FFFFFF" opacity="0.09"/>
      <rect y="2" width="6" height="1.5" fill="#000000" opacity="0.22"/>
      <rect y="3.5" width="6" height="2.5" fill="#FFFFFF" opacity="0.04"/>
      <line x1="0" y1="0" x2="0" y2="6" stroke="#000000" stroke-width="0.9" opacity="0.16"/>
    </pattern>

    <!-- Fine horizontal embroidery thread ribs -->
    <pattern id="stitchRibs" width="4" height="3" patternUnits="userSpaceOnUse">
      <line x1="0" y1="0.8" x2="4" y2="0.8" stroke="#FFFFFF" stroke-width="0.7" opacity="0.08"/>
      <line x1="0" y1="2.2" x2="4" y2="2.2" stroke="#000000" stroke-width="0.9" opacity="0.18"/>
    </pattern>

    <!-- Merrowed border cord texture -->
    <pattern id="merrowRim" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="5" height="5" fill="#464E32"/>
      <line x1="0" y1="0" x2="0" y2="5" stroke="#6E7851" stroke-width="1.8" opacity="0.65"/>
      <line x1="2.6" y1="0" x2="2.6" y2="5" stroke="#1E2316" stroke-width="1.6" opacity="0.78"/>
    </pattern>

    <!-- Overhead studio light falloff (top-left bright -> bottom-right shadowed) -->
    <linearGradient id="patchStudioLight" x1="12%" y1="0%" x2="88%" y2="100%">
      <stop offset="0%" stop-color="#FFF5D6" stop-opacity="0.18"/>
      <stop offset="42%" stop-color="#000000" stop-opacity="0.0"/>
      <stop offset="100%" stop-color="#040604" stop-opacity="0.42"/>
    </linearGradient>

    <!-- Soft feathered fabric shadow underneath the Velcro patch -->
    <filter id="patchShadow" x="-25%" y="-35%" width="150%" height="180%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="6"/>
      <feOffset dx="4" dy="8" result="off"/>
      <feComponentTransfer>
        <feFuncA type="linear" slope="0.78"/>
      </feComponentTransfer>
    </filter>
  </defs>

  <g transform="translate(1103, 513) rotate(7.2)">
    <!-- Soft cast shadow onto camouflage cloth -->
    <rect x="${-hw - 2}" y="${-hh - 1}" width="${pw + 4}" height="${ph + 5}" rx="6" fill="#000000" filter="url(#patchShadow)"/>

    <!-- Thick dark Velcro backing lip visible on bottom/right edge -->
    <rect x="${-hw + 2}" y="${-hh + 3}" width="${pw}" height="${ph}" rx="5" fill="#11150D"/>

    <!-- Merrowed stitched olive-drab outer border -->
    <rect x="${-hw}" y="${-hh}" width="${pw}" height="${ph}" rx="5" fill="url(#merrowRim)" stroke="#1B2014" stroke-width="1.5"/>

    <!-- Inner stitched recessed well -->
    <rect x="${-iw / 2 - 1}" y="${-ih / 2 - 1}" width="${iw + 2}" height="${ih + 2}" rx="2.5" fill="#171B12"/>

    <!-- Subdued embroidered national flag graphics -->
    <g clip-path="url(#patchInnerClip)">
      <svg x="${-iw / 2}" y="${-ih / 2}" width="${iw}" height="${ih}" viewBox="0 0 600 360" preserveAspectRatio="none">
        ${subduedFlag}
      </svg>
      <!-- Stitched thread weave texture overlays -->
      <rect x="${-iw / 2}" y="${-ih / 2}" width="${iw}" height="${ih}" fill="url(#embroideryWeave)"/>
      <rect x="${-iw / 2}" y="${-ih / 2}" width="${iw}" height="${ih}" fill="url(#stitchRibs)"/>
      <!-- Inner border bevel shadow -->
      <rect x="${-iw / 2}" y="${-ih / 2}" width="${iw}" height="${ih}" fill="none" stroke="#0B0E09" stroke-width="2.5" opacity="0.65"/>
    </g>

    <!-- Studio directional lighting & fabric depth over whole patch -->
    <g clip-path="url(#patchOuterClip)">
      <rect x="${-hw}" y="${-hh}" width="${pw}" height="${ph}" fill="url(#patchStudioLight)"/>
      <!-- Subtle top-left rim highlight on merrowed thread -->
      <path d="M${-hw + 4},${hh - 4} V${-hh + 4} H${hw - 4}" fill="none" stroke="#9EA67B" stroke-width="1.3" opacity="0.45"/>
      <!-- Subtle bottom-right crease shade -->
      <path d="M${hw - 1},${-hh + 4} V${hh - 2} H${-hw + 4}" fill="none" stroke="#060805" stroke-width="2" opacity="0.72"/>
    </g>
  </g>
</svg>`;
}

function toPascalSlug(slug: string): string {
  return slug
    .split('-')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join('');
}

function findAssetByPrefix(assetsDir: string, prefix: string): string | null {
  if (!fs.existsSync(assetsDir)) return null;
  const matches = fs
    .readdirSync(assetsDir)
    .filter((f) => f.startsWith(prefix) && /\.(jpg|jpeg|png|webp)$/i.test(f))
    .sort()
    .reverse();
  return matches.length > 0 ? path.join(assetsDir, matches[0]) : null;
}

export interface GeneratedNatoWallpapersResult {
  flagship4kPath: string;
  sddmBgPath: string;
  countryPackages: Array<{
    spec: NatoCountrySpec;
    kdeId: string;
    dir: string;
    imagePath: string;
    previewPath: string;
  }>;
  manifestPath: string;
}

/**
 * Generates:
 *  - Flagship 4K NATO Alliance camouflage flat-lay wallpaper + web preview
 *  - NATO Vanguard SDDM Login Backdrop + web preview
 *  - All 32 NATO member country KDE Plasma 6 wallpaper packages + web previews
 *  - public/nato-vanguard-preview/wallpapers.json manifest
 */
export async function generateNatoWallpapers(
  usrShareDir: string,
  previewDir: string,
  sddmThemeDir?: string
): Promise<GeneratedNatoWallpapersResult> {
  const projectRoot = path.resolve(usrShareDir, '..', '..', '..', '..');
  const assetsDir = path.join(projectRoot, 'src', 'assets', 'images');

  const ukMaster = findAssetByPrefix(assetsDir, 'british_vanguard_wallpaper_');
  const usMaster = findAssetByPrefix(assetsDir, 'nato_usa_wallpaper_');
  const allianceMaster = findAssetByPrefix(assetsDir, 'nato_alliance_wallpaper_');
  const sddmMaster = findAssetByPrefix(assetsDir, 'nato_sddm_backdrop_');

  if (!ukMaster || !usMaster || !allianceMaster || !sddmMaster) {
    throw new Error(
      `Missing photorealistic master wallpaper assets in ${assetsDir} (uk=${Boolean(ukMaster)}, us=${Boolean(usMaster)}, alliance=${Boolean(allianceMaster)}, sddm=${Boolean(sddmMaster)})`
    );
  }

  fs.mkdirSync(previewDir, { recursive: true });
  const previewWallpapersDir = path.join(previewDir, 'wallpapers');
  fs.mkdirSync(previewWallpapersDir, { recursive: true });

  // 1. Flagship 4K NATO Alliance wallpaper
  const flagshipDir = path.join(usrShareDir, 'wallpapers', 'NatoVanguard');
  const flagshipImgDir = path.join(flagshipDir, 'contents', 'images');
  fs.mkdirSync(flagshipImgDir, { recursive: true });
  const flagship4kPath = path.join(flagshipImgDir, '3840x2160.jpg');

  await sharp(allianceMaster)
    .resize(3840, 2160, { fit: 'cover', kernel: sharp.kernel.lanczos3 })
    .sharpen({ sigma: 0.7 })
    .jpeg({ quality: 92, mozjpeg: true })
    .toFile(flagship4kPath);

  await sharp(allianceMaster)
    .resize(1280, 720, { fit: 'cover' })
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(path.join(previewDir, 'vanguard-wallpaper.jpg'));

  fs.writeFileSync(
    path.join(flagshipDir, 'metadata.json'),
    JSON.stringify(
      {
        KPlugin: {
          Authors: [{ Name: 'Goshawk OS Team' }],
          Id: 'NatoVanguard',
          License: 'GPL-3.0-or-later',
          Name: 'NATO Vanguard — Alliance Camouflage (4K)',
        },
      },
      null,
      2
    ) + '\n',
    'utf8'
  );

  // 2. SDDM Login Backdrop
  const sddmTargetDir = sddmThemeDir || path.join(usrShareDir, 'sddm', 'themes', 'NatoVanguard');
  fs.mkdirSync(sddmTargetDir, { recursive: true });
  const sddmBgPath = path.join(sddmTargetDir, 'background.jpg');

  await sharp(sddmMaster)
    .resize(2560, 1440, { fit: 'cover', kernel: sharp.kernel.lanczos3 })
    .sharpen({ sigma: 0.6 })
    .jpeg({ quality: 91, mozjpeg: true })
    .toFile(sddmBgPath);

  await sharp(sddmMaster)
    .resize(1280, 720, { fit: 'cover' })
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(path.join(previewDir, 'vanguard-sddm.jpg'));

  // 3. All 32 NATO Member Country Wallpapers
  const countryPackages: GeneratedNatoWallpapersResult['countryPackages'] = [];
  const manifestCountries: Array<{
    slug: string;
    name: string;
    code: string;
    joined: number;
    camoName: string;
    rifleName: string;
    knifeName: string;
    compassName: string;
    bespokeRender: boolean;
    kdeId: string;
    previewUrl: string;
  }> = [];

  for (const country of NATO_COUNTRIES) {
    const kdeId = `NatoVanguard-${toPascalSlug(country.slug)}`;
    const wpDir = path.join(usrShareDir, 'wallpapers', kdeId);
    const imgDir = path.join(wpDir, 'contents', 'images');
    fs.mkdirSync(imgDir, { recursive: true });

    const imagePath = path.join(imgDir, '1920x1080.jpg');
    const previewPath = path.join(previewWallpapersDir, `${country.slug}.jpg`);

    let renderedBuf: Buffer;

    if (country.slug === 'united-kingdom') {
      // Exact untouched original UK render
      renderedBuf = await sharp(ukMaster).toBuffer();
    } else if (country.slug === 'united-states') {
      // Exact untouched bespoke USA render (M4A1 + KA-BAR + Cammenga compass + US patch)
      renderedBuf = await sharp(usMaster).toBuffer();
    } else {
      // Matched photorealistic camouflage flat-lay template + subtle country camo grade
      // + seamless subdued stitched embroidered Velcro national flag patch
      const basePath = country.baseKit === 'uk_bullpup' ? ukMaster : usMaster;
      let pipeline = sharp(basePath);
      if (country.camoGrade) {
        pipeline = pipeline.modulate({
          brightness: country.camoGrade.brightness ?? 1.0,
          saturation: country.camoGrade.saturation ?? 1.0,
          hue: country.camoGrade.hue ?? 0,
        });
      }
      const patchOverlaySvg = Buffer.from(buildEmbroideredPatchOverlaySvg(country.slug, 1376, 768), 'utf8');
      renderedBuf = await pipeline
        .composite([{ input: patchOverlaySvg, top: 0, left: 0 }])
        .toBuffer();
    }

    await sharp(renderedBuf)
      .resize(1920, 1080, { fit: 'cover', kernel: sharp.kernel.lanczos3 })
      .sharpen({ sigma: 0.55 })
      .jpeg({ quality: 90, mozjpeg: true })
      .toFile(imagePath);

    await sharp(renderedBuf)
      .resize(960, 540, { fit: 'cover' })
      .jpeg({ quality: 86, mozjpeg: true })
      .toFile(previewPath);

    fs.writeFileSync(
      path.join(wpDir, 'metadata.json'),
      JSON.stringify(
        {
          KPlugin: {
            Authors: [{ Name: 'Goshawk OS Team' }],
            Id: kdeId,
            License: 'GPL-3.0-or-later',
            Name: `NATO Vanguard — ${country.name} (${country.camoName})`,
          },
        },
        null,
        2
      ) + '\n',
      'utf8'
    );

    countryPackages.push({
      spec: country,
      kdeId,
      dir: wpDir,
      imagePath,
      previewPath,
    });

    manifestCountries.push({
      slug: country.slug,
      name: country.name,
      code: country.code,
      joined: country.joined,
      camoName: country.camoName,
      rifleName: country.rifleName,
      knifeName: country.knifeName,
      compassName: country.compassName,
      bespokeRender: Boolean(country.bespokeRender),
      kdeId,
      previewUrl: `/nato-vanguard-preview/wallpapers/${country.slug}.jpg`,
    });
  }

  const manifestPath = path.join(previewDir, 'wallpapers.json');
  fs.writeFileSync(
    manifestPath,
    JSON.stringify(
      {
        flagship: '/nato-vanguard-preview/vanguard-wallpaper.jpg',
        sddm: '/nato-vanguard-preview/vanguard-sddm.jpg',
        countries: manifestCountries,
      },
      null,
      2
    ) + '\n',
    'utf8'
  );

  console.log(
    `[NATO Wallpapers] Generated photorealistic camouflage flagship 4K + SDDM + all ${NATO_COUNTRIES.length} NATO country wallpapers.`
  );

  return {
    flagship4kPath,
    sddmBgPath,
    countryPackages,
    manifestPath,
  };
}

// Standalone execution support
if (import.meta.url === `file://${process.argv[1]}`) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const usrShare = path.join(root, 'apexos', 'airootfs', 'usr', 'share');
  const preview = path.join(root, 'public', 'nato-vanguard-preview');
  generateNatoWallpapers(usrShare, preview).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
