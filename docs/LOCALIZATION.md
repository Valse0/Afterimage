# Afterimage — Localization Plan

Localization is a release requirement, not a post-launch add-on.

## 1. Language roadmap

| Locale | Language | Priority | Release intent |
|---|---|---:|---|
| en | English | P0 | Source language |
| tr | Turkish | P0 | Full support at launch |
| es-419 | Spanish (Latin America) | P0 | Latin American Spanish, including Peru |
| pt-BR | Portuguese (Brazil) | P1 | Planned |
| fr | French | P1 | Planned |
| de | German | P1 | Planned |
| it | Italian | P1 | Planned |
| ja | Japanese | P1 | Planned |
| ko | Korean | P1 | Planned |
| zh-Hans | Chinese (Simplified) | P1 | Planned |
| ru | Russian | P2 | Planned |
| id | Indonesian | P2 | Planned |

Priority indicates rollout order, not permission to ship incomplete translations. A locale is supported only after its release quality gate passes.

## 2. Source and key architecture
- English (en) is the canonical source language.
- Use stable localization keys; never hard-code player-facing text in gameplay or UI code.
- Store strings with context notes for translators, especially puzzle instructions, hints, controls, and ambiguous short labels.
- Preserve Unicode and use locale-appropriate formatting for numbers, dates, and other formatted values.
- Design layouts for text expansion and variable line length.
- Ensure selected fonts cover the required glyphs for every shipped locale.

## 3. Scope
Translate all player-visible content:
- Menus, settings, HUD, buttons, and accessibility labels.
- Tutorials, mechanic explanations, objectives, level names, and hints.
- Level completion, error, and confirmation messages.
- Store descriptions, screenshots, promotional text, and purchase disclosures.
- Privacy, legal, support, and customer-facing notices.

## 4. Quality assurance
- Machine translation alone is not sufficient for release; obtain native or qualified linguistic review.
- Test every locale on actual device-sized layouts.
- Check clipping, wrapping, truncation, font fallback, and glyph rendering.
- Have puzzle instructions and hints reviewed in context by a fluent reviewer.
- Verify terminology consistency across UI, tutorials, store assets, and support text.

## 5. RTL readiness
Arabic is not in the initial language list. However, architecture should not prevent future right-to-left support. Avoid assumptions that text direction is always left-to-right; isolate layout direction and mirroring decisions so RTL can be added later.

## 6. Release gate
Do not label a locale as supported until:
1. All visible strings in the release scope are translated.
2. Font and glyph coverage is verified.
3. UI layout and text expansion tests pass.
4. Tutorials, puzzle instructions, and hints pass linguistic and gameplay QA.
5. Store and legal/support content is localized.
