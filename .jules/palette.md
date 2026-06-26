
## 2024-11-20 - Ensure Toggle Accessibility
**Learning:** Custom toggle buttons acting as switches often lack standard screen reader context if built using generic `<button>` elements.
**Action:** When creating or modifying custom toggle elements, always apply `role="switch"` and dynamically bind `aria-checked` to the state variable. Additionally, icon-only utility buttons must always receive an `aria-label` to be perceivable to screen readers.
