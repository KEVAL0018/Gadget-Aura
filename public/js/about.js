import { apiRequest } from './api.js';
import { initShell, showToast } from './app.js';

async function boot() {
  await initShell();

  const form = document.getElementById('contact-form');
  const statusBox = document.getElementById('contact-status');
  const submitBtn = document.getElementById('contact-submit');
  if (!form || !statusBox || !submitBtn) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    statusBox.hidden = true;

    if (!form.checkValidity()) {
      form.querySelector(':invalid')?.focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending...';

    try {
      const fd = new FormData(form);
      const data = await apiRequest('/api/contact', {
        method: 'POST',
        body: {
          name: fd.get('name'),
          email: fd.get('email'),
          subject: fd.get('subject'),
          message: fd.get('message')
        }
      });

      statusBox.className = 'form-alert success';
      statusBox.textContent = data.message;
      statusBox.hidden = false;
      form.reset();
      showToast('Message sent to GadgetAura support.');
    } catch (err) {
      statusBox.className = 'form-alert error';
      statusBox.textContent = err.message || 'Could not send message.';
      statusBox.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Send Message';
    }
  });
}

boot();
