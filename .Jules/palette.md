## 2024-05-24 - Accessibility for dynamic expanding panels
**Learning:** Collapsible panels that are toggled by buttons require `aria-expanded` on the button and an `id` on the panel, linked via `aria-controls` to be accessible to screen readers.
**Action:** Always add `aria-expanded` and `aria-controls` to UI elements toggling dynamic expanding content.
