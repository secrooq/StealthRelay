## 2024-05-24 - Accessibility Enhancements
**Learning:** Custom toggle switches in the UI (implemented as styled `button` elements) lack semantic meaning for screen readers. Icon-only buttons (like Trash, X, Copy) also require explicit labels.
**Action:** Always add `role="switch"` and dynamic `aria-checked={state}` attributes to custom toggle components. Add descriptive `aria-label` attributes to any buttons that rely solely on icons for visual communication.

## 2024-06-15 - Accessibility Enhancements
**Learning:** Interactive components that toggle state (like dropdowns, mobile menus, and support widgets) need their state communicated to screen readers. Icon-only buttons must also have descriptive labels.
**Action:** Always add dynamic `aria-expanded={state}` to toggle buttons, and use descriptive `aria-label` attributes for icon-only buttons or dynamic `aria-label`s when the button's action changes based on state.
