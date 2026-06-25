## 2025-02-18 - XSS in Inline Scripts
**Vulnerability:** Cross-Site Scripting (XSS) via `innerHTML` assignment and unsafe JSON interpolation inside a script tag.
**Learning:** `JSON.stringify` does not escape HTML control characters like `<` and `>`. If injected inside a `<script>` tag, an attacker can prematurely close the script using `</script>` and inject malicious code. Additionally, `innerHTML` can execute inline event handlers.
**Prevention:** Prefer `textContent` over `innerHTML` when appending plain text. Always escape HTML characters explicitly when interpolating JSON values into `<script>` tags: `JSON.stringify(val).replace(/</g, '\u003c').replace(/>/g, '\u003e')`.
