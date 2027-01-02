# Career Path interface direction

Career Path is a technical learning studio, not an AI dashboard template. The interface should feel like a well-edited field manual: quiet porcelain paper, warm ink, forest-green actions, and clear evidence. The learner should know **where they are, what to do next, and what was actually verified** at a glance.

## Visual language

| Role | Token in `apps/web/app/globals.css` | Value |
| --- | --- | --- |
| Page / secondary surface / raised paper | `surface`, `surface-alt`, `surface-raised` | `#F7F5F0`, `#EFEBE3`, `#FFFEFA` |
| Hairline / stronger division / input boundary | `border`, `border-strong`, `control-border` | `#DDD8CE`, `#B9B3A7`, `#8A887E` |
| Ink / secondary / muted text | `text-primary`, `text-secondary`, `text-muted` | `#272B25`, `#53574E`, `#686D63` |
| Primary / hover / focus | `primary`, `primary-hover`, `primary-focus` | `#285C4D`, `#1E473B`, `#477B67` |
| Selected surface / outline / ink | `primary-soft`, `primary-border`, `primary-ink` | `#EDF4EF`, `#C6DACB`, `#173B30` |

Use semantic Tailwind utilities (`bg-primary`, `text-primary-ink`, `bg-surface-raised`, `text-text-secondary`, `border-border`). Existing `indigo-*` utilities resolve to the forest action ramp and `stone-*` to warm neutrals during the staged migration; do not add new accent families. Preserve success, warning, error and neutral/unknown meanings with explicit text plus functional color, never color alone. Deep forest on white is 7.7:1; muted ink on paper is 4.87:1; the input boundary on paper is 3.26:1. Test actual pairings rather than assume a token works everywhere (especially light accent tints).

- Type: existing Inter/system fallback for reading, existing JetBrains Mono/Fira/system mono for code or precise identifiers. No new font download. Use a single prominent page title, concise section headings, 14–16px body/form text and restrained 12–13px metadata. Numeric receipts use tabular figures where appropriate. Do not put primary reading content in tiny uppercase labels.
- Layout: a calm reading column and predictable workspace shell. 4px spacing increments; prefer 16/24/32px section spacing, 6–8px component corners, hairlines and breathing room rather than nested boxes. Reserve modal shadows for overlays. A split view should reflect a real relationship (source/result, task/editor), not an ornamental bento grid.
- Actions: one filled primary action in each decision area; secondary action as outline or quiet link. No gradient buttons, glass, floating decorative stars, neon palettes, oversized pills, invented testimonials or gratuitous animated metrics. Use icons only where they have a recognisable function, and label them.

## Workspace rules

Keep stable navigation groups: Study, AI practice, Career & account, and contextual/search-discovered tools. The current destination uses a text weight change and left marker, not color alone. Keep search, keyboard access, overlay focus restoration, language and account boundaries intact. The top bar reports location; the page owns its title and primary action.

Test at 390px and desktop (1440px), including long Ukrainian labels, keyboard and reduced-motion preference. Interactive targets should be at least 44px high, with visible focus and no page-level horizontal scrolling. For dense code, scroll the code block rather than the page. Avoid fixed viewport heights that hide controls or evidence. Input labels must actually name their fields; loading and error states explain how to recover.

## Integrity of learning evidence

Distinguish authored examples, manual observations, model responses, server-acknowledged task results and verified knowledge. Never render a self-reported mark as an independently verified result, or XP/course completion as mastery. Show limitations adjacent to the relevant result. Preserve feature behavior and the existing local/no-key path as visuals evolve; visual changes must not introduce extra model calls or data transmission.

Design review references considered: [Bencium impact designer](https://usedeft.dev/skills/bencium/bencium-impact-designer) for intentional visual hierarchy and [design-review](https://usedeft.dev/skills/pproenca/design-review) for contrasts, target size, wayfinding and actual rendered checks. This is Career Path's own direction, not a copy of another interface or dependency. Confirm visual claims in the actual product with synthetic data and before/after renders.
