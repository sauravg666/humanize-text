// Shared types between sandbox (main.ts) and UI (ui.ts).

export type Category =
  | 'vocab'
  | 'hollow'
  | 'rhythm'
  | 'structure'
  | 'scaffold';

export interface Flag {
  category: Category;
  phrase: string;       // exact substring matched
  reason: string;       // short human-readable reason
  start: number;        // index into the source text
  end: number;
  severity: 1 | 2 | 3;  // 1 minor, 3 severe
}

export interface NodeScore {
  nodeId: string;
  role: TextRole;
  text: string;
  flags: Flag[];
  perCategory: Record<Category, number>; // 0..5
  totalRaw: number;     // 0..25
  human: number;        // 0..100
  suggestion: string;   // proposed rewrite
}

export type TextRole =
  | 'display'
  | 'heading'
  | 'body'
  | 'micro'
  | 'unknown';

export interface ScoreSummary {
  perCategory: Record<Category, number>;
  totalRaw: number;
  human: number;
  flagCount: number;
}

// ---------- Messages: sandbox -> UI ----------

export type SandboxToUi =
  | { kind: 'selection-empty' }
  | { kind: 'scored'; nodes: NodeScore[]; summary: ScoreSummary }
  | { kind: 'applied'; updated: number; failed: number }
  | { kind: 'error'; message: string };

// ---------- Messages: UI -> sandbox ----------

export type UiToSandbox =
  | { kind: 'score-selection' }
  | { kind: 'apply'; updates: { nodeId: string; text: string }[] }
  | { kind: 'close' };
