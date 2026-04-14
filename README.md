# humanize-text

A scorer and rewriter for AI-flavored writing. Comes in two flavors:

1. **Claude Code skill** — a `SKILL.md` you load into Claude Code. Scores any text against a 5-category rubric and rewrites it.
2. **Figma plugin** — runs the same rubric inside Figma. Select a frame, get a per-text-node scorecard, accept suggested rewrites and write them back to the file.

Built mostly for short-form product writing — UX copy, landing pages, onboarding, microcopy, marketing, outreach.

## What it scores

Five categories, 0-5 each, totaled to a 0-100 Human Score:

1. **Vocabulary tells** — words LLMs reach for too often (*leverage, empower, seamless, unlock*, etc.)
2. **Hollow phrasing** — sentences that sound important but say nothing
3. **Voice and rhythm** — uniform sentence lengths, missing personality, copulative avoidance
4. **Structural tics** — em dashes, title case, mechanical bolding, leftover markdown
5. **Conversational scaffolding** — "happy to chat," "hope this helps," disclaimers, summaries

Cutoffs: **85+** ship, **70-84** one more pass, **55-69** real work, **<55** start over.

Full rubric and workflows: [`skills/humanize-text/SKILL.md`](skills/humanize-text/SKILL.md).

## Install (Claude Code skill)

```bash
# Copy into your global skills directory
cp -r skills/humanize-text ~/.claude/skills/
```

Or on Windows:

```powershell
Copy-Item -Recurse skills\humanize-text "$env:USERPROFILE\.claude\skills\"
```

Then in any Claude Code session: paste text and ask "humanize this," share a Figma URL and ask "score the copy," or share a screenshot.

## Install (Figma plugin — local dev)

```bash
cd figma-plugin
npm install
npm run build
```

In Figma desktop:

1. Plugins → Development → Import plugin from manifest
2. Pick `figma-plugin/manifest.json`
3. Run `Plugins → Development → Humanize Text`

Select one or more frames, hit **Score**, review flags per text node, accept the rewrites you want, hit **Apply to Figma**.

## Repo layout

```
humanize-text/
├── skills/humanize-text/SKILL.md    # the Claude Code skill
├── figma-plugin/                    # Figma plugin source
│   ├── manifest.json
│   ├── package.json
│   ├── esbuild.config.js
│   ├── tsconfig.json
│   └── src/
│       ├── main.ts        # sandbox entry — reads/writes Figma nodes
│       ├── ui.ts          # UI logic
│       ├── ui.html        # plugin UI shell
│       ├── styles.css
│       ├── rules.ts       # the rubric, in code
│       ├── score.ts       # scoring + rewriting
│       └── types.ts
└── LICENSE
```

## License

MIT.
