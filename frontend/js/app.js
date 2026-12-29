(() => {
  const page = document.body.dataset.page;

  // --- Vanta.js NET background with graceful fallback ---
  function initVanta() {
    const el = document.getElementById('vanta-bg');
    if (!el || typeof window.VANTA === 'undefined' || typeof window.VANTA.NET !== 'function') {
      return;
    }
    try {
      window.VANTA.NET({
        el,
        mouseControls: true,
        touchControls: true,
        gyroControls: false,
        minHeight: 200,
        minWidth: 200,
        scale: 1.0,
        scaleMobile: 1.0,
        color: 0x7c3aed,
        backgroundColor: 0x0b0a1a,
        points: 10.0,
        maxDistance: 21.0,
        spacing: 17.0,
      });
    } catch {
      // Fallback CSS gradient remains active
    }
  }

  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3800);
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function routeForRole(role) {
    return role === 'admin' ? '/admin-dashboard.html' : '/user-dashboard.html';
  }

  const SESSION_BADGE_MAP = {
    pending: 'badge-amber',
    confirmed: 'badge-blue',
    completed: 'badge-green',
    cancelled: 'badge-rose',
  };

  function renderAttachmentsHtml(session) {
    return (session.attachments || [])
      .map((att) => {
        const name = escapeHtml(att.originalName || att.filename);
        const kb = att.size ? ` (${Math.round(att.size / 1024)} KB)` : '';
        return `
          <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-top:0.35rem">
            <span class="muted" style="font-size:0.8rem">${name}${kb}</span>
            <button type="button" class="btn btn-secondary btn-sm"
              data-session-id="${session._id}" data-file-id="${att._id}" data-filename="${name}">
              Download
            </button>
          </div>`;
      })
      .join('');
  }

  function bindAttachmentDownloads(container) {
    container.querySelectorAll('[data-file-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await SkillSwapAPI.download(
            `/sessions/${btn.dataset.sessionId}/attachments/${btn.dataset.fileId}`,
            btn.dataset.filename || 'attachment'
          );
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  function bindTabs() {
    const dashTabs = document.querySelectorAll('.dash-tab');
    const tabPanels = document.querySelectorAll('.tab-panel');
    dashTabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        dashTabs.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.id === `tab-${target}`));
      });
    });
  }

  function bindModals() {
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById(btn.dataset.closeModal)?.classList.remove('open');
      });
    });
  }

  function openModal(id) {
    document.getElementById(id)?.classList.add('open');
  }

  function closeModal(id) {
    document.getElementById(id)?.classList.remove('open');
  }

  // =========================================================
  // HOMEPAGE (index.html)
  // =========================================================
  function initHomePage() {
    const heroVisual = document.getElementById('hero-visual');
    const svgFallback = document.getElementById('hero-svg-fallback');
    if (heroVisual && svgFallback) {
      fetch('/animations/skillswap.json', { method: 'HEAD' })
        .then((res) => {
          const ct = res.headers.get('content-type') || '';
          if (!res.ok || !ct.includes('json')) return;

          const script = document.createElement('script');
          script.src = 'https://unpkg.com/@lottiefiles/lottie-player@latest/dist/lottie-player.js';
          script.onload = () => {
            const player = document.createElement('lottie-player');
            player.id = 'hero-lottie';
            player.setAttribute('src', '/animations/skillswap.json');
            player.setAttribute('background', 'transparent');
            player.setAttribute('speed', '1');
            player.setAttribute('loop', '');
            player.setAttribute('autoplay', '');
            player.style.cssText = 'width: 100%; max-width: 380px; height: 340px;';
            svgFallback.style.display = 'none';
            heroVisual.appendChild(player);
          };
          document.head.appendChild(script);
        })
        .catch(() => {
          // Keep SVG skill-network visible
        });
    }

    const revealEls = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('visible');
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.14 }
      );
      revealEls.forEach((el) => observer.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add('visible'));
    }
  }

  // =========================================================
  // AUTH PAGE (login.html)
  // =========================================================
  async function initAuthPage() {
    // Check if an HttpOnly session cookie is already active
    try {
      const me = await SkillSwapAPI.request('/auth/me', { suppressAuthRedirect: true });
      if (me?.data?.user) {
        window.location.href = routeForRole(me.data.user.role);
        return;
      }
    } catch {
      // Not authenticated; remain on login.html
    }

    const tabs = document.querySelectorAll('[data-auth-tab]');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');

    function setAuthMode(mode) {
      tabs.forEach((t) => t.classList.toggle('active', t.dataset.authTab === mode));
      if (mode === 'register') {
        loginForm.classList.add('hidden');
        registerForm.classList.remove('hidden');
      } else {
        registerForm.classList.add('hidden');
        loginForm.classList.remove('hidden');
      }
    }

    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'register') {
      setAuthMode('register');
    }

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => setAuthMode(tab.dataset.authTab));
    });

    document.querySelectorAll('.demo-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        setAuthMode('login');
        document.getElementById('login-email').value = btn.dataset.demoEmail;
        document.getElementById('login-password').value = btn.dataset.demoPass;
        showToast(`Filled credentials for ${btn.textContent.trim()}`);
      });
    });

    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const email = document.getElementById('login-email').value.trim();
        const password = document.getElementById('login-password').value;
        const res = await SkillSwapAPI.request('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        window.location.href = routeForRole(res.data.user.role);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const payload = {
          name: document.getElementById('reg-name').value.trim(),
          email: document.getElementById('reg-email').value.trim(),
          password: document.getElementById('reg-password').value,
          department: document.getElementById('reg-department').value.trim(),
          year: document.getElementById('reg-year').value.trim(),
          bio: document.getElementById('reg-bio').value.trim(),
        };
        const res = await SkillSwapAPI.request('/auth/register', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        window.location.href = routeForRole(res.data.user.role);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  // =========================================================
  // SHARED SKILL CATALOGUE RENDERER
  // =========================================================
  function renderSkillsGrid(skills, canEditSkills, onReloadSkills) {
    const grid = document.getElementById('skills-grid');
    if (!grid) return;

    if (skills.length === 0) {
      grid.innerHTML = '<div class="empty-state">No skills found matching your criteria.</div>';
      return;
    }

    grid.innerHTML = skills
      .map(
        (s) => `
      <article class="glass-card card-box">
        <div style="display:flex; justify-content:space-between; align-items:start; gap:0.5rem; margin-bottom:0.5rem">
          <h4>${escapeHtml(s.name)}</h4>
          <span class="badge badge-blue">${escapeHtml(s.category)}</span>
        </div>
        <p class="muted" style="margin-bottom:0.9rem">${escapeHtml(s.description || 'No description')}</p>
        ${
          canEditSkills
            ? `<div style="display:flex; gap:0.45rem">
                <button type="button" class="btn btn-secondary btn-sm" data-edit-skill="${s._id}">Edit</button>
                <button type="button" class="btn btn-danger btn-sm" data-delete-skill="${s._id}">Delete</button>
              </div>`
            : ''
        }
      </article>`
      )
      .join('');

    if (canEditSkills) {
      grid.querySelectorAll('[data-edit-skill]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sk = skills.find((x) => x._id === btn.dataset.editSkill);
          if (!sk) return;
          document.getElementById('edit-skill-id').value = sk._id;
          document.getElementById('skill-name').value = sk.name;
          document.getElementById('skill-category').value = sk.category;
          document.getElementById('skill-description').value = sk.description || '';
          document.getElementById('skill-form-title').textContent = 'Edit Catalogue Skill';
          document.getElementById('cancel-skill-edit-btn')?.classList.remove('hidden');
        });
      });

      grid.querySelectorAll('[data-delete-skill]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await SkillSwapAPI.request(`/skills/${btn.dataset.deleteSkill}`, {
              method: 'DELETE',
            });
            showToast('Skill deleted');
            await onReloadSkills();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });
    }
  }

  function bindSkillForm(onReloadSkills) {
    const skillForm = document.getElementById('skill-form');
    if (!skillForm) return;

    skillForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const editId = document.getElementById('edit-skill-id').value;
      const body = {
        name: document.getElementById('skill-name').value.trim(),
        category: document.getElementById('skill-category').value.trim(),
        description: document.getElementById('skill-description').value.trim(),
      };

      try {
        if (editId) {
          await SkillSwapAPI.request(`/skills/${editId}`, {
            method: 'PUT',
            body: JSON.stringify(body),
          });
          showToast('Skill updated');
        } else {
          await SkillSwapAPI.request('/skills', {
            method: 'POST',
            body: JSON.stringify(body),
          });
          showToast('Skill created');
        }
        e.target.reset();
        document.getElementById('edit-skill-id').value = '';
        document.getElementById('skill-form-title').textContent = 'Add Catalogue Skill';
        document.getElementById('cancel-skill-edit-btn')?.classList.add('hidden');
        await onReloadSkills();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('cancel-skill-edit-btn')?.addEventListener('click', () => {
      skillForm.reset();
      document.getElementById('edit-skill-id').value = '';
      document.getElementById('skill-form-title').textContent = 'Add Catalogue Skill';
      document.getElementById('cancel-skill-edit-btn').classList.add('hidden');
    });
  }

  // =========================================================
  // USER DASHBOARD (user-dashboard.html) — Student & Moderator
  // =========================================================
  async function initUserDashboard() {
    bindTabs();
    bindModals();
    document.getElementById('logout-btn').addEventListener('click', () => SkillSwapAPI.logout());

    const state = {
      user: null,
      skills: [],
      listingsPage: 1,
      listingsTotalPages: 1,
    };

    async function loadMe() {
      const res = await SkillSwapAPI.request('/auth/me');
      state.user = res.data.user;

      if (state.user.role === 'admin') {
        window.location.href = '/admin-dashboard.html';
        return false;
      }

      document.getElementById('header-user-name').textContent = state.user.name;
      document.getElementById('header-user-role').textContent = state.user.role;

      document.getElementById('prof-name').value = state.user.name || '';
      document.getElementById('prof-department').value = state.user.department || '';
      document.getElementById('prof-year').value = state.user.year || '';
      document.getElementById('prof-bio').value = state.user.bio || '';
      document.getElementById('profile-rating-summary').textContent =
        `Rating: ${state.user.averageRating || 0} / 5 (${state.user.ratingCount || 0} reviews) • ID: ${state.user._id}`;

      const isStudent = state.user.role === 'student';
      const isModerator = state.user.role === 'moderator';

      const createListingForm = document.getElementById('create-listing-form');
      const listingHint = document.getElementById('listing-role-hint');
      if (!isStudent) {
        createListingForm.querySelectorAll('input, select, textarea, button').forEach((el) => {
          el.disabled = true;
        });
        listingHint.textContent =
          'Moderators can edit or remove student listings; only students create new swap listings.';
      }

      const modSkillBox = document.getElementById('mod-skill-form-box');
      const skillListBox = document.getElementById('skill-catalogue-list-box');
      if (isModerator) {
        modSkillBox.classList.remove('hidden');
        skillListBox.style.gridColumn = 'span 1';
      }

      return true;
    }

    async function loadSkills() {
      try {
        const search = document.getElementById('skill-search-input').value.trim();
        const category = document.getElementById('skill-category-input').value.trim();
        const sort = document.getElementById('skill-sort-select').value;
        const qs = new URLSearchParams({ search, category, sort }).toString();

        const res = await SkillSwapAPI.request(`/skills?${qs}`);
        state.skills = res.data.skills;

        const optionsHtml = state.skills
          .map(
            (s) =>
              `<option value="${s._id}">${escapeHtml(s.name)} (${escapeHtml(s.category)})</option>`
          )
          .join('');
        document.getElementById('listing-skill').innerHTML =
          optionsHtml || '<option value="">No skills available</option>';
        document.getElementById('book-skill-id').innerHTML =
          optionsHtml || '<option value="">No skills available</option>';

        renderSkillsGrid(state.skills, state.user?.role === 'moderator', loadSkills);
      } catch (err) {
        showToast(err.message, 'error');
      }
    }

    async function loadListings() {
      try {
        const params = new URLSearchParams({
          page: state.listingsPage,
          limit: 6,
        });
        const search = document.getElementById('filter-search').value.trim();
        const type = document.getElementById('filter-type').value;
        const level = document.getElementById('filter-level').value;
        const mode = document.getElementById('filter-mode').value;
        const mine = document.getElementById('filter-mine').checked;

        if (search) params.set('search', search);
        if (type) params.set('type', type);
        if (level) params.set('level', level);
        if (mode) params.set('mode', mode);
        if (mine) params.set('mine', 'true');

        const res = await SkillSwapAPI.request(`/listings?${params.toString()}`);
        const { listings, pagination } = res.data;
        state.listingsTotalPages = pagination.totalPages;

        document.getElementById('listings-pagination-info').textContent =
          `Page ${pagination.page} of ${pagination.totalPages} (${pagination.total} listings)`;

        const grid = document.getElementById('listings-grid');
        if (listings.length === 0) {
          grid.innerHTML = '<div class="empty-state">No listings match your filters.</div>';
          return;
        }

        grid.innerHTML = listings
          .map((l) => {
            const isOwner = l.user?._id === state.user?._id;
            const canModify = isOwner || state.user?.role === 'moderator';
            const canBook = !isOwner && l.type === 'offer';
            return `
            <article class="glass-card card-box">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-bottom:0.6rem">
                <span class="badge ${l.type === 'offer' ? 'badge-green' : 'badge-amber'}">${escapeHtml(l.type)}</span>
                <span class="badge badge-purple">${escapeHtml(l.level)}</span>
              </div>
              <h4 style="margin-bottom:0.25rem">${escapeHtml(l.skill?.name || 'Skill')}</h4>
              <p class="muted" style="margin-bottom:0.55rem">
                By <strong>${escapeHtml(l.user?.name || 'Student')}</strong>
                (${escapeHtml(l.mode)}) • ★ ${l.user?.averageRating || 0}
              </p>
              <p style="font-size:0.9rem; color:var(--text-secondary); margin-bottom:0.6rem">
                ${escapeHtml(l.description || 'No additional notes.')}
              </p>
              ${
                l.availability
                  ? `<p class="muted" style="margin-bottom:0.8rem">Availability: ${escapeHtml(l.availability)}</p>`
                  : ''
              }
              <div style="display:flex; gap:0.45rem; flex-wrap:wrap">
                ${
                  canBook
                    ? `<button type="button" class="btn btn-primary btn-sm"
                        data-book-teacher="${l.user._id}"
                        data-book-skill="${l.skill._id}"
                        data-book-mode="${l.mode || 'both'}">
                        Book Session
                      </button>`
                    : ''
                }
                ${
                  canModify
                    ? `<button type="button" class="btn btn-secondary btn-sm"
                        data-edit-listing="${l._id}"
                        data-listing-level="${l.level}"
                        data-listing-mode="${l.mode}"
                        data-listing-avail="${escapeHtml(l.availability || '')}"
                        data-listing-desc="${escapeHtml(l.description || '')}">
                        Edit
                      </button>
                      <button type="button" class="btn btn-danger btn-sm" data-delete-listing="${l._id}">
                        Delete
                      </button>`
                    : ''
                }
              </div>
            </article>`;
          })
          .join('');

        function setBookModeOptions(offerMode) {
          const select = document.getElementById('book-mode');
          const modes =
            offerMode === 'online' || offerMode === 'offline' ? [offerMode] : ['online', 'offline'];
          select.innerHTML = modes
            .map((m) => `<option value="${m}">${m === 'online' ? 'Online' : 'Offline'}</option>`)
            .join('');
        }

        grid.querySelectorAll('[data-book-teacher]').forEach((btn) => {
          btn.addEventListener('click', () => {
            document.getElementById('book-teacher-id').value = btn.dataset.bookTeacher;
            document.getElementById('book-skill-id').value = btn.dataset.bookSkill;
            setBookModeOptions(btn.dataset.bookMode);
            openModal('book-modal');
          });
        });

        grid.querySelectorAll('[data-edit-listing]').forEach((btn) => {
          btn.addEventListener('click', () => {
            document.getElementById('edit-listing-id').value = btn.dataset.editListing;
            document.getElementById('edit-listing-level').value = btn.dataset.listingLevel;
            document.getElementById('edit-listing-mode').value = btn.dataset.listingMode;
            document.getElementById('edit-listing-availability').value = btn.dataset.listingAvail;
            document.getElementById('edit-listing-description').value = btn.dataset.listingDesc;
            openModal('edit-listing-modal');
          });
        });

        grid.querySelectorAll('[data-delete-listing]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            try {
              await SkillSwapAPI.request(`/listings/${btn.dataset.deleteListing}`, {
                method: 'DELETE',
              });
              showToast('Listing deleted');
              await Promise.all([loadListings(), loadMatches()]);
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        });
      } catch (err) {
        showToast(err.message, 'error');
      }
    }

    async function loadMatches() {
      try {
        const res = await SkillSwapAPI.request('/matches');
        const matches = res.data.matches || [];
        const grid = document.getElementById('matches-grid');

        if (matches.length === 0) {
          grid.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`;
          return;
        }

        grid.innerHTML = matches
          .map(
            (m) => `
          <article class="glass-card card-box">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-bottom:0.65rem">
              <span class="badge badge-purple">Score: ${m.score}</span>
              ${
                m.isReciprocal
                  ? '<span class="badge badge-green">Reciprocal Swap (+2)</span>'
                  : '<span class="badge badge-blue">Skill Match</span>'
              }
            </div>
            <h4>${escapeHtml(m.offer.user.name)} teaches ${escapeHtml(m.offer.skill.name)}</h4>
            <p class="muted" style="margin:0.35rem 0 0.65rem">
              Mode: ${escapeHtml(m.offer.mode)} • Level: ${escapeHtml(m.offer.level)} • ★ ${m.offer.user.averageRating || 0}
            </p>
            ${
              m.isReciprocal
                ? `<p style="font-size:0.86rem; color:#a7f3d0; margin-bottom:0.6rem">
                    They also want to learn: ${m.reciprocalSkills.map((s) => escapeHtml(s.name)).join(', ')}
                  </p>`
                : ''
            }
            <p class="muted" style="font-size:0.8rem; margin-bottom:0.9rem">
              Breakdown: Skill +${m.scoreBreakdown.skillMatch}, Swap +${m.scoreBreakdown.reciprocalSwap},
              Mode +${m.scoreBreakdown.modeMatch}, Rating +${m.scoreBreakdown.ratingBonus}
            </p>
            <button type="button" class="btn btn-primary btn-sm"
              data-match-teacher="${m.offer.user._id}"
              data-match-skill="${m.offer.skill._id}"
              data-match-mode="${m.offer.mode || 'both'}">
              Book Session with ${escapeHtml(m.offer.user.name)}
            </button>
          </article>`
          )
          .join('');

        grid.querySelectorAll('[data-match-teacher]').forEach((btn) => {
          btn.addEventListener('click', () => {
            document.getElementById('book-teacher-id').value = btn.dataset.matchTeacher;
            document.getElementById('book-skill-id').value = btn.dataset.matchSkill;
            const select = document.getElementById('book-mode');
            const m = btn.dataset.matchMode;
            const modes = m === 'online' || m === 'offline' ? [m] : ['online', 'offline'];
            select.innerHTML = modes
              .map((val) => `<option value="${val}">${val === 'online' ? 'Online' : 'Offline'}</option>`)
              .join('');
            openModal('book-modal');
          });
        });
      } catch (err) {
        showToast(err.message, 'error');
      }
    }

    async function loadSessions() {
      try {
        const status = document.getElementById('session-status-filter').value;
        const qs = status ? `?status=${encodeURIComponent(status)}` : '';
        const res = await SkillSwapAPI.request(`/sessions${qs}`);
        const sessions = res.data.sessions || [];
        const container = document.getElementById('sessions-list');

        if (sessions.length === 0) {
          container.innerHTML = '<div class="empty-state">No sessions found.</div>';
          return;
        }

        container.innerHTML = sessions
          .map((s) => {
            const myId = state.user?._id;
            const isTeacher = s.teacher?._id === myId;
            const isLearner = s.learner?._id === myId;
            const isParticipant = isTeacher || isLearner;
            const dateStr = s.date ? new Date(s.date).toISOString().slice(0, 10) : '';
            const attachmentsHtml = renderAttachmentsHtml(s);

            return `
            <article class="glass-card card-box">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem">
                <span class="badge ${SESSION_BADGE_MAP[s.status] || 'badge-purple'}">${escapeHtml(s.status)}</span>
                <span class="muted">${dateStr} • ${escapeHtml(s.startTime)} (${s.durationMinutes}m)</span>
              </div>
              <h4>${escapeHtml(s.skill?.name || 'Skill Session')}</h4>
              <p class="muted" style="margin:0.35rem 0 0.65rem">
                Teacher: <strong>${escapeHtml(s.teacher?.name)}</strong> •
                Learner: <strong>${escapeHtml(s.learner?.name)}</strong> (${escapeHtml(s.mode)})
              </p>
              ${s.notes ? `<p style="font-size:0.88rem; color:var(--text-secondary); margin-bottom:0.7rem">${escapeHtml(s.notes)}</p>` : ''}

              <div style="display:flex; gap:0.45rem; flex-wrap:wrap; margin-bottom:0.8rem">
                ${
                  isTeacher && s.status === 'pending'
                    ? `<button type="button" class="btn btn-success btn-sm" data-session-status="${s._id}:confirmed">Confirm</button>`
                    : ''
                }
                ${
                  isParticipant && s.status === 'confirmed'
                    ? `<button type="button" class="btn btn-primary btn-sm" data-session-status="${s._id}:completed">Mark Completed</button>`
                    : ''
                }
                ${
                  isParticipant && ['pending', 'confirmed'].includes(s.status)
                    ? `<button type="button" class="btn btn-danger btn-sm" data-session-status="${s._id}:cancelled">Cancel</button>`
                    : ''
                }
                ${
                  isParticipant && s.status === 'completed'
                    ? `<button type="button" class="btn btn-secondary btn-sm" data-open-review="${s._id}">Leave Review</button>`
                    : ''
                }
              </div>

              ${
                isParticipant
                  ? `<form class="upload-att-form" data-session-upload="${s._id}" style="border-top:1px solid rgba(255,255,255,0.08); padding-top:0.7rem">
                      <div style="display:flex; gap:0.45rem; align-items:center">
                        <input type="file" name="file" class="input" style="padding:0.35rem; font-size:0.8rem" required />
                        <button type="submit" class="btn btn-secondary btn-sm">Upload</button>
                      </div>
                    </form>`
                  : ''
              }
              ${attachmentsHtml}
            </article>`;
          })
          .join('');

        container.querySelectorAll('[data-session-status]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const [sessionId, statusVal] = btn.dataset.sessionStatus.split(':');
            try {
              await SkillSwapAPI.request(`/sessions/${sessionId}/status`, {
                method: 'PUT',
                body: JSON.stringify({ status: statusVal }),
              });
              showToast(`Session marked as ${statusVal}`);
              await loadSessions();
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        });

        container.querySelectorAll('[data-open-review]').forEach((btn) => {
          btn.addEventListener('click', () => {
            document.getElementById('review-session-id').value = btn.dataset.openReview;
            openModal('review-modal');
          });
        });

        container.querySelectorAll('.upload-att-form').forEach((form) => {
          form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fileInput = form.querySelector('input[type="file"]');
            if (!fileInput.files.length) return;
            const fd = new FormData();
            fd.append('file', fileInput.files[0]);
            try {
              await SkillSwapAPI.request(`/sessions/${form.dataset.sessionUpload}/attachments`, {
                method: 'POST',
                body: fd,
              });
              showToast('Attachment uploaded');
              await loadSessions();
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        });

        bindAttachmentDownloads(container);
      } catch (err) {
        showToast(err.message, 'error');
      }
    }

    async function loadReviews() {
      try {
        const inputId = document.getElementById('review-user-id-input').value.trim();
        const targetId = inputId || state.user?._id;
        if (!targetId) return;

        const res = await SkillSwapAPI.request(`/users/${targetId}/reviews`);
        const { user, reviews } = res.data;

        document.getElementById('reviews-summary').innerHTML = `
          <div class="glass-card" style="padding:1rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem">
            <div>
              <strong>${escapeHtml(user.name)}</strong>
              <span class="muted"> (${escapeHtml(user.department || 'Student')})</span>
            </div>
            <span class="badge badge-purple">★ ${user.averageRating || 0} / 5 (${user.ratingCount || 0} reviews)</span>
          </div>`;

        const isModerator = state.user?.role === 'moderator';
        const list = document.getElementById('reviews-list');
        if (reviews.length === 0) {
          list.innerHTML = '<div class="empty-state">No reviews found for this user.</div>';
          return;
        }

        list.innerHTML = reviews
          .map(
            (r) => `
          <article class="glass-card card-box">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem">
              <span class="badge badge-amber">★ ${r.rating} / 5</span>
              <span class="muted">${new Date(r.createdAt).toLocaleDateString()}</span>
            </div>
            <p style="margin-bottom:0.55rem">${escapeHtml(r.comment || 'No written comment.')}</p>
            <p class="muted" style="margin-bottom:0.7rem">
              Reviewer: <strong>${escapeHtml(r.reviewer?.name || 'Peer')}</strong>
              ${r.session?.skill?.name ? ` • Skill: ${escapeHtml(r.session.skill.name)}` : ''}
            </p>
            ${
              isModerator
                ? `<button type="button" class="btn btn-danger btn-sm" data-delete-review="${r._id}">Delete Review</button>`
                : ''
            }
          </article>`
          )
          .join('');

        if (isModerator) {
          list.querySelectorAll('[data-delete-review]').forEach((btn) => {
            btn.addEventListener('click', async () => {
              try {
                await SkillSwapAPI.request(`/reviews/${btn.dataset.deleteReview}`, {
                  method: 'DELETE',
                });
                showToast('Review deleted and rating recalculated');
                await Promise.all([loadReviews(), loadMe()]);
              } catch (err) {
                showToast(err.message, 'error');
              }
            });
          });
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
    }

    document.getElementById('create-listing-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await SkillSwapAPI.request('/listings', {
          method: 'POST',
          body: JSON.stringify({
            skill: document.getElementById('listing-skill').value,
            type: document.getElementById('listing-type').value,
            level: document.getElementById('listing-level').value,
            mode: document.getElementById('listing-mode').value,
            availability: document.getElementById('listing-availability').value.trim(),
            description: document.getElementById('listing-description').value.trim(),
          }),
        });
        e.target.reset();
        showToast('Listing published!');
        await Promise.all([loadListings(), loadMatches()]);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('edit-listing-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('edit-listing-id').value;
      try {
        await SkillSwapAPI.request(`/listings/${id}`, {
          method: 'PUT',
          body: JSON.stringify({
            level: document.getElementById('edit-listing-level').value,
            mode: document.getElementById('edit-listing-mode').value,
            availability: document.getElementById('edit-listing-availability').value.trim(),
            description: document.getElementById('edit-listing-description').value.trim(),
          }),
        });
        closeModal('edit-listing-modal');
        showToast('Listing updated');
        await Promise.all([loadListings(), loadMatches()]);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('apply-listing-filters').addEventListener('click', () => {
      state.listingsPage = 1;
      loadListings();
    });
    document.getElementById('prev-page-btn').addEventListener('click', () => {
      if (state.listingsPage > 1) {
        state.listingsPage -= 1;
        loadListings();
      }
    });
    document.getElementById('next-page-btn').addEventListener('click', () => {
      if (state.listingsPage < state.listingsTotalPages) {
        state.listingsPage += 1;
        loadListings();
      }
    });

    document.getElementById('reload-matches-btn').addEventListener('click', loadMatches);
    document.getElementById('session-status-filter').addEventListener('change', loadSessions);
    document.getElementById('open-book-modal-btn').addEventListener('click', () => {
      document.getElementById('book-mode').innerHTML =
        '<option value="online">Online</option><option value="offline">Offline</option>';
      openModal('book-modal');
    });

    document.getElementById('export-csv-btn').addEventListener('click', async () => {
      try {
        await SkillSwapAPI.download('/sessions/export/csv', 'skillswap-sessions.csv');
        showToast('CSV exported via Node Transform stream');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('book-session-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await SkillSwapAPI.request('/sessions', {
          method: 'POST',
          body: JSON.stringify({
            teacher: document.getElementById('book-teacher-id').value.trim(),
            skill: document.getElementById('book-skill-id').value,
            date: document.getElementById('book-date').value,
            startTime: document.getElementById('book-time').value,
            durationMinutes: Number(document.getElementById('book-duration').value),
            mode: document.getElementById('book-mode').value,
            notes: document.getElementById('book-notes').value.trim(),
          }),
        });
        closeModal('book-modal');
        e.target.reset();
        showToast('Session booked!');
        await loadSessions();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('review-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await SkillSwapAPI.request('/reviews', {
          method: 'POST',
          body: JSON.stringify({
            session: document.getElementById('review-session-id').value,
            rating: Number(document.getElementById('review-rating').value),
            comment: document.getElementById('review-comment').value.trim(),
          }),
        });
        closeModal('review-modal');
        e.target.reset();
        showToast('Review submitted!');
        await loadReviews();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('load-reviews-btn').addEventListener('click', loadReviews);
    document.getElementById('search-skills-btn').addEventListener('click', loadSkills);
    bindSkillForm(loadSkills);

    document.getElementById('profile-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await SkillSwapAPI.request('/users/me', {
          method: 'PUT',
          body: JSON.stringify({
            name: document.getElementById('prof-name').value.trim(),
            department: document.getElementById('prof-department').value.trim(),
            year: document.getElementById('prof-year').value.trim(),
            bio: document.getElementById('prof-bio').value.trim(),
          }),
        });
        showToast('Profile updated in MongoDB');
        await loadMe();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    async function refreshAll() {
      const allowed = await loadMe();
      if (!allowed) return;
      await Promise.all([loadSkills(), loadListings(), loadMatches(), loadSessions(), loadReviews()]);
    }

    document.getElementById('refresh-all-btn').addEventListener('click', () => {
      refreshAll().then(() => showToast('Workspace refreshed'));
    });

    await refreshAll();
  }

  // =========================================================
  // ADMIN DASHBOARD (admin-dashboard.html) — Admin Only
  // =========================================================
  async function initAdminDashboard() {
    bindTabs();
    bindModals();
    document.getElementById('logout-btn').addEventListener('click', () => SkillSwapAPI.logout());

    const state = {
      user: null,
      users: [],
      skills: [],
      listings: [],
      sessions: [],
      reviews: [],
    };

    async function loadMe() {
      const res = await SkillSwapAPI.request('/auth/me');
      state.user = res.data.user;

      if (state.user.role !== 'admin') {
        window.location.href = '/user-dashboard.html';
        return false;
      }

      document.getElementById('header-user-name').textContent = state.user.name;
      document.getElementById('header-user-role').textContent = state.user.role;
      return true;
    }

    function renderOverviewStats() {
      const activeUsers = state.users.filter((u) => u.isActive).length;
      const offers = state.listings.filter((l) => l.type === 'offer').length;
      const requests = state.listings.filter((l) => l.type === 'request').length;
      const completed = state.sessions.filter((s) => s.status === 'completed').length;
      const pending = state.sessions.filter((s) => s.status === 'pending').length;

      document.getElementById('stat-users-total').textContent = state.users.length;
      document.getElementById('stat-users-sub').textContent =
        `${activeUsers} active • ${state.users.length - activeUsers} inactive`;
      document.getElementById('stat-skills-total').textContent = state.skills.length;
      document.getElementById('stat-listings-total').textContent = state.listings.length;
      document.getElementById('stat-listings-sub').textContent =
        `${offers} offers • ${requests} requests`;
      document.getElementById('stat-sessions-total').textContent = state.sessions.length;
      document.getElementById('stat-sessions-sub').textContent =
        `${completed} completed • ${pending} pending`;
      document.getElementById('stat-reviews-total').textContent = state.reviews.length;
    }

    function renderUsers() {
      const query = (document.getElementById('admin-user-search')?.value || '').trim().toLowerCase();
      const filtered = query
        ? state.users.filter(
            (u) =>
              u.name.toLowerCase().includes(query) ||
              u.email.toLowerCase().includes(query) ||
              u.role.toLowerCase().includes(query)
          )
        : state.users;

      const grid = document.getElementById('admin-users-grid');
      if (filtered.length === 0) {
        grid.innerHTML = '<div class="empty-state">No users match your filter.</div>';
        return;
      }

      grid.innerHTML = filtered
        .map(
          (u) => `
        <article class="glass-card card-box">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.4rem">
            <h4>${escapeHtml(u.name)}</h4>
            <span class="badge ${u.isActive ? 'badge-green' : 'badge-rose'}">
              ${u.isActive ? 'Active' : 'Inactive'}
            </span>
          </div>
          <p class="muted" style="margin-bottom:0.35rem">${escapeHtml(u.email)}</p>
          <p class="muted" style="margin-bottom:0.65rem">
            Role: <strong>${escapeHtml(u.role)}</strong> • ★ ${u.averageRating || 0} (${u.ratingCount || 0})
          </p>
          <div style="display:flex; gap:0.45rem; align-items:center; flex-wrap:wrap">
            <select class="select" style="width:auto; flex:1" data-role-select="${u._id}">
              <option value="student" ${u.role === 'student' ? 'selected' : ''}>student</option>
              <option value="moderator" ${u.role === 'moderator' ? 'selected' : ''}>moderator</option>
              <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>admin</option>
            </select>
            <button type="button" class="btn btn-secondary btn-sm" data-save-role="${u._id}">Set Role</button>
            ${
              u.isActive && u._id !== state.user._id
                ? `<button type="button" class="btn btn-danger btn-sm" data-deactivate-user="${u._id}">Deactivate</button>`
                : ''
            }
          </div>
        </article>`
        )
        .join('');

      grid.querySelectorAll('[data-save-role]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const uid = btn.dataset.saveRole;
          const role = grid.querySelector(`[data-role-select="${uid}"]`).value;
          try {
            await SkillSwapAPI.request(`/users/${uid}/role`, {
              method: 'PUT',
              body: JSON.stringify({ role }),
            });
            showToast('User role updated in MongoDB');
            await loadUsers();
            renderOverviewStats();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });

      grid.querySelectorAll('[data-deactivate-user]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await SkillSwapAPI.request(`/users/${btn.dataset.deactivateUser}`, {
              method: 'DELETE',
            });
            showToast('User deactivated');
            await loadUsers();
            renderOverviewStats();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });
    }

    async function loadUsers() {
      const res = await SkillSwapAPI.request('/users');
      state.users = res.data.users || [];
      renderUsers();
    }

    async function loadSkills() {
      const search = document.getElementById('skill-search-input').value.trim();
      const category = document.getElementById('skill-category-input').value.trim();
      const sort = document.getElementById('skill-sort-select').value;
      const qs = new URLSearchParams({ search, category, sort }).toString();
      const res = await SkillSwapAPI.request(`/skills?${qs}`);
      state.skills = res.data.skills || [];
      renderSkillsGrid(state.skills, true, async () => {
        await loadSkills();
        renderOverviewStats();
      });
    }

    async function loadSessions() {
      const status = document.getElementById('session-status-filter').value;
      const qs = status ? `?status=${encodeURIComponent(status)}` : '';
      const res = await SkillSwapAPI.request(`/sessions${qs}`);
      state.sessions = res.data.sessions || [];
      const container = document.getElementById('admin-sessions-list');

      if (state.sessions.length === 0) {
        container.innerHTML = '<div class="empty-state">No sessions found.</div>';
        return;
      }

      container.innerHTML = state.sessions
        .map((s) => {
          const dateStr = s.date ? new Date(s.date).toISOString().slice(0, 10) : '';
          const attachmentsHtml = renderAttachmentsHtml(s);

          return `
          <article class="glass-card card-box">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem">
              <span class="badge ${SESSION_BADGE_MAP[s.status] || 'badge-purple'}">${escapeHtml(s.status)}</span>
              <span class="muted">${dateStr} • ${escapeHtml(s.startTime)} (${s.durationMinutes}m)</span>
            </div>
            <h4>${escapeHtml(s.skill?.name || 'Skill Session')}</h4>
            <p class="muted" style="margin:0.35rem 0 0.65rem">
              Teacher: <strong>${escapeHtml(s.teacher?.name)}</strong> •
              Learner: <strong>${escapeHtml(s.learner?.name)}</strong> (${escapeHtml(s.mode)})
            </p>
            ${
              ['pending', 'confirmed'].includes(s.status)
                ? `<button type="button" class="btn btn-danger btn-sm" data-cancel-session="${s._id}">Cancel Session</button>`
                : ''
            }
            ${attachmentsHtml}
          </article>`;
        })
        .join('');

      container.querySelectorAll('[data-cancel-session]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await SkillSwapAPI.request(`/sessions/${btn.dataset.cancelSession}/status`, {
              method: 'PUT',
              body: JSON.stringify({ status: 'cancelled' }),
            });
            showToast('Session cancelled by admin');
            await loadSessions();
            renderOverviewStats();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });

      bindAttachmentDownloads(container);
    }

    async function loadListingsModeration() {
      const search = document.getElementById('admin-listing-search').value.trim();
      const qs = new URLSearchParams({ limit: 50, ...(search ? { search } : {}) }).toString();
      const res = await SkillSwapAPI.request(`/listings?${qs}`);
      state.listings = res.data.listings || [];
      const grid = document.getElementById('admin-listings-grid');

      if (state.listings.length === 0) {
        grid.innerHTML = '<div class="empty-state">No listings found.</div>';
        return;
      }

      grid.innerHTML = state.listings
        .map(
          (l) => `
        <article class="glass-card card-box">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-bottom:0.6rem">
            <span class="badge ${l.type === 'offer' ? 'badge-green' : 'badge-amber'}">${escapeHtml(l.type)}</span>
            <span class="badge badge-purple">${escapeHtml(l.level)}</span>
          </div>
          <h4>${escapeHtml(l.skill?.name || 'Skill')}</h4>
          <p class="muted" style="margin:0.3rem 0 0.55rem">
            By <strong>${escapeHtml(l.user?.name || 'Student')}</strong> (${escapeHtml(l.mode)})
          </p>
          <p style="font-size:0.88rem; color:var(--text-secondary); margin-bottom:0.75rem">
            ${escapeHtml(l.description || 'No description')}
          </p>
          <div style="display:flex; gap:0.45rem">
            <button type="button" class="btn btn-secondary btn-sm"
              data-edit-listing="${l._id}"
              data-listing-level="${l.level}"
              data-listing-mode="${l.mode}"
              data-listing-avail="${escapeHtml(l.availability || '')}"
              data-listing-desc="${escapeHtml(l.description || '')}">
              Edit
            </button>
            <button type="button" class="btn btn-danger btn-sm" data-delete-listing="${l._id}">
              Delete
            </button>
          </div>
        </article>`
        )
        .join('');

      grid.querySelectorAll('[data-edit-listing]').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.getElementById('edit-listing-id').value = btn.dataset.editListing;
          document.getElementById('edit-listing-level').value = btn.dataset.listingLevel;
          document.getElementById('edit-listing-mode').value = btn.dataset.listingMode;
          document.getElementById('edit-listing-availability').value = btn.dataset.listingAvail;
          document.getElementById('edit-listing-description').value = btn.dataset.listingDesc;
          openModal('edit-listing-modal');
        });
      });

      grid.querySelectorAll('[data-delete-listing]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await SkillSwapAPI.request(`/listings/${btn.dataset.deleteListing}`, {
              method: 'DELETE',
            });
            showToast('Listing removed');
            await loadListingsModeration();
            renderOverviewStats();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });
    }

    async function loadReviewsModeration() {
      const res = await SkillSwapAPI.request('/reviews');
      state.reviews = res.data.reviews || [];
      const grid = document.getElementById('admin-reviews-grid');

      if (state.reviews.length === 0) {
        grid.innerHTML = '<div class="empty-state">No reviews found.</div>';
        return;
      }

      grid.innerHTML = state.reviews
        .map(
          (r) => `
        <article class="glass-card card-box">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem">
            <span class="badge badge-amber">★ ${r.rating} / 5</span>
            <span class="muted">${new Date(r.createdAt).toLocaleDateString()}</span>
          </div>
          <p style="margin-bottom:0.55rem">${escapeHtml(r.comment || 'No comment')}</p>
          <p class="muted" style="margin-bottom:0.75rem">
            <strong>${escapeHtml(r.reviewer?.name || 'User')}</strong> →
            <strong>${escapeHtml(r.reviewee?.name || 'User')}</strong>
            ${r.session?.skill?.name ? ` • ${escapeHtml(r.session.skill.name)}` : ''}
          </p>
          <button type="button" class="btn btn-danger btn-sm" data-delete-review="${r._id}">
            Delete Review
          </button>
        </article>`
        )
        .join('');

      grid.querySelectorAll('[data-delete-review]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await SkillSwapAPI.request(`/reviews/${btn.dataset.deleteReview}`, {
              method: 'DELETE',
            });
            showToast('Review deleted and rating recalculated');
            await Promise.all([loadReviewsModeration(), loadUsers()]);
            renderOverviewStats();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });
    }

    document.getElementById('admin-user-search').addEventListener('input', renderUsers);
    document.getElementById('search-skills-btn').addEventListener('click', loadSkills);
    bindSkillForm(async () => {
      await loadSkills();
      renderOverviewStats();
    });

    document.getElementById('session-status-filter').addEventListener('change', loadSessions);
    document.getElementById('export-csv-btn').addEventListener('click', async () => {
      try {
        await SkillSwapAPI.download('/sessions/export/csv', 'skillswap-all-sessions.csv');
        showToast('Exported all sessions CSV');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('admin-listing-filter-btn').addEventListener('click', loadListingsModeration);
    document.getElementById('edit-listing-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('edit-listing-id').value;
      try {
        await SkillSwapAPI.request(`/listings/${id}`, {
          method: 'PUT',
          body: JSON.stringify({
            level: document.getElementById('edit-listing-level').value,
            mode: document.getElementById('edit-listing-mode').value,
            availability: document.getElementById('edit-listing-availability').value.trim(),
            description: document.getElementById('edit-listing-description').value.trim(),
          }),
        });
        closeModal('edit-listing-modal');
        showToast('Listing updated');
        await loadListingsModeration();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    async function refreshAll() {
      const allowed = await loadMe();
      if (!allowed) return;
      await Promise.all([
        loadUsers(),
        loadSkills(),
        loadSessions(),
        loadListingsModeration(),
        loadReviewsModeration(),
      ]);
      renderOverviewStats();
    }

    document.getElementById('refresh-all-btn').addEventListener('click', () => {
      refreshAll().then(() => showToast('Admin data refreshed'));
    });

    await refreshAll();
  }

  // Bootstrap
  initVanta();
  if (page === 'home') initHomePage();
  if (page === 'auth') initAuthPage();
  if (page === 'user-dashboard') initUserDashboard();
  if (page === 'admin-dashboard') initAdminDashboard();
})();
