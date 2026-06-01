## 2024-05-24 - Accessibility Enhancements
**Learning:** Custom toggle switches in the UI (implemented as styled `button` elements) lack semantic meaning for screen readers. Icon-only buttons (like Trash, X, Copy) also require explicit labels.
**Action:** Always add `role="switch"` and dynamic `aria-checked={state}` attributes to custom toggle components. Add descriptive `aria-label` attributes to any buttons that rely solely on icons for visual communication.

## 2024-05-14 - Playwright End-to-End Test Reliability with ARIA Labels
**Learning:** Adding ARIA labels to buttons changes the way screen readers and automation tools (like Playwright) interact with elements. Specifically, when ARIA labels are added to previously unlabeled `role="switch"` or icon-only buttons, generic locators like `locator('button')` might break if they relied on specific structural attributes, and tests must be updated to use semantic locators like `get_by_role("button", name="...")` or `get_by_label`.
**Action:** When adding ARIA labels as a micro-UX improvement, verify all visual automation tests and Playwright selectors still target the correct elements. When writing new Playwright tests for accessibility verification, always prefer semantic locators like `get_by_role` or `get_by_label` for robustness.
