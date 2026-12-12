---
name: blog-writing
description: Use when drafting, refactoring, or editing Chinese blog posts in content/posts/<slug>/index.md. Enforces coherent narrative progression (no chronological rambling), idiomatic Chinese syntax (no English translationese or abstract-noun subjects), direct affirmative statements, brand anonymization boundaries, and automated verification against a dynamically maintained two-tier blocklist (forbidden vs discouraged words and patterns).
---

# Blog Writing & Refactoring

Write and refactor posts in `content/posts/<slug>/index.md` as crisp, coherent Chinese essays rather than meeting transcripts, AI-templated summaries, or English-translated prose.

## 1. Core Writing Methodology

### A. Build One Progressive Spine (Eliminate Chronological Rambling)

- Never transcribe meeting minutes, voice notes, or scattered impressions in the order they happened.
- Pick a single causal or layered spine before drafting, and drop tangents (event gossip, weather remarks, filler openings):
  - **System-to-human progression**: engineering architecture -> team collaboration -> enterprise commercialization -> human role.
  - **Lifecycle progression**: early advantage -> scale transition -> internal friction -> bottleneck cost -> mature evolution.
- When refactoring notes from an event or talk into an essay, remove transcript scaffolding ("议程上", "会后交流", "一位分享者说") unless the user explicitly asks to keep an event log.

### B. Write Idiomatic Chinese (Eliminate Translationese)

English syntax leaks into Chinese drafts when abstract nouns act as subjects or passive clauses stack up. Rewrite every sentence around **people, teams, or concrete actions**.

| Translationese (Avoid) | Idiomatic Chinese (Prefer) |
| --- | --- |
| 失败就很难给公司带来新的信息，只会让原有的习惯更加稳固。 | 要是每次跌倒了都找外部理由，团队吃再多亏也很难摸清门道，只会把老习惯抱得更紧。 |
| 棘手的地方在于，研发与市场两边带回的信息很难相互改写。 | 产品和市场两边每天都在往回传消息，却谁也很难改动对方的计划。 |
| 正是这套判断，赋予了产品清晰的起点。 | 找准了这个起点，产品才立得住。 |
| 走到这一步，交付早已超越了单纯的售后环节，直接进入了产品体验本身。 | 走到这一步，交付早就越出了售后的范畴，跟产品本身长在了一起。 |

- **Short sentences, one idea per clause**: break long compound sentences into crisp statements.
- **No dense abstract clusters**: avoid packing invented buzzwords (`心智滤镜`, `机会窗口`, `吞吐量上限`) into the same sentence.
- **No forced metaphors**: skip strained labels (`影子内阁`, `防御工事`, `齿轮/牛马`) and say plainly what actually happens.

### C. Direct Affirmative Rhetoric (Remove AI Slop)

- **State conclusions directly**: avoid negation-contrast crutches (`不是 A，而是 B`, `不在 A，在 B`, `不只是 X，还是 Y`).
- **Drop em-dashes (`——`, `—`)**: split into two short sentences or use colons, commas, or periods.
- **No hollow parallelism**: avoid mechanical 3-part or 4-part repetitive slogans that add rhythm without adding information.
- **Cut cheap intensifiers**: drop oral or exaggerated padding (`真的`, `真正`, `非常`, `完全`, `极其`, `越来越`, `最`).
- **Omit unnecessary sentence-initial transitions**: discourage meaningless opening connectors, emotional lead-ins, or summary back-references (`更让人泄气的是，`, `偏偏在这种时候，`, `旧的路子已经断了，`, `与此同时，`, `更重要的是，`). If a sentence reads naturally and means nearly the same thing without the leading transition, remove the transition and start directly with the subject or fact.

### D. Company & Brand Naming Boundary

- Anonymize specific companies the author worked at, private startups, or event-specific brands into clear role/category descriptions (e.g., `一家开源 AI 应用开发平台`, `某硬件团队`).
- Well-known public products and universal industry references (e.g., `GitHub`, `n8n`, `Copilot Studio`, `Codex`, `Coze`, `飞书`, `豆包`, `Anthropic`) may be kept when they serve as concrete reference points, unless the user requests full anonymization.

## 2. Dynamic Two-Tier Blocklist

The live blocklist lives in [references/blocklist.json](references/blocklist.json) and is enforced by [scripts/check_post.py](scripts/check_post.py).

| Level | Policy | Current Defaults |
| --- | --- | --- |
| `forbidden` | **Hard ban (must be 0 hits before finishing)** | `不`, `——`, `—`, `「`, `」`, `真的`, `拍板`, `账`, `反而`, `反倒`, `实感`, `落盘`, `契约`, `长出来`, `厚起来` |
| `discouraged` | **Soft warning (review every hit and rewrite whenever natural)** | `最`, `越来越`, `从xxx到xxx` (regex), `真正`, `非常`, `完全`, `极其`, `倒是`, `偏偏`, `更让人xx的是` (regex), `回头看` |

### Managing the Blocklist Dynamically

Whenever the user adds, removes, or changes the severity of a word or pattern, update `references/blocklist.json` via the CLI:

```bash
# List all current rules
python3 .agents/skills/blog-writing/scripts/check_post.py list

# Add a literal forbidden word
python3 .agents/skills/blog-writing/scripts/check_post.py add \
  --level forbidden --pattern "赋能" --reason "Avoid corporate buzzwords"

# Add a regex discouraged pattern
python3 .agents/skills/blog-writing/scripts/check_post.py add \
  --level discouraged --pattern "本质上" --reason "Overused AI filler"

# Move an existing word to another level (add automatically moves it)
python3 .agents/skills/blog-writing/scripts/check_post.py add \
  --level forbidden --pattern "越来越"

# Remove a rule
python3 .agents/skills/blog-writing/scripts/check_post.py remove --pattern "赋能"
```

## 3. Refactoring & Verification Workflow

1. **Outline the logical spine first**: confirm section order and brand boundaries before rewriting a large post.
2. **Draft frontmatter + body + figures together**: apply the same language rules to `title`, `summary`, headings, body prose, and `<figure class="fig">` text/captions.
3. **Run the automated blocklist check**:
   ```bash
   python3 .agents/skills/blog-writing/scripts/check_post.py check <slug-or-path>
   ```
   - Fix **every** `[FORBIDDEN]` hit (exit code must be `0`).
   - Audit **every** `[DISCOURAGED]` hit and rewrite unless removing it harms clarity.
4. **Read aloud for Chinese rhythm**: check for any remaining English-style abstract subjects, long clauses, or awkward phrasing, then build with `pnpm --dir frontend build`.
