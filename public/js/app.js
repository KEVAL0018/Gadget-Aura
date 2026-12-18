import { apiRequest } from './api.js';

const CART_STORAGE_KEY = 'gadgetaura_cart_v1';

// Feature-detect Popover API polyfill only if missing
if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
  import('https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js').catch(() => {});
}

export const state = {
  user: null,
  cart: loadCart()
};

function loadCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCart() {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(state.cart));
  updateCartCountUI();
}

export function formatCurrency(amount) {
  return `$${Number(amount || 0).toFixed(2)}`;
}

export function createEl(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  for (const [key, val] of Object.entries(attrs)) {
    if (val === undefined || val === null || val === false) continue;
    if (key === 'className') el.className = val;
    else if (key === 'textContent') el.textContent = val;
    else if (key === 'dataset') {
      for (const [dk, dv] of Object.entries(val)) el.dataset[dk] = dv;
    } else if (key === 'disabled' || key === 'required' || key === 'open') {
      if (val) el.setAttribute(key, '');
    } else {
      el.setAttribute(key, String(val));
    }
  }
  for (const child of Array.isArray(children) ? children : [children]) {
    if (child === null || child === undefined) continue;
    el.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return el;
}

/* =========================================================
   Cart Actions
   ========================================================= */
export function addToCart(product, qty = 1) {
  const productId = String(product._id || product.productId);
  if (!productId) return;
  if (product.stock <= 0) {
    showToast('This product is currently out of stock.');
    return;
  }

  const existing = state.cart.find((item) => item.productId === productId);
  if (existing) {
    const nextQty = Math.min(product.stock || 50, existing.quantity + qty);
    existing.quantity = nextQty;
  } else {
    state.cart.push({
      productId,
      name: product.name,
      price: Number(product.price),
      image: product.image,
      stock: Number(product.stock || 20),
      quantity: Math.min(product.stock || 50, qty)
    });
  }

  saveCart();
  showToast(`${product.name} added to cart.`);
}

export function updateCartQty(productId, delta) {
  const item = state.cart.find((i) => i.productId === productId);
  if (!item) return;
  item.quantity += delta;
  if (item.quantity <= 0) {
    state.cart = state.cart.filter((i) => i.productId !== productId);
  } else if (item.stock && item.quantity > item.stock) {
    item.quantity = item.stock;
  }
  saveCart();
  renderCartDialog();
}

export function removeFromCart(productId) {
  state.cart = state.cart.filter((i) => i.productId !== productId);
  saveCart();
  renderCartDialog();
}

export function clearCart() {
  state.cart = [];
  saveCart();
}

export function updateCartCountUI() {
  const totalQty = state.cart.reduce((sum, item) => sum + item.quantity, 0);
  document.querySelectorAll('[data-cart-count]').forEach((badge) => {
    badge.textContent = String(totalQty);
  });
}

/* =========================================================
   Toast Notifications (Popover + Live Region Fallback)
   ========================================================= */
let toastTimer;
export function showToast(message) {
  const dialogOpen = document.querySelector('dialog[open]:not(.drawer)');
  let region = document.getElementById('toast-region');
  if (!region) {
    region = createEl('div', {
      id: 'toast-region',
      className: 'toast-region',
      role: 'region',
      'aria-label': 'Notifications'
    });
    document.body.append(region);
  }

  let announcer = document.getElementById('live-announcer');
  if (!announcer) {
    announcer = createEl('div', {
      id: 'live-announcer',
      className: 'visually-hidden',
      'aria-live': 'polite'
    });
    document.body.append(announcer);
  }

  if (typeof document.ariaNotify === 'function') {
    document.ariaNotify(message);
  } else {
    announcer.textContent = '';
    setTimeout(() => {
      announcer.textContent = message;
    }, 50);
  }

  if (dialogOpen) return;

  region.querySelectorAll('.toast-popover').forEach((node) => {
    if (typeof node.hidePopover === 'function' && node.matches(':popover-open')) {
      node.hidePopover();
    }
    node.remove();
  });

  const toast = createEl('div', { className: 'toast-popover', popover: 'manual' });
  const textSpan = createEl('span', { textContent: message });
  const closeBtn = createEl('button', {
    type: 'button',
    className: 'toast-close',
    textContent: 'Close'
  });
  closeBtn.addEventListener('click', () => {
    if (typeof toast.hidePopover === 'function') toast.hidePopover();
    toast.remove();
  });

  toast.append(textSpan, closeBtn);
  region.append(toast);

  if (typeof toast.showPopover === 'function') {
    toast.showPopover();
  } else {
    toast.classList.add(':popover-open');
  }

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    if (!toast.isConnected) return;
    if (toast.contains(document.activeElement)) return;
    if (typeof toast.hidePopover === 'function' && toast.matches(':popover-open')) {
      toast.hidePopover();
    }
    toast.remove();
  }, 3500);
}

/* =========================================================
   Shared Header, Drawer, Auth State & Modals
   ========================================================= */
export async function refreshAuthUser() {
  try {
    const data = await apiRequest('/api/auth/me');
    state.user = data.user || null;
  } catch {
    state.user = null;
  }
  renderAuthNav();
  return state.user;
}

function renderAuthNav() {
  const desktopContainer = document.getElementById('header-auth-slot');
  const drawerContainer = document.getElementById('drawer-auth-slot');
  const adminLinks = document.querySelectorAll('[data-admin-only]');

  adminLinks.forEach((el) => {
    el.hidden = !(state.user && state.user.role === 'admin');
  });

  const buildAuthNodes = (isDrawer) => {
    const frag = document.createDocumentFragment();
    if (state.user) {
      const accountLink = createEl('a', {
        href: '/login.html',
        className: 'btn btn-secondary btn-sm',
        textContent: isDrawer ? `Account (${state.user.name})` : state.user.name.split(' ')[0]
      });
      const logoutBtn = createEl('button', {
        type: 'button',
        className: 'btn btn-secondary btn-sm',
        textContent: 'Logout'
      });
      logoutBtn.addEventListener('click', async () => {
        await apiRequest('/api/auth/logout', { method: 'POST' });
        state.user = null;
        renderAuthNav();
        showToast('Signed out.');
        if (window.location.pathname.includes('admin.html')) {
          window.location.href = '/login.html';
        }
      });
      frag.append(accountLink, logoutBtn);
    } else {
      const loginLink = createEl('a', {
        href: '/login.html',
        className: 'btn btn-secondary btn-sm',
        textContent: 'Login'
      });
      const signupLink = createEl('a', {
        href: '/login.html?tab=register',
        className: 'btn btn-primary btn-sm',
        textContent: 'Sign Up'
      });
      frag.append(loginLink, signupLink);
    }
    return frag;
  };

  if (desktopContainer) desktopContainer.replaceChildren(buildAuthNodes(false));
  if (drawerContainer) drawerContainer.replaceChildren(buildAuthNodes(true));
}

function setupMobileDrawer() {
  const drawer = document.getElementById('mobile-drawer');
  const openBtn = document.getElementById('drawer-open');
  const closeBtn = document.getElementById('drawer-close');
  if (!drawer || !openBtn || !closeBtn) return;

  const scroller = drawer.querySelector('.drawer-scroller');
  const sheet = drawer.querySelector('.drawer-sheet');
  if (!scroller || !sheet) return;

  async function openDrawer() {
    drawer.showModal();
    if (!CSS.supports('scroll-initial-target', 'nearest')) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
    scroller.scrollTo({ left: 0, behavior: 'auto' });
  }

  function closeDrawer() {
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
  }

  if (!CSS.supports('animation-timeline: scroll()')) {
    scroller.addEventListener('scroll', () => {
      const ratio = 1 - scroller.scrollLeft / Math.max(1, sheet.offsetWidth);
      drawer.style.setProperty('--drawer-backdrop', String(Math.max(0, Math.min(1, ratio))));
    });
  }

  const threshold = Math.max(0.01, 1 / Math.max(320, window.innerWidth));
  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries.at(-1);
      if (!entry) return;
      if (entry.intersectionRatio < threshold && drawer.open) {
        drawer.close();
        openBtn.setAttribute('aria-expanded', 'false');
      } else if (entry.intersectionRatio >= 0.99) {
        openBtn.setAttribute('aria-expanded', 'true');
      }
    },
    { root: drawer, threshold: [threshold, 1] }
  );
  observer.observe(sheet);

  openBtn.addEventListener('click', openDrawer);
  closeBtn.addEventListener('click', closeDrawer);
  drawer.addEventListener('click', (e) => {
    if (!sheet.contains(e.target)) closeDrawer();
  });
  drawer.addEventListener('cancel', (e) => {
    if (e.cancelable) {
      e.preventDefault();
      closeDrawer();
    }
  });
}

/* =========================================================
   Dialog Light-Dismiss Fallback (Safari)
   ========================================================= */
export function wireDialogLightDismiss(dialog) {
  if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
  let pressedOutside = false;
  const isOutside = (e) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  dialog.addEventListener('pointerdown', (e) => {
    pressedOutside = isOutside(e);
  });
  dialog.addEventListener('pointerup', (e) => {
    if (pressedOutside && isOutside(e)) dialog.close();
  });
}

/* =========================================================
   Cart & Checkout Modal Dialog
   ========================================================= */
function ensureCartDialog() {
  let dialog = document.getElementById('cart-dialog');
  if (dialog) return dialog;

  dialog = createEl('dialog', {
    id: 'cart-dialog',
    className: 'modal-dialog',
    closedby: 'any',
    'aria-labelledby': 'cart-dialog-title'
  });

  const header = createEl('div', { className: 'dialog-header' }, [
    createEl('h1', { id: 'cart-dialog-title', textContent: 'Shopping Cart' }),
    createEl('button', {
      type: 'button',
      className: 'btn btn-secondary btn-sm',
      id: 'cart-close-btn',
      textContent: 'Close'
    })
  ]);

  const body = createEl('div', { className: 'dialog-body', id: 'cart-dialog-body' });
  dialog.append(header, body);
  document.body.append(dialog);

  header.querySelector('#cart-close-btn').addEventListener('click', () => dialog.close());
  wireDialogLightDismiss(dialog);
  return dialog;
}

export function openCartDialog() {
  const dialog = ensureCartDialog();
  renderCartDialog();
  dialog.showModal();
}

function renderCartDialog(orderReceipt = null) {
  const body = document.getElementById('cart-dialog-body');
  if (!body) return;
  body.replaceChildren();

  if (orderReceipt) {
    const alertBox = createEl('div', { className: 'form-alert success' }, [
      createEl('strong', { textContent: `Order Confirmed: ${orderReceipt.orderNumber}` }),
      createEl('p', {
        textContent: `Thank you, ${orderReceipt.customer.name}. Your order totaling ${formatCurrency(orderReceipt.total)} has been saved.`
      })
    ]);
    const linksRow = createEl('div', { className: 'hero-cta' }, [
      createEl('a', { href: '/product.html', className: 'btn btn-primary', textContent: 'Continue Shopping' }),
      state.user
        ? createEl('a', { href: '/login.html', className: 'btn btn-secondary', textContent: 'View My Orders' })
        : null
    ]);
    body.append(alertBox, linksRow);
    return;
  }

  if (state.cart.length === 0) {
    body.append(
      createEl('div', { className: 'empty-state' }, [
        createEl('p', { textContent: 'Your shopping cart is empty.' }),
        createEl('a', {
          href: '/product.html',
          className: 'btn btn-primary',
          style: 'margin-top: 1rem;',
          textContent: 'Browse Products'
        })
      ])
    );
    return;
  }

  const list = createEl('ul', { className: 'cart-list' });
  let subtotal = 0;

  for (const item of state.cart) {
    subtotal += item.price * item.quantity;
    const li = createEl('li', { className: 'cart-row' });
    const img = createEl('img', {
      src: item.image,
      alt: item.name,
      width: 64,
      height: 64
    });

    const info = createEl('div', {}, [
      createEl('strong', { textContent: item.name }),
      createEl('div', {
        className: 'hint',
        textContent: `${formatCurrency(item.price)} each`
      }),
      createEl('div', { className: 'qty-controls' }, [
        (() => {
          const dec = createEl('button', {
            type: 'button',
            className: 'qty-btn',
            'aria-label': `Decrease quantity of ${item.name}`,
            textContent: '-'
          });
          dec.addEventListener('click', () => updateCartQty(item.productId, -1));
          return dec;
        })(),
        createEl('span', { textContent: String(item.quantity) }),
        (() => {
          const inc = createEl('button', {
            type: 'button',
            className: 'qty-btn',
            'aria-label': `Increase quantity of ${item.name}`,
            textContent: '+'
          });
          inc.addEventListener('click', () => updateCartQty(item.productId, 1));
          return inc;
        })()
      ])
    ]);

    const rightCol = createEl('div', { style: 'text-align: end;' }, [
      createEl('div', {
        style: 'font-weight: 700; margin-bottom: 0.4rem;',
        textContent: formatCurrency(item.price * item.quantity)
      }),
      (() => {
        const rm = createEl('button', {
          type: 'button',
          className: 'btn btn-danger btn-sm',
          textContent: 'Remove'
        });
        rm.addEventListener('click', () => removeFromCart(item.productId));
        return rm;
      })()
    ]);

    li.append(img, info, rightCol);
    list.append(li);
  }

  const shipping = subtotal >= 50 ? 0 : 5;
  const total = subtotal + shipping;

  const summary = createEl('div', { className: 'cart-summary' }, [
    createEl('div', { className: 'summary-line' }, [
      createEl('span', { textContent: 'Subtotal' }),
      createEl('span', { textContent: formatCurrency(subtotal) })
    ]),
    createEl('div', { className: 'summary-line' }, [
      createEl('span', { textContent: subtotal >= 50 ? 'Shipping (Free over $50)' : 'Standard Shipping' }),
      createEl('span', { textContent: shipping === 0 ? 'Free' : formatCurrency(shipping) })
    ]),
    createEl('div', { className: 'summary-line total' }, [
      createEl('span', { textContent: 'Total' }),
      createEl('span', { textContent: formatCurrency(total) })
    ])
  ]);

  const checkoutForm = buildCheckoutForm(total);
  body.append(list, summary, checkoutForm);
  initAccessibleFormValidation(checkoutForm);
}

function buildCheckoutForm(total) {
  const form = createEl('form', {
    className: 'form-stack',
    id: 'checkout-form',
    novalidate: false
  });
  form.append(createEl('h2', { style: 'font-size: 1.05rem; margin-top: 0.5rem;', textContent: 'Shipping Details' }));

  const u = state.user || {};
  const errBanner = createEl('div', { className: 'form-alert error', hidden: true });
  errBanner.hidden = true;
  form.append(errBanner);

  const mkField = ({ id, name, label, type = 'text', autocomplete, value = '', required = true, pattern, hint, errText }) => {
    const wrap = createEl('div', { className: 'field' });
    wrap.append(createEl('label', { for: id, textContent: required ? `${label} *` : label }));
    if (hint) wrap.append(createEl('span', { id: `${id}-hint`, className: 'hint', textContent: hint }));
    const input = createEl('input', {
      id,
      name,
      type,
      className: 'control',
      value,
      autocomplete,
      required,
      pattern,
      'aria-describedby': hint ? `${id}-hint` : undefined,
      'data-error': `${id}-error`
    });
    const errEl = createEl('div', { id: `${id}-error`, className: 'error-msg', textContent: errText });
    wrap.append(input, errEl);
    return wrap;
  };

  form.append(
    mkField({
      id: 'co-name',
      name: 'name',
      label: 'Full Name',
      autocomplete: 'name',
      value: u.name || '',
      errText: 'Please enter your full name.'
    })
  );

  const row1 = createEl('div', { className: 'field-row' }, [
    mkField({
      id: 'co-email',
      name: 'email',
      label: 'Email',
      type: 'email',
      autocomplete: 'email',
      value: u.email || '',
      errText: 'Enter a valid email address.'
    }),
    mkField({
      id: 'co-phone',
      name: 'phone',
      label: 'Phone Number',
      type: 'tel',
      autocomplete: 'tel',
      value: u.phone || '',
      errText: 'Please enter a phone number.'
    })
  ]);
  form.append(row1);

  const addrWrap = createEl('div', { className: 'field' });
  addrWrap.append(createEl('label', { for: 'co-address', textContent: 'Street Address *' }));
  const addrInput = createEl('textarea', {
    id: 'co-address',
    name: 'address',
    className: 'control',
    autocomplete: 'street-address',
    required: true,
    'data-error': 'co-address-error'
  });
  addrInput.value = u.address || '';
  addrWrap.append(
    addrInput,
    createEl('div', { id: 'co-address-error', className: 'error-msg', textContent: 'Please enter your street address.' })
  );
  form.append(addrWrap);

  const row2 = createEl('div', { className: 'field-row' }, [
    mkField({
      id: 'co-city',
      name: 'city',
      label: 'City',
      autocomplete: 'address-level2',
      value: u.city || '',
      errText: 'Please enter your city.'
    }),
    mkField({
      id: 'co-postal',
      name: 'postalCode',
      label: 'Postal Code',
      autocomplete: 'postal-code',
      required: false,
      value: u.postalCode || '',
      errText: 'Enter a valid postal code.'
    })
  ]);
  form.append(row2);

  const fieldset = createEl('fieldset', { className: 'radio-group' }, [
    createEl('legend', { textContent: 'Payment Method' })
  ]);
  ['Cash on Delivery', 'Card / UPI'].forEach((method, idx) => {
    const label = createEl('label', { className: 'radio-option' });
    const radio = createEl('input', {
      type: 'radio',
      name: 'paymentMethod',
      value: method
    });
    if (idx === 0) radio.checked = true;
    label.append(radio, createEl('span', { textContent: method }));
    fieldset.append(label);
  });
  form.append(fieldset);

  const submitBtn = createEl('button', {
    type: 'submit',
    className: 'btn btn-primary',
    textContent: `Place Order (${formatCurrency(total)})`
  });
  form.append(submitBtn);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errBanner.hidden = true;
    if (!form.checkValidity()) {
      const firstInvalid = form.querySelector(':invalid');
      firstInvalid?.focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Placing Order...';

    try {
      const fd = new FormData(form);
      const payload = {
        customer: {
          name: fd.get('name'),
          email: fd.get('email'),
          phone: fd.get('phone'),
          address: fd.get('address'),
          city: fd.get('city'),
          postalCode: fd.get('postalCode')
        },
        paymentMethod: fd.get('paymentMethod'),
        items: state.cart.map((item) => ({
          productId: item.productId,
          quantity: item.quantity
        }))
      };

      const { order } = await apiRequest('/api/orders', {
        method: 'POST',
        body: payload
      });

      clearCart();
      renderCartDialog(order);
      window.dispatchEvent(new CustomEvent('gadgetaura:order-placed', { detail: order }));
    } catch (err) {
      errBanner.textContent = err.message || 'Unable to place order.';
      errBanner.hidden = false;
      submitBtn.disabled = false;
      submitBtn.textContent = `Place Order (${formatCurrency(total)})`;
    }
  });

  return form;
}

/* =========================================================
   Quick-View Product Modal & Card Renderer
   ========================================================= */
function ensureProductDialog() {
  let dialog = document.getElementById('product-dialog');
  if (dialog) return dialog;

  dialog = createEl('dialog', {
    id: 'product-dialog',
    className: 'modal-dialog',
    closedby: 'any',
    'aria-labelledby': 'product-dialog-title'
  });

  const header = createEl('div', { className: 'dialog-header' }, [
    createEl('h1', { id: 'product-dialog-title', textContent: 'Product Details' }),
    createEl('button', {
      type: 'button',
      className: 'btn btn-secondary btn-sm',
      id: 'product-close-btn',
      textContent: 'Close'
    })
  ]);

  const body = createEl('div', { className: 'dialog-body', id: 'product-dialog-body' });
  dialog.append(header, body);
  document.body.append(dialog);

  header.querySelector('#product-close-btn').addEventListener('click', () => dialog.close());
  wireDialogLightDismiss(dialog);
  return dialog;
}

export function openProductModal(product) {
  const dialog = ensureProductDialog();
  const title = document.getElementById('product-dialog-title');
  const body = document.getElementById('product-dialog-body');
  if (!title || !body) return;

  title.textContent = product.name;
  body.replaceChildren();

  const img = createEl('img', {
    src: product.image,
    alt: product.name,
    width: 520,
    height: 360,
    style: 'width: 100%; max-height: 300px; object-fit: cover; border-radius: 12px; background: #f4f6fb;'
  });

  const priceRow = createEl('div', { className: 'product-price-row' }, [
    createEl('span', { className: 'product-price', textContent: formatCurrency(product.price) }),
    product.originalPrice
      ? createEl('span', { className: 'product-original-price', textContent: formatCurrency(product.originalPrice) })
      : null
  ]);

  const desc = createEl('p', { style: 'color: var(--ink-muted);', textContent: product.description });

  body.append(
    img,
    createEl('div', { className: 'product-category-row' }, [
      createEl('span', { className: 'product-category', textContent: product.category }),
      createEl('span', {
        className: `stock-pill ${product.stock <= 0 ? 'out' : product.stock <= 5 ? 'low' : ''}`,
        textContent: product.stock <= 0 ? 'Out of stock' : `${product.stock} in stock`
      })
    ]),
    priceRow,
    desc
  );

  if (Array.isArray(product.specs) && product.specs.length > 0) {
    const specList = createEl('ul', { style: 'padding-inline-start: 1.25rem; color: var(--ink-muted);' });
    for (const s of product.specs) {
      specList.append(createEl('li', { textContent: s }));
    }
    body.append(createEl('strong', { textContent: 'Key Specifications' }), specList);
  }

  const addBtn = createEl('button', {
    type: 'button',
    className: 'btn btn-primary',
    disabled: product.stock <= 0,
    textContent: product.stock <= 0 ? 'Out of Stock' : 'Add to Cart'
  });
  addBtn.addEventListener('click', () => {
    dialog.close();
    addToCart(product, 1);
  });
  body.append(addBtn);

  dialog.showModal();
}

export function buildProductCard(product) {
  const card = createEl('article', { className: 'product-card' });

  const media = createEl('div', { className: 'product-media' });
  const img = createEl('img', {
    src: product.image,
    alt: product.name,
    width: 400,
    height: 400,
    loading: 'lazy'
  });
  media.append(img);

  if (product.badge) {
    const b = product.badge.toUpperCase();
    const tone = b.includes('%') || b === 'HOT' ? 'hot' : b === 'NEW' ? 'new' : 'default';
    media.append(createEl('span', { className: 'product-badge', dataset: { tone }, textContent: product.badge }));
  }

  const body = createEl('div', { className: 'product-body' });
  const stockLabel =
    product.stock <= 0 ? 'Out of stock' : product.stock <= 5 ? `Only ${product.stock} left` : 'In stock';
  const stockClass = product.stock <= 0 ? 'out' : product.stock <= 5 ? 'low' : '';

  body.append(
    createEl('div', { className: 'product-category-row' }, [
      createEl('span', { className: 'product-category', textContent: product.category }),
      createEl('span', { className: `stock-pill ${stockClass}`, textContent: stockLabel })
    ]),
    createEl('h3', { className: 'product-title', textContent: product.name }),
    createEl('p', { className: 'product-desc', textContent: product.description }),
    createEl('div', { className: 'product-price-row' }, [
      createEl('span', { className: 'product-price', textContent: formatCurrency(product.price) }),
      product.originalPrice
        ? createEl('span', { className: 'product-original-price', textContent: formatCurrency(product.originalPrice) })
        : null
    ])
  );

  const addBtn = createEl('button', {
    type: 'button',
    className: 'btn btn-primary',
    disabled: product.stock <= 0,
    textContent: product.stock <= 0 ? 'Out of Stock' : 'Add to Cart'
  });
  addBtn.addEventListener('click', () => addToCart(product, 1));

  const viewBtn = createEl('button', {
    type: 'button',
    className: 'btn btn-secondary',
    'aria-label': `View details for ${product.name}`,
    textContent: 'Details'
  });
  viewBtn.addEventListener('click', () => openProductModal(product));

  body.append(createEl('div', { className: 'product-actions' }, [addBtn, viewBtn]));
  card.append(media, body);
  return card;
}

/* =========================================================
   Accessible Form Validation (:user-invalid + ARIA sync)
   ========================================================= */
export function initAccessibleFormValidation(root = document) {
  const supportsUserInvalid = CSS.supports('selector(:user-invalid)');
  const flagged = new WeakSet();
  const dirtyMap = new WeakMap();

  const linkError = (el, shown) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute('aria-describedby') || '')
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
    else el.removeAttribute('aria-describedby');
  };

  const syncControl = (el, invalid) => {
    if (!el.matches?.('input, select, textarea')) return;
    if (!supportsUserInvalid) {
      el.classList.toggle('user-invalid-fallback', invalid);
    }
    if (invalid) {
      el.setAttribute('aria-invalid', 'true');
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
      el.setAttribute('aria-invalid', 'false');
      linkError(el, false);
      flagged.delete(el);
    }
  };

  root.querySelectorAll('input, select, textarea').forEach((el) => {
    if (!el.hasAttribute('aria-invalid')) el.setAttribute('aria-invalid', 'false');
  });

  root.addEventListener(
    'blur',
    (e) => {
      const el = e.target;
      if (!el.checkValidity) return;
      if (supportsUserInvalid) {
        syncControl(el, el.matches(':user-invalid'));
      } else {
        const st = dirtyMap.get(el) || { interacted: false, blurred: false };
        st.blurred = true;
        dirtyMap.set(el, st);
        if (st.interacted) syncControl(el, !el.validity.valid);
      }
    },
    true
  );

  root.addEventListener('input', (e) => {
    const el = e.target;
    if (!el.checkValidity) return;
    if (supportsUserInvalid) {
      if (el.hasAttribute('aria-invalid')) syncControl(el, el.matches(':user-invalid'));
    } else {
      const st = dirtyMap.get(el) || { interacted: false, blurred: false };
      st.interacted = true;
      dirtyMap.set(el, st);
      if (st.blurred) syncControl(el, !el.validity.valid);
    }
  });

  root.addEventListener(
    'invalid',
    (e) => {
      const el = e.target;
      if (!supportsUserInvalid) {
        dirtyMap.set(el, { interacted: true, blurred: true });
      }
      syncControl(el, true);
    },
    true
  );

  root.addEventListener(
    'reset',
    (e) => {
      setTimeout(() => {
        for (const el of e.target.elements || []) {
          dirtyMap.delete(el);
          el.classList?.remove('user-invalid-fallback');
          if (el.matches?.('input, select, textarea')) syncControl(el, false);
        }
      });
    },
    true
  );
}

export function wirePasswordToggles(root = document) {
  root.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.togglePassword);
      if (!input) return;
      const showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      btn.setAttribute('aria-pressed', String(!showing));
      btn.textContent = showing ? 'Show' : 'Hide';
    });
  });
}

/* =========================================================
   Boot Shared App Shell
   ========================================================= */
export async function initShell() {
  updateCartCountUI();
  setupMobileDrawer();
  initAccessibleFormValidation(document);
  wirePasswordToggles(document);

  document.querySelectorAll('[data-open-cart]').forEach((btn) => {
    btn.addEventListener('click', openCartDialog);
  });

  await refreshAuthUser();
}
