// Sandbox entry. Runs in Figma's plugin sandbox with access to the document.
// Walks the current selection, scores every text node, and posts results to UI.
// On apply, writes back the chosen text per node.

import { scoreText, summarize } from './score';
import type { NodeScore, SandboxToUi, TextRole, UiToSandbox } from './types';

figma.showUI(__html__, { width: 480, height: 640, themeColors: true });

// ----- Helpers -----

function inferRole(node: TextNode): TextRole {
  // Heuristic: use font size + name to guess role.
  const segs = node.getStyledTextSegments(['fontSize']);
  const sizes = segs.map(s => Number(s.fontSize)).filter(n => Number.isFinite(n));
  const max = sizes.length ? Math.max(...sizes) : 16;

  const text = node.characters.trim();
  const wc = text.split(/\s+/).filter(Boolean).length;

  if (max >= 32) return 'display';
  if (max >= 22) return 'heading';
  if (wc <= 4 || /^(button|cta|btn|label|tooltip|placeholder|error|empty)/i.test(node.name)) return 'micro';
  return 'body';
}

async function collectTextNodes(): Promise<TextNode[]> {
  const sel = figma.currentPage.selection;
  const out: TextNode[] = [];
  const seen = new Set<string>();

  async function visit(node: SceneNode) {
    if (node.type === 'TEXT') {
      if (!seen.has(node.id)) { out.push(node); seen.add(node.id); }
      return;
    }
    if ('children' in node) {
      for (const child of node.children) await visit(child);
    }
  }

  if (sel.length === 0) {
    // Fall back to current page if nothing selected.
    await figma.currentPage.loadAsync();
    for (const node of figma.currentPage.children) await visit(node);
  } else {
    for (const node of sel) await visit(node);
  }

  return out;
}

async function scoreSelection(): Promise<void> {
  try {
    const nodes = await collectTextNodes();
    if (nodes.length === 0) {
      post({ kind: 'selection-empty' });
      return;
    }

    const results: NodeScore[] = [];
    for (const node of nodes) {
      const role = inferRole(node);
      const text = node.characters;
      const s = scoreText(text, role);
      results.push({
        nodeId: node.id,
        role,
        text,
        flags: s.flags,
        perCategory: s.perCategory,
        totalRaw: s.totalRaw,
        human: s.human,
        suggestion: s.suggestion,
      });
    }

    // Sort worst-first.
    results.sort((a, b) => a.human - b.human);
    post({ kind: 'scored', nodes: results, summary: summarize(results) });
  } catch (e) {
    post({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
  }
}

async function applyUpdates(updates: { nodeId: string; text: string }[]): Promise<void> {
  let updated = 0;
  let failed = 0;

  for (const u of updates) {
    try {
      const node = await figma.getNodeByIdAsync(u.nodeId);
      if (!node || node.type !== 'TEXT') { failed++; continue; }

      // Load every font used by the node (it may have mixed runs).
      const segs = (node as TextNode).getStyledTextSegments(['fontName']);
      const fonts = new Map<string, FontName>();
      for (const seg of segs) {
        const f = seg.fontName as FontName;
        fonts.set(`${f.family}__${f.style}`, f);
      }
      // Single-font fallback (e.g. empty node).
      if (fonts.size === 0) {
        const f = (node as TextNode).fontName;
        if (f !== figma.mixed) fonts.set(`${f.family}__${f.style}`, f);
      }
      for (const f of fonts.values()) await figma.loadFontAsync(f);

      (node as TextNode).characters = u.text;
      updated++;
    } catch {
      failed++;
    }
  }

  post({ kind: 'applied', updated, failed });
}

function post(msg: SandboxToUi) {
  figma.ui.postMessage(msg);
}

// ----- Message router -----

figma.ui.onmessage = (msg: UiToSandbox) => {
  switch (msg.kind) {
    case 'score-selection':
      scoreSelection();
      break;
    case 'apply':
      applyUpdates(msg.updates);
      break;
    case 'close':
      figma.closePlugin();
      break;
  }
};

// Auto-score on load if the user already had something selected.
if (figma.currentPage.selection.length > 0) scoreSelection();
