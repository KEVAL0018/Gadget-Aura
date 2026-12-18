import { apiRequest } from './api.js';
import { buildProductCard, createEl, initShell } from './app.js';

async function loadFeaturedProducts() {
  const grid = document.getElementById('featured-products-grid');
  if (!grid) return;

  try {
    const { products } = await apiRequest('/api/products?featured=true');
    grid.replaceChildren();
    if (!products.length) {
      grid.append(createEl('p', { className: 'empty-state', textContent: 'No featured products available yet.' }));
      return;
    }
    products.slice(0, 6).forEach((product) => {
      grid.append(buildProductCard(product));
    });
  } catch (err) {
    grid.replaceChildren(
      createEl('div', {
        className: 'form-alert error',
        textContent: err.message || 'Unable to load products right now.'
      })
    );
  }
}

async function boot() {
  await initShell();
  await loadFeaturedProducts();

  window.addEventListener('gadgetaura:order-placed', () => {
    loadFeaturedProducts();
  });
}

boot();
