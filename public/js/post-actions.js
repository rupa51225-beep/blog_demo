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
let globalSelectedCoffeeMmk = 2000;
let globalSelectedAwardType = 'COFFEE';

async function openGlobalCoffeeModal(postId, event) {
  if (event) {
    event.stopPropagation();
    event.preventDefault();
  }

  // If a post-specific coffee modal exists on this page (e.g. show.ejs for this post), use it
  const pageModal = document.getElementById('coffeeModal');
  if (pageModal && window.__currentPostDetailId == postId) {
    pageModal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    return;
  }

  // Otherwise, create or show the dynamic global modal that works on Home feed, Articles, etc.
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

    globalSelectedCoffeeAmount = 1;
    globalSelectedCoffeeMmk = 2000;
    globalSelectedAwardType = 'COFFEE';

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

      <!-- Author Card & KBZ Section -->
      <div style="background: linear-gradient(145deg, #f8fafc, #f1f5f9); border: 1px solid #e2e8f0; border-radius: 18px; padding: 18px; margin-bottom: 20px;">
        ${hasKbz ? `
          <div style="text-align: center; margin-bottom: 12px;">
            <span style="font-size: 0.72rem; font-weight: 800; background: #dcfce7; color: #15803d; padding: 3px 10px; border-radius: 50px; text-transform: uppercase; letter-spacing: 0.05em;">
              <i class="bi bi-qr-code-scan"></i> Scan with KBZPay
            </span>
            
            <div style="margin: 12px auto; width: 170px; height: 170px; background: #ffffff; border: 3px solid #16a34a; border-radius: 16px; padding: 6px; box-shadow: 0 8px 24px rgba(22, 163, 74, 0.18); display: flex; align-items: center; justify-content: center;">
              <img src="${author.kbzQrUrl}" alt="KBZPay QR" style="width: 100%; height: 100%; object-fit: contain; border-radius: 10px;" />
            </div>

            <div style="display: flex; justify-content: center; gap: 8px; margin-bottom: 10px;">
              <a href="${author.kbzQrUrl}" download="KBZPay-QR-${author.username || 'author'}.png" style="font-size: 0.76rem; font-weight: 700; background: #fff; border: 1px solid #cbd5e1; color: #334155; padding: 4px 12px; border-radius: 50px; text-decoration: none; display: inline-flex; align-items: center; gap: 4px;">
                <i class="bi bi-download"></i> Save QR
              </a>
              ${author.kbzPhone ? `
                <button type="button" onclick="copyKbzPhoneGlobal('${author.kbzPhone}', this)" style="font-size: 0.76rem; font-weight: 700; background: #fff; border: 1px solid #cbd5e1; color: #334155; padding: 4px 12px; border-radius: 50px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;">
                  <i class="bi bi-clipboard"></i> Copy Phone
                </button>
              ` : ''}
            </div>

            <div style="display: flex; justify-content: center; gap: 14px; font-size: 0.8rem; color: #475569; flex-wrap: wrap;">
              ${author.kbzAccountName ? `<span><strong>Name:</strong> ${author.kbzAccountName}</span>` : ''}
              ${author.kbzPhone ? `<span><strong>Phone:</strong> ${author.kbzPhone}</span>` : ''}
            </div>
          </div>
        ` : `
          <div style="text-align: center; padding: 12px 6px;">
            <div style="width: 52px; height: 52px; border-radius: 50%; background: #fef3c7; color: #d97706; display: flex; align-items: center; justify-content: center; font-size: 1.6rem; margin: 0 auto 8px;">
              ☕
            </div>
            <p style="margin: 0; font-size: 0.92rem; font-weight: 700; color: #0f172a;">${author.username || 'The author'} loves coffee!</p>
            <p style="margin: 4px 0 0; font-size: 0.8rem; color: #64748b;">
              Send a virtual coffee award and leave your appreciation note on their post below.
            </p>
          </div>
        `}
      </div>

      <!-- Coffee / Award Amount Selector -->
      <div style="margin-bottom: 18px;">
        <label style="display: block; font-size: 0.82rem; font-weight: 700; color: #334155; margin-bottom: 8px;">
          Select Coffee / Tip Amount
        </label>
        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px;" id="globalCoffeeTierGroup">
          <button type="button" class="global-coffee-tier-btn active" onclick="selectGlobalCoffeeTier(this, 1, 2000)" style="padding: 10px 4px; border-radius: 12px; border: 2px solid #d97706; background: #fffbeb; cursor: pointer; text-align: center; transition: all 0.15s;">
            <div style="font-size: 1.15rem;">☕ 1</div>
            <div style="font-size: 0.72rem; font-weight: 700; color: #b45309; margin-top: 2px;">2,000 Ks</div>
          </button>
          <button type="button" class="global-coffee-tier-btn" onclick="selectGlobalCoffeeTier(this, 2, 5000)" style="padding: 10px 4px; border-radius: 12px; border: 2px solid #e2e8f0; background: #fff; cursor: pointer; text-align: center; transition: all 0.15s;">
            <div style="font-size: 1.15rem;">☕☕ 2</div>
            <div style="font-size: 0.72rem; font-weight: 700; color: #64748b; margin-top: 2px;">5,000 Ks</div>
          </button>
          <button type="button" class="global-coffee-tier-btn" onclick="selectGlobalCoffeeTier(this, 3, 7500)" style="padding: 10px 4px; border-radius: 12px; border: 2px solid #e2e8f0; background: #fff; cursor: pointer; text-align: center; transition: all 0.15s;">
            <div style="font-size: 1.15rem;">☕☕☕ 3</div>
            <div style="font-size: 0.72rem; font-weight: 700; color: #64748b; margin-top: 2px;">7,500 Ks</div>
          </button>
          <button type="button" class="global-coffee-tier-btn" onclick="selectGlobalCoffeeTier(this, 5, 10000)" style="padding: 10px 4px; border-radius: 12px; border: 2px solid #e2e8f0; background: #fff; cursor: pointer; text-align: center; transition: all 0.15s;">
            <div style="font-size: 1.15rem;">🌟 5</div>
            <div style="font-size: 0.72rem; font-weight: 700; color: #64748b; margin-top: 2px;">10,000 Ks</div>
          </button>
        </div>
      </div>

      <!-- Award Badge Type Selector -->
      <div style="margin-bottom: 16px;">
        <label style="display: block; font-size: 0.82rem; font-weight: 700; color: #334155; margin-bottom: 6px;">
          Choose an Award Badge
        </label>
        <div style="display: flex; gap: 8px;" id="globalAwardTypeGroup">
          <button type="button" class="global-award-type-btn active" onclick="selectGlobalAwardType(this, 'COFFEE')" style="flex: 1; padding: 7px; border-radius: 10px; border: 1.5px solid #d97706; background: #fffbeb; font-size: 0.82rem; font-weight: 700; color: #b45309; cursor: pointer;">
            ☕ Coffee
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'HEART')" style="flex: 1; padding: 7px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.82rem; font-weight: 700; color: #64748b; cursor: pointer;">
            ❤️ Love
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'TROPHY')" style="flex: 1; padding: 7px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.82rem; font-weight: 700; color: #64748b; cursor: pointer;">
            🏆 Top Story
          </button>
          <button type="button" class="global-award-type-btn" onclick="selectGlobalAwardType(this, 'DIAMOND')" style="flex: 1; padding: 7px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff; font-size: 0.82rem; font-weight: 700; color: #64748b; cursor: pointer;">
            💎 Diamond
          </button>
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

function selectGlobalAwardType(btn, type) {
  globalSelectedAwardType = type;
  document.querySelectorAll('#globalAwardTypeGroup .global-award-type-btn').forEach(b => {
    b.style.border = '1.5px solid #e2e8f0';
    b.style.background = '#ffffff';
    b.style.color = '#64748b';
  });
  btn.style.border = '1.5px solid #d97706';
  btn.style.background = '#fffbeb';
  btn.style.color = '#b45309';
}

function copyKbzPhoneGlobal(phone, btn) {
  if (!phone) return;
  navigator.clipboard.writeText(phone).then(() => {
    if (btn) {
      const original = btn.innerHTML;
      btn.innerHTML = '<i class="bi bi-check-lg" style="color: #16a34a;"></i> Copied!';
      setTimeout(() => { btn.innerHTML = original; }, 2000);
    }
  }).catch(err => {
    console.error('Copy phone error:', err);
  });
}

async function submitGlobalUniversalCoffeeTip(postId) {
  const submitBtn = document.getElementById('globalUniversalCoffeeSubmitBtn');
  const senderInput = document.getElementById('globalCoffeeSenderNameInput');
  const messageInput = document.getElementById('globalCoffeeMessageInput');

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
        amount: globalSelectedCoffeeAmount,
        amountMmk: globalSelectedCoffeeMmk,
        awardType: globalSelectedAwardType,
        message: message,
        senderName: senderName
      })
    });

    const data = await res.json();
    if (data.success) {
      if (typeof confetti === 'function') {
        confetti({
          particleCount: 90,
          spread: 75,
          origin: { y: 0.6 }
        });
      }

      closeGlobalUniversalCoffeeModal();

      // Update counters on all instances of this post across the page
      const totalVal = data.totalCoffees;
      document.querySelectorAll(`[data-post-id="${postId}"] .coffee-count-num`).forEach(el => {
        el.textContent = totalVal;
      });
      document.querySelectorAll(`[data-post-id="${postId}"] .post-coffee-btn`).forEach(b => {
        b.classList.add('active-coffee');
      });
      document.querySelectorAll(`#action-bar-coffee-count-${postId}`).forEach(el => {
        el.textContent = totalVal;
      });

      const calloutVal = document.getElementById('callout-coffee-count-val');
      if (calloutVal) calloutVal.textContent = totalVal;

      const sidebarVal = document.getElementById('sidebar-coffee-count-' + postId);
      if (sidebarVal) sidebarVal.textContent = totalVal;

      showActionToast('☕ Coffee sent! Thank you for supporting the author.');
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
