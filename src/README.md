# The app

| Folder | Role |
|---|---|
| `app/` | Screens; the file path is the route (expo-router). `(groups)` do not appear in URLs. `admin/` is the admin panel |
| `components/ui` | Buttons, inputs, cards, sheets, toasts |
| `components/layout` | Page frame, top bar, sign-in frame |
| `components/shop` | Product cards, search, filters, reviews |
| `features/shop` | Cart and order actions |
| `hooks/` | Data loading hooks |
| `services/` | Everything that talks to the outside world ([details](services/README.md)) |
| `store/` | Zustand state: app settings and store content, user, checkout, chat |
| `i18n/` | Arabic and English texts, and the right-to-left direction |
| `theme/` | Colours, sizes, breakpoints |
| `utils/` | Formatting helpers |
| `config.ts` | Public settings |

Imports use `@/...` for `src/` and `@shared/...` for `shared/`.
Screens do not call Firebase queries directly; they go through `services/`.
