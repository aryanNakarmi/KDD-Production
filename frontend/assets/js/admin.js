/* ============================================================
   KKD Films Production  -  admin.js (dashboard)
   Handles auth check, tab navigation, CRUD editors with image
   uploads, site-content editing, messages and password change.
   ============================================================ */

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
let expandedService = null;

let DB = null;

/* ---------------- toast & helpers ---------------- */

let toastTimer = null;
function toast(msg, isErr) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.toggle('err', !!isErr);
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

async function saveProfile() {
  const status = $('#profile-status');
  try {
    const result = await api('/api/profile', {
      method: 'PUT',
      body: JSON.stringify({
        name: $('#admin-profile-name').value.trim(),
        email: $('#admin-profile-email').value.trim()
      })
    });
    DB.admin.name = result.name;
    DB.admin.email = result.email;
    $('#adminName').textContent = result.name;
    status.textContent = 'Profile updated ✓';
    status.className = 'form-status ok';
  } catch (err) {
    status.textContent = err.message;
    status.className = 'form-status err';
  }
}

function esc(str) {
  return String(str == null ? '' : str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function imageSrc(value) {
  const src = String(value || '').trim();
  if (!src) return 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  if (/^intent:|^GET\s/i.test(src)) return 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  if (/^(https?:|data:|\/)/i.test(src)) return src;
  return `/uploads/${src.replace(/^uploads[\\/]/i, '').replace(/^[/\\]+/, '')}`;
}

function imageError(event) {
  const image = event.target;
  const placeholder = document.createElement('div');
  placeholder.className = 'image-placeholder';
  placeholder.textContent = 'No image preview';
  image.replaceWith(placeholder);
}

async function api(path, opts) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    ...opts
  });
  let json = {};
  try { json = await res.json(); } catch (e) { /* empty */ }
  if (!res.ok) throw new Error(json.error || 'Request failed');
  return json;
}

/* ---------------- image hang guard ---------------- 
   A remote image that never loads but also never errors (e.g. a blocked
   or stalled host) would keep the browser's page-load spinner going
   forever. After a short budget, swap such images to a placeholder so
   the pending request is aborted and the spinner can finish.          */

const IMG_PLACEHOLDER = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const IMG_HANG_MS = 8000;

function guardRemoteImages() {
  if (!window.MutationObserver) return;
  const guard = (img) => {
    if (!img || img.dataset.guarded) return;
    if (img.loading === 'lazy') return;
    const src = img.getAttribute('src') || '';
    if (!/^https?:/i.test(src)) return;
    img.dataset.guarded = '1';
    const timer = setTimeout(() => {
      if (img.isConnected && !img.complete) img.src = IMG_PLACEHOLDER;
    }, IMG_HANG_MS);
    img.addEventListener('load', () => clearTimeout(timer), { once: true });
    img.addEventListener('error', () => clearTimeout(timer), { once: true });
  };
  const scan = (node) => {
    if (!node || node.nodeType !== 1) return;
    if (node.tagName === 'IMG') guard(node);
    if (node.querySelectorAll) node.querySelectorAll('img').forEach(guard);
  };
  scan(document);
  new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) scan(node);
    }
  }).observe(document.body, { childList: true, subtree: true });
}

/* ---------------- auth ---------------- */

async function boot() {
  try {
    DB = await api('/api/admin');
  } catch (err) {
    window.location.href = '/login';
    return;
  }
  $('#adminName').textContent = DB.admin.name || DB.admin.username || 'admin';
  $('#admin-profile-name').value = DB.admin.name || '';
  $('#admin-profile-email').value = DB.admin.email || '';
  renderAll();
}

/* ---------------- tabs ---------------- */

const TAB_TITLES = {
  overview: ['Overview', 'Everything you need to manage the website.'],
  slides: ['Hero slides', 'The fullscreen images or YouTube videos and headlines on the homepage slider.'],
  services: ['Services', 'Manage service descriptions and photo galleries for each category.'],
  blogs: ['Blogs', 'Create, edit and remove blog articles and their featured images.'],
  messages: ['Messages', 'Enquiries sent through the website contact form.'],
  content: ['Site content', 'Testimonials, stats, contact details and more.'],
  security: ['Security', 'Update your admin password and manage two-factor authentication.']
};

function switchTab(tab) {
  $$('.dash-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  $$('.panel').forEach((p) => p.classList.remove('active'));
  const panel = $('#panel-' + tab);
  if (panel) panel.classList.add('active');
  $('#pageTitle').textContent = TAB_TITLES[tab][0];
  $('#pageSub').textContent = TAB_TITLES[tab][1];
  $('#topActions').innerHTML = '';
  if (tab === 'services') $('#topActions').innerHTML = '<button class="btn btn-solid btn-sm" id="topAddService">+ Add service</button>';
  const tsBtn = $('#topAddService');
  tsBtn && tsBtn.addEventListener('click', createService);

  if (tab === 'blogs') $('#topActions').innerHTML = '<button class="btn btn-solid btn-sm" id="topAddBlog">+ Add post</button>';
  const tbBtn = $('#topAddBlog');
  tbBtn && tbBtn.addEventListener('click', () => openEditor('blogs'))
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------------- badges + overview ---------------- */

function renderAll() {
  const n = (arr) => (arr || []).length;
  $('#bSlides').textContent = n(DB.site.heroSlides);
  $('#bServices').textContent = n(DB.site.services);
  $('#bPosts').textContent = n(DB.blogs);
  $('#bMessages').textContent = n(DB.messages);

  $('#sSlides').textContent = n(DB.site.heroSlides);
  $('#sMessages').textContent = n(DB.messages);

  renderOverviewMessages();
  renderSlides();
  renderServicesAdmin();
  renderBlogsAdmin();
  renderMessages();
  loadContentForm();
}

function renderOverviewMessages() {
  const list = $('#overviewMessages');
  const msgs = (DB.messages || []).slice(0, 3);
  if (!msgs.length) {
    list.innerHTML = '<div class="empty-state"><div class="big">✉</div>No messages yet.</div>';
    return;
  }
  list.innerHTML = msgs.map((m) => `
    <div class="msg-row">
      <div class="msg-head">
        <b>${esc(m.name)}</b>
        <span class="mail">${esc(m.email)}</span>
        <span class="date">${esc(new Date(m.date).toLocaleString())}</span>
      </div>
      <div class="subject">${esc(m.subject || 'No subject')}</div>
      <div class="body">${esc(m.message)}</div>
    </div>`).join('');
}

/* ---------------- editor modal (generic CRUD) ---------------- */

const EDITORS = {
  slides: {
    title: 'Hero slide',
    add: 'Add hero slide',
    fields: [
      { name: 'image', label: 'Background image', type: 'upload' },
      { name: 'videoUrl', label: 'Hero video  -  upload a short clip, or paste a YouTube link', type: 'video' },
      { name: 'title', label: 'Headline' },
      { name: 'subtitle', label: 'Subtitle' },
      { name: 'accent', label: 'Accent line (small text above headline)' }
    ],
    create: (d) => api('/api/slides', { method: 'POST', body: JSON.stringify(d) }),
    update: (id, d) => api('/api/slides/' + id, { method: 'PUT', body: JSON.stringify(d) }),
    remove: (id) => api('/api/slides/' + id, { method: 'DELETE' })
  },
  portfolio: {
    title: 'Portfolio item',
    add: 'Add portfolio item',
    fields: [
      { name: 'image', label: 'Image', type: 'upload' },
      { name: 'title', label: 'Title' },
      { name: 'category', label: 'Service category', type: 'category' },
      { name: 'featured', label: 'Use as landing page representative', type: 'checkbox' },
      { name: 'description', label: 'Description', type: 'textarea' }
    ],
    create: (d) => api('/api/portfolio', { method: 'POST', body: JSON.stringify(d) }),
    update: (id, d) => api('/api/portfolio/' + id, { method: 'PUT', body: JSON.stringify(d) }),
    remove: (id) => api('/api/portfolio/' + id, { method: 'DELETE' })
  },
  projects: {
    title: 'Project',
    add: 'Add project',
    fields: [
      { name: 'image', label: 'Image', type: 'upload' },
      { name: 'title', label: 'Title' },
      { name: 'client', label: 'Client' },
      { name: 'category', label: 'Category' },
      { name: 'year', label: 'Year' },
      { name: 'result', label: 'Outcome (short)' },
      { name: 'description', label: 'Description', type: 'textarea' }
    ],
    create: (d) => api('/api/projects', { method: 'POST', body: JSON.stringify(d) }),
    update: (id, d) => api('/api/projects/' + id, { method: 'PUT', body: JSON.stringify(d) }),
    remove: (id) => api('/api/projects/' + id, { method: 'DELETE' })
  },
  gallery: {
    title: 'Gallery image',
    add: 'Add gallery image',
    fields: [
      { name: 'image', label: 'Image', type: 'upload' },
      { name: 'caption', label: 'Caption' }
    ],
    create: (d) => api('/api/gallery', { method: 'POST', body: JSON.stringify(d) }),
    update: (id, d) => api('/api/gallery/' + id, { method: 'PUT', body: JSON.stringify(d) }),
    remove: (id) => api('/api/gallery/' + id, { method: 'DELETE' })
  },
  blogs: {
    title: 'Blog post',
    add: 'Add blog post',
    fields: [
      { name: 'image', label: 'Featured image', type: 'upload' },
      { name: 'title', label: 'Title' },
      { name: 'excerpt', label: 'Excerpt (short summary)', type: 'textarea' },
      { name: 'content', label: 'Full content (HTML)', type: 'textarea' },
      { name: 'author', label: 'Author (e.g. KKD Films \u2022 4 min read)' },
      { name: 'date', label: 'Date (e.g. July 15, 2026)' }
    ],
    create: (d) => api('/api/blogs', { method: 'POST', body: JSON.stringify(d) }),
    update: (id, d) => api('/api/blogs/' + id, { method: 'PUT', body: JSON.stringify(d) }),
    remove: (id) => api('/api/blogs/' + id, { method: 'DELETE' })
  }
};

let editorState = { kind: null, id: null, item: null };

function openEditor(kind, id, preset) {
  const cfg = EDITORS[kind];
  editorState = { kind, id: id || null, item: preset || null };
  const list = collectionFor(kind);
  if (id) {
    editorState.item = (list || []).find((x) => x.id === id);
    if (!editorState.item) return;
  }
  $('#modalTitle').textContent = id ? 'Edit ' + cfg.title : cfg.add;
  $('#modalSub').textContent = id ? 'Update the details below.' : 'Fill in the details below.';
  $('#modalBody').innerHTML = cfg.fields.map((f) => fieldHtml(f, editorState.item)).join('');
  $('#modalBack').classList.add('open');
  $('#modalBack').classList.toggle('blog-modal', kind === 'blogs');
  initUploadRows();
  // Initialize Quill for blog content
  if (kind === 'blogs') {
    if (window._blogQuill) {
      window._blogQuill?.destroy();
      window._blogQuill = null;
    }
    const qlContainer = $('#ql-content');
    if (qlContainer) {
      window._blogQuill = new Quill('#ql-content', {
        theme: 'snow',
        modules: {
          toolbar: [
            [{ header: [1, 2, 3, false] }],
            ['bold', 'italic', 'underline'],
            [{ list: 'ordered' }, { list: 'bullet' }],
            ['link', 'image'],
            ['clean']
          ]
        }
      });
      // If editing, set the content
      if (editorState.item && editorState.item.content) {
        window._blogQuill.root.innerHTML = editorState.item.content;
      }
    }
  }
}

function collectionFor(kind) {
  if (kind === 'slides') return DB.site.heroSlides;
  if (kind === 'gallery') return DB.site.gallery;
  return DB[kind] || [];
}

function fieldHtml(f, item) {
  const val = item ? item[f.name] || '' : '';
  if (f.type === 'checkbox') {
    return `<div class="field full checkbox-field"><label><input type="checkbox" data-field="${f.name}" ${val ? 'checked' : ''}> ${esc(f.label)}</label></div>`;
  }
  if (f.type === 'textarea') {
    if (f.name === 'content') {
      return `<div class="field full"><label>${esc(f.label)}</label><div id="ql-content" class="ql-editor-container">${val || '<p><br></p>'}</div></div>`;
    }
    const content = esc(val);
    return `<div class="field full"><label>${esc(f.label)}</label><textarea rows="3" data-field="${f.name}">${content}</textarea></div>`;
  }
  if (f.type === 'upload') {
    return `
      <div class="field full">
        <label>${esc(f.label)}</label>
        <div class="upload-row">
          ${val ? `<img class="preview" src="${esc(imageSrc(val))}" onerror="imageError(event)" alt="preview">` : '<div class="image-placeholder preview">No image selected</div>'}
          <div style="flex:1;min-width:200px">
            <input type="hidden" data-field="${f.name}" value="${esc(val)}">
            <input id="upload-${f.name}" type="file" accept="image/*" data-upload="${f.name}">
            <label class="btn btn-ghost btn-sm file-input" for="upload-${f.name}">📁 Choose image</label>
          </div>
        </div>
      </div>`;
  }
  if (f.type === 'video') {
    // A pasted link and an uploaded clip share one field: the front end plays a
    // direct file natively and frames a YouTube link.
    const asFile = /\.(mp4|m4v|webm|ogv|ogg)$/i.test(String(val).split('?')[0]);
    let preview;
    if (asFile) {
      preview = `<video class="preview" src="${esc(imageSrc(val))}" muted loop playsinline preload="metadata"></video>`;
    } else if (val) {
      preview = `<div class="image-placeholder preview">${/youtu/i.test(val) ? 'YouTube link' : 'Video link'}</div>`;
    } else {
      preview = '<div class="image-placeholder preview">No video yet</div>';
    }
    return `
      <div class="field full">
        <label>${esc(f.label)}</label>
        <div class="upload-row">
          ${preview}
          <div style="flex:1;min-width:220px">
            <input data-field="${f.name}" placeholder="YouTube link, or upload a clip below" value="${esc(val)}">
            <input id="upload-${f.name}" type="file" accept="video/mp4,video/webm,video/ogg,video/x-m4v" data-upload="${f.name}">
            <label class="btn btn-ghost btn-sm file-input" for="upload-${f.name}">📁 Upload video (mp4 / webm)</label>
          </div>
        </div>
      </div>`;
  }
  if (f.type === 'category') {
    const serviceNames = (DB.site.services || []).map((s) => s.title).filter(Boolean);
    const categories = [...new Set([...serviceNames, val].filter(Boolean))];
    return `<div class="field"><label>${esc(f.label)}</label><select data-field="${f.name}"><option value="">Select a service</option>${categories.map((category) => `<option value="${esc(category)}" ${category === val ? 'selected' : ''}>${esc(category)}</option>`).join('')}</select></div>`;
  }
  return `<div class="field"><label>${esc(f.label)}</label><input data-field="${f.name}" placeholder="${esc(f.placeholder || '')}" value="${esc(val)}"></div>`;
}

function closeModal() {
  $('#modalBack').classList.remove('open');
  // Destroy Quill instance when closing modal
  if (window._blogQuill) {
    window._blogQuill = null;
  }
}

async function saveEditor() {
  const cfg = EDITORS[editorState.kind];
  const data = {};
  $$('#modalBody [data-field]').forEach((el) => {
    data[el.dataset.field] = el.type === 'checkbox' ? el.checked : el.value.trim();
  });
  // Get content from Quill editor if it's a blog
  if (editorState.kind === 'blogs' && window._blogQuill) {
    data.content = window._blogQuill.root.innerHTML;
  }
  // A hero slide can be a background image or a YouTube video, so only ask for
  // an image when no video link was given either.
  if (editorState.kind === 'slides' && !data.image && !data.videoUrl) {
    toast('Add a background image or a YouTube link for this slide.', true);
    return;
  }
  if (cfg.fields.some((f) => f.type === 'upload') && !data.image &&
      editorState.kind !== 'blogs' && editorState.kind !== 'slides') {
    toast('Please provide an image (upload or URL).', true);
    return;
  }
  if (!data.title && editorState.kind !== 'gallery') {
    toast('Title is required.', true);
    return;
  }
  if (editorState.kind === 'portfolio' && !data.category) {
    toast('Please select a service category.', true);
    return;
  }
  const btn = $('#modalSave');
  btn.disabled = true;
  try {
    if (editorState.id) {
      await cfg.update(editorState.id, data);
      toast('Updated ✓');
    } else {
      await cfg.create(data);
      toast('Added ✓');
    }
    DB = await api('/api/admin');
    closeModal();
    renderAll();
  } catch (err) {
    toast(err.message, true);
  } finally {
    btn.disabled = false;
  }
}

/* ---------------- uploads ---------------- */

function initUploadRows() {
  $$('[data-upload]').forEach((input) => {
    input.addEventListener('change', async () => {
      const file = input.files[0];
      if (!file) return;
      const row = input.closest('.upload-row');
      const btn = row.querySelector('label.file-input');
      const isVideo = /^video\//i.test(file.type);
      // One code path for both: the preview is an <img> for a photo and a
      // <video> for a clip, since a video cannot render in an <img>.
      let media = row.querySelector('img.preview, video.preview');
      if (!media) {
        media = document.createElement(isVideo ? 'video' : 'img');
        media.className = 'preview';
        if (isVideo) {
          media.muted = true;
          media.loop = true;
          media.playsInline = true;
        } else {
          media.alt = 'preview';
        }
        row.querySelector('.image-placeholder')?.replaceWith(media);
      }
      const original = btn ? btn.textContent : 'Choose image';
      if (btn) btn.textContent = 'Uploading…';
      if (media) {
        if (media.dataset.objectUrl) URL.revokeObjectURL(media.dataset.objectUrl);
        media.dataset.objectUrl = URL.createObjectURL(file);
        media.src = media.dataset.objectUrl;
      }
      try {
        const fd = new FormData();
        fd.append('image', file);
        const res = await fetch('/api/upload', { method: 'POST', body: fd, credentials: 'include' });
        const json = await res.json();
        if (res.status === 401) {
          window.location.href = '/login';
          return;
        }
        if (!res.ok) throw new Error(json.error || `Upload failed (${res.status})`);
        const urlInput = row.querySelector('input[data-field]');
        urlInput.value = json.url;
        if (media) {
          if (media.dataset.objectUrl) URL.revokeObjectURL(media.dataset.objectUrl);
          delete media.dataset.objectUrl;
          media.src = json.url;
        }
        input.value = '';
        toast(isVideo ? 'Video uploaded  -  click Save ✓' : 'Image uploaded ✓');
      } catch (err) {
        toast(err.message, true);
      } finally {
        if (btn) btn.textContent = original;
      }
    });
  });
}

/* ---------------- list renderers ---------------- */

function renderSlides() {
  const items = DB.site.heroSlides || [];
  $('#slidesList').innerHTML = items.length ? items.map((s) => `
    <div class="item-row">
      ${s.image
        ? `<img class="thumb" src="${esc(imageSrc(s.image))}" onerror="imageError(event)" alt="">`
        : `<div class="thumb thumb-video" title="${/youtu/i.test(s.videoUrl || '') ? 'YouTube video' : 'Uploaded video'}">▶</div>`}
      <div class="meta">
        <h4>${esc(s.title || '(no title)')}</h4>
        <p>${esc(s.subtitle || '')} ${s.accent ? ' -  ' + esc(s.accent) : ''}${s.videoUrl ? ' -  ▶ ' + (/youtu/i.test(s.videoUrl) ? 'YouTube video' : 'uploaded video') : ''}</p>
      </div>
      <div class="actions">
        <button class="btn btn-ghost btn-sm" data-edit-slide="${esc(s.id)}">Edit</button>
        <button class="btn btn-danger btn-sm" data-del-slide="${esc(s.id)}">Delete</button>
      </div>
    </div>`).join('')
    : '<div class="empty-state"><div class="big">◈</div>No hero slides yet  -  add your first one.</div>';
}

function renderServicesAdmin() {
  const services = DB.site.services || [];
  const expanded = expandedService;
  $('#servicesList').innerHTML = services.map((s, i) => {
    const idx = i;
    const isOpen = expanded === idx;
    const gallery = s.gallery || [];
    return `
    <div class="service-admin-card${isOpen ? ' open' : ''}">
      <div class="service-admin-header" data-toggle-service="${idx}">
        <div class="meta">
          <span class="svc-num-badge">${esc(s.num || String(i + 1).padStart(2, '0'))}</span>
          <div>
            <h4>${esc(s.title)}</h4>
            <p>${esc((s.description || '').slice(0, 80))}${(s.description || '').length > 80 ? '…' : ''}</p>
          </div>
        </div>
        <div class="svc-meta-right">
          <span class="svc-gallery-count">${gallery.length} image${gallery.length === 1 ? '' : 's'}</span>
          <button class="btn btn-ghost btn-sm" data-edit-service="${idx}" title="Edit service">Edit</button>
          <button class="btn btn-danger btn-sm" data-del-service="${idx}" title="Delete service">Delete</button>
          <span class="svc-chevron">${isOpen ? '▾' : '▸'}</span>
        </div>
      </div>
      ${isOpen ? `
      <div class="service-admin-body">
        <div class="svc-edit-form">
          <div class="field"><label>Service title</label><input data-svc-field="title" data-svc-idx="${idx}" value="${esc(s.title || '')}" placeholder="Service name"></div>
          <div class="field full"><label>Description</label><textarea rows="2" data-svc-field="description" data-svc-idx="${idx}" placeholder="Describe this service">${esc(s.description || '')}</textarea></div>
          <p class="content-help" style="grid-column:1/-1">The representative image for this service is chosen from its photo gallery below: click <b>☆ Make representative</b> on the image you want the landing pages to use.</p>
          <a class="btn btn-ghost btn-sm" href="/service/${String(s.title || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-')}/" target="_blank" rel="noopener">Preview service page ↗</a>
          <button class="btn btn-solid btn-sm" data-save-service="${idx}">Save service</button>
        </div>
        <div class="svc-gallery-section">
          <div class="svc-gallery-header">
            <h5>Photo gallery (${gallery.length} images)</h5>
            <button class="btn btn-solid btn-sm" data-open-gal-modal="${idx}">+ Add image</button>
          </div>
          <div class="svc-gallery-grid">
            ${gallery.map((g) => `
              <div class="svc-gallery-item${g.featured ? ' is-representative' : ''}">
                ${g.featured ? '<span class="svc-rep-badge">★ Representative</span>' : ''}
                <img src="${esc(imageSrc(g.image))}" onerror="imageError(event)" alt="${esc(g.name || '')}">
                <div class="svc-gallery-item-info">
                  <span class="svc-gal-thumb-label">${esc(g.name || 'Untitled')}</span>${g.videoUrl ? ' <span class="svc-video-chip">▶ Video</span>' : ''}
                  <button class="btn btn-sm ${g.featured ? 'btn-solid' : 'btn-ghost'}" data-set-svc-rep="${idx}" data-img-id="${esc(g.id)}" title="Use this image on the landing pages">${g.featured ? '★ Representative' : '☆ Make representative'}</button>
                  <button class="btn btn-ghost btn-sm" data-edit-svc-gallery="${idx}" data-img-id="${esc(g.id)}">Edit</button>
                  <button class="btn btn-danger btn-sm" data-del-svc-gallery="${idx}" data-img-id="${esc(g.id)}">✕</button>
                </div>
              </div>`).join('')}
            ${gallery.length === 0 ? '<div class="empty-state" style="padding:20px">No gallery images yet.</div>' : ''}
          </div>
        </div>
      </div>` : ''}
    </div>`;
  }).join('') || '<div class="empty-state"><div class="big">◆</div>No services yet  -  add your first service.</div>';
}

async function saveService(idx) {
  const services = DB.site.services || [];
  const svc = services[idx];
  if (!svc) return;
  const body = {};
  $$(`[data-svc-field][data-svc-idx="${idx}"]`).forEach((el) => {
    body[el.dataset.svcField] = el.value.trim();
  });
  try {
    await api(`/api/services/${idx}`, { method: 'PUT', body: JSON.stringify(body) });
    DB = await api('/api/admin');
    toast('Service saved ✓');
    renderServicesAdmin();
  } catch (err) {
    toast(err.message, true);
  }
}

async function createService() {
  const title = prompt('Service name:');
  if (!title) return;
  try {
    await api('/api/services', { method: 'POST', body: JSON.stringify({ title }) });
    DB = await api('/api/admin');
    expandedService = (DB.site.services || []).length - 1;
    toast('Service added ✓');
    renderServicesAdmin();
  } catch (err) {
    toast(err.message, true);
  }
}

async function deleteService(idx) {
  const services = DB.site.services || [];
  const svc = services[idx];
  if (!svc) return;
  if (!confirm(`Delete "${svc.title}"? This will also remove its gallery images.`)) return;
  try {
    await api(`/api/services/${idx}`, { method: 'DELETE' });
    DB = await api('/api/admin');
    expandedService = null;
    toast('Service deleted ✓');
    renderServicesAdmin();
  } catch (err) {
    toast(err.message, true);
  }
}

async function addServiceGalleryImage(idx, file) {
  const services = DB.site.services || [];
  const svc = services[idx];
  if (!svc) return;
  let imageUrl = '';
  if (file) {
    const fd = new FormData();
    fd.append('image', file);
    try {
      const res = await fetch('/api/upload', { method: 'POST', body: fd, credentials: 'include' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Upload failed');
      imageUrl = json.url;
    } catch (err) {
      toast(err.message, true);
      return;
    }
  }
  if (!imageUrl) {
    imageUrl = prompt('Enter image URL:');
    if (!imageUrl) return;
  }
  const caption = '';
  try {
    await api(`/api/services/${idx + 1}/gallery`, {
      method: 'POST',
      body: JSON.stringify({ image: imageUrl, caption })
    });
    DB = await api('/api/admin');
    toast('Gallery image added ✓');
    renderServicesAdmin();
  } catch (err) {
    toast(err.message, true);
  }
}

/* Marks one gallery image as the service's representative (the image the
   landing pages show for it). Pass the current one again to clear it. */
async function setServiceRepresentative(svcIdx, imageId) {
  const svc = (DB.site.services || [])[svcIdx];
  if (!svc) return;
  const gallery = svc.gallery || [];
  const current = gallery.find((g) => String(g.id) === String(imageId));
  if (!current) return;
  const activate = !current.featured;
  try {
    for (const g of gallery) {
      const shouldBe = activate && String(g.id) === String(imageId);
      if (Boolean(g.featured) === shouldBe) continue;
      await api(`/api/services/${svcIdx + 1}/gallery/${g.id}`, {
        method: 'PUT',
        body: JSON.stringify({ featured: shouldBe })
      });
    }
    DB = await api('/api/admin');
    toast(activate ? 'Representative image updated ✓' : 'Representative image cleared');
    renderServicesAdmin();
  } catch (err) {
    toast(err.message, true);
  }
}

async function removeServiceGalleryImage(svcIdx, imageId) {
  if (!confirm('Remove this gallery image?')) return;
  try {
    await api(`/api/services/${svcIdx + 1}/gallery/${imageId}`, { method: 'DELETE' });
    DB = await api('/api/admin');
    toast('Image removed ✓');
    renderServicesAdmin();
  } catch (err) {
    toast(err.message, true);
  }
}

function renderPortfolio() {
  const items = DB.portfolio || [];
  const groups = items.reduce((result, item) => {
    const category = item.category || 'Uncategorized';
    (result[category] ||= []).push(item);
    return result;
  }, {});
  $('#portfolioList').innerHTML = items.length ? Object.entries(groups).map(([category, categoryItems]) => `
    <section class="portfolio-group">
      <div class="portfolio-group-head">
        <div>
          <h4>${esc(category)}</h4>
          <span>${categoryItems.length} image${categoryItems.length === 1 ? '' : 's'} in this category</span>
        </div>
        <button class="btn btn-solid btn-sm" data-add-portfolio-category="${esc(category)}">+ Add image</button>
      </div>
      ${categoryItems.map((p) => `
        <div class="item-row">
          <img class="thumb" src="${esc(imageSrc(p.image))}" onerror="imageError(event)" alt="">
          <div class="meta">
            <h4>${esc(p.title)}</h4>
            <p>${esc(p.description || 'No description yet.')}</p>
          </div>
          <div class="actions">
            <button class="btn btn-ghost btn-sm" data-edit-portfolio="${esc(p.id)}">Edit</button>
            <button class="btn btn-danger btn-sm" data-del-portfolio="${esc(p.id)}">Delete</button>
          </div>
        </div>`).join('')}
    </section>`).join('')
    : '<div class="empty-state"><div class="big">▦</div>No portfolio items yet  -  add your work.</div>';
}

function renderProjects() {
  const items = DB.projects || [];
  $('#projectsList').innerHTML = items.length ? items.map((p) => `
    <div class="item-row">
      <img class="thumb" src="${esc(imageSrc(p.image))}" onerror="imageError(event)" alt="">
      <div class="meta">
        <h4>${esc(p.title)}</h4>
        <span class="cat">${esc(p.category || '')}</span> <span style="color:var(--muted)">· ${esc(p.client || '')} · ${esc(p.year || '')}</span>
        <p>${esc(p.description || '')}</p>
      </div>
      <div class="actions">
        <button class="btn btn-ghost btn-sm" data-edit-projects="${esc(p.id)}">Edit</button>
        <button class="btn btn-danger btn-sm" data-del-projects="${esc(p.id)}">Delete</button>
      </div>
    </div>`).join('')
    : '<div class="empty-state"><div class="big">▤</div>No projects yet  -  add a case study.</div>';
}

function renderGallery() {
  if (!$('#galleryList')) return;
  const items = DB.site.gallery || [];
  $('#galleryList').innerHTML = items.length ? items.map((g) => `
    <div class="item-row">
      <img class="thumb" src="${esc(imageSrc(g.image))}" onerror="imageError(event)" alt="">
      <div class="meta">
        <h4>${esc(g.caption || '(no caption)')}</h4>
        <p>${esc(g.image)}</p>
      </div>
      <div class="actions">
        <button class="btn btn-ghost btn-sm" data-edit-gallery="${esc(g.id)}">Edit</button>
        <button class="btn btn-danger btn-sm" data-del-gallery="${esc(g.id)}">Delete</button>
      </div>
    </div>`).join('')
    : '<div class="empty-state"><div class="big">❐</div>No gallery images yet.</div>';
}

function renderBlogsAdmin() {
  const posts = DB.blogs || [];
  $('#blogsList').innerHTML = posts.length ? posts.map((b) => `
    <div class="item-row">
      <img class="thumb" src="${esc(imageSrc(b.image))}" onerror="imageError(event)" alt="">
      <div class="meta">
        <h4>${esc(b.title)}</h4>
        <p>${esc(b.excerpt || '')} ${b.author ? ' -  ' + esc(b.author) : ''}</p>
      </div>
      <div class="actions">
        <button class="btn btn-ghost btn-sm" data-edit-blogs="${esc(b.id)}">Edit</button>
        <button class="btn btn-danger btn-sm" data-del-blogs="${esc(b.id)}">Delete</button>
      </div>
    </div>`).join('')
    : '<div class="empty-state"><div class="big">✎</div>No blog posts yet  -  add your first article.</div>';
}

function renderMessages() {
  const msgs = DB.messages || [];
  $('#messagesList').innerHTML = msgs.length ? msgs.map((m) => `
    <div class="msg-row">
      <div class="msg-head">
        <b>${esc(m.name)}</b>
        <span class="mail">${esc(m.email)}</span>
        <span class="date">${esc(new Date(m.date).toLocaleString())}</span>
      </div>
      <div class="subject">${esc(m.subject || 'No subject')}</div>
      <div class="body">${esc(m.message)}</div>
      <button class="btn btn-danger btn-sm del" data-del-msg="${esc(m.id)}">Delete message</button>
    </div>`).join('')
    : '<div class="empty-state"><div class="big">✉</div>No messages yet. Enquiries from the contact form will appear here.</div>';
}

/* ---------------- content form ---------------- */

function loadContentForm() {
  const s = DB.site || {};
  const about = s.about || {};
  const contact = s.contact || {};
  $('#c-name').value = s.name || '';
  $('#c-tagline').value = s.tagline || '';
  const marqueeTitles = s.marqueeTitles || {};
  $('#c-mq-about').value = marqueeTitles.about || 'The brand.';
  $('#c-mq-services').value = marqueeTitles.services || 'What we do.';
  $('#c-mq-portfolio').value = marqueeTitles.portfolio || 'We mean business.';
  $('#c-mq-contact').value = marqueeTitles.contact || "Let's talk.";
  $('#c-ab-eyebrow').value = about.eyebrow || '';
  $('#c-ab-heading').value = about.heading || '';
  $('#c-ab-body').value = about.body || '';
  $('#c-ab-image').value = about.image || '';
  const abPreview = $('#abPreview');
  if (abPreview && about.image) { abPreview.src = imageSrc(about.image); }
  $('#c-ab-points').value = (about.points || []).join('\n');
  $('#c-co-address').value = contact.address || '';
  $('#c-co-phone').value = contact.phone || '';
  $('#c-co-email').value = contact.email || '';
  $('#c-co-hours').value = contact.hours || '';
  $('#c-co-map-url').value = (contact.mapUrl || '') || 'https://www.google.com/maps/search/?api=1&query=Kathmandu%2C+Nepal';

  const svcLandingImg = s.servicesLandingImage || '';
  $('#c-svc-landing-image').value = svcLandingImg;
  const svcLandingPreview = $('#svcLandingPreview');
  if (svcLandingPreview && svcLandingImg) { svcLandingPreview.src = imageSrc(svcLandingImg); }

  renderRepeater('statsRepeater', s.stats || [], (row) => `
    <div class="grow">
      <input data-rk="value" placeholder="Value (e.g. 100+)" value="${esc(row.value || '')}">
      <input data-rk="label" placeholder="Label (e.g. Clients)" value="${esc(row.label || '')}">
    </div>`);

  const testiBg = s.testimonialsImage || '';
  $('#c-testi-image').value = testiBg;
  const testiBgPreview = $('#testiBgPreview');
  if (testiBgPreview && testiBg) { testiBgPreview.src = imageSrc(testiBg); }

  renderRepeater('testiRepeater', s.testimonials || [], (row) => `
    <div class="grow">
      <textarea rows="3" data-rk="quote" placeholder="Quote">${esc(row.quote || '')}</textarea>
      <input data-rk="name" placeholder="Name" value="${esc(row.name || '')}">
      <input data-rk="role" placeholder="Role / company" value="${esc(row.role || '')}">
    </div>`);

  renderRepeater('socialsRepeater', s.socials || [], (row) => `
    <div class="grow">
      <input data-rk="name" placeholder="Name (e.g. Facebook)" value="${esc(row.name || '')}">
      <input data-rk="url" placeholder="URL" value="${esc(row.url || '')}">
    </div>`);
}

function renderRepeater(containerId, items, rowHtml) {
  const el = $('#' + containerId);
  el.innerHTML = items.map((row, i) => `
    <div class="repeater-row">
      ${rowHtml(row, i)}
      <button class="rm" title="Remove">✕</button>
    </div>`).join('');
}

function readRepeater(containerId) {
  return $$('#' + containerId + ' .repeater-row').map((row) => {
    const obj = {};
    row.querySelectorAll('input,textarea').forEach((el) => { if (el.dataset.rk) obj[el.dataset.rk] = el.value.trim(); });
    return obj;
  }).filter((o) => Object.values(o).some((v) => v));
}

async function saveContent() {
  const s = DB.site;
  const payload = {
    name: $('#c-name').value.trim(),
    tagline: $('#c-tagline').value.trim(),
    marqueeTitles: {
      about: $('#c-mq-about').value.trim(),
      services: $('#c-mq-services').value.trim(),
      portfolio: $('#c-mq-portfolio').value.trim(),
      contact: $('#c-mq-contact').value.trim()
    },
    about: {
      eyebrow: $('#c-ab-eyebrow').value.trim(),
      heading: $('#c-ab-heading').value.trim(),
      body: $('#c-ab-body').value.trim(),
      image: $('#c-ab-image').value.trim(),
      points: $('#c-ab-points').value.split('\n').map((x) => x.trim()).filter(Boolean)
    },
    servicesLandingImage: $('#c-svc-landing-image').value.trim(),
    services: DB.site.services || [],
    stats: readRepeater('statsRepeater'),
    testimonials: readRepeater('testiRepeater'),
    testimonialsImage: $('#c-testi-image').value.trim(),
    contact: {
      address: $('#c-co-address').value.trim(),
      phone: $('#c-co-phone').value.trim(),
      email: $('#c-co-email').value.trim(),
      hours: $('#c-co-hours').value.trim(),
      mapUrl: $('#c-co-map-url').value.trim()
    },
    socials: readRepeater('socialsRepeater')
  };
  try {
    DB.site = (await api('/api/site', { method: 'PUT', body: JSON.stringify(payload) })).site;
    DB = await api('/api/admin');
    toast('Site content saved ✓');
    renderAll();
  } catch (err) {
    toast(err.message, true);
  }
}

/* ---------------- MFA (Microsoft/Google Authenticator) ---------------- */

let mfaPendingSecret = null;

function mfaView(which) {
  $('#mfa-disabled-view').style.display = which === 'disabled' ? '' : 'none';
  $('#mfa-setup-view').style.display = which === 'setup' ? '' : 'none';
  $('#mfa-recovery-view').style.display = which === 'recovery' ? '' : 'none';
  $('#mfa-enabled-view').style.display = which === 'enabled' ? '' : 'none';
}

async function refreshMfa() {
  try {
    const { enabled } = await api('/api/mfa');
    $('#mfa-status-text').textContent = enabled
      ? 'Two-factor authentication is enabled on this account.'
      : 'Two-factor authentication is currently off.';
    mfaView(enabled ? 'enabled' : 'disabled');
  } catch { /* not fatal */ }
}

async function startMfaSetup() {
  try {
    const res = await api('/api/mfa/setup', { method: 'POST' });
    mfaPendingSecret = res.secret;
    $('#mfa-qr').src = res.qr;
    $('#mfa-secret').value = res.secret;
    $('#mfa-code').value = '';
    $('#mfa-setup-status').textContent = '';
    mfaView('setup');
  } catch (err) {
    toast(err.message, true);
  }
}

async function enableMfa() {
  const status = $('#mfa-setup-status');
  const code = $('#mfa-code').value.replace(/[\s-]/g, '');
  if (!/^\d{6}$/.test(code)) {
    status.textContent = 'Enter the 6-digit code from your app.';
    status.className = 'form-status err';
    return;
  }
  try {
    const res = await api('/api/mfa/enable', { method: 'POST', body: JSON.stringify({ code }) });
    $('#mfa-recovery-codes').textContent = (res.recoveryCodes || []).join('\n');
    mfaView('recovery');
    toast('MFA enabled ✓');
  } catch (err) {
    status.textContent = err.message;
    status.className = 'form-status err';
  }
}

async function disableMfa() {
  const status = $('#mfa-disable-status');
  // A 6-digit authenticator code or a recovery code; strip grouping spaces/dashes.
  const code = $('#mfa-disable-code').value.replace(/[\s-]/g, '').toLowerCase();
  if (!code) {
    status.textContent = 'Enter a code to disable MFA.';
    status.className = 'form-status err';
    return;
  }
  try {
    await api('/api/mfa/disable', { method: 'POST', body: JSON.stringify({ code }) });
    $('#mfa-disable-code').value = '';
    toast('MFA disabled');
    refreshMfa();
  } catch (err) {
    status.textContent = err.message;
    status.className = 'form-status err';
  }
}

async function savePassword() {
  const cur = $('#pw-current').value;
  const nw = $('#pw-new').value;
  const conf = $('#pw-confirm').value;
  const status = $('#pw-status');
  if (!cur || !nw) {
    status.textContent = 'Fill in all fields.';
    status.className = 'form-status err';
    return;
  }
  if (nw !== conf) {
    status.textContent = 'New passwords do not match.';
    status.className = 'form-status err';
    return;
  }
  try {
    await api('/api/password', { method: 'POST', body: JSON.stringify({ current: cur, next: nw }) });
    status.textContent = 'Password updated ✓';
    status.className = 'form-status ok';
    $('#pw-current').value = $('#pw-new').value = $('#pw-confirm').value = '';
    toast('Password changed ✓');
  } catch (err) {
    status.textContent = err.message;
    status.className = 'form-status err';
  }
}

/* ---------------- event wiring ---------------- */

function wireEvents() {
  $$('.dash-tab').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  $$('[data-goto]').forEach((el) => el.addEventListener('click', () => switchTab(el.dataset.goto)));

  $('#addSlideBtn').addEventListener('click', () => openEditor('slides'));

  $('#modalClose').addEventListener('click', closeModal);
  $('#modalCancel').addEventListener('click', closeModal);
  $('#modalSave').addEventListener('click', saveEditor);
  $('#modalBack').addEventListener('click', (e) => { if (e.target === $('#modalBack')) closeModal(); });

  $('#saveContentBtn').addEventListener('click', saveContent);

  // services admin events (delegation)
  document.addEventListener('click', (e) => {
    const toggleBtn = e.target.closest('[data-toggle-service]');
    if (toggleBtn && !e.target.closest('[data-del-service], [data-edit-service]')) {
      const idx = Number(toggleBtn.dataset.toggleService);
      expandedService = expandedService === idx ? null : idx;
      renderServicesAdmin();
      return;
    }
    const saveBtn = e.target.closest('[data-save-service]');
    if (saveBtn) { saveService(Number(saveBtn.dataset.saveService)); return; }
    const editBtn = e.target.closest('[data-edit-service]');
    if (editBtn) {
      expandedService = Number(editBtn.dataset.editService);
      renderServicesAdmin();
      return;
    }
    const delSvcBtn = e.target.closest('[data-del-service]');
    if (delSvcBtn) { deleteService(Number(delSvcBtn.dataset.delService)); return; }
    const delGalBtn = e.target.closest('[data-del-svc-gallery]');
    if (delGalBtn) { removeServiceGalleryImage(Number(delGalBtn.dataset.delSvcGallery), delGalBtn.dataset.imgId); return; }
    const repBtn = e.target.closest('[data-set-svc-rep]');
    if (repBtn) { setServiceRepresentative(Number(repBtn.dataset.setSvcRep), repBtn.dataset.imgId); return; }
  });

  // about image upload
  $('#abFileInput').addEventListener('change', async () => {
    const file = $('#abFileInput').files[0];
    if (!file) return;
    const img = $('#abPreview');
    if (img) {
      if (img.dataset.objectUrl) URL.revokeObjectURL(img.dataset.objectUrl);
      img.dataset.objectUrl = URL.createObjectURL(file);
      img.src = img.dataset.objectUrl;
    }
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd, credentials: 'include' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Upload failed');
      $('#c-ab-image').value = json.url;
      if (img) {
        if (img.dataset.objectUrl) URL.revokeObjectURL(img.dataset.objectUrl);
        delete img.dataset.objectUrl;
        img.src = json.url;
      }
      toast('About image uploaded ✓');
    } catch (err) {
      toast(err.message, true);
    }
    $('#abFileInput').value = '';
  });

  // services landing image upload
  const svcLandingInput = $('#svcLandingFileInput');
  if (svcLandingInput) {
    svcLandingInput.addEventListener('change', async () => {
      const file = svcLandingInput.files[0];
      if (!file) return;
      const img = $('#svcLandingPreview');
      if (img) {
        if (img.dataset.objectUrl) URL.revokeObjectURL(img.dataset.objectUrl);
        img.dataset.objectUrl = URL.createObjectURL(file);
        img.src = img.dataset.objectUrl;
      }
      try {
        const fd = new FormData();
        fd.append('image', file);
        const res = await fetch('/api/upload', { method: 'POST', body: fd, credentials: 'include' });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Upload failed');
        $('#c-svc-landing-image').value = json.url;
        if (img) {
          if (img.dataset.objectUrl) URL.revokeObjectURL(img.dataset.objectUrl);
          delete img.dataset.objectUrl;
          img.src = json.url;
        }
        toast('Services landing image uploaded ✓');
      } catch (err) {
        toast(err.message, true);
      }
      svcLandingInput.value = '';
    });
  }

  // testimonials background image upload
  const testiBgInput = $('#testiBgFileInput');
  if (testiBgInput) {
    testiBgInput.addEventListener('change', async () => {
      const file = testiBgInput.files[0];
      if (!file) return;
      const img = $('#testiBgPreview');
      if (img) {
        if (img.dataset.objectUrl) URL.revokeObjectURL(img.dataset.objectUrl);
        img.dataset.objectUrl = URL.createObjectURL(file);
        img.src = img.dataset.objectUrl;
      }
      try {
        const fd = new FormData();
        fd.append('image', file);
        const res = await fetch('/api/upload', { method: 'POST', body: fd, credentials: 'include' });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Upload failed');
        $('#c-testi-image').value = json.url;
        if (img) {
          if (img.dataset.objectUrl) URL.revokeObjectURL(img.dataset.objectUrl);
          delete img.dataset.objectUrl;
          img.src = json.url;
        }
        toast('Testimonial background uploaded ✓');
      } catch (err) {
        toast(err.message, true);
      }
      testiBgInput.value = '';
    });
  }

  /* ---- Gallery upload modal ---- */
  let galModalSvcIdx = null;

  document.addEventListener('click', (e) => {
    const openBtn = e.target.closest('[data-open-gal-modal]');
    if (openBtn) {
      galModalSvcIdx = Number(openBtn.dataset.openGalModal);
      // reset modal fields
      $('#galFileInput').value = '';
      $('#galPreview').src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
      $('#galNameInput').value = '';
      $('#galDescInput').value = '';
      $('#galVideoInput').value = '';
      $('#galModalBack').classList.add('open');
    }
  });

  $('#galFileInput').addEventListener('change', () => {
    const file = $('#galFileInput').files[0];
    if (!file) return;
    if ($('#galPreview').dataset.objectUrl) URL.revokeObjectURL($('#galPreview').dataset.objectUrl);
    $('#galPreview').dataset.objectUrl = URL.createObjectURL(file);
    $('#galPreview').src = $('#galPreview').dataset.objectUrl;
  });

  $('#galModalClose').addEventListener('click', () => $('#galModalBack').classList.remove('open'));
  $('#galModalCancel').addEventListener('click', () => $('#galModalBack').classList.remove('open'));

  $('#galModalSave').addEventListener('click', async () => {
    if (galModalSvcIdx === null) return;
    const file = $('#galFileInput').files[0];
    if (!file) {
      toast('Please choose an image file.', true);
      return;
    }
    const name = $('#galNameInput').value.trim();
    const description = $('#galDescInput').value.trim();
    const videoUrl = $('#galVideoInput').value.trim();
    const btn = $('#galModalSave');
    btn.disabled = true;
    btn.textContent = 'Uploading…';
    try {
      // upload the file
      const fd = new FormData();
      fd.append('image', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd, credentials: 'include' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Upload failed');
      // create gallery image with name + description
      await api(`/api/services/${galModalSvcIdx + 1}/gallery`, {
        method: 'POST',
        body: JSON.stringify({ image: json.url, name, description, videoUrl })
      });
      DB = await api('/api/admin');
      $('#galModalBack').classList.remove('open');
      toast('Gallery image added ✓');
      renderServicesAdmin();
    } catch (err) {
      toast(err.message, true);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Upload & save';
    }
  });

  // close gallery modal on backdrop click
  $('#galModalBack').addEventListener('click', (e) => {
    if (e.target === $('#galModalBack')) $('#galModalBack').classList.remove('open');
  });

  // gallery field auto-save on blur is disabled in favor of the edit modal
  // (inline fields no longer exist; use Edit/Replace buttons above)

  // ---- Gallery edit / replace modal ----
  let galleryEditSvcIdx = null;
  let galleryEditImgId = null;

  document.addEventListener('click', (e) => {
    const editBtn = e.target.closest('[data-edit-svc-gallery]');
    if (editBtn) {
      const idx = Number(editBtn.dataset.editSvcGallery);
      const imgId = editBtn.dataset.imgId;
      galleryEditSvcIdx = idx;
      galleryEditImgId = imgId;
      const services = DB.site.services || [];
      const svc = services[idx];
      if (!svc) return;
      const item = (svc.gallery || []).find((g) => String(g.id) === String(imgId));
      if (!item) return;
      $('#galleryEditTitle').textContent = 'Edit gallery image';
      $('#galleryEditSub').textContent = 'Update the name, description, or replace the image below.';
      $('#galleryEditPreview').src = imageSrc(item.image);
      $('#galleryEditNameInput').value = item.name || '';
      $('#galleryEditDescInput').value = item.description || '';
      $('#galleryEditVideoInput').value = item.videoUrl || '';
      const newPreview = $('#galleryEditNewPreview');
      if (newPreview.dataset.objectUrl) URL.revokeObjectURL(newPreview.dataset.objectUrl);
      newPreview.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
      newPreview.dataset.objectUrl = null;
      $('#galleryEditFileInput').value = '';
      $('#galleryEditModalBack').classList.add('open');
    }
  });

  $('#galleryEditModalClose').addEventListener('click', () => $('#galleryEditModalBack').classList.remove('open'));
  $('#galleryEditModalCancel').addEventListener('click', () => $('#galleryEditModalBack').classList.remove('open'));

  $('#galleryEditFileInput').addEventListener('change', () => {
    const file = $('#galleryEditFileInput').files[0];
    const preview = $('#galleryEditNewPreview');
    if (preview.dataset.objectUrl) URL.revokeObjectURL(preview.dataset.objectUrl);
    if (file) {
      preview.dataset.objectUrl = URL.createObjectURL(file);
      preview.src = preview.dataset.objectUrl;
    } else {
      preview.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    }
  });

  $('#galleryEditModalSave').addEventListener('click', async () => {
    if (galleryEditSvcIdx === null || !galleryEditImgId) return;
    const file = $('#galleryEditFileInput').files[0];
    const name = $('#galleryEditNameInput').value.trim();
    const description = $('#galleryEditDescInput').value.trim();
    const videoUrl = $('#galleryEditVideoInput').value.trim();
    const btn = $('#galleryEditModalSave');
    btn.disabled = true;
    btn.textContent = 'Saving…';
    try {
      let image = null;
      if (file) {
        const fd = new FormData();
        fd.append('image', file);
        const res = await fetch('/api/upload', { method: 'POST', body: fd, credentials: 'include' });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Upload failed');
        image = json.url;
      }
      await api(`/api/services/${galleryEditSvcIdx + 1}/gallery/${galleryEditImgId}`, {
        method: 'PUT',
        body: JSON.stringify({
          name,
          description,
          videoUrl,
          ...(image ? { image } : {})
        })
      });
      DB = await api('/api/admin');
      $('#galleryEditModalBack').classList.remove('open');
      toast('Image updated ✓');
      renderServicesAdmin();
    } catch (err) {
      toast(err.message, true);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save changes';
    }
  });

  $('#galleryEditModalBack').addEventListener('click', (e) => {
    if (e.target === $('#galleryEditModalBack')) $('#galleryEditModalBack').classList.remove('open');
  });

  $('#addStatBtn').addEventListener('click', () => {
    $('#statsRepeater').insertAdjacentHTML('beforeend', `<div class="repeater-row"><div class="grow"><input data-rk="value" placeholder="Value"><input data-rk="label" placeholder="Label"></div><button class="rm">✕</button></div>`);
  });
  $('#addTestiBtn').addEventListener('click', () => {
    $('#testiRepeater').insertAdjacentHTML('beforeend', `<div class="repeater-row"><div class="grow"><textarea rows="3" data-rk="quote" placeholder="Quote"></textarea><input data-rk="name" placeholder="Name"><input data-rk="role" placeholder="Role / company"></div><button class="rm">✕</button></div>`);
  });
  $('#addSocialBtn').addEventListener('click', () => {
    $('#socialsRepeater').insertAdjacentHTML('beforeend', `<div class="repeater-row"><div class="grow"><input data-rk="name" placeholder="Name"><input data-rk="url" placeholder="URL"></div><button class="rm">✕</button></div>`);
  });

  // repeater remove (event delegation)
  document.addEventListener('click', (e) => {
    const rm = e.target.closest('.rm');
    if (rm) rm.closest('.repeater-row').remove();
  });

  // delete buttons (delegated)
  document.addEventListener('click', async (e) => {
    const kinds = ['slide', 'portfolio', 'msg', 'blogs'];
    for (const k of kinds) {
      const btn = e.target.closest(`[data-del-${k}]`);
      if (!btn) continue;
      const id = btn.dataset[`del${k[0].toUpperCase()}${k.slice(1)}`];
      if (!confirm('Delete this item? This cannot be undone.')) return;
      try {
        const cfg = k === 'msg' ? null : EDITORS[k === 'slide' ? 'slides' : k === 'blogs' ? 'blogs' : k];
        if (k === 'msg') await api('/api/messages/' + id, { method: 'DELETE' });
        else await cfg.remove(id);
        DB = await api('/api/admin');
        renderAll();
        toast('Deleted');
      } catch (err) {
        toast(err.message, true);
      }
      return;
    }
    // edit buttons
    const addCategory = e.target.closest('[data-add-portfolio-category]');
    if (addCategory) {
      openEditor('portfolio', null, { category: addCategory.dataset.addPortfolioCategory });
      return;
    }
    const editMap = [
      ['data-edit-slide', 'slides'], ['data-edit-portfolio', 'portfolio'], ['data-edit-blogs', 'blogs']
    ];
    for (const [attr, kind] of editMap) {
      const btn = e.target.closest(`[${attr}]`);
      if (btn) {
        openEditor(kind, btn.getAttribute(attr));
        return;
      }
    }
  });

  $('#passwordForm').addEventListener('submit', (e) => {
    e.preventDefault();
    savePassword();
  });
  $('#profileSaveBtn').addEventListener('click', saveProfile);

  // MFA events
  $('#mfaSetupBtn').addEventListener('click', startMfaSetup);
  $('#mfaEnableBtn').addEventListener('click', enableMfa);
  $('#mfaCancelBtn').addEventListener('click', () => mfaView('disabled'));
  $('#mfaDoneBtn').addEventListener('click', () => { refreshMfa(); });
  $('#mfaDisableBtn').addEventListener('click', disableMfa);
  document.querySelectorAll('[data-password-toggle]').forEach((toggle) => {
    toggle.addEventListener('click', () => {
      const input = toggle.parentElement.querySelector('input');
      const visible = input.type === 'text';
      input.type = visible ? 'password' : 'text';
      toggle.setAttribute('aria-label', visible ? 'Show password' : 'Hide password');
    });
  });
  $('#logoutBtn').addEventListener('click', async () => {
    await fetch('/api/logout', { method: 'POST' }).catch(() => {});
    window.location.href = '/login';
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('#modalBack').classList.contains('open')) closeModal();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  wireEvents();
  guardRemoteImages();
  boot();
  refreshMfa();
});
