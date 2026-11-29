# 🅱️ Bootstrap 5 Patterns — Accessible Components

Ready-to-use, accessible Bootstrap 5 snippets tailored for this app.
Always use Bootstrap utilities before writing custom CSS.

---

## 🧭 Navigation Bar (Accessible)

```html
<nav class="navbar navbar-expand-lg" aria-label="Main navigation">
  <div class="container-fluid">

    <!-- Logo -->
    <a class="navbar-brand" href="/" aria-label="Blog - Go to homepage">
      <img src="/images/logo.png" alt="" aria-hidden="true" width="32" height="32">
      Blog
    </a>

    <!-- Mobile toggle -->
    <button
      class="navbar-toggler"
      type="button"
      data-bs-toggle="collapse"
      data-bs-target="#navbarMain"
      aria-controls="navbarMain"
      aria-expanded="false"
      aria-label="Toggle navigation"
    >
      <span class="navbar-toggler-icon"></span>
    </button>

    <div class="collapse navbar-collapse" id="navbarMain">
      <ul class="navbar-nav ms-auto">
        <li class="nav-item">
          <a class="nav-link" href="/" aria-current="page">Home</a>
        </li>
      </ul>
    </div>

  </div>
</nav>
```

---

## 📋 Accessible Form

```html
<form method="POST" action="/register" novalidate>

  <!-- Text input with label + error -->
  <div class="mb-3">
    <label for="username" class="form-label fw-semibold">
      Username
      <span class="text-danger" aria-hidden="true">*</span>
    </label>
    <input
      type="text"
      class="form-control"
      id="username"
      name="username"
      autocomplete="username"
      required
      aria-required="true"
      aria-describedby="username-hint username-error"
    >
    <div id="username-hint" class="form-text">3–20 characters, letters and numbers only.</div>
    <div id="username-error" class="flash-error mt-1 d-none" role="alert"></div>
  </div>

  <!-- Password -->
  <div class="mb-3">
    <label for="password" class="form-label fw-semibold">
      Password
      <span class="text-danger" aria-hidden="true">*</span>
    </label>
    <input
      type="password"
      class="form-control"
      id="password"
      name="password"
      autocomplete="new-password"
      required
      aria-required="true"
    >
  </div>

  <!-- Checkbox -->
  <div class="mb-3 form-check">
    <input
      type="checkbox"
      class="form-check-input"
      id="terms"
      name="terms"
      required
      aria-required="true"
    >
    <label class="form-check-label" for="terms">
      I agree to the <a href="/terms">Terms of Service</a>
    </label>
  </div>

  <!-- Submit -->
  <button type="submit" class="btn btn-success w-100 rounded-pill fw-semibold py-2">
    Create Account
  </button>

</form>
```

---

## 🔔 Notification Dropdown (Accessible)

```html
<!-- Bell button -->
<div class="position-relative d-inline-block">
  <button
    class="btn btn-link p-1 text-dark text-decoration-none"
    id="notifBellBtn"
    type="button"
    aria-label="Notifications"
    aria-haspopup="true"
    aria-expanded="false"
    onclick="toggleNotificationDropdown()"
  >
    <i class="bi bi-bell fs-5" aria-hidden="true"></i>
    <span
      class="notif-badge"
      id="notifBadge"
      aria-live="polite"
      aria-atomic="true"
      style="display:none;"
    ></span>
  </button>

  <!-- Dropdown panel -->
  <div
    class="dropdown-menu dropdown-menu-end shadow"
    id="notifDropdown"
    role="menu"
    aria-label="Notifications"
    style="display:none; min-width: 320px;"
  >
    <div class="px-3 py-2 border-bottom d-flex justify-content-between align-items-center">
      <h6 class="mb-0 fw-semibold">Notifications</h6>
      <span id="notifCount" class="badge bg-secondary"></span>
    </div>
    <div id="notifList" style="max-height: 320px; overflow-y: auto;">
      <!-- items loaded by JS -->
    </div>
  </div>
</div>
```

---

## 💬 Modal (Accessible)

```html
<!-- Trigger -->
<button
  type="button"
  class="btn btn-success"
  id="openModalBtn"
  onclick="openModal()"
>
  Open
</button>

<!-- Modal overlay -->
<div
  id="myModal"
  role="dialog"
  aria-modal="true"
  aria-labelledby="myModalTitle"
  tabindex="-1"
  style="display:none; position:fixed; inset:0; background:rgba(0,0,0,0.5); z-index:9999;"
>
  <div class="card mx-auto mt-5" style="max-width: 480px; border-radius: 16px;">
    <div class="card-body p-4">
      <h2 id="myModalTitle" class="card-title">Modal Title</h2>
      <p>Modal content goes here.</p>
      <button
        type="button"
        class="btn btn-outline-secondary rounded-pill"
        onclick="closeModal()"
        aria-label="Close modal"
      >
        Close
      </button>
    </div>
  </div>
</div>

<script>
function openModal() {
  const modal = document.getElementById('myModal');
  modal.style.display = 'block';
  modal.focus(); // move focus into modal
  // trap focus inside modal
  modal.addEventListener('keydown', trapFocus);
}

function closeModal() {
  const modal = document.getElementById('myModal');
  modal.style.display = 'none';
  modal.removeEventListener('keydown', trapFocus);
  document.getElementById('openModalBtn').focus(); // return focus
}

function trapFocus(e) {
  if (e.key !== 'Tab') return;
  const focusable = document.getElementById('myModal')
    .querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault(); last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault(); first.focus();
  }
}

// Close on Escape
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.getElementById('myModal').style.display !== 'none') {
    closeModal();
  }
});
</script>
```

---

## 🃏 Card with Status Badge

```html
<div class="card border-0 shadow-sm h-100" style="border-radius: 12px;">
  <div class="card-body p-4">

    <!-- Status badge -->
    <span class="badge bg-success bg-opacity-10 text-success border border-success mb-2">
      <i class="bi bi-check-circle me-1" aria-hidden="true"></i>
      Active
    </span>

    <h3 class="card-title h5 fw-bold">Card Title</h3>
    <p class="card-text text-muted small">Supporting description text here.</p>

    <a href="/details" class="btn btn-success btn-sm rounded-pill px-3">
      View Details
      <span class="visually-hidden">for Card Title</span><!-- screen reader context -->
    </a>

  </div>
</div>
```

---

## 📊 Admin Table (Accessible)

```html
<div class="table-responsive">
  <table class="table table-hover align-middle" aria-label="Users list">
    <caption class="visually-hidden">List of all registered users</caption>
    <thead class="table-light">
      <tr>
        <th scope="col">#</th>
        <th scope="col">Avatar</th>
        <th scope="col">User</th>
        <th scope="col">Email</th>
        <th scope="col">Status</th>
        <th scope="col">Writer Access</th>
        <th scope="col">Actions</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>1</td>
        <td>
          <img src="/avatars/user1.jpg" alt="Rupa Kumari's avatar" width="36" height="36"
               class="rounded-circle">
        </td>
        <td class="fw-semibold">Rupa Kumari</td>
        <td>rupa@mail.com</td>
        <td><span class="badge bg-success">Active</span></td>
        <td><span class="badge bg-warning text-dark">⏳ Pending</span></td>
        <td>
          <button
            class="btn btn-sm btn-success rounded-pill me-1"
            aria-label="Approve writer access for Rupa Kumari"
          >
            <i class="bi bi-check-lg" aria-hidden="true"></i> Approve
          </button>
          <button
            class="btn btn-sm btn-danger rounded-pill"
            aria-label="Ban Rupa Kumari"
          >
            <i class="bi bi-ban" aria-hidden="true"></i> Ban
          </button>
        </td>
      </tr>
    </tbody>
  </table>
</div>
```

---

## ⚠️ Alert / Flash Message

```html
<!-- Inline error (auth forms) -->
<div class="flash-msg flash-error" role="alert" aria-live="assertive">
  <i class="bi bi-exclamation-circle me-2" aria-hidden="true"></i>
  Email already exists
</div>

<!-- Success -->
<div class="flash-msg flash-success" role="status" aria-live="polite">
  <i class="bi bi-check-circle me-2" aria-hidden="true"></i>
  Post published successfully!
</div>

<!-- Info box -->
<div class="alert alert-info d-flex align-items-start gap-2" role="note">
  <i class="bi bi-info-circle-fill flex-shrink-0 mt-1" aria-hidden="true"></i>
  <div>
    <strong>Did you know?</strong> You'll be notified via the
    <i class="bi bi-bell" aria-hidden="true"></i> bell icon once approved.
  </div>
</div>
```

---

## 🎯 Focus Styles (style.css)

```css
/* Global accessible focus ring — replaces browser default */
:focus-visible {
  outline: 2px solid #1a7a4a;
  outline-offset: 2px;
  border-radius: 4px;
}

/* Remove outline for mouse users only (not keyboard) */
:focus:not(:focus-visible) {
  outline: none;
}

/* Skip link */
.skip-link {
  position: absolute;
  top: -100%;
  left: 1rem;
  background: #1a7a4a;
  color: #fff;
  padding: 0.5rem 1rem;
  border-radius: 0 0 8px 8px;
  text-decoration: none;
  font-weight: 600;
  z-index: 10000;
  transition: top 0.2s;
}
.skip-link:focus {
  top: 0;
}
```

---

## 🔡 Visually Hidden Utility

Bootstrap's `.visually-hidden` class (screen-reader only text):

```html
<!-- Add context for screen readers without affecting visual layout -->
<a href="/posts/123">
  Read more
  <span class="visually-hidden">about "My Blog Post Title"</span>
</a>

<!-- Or use sr-only equivalent in custom CSS -->
```

```css
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0,0,0,0);
  white-space: nowrap;
  border: 0;
}
```
