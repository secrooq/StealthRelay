## 2024-11-20 - [XSS] dangerouslySetInnerHTML using JSON.stringify
**Vulnerability:** Structured data serialized using JSON.stringify() and injected into HTML via dangerouslySetInnerHTML lacked escaping.
**Learning:** React dangerouslySetInnerHTML bypasses normal encoding protections. When injecting raw JSON payloads directly into script tags, standard `JSON.stringify` serialization is vulnerable to injection if values contain html characters (like `<script>`).
**Prevention:** Always append `.replace(/</g, "\\u003c").replace(/>/g, "\\u003e")` to sanitize JSON strings before injecting into raw HTML blocks.
