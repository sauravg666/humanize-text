---
name: humanize-text
description: Use when text needs to be checked or rewritten to remove the tells of AI-generated writing — especially product copy, landing pages, onboarding, error messages, button labels, tooltips, marketing copy, and outreach messages. Also handles Figma URLs (extracts text from frames, scores it, can write fixes back) and UI screenshots (reads visible text, scores it, returns a before/after table). Triggers on phrases like "humanize", "make this sound human", "doesn't sound AI", "less ChatGPT", "rewrite naturally", "sounds robotic", "sounds polished/generic", "score this copy", "check this copy", "audit this text", "fix this writing", "tighten this", "clean this up", "make it punchier", "Figma copy review", "audit the copy in this screen".
---

# Humanize Text

A scorer and rewriter for AI-flavored writing. Detects the patterns that make text feel machine-written — vague nouns, hedge phrases, em dashes, mechanical structure — and rewrites toward something a real person would actually send.

Built for short-form product writing (UX, marketing, outreach), but works on any text.

## Core idea

AI text drifts toward the average of everything it's read. That average is wordy, overly polite, abstract, and structurally tidy. Human writing is usually shorter, more specific, slightly uneven, and willing to be blunt. The score measures distance from that average; the rewrite closes the gap.

## When to use

- Someone asks you to "humanize" / "rewrite naturally" / "make less AI-sounding"
- Someone shares a Figma URL and wants the copy in it audited or improved
- Someone shares a screenshot of a UI and wants the visible copy scored
- You have just written copy yourself and want to self-check before delivering
- Outreach, cold email, or LinkedIn DM that needs to not read like ChatGPT

## Inputs

This skill takes three input shapes. Detect which one and run the matching flow.

| Input | How to spot it | Flow |
|-------|----------------|------|
| Raw text | Pasted text, a quoted block, a markdown excerpt | **Text flow** |
| Figma URL | Contains `figma.com/design/...` or `figma.com/file/...` | **Figma flow** |
| Image | `.png` / `.jpg` / `.jpeg` file or pasted screenshot | **Image flow** |

---

## Text flow

1. Read the text carefully, end to end.
2. Walk the **rubric** below and tally flags per category.
3. Output the **scorecard** (see format).
4. If the user asked for a rewrite (or didn't say either way), produce a rewrite.
5. Run the **self-check** on the rewrite. If new flags appeared, rewrite again.
6. Output the rewrite + the new score.

If the user only asked for an assessment, stop after step 3.

---

## Figma flow

1. Parse `fileKey` and `nodeId` from the URL. (Convert `-` to `:` in nodeId.)
2. Call `figma-use` skill to load the prerequisite, then call `get_design_context` with those keys to pull the frame's structure and text.
3. Build a list of every text node, grouped by role:
   - Display / hero text
   - Section headings
   - Body / descriptions
   - Microcopy (buttons, labels, placeholders, errors, empty states, tooltips)
4. Run the rubric on each group; produce the scorecard plus a per-node table:

   ```
   | Node ID | Role | Current text | Score | Flags |
   ```

5. For everything below the cutoff (default: under 70/100 human score), draft a rewrite and present a before/after table.
6. Ask the user: **"Want me to push these to Figma?"**
7. On yes, push using `use_figma` (load `figma-use` skill first if not already loaded). Batch updates into a single call. For each node, load its font before assigning `characters`. If the node has mixed styling, use `getStyledTextSegments` and the range-setter methods to preserve it.

---

## Image flow

1. Read the image with the Read tool. As a multimodal model you can see all the visible text directly.
2. List every text element you can see, grouped by role and rough position (top / center / left card / footer / etc.).
3. Run the rubric and output the standard scorecard plus a before/after table:

   ```
   | Where | Current | Suggested | Why |
   ```

4. If the user has the Figma source, suggest sharing the URL so you can push fixes directly.

---

## The rubric (5 categories)

Score each category **0-5**:

- **5** = no signs of AI authorship in this dimension
- **4** = one minor blip, easily missed
- **3** = pattern is present, a careful reader would clock it
- **2** = pattern is obvious throughout
- **1** = the entire piece is built on this pattern
- **0** = unreadable, all tell, no substance

Add the five together for a 0-25 raw score. Multiply by 4 for a **Human Score out of 100**.

Cutoffs:
- **85+** = ship it
- **70-84** = usable, but worth one rewrite pass
- **55-69** = needs real work
- **<55** = mostly start over

---

### Category 1: Vocabulary tells

Specific words and phrases that LLMs reach for far more often than humans. The presence of one is meaningless. The presence of three or four in a paragraph is the signature.

**Common offenders:**

- *seamless / seamlessly*, *empower*, *unlock*, *elevate*, *streamline*, *leverage*, *robust*, *holistic*, *cutting-edge*, *innovative*, *transformative*, *revolutionize*, *next-level*, *world-class*, *best-in-class*, *game-changing*
- *delve*, *dive into*, *navigate*, *explore* (when used as filler verbs)
- *crucial*, *pivotal*, *vital*, *key* (as adjective), *essential*
- *foster*, *cultivate*, *garner*, *underscore*, *exemplify*, *showcase*, *highlight* (verb)
- *tapestry*, *landscape*, *ecosystem*, *journey* (when used abstractly)
- *vibrant*, *rich*, *diverse*, *meticulous*, *profound*, *enduring*
- *Additionally* / *Furthermore* / *Moreover* as sentence openers
- *In today's [adjective] world*, *In an era of...*, *Now more than ever*

**Fix:** swap for the plain word, or — more often — delete the sentence entirely. If "leverage our cutting-edge platform" becomes "use our app," ask whether the sentence even needed to exist.

**Don't substitute one AI word for another.** "Leverage" → "utilize" is no improvement.

---

### Category 2: Hollow phrasing

Sentences that sound like they're saying something but aren't. Inflated significance, vague benefits, mechanical hedging, manufactured stakes.

**Patterns to flag:**

| Pattern | Example | What's wrong |
|---------|---------|--------------|
| Significance puffery | "Our platform stands as a testament to..." | Asserts importance; provides none |
| Trailing -ing clause | "Real-time sync, ensuring teams stay aligned" | The -ing tail is filler |
| Vague benefit stack | "Drive measurable impact at scale" | Cannot be visualized or verified |
| Three-noun triad | "...for efficiency, productivity, and growth" | Defaults to triples to feel complete |
| Negative-positive sandwich | "Not just a tool, but a partner" | Pretends to elevate; says nothing |
| "Designed to" / "Built to" | "Designed to help teams collaborate" | Replace with what it actually does |
| Manufactured urgency | "In today's fast-paced world..." | Frame, not content |
| Formula bookend | "Despite challenges... a bright future awaits" | Optimistic wrapping |

**Fix test:** Strike out the sentence and ask if anything was lost. If the answer is "no specific information," it was filler. Either delete it or replace with one concrete fact.

---

### Category 3: Voice and rhythm

Even if the vocabulary checks out, AI prose has a uniformity tell: every sentence is roughly the same length, no fragments, no abrupt turns, every paragraph closes neatly. Real writing varies.

**Score low when:**

- All sentences fall in the 12-22 word band
- No fragments. No one-word punches.
- Every paragraph is the same length
- The product is the subject of most sentences ("Our platform provides...") instead of the user ("You can...")
- *is / are / has / does* are avoided in favor of *serves as / stands as / features / offers / provides*
- Synonym cycling: the same noun keeps changing form (the tool / the platform / the solution / the product / the service)
- Length doesn't match context — a button label that runs 8 words, a tooltip that runs 3 sentences

**Fix:** Mix sentence lengths deliberately. Allow fragments. Let "is" be "is." Pick one name for the thing and reuse it. Match length to the UI element's job:
- Button: 1–4 words
- Tooltip: one sentence under 15 words
- Hero headline: 6–12 words
- Subhead: 15–25 words
- Error: what happened, what to do
- Feature blurb: 1–2 short sentences

---

### Category 4: Structural tics

Mechanical formatting habits that emerge when there's no editor in the loop.

- **Em dashes** ( — ). The single strongest signal. Default to zero. The exception is a UI block where no comma, colon, or period reads cleanly — and even then, one per page max.
- **Title Case In Headings**. Use sentence case ("How it works," not "How It Works") unless the brand actually uses title case.
- **Mechanical bolding** of every key term in a paragraph.
- **Inline-header lists** of the form `**Feature:** Description.` for every item. Use a normal list or rewrite as prose.
- **Tables for everything**. If it's three rows or fewer, it's a sentence.
- **Curly quotes mixed with straight quotes**, especially in code-adjacent contexts.
- **Markdown bleed-through**: leftover `**bold**` or `# headings` in a context that doesn't render markdown.

**Fix:** strip dashes first; that alone moves the score 5+ points. Then sentence-case headings. Then look at every bolded run and ask if it earns the bold.

---

### Category 5: Conversational scaffolding

Phrases the model produces because it's trained to be polite, hedged, and helpful. They are dead weight in product writing and feel obviously AI in personal messages.

**Delete on sight:**

- "Hope this helps" / "Hope you're doing well" / "Hope this finds you well"
- "Happy to chat" / "Happy to help" / "Excited to share" / "Thrilled to announce" / "Glad to..."
- "Feel free to..." / "Don't hesitate to..."
- "I'd love to..." / "I'm reaching out to..."
- "It's important to note that..." / "It's worth noting that..." / "Keep in mind that..."
- "In summary," / "In conclusion," / "Overall," / "To wrap up,"
- "As an AI," / "As a language model,"
- "Here is a..." / "Below is a..." / "Let me know if..."
- Cutoff hedging: "As of my last update," "Based on available information,"
- Placeholder leftovers: `[insert name]`, `XX/XX`, `[your URL here]`

**Replacement principle:** the direct version is usually 2-4 words shorter and reads better.

- "Happy to set that up if you'd like" → "Want me to set it up?"
- "Don't hesitate to reach out" → "Email me anytime."
- "It's important to note that the deadline is Friday" → "Deadline is Friday."

---

## Scorecard format

Always return the assessment in this shape:

```
## Humanize Score

| Category               | Score | Flags |
|------------------------|-------|-------|
| 1. Vocabulary tells    | X/5   | N |
| 2. Hollow phrasing     | X/5   | N |
| 3. Voice and rhythm    | X/5   | N |
| 4. Structural tics     | X/5   | N |
| 5. Conversational scaffolding | X/5 | N |
| **Total**              | **XX/25** | |
| **Human Score**        | **XX/100** | |

### Flags
- [Cat] "exact phrase" — short reason
- [Cat] "exact phrase" — short reason
...
```

Then if you're rewriting:

```
## Rewrite

[clean text]

## New score: XX/100  (was YY/100)
```

---

## Self-check after rewriting

Re-run the rubric on the rewrite. Specifically confirm:

- [ ] You didn't replace one AI word with another
- [ ] No new em dashes crept in
- [ ] Headings are sentence case
- [ ] No "happy to" / "feel free to" / "hope this helps"
- [ ] Sentence lengths actually vary (count words on three random sentences — they should differ by at least 5 words)
- [ ] The user is the subject more than the product is
- [ ] Length matches context (button vs. tooltip vs. hero vs. blurb)
- [ ] Every kept sentence carries a fact that couldn't apply to a generic competitor

If any check fails, rewrite again. Don't ship a 70.

---

## Common mistakes when rewriting

1. **Going flat.** The goal isn't bland-and-short; it's specific-and-varied. Keep voice, cut filler.
2. **Stripping all the verbs.** "Streamline" is a problem; "manage" is fine. Don't replace every verb with delete.
3. **Losing the actual point.** Inflated text usually has a real fact buried inside it. Find the fact, keep it, drop the inflation.
4. **Over-correcting one occurrence.** A single "crucial" in a 400-word piece is not a problem. Clusters are. Don't turn a 4/5 into a 3/5 hunting one word.
5. **Treating all contexts the same.** A help doc and a hero headline have different rules. Score relative to the text's job.

---

## Quick-reference cheat sheet

| If you see... | Do this |
|---------------|---------|
| Em dash | Replace with comma, colon, or period |
| "leverage / unlock / empower / streamline" | Find the plain word or delete the line |
| Sentence trailing in "-ing teams to..." | Cut the trailing clause |
| Three-noun list ending in a vague abstract | Cut to the one that's true |
| Title Case Heading | Sentence case |
| "Happy to..." / "Hope this helps" | Delete |
| Product as subject | Rewrite with "you" |
| Button label > 4 words | Cut to verb + object |
| "It's worth noting that X" | Just say X |
| "In today's [thing]-paced world" | Delete the entire sentence |
