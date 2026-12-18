import { apiRequest } from './api.js';
import { createEl, formatCurrency, initShell, refreshAuthUser, showToast, state } from './app.js';

function switchTab(tabName) {
  const loginTab = document.getElementById('tab-login');
  const registerTab = document.getElementById('tab-register');
  const loginPanel = document.getElementById('panel-login');
  const registerPanel = document.getElementById('panel-register');
  if (!loginTab || !registerTab || !loginPanel || !registerPanel) return;

  const isLogin = tabName === 'login';
  loginTab.setAttribute('aria-selected', String(isLogin));
  registerTab.setAttribute('aria-selected', String(!isLogin));
  loginPanel.hidden = !isLogin;
  registerPanel.hidden = isLogin;
}

async function renderAccountDashboard(user) {
  const guestSection = document.getElementById('guest-auth-section');
  const accountSection = document.getElementById('account-section');
  if (!guestSection || !accountSection) return;

  if (!user) {
    guestSection.hidden = false;
    accountSection.hidden = true;
    return;
  }

  guestSection.hidden = true;
  accountSection.hidden = false;

  const greeting = document.getElementById('account-greeting');
  if (greeting) {
    greeting.textContent = `Welcome, ${user.name}`;
  }

  const adminBanner = document.getElementById('account-admin-link');
  if (adminBanner) {
    adminBanner.hidden = user.role !== 'admin';
  }

  const profileForm = document.getElementById('profile-form');
  if (profileForm) {
    profileForm.elements.name.value = user.name || '';
    profileForm.elements.phone.value = user.phone || '';
    profileForm.elements.address.value = user.address || '';
    profileForm.elements.city.value = user.city || '';
    profileForm.elements.postalCode.value = user.postalCode || '';
  }

  await loadMyOrders();
}

async function loadMyOrders() {
  const ordersWrap = document.getElementById('my-orders-container');
  if (!ordersWrap) return;

  try {
    const { orders } = await apiRequest('/api/orders/my');
    ordersWrap.replaceChildren();

    if (!orders.length) {
      ordersWrap.append(
        createEl('div', { className: 'empty-state' }, [
          createEl('p', { textContent: 'You have not placed any orders yet.' }),
          createEl('a', {
            href: '/product.html',
            className: 'btn btn-primary',
            style: 'margin-top: 0.75rem;',
            textContent: 'Browse Products'
          })
        ])
      );
      return;
    }

    const tableWrap = createEl('div', { className: 'table-wrap' });
    const table = createEl('table');
    table.append(
      createEl('caption', { className: 'visually-hidden', textContent: 'Your order history' }),
      createEl('thead', {}, [
        createEl('tr', {}, [
          createEl('th', { scope: 'col', textContent: 'Order #' }),
          createEl('th', { scope: 'col', textContent: 'Date' }),
          createEl('th', { scope: 'col', textContent: 'Items' }),
          createEl('th', { scope: 'col', textContent: 'Total' }),
          createEl('th', { scope: 'col', textContent: 'Status' })
        ])
      ])
    );

    const tbody = createEl('tbody');
    for (const order of orders) {
      const itemsText = order.items.map((i) => `${i.name} × ${i.quantity}`).join(', ');
      tbody.append(
        createEl('tr', {}, [
          createEl('td', { textContent: order.orderNumber }),
          createEl('td', { textContent: new Date(order.createdAt).toLocaleDateString() }),
          createEl('td', { textContent: itemsText }),
          createEl('td', { textContent: formatCurrency(order.total) }),
          createEl('td', {}, [
            createEl('span', { className: `status-chip ${order.status}`, textContent: order.status })
          ])
        ])
      );
    }

    table.append(tbody);
    tableWrap.append(table);
    ordersWrap.append(tableWrap);
  } catch (err) {
    ordersWrap.replaceChildren(
      createEl('div', { className: 'form-alert error', textContent: err.message })
    );
  }
}

async function boot() {
  await initShell();

  const params = new URLSearchParams(window.location.search);
  if (params.get('tab') === 'register') switchTab('register');

  document.getElementById('tab-login')?.addEventListener('click', () => switchTab('login'));
  document.getElementById('tab-register')?.addEventListener('click', () => switchTab('register'));

  const loginForm = document.getElementById('login-form');
  const loginError = document.getElementById('login-error');
  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.hidden = true;
    if (!loginForm.checkValidity()) {
      loginForm.querySelector(':invalid')?.focus();
      return;
    }
    const btn = loginForm.querySelector('button[type="submit"]');
    btn.disabled = true;

    try {
      const fd = new FormData(loginForm);
      await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { email: fd.get('email'), password: fd.get('password') }
      });
      const user = await refreshAuthUser();
      showToast(`Signed in as ${user.name}.`);
      await renderAccountDashboard(user);
    } catch (err) {
      loginError.textContent = err.message || 'Sign in failed.';
      loginError.hidden = false;
    } finally {
      btn.disabled = false;
    }
  });

  const regForm = document.getElementById('register-form');
  const regError = document.getElementById('register-error');
  regForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    regError.hidden = true;
    if (!regForm.checkValidity()) {
      regForm.querySelector(':invalid')?.focus();
      return;
    }
    const btn = regForm.querySelector('button[type="submit"]');
    btn.disabled = true;

    try {
      const fd = new FormData(regForm);
      await apiRequest('/api/auth/register', {
        method: 'POST',
        body: {
          name: fd.get('name'),
          email: fd.get('email'),
          password: fd.get('password')
        }
      });
      const user = await refreshAuthUser();
      showToast(`Account created! Welcome, ${user.name}.`);
      await renderAccountDashboard(user);
    } catch (err) {
      regError.textContent = err.message || 'Registration failed.';
      regError.hidden = false;
    } finally {
      btn.disabled = false;
    }
  });

  const profileForm = document.getElementById('profile-form');
  const profileStatus = document.getElementById('profile-status');
  profileForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    profileStatus.hidden = true;
    const fd = new FormData(profileForm);
    try {
      const { user } = await apiRequest('/api/auth/profile', {
        method: 'PATCH',
        body: {
          name: fd.get('name'),
          phone: fd.get('phone'),
          address: fd.get('address'),
          city: fd.get('city'),
          postalCode: fd.get('postalCode')
        }
      });
      state.user = user;
      await refreshAuthUser();
      profileStatus.className = 'form-alert success';
      profileStatus.textContent = 'Shipping profile saved.';
      profileStatus.hidden = false;
    } catch (err) {
      profileStatus.className = 'form-alert error';
      profileStatus.textContent = err.message;
      profileStatus.hidden = false;
    }
  });

  await renderAccountDashboard(state.user);
}

boot();
