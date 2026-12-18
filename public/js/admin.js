import { apiRequest } from './api.js';
import { createEl, formatCurrency, initShell, showToast, state, wireDialogLightDismiss } from './app.js';

const ORDER_STATUSES = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
let productsCache = [];

async function loadProductsTable() {
  const container = document.getElementById('admin-products-wrap');
  if (!container) return;

  const { products } = await apiRequest('/api/products?sort=newest');
  productsCache = products;
  container.replaceChildren();

  const tableWrap = createEl('div', { className: 'table-wrap' });
  const table = createEl('table');
  table.append(
    createEl('caption', { className: 'visually-hidden', textContent: 'Manage store products' }),
    createEl('thead', {}, [
      createEl('tr', {}, [
        createEl('th', { scope: 'col', textContent: 'Product' }),
        createEl('th', { scope: 'col', textContent: 'Category' }),
        createEl('th', { scope: 'col', textContent: 'Price' }),
        createEl('th', { scope: 'col', textContent: 'Stock' }),
        createEl('th', { scope: 'col', textContent: 'Featured' }),
        createEl('th', { scope: 'col', textContent: 'Actions' })
      ])
    ])
  );

  const tbody = createEl('tbody');
  for (const p of products) {
    const editBtn = createEl('button', { type: 'button', className: 'btn btn-secondary btn-sm', textContent: 'Edit' });
    editBtn.addEventListener('click', () => openProductEditor(p));

    const delBtn = createEl('button', { type: 'button', className: 'btn btn-danger btn-sm', textContent: 'Delete' });
    delBtn.addEventListener('click', async () => {
      if (!confirm(`Delete "${p.name}"?`)) return;
      await apiRequest(`/api/products/${p._id}`, { method: 'DELETE' });
      showToast('Product deleted.');
      await loadProductsTable();
    });

    tbody.append(
      createEl('tr', {}, [
        createEl('td', { textContent: p.name }),
        createEl('td', { textContent: p.category }),
        createEl('td', { textContent: formatCurrency(p.price) }),
        createEl('td', { textContent: String(p.stock) }),
        createEl('td', { textContent: p.featured ? 'Yes' : 'No' }),
        createEl('td', {}, [createEl('div', { style: 'display: flex; gap: 0.4rem;' }, [editBtn, delBtn])])
      ])
    );
  }

  table.append(tbody);
  tableWrap.append(table);
  container.append(tableWrap);
}

async function loadOrdersTable() {
  const container = document.getElementById('admin-orders-wrap');
  if (!container) return;

  const { orders } = await apiRequest('/api/orders');
  container.replaceChildren();

  if (!orders.length) {
    container.append(createEl('div', { className: 'empty-state', textContent: 'No customer orders yet.' }));
    return;
  }

  const tableWrap = createEl('div', { className: 'table-wrap' });
  const table = createEl('table');
  table.append(
    createEl('caption', { className: 'visually-hidden', textContent: 'Manage customer orders' }),
    createEl('thead', {}, [
      createEl('tr', {}, [
        createEl('th', { scope: 'col', textContent: 'Order #' }),
        createEl('th', { scope: 'col', textContent: 'Customer' }),
        createEl('th', { scope: 'col', textContent: 'Items' }),
        createEl('th', { scope: 'col', textContent: 'Total' }),
        createEl('th', { scope: 'col', textContent: 'Status' })
      ])
    ])
  );

  const tbody = createEl('tbody');
  for (const order of orders) {
    const select = createEl('select', {
      className: 'control',
      style: 'min-block-size: 36px; padding: 0.25rem 0.5rem;',
      'aria-label': `Status for order ${order.orderNumber}`
    });
    for (const status of ORDER_STATUSES) {
      const opt = createEl('option', { value: status, textContent: status });
      if (order.status === status) opt.selected = true;
      select.append(opt);
    }
    select.addEventListener('change', async () => {
      await apiRequest(`/api/orders/${order._id}/status`, {
        method: 'PATCH',
        body: { status: select.value }
      });
      showToast(`Order ${order.orderNumber} marked ${select.value}.`);
    });

    tbody.append(
      createEl('tr', {}, [
        createEl('td', { textContent: order.orderNumber }),
        createEl('td', { textContent: `${order.customer.name} (${order.customer.city})` }),
        createEl('td', { textContent: order.items.map((i) => `${i.name} × ${i.quantity}`).join(', ') }),
        createEl('td', { textContent: formatCurrency(order.total) }),
        createEl('td', {}, [select])
      ])
    );
  }

  table.append(tbody);
  tableWrap.append(table);
  container.append(tableWrap);
}

async function loadMessagesTable() {
  const container = document.getElementById('admin-messages-wrap');
  if (!container) return;

  const { messages } = await apiRequest('/api/contact');
  container.replaceChildren();

  if (!messages.length) {
    container.append(createEl('div', { className: 'empty-state', textContent: 'No contact messages yet.' }));
    return;
  }

  const tableWrap = createEl('div', { className: 'table-wrap' });
  const table = createEl('table');
  table.append(
    createEl('caption', { className: 'visually-hidden', textContent: 'Customer support inquiries' }),
    createEl('thead', {}, [
      createEl('tr', {}, [
        createEl('th', { scope: 'col', textContent: 'From' }),
        createEl('th', { scope: 'col', textContent: 'Subject' }),
        createEl('th', { scope: 'col', textContent: 'Message' }),
        createEl('th', { scope: 'col', textContent: 'Status' })
      ])
    ])
  );

  const tbody = createEl('tbody');
  for (const msg of messages) {
    const toggleBtn = createEl('button', {
      type: 'button',
      className: 'btn btn-secondary btn-sm',
      textContent: msg.status === 'New' ? 'Mark Reviewed' : 'Reopen'
    });
    toggleBtn.addEventListener('click', async () => {
      const nextStatus = msg.status === 'New' ? 'Reviewed' : 'New';
      await apiRequest(`/api/contact/${msg._id}`, {
        method: 'PATCH',
        body: { status: nextStatus }
      });
      await loadMessagesTable();
    });

    tbody.append(
      createEl('tr', {}, [
        createEl('td', { textContent: `${msg.name} (${msg.email})` }),
        createEl('td', { textContent: msg.subject }),
        createEl('td', { textContent: msg.message }),
        createEl('td', {}, [
          createEl('div', { style: 'display: flex; align-items: center; gap: 0.5rem;' }, [
            createEl('span', { className: `status-chip ${msg.status}`, textContent: msg.status }),
            toggleBtn
          ])
        ])
      ])
    );
  }

  table.append(tbody);
  tableWrap.append(table);
  container.append(tableWrap);
}

function openProductEditor(product = null) {
  const dialog = document.getElementById('admin-product-dialog');
  const form = document.getElementById('admin-product-form');
  const title = document.getElementById('admin-dialog-title');
  if (!dialog || !form || !title) return;

  title.textContent = product ? `Edit: ${product.name}` : 'Add New Product';
  form.elements.productId.value = product?._id || '';
  form.elements.name.value = product?.name || '';
  form.elements.category.value = product?.category || 'Mobile Cases';
  form.elements.price.value = product?.price ?? '';
  form.elements.originalPrice.value = product?.originalPrice ?? '';
  form.elements.stock.value = product?.stock ?? 20;
  form.elements.badge.value = product?.badge || '';
  form.elements.image.value = product?.image || '/images/charger-gan.jpg';
  form.elements.description.value = product?.description || '';
  form.elements.specs.value = Array.isArray(product?.specs) ? product.specs.join(', ') : '';
  form.elements.featured.checked = Boolean(product?.featured);

  dialog.showModal();
}

async function boot() {
  await initShell();

  const guard = document.getElementById('admin-guard');
  const content = document.getElementById('admin-content');
  if (!state.user || state.user.role !== 'admin') {
    if (guard) guard.hidden = false;
    if (content) content.hidden = true;
    return;
  }

  if (guard) guard.hidden = true;
  if (content) content.hidden = false;

  const dialog = document.getElementById('admin-product-dialog');
  const form = document.getElementById('admin-product-form');
  const formErr = document.getElementById('admin-product-error');
  wireDialogLightDismiss(dialog);

  document.getElementById('admin-add-product-btn')?.addEventListener('click', () => openProductEditor(null));
  document.getElementById('admin-dialog-close')?.addEventListener('click', () => dialog?.close());

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (formErr) formErr.hidden = true;
    const fd = new FormData(form);
    const productId = fd.get('productId');

    const payload = {
      name: fd.get('name'),
      category: fd.get('category'),
      price: Number(fd.get('price')),
      originalPrice: fd.get('originalPrice') ? Number(fd.get('originalPrice')) : null,
      stock: Number(fd.get('stock')),
      badge: fd.get('badge'),
      image: fd.get('image'),
      description: fd.get('description'),
      specs: String(fd.get('specs') || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      featured: form.elements.featured.checked
    };

    try {
      if (productId) {
        await apiRequest(`/api/products/${productId}`, { method: 'PATCH', body: payload });
        showToast('Product updated.');
      } else {
        await apiRequest('/api/products', { method: 'POST', body: payload });
        showToast('Product added.');
      }
      dialog?.close();
      await loadProductsTable();
    } catch (err) {
      if (formErr) {
        formErr.textContent = err.message;
        formErr.hidden = false;
      }
    }
  });

  await Promise.all([loadProductsTable(), loadOrdersTable(), loadMessagesTable()]);
}

boot();
