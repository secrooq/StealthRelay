## 2024-05-24 - [DOM XSS in Magic Link Callback]
**Vulnerability:** A DOM-based Cross-Site Scripting (XSS) vulnerability was found in `src/app/api/auth/magic/callback/route.ts` where `div.innerHTML` was used to insert potentially attacker-controlled text into the DOM.
**Learning:** Even internal logging or status updates in UI can be an injection vector if the data being logged originates from external inputs without proper sanitization or if dangerous sinks like `innerHTML` are used instead of safe sinks.
**Prevention:** To prevent XSS, always use safe sinks like `textContent` instead of `innerHTML` when inserting data that should be treated as plain text into the DOM.
