---
name: humanize-text
description: Claude Code skill + Figma plugin that scores AI-flavored text on a 5-category rubric and rewrites it. Public repo.
type: project
originSessionId: f81a1623-99aa-4e94-9a31-348abec76e90
---
# humanize-text

Scorer + rewriter for AI-sounding writing. Two deliverables: a Claude Code skill and a Figma plugin that runs the same rubric mechanically.

**Why:** Built 2026-04-14 as a clean-room rebuild of `gregorymm/humanize-text` (MIT). User wanted the concept without copying prose/structure/lists from the original. None of the original's wording was reused; categories restructured from 7 → 5, scoring scheme changed (0-5 per category × 5 → ×4 = 0-100 Human Score).

**How to apply:** Use this skill for any "humanize / make less AI / score this copy / audit Figma copy" request. It triggers automatically on those phrases. For anything that needs Figma write-back, the skill loads `figma-use` first.

## Locations
- **Repo:** `sauravg666/humanize-text` (PUBLIC) → https://github.com/sauravg666/humanize-text
- **Local:** `C:\Users\Saurav Gupta\Downloads\humanize-text\`
- **Skill installed:** `~/.claude/skills/humanize-text/SKILL.md` — available globally in any Claude Code session

## Layout
```
humanize-text/
├── README.md, LICENSE (MIT, copyright Saurav Gupta)
├── skills/humanize-text/SKILL.md      # the rubric, used by Claude Code
└── figma-plugin/
    ├── manifest.json, package.json, esbuild.config.js, tsconfig.json
    └── src/{main,ui,rules,score,types}.ts + ui.html + styles.css
```

## The 5-category rubric
1. **Vocabulary tells** — overused LLM words (leverage, empower, seamless, unlock, etc.)
2. **Hollow phrasing** — sounds important, says nothing (significance puffery, trailing -ing, vague triads)
3. **Voice and rhythm** — uniform sentence lengths, copulative avoidance, product-as-subject
4. **Structural tics** — em dashes, title case, mechanical bolding, leftover markdown, curly quotes
5. **Conversational scaffolding** — "happy to chat," "hope this helps," disclaimers, summaries

Score: 0-5 per category → 0-25 raw → ×4 = Human Score 0-100. Cutoffs: 85+ ship, 70-84 one more pass, 55-69 real work, <55 start over.

## Figma plugin
- Built with esbuild → `dist/main.js` (sandbox) + `dist/ui.html` (inlined CSS+JS)
- Run: `cd figma-plugin && npm run build`, then Figma → Plugins → Development → Import from manifest → pick `manifest.json`
- Workflow: select frames → Rescan → review per-node scores → check the rewrites you want → Apply
- The mechanical rewriter does word swaps + scaffolding strips. For real rewrites, use the Claude Code skill instead.

## Status
- Built and committed (2026-04-14)
- Pushed to GitHub (public)
- Skill globally installed and visible in Claude Code skill list
- Plugin builds clean, TS strict mode passes, smoke-tested on 3 sample texts (heavy AI → 28/100, tight human → 100/100, mid case → 80/100)
