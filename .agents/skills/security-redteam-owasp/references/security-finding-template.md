# 🔍 Security Finding Report Template

Use this format for every confirmed vulnerability or red-team finding.

---

## [SEC-XXX] Short Descriptive Title

| Field | Value |
|-------|-------|
| **Severity** | 🔴 Critical / 🟠 High / 🟡 Medium / 🟢 Low / 🔵 Info |
| **OWASP Category** | e.g., `A01:2021 - Broken Access Control` |
| **CWE** | e.g., `CWE-639: Authorization Bypass Through User-Controlled Key` |
| **Location** | `path/to/file.js` (lines `X–Y`) |
| **Status** | Open / Fixed / Verified |

### Summary
> Concise 1–2 sentence description of the vulnerability.

### Vulnerable Code
```js
// Exact snippet observed in the file
```

### Red Team Attack Scenario (PoC)
1. Attacker does...
2. Sends request to...
3. Achieves impact...

### Impact
> What an attacker gains (data exposure, privilege escalation, XSS, etc.).

### Remediation
```js
// Secure replacement code
```
