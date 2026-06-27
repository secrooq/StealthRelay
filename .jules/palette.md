## 2024-06-27 - [Dynamic ARIA Attributes on Toggles]
**Learning:** Found several icon-only interactive toggle buttons (like mobile menus and support widgets) that had static `aria-label`s or lacked `aria-expanded` attributes, meaning screen readers couldn't announce their current open/closed state.
**Action:** Always dynamically update `aria-label` (e.g., "Open X" vs "Close X") and `aria-expanded` attributes based on the component's state variable when building or reviewing toggle components in this design system.
