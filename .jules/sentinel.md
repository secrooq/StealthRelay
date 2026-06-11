## 2026-06-11 - XSS Vulnerability in JSON-LD Injection via dangerouslySetInnerHTML
**Vulnerability:** Found multiple instances where `JSON.stringify(schemaObject)` was directly injected into `<script type="application/ld+json">` tags using `dangerouslySetInnerHTML`.
**Learning:** `JSON.stringify()` does not escape HTML characters (like `<` or `>`), creating a severe XSS vector if any user-controlled input makes it into the schema object (which is common for dynamically generated schemas). A payload containing `</script>` can break out of the context and execute arbitrary JS.
**Prevention:** Always sanitize the output of `JSON.stringify()` when injecting it into inline `<script>` tags by chaining `.replace(/</g, '\\u003c').replace(/>/g, '\\u003e')`.
