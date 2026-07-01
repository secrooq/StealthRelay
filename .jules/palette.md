## 2024-07-01 - Add ARIA Labels to Icon-Only Buttons
**Learning:** Found multiple instances where buttons used only an icon and a `title` attribute, lacking explicit `aria-label`s for screen readers.
**Action:** Always verify that buttons or links containing only icons include an `aria-label` that describes their action, rather than relying solely on `title`.
