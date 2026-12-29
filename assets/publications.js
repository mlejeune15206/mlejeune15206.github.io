(function(){
  const pubs = Array.isArray(window.PUBLICATIONS) ? window.PUBLICATIONS : [];
  const state = { methodologies: new Set(), applications: new Set(), statuses: new Set(), query: '', pubId: '' };

  const methodologyDisplay = [
    { label: 'Stochastic Programming', matches: ['Stochastic Programming'] },
    { label: 'Chance-Constrained Programming', matches: ['Chance-Constrained Programming'] },
    { label: 'Distributionally Robust Optimization', matches: ['Distributionally Robust Optimization'] },
    { label: 'Decision-Dependent Uncertainty', matches: ['Decision-Dependent Uncertainty'] },
    { label: 'Queueing & Service-System Optimization', matches: ['Queueing Optimization', 'Queueing & Service-System Optimization'] }
  ];

  const applicationDisplay = [
    { label: 'Healthcare & Medical Operations', matches: ['Healthcare & Medical Operations'] },
    { label: 'Energy, Infrastructure & Resilience', matches: ['Energy', 'Infrastructure & Resilience', 'Energy, Infrastructure & Resilience'] },
    { label: 'Wildfire Risk & Resilience', matches: ['Wildfire Risk & Resilience'] },
    { label: 'Transportation & Logistics', matches: ['Transportation & Logistics'] },
    { label: 'Disaster & Humanitarian Response', matches: ['Disaster & Humanitarian Response'] },
    { label: 'Military & Security Operations', matches: ['Military & Security Operations'] },
    { label: 'Finance & Risk', matches: ['Finance & Risk'] },
    { label: 'Supply Chain & Operations', matches: ['Supply Chain & Operations'] }
  ];

  const statusDisplay = [
    { label: 'Featured', key: 'selected' },
    { label: 'Award-winning', key: 'award' },
    { label: 'Journal articles', key: 'journal' },
    { label: 'Manuscripts under review', key: 'review' }
  ];

  const list = document.getElementById('publication-list');
  if (!list) return;
  const count = document.getElementById('pub-count');
  const search = document.getElementById('pub-search');
  const clear = document.getElementById('clear-filters');
  const arr = v => Array.isArray(v) ? v : (v ? [v] : []);
  const norm = s => (s || '').toString().toLowerCase();
  const esc = s => (s ?? '').toString().replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  const publicPubs = pubs.filter(p => p.public !== false && p.display_policy !== 'exclude');
  const numberedPubs = publicPubs.map((p, i) => ({ ...p, website_number: i + 1 }));

  function addChips(containerId, defs, stateKey, valueKey='label') {
    const el = document.getElementById(containerId);
    if (!el) return;
    defs.forEach(def => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'filter-chip';
      button.textContent = def.label;
      button.dataset.value = def[valueKey] || def.label;
      button.addEventListener('click', () => {
        state.pubId = '';
        const val = button.dataset.value;
        state[stateKey].has(val) ? state[stateKey].delete(val) : state[stateKey].add(val);
        button.classList.toggle('active');
        render();
      });
      el.appendChild(button);
    });
  }

  addChips('methodology-filters', methodologyDisplay, 'methodologies');
  addChips('application-filters', applicationDisplay, 'applications');
  addChips('status-filters', statusDisplay, 'statuses', 'key');

  // "All publications": first option; removes every filter and the search text.
  const allChip = document.createElement('button');
  allChip.type = 'button';
  allChip.className = 'filter-chip';
  allChip.textContent = 'All publications';
  allChip.addEventListener('click', clearAll);
  const statusBox = document.getElementById('status-filters');
  if (statusBox) statusBox.prepend(allChip);

  function clearAll() {
    state.methodologies.clear(); state.applications.clear(); state.statuses.clear(); state.query = ''; state.pubId = '';
    if (search) search.value = '';
    document.querySelectorAll('.filter-chip.active').forEach(x => x.classList.remove('active'));
    render();
  }

  function markAllChip() {
    const filtered = state.methodologies.size || state.applications.size || state.statuses.size || state.query || state.pubId;
    allChip.classList.toggle('active', !filtered);
  }


  // v21: preselect filters requested from the Research page.
  const urlParams = new URLSearchParams(window.location.search);

  function activateFromUrl(paramName, stateKey, containerId) {
    const value = urlParams.get(paramName);
    if (!value) return;
    const buttons = [...document.querySelectorAll(`#${containerId} .filter-chip`)];
    const button = buttons.find(b => b.dataset.value === value || b.textContent.trim() === value);
    if (!button) return;
    state[stateKey].add(button.dataset.value);
    button.classList.add('active');
  }

  activateFromUrl('methodology', 'methodologies', 'methodology-filters');
  activateFromUrl('application', 'applications', 'application-filters');
  activateFromUrl('status', 'statuses', 'status-filters');

  // Left menu: highlight the submenu item that opened this list, and unfold its group.
  if (window.location.search) {
    document.querySelectorAll('#quarto-sidebar a.sidebar-link[href*="?"]').forEach(link => {
      if (new URL(link.href).search !== window.location.search) return;
      link.classList.add('menu-current');
      link.setAttribute('aria-current', 'true');
      const group = link.closest('ul.depth2');
      if (!group) return;
      group.classList.add('show');
      document.querySelectorAll(`[data-bs-target="#${group.id}"]`).forEach(t => {
        t.classList.remove('collapsed');
        t.setAttribute('aria-expanded', 'true');
      });
    });
  }

  // ?pub=<record id> shows one paper (used by the Awards & Honors page).
  const requestedPub = urlParams.get('pub');
  if (requestedPub && numberedPubs.some(p => p.id === requestedPub)) state.pubId = requestedPub;

  if (search) {
    search.addEventListener('input', () => {
      state.pubId = '';
      state.query = norm(search.value).trim();
      render();
    });
    search.addEventListener('search', () => {
      state.query = norm(search.value).trim();
      render();
    });
  }
  if (clear) {
    clear.addEventListener('click', clearAll);
  }

  function selectedDef(labels, defs) {
    return defs.filter(def => labels.has(def.label));
  }

  function categoryMatches(recordValues, selectedLabels, defs) {
    if (!selectedLabels.size) return true;
    const selected = selectedDef(selectedLabels, defs);
    return selected.some(def => def.matches.some(m => recordValues.includes(m)));
  }

  function statusMatches(p) {
    if (!state.statuses.size) return true;
    const pt = norm(p.publication_type), st = norm(p.status), awards = arr(p.awards);
    return [...state.statuses].some(s => {
      if (s === 'selected') return !!p.selected;
      if (s === 'award') return awards.length > 0;
      if (s === 'journal') return pt === 'journal_article';
      if (s === 'review') return pt === 'under_review' || st === 'under_review';
      if (s === 'working') return pt === 'working_paper' || st === 'working_paper';
      return true;
    });
  }

  function matches(p) {
    if (state.pubId) return p.id === state.pubId;
    const meth = arr(p.methodologies), apps = arr(p.applications);
    if (!categoryMatches(meth, state.methodologies, methodologyDisplay)) return false;
    if (!categoryMatches(apps, state.applications, applicationDisplay)) return false;
    if (!statusMatches(p)) return false;
    if (state.query) {
      const searchableText = [
        p.title,
        p.venue,
        p.citation_details,
        p.publication_type,
        p.status,
        ...arr(p.authors),
        ...arr(p.keywords),
        ...meth,
        ...apps,
        ...arr(p.optimization_structure),
        ...arr(p.reformulation_approximation),
        ...arr(p.algorithms)
      ]
        .flatMap(v => {
          if (v == null) return [];
          if (typeof v === 'string' || typeof v === 'number') return [String(v)];
          if (typeof v === 'object') return Object.values(v).filter(x => typeof x === 'string' || typeof x === 'number').map(String);
          return [];
        })
        .join(' ')
        .toLowerCase();
      if (!searchableText.includes(state.query.trim())) return false;
    }
    return true;
  }

  function citation(p) {
    const venue = p.venue ? `<em>${esc(p.venue)}</em>` : '';
    const year = p.year ? esc(p.year) : '';
    const details = p.citation_details ? esc(p.citation_details) : '';
    return [venue, year, details].filter(Boolean).join(' · ');
  }

  function publicationLinks(p) {
    const links = [];
    if (p.article_url) {
      links.push(`<a class="pub-external-link" href="${esc(p.article_url)}" target="_blank" rel="noopener">View article ↗</a>`);
    } else if (p.doi) {
      const doi = p.doi.toString().replace(/^https?:\/\/(dx\.)?doi\.org\//i, '');
      links.push(`<a class="pub-external-link" href="https://doi.org/${esc(doi)}" target="_blank" rel="noopener">View article ↗</a>`);
    } else if (p.pdf) {
      links.push(`<a class="pub-external-link" href="${esc(p.pdf)}" target="_blank" rel="noopener">View paper ↗</a>`);
    }
    return links.length ? `<div class="publication-links">${links.join('')}</div>` : '';
  }

  function displayTags(p) {
    const tags = [];
    arr(p.methodologies).forEach(t => tags.push(t === 'Queueing Optimization' ? 'Queueing & Service-System Optimization' : t));
    arr(p.applications).forEach(t => {
      const mapped = (t === 'Energy' || t === 'Infrastructure & Resilience') ? 'Energy, Infrastructure & Resilience' : t;
      if (!tags.includes(mapped)) tags.push(mapped);
    });
    return tags.slice(0, 8);
  }

  function render() {
    markAllChip();
    const filtered = numberedPubs.filter(matches);
    count.textContent = `Showing ${filtered.length} of ${numberedPubs.length} publications`;
    if (state.pubId) {
      const showAll = document.createElement('button');
      showAll.type = 'button';
      showAll.className = 'show-all-pubs';
      showAll.textContent = 'Show all publications';
      showAll.addEventListener('click', () => { state.pubId = ''; render(); });
      count.append(' · ', showAll);
    }
    if (!filtered.length) {
      list.innerHTML = '<div class="no-results">No publications match the current filters.</div>';
      return;
    }
    list.innerHTML = filtered.map(p => {
      const tags = displayTags(p).map(t => `<span class="pub-tag">${esc(t)}</span>`).join('');
      const awardLabels = arr(p.awards).map(a => {
        if (typeof a === 'string') return a.trim();
        if (a && typeof a === 'object') {
          const label = [a.year, a.name || a.award || a.title || a.label]
            .filter(Boolean).join(' ');
          return a.organization ? `${label}, ${a.organization}` : label;
        }
        return '';
      }).filter(Boolean);
      const award = awardLabels.length ? `<div class="pub-award">${awardLabels.map(esc).join(' · ')}</div>` : '';
      const links = publicationLinks(p);
      return `<article class="publication-item"><div class="publication-number">${p.website_number}.</div><div><div class="publication-title">${esc(p.title)}</div><div class="publication-meta">${citation(p)}</div>${links}${award}<div class="publication-tags">${tags}</div></div></article>`;
    }).join('');
  }

  render();
  if (state.pubId) window.addEventListener('load', () => count.scrollIntoView({ block: 'start' }));
})();
