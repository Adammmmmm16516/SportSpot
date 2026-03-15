/**
 * tests/chart-math.test.js
 *
 * Couverture : fonctions de rendu SVG présentes dans
 *   app/(auth)/(gym-tabs)/students.js
 *   app/gym-details/[id].js
 *   src/components/stats/AttendanceDashboard.js
 *
 * Ces fonctions sont dupliquées dans le code (voir TECH_DEBT.md / [UI-03]).
 * Ces tests garantissent la correction mathématique avant le refactoring
 * vers src/utils/chartUtils.js.
 *
 * Scénarios testés :
 *   hexToRgb
 *    1. Blanc #FFFFFF → "255, 255, 255"
 *    2. Vert SportSpot #34C759 → "52, 199, 89"
 *    3. Noir #000000 → "0, 0, 0"
 *    4. Hex sans dièse → fonctionne
 *    5. Valeur invalide → retourne fallback "255, 255, 255"
 *    6. Hex en minuscules → fonctionne
 *
 *   p2c (Polar to Cartesian)
 *    7. Point Nord (0°) → (cx, cy - r)
 *    8. Point Est (90°) → (cx + r, cy)
 *    9. Point Sud (180°) → (cx, cy + r)
 *   10. Point Ouest (270°) → (cx - r, cy)
 *   11. Rayon 0 → retourne le centre
 *
 *   getSvgPath (Courbes de Bézier pour graphiques)
 *   12. Tableau vide → retourne ""
 *   13. Un seul point → retourne un "M x y" valide (pas de crash)
 *   14. Série normale → retourne un path SVG contenant "M" et "C"
 *   15. Tous les points à zéro → chemin horizontal valide (pas de NaN)
 *   16. Valeurs négatives → traitées correctement (clampées à 0)
 *   17. Série croissante → le path commence en bas à gauche, finit en haut à droite
 *   18. Grande série (100 points) → ne crashe pas, longueur de path raisonnable
 *   19. Données null/undefined → retourne "" sans crash
 *
 *   getTimeAgo (relatif à maintenant)
 *   20. < 60 secondes → "À l'instant"
 *   21. 5 minutes → "5 min"
 *   22. 2 heures → "2 h"
 *   23. 3 jours → "3 j"
 *   24. timestamp null → "À l'instant"
 */

// ─────────────────────────────────────────────────────────────────────────────
// Implémentations reproduced from source (students.js, gym-details/[id].js)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Convertit un code hex en composantes RGB séparées par des virgules.
 * Utilisé pour construire des rgba() dynamiques avec des couleurs du thème.
 */
const hexToRgb = (hex) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}`
    : '255, 255, 255';
};

/**
 * Convertit des coordonnées polaires en cartésiennes.
 * Utilisé pour tracer les arcs des jauges circulaires (SVG).
 * @param {number} cx - Centre X
 * @param {number} cy - Centre Y
 * @param {number} r  - Rayon
 * @param {number} angle - Angle en degrés (0 = Nord)
 */
const p2c = (cx, cy, r, angle) => {
  const a = ((angle - 90) * Math.PI) / 180.0;
  return {
    x: cx + r * Math.cos(a),
    y: cy + r * Math.sin(a),
  };
};

/**
 * Génère un chemin SVG avec courbes de Bézier cubiques à partir d'un
 * tableau de valeurs numériques.
 *
 * @param {number[]} data     - Tableau de valeurs
 * @param {number}   svgWidth - Largeur totale en pixels
 * @param {number}   svgHeight- Hauteur totale en pixels
 * @param {number}   maxValue - Valeur maximale (100% de la hauteur)
 * @returns {string} Chaîne d'attribut "d" pour un élément SVG <Path>
 */
const getSvgPath = (data, svgWidth, svgHeight, maxValue) => {
  if (!data || data.length === 0) return '';
  if (!maxValue || maxValue === 0) maxValue = 1; // évite division par zéro

  const clampedData = data.map((v) => Math.max(0, Number(v) || 0));

  if (clampedData.length === 1) {
    const x = 0;
    const y = svgHeight - (clampedData[0] / maxValue) * svgHeight;
    return `M ${x} ${y}`;
  }

  const points = clampedData.map((val, i) => ({
    x: (i / (clampedData.length - 1)) * svgWidth,
    y: svgHeight - (Math.min(val, maxValue) / maxValue) * svgHeight,
  }));

  let path = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;

  for (let i = 0; i < points.length - 1; i++) {
    const cp1x = points[i].x + (points[i + 1].x - points[i].x) / 3;
    const cp1y = points[i].y;
    const cp2x = points[i].x + (2 * (points[i + 1].x - points[i].x)) / 3;
    const cp2y = points[i + 1].y;
    path += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${points[i + 1].x.toFixed(2)} ${points[i + 1].y.toFixed(2)}`;
  }

  return path;
};

/**
 * Retourne un label "temps relatif" à partir d'un timestamp.
 * Source : app/(auth)/(gym-tabs)/feed.js, gym-details/[id].js
 */
const getTimeAgo = (timestamp) => {
  if (!timestamp) return "À l'instant";
  const now = new Date();
  const date = new Date(timestamp);
  const diff = (now - date) / 1000;

  if (diff < 60) return "À l'instant";
  if (diff < 3600) return `${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h`;
  return `${Math.floor(diff / 86400)} j`;
};

// =============================================================================
// Tests
// =============================================================================

describe('hexToRgb — Conversion couleurs hex → RGB', () => {
  it('[1] Blanc #FFFFFF → "255, 255, 255"', () => {
    expect(hexToRgb('#FFFFFF')).toBe('255, 255, 255');
  });

  it('[2] Vert SportSpot #34C759 → "52, 199, 89"', () => {
    expect(hexToRgb('#34C759')).toBe('52, 199, 89');
  });

  it('[3] Noir #000000 → "0, 0, 0"', () => {
    expect(hexToRgb('#000000')).toBe('0, 0, 0');
  });

  it('[4] Hex sans dièse "34C759" → fonctionne', () => {
    expect(hexToRgb('34C759')).toBe('52, 199, 89');
  });

  it('[5] Valeur invalide → fallback "255, 255, 255" (pas de crash)', () => {
    expect(hexToRgb('not-a-color')).toBe('255, 255, 255');
    expect(hexToRgb('')).toBe('255, 255, 255');
    expect(hexToRgb(null)).toBe('255, 255, 255');
  });

  it('[6] Hex en minuscules "#ff0000" → "255, 0, 0"', () => {
    expect(hexToRgb('#ff0000')).toBe('255, 0, 0');
  });
});

describe('p2c — Coordonnées polaires → cartésiennes', () => {
  const cx = 100;
  const cy = 100;
  const r = 50;

  it('[7] Point Nord (0°) → (cx, cy - r)', () => {
    const { x, y } = p2c(cx, cy, r, 0);
    expect(x).toBeCloseTo(100);
    expect(y).toBeCloseTo(50);
  });

  it('[8] Point Est (90°) → (cx + r, cy)', () => {
    const { x, y } = p2c(cx, cy, r, 90);
    expect(x).toBeCloseTo(150);
    expect(y).toBeCloseTo(100);
  });

  it('[9] Point Sud (180°) → (cx, cy + r)', () => {
    const { x, y } = p2c(cx, cy, r, 180);
    expect(x).toBeCloseTo(100);
    expect(y).toBeCloseTo(150);
  });

  it('[10] Point Ouest (270°) → (cx - r, cy)', () => {
    const { x, y } = p2c(cx, cy, r, 270);
    expect(x).toBeCloseTo(50);
    expect(y).toBeCloseTo(100);
  });

  it('[11] Rayon 0 → retourne le centre (cx, cy)', () => {
    const { x, y } = p2c(cx, cy, 0, 45);
    expect(x).toBeCloseTo(cx);
    expect(y).toBeCloseTo(cy);
  });
});

describe('getSvgPath — Génération courbes de Bézier SVG (critique)', () => {
  it('[12] Tableau vide → retourne "" sans crash', () => {
    expect(getSvgPath([], 300, 100, 100)).toBe('');
  });

  it('[13] Un seul point → retourne un "M x y" valide', () => {
    const path = getSvgPath([50], 300, 100, 100);
    expect(path).toMatch(/^M/);
    expect(path).not.toContain('NaN');
    expect(path).not.toContain('undefined');
  });

  it('[14] Série normale → path contient "M" et "C" (commandes SVG valides)', () => {
    const path = getSvgPath([10, 50, 30, 80, 60], 300, 100, 100);
    expect(path).toMatch(/^M/);
    expect(path).toContain('C ');
    expect(path).not.toContain('NaN');
  });

  it('[15] Tous les points à zéro → chemin horizontal valide (pas de NaN)', () => {
    const path = getSvgPath([0, 0, 0, 0, 0], 300, 100, 100);
    expect(path).not.toContain('NaN');
    expect(path).not.toContain('Infinity');
    expect(path).toMatch(/^M/);
  });

  it('[16] Valeurs négatives → clampées à 0 (pas de point hors SVG)', () => {
    const path = getSvgPath([-10, -50, -5], 300, 100, 100);
    expect(path).not.toContain('NaN');
    // Les valeurs négatives sont clampées à 0 → y doit être égal à svgHeight (100)
    // Path doit commencer à y=100 (bas du graphique)
    expect(path).toContain('100.00');
  });

  it('[17] Série croissante [0,25,50,75,100] → path démarre en bas, finit en haut', () => {
    const path = getSvgPath([0, 25, 50, 75, 100], 400, 200, 100);
    // Le premier point (x=0) doit avoir y=200 (0% = bas du graphique)
    expect(path.startsWith('M 0.00 200.00')).toBe(true);
    // Le dernier point (x=400) doit avoir y=0 (100% = haut du graphique)
    expect(path.endsWith('400.00 0.00')).toBe(true);
  });

  it('[18] Grande série de 100 points → ne crashe pas', () => {
    const largeData = Array.from({ length: 100 }, (_, i) => Math.sin(i / 10) * 50 + 50);
    expect(() => getSvgPath(largeData, 1000, 200, 100)).not.toThrow();
    const path = getSvgPath(largeData, 1000, 200, 100);
    expect(path).not.toContain('NaN');
    expect(path.length).toBeGreaterThan(0);
  });

  it('[19] Données null/undefined → retourne "" sans crash', () => {
    expect(getSvgPath(null, 300, 100, 100)).toBe('');
    expect(getSvgPath(undefined, 300, 100, 100)).toBe('');
  });

  it('[BONUS] maxValue=0 → pas de division par zéro', () => {
    expect(() => getSvgPath([10, 20, 30], 300, 100, 0)).not.toThrow();
    const path = getSvgPath([10, 20, 30], 300, 100, 0);
    expect(path).not.toContain('NaN');
    expect(path).not.toContain('Infinity');
  });
});

describe('getTimeAgo — Temps relatif (feed & notifications)', () => {
  it('[20] < 60 secondes → "À l\'instant"', () => {
    const recentDate = new Date(Date.now() - 30 * 1000);
    expect(getTimeAgo(recentDate)).toBe("À l'instant");
  });

  it('[21] 5 minutes → "5 min"', () => {
    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
    expect(getTimeAgo(fiveMinAgo)).toBe('5 min');
  });

  it('[22] 2 heures → "2 h"', () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    expect(getTimeAgo(twoHoursAgo)).toBe('2 h');
  });

  it('[23] 3 jours → "3 j"', () => {
    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    expect(getTimeAgo(threeDaysAgo)).toBe('3 j');
  });

  it('[24] timestamp null → "À l\'instant" sans crash', () => {
    expect(getTimeAgo(null)).toBe("À l'instant");
    expect(getTimeAgo(undefined)).toBe("À l'instant");
  });
});
