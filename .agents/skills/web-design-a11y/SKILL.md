---
name: web-design-a11y
description: >-
  Professional Web Design & Accessibility (a11y) skill for this Express.js
  blog app. Activate this skill when the user asks to improve UI design,
  fix layout, style components, review visual hierarchy, improve colours,
  typography, spacing, responsiveness, or anything related to accessibility
  (WCAG, ARIA, screen readers, keyboard navigation, colour contrast, focus
  management). Covers Bootstrap 5 UI patterns, CSS best practices, EJS
  template design, and WCAG 2.1 AA compliance.
---

# 🎨 Web Design & Accessibility (a11y) Skill

> Professional UI/UX design + WCAG 2.1 AA compliance for `app3`
> Stack: Bootstrap 5 · Bootstrap Icons · Custom CSS (`public/css/style.css`) · EJS templates

---

## 🗂️ References (read when needed)

- [Design System](./references/design-system.md) — colours, typography, spacing, component patterns
- [A11y Checklist](./references/a11y-checklist.md) — WCAG 2.1 AA rules + per-feature checks
- [Bootstrap 5 Patterns](./references/bootstrap-patterns.md) — ready-to-use accessible Bootstrap components

---

## 🎯 This App's Design Language

| Token | Value | Usage |
|-------|-------|-------|
| Primary green | `#1a7a4a` / Bootstrap `success` | Buttons, logo, active states |
| Danger red | `#ef4444` | Notification badge, error alerts |
| Text primary | `#1a1a2e` | Headings |
| Text muted | `#6c757d` | Secondary text |
| Card bg | `#ffffff` | All cards |
| Border radius | `12px` (cards), `8px` (inputs), `50px` (pills) | Consistent rounding |
| Font | System stack / Bootstrap default | Body text |
| Icon set | Bootstrap Icons (`bi-*`) | All icons — no Font Awesome |

---

## 🔄 Design Workflow (Always Follow This Order)

```
1. Identify the UI component / page to improve
2. Read the existing EJS + CSS for that view
3. Check design system tokens (colours, spacing)
4. Apply changes using Bootstrap 5 utilities first
5. Add custom CSS in style.css only if Bootstrap can't do it
6. Run a11y checks (contrast, ARIA, keyboard, focus)
7. Test at 375px (mobile), 768px (tablet), 1280px (desktop)
8. Verify no Bootstrap class conflicts or !important overuse
```

---

## 🏗️ File Map — Where Design Lives

| File | Purpose |
|------|---------|
| `public/css/style.css` | All custom CSS — only edit here, never inline styles in EJS |
| `views/partials/header.ejs` | Nav bar — logo, search, notification bell, user menu |
| `views/partials/footer.ejs` | Footer |
| `views/auth/login.ejs` | Login form card |
| `views/auth/register.ejs` | Register form card |
| `views/posts/not-author.ejs` | "Become an Author" page |
| `views/posts/create.ejs` | Create post form + congrats modal |
| `views/notifications/index.ejs` | Notifications list page |
| `views/admin/users.ejs` | Admin user management table |

---

## 🎨 Design Principles for This App

### 1. Consistency First
- Use Bootstrap 5 spacing scale: `mb-3`, `p-4`, `gap-2` etc. — do NOT invent arbitrary `margin: 13px`
- Always use the app's established green `#1a7a4a` for primary actions — not `btn-primary` (blue)
- Rounded cards: `border-radius: 12px` via `.card` or utility class `rounded-3`

### 2. Component Patterns
- **Error alerts**: `<div class="flash-msg flash-error">` — inline, inside the card, NOT floating toast
- **Success badges**: `<span class="badge bg-success">` or custom `.badge-pill`
- **Buttons**: `.btn.btn-success` for primary, `.btn.btn-outline-secondary` for secondary
- **Icons**: Always `<i class="bi bi-[name]"></i>` — never use emoji as icons in production UI

### 3. Responsive Rules
- Mobile-first: start styles at 375px, add breakpoints up
- Never use fixed pixel widths on containers — use `col-*`, `w-100`, `max-width`
- Test navigation collapse at `< 992px` (Bootstrap `lg` breakpoint)

### 4. Dark / Light Consistency
- App is **light theme only** — do NOT add dark mode unless asked
- Ensure all text on coloured backgrounds passes contrast check

---

## ♿ Accessibility (a11y) Quick Rules

> Target: **WCAG 2.1 Level AA** — the professional web standard

### Critical (must fix immediately)
1. **Colour contrast** — text on background must be ≥ 4.5:1 (normal text) or ≥ 3:1 (large text/UI)
2. **Keyboard navigation** — every interactive element reachable via Tab key
3. **Focus visible** — focused element must have a clearly visible outline (`outline: none` is BANNED)
4. **Images have alt text** — every `<img>` needs a meaningful `alt=""` or `alt="[description]"`
5. **Form labels** — every `<input>` must have an associated `<label for="">` or `aria-label`
6. **Buttons have text** — icon-only buttons need `aria-label="[action]"`

### Important (fix this sprint)
7. **Heading hierarchy** — use `h1 → h2 → h3` in order, never skip levels
8. **Link text** — no "click here" or "read more" — use descriptive link text
9. **Error identification** — form errors must identify WHICH field has the error
10. **Language attribute** — `<html lang="en">` must be set

### ARIA Rules for This App
```html
<!-- Notification bell -->
<button aria-label="Notifications" aria-haspopup="true" aria-expanded="false">
  <i class="bi bi-bell" aria-hidden="true"></i>
  <span class="notif-badge" aria-live="polite">3</span>
</button>

<!-- Modal -->
<div role="dialog" aria-modal="true" aria-labelledby="modal-title">

<!-- Alert / Toast -->
<div role="alert" aria-live="assertive">

<!-- Nav -->
<nav aria-label="Main navigation">

<!-- Form error -->
<div id="email-error" role="alert">Email already exists</div>
<input aria-describedby="email-error" aria-invalid="true">
```

---

## 🖥️ Responsive Breakpoints (Bootstrap 5)

| Breakpoint | Min Width | Use For |
|-----------|-----------|---------|
| `xs` (default) | 0px | Mobile base styles |
| `sm` | 576px | Small phones landscape |
| `md` | 768px | Tablets |
| `lg` | 992px | Nav collapse point |
| `xl` | 1200px | Desktop |
| `xxl` | 1400px | Wide screens |

---

## 🎨 CSS Writing Rules for `style.css`

```css
/* ✅ GOOD — specific, scoped, documented */
/* Notification badge — red count only, no circle border */
.notif-badge {
  background: #ef4444;
  color: #fff;
  font-size: 0.7rem;
  font-weight: 700;
  padding: 2px 5px;
  border-radius: 10px;
  min-width: 18px;
  text-align: center;
}

/* ❌ BAD — inline style in EJS */
<div style="color: red; margin: 13px">

/* ❌ BAD — overusing !important */
.btn { color: red !important; }

/* ❌ BAD — magic numbers */
.card { margin: 37px; }
```

---

## ✅ Design Review Checklist (Per Component)

Before marking UI work done:

- [ ] Uses Bootstrap 5 utilities where possible
- [ ] Custom CSS in `style.css` only (no inline styles)
- [ ] Colour contrast ≥ 4.5:1 for text
- [ ] All inputs have visible labels
- [ ] Icon-only buttons have `aria-label`
- [ ] Focus ring visible (not `outline: none` without replacement)
- [ ] Works at 375px mobile without horizontal scroll
- [ ] Works at 768px tablet
- [ ] Works at 1280px desktop
- [ ] No broken layouts when content is longer than expected
- [ ] Consistent use of app's green, card radius, spacing scale
- [ ] Heading hierarchy correct (h1 → h2 → h3)

---

## 🛠️ How I (the Agent) Will Handle Design Tasks

When asked to improve UI or fix a11y, I will:

1. **Read** the EJS template and `style.css` for the target component
2. **Identify** design issues: contrast, spacing, alignment, missing ARIA
3. **Apply** Bootstrap 5 utilities first, then minimal custom CSS
4. **Add ARIA** attributes to interactive elements
5. **Verify** responsive layout reasoning
6. **Report** any WCAG violations with severity
7. **Never** add inline styles in EJS — all styles go in `style.css`
8. **Never** use `outline: none` without a custom focus replacement

I will read actual file contents before making any changes — no guessing.
