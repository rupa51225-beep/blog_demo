/**
 * Global Post Interaction Bar JS
 * Handles Claps, Comments, Reposts, Bookmarks, Audio Listen, Share & More Options
 */

// Premium Toast notification helper
function dismissActionToast() {
  const wrapper = document.getElementById('globalActionToast');
  if (!wrapper) return;
  clearTimeout(window.__actionToastTimer);
  wrapper.classList.remove('toast-visible');
  wrapper.classList.add('toast-leaving');
  setTimeout(() => {
    if (wrapper.parentNode) {
      wrapper.style.display = 'none';
      wrapper.classList.remove('toast-leaving');
    }
  }, 300);
}

function showActionToast(message, type, duration) {
  if (!message) return;
  duration = duration || 3400;

  let wrapper = document.getElementById('globalActionToast');
  if (!wrapper) {
    wrapper = document.createElement('div');
    wrapper.id = 'globalActionToast';
    wrapper.className = 'global-action-toast-wrapper';
    document.body.appendChild(wrapper);
  }

  // Auto-detect type if not explicitly supplied
  const lowerMsg = String(message).toLowerCase();
  if (!type) {
    if (message.includes('☕') || lowerMsg.includes('coffee') || lowerMsg.includes('tip') || lowerMsg.includes('award')) {
      type = 'coffee';
    } else if (lowerMsg.includes('audio') || lowerMsg.includes('narration') || lowerMsg.includes('playing')) {
      type = 'audio';
    } else if (lowerMsg.includes('error') || lowerMsg.includes('failed') || lowerMsg.includes('could not')) {
      type = 'error';
    } else if (lowerMsg.includes('removed') || lowerMsg.includes('stopped') || lowerMsg.includes('cleared') || lowerMsg.includes('reported')) {
      type = 'info';
    } else {
      type = 'success';
    }
  }

  // Strip leading emojis from text so we don't display redundant stacked icons
  let cleanMsg = String(message).replace(/^[\s☕🎉✨❤️🏆💎✔✓]+/u, '').trim();

  // Split into title & description if a punctuation break exists
  let title = cleanMsg;
  let desc = '';
  const match = cleanMsg.match(/^(.+?[!.?])\s+(.+)$/);
  if (match) {
    title = match[1];
    desc = match[2];
  }

  // Icon badge markup based on type
  let iconMarkup = '';
  if (type === 'coffee') {
    iconMarkup = '<span style="font-size: 1.05rem; display: inline-flex; align-items: center; justify-content: center;">☕</span>';
  } else if (type === 'audio') {
    iconMarkup = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
        <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
        <path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>
      </svg>
    `;
  } else if (type === 'error') {
    iconMarkup = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="10"></circle>
        <line x1="12" y1="8" x2="12" y2="12"></line>
        <line x1="12" y1="16" x2="12.01" y2="16"></line>
      </svg>
    `;
  } else if (type === 'info') {
    iconMarkup = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="10"></circle>
        <line x1="12" y1="16" x2="12" y2="12"></line>
        <line x1="12" y1="8" x2="12.01" y2="8"></line>
      </svg>
    `;
  } else {
    // Default success
    iconMarkup = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
    `;
  }

  // Render Pill HTML with interactive elements and micro progress bar
  wrapper.style.display = 'flex';
  wrapper.innerHTML = `
    <div class="action-toast-pill toast-${type}" role="status" aria-live="polite">
      <div class="action-toast-icon-badge">
        ${iconMarkup}
      </div>
      <div class="action-toast-content">
        <span class="action-toast-title">${title}</span>
        ${desc ? `<span class="action-toast-desc">${desc}</span>` : ''}
      </div>
      <button type="button" class="action-toast-close" onclick="dismissActionToast()" title="Dismiss notification" aria-label="Close">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
      <div class="action-toast-progress">
        <div class="action-toast-progress-bar" style="animation-duration: ${duration}ms;"></div>
      </div>
    </div>
  `;

  // Trigger entrance transition
  requestAnimationFrame(() => {
    wrapper.classList.remove('toast-leaving');
    wrapper.classList.add('toast-visible');
  });

  // Handle timer & pause on hover
  clearTimeout(window.__actionToastTimer);
  const pill = wrapper.querySelector('.action-toast-pill');
  const progressBar = wrapper.querySelector('.action-toast-progress-bar');

  let remaining = duration;
  let startTime = Date.now();

  const startTimer = (ms) => {
    clearTimeout(window.__actionToastTimer);
    startTime = Date.now();
    remaining = ms;
    window.__actionToastTimer = setTimeout(() => {
      dismissActionToast();
    }, ms);
  };

  if (pill) {
    pill.onmouseenter = () => {
      clearTimeout(window.__actionToastTimer);
      remaining -= (Date.now() - startTime);
      if (progressBar) progressBar.style.animationPlayState = 'paused';
    };
    pill.onmouseleave = () => {
      if (progressBar) progressBar.style.animationPlayState = 'running';
      startTimer(Math.max(remaining, 1400));
    };
  }

  startTimer(duration);
}


// Floating Clap Bubble
function showGlobalClapBubble(targetEl, countText) {
  if (!targetEl) return;
  const bubble = document.createElement('div');
  bubble.className = 'global-clap-bubble';
  bubble.textContent = countText || '+1';
  targetEl.style.position = 'relative';
  targetEl.appendChild(bubble);
  setTimeout(() => { bubble.remove(); }, 800);
}

// Global Clap Handler
async function handleGlobalClap(postId, btn) {
  if (!postId) return;
  
  // Visual click effect
  if (btn) {
    btn.style.transform = 'scale(1.25)';
    setTimeout(() => { btn.style.transform = ''; }, 160);
  }

  try {
    const res = await fetch(`/posts/${postId}/reactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ type: 'LIKE' })
    });

    if (res.status === 401) {
      window.location.href = '/auth/login';
      return;
    }

    const data = await res.json();
    if (data.success) {
      showGlobalClapBubble(btn, `+${data.userClapCount || 1}`);
      const newClapCount = (data.reactionCounts && typeof data.reactionCounts.LIKE !== 'undefined')
        ? data.reactionCounts.LIKE
        : (data.userClapCount || 1);

      // Update ALL clap buttons and counters for this post everywhere on the page
      document.querySelectorAll(`[data-post-id="${postId}"] .post-clap-btn`).forEach(b => {
        const countEl = b.querySelector('.clap-count-num');
        if (countEl) countEl.textContent = newClapCount;
        b.classList.add('active-clap');
      });

      const sidebarClapEl = document.getElementById(`sidebar-clap-count-${postId}`);
      if (sidebarClapEl) sidebarClapEl.textContent = newClapCount;
    }
  } catch (err) {
    console.error('Error clapping:', err);
  }
}

// Global Repost Handler (quick toggle, no note)
async function handleGlobalRepost(postId, btn, note) {
  if (!postId) return;

  // Close any open repost dropdown
  const menu = document.getElementById(`repostMenu-${postId}`);
  if (menu) menu.style.display = 'none';

  try {
    const res = await fetch(`/posts/${postId}/reactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ type: 'REPOST', note: note || null })
    });

    if (res.status === 401) {
      window.location.href = '/auth/login';
      return;
    }

    const data = await res.json();
    if (data.success) {
      const newRepostCount = (data.reactionCounts && typeof data.reactionCounts.REPOST !== 'undefined')
        ? data.reactionCounts.REPOST
        : 0;
      const isRepostActive = !!(data.userReactions && data.userReactions.REPOST);

      // Close all repost dropdowns for this post
      document.querySelectorAll(`[id="repostMenu-${postId}"]`).forEach(m => m.style.display = 'none');

      // Update ALL repost buttons and counters for this post everywhere on the page
      document.querySelectorAll(`[data-post-id="${postId}"] .post-repost-btn`).forEach(rBtn => {
        const countEl = rBtn.querySelector('.repost-count-num');
        if (countEl) countEl.textContent = newRepostCount;

        if (isRepostActive) {
          rBtn.classList.add('active-repost');
        } else {
          rBtn.classList.remove('active-repost');
        }
      });

      if (isRepostActive) {
        showActionToast(note ? 'Reposted with note to your profile!' : 'Reposted to your profile!');
      } else {
        showActionToast('Repost removed');
      }
    }
  } catch (err) {
    console.error('Error toggling repost:', err);
  }
}

// Global Bookmark Handler
async function handleGlobalBookmark(postId, btn) {
  if (!postId) return;

  try {
    const res = await fetch(`/posts/${postId}/bookmark`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }
    });

    if (res.status === 401) {
      window.location.href = '/auth/login';
      return;
    }

    const data = await res.json();
    if (data.success) {
      // Update ALL bookmark buttons for this post everywhere on the page
      document.querySelectorAll(`[data-post-id="${postId}"] .post-icon-only[onclick*="handleGlobalBookmark"]`).forEach(b => {
        const svg = b.querySelector('svg');
        if (data.isBookmarked) {
          b.classList.add('active-bookmark');
          b.title = 'Remove from bookmarks';
          if (svg) svg.setAttribute('fill', 'currentColor');
        } else {
          b.classList.remove('active-bookmark');
          b.title = 'Save bookmark';
          if (svg) svg.setAttribute('fill', 'none');
        }
      });

      if (data.isBookmarked) {
        showActionToast('Saved to reading list');
      } else {
        showActionToast('Removed from reading list');
      }
    }
  } catch (err) {
    console.error('Error toggling bookmark:', err);
  }
}

// Audio Listen (TTS)
let currentSpeechUtterance = null;
let currentListenBtn = null;

function handleGlobalListen(postId, postTitle, btn) {
  if (!('speechSynthesis' in window)) {
    showActionToast('Audio playback not supported in this browser.');
    return;
  }

  if (window.speechSynthesis.speaking) {
    window.speechSynthesis.cancel();
    if (currentListenBtn) {
      currentListenBtn.classList.remove('active-listening');
      currentListenBtn.title = 'Listen to story';
    }
    if (currentListenBtn === btn) {
      currentListenBtn = null;
      showActionToast('Audio stopped');
      return;
    }
  }

  // Get full post content text (strip HTML tags)
  let textToRead = '';
  const contentEl = document.getElementById('post-full-content')
    || document.querySelector('.sm-article-main-body');
  if (contentEl) {
    textToRead = contentEl.innerText || contentEl.textContent || '';
    textToRead = textToRead.trim();
  }
  // Prepend title, fallback to title-only if no content found
  const titleText = postTitle || '';
  if (textToRead) {
    textToRead = titleText ? (titleText + '. ' + textToRead) : textToRead;
  } else {
    textToRead = titleText || 'Reading story';
  }

  const utterance = new SpeechSynthesisUtterance(textToRead);
  utterance.rate = 1.0;
  utterance.pitch = 1.0;

  utterance.onstart = () => {
    if (btn) {
      btn.classList.add('active-listening');
      btn.title = 'Stop listening';
    }
    currentListenBtn = btn;
    showActionToast('Playing audio narration...');
  };

  utterance.onend = () => {
    if (btn) {
      btn.classList.remove('active-listening');
      btn.title = 'Listen to story';
    }
    currentListenBtn = null;
  };

  utterance.onerror = () => {
    if (btn) btn.classList.remove('active-listening');
    currentListenBtn = null;
  };

  window.speechSynthesis.speak(utterance);
}

// ── Custom In-App Share Modal ──
function ensureShareModal() {
  let modal = document.getElementById('globalAppShareModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'globalAppShareModal';
    modal.style.cssText = `
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.6);
      backdrop-filter: blur(4px);
      z-index: 99999;
      align-items: center;
      justify-content: center;
      padding: 16px;
    `;
    modal.innerHTML = `
      <div style="background: #ffffff; width: 100%; max-width: 460px; border-radius: 16px; box-shadow: 0 24px 48px rgba(0,0,0,0.2); overflow: hidden;">
        <div style="display: flex; align-items: center; justify-content: space-between; padding: 18px 22px; border-bottom: 1px solid #eef2f6;">
          <h3 style="margin: 0; font-size: 1.05rem; font-weight: 800; color: #0f172a; display: flex; align-items: center; gap: 8px;">
            <i class="bi bi-share-fill" style="color: #16a34a;"></i> Share Story
          </h3>
          <button type="button" onclick="closeAppShareModal()" style="background: none; border: none; font-size: 1.4rem; color: #94a3b8; cursor: pointer; line-height: 1; padding: 0 4px;">&times;</button>
        </div>
        <div style="padding: 22px;">
          <div style="background: #f8fafc; border-radius: 10px; padding: 12px 14px; border-left: 3.5px solid #16a34a; margin-bottom: 18px;">
            <p id="appShareModalTitle" style="margin: 0; font-size: 0.92rem; font-weight: 700; color: #0f172a; line-height: 1.4;"></p>
          </div>
          
          <label style="display: block; font-size: 0.76rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; margin-bottom: 8px;">Copy Link</label>
          <div style="display: flex; gap: 8px; margin-bottom: 20px;">
            <input type="text" id="appShareModalLinkInput" readonly style="flex: 1; padding: 9px 12px; font-size: 0.85rem; border: 1.5px solid #e2e8f0; border-radius: 8px; background: #f8fafc; color: #334155; outline: none; font-family: inherit;" />
            <button type="button" id="appShareModalCopyBtn" onclick="copyShareModalLink()" style="background: #16a34a; color: #fff; border: none; padding: 9px 18px; border-radius: 8px; font-weight: 700; font-size: 0.85rem; cursor: pointer; display: flex; align-items: center; gap: 6px; white-space: nowrap; transition: background 0.15s;">
              <i class="bi bi-link-45deg"></i> Copy
            </button>
          </div>

          <label style="display: block; font-size: 0.76rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; margin-bottom: 10px;">Share to Social Media</label>
          <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px;">
            <a id="shareBtnTwitter" target="_blank" rel="noopener" style="display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 6px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; text-decoration: none; color: #0f172a; font-size: 0.75rem; font-weight: 700; transition: all 0.15s;" onmouseover="this.style.background='#f0fdf4'; this.style.borderColor='#bbf7d0';" onmouseout="this.style.background='#f8fafc'; this.style.borderColor='#e2e8f0';">
              <i class="bi bi-twitter-x" style="font-size: 1.25rem;"></i> X (Twitter)
            </a>
            <a id="shareBtnFacebook" target="_blank" rel="noopener" style="display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 6px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; text-decoration: none; color: #1877f2; font-size: 0.75rem; font-weight: 700; transition: all 0.15s;" onmouseover="this.style.background='#f0fdf4'; this.style.borderColor='#bbf7d0';" onmouseout="this.style.background='#f8fafc'; this.style.borderColor='#e2e8f0';">
              <i class="bi bi-facebook" style="font-size: 1.25rem;"></i> Facebook
            </a>
            <a id="shareBtnLinkedIn" target="_blank" rel="noopener" style="display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 6px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; text-decoration: none; color: #0a66c2; font-size: 0.75rem; font-weight: 700; transition: all 0.15s;" onmouseover="this.style.background='#f0fdf4'; this.style.borderColor='#bbf7d0';" onmouseout="this.style.background='#f8fafc'; this.style.borderColor='#e2e8f0';">
              <i class="bi bi-linkedin" style="font-size: 1.25rem;"></i> LinkedIn
            </a>
            <a id="shareBtnWhatsApp" target="_blank" rel="noopener" style="display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 6px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; text-decoration: none; color: #25d366; font-size: 0.75rem; font-weight: 700; transition: all 0.15s;" onmouseover="this.style.background='#f0fdf4'; this.style.borderColor='#bbf7d0';" onmouseout="this.style.background='#f8fafc'; this.style.borderColor='#e2e8f0';">
              <i class="bi bi-whatsapp" style="font-size: 1.25rem;"></i> WhatsApp
            </a>
          </div>
        </div>
      </div>
    `;
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeAppShareModal();
    });
    document.body.appendChild(modal);
  }
  return modal;
}

// Global Share Handler (Custom In-App Modal)
function handleGlobalShare(postId, title, event) {
  if (event) event.stopPropagation();
  const url = window.location.origin + '/posts/' + postId;
  const postTitle = title || 'Check out this story';

  const modal = ensureShareModal();
  document.getElementById('appShareModalTitle').innerText = postTitle;
  document.getElementById('appShareModalLinkInput').value = url;

  // Set Social Links
  document.getElementById('shareBtnTwitter').href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(postTitle)}&url=${encodeURIComponent(url)}`;
  document.getElementById('shareBtnFacebook').href = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
  document.getElementById('shareBtnLinkedIn').href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
  document.getElementById('shareBtnWhatsApp').href = `https://api.whatsapp.com/send?text=${encodeURIComponent(postTitle + ' ' + url)}`;

  const copyBtn = document.getElementById('appShareModalCopyBtn');
  copyBtn.innerHTML = '<i class="bi bi-link-45deg"></i> Copy';
  copyBtn.style.background = '#16a34a';

  modal.style.display = 'flex';
}

function closeAppShareModal() {
  const modal = document.getElementById('globalAppShareModal');
  if (modal) modal.style.display = 'none';
}

function copyShareModalLink() {
  const input = document.getElementById('appShareModalLinkInput');
  const btn = document.getElementById('appShareModalCopyBtn');
  if (input) {
    navigator.clipboard.writeText(input.value).then(() => {
      btn.innerHTML = '<i class="bi bi-check-lg"></i> Copied!';
      btn.style.background = '#15803d';
      showActionToast('Link copied to clipboard!');
      setTimeout(() => {
        btn.innerHTML = '<i class="bi bi-link-45deg"></i> Copy';
        btn.style.background = '#16a34a';
      }, 2500);
    }).catch(() => {
      input.select();
      document.execCommand('copy');
      btn.innerHTML = '<i class="bi bi-check-lg"></i> Copied!';
    });
  }
}

// More Options Dropdown Toggle
function toggleGlobalMoreMenu(postId, event) {
  if (event) event.stopPropagation();
  
  // Close any already open menus
  document.querySelectorAll('.global-more-dropdown').forEach(el => {
    if (el.id !== `moreMenu-${postId}`) {
      el.style.display = 'none';
    }
  });
  // Also close repost menus
  document.querySelectorAll('[id^="repostMenu-"]').forEach(el => el.style.display = 'none');

  const menu = document.getElementById(`moreMenu-${postId}`);
  if (menu) {
    menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
  }
}

// Repost Dropdown Toggle
function toggleGlobalRepostMenu(postId, event) {
  if (event) event.stopPropagation();

  // Close all other dropdowns
  document.querySelectorAll('.global-more-dropdown').forEach(el => el.style.display = 'none');
  document.querySelectorAll('[id^="repostMenu-"]').forEach(el => {
    if (el.id !== `repostMenu-${postId}`) el.style.display = 'none';
  });

  const menu = document.getElementById(`repostMenu-${postId}`);
  if (menu) {
    menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
  }
}

// Global Repost Note Modal
function openGlobalRepostNoteModal(postId) {
  // Close the dropdown
  const menu = document.getElementById(`repostMenu-${postId}`);
  if (menu) menu.style.display = 'none';

  // Ensure modal exists
  let modal = document.getElementById('globalRepostNoteModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'globalRepostNoteModal';
    modal.style.cssText = `
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.55);
      backdrop-filter: blur(4px);
      z-index: 99999;
      align-items: center;
      justify-content: center;
      padding: 16px;
    `;
    modal.innerHTML = `
      <div style="background:#fff; width:100%; max-width:420px; border-radius:16px; box-shadow:0 24px 48px rgba(0,0,0,0.2); overflow:hidden;">
        <div style="display:flex; align-items:center; justify-content:space-between; padding:18px 22px; border-bottom:1px solid #eef2f6;">
          <h3 id="globalRepostModalTitle" style="margin:0; font-size:1rem; font-weight:800; color:#0f172a;">Repost with a note</h3>
          <button type="button" onclick="closeGlobalRepostNoteModal()" style="background:none; border:none; font-size:1.4rem; color:#94a3b8; cursor:pointer; line-height:1;">&#x00D7;</button>
        </div>
        <div style="padding:20px 22px;">
          <textarea id="globalRepostNoteInput" placeholder="What are your thoughts on this story?" rows="3"
            style="width:100%; border:1.5px solid #e2e8f0; border-radius:10px; padding:10px 13px; font-family:inherit; font-size:0.9rem; resize:vertical; outline:none; box-sizing:border-box;"></textarea>
          <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
            <button type="button" onclick="closeGlobalRepostNoteModal()" style="background:transparent; border:1px solid #e2e8f0; border-radius:50px; padding:7px 18px; font-size:0.85rem; font-weight:600; cursor:pointer; color:#64748b;">Cancel</button>
            <button type="button" id="globalRepostNoteSubmitBtn" onclick="submitGlobalRepostWithNote()" style="background:#16a34a; color:#fff; border:none; border-radius:50px; padding:7px 22px; font-size:0.85rem; font-weight:700; cursor:pointer;">Repost</button>
          </div>
        </div>
      </div>
    `;
    modal.addEventListener('click', (e) => { if (e.target === modal) closeGlobalRepostNoteModal(); });
    document.body.appendChild(modal);
  }

  modal.dataset.postId = postId;
  modal.style.display = 'flex';
  const input = document.getElementById('globalRepostNoteInput');
  if (input) { input.value = ''; input.focus(); }
}

function closeGlobalRepostNoteModal() {
  const modal = document.getElementById('globalRepostNoteModal');
  if (modal) modal.style.display = 'none';
}

async function submitGlobalRepostWithNote() {
  const modal = document.getElementById('globalRepostNoteModal');
  const postId = modal ? modal.dataset.postId : null;
  if (!postId) return;

  const noteInput = document.getElementById('globalRepostNoteInput');
  const note = noteInput ? noteInput.value.trim() : '';

  const submitBtn = document.getElementById('globalRepostNoteSubmitBtn');
  if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Reposting...'; }

  await handleGlobalRepost(postId, null, note);
  closeGlobalRepostNoteModal();

  if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Repost'; }
}

// Close menus on clicking outside
document.addEventListener('click', () => {
  document.querySelectorAll('.global-more-dropdown').forEach(el => {
    el.style.display = 'none';
  });
  document.querySelectorAll('[id^="repostMenu-"]').forEach(el => {
    el.style.display = 'none';
  });
});

// ─────────────────────────────────────────────────────────────
// GLOBAL BUY ME A COFFEE & KBZPAY QR MODAL
// ─────────────────────────────────────────────────────────────
let globalSelectedCoffeeAmount = 1;
let globalSelectedCoffeeMmk = null;
let globalSelectedAwardType = null;

async function openGlobalCoffeeModal(postId, event) {
  if (event) {
    event.stopPropagation();
    event.preventDefault();
  }

  const pageModal = document.getElementById('coffeeModal');

  // Must be logged in to buy a coffee -> redirect to login page and return to #coffee after login
  if (!window.__isUserLoggedIn) {
    const targetUrl = (!pageModal && postId)
      ? `/posts/${postId}#coffee`
      : (window.location.pathname + window.location.search + '#coffee');
    window.location.href = '/auth/login?returnTo=' + encodeURIComponent(targetUrl);
    return;
  }

  // If a coffee modal exists on this page (e.g. show.ejs or profile.ejs), open it directly!
  if (pageModal) {
    if (postId) {
      window.__currentCoffeeTargetPostId = postId;
    }
    const formView = document.getElementById('coffeeModalFormView');
    const thankYouView = document.getElementById('coffeeModalThankYouView');
    if (formView) formView.style.display = '';
    if (thankYouView) thankYouView.style.display = 'none';

    if (typeof goToCoffeeStep === 'function') goToCoffeeStep(1);

    pageModal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    return;
  }

  // Navigate to the article's payment verification section if on another page
  if (postId) {
    window.location.href = `/posts/${postId}#coffee`;
    return;
  }
  let modal = document.getElementById('globalUniversalCoffeeModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'globalUniversalCoffeeModal';
    modal.style.cssText = `
      display: none;
      position: fixed;
      inset: 0;
      z-index: 99999;
      align-items: center;
      justify-content: center;
    `;
    modal.innerHTML = `
      <div id="globalUniversalCoffeeBackdrop" style="position: absolute; inset: 0; background: rgba(15, 23, 42, 0.65); backdrop-filter: blur(5px);"></div>
      <div id="globalUniversalCoffeeBox" style="position: relative; background: #ffffff; border-radius: 24px; width: 92%; max-width: 520px; max-height: 90vh; overflow-y: auto; padding: 28px 26px; box-shadow: 0 25px 60px rgba(0, 0, 0, 0.35); z-index: 2; border: 1px solid rgba(255, 255, 255, 0.2); box-sizing: border-box;">
        <div id="globalCoffeeModalBody">
          <div style="text-align:center; padding: 40px 20px;">
            <div class="spinner-border" role="status" style="color: #d97706; width: 2.5rem; height: 2.5rem;"></div>
            <p style="margin-top: 14px; font-weight: 700; color: #475569;">Loading author tip jar & KBZPay QR...</p>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('globalUniversalCoffeeBackdrop').addEventListener('click', closeGlobalUniversalCoffeeModal);
  }

  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
  modal.dataset.postId = postId;

  // Show loading spinner while fetching author & QR details
  const bodyEl = document.getElementById('globalCoffeeModalBody');
  bodyEl.innerHTML = `
    <div style="text-align:center; padding: 40px 20px;">
      <div class="spinner-border" role="status" style="color: #d97706; width: 2.5rem; height: 2.5rem;"></div>
      <p style="margin-top: 14px; font-weight: 700; color: #475569;">Loading author tip jar & KBZPay QR...</p>
    </div>
  `;

  try {
    const res = await fetch(`/posts/${postId}/tip-info`);
    const data = await res.json();
    if (!data.success || !data.post) {
      bodyEl.innerHTML = `
        <div style="text-align:center; padding: 30px;">
          <p style="color:#dc2626; font-weight:700;">Could not load author details.</p>
          <button type="button" onclick="closeGlobalUniversalCoffeeModal()" style="border: 1px solid #cbd5e1; background: #fff; padding: 8px 20px; border-radius: 50px; font-weight: 700; cursor: pointer;">Close</button>
        </div>
      `;
      return;
    }

    const post = data.post;
    const author = post.author || {};
    const hasKbz = !!author.kbzQrUrl;

    modal.__currentPost = post;
    modal.__currentAuthor = author;

    globalSelectedCoffeeAmount = 1;
    globalSelectedCoffeeMmk = null;
    globalSelectedAwardType = null;

    bodyEl.innerHTML = `
      <!-- Modal Header -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
        <div style="display: flex; align-items: center; gap: 10px;">
          <div style="width: 38px; height: 38px; border-radius: 12px; background: linear-gradient(135deg, #f59e0b, #d97706); color: #fff; display: flex; align-items: center; justify-content: center; font-size: 1.25rem;">
            ☕
          </div>
          <div>
            <h3 style="margin: 0; font-size: 1.2rem; font-weight: 800; color: #0f172a;">Buy ${author.username || 'Author'} a Coffee</h3>
            <p style="margin: 0; font-size: 0.78rem; color: #64748b;">Reward great content and show your gratitude</p>
          </div>
        </div>
        <button type="button" onclick="closeGlobalUniversalCoffeeModal()" style="background: #f1f5f9; border: none; width: 32px; height: 32px; border-radius: 50%; font-size: 1.2rem; cursor: pointer; color: #64748b; display: flex; align-items: center; justify-content: center; line-height: 1;">&times;</button>
      </div>

      <!-- Story Title Line -->
      <div style="background: #fffbeb; border: 1px solid #fde68a; border-radius: 10px; padding: 8px 12px; margin-bottom: 16px; font-size: 0.82rem; color: #92400e;">
        <strong>Story:</strong> ${post.title}
      </div>

      <!-- Author Card & Payment Section (KPay, WavePay, AYA Pay) -->
      <div style="background: linear-gradient(145deg, #f8fafc, #f1f5f9); border: 1px solid #e2e8f0; border-radius: 18px; padding: 18px; margin-bottom: 20px;">
        ${author.acceptCoffee === false ? `
          <div style="text-align: center; padding: 14px 6px;">
            <p style="margin: 0; font-size: 0.92rem; font-weight: 700; color: #64748b;">${author.username || 'The author'} is not currently accepting coffee or tips.</p>
          </div>
        ` : `
          ${hasKbz ? `
            <div style="text-align: center; margin-bottom: 14px;">
              <span style="font-size: 0.72rem; font-weight: 800; background: #dcfce7; color: #15803d; padding: 3px 10px; border-radius: 50px; text-transform: uppercase; letter-spacing: 0.05em;">
                <i class="bi bi-qr-code-scan"></i> Scan with KBZPay
              </span>
              
              <div style="margin: 10px auto; width: 160px; height: 160px; background: #ffffff; border: 2.5px solid #16a34a; border-radius: 14px; padding: 6px; box-shadow: 0 6px 20px rgba(22, 163, 74, 0.16); display: flex; align-items: center; justify-content: center;">
                <img src="${author.kbzQrUrl}" alt="KBZPay QR" style="width: 100%; height: 100%; object-fit: contain; border-radius: 10px;" />
              </div>

              <div style="display: flex; justify-content: center; gap: 8px; margin-bottom: 8px;">
                <a href="${author.kbzQrUrl}" download="KBZPay-QR-${author.username || 'author'}.png" style="font-size: 0.76rem; font-weight: 700; background: #fff; border: 1px solid #cbd5e1; color: #334155; padding: 4px 12px; border-radius: 50px; text-decoration: none; display: inline-flex; align-items: center; gap: 4px;">
                  <i class="bi bi-download"></i> Save QR
                </a>
                ${author.kbzPhone ? `
                  <button type="button" onclick="copyKbzPhoneGlobal('${author.kbzPhone}', this)" style="font-size: 0.76rem; font-weight: 700; background: #fff; border: 1px solid #cbd5e1; color: #334155; padding: 4px 12px; border-radius: 50px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;">
                    <i class="bi bi-clipboard"></i> Copy Phone
                  </button>
                ` : ''}
              </div>
            </div>
          ` : ''}

          ${(() => {
            let otherPayList = [];
            try {
              if (author.otherPayments) {
                const p = typeof author.otherPayments === 'string' ? JSON.parse(author.otherPayments) : author.otherPayments;
                if (Array.isArray(p)) otherPayList = p;
              }
            } catch (e) {}
            return (author.kbzPhone || author.wavePhone || author.ayaPhone || otherPayList.length > 0) ? `
            <div style="margin-bottom: 6px;">
              <div style="font-size: 0.72rem; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px; display: flex; align-items: center; gap: 5px;">
                <i class="bi bi-wallet2"></i> Choose a payment method:
              </div>
              <div style="display: flex; flex-direction: column; gap: 9px;">
                ${author.kbzPhone ? `
                  <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 10px 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px; box-shadow: 0 1px 3px rgba(15,23,42,0.03); transition: border-color 0.15s, box-shadow 0.15s;">
                    <div style="display: flex; align-items: center; gap: 11px; min-width: 0; flex: 1;">
                      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" style="border-radius: 9px; flex-shrink: 0; box-shadow: 0 2px 5px rgba(0,75,155,0.18);">
                        <rect width="36" height="36" rx="8" fill="#004B9B"/>
                        <path d="M10 9h4.5v7.2l5-7.2h5.5l-6.2 8.2L25 27h-5.5l-5-8v8H10V9z" fill="#FFFFFF"/>
                        <circle cx="26" cy="10.5" r="2.8" fill="#00A859"/>
                      </svg>
                      <div style="min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 1px;">
                        <div style="display: flex; align-items: center; gap: 6px; flex-wrap: nowrap; overflow: hidden;">
                          <span style="font-size: 0.84rem; font-weight: 800; color: #0f172a; white-space: nowrap;">KBZPay</span>
                          ${author.kbzAccountName ? `
                            <span style="font-size: 0.72rem; font-weight: 600; color: #475569; background: #f1f5f9; border: 1px solid #e2e8f0; padding: 1px 7px; border-radius: 50px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 140px;" title="${author.kbzAccountName}">
                              ${author.kbzAccountName}
                            </span>
                          ` : ''}
                        </div>
                        <div style="font-size: 0.86rem; font-weight: 700; color: #334155; font-family: ui-monospace, monospace; letter-spacing: 0.02em;">
                          ${author.kbzPhone}
                        </div>
                      </div>
                    </div>
                    <div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
                      <button type="button" onclick="copyKbzPhoneGlobal('${author.kbzPhone}', this)" style="font-size: 0.74rem; font-weight: 700; background: #f8fafc; border: 1px solid #cbd5e1; color: #334155; height: 32px; min-width: 66px; padding: 0 12px; border-radius: 50px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 4px; white-space: nowrap; transition: all 0.15s;">
                        Copy
                      </button>
                      <a href="kbzpay://" onclick="openDirectBankLink('kbz', event)" target="_blank" rel="noopener" style="font-size: 0.74rem; font-weight: 700; background: #004B9B; color: #fff; height: 32px; padding: 0 13px; border-radius: 50px; text-decoration: none; display: inline-flex; align-items: center; justify-content: center; gap: 4px; white-space: nowrap; box-shadow: 0 2px 6px rgba(0,75,155,0.25);">
                        Open ↗
                      </a>
                    </div>
                  </div>
                ` : ''}

                ${author.wavePhone ? `
                  <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 10px 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px; box-shadow: 0 1px 3px rgba(15,23,42,0.03); transition: border-color 0.15s, box-shadow 0.15s;">
                    <div style="display: flex; align-items: center; gap: 11px; min-width: 0; flex: 1;">
                      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" style="border-radius: 9px; flex-shrink: 0; box-shadow: 0 2px 5px rgba(217,119,6,0.18);">
                        <rect width="36" height="36" rx="8" fill="#FDC82F"/>
                        <path d="M9 22c2.8-5.5 6.4-5.5 9.2 0s6.4 5.5 9.2 0" stroke="#1E2B37" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
                        <circle cx="18.2" cy="12.5" r="3.2" fill="#1E2B37"/>
                      </svg>
                      <div style="min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 1px;">
                        <div style="display: flex; align-items: center; gap: 6px; flex-wrap: nowrap; overflow: hidden;">
                          <span style="font-size: 0.84rem; font-weight: 800; color: #0f172a; white-space: nowrap;">WavePay</span>
                          ${author.waveAccountName ? `
                            <span style="font-size: 0.72rem; font-weight: 600; color: #475569; background: #f1f5f9; border: 1px solid #e2e8f0; padding: 1px 7px; border-radius: 50px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 140px;" title="${author.waveAccountName}">
                              ${author.waveAccountName}
                            </span>
                          ` : ''}
                        </div>
                        <div style="font-size: 0.86rem; font-weight: 700; color: #334155; font-family: ui-monospace, monospace; letter-spacing: 0.02em;">
                          ${author.wavePhone}
                        </div>
                      </div>
                    </div>
                    <div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
                      <button type="button" onclick="copyKbzPhoneGlobal('${author.wavePhone}', this)" style="font-size: 0.74rem; font-weight: 700; background: #f8fafc; border: 1px solid #cbd5e1; color: #334155; height: 32px; min-width: 66px; padding: 0 12px; border-radius: 50px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 4px; white-space: nowrap; transition: all 0.15s;">
                        Copy
                      </button>
                      <a href="wavepay://" onclick="openDirectBankLink('wave', event)" target="_blank" rel="noopener" style="font-size: 0.74rem; font-weight: 700; background: #d97706; color: #fff; height: 32px; padding: 0 13px; border-radius: 50px; text-decoration: none; display: inline-flex; align-items: center; justify-content: center; gap: 4px; white-space: nowrap; box-shadow: 0 2px 6px rgba(217,119,6,0.25);">
                        Open ↗
                      </a>
                    </div>
                  </div>
                ` : ''}

                ${author.ayaPhone ? `
                  <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 10px 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px; box-shadow: 0 1px 3px rgba(15,23,42,0.03); transition: border-color 0.15s, box-shadow 0.15s;">
                    <div style="display: flex; align-items: center; gap: 11px; min-width: 0; flex: 1;">
                      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" style="border-radius: 9px; flex-shrink: 0; box-shadow: 0 2px 5px rgba(237,28,36,0.18);">
                        <rect width="36" height="36" rx="8" fill="#ED1C24"/>
                        <path d="M12 25L18 10l6 15h-3.8l-1.8-5h-4.8l-1.8 5H12z" fill="#FFFFFF"/>
                        <path d="M16.2 17.5h3.6l-1.8-5-1.8 5z" fill="#ED1C24"/>
                      </svg>
                      <div style="min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 1px;">
                        <div style="display: flex; align-items: center; gap: 6px; flex-wrap: nowrap; overflow: hidden;">
                          <span style="font-size: 0.84rem; font-weight: 800; color: #0f172a; white-space: nowrap;">AYA Pay</span>
                          ${author.ayaAccountName ? `
                            <span style="font-size: 0.72rem; font-weight: 600; color: #475569; background: #f1f5f9; border: 1px solid #e2e8f0; padding: 1px 7px; border-radius: 50px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 140px;" title="${author.ayaAccountName}">
                              ${author.ayaAccountName}
                            </span>
                          ` : ''}
                        </div>
                        <div style="font-size: 0.86rem; font-weight: 700; color: #334155; font-family: ui-monospace, monospace; letter-spacing: 0.02em;">
                          ${author.ayaPhone}
                        </div>
                      </div>
                    </div>
                    <div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
                      <button type="button" onclick="copyKbzPhoneGlobal('${author.ayaPhone}', this)" style="font-size: 0.74rem; font-weight: 700; background: #f8fafc; border: 1px solid #cbd5e1; color: #334155; height: 32px; min-width: 66px; padding: 0 12px; border-radius: 50px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 4px; white-space: nowrap; transition: all 0.15s;">
                        Copy
                      </button>
                      <a href="ayapay://" onclick="openDirectBankLink('aya', event)" target="_blank" rel="noopener" style="font-size: 0.74rem; font-weight: 700; background: #ED1C24; color: #fff; height: 32px; padding: 0 13px; border-radius: 50px; text-decoration: none; display: inline-flex; align-items: center; justify-content: center; gap: 4px; white-space: nowrap; box-shadow: 0 2px 6px rgba(237,28,36,0.25);">
                        Open ↗
                      </a>
                    </div>
                  </div>
                ` : ''}
                ${otherPayList.map(op => `
                  <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 10px 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px; box-shadow: 0 1px 3px rgba(15,23,42,0.03);">
                    <div style="display: flex; align-items: center; gap: 11px; min-width: 0; flex: 1;">
                      <div style="width: 34px; height: 34px; border-radius: 9px; background: #0f172a; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 0.9rem; flex-shrink: 0;">
                        ${String(op.provider || 'P').charAt(0).toUpperCase()}
                      </div>
                      <div style="min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 1px;">
                        <div style="display: flex; align-items: center; gap: 6px; flex-wrap: nowrap; overflow: hidden;">
                          <span style="font-size: 0.84rem; font-weight: 800; color: #0f172a; white-space: nowrap;">${op.provider || 'Other Pay'}</span>
                          ${op.accountName ? `
                            <span style="font-size: 0.72rem; font-weight: 600; color: #475569; background: #f1f5f9; border: 1px solid #e2e8f0; padding: 1px 7px; border-radius: 50px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 140px;" title="${op.accountName}">
                              ${op.accountName}
                            </span>
                          ` : ''}
                        </div>
                        <div style="font-size: 0.86rem; font-weight: 700; color: #334155; font-family: ui-monospace, monospace; letter-spacing: 0.02em;">
                          ${op.phone || ''}
                        </div>
                      </div>
                    </div>
                    ${op.phone ? `
                      <div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
                        <button type="button" onclick="copyKbzPhoneGlobal('${op.phone}', this)" style="font-size: 0.74rem; font-weight: 700; background: #f8fafc; border: 1px solid #cbd5e1; color: #334155; height: 32px; min-width: 66px; padding: 0 12px; border-radius: 50px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 4px; white-space: nowrap; transition: all 0.15s;">
                          Copy
                        </button>
                      </div>
                    ` : ''}
                  </div>
                `).join('')}
              </div>
            </div>
          ` : (!hasKbz ? `
            <div style="text-align: center; padding: 12px 6px;">
              <div style="width: 52px; height: 52px; border-radius: 50%; background: #fef3c7; color: #d97706; display: flex; align-items: center; justify-content: center; font-size: 1.6rem; margin: 0 auto 8px;">
                ☕
              </div>
              <p style="margin: 0; font-size: 0.92rem; font-weight: 700; color: #0f172a;">${author.username || 'The author'} appreciates your support!</p>
              <p style="margin: 4px 0 0; font-size: 0.8rem; color: #64748b;">
                Send a gift award and leave your appreciation note on their post below.
              </p>
            </div>
          ` : '');
          })()}
        `}
      </div>

      <!-- Choose a Gift / Category -->
      <div style="margin-bottom: 18px;">
        <label style="display: flex; justify-content: space-between; align-items: center; font-size: 0.84rem; font-weight: 700; color: #334155; margin-bottom: 10px;">
          <span>Choose a Gift Category</span>
          <span style="font-size: 0.72rem; color: #dc2626; font-weight: 700;">* Required</span>
        </label>
        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px;" id="globalAwardTypeGroup">
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'COFFEE', 2000)" style="padding: 8px 4px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.8rem; font-weight: 700; color: #64748b; cursor: pointer; text-align: center;">
            ☕ Coffee
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'TEA', 2000)" style="padding: 8px 4px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.8rem; font-weight: 700; color: #64748b; cursor: pointer; text-align: center;">
            🍵 Tea
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'BOUQUET', 10000)" style="padding: 8px 4px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.8rem; font-weight: 700; color: #64748b; cursor: pointer; text-align: center;">
            💐 Bouquet
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'FLOWERS', 5000)" style="padding: 8px 4px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.8rem; font-weight: 700; color: #64748b; cursor: pointer; text-align: center;">
            🌸 Flowers
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'BOOK', 5000)" style="padding: 8px 4px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.8rem; font-weight: 700; color: #64748b; cursor: pointer; text-align: center;">
            📚 Book
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'PENCIL', 1000)" style="padding: 8px 4px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.8rem; font-weight: 700; color: #64748b; cursor: pointer; text-align: center;">
            ✏️ Pencil
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'CAKE', 4000)" style="padding: 8px 4px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.8rem; font-weight: 700; color: #64748b; cursor: pointer; text-align: center;">
            🍰 Cake
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'CHOCOLATE', 3000)" style="padding: 8px 4px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.8rem; font-weight: 700; color: #64748b; cursor: pointer; text-align: center;">
            🍫 Chocolate
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'PIZZA', 6000)" style="padding: 8px 4px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.8rem; font-weight: 700; color: #64748b; cursor: pointer; text-align: center;">
            🍕 Pizza
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'ICECREAM', 2500)" style="padding: 8px 4px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.8rem; font-weight: 700; color: #64748b; cursor: pointer; text-align: center;">
            🍦 Ice Cream
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'GIFTBOX', 15000)" style="padding: 8px 4px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.8rem; font-weight: 700; color: #64748b; cursor: pointer; text-align: center;">
            🎁 Gift Box
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'CROWN', 20000)" style="padding: 8px 4px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.8rem; font-weight: 700; color: #64748b; cursor: pointer; text-align: center;">
            👑 Crown
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'ROCKET', 10000)" style="padding: 8px 4px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.8rem; font-weight: 700; color: #64748b; cursor: pointer; text-align: center;">
            🚀 Rocket
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'IDEA', 3000)" style="padding: 8px 4px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.8rem; font-weight: 700; color: #64748b; cursor: pointer; text-align: center;">
            💡 Idea
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'HEART', 2000)" style="padding: 8px 4px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.8rem; font-weight: 700; color: #64748b; cursor: pointer; text-align: center;">
            ❤️ Love
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'TROPHY', 10000)" style="padding: 8px 4px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.8rem; font-weight: 700; color: #64748b; cursor: pointer; text-align: center;">
            🏆 Top Story
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'DIAMOND', 20000)" style="padding: 8px 4px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.8rem; font-weight: 700; color: #64748b; cursor: pointer; text-align: center;">
            💎 Diamond
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'STAR', 5000)" style="padding: 8px 4px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.8rem; font-weight: 700; color: #64748b; cursor: pointer; text-align: center;">
            ⭐ Star
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'SUPERSTAR', 10000)" style="padding: 8px 4px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.8rem; font-weight: 700; color: #64748b; cursor: pointer; text-align: center;">
            🌟 Super Star
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'PARTY', 5000)" style="padding: 8px 4px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.8rem; font-weight: 700; color: #64748b; cursor: pointer; text-align: center;">
            🎉 Celebrate
          </button>
        </div>
      </div>

      <!-- Amount in Kyats -->
      <div style="margin-bottom: 16px;">
        <label style="display: flex; justify-content: space-between; align-items: center; font-size: 0.82rem; font-weight: 700; color: #334155; margin-bottom: 5px;">
          <span>Amount Sent (MMK / Kyats)</span>
          <span style="font-size: 0.72rem; color: #dc2626; font-weight: 700;">* Required</span>
        </label>
        <div style="position: relative;">
          <input
            type="number"
            id="globalCoffeeAmountInput"
            placeholder="Select a category above (e.g. 2000, 5000)"
            value=""
            oninput="this.style.borderColor = '#cbd5e1';"
            style="width: 100%; border: 1px solid #cbd5e1; border-radius: 10px; padding: 9px 40px 9px 12px; font-size: 0.88rem; outline: none; font-family: inherit; box-sizing: border-box;"
          />
          <span style="position: absolute; right: 12px; top: 50%; transform: translateY(-50%); font-size: 0.78rem; font-weight: 700; color: #64748b;">Ks</span>
        </div>
      </div>

      <!-- Supporter Name & Note Form -->
      <div style="display: flex; flex-direction: column; gap: 12px; margin-bottom: 20px;">
        <div>
          <label style="display: block; font-size: 0.82rem; font-weight: 700; color: #334155; margin-bottom: 4px;">
            Your Name (or Nickname)
          </label>
          <input
            type="text"
            id="globalCoffeeSenderNameInput"
            placeholder="e.g. A Reader, Aung Aung, or Anonymous"
            style="width: 100%; border: 1px solid #cbd5e1; border-radius: 10px; padding: 9px 12px; font-size: 0.88rem; outline: none; font-family: inherit; box-sizing: border-box;"
          />
        </div>

        <div>
          <label style="display: block; font-size: 0.82rem; font-weight: 700; color: #334155; margin-bottom: 4px;">
            Appreciation Message (Optional)
          </label>
          <textarea
            id="globalCoffeeMessageInput"
            rows="2"
            placeholder="Say something encouraging or what you liked about this post..."
            style="width: 100%; border: 1px solid #cbd5e1; border-radius: 10px; padding: 9px 12px; font-size: 0.88rem; outline: none; resize: vertical; font-family: inherit; box-sizing: border-box;"
          ></textarea>
        </div>
      </div>

      ${author.buyMeACoffeeUrl ? `
        <div style="margin-bottom: 18px; text-align: center;">
          <a href="${author.buyMeACoffeeUrl}" target="_blank" rel="noopener" style="font-size: 0.82rem; font-weight: 700; color: #d97706; text-decoration: underline; display: inline-flex; align-items: center; gap: 4px;">
            <i class="bi bi-box-arrow-up-right"></i> Or visit ${author.username || 'author'}'s BuyMeACoffee page
          </a>
        </div>
      ` : ''}

      <!-- Submit Buttons -->
      <div style="display: flex; justify-content: flex-end; gap: 10px;">
        <button type="button" onclick="closeGlobalUniversalCoffeeModal()" style="background: transparent; border: 1px solid #cbd5e1; border-radius: 50px; padding: 9px 18px; font-size: 0.88rem; font-weight: 600; cursor: pointer; color: #64748b;">
          Cancel
        </button>
        <button type="button" id="globalUniversalCoffeeSubmitBtn" onclick="submitGlobalUniversalCoffeeTip('${postId}')" class="btn-author-coffee-action" style="width: auto; padding: 10px 24px; font-size: 0.92rem;">
          <span>I've Sent Coffee! 🎉</span>
        </button>
      </div>
    `;
  } catch (err) {
    console.error('openGlobalCoffeeModal error:', err);
    bodyEl.innerHTML = `
      <div style="text-align:center; padding: 30px;">
        <p style="color:#dc2626; font-weight:700;">An error occurred while loading author details.</p>
        <button type="button" onclick="closeGlobalUniversalCoffeeModal()" style="border: 1px solid #cbd5e1; background: #fff; padding: 8px 20px; border-radius: 50px; font-weight: 700; cursor: pointer;">Close</button>
      </div>
    `;
  }
}

function closeGlobalUniversalCoffeeModal() {
  const modal = document.getElementById('globalUniversalCoffeeModal');
  if (modal) {
    modal.style.display = 'none';
    document.body.style.overflow = '';
  }
}

function selectGlobalCoffeeTier(btn, amount, mmk) {
  globalSelectedCoffeeAmount = amount;
  globalSelectedCoffeeMmk = mmk;

  document.querySelectorAll('#globalCoffeeTierGroup .global-coffee-tier-btn').forEach(b => {
    b.style.border = '2px solid #e2e8f0';
    b.style.background = '#ffffff';
    const sub = b.querySelector('div:last-child');
    if (sub) sub.style.color = '#64748b';
  });

  btn.style.border = '2px solid #d97706';
  btn.style.background = '#fffbeb';
  const activeSub = btn.querySelector('div:last-child');
  if (activeSub) activeSub.style.color = '#b45309';
}

function selectGlobalAwardType(btn, type, defaultMmk) {
  globalSelectedAwardType = type;
  globalSelectedCoffeeMmk = defaultMmk;

  const categoryGroup = document.getElementById('globalAwardTypeGroup');
  if (categoryGroup) {
    categoryGroup.style.outline = 'none';
  }

  document.querySelectorAll('#globalAwardTypeGroup .global-award-type-btn').forEach(b => {
    b.style.border = '1.5px solid #e2e8f0';
    b.style.background = '#ffffff';
    b.style.color = '#64748b';
  });
  btn.style.border = '1.5px solid #d97706';
  btn.style.background = '#fffbeb';
  btn.style.color = '#b45309';

  const amtInput = document.getElementById('globalCoffeeAmountInput');
  if (amtInput && defaultMmk) {
    amtInput.value = defaultMmk;
    amtInput.style.borderColor = '#cbd5e1';
  }
}

function copyKbzPhoneGlobal(phone, btn) {
  if (!phone) return;

  function notifySuccess() {
    if (btn) {
      const original = btn.innerHTML;
      btn.innerHTML = '<i class="bi bi-check2"></i> Copied';
      btn.style.borderColor = '#86efac';
      btn.style.color = '#15803d';
      btn.style.background = '#f0fdf4';
      setTimeout(() => {
        btn.innerHTML = original;
        btn.style.borderColor = '#cbd5e1';
        btn.style.color = '#334155';
        btn.style.background = '#f8fafc';
      }, 1800);
    }
  }

  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(phone).then(notifySuccess).catch(() => {
      fallbackGlobalClipboardCopy(phone, notifySuccess);
    });
  } else {
    fallbackGlobalClipboardCopy(phone, notifySuccess);
  }
}

function fallbackGlobalClipboardCopy(text, onSuccess) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const success = document.execCommand('copy');
    document.body.removeChild(ta);
    if (success && onSuccess) {
      onSuccess();
    } else if (!success) {
      prompt('Copy phone number:', text);
    }
  } catch (e) {
    prompt('Copy phone number:', text);
  }
}

function openDirectBankLink(provider, event) {
  let scheme = '';
  let web = '';
  if (provider === 'kbz') {
    scheme = 'kbzpay://';
    web = 'https://www.kbzpay.com';
  } else if (provider === 'wave') {
    scheme = 'wavepay://';
    web = 'https://www.wavemoney.com.mm';
  } else if (provider === 'aya') {
    scheme = 'ayapay://';
    web = 'https://www.ayapay.com';
  }

  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (isMobile) {
    window.location.href = scheme;
    setTimeout(() => {
      window.open(web, '_blank');
    }, 1200);
    if (event) event.preventDefault();
  } else {
    window.open(web, '_blank');
    if (event) event.preventDefault();
  }
}

async function submitGlobalUniversalCoffeeTip(postId) {
  const submitBtn = document.getElementById('globalUniversalCoffeeSubmitBtn');
  const senderInput = document.getElementById('globalCoffeeSenderNameInput');
  const messageInput = document.getElementById('globalCoffeeMessageInput');
  const amountInput = document.getElementById('globalCoffeeAmountInput');
  const categoryGroup = document.getElementById('globalAwardTypeGroup');

  // Validation 1: Gift Category MUST be chosen
  if (!globalSelectedAwardType) {
    if (typeof showActionToast === 'function') {
      showActionToast('⚠️ Please choose a gift category (e.g. Coffee, Bouquet, Book) first!', 'error');
    } else {
      alert('⚠️ Please choose a gift category first!');
    }
    if (categoryGroup) {
      categoryGroup.scrollIntoView({ behavior: 'smooth', block: 'center' });
      categoryGroup.style.outline = '2px solid #ef4444';
      categoryGroup.style.borderRadius = '12px';
      setTimeout(() => { categoryGroup.style.outline = 'none'; }, 2200);
    }
    return;
  }

  // Validation 2: Money amount MUST be entered
  const customMmk = amountInput ? parseInt(amountInput.value) : 0;
  if (!customMmk || isNaN(customMmk) || customMmk <= 0) {
    if (typeof showActionToast === 'function') {
      showActionToast('⚠️ Please enter the money amount sent (MMK)!', 'error');
    } else {
      alert('⚠️ Please enter the money amount sent (MMK)!');
    }
    if (amountInput) {
      amountInput.focus();
      amountInput.style.borderColor = '#ef4444';
      setTimeout(() => { amountInput.style.borderColor = '#cbd5e1'; }, 2200);
    }
    return;
  }

  const senderName = senderInput ? senderInput.value.trim() : '';
  const message = messageInput ? messageInput.value.trim() : '';

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Sending...';
  }

  try {
    const res = await fetch(`/posts/${postId}/coffee`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        amount: 1,
        amountMmk: customMmk,
        awardType: globalSelectedAwardType,
        message: message,
        senderName: senderName
      })
    });

    if (res.status === 401) {
      window.location.href = '/auth/login';
      return;
    }

    const data = await res.json();
    if (data.success) {
      if (typeof confetti === 'function') {
        confetti({
          particleCount: 90,
          spread: 75,
          origin: { y: 0.6 }
        });
      }

      // Update counters on all instances of this post and author across the page
      updateLiveCoffeeCounters(postId, data.totalCoffees, data.authorTotalCoffees, data.authorTotalMmk);

      const modal = document.getElementById('globalUniversalCoffeeModal');
      const post = (modal && modal.__currentPost) ? modal.__currentPost : {};
      const author = (modal && modal.__currentAuthor) ? modal.__currentAuthor : (post.author || {});

      const awardMeta = {
        COFFEE: { label: 'Coffee', emoji: '☕' },
        TEA: { label: 'Tea', emoji: '🍵' },
        BOUQUET: { label: 'Bouquet', emoji: '💐' },
        FLOWERS: { label: 'Flowers', emoji: '🌸' },
        BOOK: { label: 'Book', emoji: '📚' },
        PENCIL: { label: 'Pencil', emoji: '✏️' },
        CAKE: { label: 'Cake', emoji: '🍰' },
        CHOCOLATE: { label: 'Chocolate', emoji: '🍫' },
        PIZZA: { label: 'Pizza', emoji: '🍕' },
        ICECREAM: { label: 'Ice Cream', emoji: '🍦' },
        GIFTBOX: { label: 'Gift Box', emoji: '🎁' },
        CROWN: { label: 'Crown', emoji: '👑' },
        ROCKET: { label: 'Rocket', emoji: '🚀' },
        IDEA: { label: 'Idea', emoji: '💡' },
        HEART: { label: 'Love', emoji: '❤️' },
        TROPHY: { label: 'Top Story', emoji: '🏆' },
        DIAMOND: { label: 'Diamond', emoji: '💎' },
        STAR: { label: 'Star', emoji: '⭐' },
        SUPERSTAR: { label: 'Super Star', emoji: '🌟' },
        PARTY: { label: 'Celebrate', emoji: '🎉' }
      };

      const selectedType = globalSelectedAwardType || (data.tip && data.tip.awardType) || 'COFFEE';
      const meta = awardMeta[selectedType] || { label: 'Gift', emoji: '☕' };
      const readerName = (data.tip && data.tip.senderName) || senderName || 'Kind Supporter';
      const authorName = author.username || 'Author';
      const amountVal = (data.tip && data.tip.amountMmk) || customMmk || 0;
      const formattedAmount = Number(amountVal).toLocaleString();
      const noteMessage = (data.tip && data.tip.message) || message || '';

      const escapeFn = (s) => (s ? String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;') : '');

      const bodyEl = document.getElementById('globalCoffeeModalBody');
      if (bodyEl) {
        bodyEl.innerHTML = `
          <div style="background: #ffffff; border-radius: 20px; padding: 24px 16px 8px; text-align: center;">
            <!-- Top Celebration Graphic -->
            <div style="position: relative; width: 78px; height: 78px; margin: 0 auto 16px;">
              <div style="width: 78px; height: 78px; border-radius: 50%; background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%); border: 2.5px solid #86efac; display: flex; align-items: center; justify-content: center; font-size: 2.3rem; box-shadow: 0 10px 25px -5px rgba(16, 185, 129, 0.3);">
                ${meta.emoji}
              </div>
              <div style="position: absolute; bottom: -2px; right: -2px; width: 28px; height: 28px; border-radius: 50%; background: #16a34a; color: #ffffff; display: flex; align-items: center; justify-content: center; font-size: 0.95rem; border: 2.5px solid #ffffff; box-shadow: 0 2px 6px rgba(0,0,0,0.15);">
                <i class="bi bi-check-lg"></i>
              </div>
            </div>

            <!-- Pill Tag -->
            <div style="margin-bottom: 12px;">
              <span style="display: inline-flex; align-items: center; gap: 5px; font-size: 0.74rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #15803d; background: #dcfce7; border: 1px solid #bbf7d0; padding: 4px 13px; border-radius: 50px;">
                <i class="bi bi-heart-fill" style="font-size: 0.68rem; color: #e11d48;"></i> Appreciation Sent
              </span>
            </div>

            <!-- Main Thank You Heading for Reader by Name -->
            <h2 style="margin: 0 0 8px; font-size: 1.45rem; font-weight: 800; color: #0f172a; letter-spacing: -0.02em;">
              Thank you, ${escapeFn(readerName)}! ❤️
            </h2>
            <p style="margin: 0 0 22px; font-size: 0.88rem; color: #64748b; line-height: 1.5; max-width: 420px; margin-left: auto; margin-right: auto;">
              Your generous gift encourages <strong>${escapeFn(authorName)}</strong> to continue writing inspiring stories.
            </p>

            <!-- Clean Gift Details White / Soft Gray Card -->
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 16px; padding: 14px 16px; margin-bottom: 22px; text-align: left;">
              <div style="display: flex; justify-content: space-between; align-items: center; padding-bottom: 9px; border-bottom: 1px solid #f1f5f9; font-size: 0.84rem;">
                <span style="color: #64748b; font-weight: 600;">Gift Category:</span>
                <span style="color: #0f172a; font-weight: 700; display: inline-flex; align-items: center; gap: 5px;">
                  ${meta.emoji} ${meta.label}
                </span>
              </div>
              <div style="display: flex; justify-content: space-between; align-items: center; padding: 9px 0; border-bottom: 1px solid #f1f5f9; font-size: 0.84rem;">
                <span style="color: #64748b; font-weight: 600;">Amount Sent:</span>
                <span style="color: #15803d; font-weight: 800; font-family: ui-monospace, monospace; font-size: 0.9rem;">
                  ${formattedAmount} Ks
                </span>
              </div>
              <div style="display: flex; justify-content: space-between; align-items: center; padding: 9px 0 ${noteMessage ? '; border-bottom: 1px solid #f1f5f9;' : ''}; font-size: 0.84rem;">
                <span style="color: #64748b; font-weight: 600;">To Author:</span>
                <span style="color: #0f172a; font-weight: 700;">
                  ${escapeFn(authorName)}
                </span>
              </div>
              ${noteMessage ? `
                <div style="margin-top: 10px; padding-top: 4px;">
                  <span style="font-size: 0.72rem; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.04em;">Your Note:</span>
                  <div style="margin-top: 5px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 9px 12px; font-size: 0.83rem; color: #334155; font-style: italic; line-height: 1.45; border-left: 3px solid #f59e0b;">
                    "${escapeFn(noteMessage)}"
                  </div>
                </div>
              ` : ''}
            </div>

            <!-- Primary Close Button -->
            <button type="button" onclick="closeGlobalUniversalCoffeeModal()" style="width: 100%; background: #0f172a; color: #ffffff; border: none; padding: 12px 24px; border-radius: 50px; font-size: 0.92rem; font-weight: 700; cursor: pointer; transition: all 0.15s; box-shadow: 0 4px 14px rgba(15, 23, 42, 0.18);" onmouseover="this.style.background='#1e293b';" onmouseout="this.style.background='#0f172a';">
              Done & Return to Story
            </button>
          </div>
        `;
      }

      if (typeof showActionToast === 'function') {
        showActionToast('☕ Coffee sent! Thank you for supporting the author.');
      }
    } else {
      showActionToast(data.message || 'Could not record coffee appreciation.', 'error');
    }
  } catch (err) {
    console.error('submitGlobalUniversalCoffeeTip error:', err);
    showActionToast('An error occurred while sending your coffee.', 'error');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = "<span>I've Sent Coffee! 🎉</span>";
    }
  }
}

// Floating Coffee Bubble
function showGlobalCoffeeBubble(targetEl, countText) {
  if (!targetEl) return;
  const bubble = document.createElement('div');
  bubble.className = 'global-coffee-bubble';
  bubble.textContent = countText || '+1 ☕';
  targetEl.style.position = 'relative';
  targetEl.appendChild(bubble);
  setTimeout(() => { bubble.remove(); }, 900);
}

// Update all live coffee counters and animations across the DOM
function updateLiveCoffeeCounters(postId, totalVal, authorTotalCoffees, authorTotalMmk) {
  const pid = String(postId);

  // 1. Update text inside all matching coffee count elements for this post
  const countSelectors = [
    `[data-post-id="${pid}"] .coffee-count-num`,
    `.coffee-count-num[id="action-bar-coffee-count-${pid}"]`,
    `[id="action-bar-coffee-count-${pid}"]`
  ];
  document.querySelectorAll(countSelectors.join(', ')).forEach(el => {
    el.textContent = totalVal;
  });

  // 2. Activate and animate all coffee buttons for this post
  const btnSelectors = [
    `[data-post-id="${pid}"] .post-coffee-btn`,
    `.post-coffee-btn[onclick*="'${pid}'"]`,
    `.post-coffee-btn[onclick*='"${pid}"']`
  ];
  document.querySelectorAll(btnSelectors.join(', ')).forEach(btn => {
    btn.classList.add('active-coffee');
    showGlobalCoffeeBubble(btn, '+1 ☕');
    const countEl = btn.querySelector('.coffee-count-num');
    if (countEl) countEl.textContent = totalVal;

    // Micro bounce animation on the coffee icon
    const icon = btn.querySelector('.coffee-icon-svg') || btn.querySelector('svg');
    if (icon) {
      icon.style.transform = 'scale(1.35) rotate(-10deg)';
      icon.style.transition = 'transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1)';
      setTimeout(() => { icon.style.transform = ''; }, 350);
    }
  });

  // 3. Sidebar coffee counter on post detail page
  const sidebarCountSelectors = [
    `#sidebar-coffee-count-${pid}`,
    `[id="sidebar-coffee-count-${pid}"]`,
    `.sidebar-coffee-count[data-post-id="${pid}"]`
  ];
  document.querySelectorAll(sidebarCountSelectors.join(', ')).forEach(el => {
    el.textContent = totalVal;
  });
  const sidebarBtn = document.querySelector(`.btn-author-coffee-action[onclick*="'${pid}'"]`);
  if (sidebarBtn) {
    showGlobalCoffeeBubble(sidebarBtn, '+1 ☕');
    const icon = sidebarBtn.querySelector('.coffee-btn-icon');
    if (icon) {
      icon.style.transform = 'scale(1.35) rotate(-10deg)';
      icon.style.transition = 'transform 0.28s ease';
      setTimeout(() => { icon.style.transform = ''; }, 350);
    }
  }

  // 4. Callout counter on post detail page
  const calloutVal = document.getElementById('callout-coffee-count-val');
  if (calloutVal) calloutVal.textContent = totalVal;

  // 5. Profile page Coffee & Tips Card
  if (typeof authorTotalCoffees !== 'undefined' && authorTotalCoffees !== null) {
    // Badge pill: ☕ count
    document.querySelectorAll('#profileCoffeeBadgeCount, .profile-coffee-badge-num').forEach(el => {
      el.textContent = authorTotalCoffees;
    });

    const badge = document.getElementById('profileCoffeeBadge');
    if (badge) {
      showGlobalCoffeeBubble(badge, '+1 ☕');
      badge.style.transform = 'scale(1.25)';
      badge.style.transition = 'transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1)';
      setTimeout(() => { badge.style.transform = ''; }, 350);
    }

    // Message text in profile card
    const receivedCountEls = document.querySelectorAll('#profileCoffeeReceivedCount');
    if (receivedCountEls.length > 0) {
      receivedCountEls.forEach(el => {
        el.textContent = `${authorTotalCoffees} coffee${authorTotalCoffees !== 1 ? 's' : ''}`;
      });
    } else {
      const statsMsg = document.getElementById('profileCoffeeStatsMessage');
      if (statsMsg) {
        const mmkStr = (typeof authorTotalMmk === 'number' && authorTotalMmk > 0)
          ? ` (${Number(authorTotalMmk).toLocaleString()} Ks)`
          : '';
        statsMsg.innerHTML = `🎉 You've received <strong style="color: #b45309;" id="profileCoffeeReceivedCount">${authorTotalCoffees} coffee${authorTotalCoffees !== 1 ? 's' : ''}</strong>${mmkStr} from readers!`;
      }
    }

    // MMK text
    if (typeof authorTotalMmk === 'number' && authorTotalMmk > 0) {
      document.querySelectorAll('#profileCoffeeReceivedMmk').forEach(el => {
        el.textContent = Number(authorTotalMmk).toLocaleString();
      });
    }

    // Supporters count & container
    document.querySelectorAll('#profileSupportersCount').forEach(el => {
      el.textContent = authorTotalCoffees;
    });
    const supLinkCont = document.getElementById('profileSupportersLinkContainer');
    if (supLinkCont) supLinkCont.style.display = 'block';

    // Modal header counters
    document.querySelectorAll('#profileModalCoffeeCount').forEach(el => {
      el.textContent = authorTotalCoffees;
    });
    if (typeof authorTotalMmk === 'number' && authorTotalMmk > 0) {
      document.querySelectorAll('#profileModalCoffeeMmk').forEach(el => {
        el.textContent = `(${Number(authorTotalMmk).toLocaleString()} Ks)`;
      });
    }
  }
}

window.updateLiveCoffeeCounters = updateLiveCoffeeCounters;
window.showGlobalCoffeeBubble = showGlobalCoffeeBubble;
