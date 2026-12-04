window.MaintenixRequestModal = (function () {
  const { escapeHtml, formatDate, statusBadge, priorityBadge, toast, showImagePreview, renderIcons } =
    window.MaintenixUI;

  function ensureModalElement() {
    let modal = document.getElementById('mx-request-detail-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'mx-request-detail-modal';
      modal.className = 'modal-backdrop';
      modal.innerHTML = `
        <div class="modal-dialog modal-lg">
          <div class="modal-header">
            <div>
              <h3 id="req-modal-title">Maintenance Request Details</h3>
              <div id="req-modal-sub" class="card-subtitle"></div>
            </div>
            <button type="button" class="btn-ghost btn-sm" id="req-modal-close">&times;</button>
          </div>
          <div class="modal-body" id="req-modal-body"></div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.querySelector('#req-modal-close').addEventListener('click', () => modal.classList.remove('open'));
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('open');
      });
    }
    return modal;
  }

  async function open(requestId, role, onUpdated) {
    const modal = ensureModalElement();
    const body = modal.querySelector('#req-modal-body');
    const titleEl = modal.querySelector('#req-modal-title');
    const subEl = modal.querySelector('#req-modal-sub');

    body.innerHTML = '<div class="loading-box"><div class="spinner"></div><span>Loading request details...</span></div>';
    modal.classList.add('open');

    try {
      const res = await window.MaintenixAPI.get(`/api/maintenance/${requestId}`);
      const { request, updates, assignments } = res.data;

      titleEl.textContent = `${request.request_number} — ${request.title}`;
      subEl.textContent = `Submitted ${formatDate(request.created_at, true)} by ${request.requester_name}`;

      body.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:14px;">
          ${statusBadge(request.status)}
          ${priorityBadge(request.priority)}
          <span class="code-pill">${escapeHtml(request.category_name)}</span>
        </div>

        <div class="form-grid" style="background:var(--bg-muted);padding:14px;border-radius:8px;border:1px solid var(--border-color);margin-bottom:16px;">
          <div>
            <div class="form-hint">Facility Location</div>
            <strong>${escapeHtml(request.facility_name)}</strong> (${escapeHtml(request.facility_code)})<br/>
            <span style="font-size:12px;color:var(--text-secondary);">${escapeHtml(request.building)}, ${escapeHtml(request.floor)}</span>
          </div>
          <div>
            <div class="form-hint">Related Asset</div>
            <strong>${request.asset_name ? escapeHtml(request.asset_name) : 'General Facility Issue'}</strong>
            ${request.asset_code ? `<br/><span class="code-pill">${escapeHtml(request.asset_code)}</span>` : ''}
          </div>
          <div>
            <div class="form-hint">Assigned Technician</div>
            <strong>${request.assigned_staff_name ? escapeHtml(request.assigned_staff_name) : 'Not Assigned Yet'}</strong>
            ${request.assignment_deadline ? `<br/><span style="font-size:12px;color:var(--text-secondary);">Deadline: ${formatDate(request.assignment_deadline, true)}</span>` : ''}
          </div>
          <div>
            <div class="form-hint">Requester Contact</div>
            <strong>${escapeHtml(request.requester_name)}</strong><br/>
            <span style="font-size:12px;color:var(--text-secondary);">${escapeHtml(request.requester_email)}${request.requester_phone ? ' • ' + escapeHtml(request.requester_phone) : ''}</span>
          </div>
        </div>

        <div style="margin-bottom:16px;">
          <h4 style="margin-bottom:6px;">Problem Description</h4>
          <p style="color:var(--text-secondary);white-space:pre-line;">${escapeHtml(request.description)}</p>
          ${
            request.attachment_path
              ? `<div style="margin-top:10px;">
                   <button type="button" class="btn btn-secondary btn-sm view-photo-btn" data-file="${escapeHtml(request.attachment_path)}">
                     <i data-lucide="image"></i> View Submitted Photo
                   </button>
                 </div>`
              : ''
          }
        </div>

        ${
          request.resolution_summary
            ? `<div class="alert alert-success" style="margin-bottom:16px;">
                 <div><strong>Resolution Summary:</strong> ${escapeHtml(request.resolution_summary)}</div>
               </div>`
            : ''
        }

        ${
          request.rejection_reason
            ? `<div class="alert alert-error" style="margin-bottom:16px;">
                 <div><strong>Rejection Reason:</strong> ${escapeHtml(request.rejection_reason)}</div>
               </div>`
            : ''
        }

        <div id="req-modal-actions" style="margin-bottom:18px;"></div>

        ${
          assignments.length
            ? `<div style="margin-bottom:18px;">
                 <h4 style="margin-bottom:8px;">Assignment History</h4>
                 <div class="table-wrap">
                   <table class="data-table">
                     <thead><tr><th>Staff</th><th>Status</th><th>Assigned By</th><th>Assigned At</th><th>Deadline</th></tr></thead>
                     <tbody>
                       ${assignments
                         .map(
                           (a) => `<tr>
                             <td>${escapeHtml(a.staff_name)}</td>
                             <td>${statusBadge(a.status)}</td>
                             <td>${escapeHtml(a.assigned_by_name)}</td>
                             <td>${formatDate(a.assigned_at, true)}</td>
                             <td>${formatDate(a.deadline, true)}</td>
                           </tr>`
                         )
                         .join('')}
                     </tbody>
                   </table>
                 </div>
               </div>`
            : ''
        }

        <div style="margin-bottom:18px;">
          <h4 style="margin-bottom:10px;">Activity &amp; Status Timeline</h4>
          <div class="timeline">
            ${updates
              .map(
                (u) => `
              <div class="timeline-item">
                <div class="timeline-meta">
                  <strong>${escapeHtml(u.author_name)}</strong> (${escapeHtml(u.author_role)}) &bull;
                  ${escapeHtml(u.update_type)} &bull; ${formatDate(u.created_at, true)}
                  ${u.is_internal ? '<span class="badge badge-submitted">Internal</span>' : ''}
                </div>
                ${
                  u.new_status
                    ? `<div style="margin-bottom:4px;">${u.old_status ? statusBadge(u.old_status) + ' &rarr; ' : ''}${statusBadge(u.new_status)}</div>`
                    : ''
                }
                <p style="font-size:13.5px;">${escapeHtml(u.note)}</p>
                ${
                  u.photo_path
                    ? `<img class="timeline-photo view-photo-img" src="/api/uploads/${encodeURIComponent(u.photo_path)}" data-file="${escapeHtml(u.photo_path)}" alt="Repair update photo" />`
                    : ''
                }
              </div>`
              )
              .join('')}
          </div>
        </div>

        <form id="req-comment-form" style="border-top:1px solid var(--border-color);padding-top:14px;">
          <h4 style="margin-bottom:8px;">Add Comment / Progress Note</h4>
          <div class="form-group" style="margin-bottom:10px;">
            <textarea id="req-comment-note" placeholder="Write a comment or work update..." required></textarea>
          </div>
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
            <div style="display:flex;align-items:center;gap:12px;">
              <input type="file" id="req-comment-photo" accept=".jpg,.jpeg,.png,.webp" style="width:auto;" />
              ${
                role !== 'employee'
                  ? `<label style="display:flex;align-items:center;gap:6px;font-weight:400;">
                       <input type="checkbox" id="req-comment-internal" style="width:auto;" /> Internal note
                     </label>`
                  : ''
              }
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Post Update</button>
          </div>
        </form>
      `;

      body.querySelectorAll('.view-photo-btn, .view-photo-img').forEach((el) => {
        el.addEventListener('click', () => showImagePreview(el.dataset.file));
      });

      renderRoleActions(body.querySelector('#req-modal-actions'), request, role, async () => {
        await open(requestId, role, onUpdated);
        if (typeof onUpdated === 'function') onUpdated();
      });

      body.querySelector('#req-comment-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData();
        fd.append('note', body.querySelector('#req-comment-note').value.trim());
        const internalChk = body.querySelector('#req-comment-internal');
        if (internalChk) fd.append('isInternal', internalChk.checked ? 'true' : 'false');
        const photoFile = body.querySelector('#req-comment-photo').files[0];
        if (photoFile) fd.append('photo', photoFile);

        try {
          await window.MaintenixAPI.post(`/api/maintenance/${requestId}/comments`, fd);
          toast('Update posted.', 'success');
          await open(requestId, role, onUpdated);
          if (typeof onUpdated === 'function') onUpdated();
        } catch (err) {
          toast(err.message, 'error');
        }
      });

      renderIcons();
    } catch (err) {
      body.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
    }
  }

  function renderRoleActions(container, request, role, refresh) {
    const status = request.status;
    let html = '';

    if (role === 'admin') {
      const buttons = [];
      if (status === 'Submitted' || status === 'Reopened') {
        buttons.push('<button type="button" class="btn btn-primary btn-sm" data-status="Approved">Approve Request</button>');
        buttons.push('<button type="button" class="btn btn-danger btn-sm" data-status="Rejected">Reject Request</button>');
      }
      if (status === 'Approved') {
        buttons.push('<button type="button" class="btn btn-danger btn-sm" data-status="Rejected">Reject Request</button>');
      }
      if (status === 'Resolved') {
        buttons.push('<button type="button" class="btn btn-success btn-sm" data-status="Closed">Verify &amp; Close</button>');
        buttons.push('<button type="button" class="btn btn-secondary btn-sm" data-status="Reopened">Reopen</button>');
      }
      if (status === 'Closed') {
        buttons.push('<button type="button" class="btn btn-secondary btn-sm" data-status="Reopened">Reopen Request</button>');
      }

      if (buttons.length) {
        html = `
          <div style="padding:12px 14px;border:1px solid var(--border-color);border-radius:8px;background:var(--bg-muted);">
            <div style="font-weight:600;font-size:13px;margin-bottom:8px;">Administrator Workflow Actions</div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;">${buttons.join('')}</div>
          </div>
        `;
      }
    } else if (role === 'staff') {
      if (status === 'Assigned') {
        html = `
          <div style="padding:12px 14px;border:1px solid var(--border-color);border-radius:8px;background:var(--bg-muted);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
            <span style="font-size:13px;">Ready to begin repair work on this task?</span>
            <button type="button" class="btn btn-primary btn-sm" id="staff-start-btn">Start Maintenance Work</button>
          </div>
        `;
      } else if (status === 'In Progress') {
        html = `
          <form id="staff-resolve-form" style="padding:14px;border:1px solid var(--border-color);border-radius:8px;background:var(--bg-muted);">
            <div style="font-weight:600;font-size:13px;margin-bottom:8px;">Complete &amp; Resolve Task</div>
            <div class="form-group" style="margin-bottom:10px;">
              <label for="resolve-summary">Resolution Description <span class="required-mark">*</span></label>
              <textarea id="resolve-summary" placeholder="Describe the repair carried out and test results..." required></textarea>
            </div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
              <input type="file" id="resolve-photo" accept=".jpg,.jpeg,.png,.webp" style="width:auto;" />
              <button type="submit" class="btn btn-success btn-sm">Mark as Resolved</button>
            </div>
          </form>
        `;
      }
    } else if (role === 'employee') {
      if (status === 'Resolved' || status === 'Closed') {
        html = `
          <div style="padding:12px 14px;border:1px solid var(--border-color);border-radius:8px;background:var(--bg-muted);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
            <span style="font-size:13px;">Issue not fully resolved? You can reopen this ticket.</span>
            <button type="button" class="btn btn-secondary btn-sm" data-status="Reopened">Reopen Request</button>
          </div>
        `;
      }
    }

    container.innerHTML = html;

    container.querySelectorAll('[data-status]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const nextStatus = btn.dataset.status;
        const payload = { status: nextStatus };

        if (nextStatus === 'Rejected') {
          const reason = window.prompt('Enter rejection reason:');
          if (!reason || !reason.trim()) return;
          payload.rejectionReason = reason.trim();
        } else if (nextStatus === 'Reopened') {
          const note = window.prompt('Enter reason for reopening:');
          if (!note || !note.trim()) return;
          payload.note = note.trim();
        } else if (nextStatus === 'Closed') {
          payload.note = 'Administrator verified completed work and closed the request.';
        }

        try {
          await window.MaintenixAPI.patch(`/api/maintenance/${request.id}/status`, payload);
          toast(`Request marked as ${nextStatus}.`, 'success');
          await refresh();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });

    const startBtn = container.querySelector('#staff-start-btn');
    if (startBtn) {
      startBtn.addEventListener('click', async () => {
        try {
          await window.MaintenixAPI.patch(`/api/maintenance/${request.id}/status`, {
            status: 'In Progress',
            note: 'Maintenance technician started work on site.',
          });
          toast('Task moved to In Progress.', 'success');
          await refresh();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    }

    const resolveForm = container.querySelector('#staff-resolve-form');
    if (resolveForm) {
      resolveForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData();
        fd.append('status', 'Resolved');
        fd.append('resolutionSummary', container.querySelector('#resolve-summary').value.trim());
        const file = container.querySelector('#resolve-photo').files[0];
        if (file) fd.append('photo', file);

        try {
          await window.MaintenixAPI.patch(`/api/maintenance/${request.id}/status`, fd);
          toast('Task marked as Resolved.', 'success');
          await refresh();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    }
  }

  return { open };
})();
