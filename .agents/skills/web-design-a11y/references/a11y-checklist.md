# ♿ Accessibility (a11y) Checklist — WCAG 2.1 AA

Full compliance checklist for the Express Blog App.
Target standard: **WCAG 2.1 Level AA** (legally required in many countries).

---

## 🔴 Principle 1: Perceivable
*Information must be presentable to users in ways they can perceive.*

### 1.1 — Text Alternatives
| # | Rule | Check | WCAG |
|---|------|-------|------|
| 1 | All `<img>` tags have `alt=""` (decorative) or `alt="[description]"` (informative) | | 1.1.1 A |
| 2 | Avatar images: `alt="[username]'s avatar"` | | 1.1.1 A |
| 3 | Icon-only buttons have `aria-label` | | 1.1.1 A |
| 4 | `<i class="bi bi-*">` icons inside buttons have `aria-hidden="true"` | | 1.1.1 A |
| 5 | Logo image has `alt="Blog Logo"` | | 1.1.1 A |

### 1.3 — Adaptable
| # | Rule | Check | WCAG |
|---|------|-------|------|
| 6 | `<html lang="en">` is set | | 3.1.1 A |
| 7 | Heading hierarchy: h1 → h2 → h3 (never skip levels) | | 1.3.1 A |
| 8 | Tables have `<th scope="col">` headers | | 1.3.1 A |
| 9 | Form inputs linked to labels via `for`/`id` or `aria-label` | | 1.3.1 A |
| 10 | Lists use `<ul>/<ol>/<li>` not fake `<div>` lists | | 1.3.1 A |

### 1.4 — Distinguishable (Colour Contrast)
| # | Rule | Check | WCAG |
|---|------|-------|------|
| 11 | Normal text (< 18px): contrast ratio ≥ **4.5:1** | | 1.4.3 AA |
| 12 | Large text (≥ 18px or 14px bold): contrast ratio ≥ **3:1** | | 1.4.3 AA |
| 13 | UI components (buttons, inputs): contrast ≥ **3:1** vs background | | 1.4.11 AA |
| 14 | Error states not conveyed by colour alone (icon or text too) | | 1.4.1 A |
| 15 | Notification badge red `#ef4444` on white — ✅ passes (5.74:1) | | 1.4.3 AA |
| 16 | Green `#1a7a4a` on white — ✅ passes (6.21:1) | | 1.4.3 AA |
| 17 | Muted text `#6c757d` on white — ⚠️ barely passes (4.57:1) — do not go lighter | | 1.4.3 AA |
| 18 | No text overlaid on images without contrast overlay | | 1.4.3 AA |

---

## 🟠 Principle 2: Operable
*Interface components and navigation must be operable.*

### 2.1 — Keyboard Accessible
| # | Rule | Check | WCAG |
|---|------|-------|------|
| 19 | All interactive elements reachable via Tab | | 2.1.1 A |
| 20 | No keyboard traps (can always Tab out of a component) | | 2.1.2 A |
| 21 | Modals trap focus while open (Tab cycles within modal) | | 2.1.1 A |
| 22 | Modals restore focus to trigger button when closed | | 2.1.1 A |
| 23 | Dropdown menus closable with Escape key | | 2.1.1 A |
| 24 | Form can be submitted with Enter key | | 2.1.1 A |

### 2.4 — Navigable
| # | Rule | Check | WCAG |
|---|------|-------|------|
| 25 | Page has a meaningful `<title>` tag | | 2.4.2 A |
| 26 | Skip navigation link present: `<a href="#main-content">Skip to content</a>` | | 2.4.1 A |
| 27 | Focused element has visible focus ring (never `outline: none` without replacement) | | 2.4.7 AA |
| 28 | Link text is descriptive (no "click here" or "read more") | | 2.4.6 AA |
| 29 | Current page link in nav has `aria-current="page"` | | 2.4.4 A |
| 30 | Breadcrumb has `aria-label="Breadcrumb"` and `aria-current="page"` on last item | | 2.4.8 AAA |

---

## 🟡 Principle 3: Understandable
*Information and operation of UI must be understandable.*

### 3.1 — Readable
| # | Rule | Check | WCAG |
|---|------|-------|------|
| 31 | `<html lang="en">` set | | 3.1.1 A |
| 32 | Unusual words or abbreviations are explained | | 3.1.3 AAA |

### 3.2 — Predictable
| # | Rule | Check | WCAG |
|---|------|-------|------|
| 33 | Selecting an option (dropdown) doesn't auto-submit form | | 3.2.2 A |
| 34 | Navigation is in same position across pages | | 3.2.3 AA |
| 35 | Components with same function have same label across pages | | 3.2.4 AA |

### 3.3 — Input Assistance
| # | Rule | Check | WCAG |
|---|------|-------|------|
| 36 | Required fields marked with `aria-required="true"` and visual indicator | | 3.3.2 A |
| 37 | Error messages identify WHICH field has the error | | 3.3.1 A |
| 38 | Error message associated with field via `aria-describedby` | | 3.3.1 A |
| 39 | Error messages suggest how to fix the error | | 3.3.3 AA |
| 40 | No data loss on form submission error (fields pre-filled) | | 3.3.4 AA |

---

## 🟢 Principle 4: Robust
*Content must be robust enough to be interpreted by assistive technologies.*

| # | Rule | Check | WCAG |
|---|------|-------|------|
| 41 | Valid HTML (no duplicate IDs, correct nesting) | | 4.1.1 A |
| 42 | ARIA roles used correctly (no misuse of `role="button"` on divs if `<button>` is available) | | 4.1.2 A |
| 43 | Live regions (`aria-live`) used for dynamic content (badge count, toast messages) | | 4.1.3 AA |
| 44 | Status messages (success/error after action) announced without focus change | | 4.1.3 AA |

---

## 📋 Per-Page A11y Checklist

### Register / Login Pages
- [ ] `<html lang="en">` ✓
- [ ] Form `<label>` linked to every `<input>` via `for`/`id`
- [ ] Required fields have `aria-required="true"`
- [ ] Error div has `role="alert"` and `aria-describedby` on errored input
- [ ] Submit button: descriptive text ("Create Account" not "Submit")
- [ ] Password input: `autocomplete="current-password"` or `"new-password"`
- [ ] Focus ring visible on all inputs and buttons

### Notification Bell
- [ ] `<button aria-label="Notifications">`
- [ ] `aria-expanded="true/false"` toggled on open/close
- [ ] Badge count has `aria-live="polite"` to announce updates
- [ ] Dropdown items are `<a>` or `<button>` (focusable)
- [ ] Dropdown closable with Escape key
- [ ] Focus returns to bell button when dropdown closed

### Modals (Congrats Modal, etc.)
- [ ] `role="dialog"` and `aria-modal="true"`
- [ ] `aria-labelledby` pointing to modal title `id`
- [ ] Focus trapped inside modal while open (Tab cycles within)
- [ ] Escape key closes modal
- [ ] Focus returns to trigger element on close

### Admin Table
- [ ] `<table>` with `<caption>` or `aria-label`
- [ ] `<th scope="col">` for column headers
- [ ] Action buttons inside table have aria-labels that include the user: `aria-label="Approve writer access for Rupa Kumari"`

### Navigation
- [ ] `<nav aria-label="Main navigation">`
- [ ] Active link: `aria-current="page"`
- [ ] Mobile hamburger: `aria-label="Toggle navigation"` and `aria-expanded`

---

## 🛠️ Common Fixes Quick Reference

| Issue | Bad | Good |
|-------|-----|------|
| Icon button no label | `<button><i class="bi bi-trash"></i></button>` | `<button aria-label="Delete"><i class="bi bi-trash" aria-hidden="true"></i></button>` |
| Input no label | `<input placeholder="Email">` | `<label for="email">Email</label><input id="email">` |
| Outline removed | `button:focus { outline: none; }` | `button:focus-visible { outline: 2px solid #1a7a4a; outline-offset: 2px; }` |
| Error not linked | `<div>Error msg</div>` | `<div id="err" role="alert">Error</div><input aria-describedby="err">` |
| Div as button | `<div onclick="...">Click</div>` | `<button onclick="...">Click</button>` |
| Image no alt | `<img src="...">` | `<img src="..." alt="User avatar">` |
| Low contrast | `color: #aaa` on white | `color: #6c757d` on white (min passing muted) |
