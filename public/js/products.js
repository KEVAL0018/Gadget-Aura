import { apiRequest } from './api.js';
import { buildProductCard, createEl, initShell } from './app.js';

const filterState = {
  category: 'All',
  search: '',
  sort: 'featured'
};

function readQueryParams() {
  const params = new URLSearchParams(window.location.search);
  const cat = params.get('category');
  const q = params.get('search');
  if (cat) filterState.category = cat;
  if (q) filterState.search = q;
}

function updateUrlParams() {
  const params = new URLSearchParams();
  if (filterState.category && filterState.category !== 'All') {
    params.set('category', filterState.category);
  }
  if (filterState.search.trim()) {
    params.set('search', filterState.search.trim());
  }
  const query = params.toString();
  const nextUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
  window.history.replaceState({}, '', nextUrl);
}

function renderCategoryPills(categories) {
  const container = document.getElementById('category-pills');
  if (!container) return;
  container.replaceChildren();

  const allCats = ['All', ...categories];
  for (const cat of allCats) {
    const btn = createEl('button', {
      type: 'button',
      className: 'pill-btn',
      'aria-pressed': String(filterState.category === cat),
      textContent: cat
    });
    btn.addEventListener('click', () => {
      filterState.category = cat;
      updateUrlParams();
      renderCategoryPills(categories);
      loadProducts();
    });
    container.append(btn);
  }
}

async function loadProducts() {
  const grid = document.getElementById('catalog-grid');
  const countEl = document.getElementById('catalog-count');
  if (!grid) return;

  const params = new URLSearchParams();
  if (filterState.category !== 'All') params.set('category', filterState.category);
  if (filterState.search.trim()) params.set('search', filterState.search.trim());
  if (filterState.sort) params.set('sort', filterState.sort);

  try {
    const { products, categories } = await apiRequest(`/api/products?${params.toString()}`);

    if (!document.getElementById('category-pills')?.childElementCount) {
      renderCategoryPills(categories);
    }

    grid.replaceChildren();
    if (countEl) {
      countEl.textContent = `Showing ${products.length} product${products.length === 1 ? '' : 's'}`;
    }

    if (products.length === 0) {
      grid.append(
        createEl('div', { className: 'empty-state', style: 'grid-column: 1 / -1;' }, [
          createEl('p', { textContent: 'No products matched your filter.' }),
          (() => {
            const reset = createEl('button', {
              type: 'button',
              className: 'btn btn-secondary',
              style: 'margin-top: 0.75rem;',
              textContent: 'Reset Filters'
            });
            reset.addEventListener('click', () => {
              filterState.category = 'All';
              filterState.search = '';
              filterState.sort = 'featured';
              const searchInput = document.getElementById('catalog-search');
              const sortSelect = document.getElementById('catalog-sort');
              if (searchInput) searchInput.value = '';
              if (sortSelect) sortSelect.value = 'featured';
              updateUrlParams();
              renderCategoryPills(categories);
              loadProducts();
            });
            return reset;
          })()
        ])
      );
      return;
    }

    products.forEach((product) => grid.append(buildProductCard(product)));
  } catch (err) {
    grid.replaceChildren(
      createEl('div', {
        className: 'form-alert error',
        style: 'grid-column: 1 / -1;',
        textContent: err.message || 'Unable to load products.'
      })
    );
  }
}

async function boot() {
  readQueryParams();
  await initShell();

  const searchForm = document.getElementById('catalog-search-form');
  const searchInput = document.getElementById('catalog-search');
  const sortSelect = document.getElementById('catalog-sort');

  if (searchInput) searchInput.value = filterState.search;
  if (sortSelect) sortSelect.value = filterState.sort;

  searchForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    filterState.search = searchInput?.value || '';
    updateUrlParams();
    loadProducts();
  });

  sortSelect?.addEventListener('change', () => {
    filterState.sort = sortSelect.value;
    loadProducts();
  });

  window.addEventListener('gadgetaura:order-placed', () => {
    loadProducts();
  });

  await loadProducts();
}

boot();
