
## 2024-06-21 - [Dynamic ARIA states on Expandable Toggles]
**Learning:** React toggles that control the visibility of navigation and support widget elements require explicit dynamic `aria-expanded` and `aria-label` attributes to ensure screen reader users are aware of the open/closed state.
**Action:** When creating or modifying dropdowns, modals, or expandable widgets, always pass the boolean open state to `aria-expanded` and conditionally update the `aria-label` to indicate the action (e.g., "Open [Menu]" vs. "Close [Menu]").
