// UI logic. Renders scored nodes as cards, lets user accept/edit suggestions,
// and posts the chosen updates back to the sandbox.

import type { Category, NodeScore, SandboxToUi, ScoreSummary, UiToSandbox } from './types';

const CAT_LABELS: Record<Category, string> = {
  vocab: 'Vocab',
  hollow: 'Hollow',
  rhythm: 'Rhythm',
  structure: 'Structure',
  scaffold: 'Scaffold',
};

const $ = (id: string) => document.getElementById(id) as HTMLElement;

let currentNodes: NodeScore[] = [];
let edits: Map<string, { selected: boolean; text: string }> = new Map();

function send(msg: UiToSandbox) {
  parent.postMessage({ pluginMessage: msg }, '*');
}

function scoreClass(human: number): string {
  if (human >= 85) return 'good';
  if (human >= 70) return 'warn';
  return 'bad';
}

function renderSummary(summary: ScoreSummary) {
  $('summary').style.display = '';
  const scoreEl = $('score');
  scoreEl.textContent = String(summary.human);
  scoreEl.className = 'score ' + scoreClass(summary.human);
  $('meta').textContent = `${summary.flagCount} flag${summary.flagCount === 1 ? '' : 's'} across ${currentNodes.length} text node${currentNodes.length === 1 ? '' : 's'}`;

  const cats = $('cats');
  cats.innerHTML = '';
  (Object.keys(CAT_LABELS) as Category[]).forEach((c) => {
    const wrap = document.createElement('div');
    wrap.className = 'cat';
    wrap.innerHTML = `<div class="label">${CAT_LABELS[c]}</div><div class="val">${summary.perCategory[c]}/5</div>`;
    cats.appendChild(wrap);
  });
}

function renderList(nodes: NodeScore[]) {
  const list = $('list');
  list.innerHTML = '';

  if (nodes.length === 0) {
    list.innerHTML = '<div class="empty">No text nodes found in selection.</div>';
    return;
  }

  for (const n of nodes) {
    const card = document.createElement('div');
    card.className = 'card';
    const cls = scoreClass(n.human);
    const safeOriginal = escapeHtml(n.text);
    const safeSuggestion = escapeHtml(n.suggestion);
    const flagsHtml = n.flags
      .slice(0, 8)
      .map(f => `<span class="flag" title="${escapeAttr(f.reason)}">${CAT_LABELS[f.category]}: "${escapeHtml(f.phrase)}"</span>`)
      .join('');
    const more = n.flags.length > 8 ? `<span class="flag">+${n.flags.length - 8} more</span>` : '';
    const edit = edits.get(n.nodeId) ?? { selected: false, text: n.suggestion };

    card.innerHTML = `
      <div class="head">
        <span class="role">${n.role}</span>
        <span class="sc ${cls}">${n.human}/100</span>
      </div>
      <div class="text">${safeOriginal}</div>
      ${n.suggestion && n.suggestion !== n.text ? `
        <div class="arrow">↓ suggested rewrite (click to edit)</div>
        <div class="suggestion" contenteditable="true" data-id="${n.nodeId}">${escapeHtml(edit.text)}</div>
        <div class="actions">
          <label><input type="checkbox" data-id="${n.nodeId}" ${edit.selected ? 'checked' : ''}/> Apply this</label>
        </div>
      ` : `<div class="arrow">No mechanical rewrite needed — score is fine or text is too short.</div>`}
      ${flagsHtml ? `<div class="flags">${flagsHtml}${more}</div>` : ''}
    `;
    list.appendChild(card);
  }

  // Wire checkboxes and editable suggestions.
  list.querySelectorAll<HTMLInputElement>('input[type="checkbox"][data-id]').forEach(cb => {
    cb.addEventListener('change', () => {
      const id = cb.dataset.id!;
      const cur = edits.get(id) ?? { selected: false, text: '' };
      edits.set(id, { ...cur, selected: cb.checked });
      updateApplyButton();
    });
  });
  list.querySelectorAll<HTMLDivElement>('.suggestion[contenteditable="true"]').forEach(div => {
    div.addEventListener('input', () => {
      const id = div.dataset.id!;
      const cur = edits.get(id) ?? { selected: false, text: '' };
      edits.set(id, { ...cur, text: div.innerText });
    });
  });

  updateApplyButton();
}

function updateApplyButton() {
  let count = 0;
  edits.forEach(e => { if (e.selected) count++; });
  const btn = $('apply') as HTMLButtonElement;
  btn.disabled = count === 0;
  $('count').textContent = count > 0 ? `${count} selected` : '';
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
function escapeAttr(s: string): string {
  return escapeHtml(s);
}

function showBanner(message: string, isError = false) {
  const b = $('banner');
  b.textContent = message;
  b.className = 'banner' + (isError ? ' error' : '');
  b.style.display = '';
}
function hideBanner() { $('banner').style.display = 'none'; }

// ----- Wire toolbar buttons -----
$('rescan').addEventListener('click', () => {
  hideBanner();
  send({ kind: 'score-selection' });
});

$('apply').addEventListener('click', () => {
  const updates: { nodeId: string; text: string }[] = [];
  edits.forEach((e, id) => {
    if (e.selected && e.text.trim()) updates.push({ nodeId: id, text: e.text });
  });
  if (updates.length === 0) return;
  send({ kind: 'apply', updates });
});

// ----- Receive messages from sandbox -----
window.onmessage = (event: MessageEvent) => {
  const msg = event.data?.pluginMessage as SandboxToUi | undefined;
  if (!msg) return;

  switch (msg.kind) {
    case 'selection-empty':
      currentNodes = [];
      edits.clear();
      $('summary').style.display = 'none';
      $('list').innerHTML = '<div class="empty">Nothing selected. Pick a frame and click <b>Rescan</b>.</div>';
      $('count').textContent = '';
      ($('apply') as HTMLButtonElement).disabled = true;
      break;
    case 'scored':
      currentNodes = msg.nodes;
      edits = new Map();
      for (const n of msg.nodes) {
        edits.set(n.nodeId, { selected: false, text: n.suggestion });
      }
      renderSummary(msg.summary);
      renderList(msg.nodes);
      break;
    case 'applied':
      showBanner(`Applied ${msg.updated} change${msg.updated === 1 ? '' : 's'}${msg.failed ? ` (${msg.failed} failed)` : ''}. Rescan to refresh scores.`);
      break;
    case 'error':
      showBanner('Error: ' + msg.message, true);
      break;
  }
};
