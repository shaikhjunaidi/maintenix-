window.MaintenixUI = (function () {
  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(dateStr, includeTime = false) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return '—';
    const opts = { year: 'numeric', month: 'short', day: 'numeric' };
    if (includeTime) {
      opts.hour = '2-digit';
      opts.minute = '2-digit';
    }
    return d.toLocaleDateString('en-IN', opts);
  }

  function formatCurrency(amount) {
    if (amount === null || amount === undefined || amount === '') return '—';
    const num = Number(amount);
    if (Number.isNaN(num)) return '—';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(num);
  }

  function slugClass(text) {
    return String(text || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-');
  }

  function statusBadge(status) {
    return `<span class="badge badge-${slugClass(status)}">${escapeHtml(status)}</span>`;
  }

  function priorityBadge(priority) {
    return `<span class="badge badge-${slugClass(priority)}">${escapeHtml(priority)}</span>`;
  }

  function ensureToastContainer() {
    let el = document.getElementById('mx-toast-container');
    if (!el) {
      el = document.createElement('div');
      el.id = 'mx-toast-container';
      el.className = 'toast-container';
      document.body.appendChild(el);
    }
    return el;
  }

  function toast(message, type = 'info') {
    const container = ensureToastContainer();
    const item = document.createElement('div');
    item.className = `toast ${type}`;
    item.innerHTML = `
      <span>${escapeHtml(message)}</span>
      <button type="button" class="btn-ghost btn-sm" aria-label="Dismiss" style="height:22px;padding:0 6px;">&times;</button>
    `;
    item.querySelector('button').addEventListener('click', () => item.remove());
    container.appendChild(item);
    setTimeout(() => {
      if (item.parentNode) item.remove();
    }, 4500);
  }

  function confirmDialog({ title = 'Confirm Action', message, confirmText = 'Confirm', danger = false }) {
    return new Promise((resolve) => {
      let backdrop = document.getElementById('mx-confirm-modal');
      if (!backdrop) {
        backdrop = document.createElement('div');
        backdrop.id = 'mx-confirm-modal';
        backdrop.className = 'modal-backdrop';
        backdrop.innerHTML = `
          <div class="modal-dialog" style="max-width:440px;">
            <div class="modal-header">
              <h3 id="mx-confirm-title"></h3>
              <button type="button" class="btn-ghost btn-sm" data-action="cancel">&times;</button>
            </div>
            <div class="modal-body">
              <p id="mx-confirm-msg" style="color:var(--text-secondary);"></p>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
              <button type="button" class="btn" id="mx-confirm-ok"></button>
            </div>
          </div>
        `;
        document.body.appendChild(backdrop);
      }

      backdrop.querySelector('#mx-confirm-title').textContent = title;
      backdrop.querySelector('#mx-confirm-msg').textContent = message;
      const okBtn = backdrop.querySelector('#mx-confirm-ok');
      okBtn.textContent = confirmText;
      okBtn.className = danger ? 'btn btn-danger' : 'btn btn-primary';

      const cleanup = (result) => {
        backdrop.classList.remove('open');
        okBtn.onclick = null;
        backdrop.querySelectorAll('[data-action="cancel"]').forEach((b) => (b.onclick = null));
        resolve(result);
      };

      okBtn.onclick = () => cleanup(true);
      backdrop.querySelectorAll('[data-action="cancel"]').forEach((b) => {
        b.onclick = () => cleanup(false);
      });
      backdrop.classList.add('open');
    });
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('open');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('open');
  }

  function showImagePreview(filename) {
    if (!filename) return;
    let modal = document.getElementById('mx-img-preview-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'mx-img-preview-modal';
      modal.className = 'modal-backdrop';
      modal.innerHTML = `
        <div class="modal-dialog modal-lg">
          <div class="modal-header">
            <h3>Attachment Preview</h3>
            <button type="button" class="btn-ghost btn-sm" id="mx-img-close">&times;</button>
          </div>
          <div class="modal-body" style="text-align:center;">
            <img id="mx-img-src" src="" alt="Maintenance Attachment" style="max-width:100%;max-height:70vh;border-radius:6px;" />
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.querySelector('#mx-img-close').addEventListener('click', () => modal.classList.remove('open'));
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('open');
      });
    }
    modal.querySelector('#mx-img-src').src = `/api/uploads/${encodeURIComponent(filename)}`;
    modal.classList.add('open');
  }

  function renderIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  function getInitials(name) {
    return String(name || 'U')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('');
  }

  return {
    escapeHtml,
    formatDate,
    formatCurrency,
    statusBadge,
    priorityBadge,
    toast,
    confirmDialog,
    openModal,
    closeModal,
    showImagePreview,
    renderIcons,
    getInitials,
  };
})();
