// The rubric, expressed as detection rules.
// Mirrors the Claude Code skill in skills/humanize-text/SKILL.md but is
// purely mechanical — regex + simple heuristics. The skill itself is what
// runs inside Claude; this is the in-Figma fallback.

import type { Category, Flag } from './types';

// ----- Word lists -----

const VOCAB_WORDS = [
  'seamless', 'seamlessly',
  'empower', 'empowering', 'empowers',
  'unlock', 'unlocks', 'unlocking',
  'elevate', 'elevates', 'elevating',
  'streamline', 'streamlines', 'streamlining',
  'leverage', 'leverages', 'leveraging',
  'robust',
  'holistic',
  'cutting-edge', 'cutting edge',
  'innovative',
  'transformative',
  'revolutionize', 'revolutionizes', 'revolutionizing', 'revolutionary',
  'next-level', 'next level',
  'world-class', 'world class',
  'best-in-class', 'best in class',
  'game-changing', 'game changing', 'game-changer', 'game changer',
  'state-of-the-art',
  'delve', 'delves', 'delving',
  'dive into', 'diving into',
  'crucial',
  'pivotal',
  'vital',
  'essential',
  'foster', 'fosters', 'fostering',
  'cultivate', 'cultivates', 'cultivating',
  'garner', 'garners', 'garnering',
  'underscore', 'underscores', 'underscoring',
  'exemplify', 'exemplifies', 'exemplifying',
  'showcase', 'showcases', 'showcasing',
  'tapestry',
  'landscape', // contextual; flag in abstract usage only — see detector
  'ecosystem',
  'meticulous', 'meticulously',
  'profound',
  'enduring',
  'vibrant',
];

// Sentence-opener filler.
const OPENER_PATTERNS: { re: RegExp; reason: string }[] = [
  { re: /^\s*Additionally\b/m, reason: '"Additionally" as opener — use "Also" or merge sentences' },
  { re: /^\s*Furthermore\b/m, reason: '"Furthermore" as opener — usually deletable' },
  { re: /^\s*Moreover\b/m, reason: '"Moreover" as opener — usually deletable' },
  { re: /\bIn today'?s\s+\w+(?:-\w+)?\s+world\b/i, reason: '"In today\'s X world" — frame, not content' },
  { re: /\bNow more than ever\b/i, reason: '"Now more than ever" — manufactured urgency' },
  { re: /\bIn an era of\b/i, reason: '"In an era of" — manufactured urgency' },
];

// Hollow-phrase patterns.
const HOLLOW_PATTERNS: { re: RegExp; reason: string; severity?: 1|2|3 }[] = [
  { re: /\b(?:stands?|serves?)\s+as\s+a?\s*testament\b/i, reason: 'significance puffery' , severity: 3},
  { re: /\b(?:stands?|serves?)\s+as\s+(?:a|the|your)\b/i, reason: 'copulative avoidance ("serves as" → "is")', severity: 2 },
  { re: /,\s*ensuring\b/i, reason: 'trailing "-ing" filler clause' },
  { re: /,\s*enabling\b/i, reason: 'trailing "-ing" filler clause' },
  { re: /,\s*allowing\b/i, reason: 'trailing "-ing" filler clause' },
  { re: /,\s*highlighting\b/i, reason: 'trailing "-ing" filler clause' },
  { re: /\bnot just a\b/i, reason: '"not just a" sandwich — pick one claim' },
  { re: /\bnot only\b[\s\S]{1,80}\bbut also\b/i, reason: '"not only/but also" — pick the stronger claim', severity: 2 },
  { re: /\bdesigned to\b/i, reason: '"designed to" — say what it does' },
  { re: /\bbuilt to\b/i, reason: '"built to" — say what it does' },
  { re: /\bdrive(?:s|n)?\s+(?:measurable|meaningful|real)\s+\w+/i, reason: 'vague benefit stack', severity: 2 },
  { re: /\bdespite\b[\s\S]{1,120}\b(?:future|opportunity|growth)\b/i, reason: '"despite... future" formula bookend' },
  { re: /\b(?:efficiency|productivity|growth)\s*,\s*(?:efficiency|productivity|growth)\s*,?\s*(?:and\s+)?(?:efficiency|productivity|growth)\b/i, reason: 'vague triad' },
];

// Voice & rhythm — mostly heuristics in score.ts, but a few patterns:
const RHYTHM_PATTERNS: { re: RegExp; reason: string }[] = [
  { re: /\bOur\s+(?:platform|product|solution|tool|service|app)\b/i, reason: 'product-as-subject — write "you can..." instead' },
  { re: /\b(?:our\s+(?:platform|product|solution|tool|service)|the\s+(?:platform|product|solution|tool|service))\b[\s\S]{0,200}\b(?:our\s+(?:platform|product|solution|tool|service)|the\s+(?:platform|product|solution|tool|service))\b/i, reason: 'synonym cycling for the same noun' },
];

// Structural tics.
const STRUCTURE_PATTERNS: { re: RegExp; reason: string; severity?: 1|2|3 }[] = [
  { re: /—/, reason: 'em dash — replace with comma, colon, or period', severity: 3 },
  { re: /\u2018|\u2019|\u201C|\u201D/, reason: 'curly quote — normalize' , severity: 1 },
  { re: /\*\*[^*]+\*\*/, reason: 'leftover markdown bold' },
  { re: /^#+\s/m, reason: 'leftover markdown heading' },
];

// Conversational scaffolding — delete on sight.
const SCAFFOLD_PATTERNS: { re: RegExp; reason: string; severity?: 1|2|3 }[] = [
  { re: /\bhope (?:this helps|you'?re doing well|this finds you well)\b/i, reason: 'AI pleasantry — delete', severity: 3 },
  { re: /\bhappy to (?:chat|help|set that up|share|connect)\b/i, reason: 'AI pleasantry — delete', severity: 3 },
  { re: /\b(?:excited|thrilled|glad) to\b/i, reason: 'AI pleasantry — delete' },
  { re: /\bfeel free to\b/i, reason: '"feel free to" — delete or rewrite directly', severity: 2 },
  { re: /\bdon'?t hesitate to\b/i, reason: '"don\'t hesitate to" — delete' },
  { re: /\bI'?d love to\b/i, reason: '"I\'d love to" — direct version is shorter' },
  { re: /\bI'?m reaching out to\b/i, reason: '"I\'m reaching out to" — get to the point' },
  { re: /\bit'?s (?:important|worth) to note (?:that)?\b/i, reason: '"it\'s important to note" — just say it', severity: 2 },
  { re: /\bkeep in mind that\b/i, reason: '"keep in mind that" — usually deletable' },
  { re: /^\s*(?:in summary|in conclusion|overall|to wrap up)\b/im, reason: 'summary scaffolding — delete' },
  { re: /\bas an AI\b/i, reason: '"as an AI" — delete', severity: 3 },
  { re: /\bas a language model\b/i, reason: '"as a language model" — delete', severity: 3 },
  { re: /\bhere is a\b/i, reason: '"here is a" — delete the preamble' },
  { re: /\blet me know if\b/i, reason: '"let me know if" — chatbot phrasing' },
  { re: /\[(?:insert|your)\s+[^\]]+\]/i, reason: 'placeholder leftover', severity: 3 },
];

// ----- Detection -----

function findAll(text: string, re: RegExp): { match: string; start: number; end: number }[] {
  const out: { match: string; start: number; end: number }[] = [];
  const flags = re.flags.includes('g') ? re.flags : re.flags + 'g';
  const re2 = new RegExp(re.source, flags);
  let m;
  while ((m = re2.exec(text)) !== null) {
    out.push({ match: m[0], start: m.index, end: m.index + m[0].length });
    if (m.index === re2.lastIndex) re2.lastIndex++;
  }
  return out;
}

export function detectFlags(text: string): Flag[] {
  const flags: Flag[] = [];

  // Vocab words — whole-word, case-insensitive.
  for (const w of VOCAB_WORDS) {
    const escaped = w.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
    const re = new RegExp(`\\b${escaped}\\b`, 'gi');
    for (const m of findAll(text, re)) {
      // "landscape" only flags in abstract context (e.g., "the landscape of X").
      if (w === 'landscape' && !/\blandscape of\b|\bthe landscape\b/i.test(text)) continue;
      flags.push({
        category: 'vocab',
        phrase: m.match,
        reason: `AI-favored word: "${w}"`,
        start: m.start,
        end: m.end,
        severity: 1,
      });
    }
  }

  for (const p of OPENER_PATTERNS) {
    for (const m of findAll(text, p.re)) {
      flags.push({ category: 'vocab', phrase: m.match, reason: p.reason, start: m.start, end: m.end, severity: 2 });
    }
  }

  for (const p of HOLLOW_PATTERNS) {
    for (const m of findAll(text, p.re)) {
      flags.push({ category: 'hollow', phrase: m.match, reason: p.reason, start: m.start, end: m.end, severity: p.severity ?? 2 });
    }
  }

  for (const p of RHYTHM_PATTERNS) {
    for (const m of findAll(text, p.re)) {
      flags.push({ category: 'rhythm', phrase: m.match, reason: p.reason, start: m.start, end: m.end, severity: 1 });
    }
  }

  for (const p of STRUCTURE_PATTERNS) {
    for (const m of findAll(text, p.re)) {
      flags.push({ category: 'structure', phrase: m.match, reason: p.reason, start: m.start, end: m.end, severity: p.severity ?? 2 });
    }
  }

  for (const p of SCAFFOLD_PATTERNS) {
    for (const m of findAll(text, p.re)) {
      flags.push({ category: 'scaffold', phrase: m.match, reason: p.reason, start: m.start, end: m.end, severity: p.severity ?? 2 });
    }
  }

  return flags;
}

// ----- Rewrite swaps -----
// Direct word-level substitutions used by the mechanical rewriter.
// Skill-driven rewrites in Claude Code will be much better; this is a
// fallback so the plugin produces a usable suggestion offline.

export const SWAPS: [RegExp, string][] = [
  [/\bseamlessly\b/gi, 'easily'],
  [/\bseamless\b/gi, 'smooth'],
  [/\bempower\b/gi, 'help'],
  [/\bempowers\b/gi, 'helps'],
  [/\bunlock(s|ing)?\b/gi, 'open$1'],
  [/\belevate(s|d)?\b/gi, 'raise$1'],
  [/\bstreamline(s|d)?\b/gi, 'simplify$1'],
  [/\bleverage(s|d)?\b/gi, 'use$1'],
  [/\bleveraging\b/gi, 'using'],
  [/\brobust\b/gi, 'reliable'],
  [/\bholistic\b/gi, 'complete'],
  [/\bcutting[\s-]edge\b/gi, 'modern'],
  [/\binnovative\b/gi, 'new'],
  [/\btransformative\b/gi, 'big'],
  [/\brevolutioniz(e|es|ing|ed)\b/gi, 'change'],
  [/\bgame[\s-]chang(er|ing)\b/gi, 'big shift'],
  [/\bdelve(s|d|ing)?\s+into\b/gi, 'look at'],
  [/\bdive\s+into\b/gi, 'look at'],
  [/\bcrucial\b/gi, 'important'],
  [/\bpivotal\b/gi, 'key'],
  [/\bfoster(s|ed|ing)?\b/gi, 'build$1'],
  [/\bcultivat(e|es|ed|ing)\b/gi, 'grow'],
  [/\bgarner(s|ed|ing)?\b/gi, 'get$1'],
  [/\bunderscore(s|d)?\b/gi, 'show$1'],
  [/\bshowcase(s|d)?\b/gi, 'show$1'],
  [/\bmeticulously\b/gi, 'carefully'],
  [/\bmeticulous\b/gi, 'careful'],
  [/\bvibrant\b/gi, 'lively'],
  [/—/g, ', '],
  [/\u2018|\u2019/g, "'"],
  [/\u201C|\u201D/g, '"'],
  [/^\s*Additionally,\s*/gm, 'Also, '],
  [/^\s*Furthermore,\s*/gm, ''],
  [/^\s*Moreover,\s*/gm, ''],
];

// Phrases to remove entirely.
export const STRIPS: RegExp[] = [
  /\bI hope this (?:helps|email finds you well)\.?\s*/gi,
  /\bHope this helps\.?\s*/gi,
  /\bHope you'?re doing well\.?\s*/gi,
  /\b(?:Happy|Glad|Thrilled|Excited) to (?:chat|help|set that up|share|connect|announce)[^.!?]*[.!?]\s*/gi,
  /\bFeel free to[^.!?]*[.!?]\s*/gi,
  /\bDon'?t hesitate to[^.!?]*[.!?]\s*/gi,
  /\bIt'?s (?:important|worth) to note that\s*/gi,
  /\bKeep in mind that\s*/gi,
  /^\s*(?:In summary|In conclusion|Overall|To wrap up),?\s*/gim,
  /\bAs an AI[^.!?]*[.!?]\s*/gi,
  /\bAs a language model[^.!?]*[.!?]\s*/gi,
  /\bLet me know if[^.!?]*[.!?]\s*/gi,
  /\bIn today'?s\s+\w+(?:-\w+)?\s+world,\s*/gi,
];
