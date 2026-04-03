/**
 * fennec-rag Documentation — Main Application
 * Single-page documentation viewer with search, TOC, theme, etc.
 */

// ============================================================
// State
// ============================================================
const state = {
  nav: null,
  currentPage: null,
  theme: localStorage.getItem('theme') || 'dark',
  searchIndex: [],
  searchQuery: '',
};

// ============================================================
// DOM References (lazy)
// ============================================================
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// ============================================================
// Init
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
  applyTheme(state.theme);
  await loadNavigation();
  renderSidebar();
  setupSearch();
  setupEventListeners();
  buildSearchIndex();

  // Handle initial route
  const hash = window.location.hash.slice(1);
  if (hash) {
    navigateTo(hash);
  } else {
    showOverview();
  }
});

// ============================================================
// Theme
// ============================================================
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  state.theme = theme;
  localStorage.setItem('theme', theme);
  const btn = $('#theme-toggle');
  if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
}

function toggleTheme() {
  applyTheme(state.theme === 'dark' ? 'light' : 'dark');
}

// ============================================================
// Navigation Data
// ============================================================
async function loadNavigation() {
  const res = await fetch('data/navigation.json');
  state.nav = await res.json();
  document.title = state.nav.title + ' Docs';
}

// ============================================================
// Sidebar
// ============================================================
function renderSidebar() {
  const sidebar = $('#sidebar-nav');
  if (!sidebar || !state.nav) return;

  sidebar.innerHTML = '';
  state.nav.sections.forEach(section => {
    const el = createSectionElement(section);
    sidebar.appendChild(el);
  });
}

function createSectionElement(section) {
  const div = document.createElement('div');
  div.className = 'sidebar-section';
  div.dataset.sectionId = section.id;

  // Header
  const header = document.createElement('div');
  header.className = 'sidebar-section-header';
  header.innerHTML = `
    <span class="sidebar-section-icon">${section.icon}</span>
    <span>${section.title}</span>
    <span class="sidebar-section-arrow">▾</span>
  `;
  header.addEventListener('click', () => toggleSection(div));

  // Items
  const itemsDiv = document.createElement('div');
  itemsDiv.className = 'sidebar-section-items';

  section.items.forEach(item => {
    const a = document.createElement('a');
    a.className = 'sidebar-item';
    a.dataset.id = item.id;
    a.href = `#${item.id}`;

    let badgeHtml = '';
    if (item.badge) {
      badgeHtml = `<span class="sidebar-badge badge-${item.badge}">${item.badge}</span>`;
    }

    a.innerHTML = `<span>${item.title}</span>${badgeHtml}`;

    a.addEventListener('click', (e) => {
      e.preventDefault();
      navigateTo(item.id);
      closeMobileSidebar();
    });

    itemsDiv.appendChild(a);
  });

  // Set initial height for animation
  div.appendChild(header);
  div.appendChild(itemsDiv);

  requestAnimationFrame(() => {
    itemsDiv.style.maxHeight = itemsDiv.scrollHeight + 'px';
  });

  return div;
}

function toggleSection(sectionEl) {
  const items = sectionEl.querySelector('.sidebar-section-items');
  sectionEl.classList.toggle('collapsed');
  if (!sectionEl.classList.contains('collapsed')) {
    items.style.maxHeight = items.scrollHeight + 'px';
  }
}

function setActiveSidebarItem(id) {
  $$('.sidebar-item').forEach(el => el.classList.remove('active'));
  const active = $(`.sidebar-item[data-id="${id}"]`);
  if (active) {
    active.classList.add('active');
    // Ensure section is expanded
    const section = active.closest('.sidebar-section');
    if (section && section.classList.contains('collapsed')) {
      toggleSection(section);
    }
    // Scroll into view
    active.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

// ============================================================
// Navigation / Routing
// ============================================================
function navigateTo(id) {
  if (id === 'overview') { showOverview(); return; }

  const item = findNavItem(id);
  if (!item) { showOverview(); return; }

  if (item.type === 'overview') { showOverview(); return; }

  state.currentPage = item;
  window.location.hash = id;
  setActiveSidebarItem(id);
  loadDocument(item);

  // Update meta
  document.title = `${item.title} — ${state.nav.title} Docs`;
}

function findNavItem(id) {
  for (const section of state.nav.sections) {
    for (const item of section.items) {
      if (item.id === id) return { ...item, sectionTitle: section.title };
    }
  }
  return null;
}

function getPrevNext(id) {
  const allItems = state.nav.sections.flatMap(s => s.items);
  const idx = allItems.findIndex(i => i.id === id);
  return {
    prev: idx > 0 ? allItems[idx - 1] : null,
    next: idx < allItems.length - 1 ? allItems[idx + 1] : null
  };
}

// ============================================================
// Document Loading
// ============================================================
async function loadDocument(item) {
  const main = $('#main-content');
  main.innerHTML = `
    <div class="loading-state">
      <div class="loading-spinner"></div>
      <span>جارٍ التحميل...</span>
    </div>`;

  try {
    const res = await fetch(`docs/${item.file}`);
    if (!res.ok) throw new Error('File not found');
    const markdown = await res.text();
    renderDocument(item, markdown);
  } catch (err) {
    main.innerHTML = `
      <div class="loading-state">
        <span style="font-size:2rem">⚠️</span>
        <p style="color:var(--text-secondary)">تعذّر تحميل الصفحة</p>
      </div>`;
  }
}

function renderDocument(item, markdown) {
  const main = $('#main-content');
  const { prev, next } = getPrevNext(item.id);

  // Convert markdown to HTML using marked
  const html = marked.parse(markdown, {
    gfm: true,
    breaks: false,
    headerIds: true,
    mangle: false
  });

  const breadcrumb = `
    <nav class="doc-breadcrumb">
      <a href="#overview">الرئيسية</a>
      <span class="doc-breadcrumb-sep">›</span>
      <span>${item.sectionTitle}</span>
      <span class="doc-breadcrumb-sep">›</span>
      <span>${item.title}</span>
    </nav>`;

  const footer = `
    <div class="doc-footer">
      ${prev ? `
        <a class="doc-nav-btn" href="#${prev.id}" onclick="navigateTo('${prev.id}');return false;">
          <span class="doc-nav-label">← السابق</span>
          <span class="doc-nav-title">${prev.title}</span>
        </a>` : '<div></div>'}
      ${next ? `
        <a class="doc-nav-btn" href="#${next.id}" onclick="navigateTo('${next.id}');return false;" style="align-items:flex-end">
          <span class="doc-nav-label">التالي →</span>
          <span class="doc-nav-title">${next.title}</span>
        </a>` : '<div></div>'}
    </div>`;

  main.innerHTML = `
    <div class="doc-content">
      <div class="doc-header">${breadcrumb}</div>
      <div class="doc-body" id="doc-body">${html}</div>
      ${footer}
    </div>`;

  // Post-process
  processCodeBlocks();
  processHeadings();
  buildTOC();
  updateReadingProgress();

  // Scroll to top
  window.scrollTo({ top: 0, behavior: 'instant' });
}

// ============================================================
// Overview Page
// ============================================================
function showOverview() {
  state.currentPage = null;
  window.location.hash = 'overview';
  setActiveSidebarItem('overview');
  document.title = `${state.nav.title} Docs`;

  const main = $('#main-content');

  const cards = state.nav.sections.map(s => `
    <div class="module-card" onclick="navigateTo('${s.items[0].id}')">
      <span class="module-card-icon">${s.icon}</span>
      <div class="module-card-title">${s.title}</div>
      <div class="module-card-count">${s.items.length} وحدة</div>
    </div>`).join('');

  main.innerHTML = `
    <div class="doc-content">
      <div class="overview-hero">
        <div class="overview-badge">⚡ مكتبة RAG للغة العربية</div>
        <h1 class="overview-title">Fennec-RAG</h1>
        <p class="overview-subtitle">
          مكتبة Python متكاملة لبناء أنظمة RAG (Retrieval-Augmented Generation) 
          مع دعم أصيل للغة العربية، وأدوات شاملة للتضمين والذاكرة والمراقبة والتقييم.
        </p>
        <div class="overview-cta">
          <button class="btn-primary" onclick="navigateTo('rag-system')">
            🚀 ابدأ الآن
          </button>
          <button class="btn-secondary" onclick="navigateTo('base-embedder')">
            📖 توثيق التضمينات
          </button>
        </div>
      </div>

      <div style="margin-top:var(--sp-10)">
        <h2 style="font-size:1.2rem;font-weight:700;color:var(--text-primary);margin-bottom:var(--sp-5)">
          استكشف الوحدات
        </h2>
        <div class="modules-grid">${cards}</div>
      </div>

      <div style="margin-top:var(--sp-12);padding:var(--sp-6);background:var(--bg-surface);border:1px solid var(--border);border-radius:var(--r-lg)">
        <h3 style="font-size:0.9rem;font-weight:700;color:var(--text-primary);margin-bottom:var(--sp-4)">⚡ تثبيت سريع</h3>
        <div class="code-block-wrapper" style="margin:0">
          <div class="code-block-header">
            <span class="code-block-lang">bash</span>
            <div class="code-block-actions">
              <button class="code-copy-btn" onclick="copyCode(this)">📋 نسخ</button>
            </div>
          </div>
          <pre><code class="language-bash">pip install fennec-rag</code></pre>
        </div>
      </div>
    </div>`;

  // Clear TOC
  $('#toc-list').innerHTML = '';
  $('#toc-container').style.display = 'none';
}

// ============================================================
// Code Block Enhancement
// ============================================================
function processCodeBlocks() {
  const pre = $$('#doc-body pre');
  pre.forEach((preEl) => {
    const code = preEl.querySelector('code');
    if (!code) return;

    // Detect language
    const langClass = [...code.classList].find(c => c.startsWith('language-'));
    const lang = langClass ? langClass.replace('language-', '') : 'code';

    // Apply highlight.js
    if (window.hljs) {
      hljs.highlightElement(code);
    }

    // Wrap in container
    const wrapper = document.createElement('div');
    wrapper.className = 'code-block-wrapper';

    // Add line numbers
    const lines = code.textContent.split('\n');
    const lineNums = lines.map((_, i) => i + 1).join('\n');
    const lineNumEl = document.createElement('div');
    lineNumEl.className = 'line-number';
    lineNumEl.textContent = lineNums;

    // Header
    const header = document.createElement('div');
    header.className = 'code-block-header';
    header.innerHTML = `
      <span class="code-block-lang">${lang}</span>
      <div class="code-block-actions">
        <button class="code-collapse-btn" onclick="toggleCodeCollapse(this)">▼ طي</button>
        <button class="code-copy-btn" onclick="copyCode(this)">📋 نسخ</button>
      </div>`;

    // Insert wrapper
    preEl.parentNode.insertBefore(wrapper, preEl);
    wrapper.appendChild(header);
    preEl.appendChild(lineNumEl);
    wrapper.appendChild(preEl);
  });
}

function copyCode(btn) {
  const pre = btn.closest('.code-block-wrapper').querySelector('pre code');
  const text = pre ? pre.textContent : '';
  navigator.clipboard.writeText(text).then(() => {
    btn.textContent = '✓ تم النسخ';
    btn.classList.add('copied');
    setTimeout(() => {
      btn.textContent = '📋 نسخ';
      btn.classList.remove('copied');
    }, 2000);
  });
}

function toggleCodeCollapse(btn) {
  const wrapper = btn.closest('.code-block-wrapper');
  wrapper.classList.toggle('collapsed');
  btn.textContent = wrapper.classList.contains('collapsed') ? '▲ توسيع' : '▼ طي';
}

// ============================================================
// Headings: Add deep link anchors
// ============================================================
function processHeadings() {
  const headings = $$('#doc-body h1, #doc-body h2, #doc-body h3, #doc-body h4');
  headings.forEach((h) => {
    const id = h.id || slugify(h.textContent);
    h.id = id;

    const anchor = document.createElement('a');
    anchor.href = `#${id}`;
    anchor.style.cssText = 'opacity:0;font-size:0.8em;margin-right:8px;color:var(--text-muted);text-decoration:none;transition:opacity 0.15s';
    anchor.textContent = '#';
    anchor.onclick = (e) => {
      e.preventDefault();
      navigator.clipboard.writeText(window.location.origin + window.location.pathname + '#' + id);
      anchor.textContent = '✓';
      setTimeout(() => anchor.textContent = '#', 1500);
    };

    h.addEventListener('mouseenter', () => anchor.style.opacity = '1');
    h.addEventListener('mouseleave', () => anchor.style.opacity = '0');
    h.prepend(anchor);
  });
}

function slugify(text) {
  return text.trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\u0600-\u06FF-]/g, '')
    .toLowerCase();
}

// ============================================================
// Table of Contents
// ============================================================
function buildTOC() {
  const tocList = $('#toc-list');
  const tocContainer = $('#toc-container');
  const headings = $$('#doc-body h2, #doc-body h3');

  tocList.innerHTML = '';

  if (headings.length === 0) {
    tocContainer.style.display = 'none';
    return;
  }

  tocContainer.style.display = 'block';

  headings.forEach(h => {
    const li = document.createElement('li');
    li.className = `toc-item level-${h.tagName.toLowerCase()}`;
    li.dataset.id = h.id;

    const a = document.createElement('a');
    a.href = `#${h.id}`;
    a.textContent = h.textContent.replace('#', '').trim();
    a.onclick = (e) => {
      e.preventDefault();
      h.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    li.appendChild(a);
    tocList.appendChild(li);
  });

  // Scroll spy
  setupScrollSpy(headings);
}

function setupScrollSpy(headings) {
  if (state._scrollObserver) state._scrollObserver.disconnect();

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        $$('.toc-item').forEach(el => el.classList.remove('active'));
        const tocItem = $(`.toc-item[data-id="${entry.target.id}"]`);
        if (tocItem) tocItem.classList.add('active');
      }
    });
  }, { rootMargin: `-${state.headerHeight || 80}px 0px -60% 0px` });

  headings.forEach(h => observer.observe(h));
  state._scrollObserver = observer;
}

// ============================================================
// Reading Progress Bar
// ============================================================
function updateReadingProgress() {
  const bar = $('#reading-progress');
  if (!bar) return;

  function onScroll() {
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = docHeight > 0 ? (window.scrollY / docHeight) * 100 : 0;
    bar.style.width = progress + '%';
  }

  window.removeEventListener('scroll', state._progressHandler);
  state._progressHandler = onScroll;
  window.addEventListener('scroll', onScroll, { passive: true });
}

// ============================================================
// Search — Full Content Index
// ============================================================

/**
 * Builds a deep search index by fetching every markdown file
 * and extracting: page title, all headings (h2/h3/h4 = functions/methods),
 * and a plain-text excerpt for each heading block.
 */
async function buildSearchIndex() {
  state.searchIndex = [];
  state.searchReady = false;

  const fetchQueue = [];

  state.nav.sections.forEach(section => {
    section.items.forEach(item => {
      if (!item.file) return;
      fetchQueue.push({ item, section });
    });
  });

  // Fetch all files in parallel
  const results = await Promise.allSettled(
    fetchQueue.map(({ item, section }) =>
      fetch(`docs/${item.file}`)
        .then(r => r.ok ? r.text() : '')
        .then(md => ({ item, section, md }))
    )
  );

  results.forEach(result => {
    if (result.status !== 'fulfilled') return;
    const { item, section, md } = result.value;
    if (!md) return;

    // 1. Index the page itself
    const firstLine = md.split('\n').find(l => l.trim());
    const pageTitle = firstLine ? firstLine.replace(/^#+\s*/, '').replace(/[📘🔧⚙️🌐💾🔢🛡️📊⚡🔌]/gu, '').trim() : item.title;

    state.searchIndex.push({
      id: item.id,
      title: item.title || pageTitle,
      section: section.title,
      icon: section.icon,
      type: 'page',
      anchor: null,
      excerpt: extractExcerpt(md, 0),
    });

    // 2. Extract all headings (functions, classes, methods)
    const lines = md.split('\n');
    lines.forEach((line, i) => {
      // Match h2, h3, h4
      const m = line.match(/^(#{2,4})\s+(.+)/);
      if (!m) return;

      const headingText = m[2]
        .replace(/`/g, '')
        .replace(/\*+/g, '')
        .replace(/[📘🔧⚙️🌐💾🔢🛡️📊⚡🔌]/gu, '')
        .trim();

      if (!headingText || headingText.length < 2) return;

      // Get a snippet of the text below the heading
      const snippet = lines.slice(i + 1, i + 5)
        .filter(l => l.trim() && !l.startsWith('#'))
        .join(' ')
        .replace(/[`*_[\]()]/g, '')
        .slice(0, 120);

      const anchor = slugifySearch(headingText);

      state.searchIndex.push({
        id: item.id,
        title: headingText,
        section: item.title,        // parent page as section
        icon: section.icon,
        type: m[1].length === 2 ? 'section' : 'function',
        anchor,
        excerpt: snippet,
      });
    });
  });

  state.searchReady = true;
}

function extractExcerpt(md, startLine) {
  return md.split('\n')
    .slice(startLine)
    .filter(l => l.trim() && !l.startsWith('#') && !l.startsWith('|') && !l.startsWith('```'))
    .slice(0, 2)
    .join(' ')
    .replace(/[`*_[\]()]/g, '')
    .slice(0, 120);
}

function slugifySearch(text) {
  return text.trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\u0600-\u06FF-]/g, '')
    .toLowerCase();
}

function setupSearch() {
  const input = $('#search-input');
  const results = $('#search-results');
  if (!input || !results) return;

  let debounceTimer;

  input.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => performSearch(input.value), 150);
  });

  input.addEventListener('focus', () => {
    if (input.value) performSearch(input.value);
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.header-search')) {
      results.classList.remove('visible');
    }
  });

  // Keyboard shortcut: /
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(e.target.tagName)) {
      e.preventDefault();
      input.focus();
    }
    if (e.key === 'Escape') {
      results.classList.remove('visible');
      input.blur();
    }
    // Arrow keys inside results
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      navigateSearchResults(e.key === 'ArrowDown' ? 1 : -1);
      e.preventDefault();
    }
    if (e.key === 'Enter') {
      const focused = $('.search-result-item.focused');
      if (focused) focused.click();
    }
  });
}

function navigateSearchResults(direction) {
  const items = $$('.search-result-item');
  if (!items.length) return;
  const current = [...items].findIndex(el => el.classList.contains('focused'));
  items.forEach(el => el.classList.remove('focused'));
  const next = Math.max(0, Math.min(items.length - 1, current + direction));
  items[next].classList.add('focused');
  items[next].scrollIntoView({ block: 'nearest' });
}

async function performSearch(query) {
  const results = $('#search-results');
  if (!query.trim()) {
    results.classList.remove('visible');
    return;
  }

  // Show loading if index not ready yet
  if (!state.searchReady) {
    results.innerHTML = `<div class="search-no-results">جارٍ بناء الفهرس...</div>`;
    results.classList.add('visible');
    return;
  }

  const q = query.toLowerCase().trim();

  // Score each item
  const scored = state.searchIndex
    .map(item => {
      const titleLower = item.title.toLowerCase();
      const sectionLower = item.section.toLowerCase();
      const excerptLower = (item.excerpt || '').toLowerCase();

      let score = 0;
      if (titleLower === q) score += 100;                          // exact match
      else if (titleLower.startsWith(q)) score += 60;              // starts with
      else if (titleLower.includes(q)) score += 40;                // contains in title
      if (sectionLower.includes(q)) score += 15;
      if (excerptLower.includes(q)) score += 10;
      if (item.type === 'function') score += 5;                    // boost functions

      return { ...item, score };
    })
    .filter(i => i.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  if (scored.length === 0) {
    results.innerHTML = `<div class="search-no-results">لا توجد نتائج لـ "<strong>${query}</strong>"</div>`;
  } else {
    const typeIcon = { page: '📄', section: '📑', function: '🔧' };

    results.innerHTML = scored.map((item, idx) => `
      <div class="search-result-item ${idx === 0 ? 'focused' : ''}"
           onclick="handleSearchClick('${item.id}', '${item.anchor || ''}')">
        <span class="result-icon">${typeIcon[item.type] || item.icon}</span>
        <div style="flex:1;min-width:0">
          <div class="result-title">${highlight(item.title, query)}</div>
          <div class="result-section">${item.icon} ${highlight(item.section, query)}</div>
          ${item.excerpt ? `<div class="result-excerpt">${highlight(item.excerpt, query)}</div>` : ''}
        </div>
        <span style="font-size:0.65rem;color:var(--text-muted);flex-shrink:0;margin-right:auto">${item.type === 'function' ? 'دالة' : item.type === 'section' ? 'قسم' : 'صفحة'}</span>
      </div>`).join('');
  }

  results.classList.add('visible');
}

function handleSearchClick(pageId, anchor) {
  // Close search
  $('#search-results').classList.remove('visible');
  $('#search-input').value = '';

  // Navigate to page, then scroll to anchor
  navigateTo(pageId);

  if (anchor) {
    // Wait for page to render then scroll
    setTimeout(() => {
      const el = document.getElementById(anchor) ||
                 [...$$('#doc-body h2, #doc-body h3, #doc-body h4')]
                   .find(h => slugifySearch(h.textContent) === anchor);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 400);
  }
}

function highlight(text, query) {
  const re = new RegExp(`(${escapeRe(query)})`, 'gi');
  return text.replace(re, '<span class="search-highlight">$1</span>');
}

function escapeRe(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ============================================================
// Mobile
// ============================================================
function openMobileSidebar() {
  $('#sidebar').classList.add('open');
  $('#sidebar-overlay').classList.add('visible');
  document.body.style.overflow = 'hidden';
}

function closeMobileSidebar() {
  $('#sidebar').classList.remove('open');
  $('#sidebar-overlay').classList.remove('visible');
  document.body.style.overflow = '';
}

// ============================================================
// Event Listeners
// ============================================================
function setupEventListeners() {
  // Theme toggle
  $('#theme-toggle')?.addEventListener('click', toggleTheme);

  // Mobile menu
  $('#mobile-menu-btn')?.addEventListener('click', openMobileSidebar);
  $('#sidebar-overlay')?.addEventListener('click', closeMobileSidebar);

  // Hash change
  window.addEventListener('hashchange', () => {
    const id = window.location.hash.slice(1);
    if (id && id !== state.currentPage?.id) navigateTo(id);
  });
}
