// Scoring + mechanical rewrite logic.

import type { Category, Flag, NodeScore, ScoreSummary, TextRole } from './types';
import { detectFlags, SWAPS, STRIPS } from './rules';

const CATEGORIES: Category[] = ['vocab', 'hollow', 'rhythm', 'structure', 'scaffold'];

function emptyPerCat(): Record<Category, number> {
  return { vocab: 5, hollow: 5, rhythm: 5, structure: 5, scaffold: 5 };
}

// Score a single string. Each category starts at 5 and loses points for flags,
// weighted by severity. Caps at 0.
export function scoreText(text: string, role: TextRole = 'unknown'): { perCategory: Record<Category, number>; flags: Flag[]; totalRaw: number; human: number; suggestion: string; } {
  const flags = detectFlags(text);

  const perCategory = emptyPerCat();
  for (const f of flags) {
    perCategory[f.category] = Math.max(0, perCategory[f.category] - f.severity);
  }

  // Rhythm heuristics: penalize uniform sentence length and product-as-subject.
  const sentences = text.split(/(?<=[.!?])\s+/).filter(s => s.trim().length > 0);
  if (sentences.length >= 3) {
    const lens = sentences.map(s => s.split(/\s+/).length);
    const min = Math.min(...lens);
    const max = Math.max(...lens);
    if (max - min < 4 && lens.every(l => l >= 10 && l <= 24)) {
      perCategory.rhythm = Math.max(0, perCategory.rhythm - 1);
    }
  }

  // Length-vs-role heuristic.
  const wc = text.trim().split(/\s+/).filter(Boolean).length;
  if (role === 'micro' && wc > 6) perCategory.rhythm = Math.max(0, perCategory.rhythm - 1);
  if (role === 'display' && wc > 16) perCategory.rhythm = Math.max(0, perCategory.rhythm - 1);

  const totalRaw = CATEGORIES.reduce((sum, c) => sum + perCategory[c], 0);
  const human = totalRaw * 4; // 0..100
  const suggestion = mechanicalRewrite(text);

  return { perCategory, flags, totalRaw, human, suggestion };
}

// Aggregate a set of NodeScores into a summary.
export function summarize(nodes: NodeScore[]): ScoreSummary {
  const per: Record<Category, number[]> = { vocab: [], hollow: [], rhythm: [], structure: [], scaffold: [] };
  let flagCount = 0;
  for (const n of nodes) {
    for (const c of CATEGORIES) per[c].push(n.perCategory[c]);
    flagCount += n.flags.length;
  }
  const perCategory = emptyPerCat();
  for (const c of CATEGORIES) {
    perCategory[c] = per[c].length ? Math.round((per[c].reduce((a, b) => a + b, 0) / per[c].length) * 10) / 10 : 5;
  }
  const totalRaw = Math.round((CATEGORIES.reduce((s, c) => s + perCategory[c], 0)) * 10) / 10;
  const human = Math.round(totalRaw * 4);
  return { perCategory, totalRaw, human, flagCount };
}

// Mechanical rewrite: applies STRIPS then SWAPS, normalizes whitespace.
// This is intentionally simple; the Claude Code skill produces much better
// rewrites because it understands meaning. The plugin uses this as a fallback
// when running outside Claude.
export function mechanicalRewrite(input: string): string {
  let out = input;
  for (const re of STRIPS) out = out.replace(re, '');
  for (const [re, rep] of SWAPS) out = out.replace(re, rep);

  // Collapse double spaces, trim leading punctuation left over from strips.
  out = out.replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim();
  // Capitalize first letter if it lost its capital.
  if (out.length && /[a-z]/.test(out[0])) out = out[0].toUpperCase() + out.slice(1);

  return out;
}
