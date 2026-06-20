## 2024-05-24 - Dynamic ARIA expanded for toggle buttons
**Learning:** React toggle buttons (like mobile menus and dropdowns) need their `aria-expanded` attribute bound to their current state variable to properly communicate their open/closed status to screen readers.
**Action:** Always add `aria-expanded={stateVariable}` to buttons that open/close menus or dialogs.
