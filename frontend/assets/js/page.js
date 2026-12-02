const $ = (selector) => document.querySelector(selector);
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = (value) => String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');
const imageSrc = (value) => {
  const src = String(value || '').trim();
  if (!src || /^intent:|^GET\s/i.test(src)) return '';
  if (/^(https?:|data:|\/)/i.test(src)) return src;
  return `/uploads/${src.replace(/^uploads[\\\/]/i, '').replace(/^[/\\]+/, '')}`;
};
const imageError = (event) => {
  const fallback = event.target.dataset.fallback;
  if (fallback && event.target.src !== fallback) {
    event.target.onerror = imageError;
    event.target.src = fallback;
    return;
  }
  event.target.onerror = null;
  event.target.removeAttribute('src');
};

async function loadSite() {
  const response = await fetch('/api/site', { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error('Unable to load site content');
  return response.json();
}

function contactForm() {
  const form = $('#pageContactForm');
  if (!form) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const status = $('#pageStatus');
    const data = Object.fromEntries(new FormData(form));
    status.textContent = 'Sending…';
    try {
      const response = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Message could not be sent');
      form.reset();
      status.textContent = 'Message sent. We will get back to you soon.';
    } catch (error) {
      status.textContent = error.message;
    }
  });
}

/* The entry that stands for a service: the gallery image flagged as
   representative in the admin, the older single service image, or the first
   gallery image as a last resort. */
function serviceRepresentativeItem(svc) {
  const gallery = (svc && svc.gallery) || [];
  const featured = gallery.find((item) => item && item.featured && item.image);
  if (featured) return featured;
  if (svc && svc.image) return { image: svc.image, name: svc.title };
  return gallery.find((item) => item && item.image) || null;
}

function serviceRepresentativeImage(svc) {
  const item = serviceRepresentativeItem(svc);
  return (item && item.image) || '';
}

/* The images a gallery grid shows: only what is in the service gallery, in the
   order it was arranged in the admin. A service with no gallery images yet
   falls back to its old single service image so its work does not disappear.
   Pass withoutRepresentative when the representative is already shown larger
   on the same page, so the same photo is not repeated as a tile. */
function serviceImagesFor(svc, options) {
  const gallery = (svc && svc.gallery) || [];
  let items = gallery
    .filter((item) => item && item.image)
    .map((item) => ({
      image: item.image,
      name: item.name || svc.title,
      description: item.description,
      videoUrl: item.videoUrl || ''
    }));
  if (!items.length && svc && svc.image) items = [{ image: svc.image, name: svc.title }];
  const representative = (options && options.withoutRepresentative) ? serviceRepresentativeImage(svc) : '';
  if (representative) items = items.filter((item) => item.image !== representative);
  return items;
}

/* The large banner at the top of a service page or portfolio category: the
   representative photo, clickable so it opens in the lightbox like the tiles. */
function serviceCoverMarkup(entry, label) {
  if (!entry || !entry.image) return '';
  return `
        <figure class="page-cover">
          <button class="page-work-image page-cover-media${entry.videoUrl ? ' has-video' : ''}" type="button" data-full-image="${esc(imageSrc(entry.image))}" data-image-caption="${esc(entry.name || label)}"${entry.videoUrl ? ` data-video-url="${esc(entry.videoUrl)}"` : ''}>
            <img src="${esc(imageSrc(entry.image))}" onerror="imageError(event)" alt="${esc(label)}" loading="eager">
            ${entry.videoUrl ? '<span class="page-work-play" aria-hidden="true">▶</span>' : ''}
          </button>
        </figure>`;
}

/* Some services (SharePoint, OneDrive, Microsoft Stream) hand out a full
   <iframe> snippet instead of a bare URL, so pull the src out of it first. */
function extractEmbedSource(value) {
  const text = String(value || '').trim();
  const iframe = text.match(/<iframe[^>]*\ssrc\s*=\s*["']([^"']+)["']/i);
  return iframe ? iframe[1].trim() : text;
}

/* True for URLs that point straight at a video file  -  optionally
   percent-encoded (e.g. .../clip%2Emp4) or with a query string  -  which can
   play natively in a <video> element. */
function isDirectVideoFile(url) {
  let path = String(url).split('#')[0].split('?')[0];
  try { path = decodeURIComponent(path); } catch (error) { /* keep raw value */ }
  return /\.(mp4|m4v|webm|ogv|ogg|mov)$/i.test(path);
}

/* Turns whatever was pasted in the admin into something playable: YouTube and
   Vimeo links become player URLs, pasted embed codes (e.g. from SharePoint's
   Embed dialog) and other links are framed as-is, and direct video files play
   natively. Note: SharePoint/OneDrive links only play for viewers who are
   signed in to Microsoft 365 with access to the file. */
function videoSource(url) {
  const value = extractEmbedSource(url);
  if (!value) return null;
  const youtube = value.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i);
  if (youtube) return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${youtube[1]}?autoplay=1&rel=0` };
  const vimeo = value.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeo) return { kind: 'iframe', src: `https://player.vimeo.com/video/${vimeo[1]}?autoplay=1` };
  if (isDirectVideoFile(value)) return { kind: 'video', src: value };
  return { kind: 'iframe', src: value };
}

function findServiceBySlug(services, targetSlug) {
  return services.find((s) => {
    const sSlug = String(s.title || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');
    return sSlug === targetSlug;
  });
}

function initImageLightbox(selector) {
  const buttons = Array.from(document.querySelectorAll(selector));
  if (!buttons.length) return;
  const lightbox = document.createElement('div');
  lightbox.className = 'page-lightbox';
  lightbox.setAttribute('aria-hidden', 'true');
  lightbox.innerHTML = '<button class="page-lightbox-arrow prev" type="button" aria-label="Previous image">‹</button><button class="page-lightbox-close" type="button" aria-label="Close image">×</button><figure><img alt=""><figcaption></figcaption></figure><button class="page-lightbox-arrow next" type="button" aria-label="Next image">›</button>';
  document.body.appendChild(lightbox);
  const figure = lightbox.querySelector('figure');
  const image = lightbox.querySelector('img');
  const caption = lightbox.querySelector('figcaption');
  let index = 0;

  // entries that carry a video URL play in place of their still image
  const stopVideo = () => {
    const player = figure.querySelector('.page-lightbox-player');
    if (player) player.remove();
    image.style.display = '';
  };

  const show = (nextIndex) => {
    index = (nextIndex + buttons.length) % buttons.length;
    const button = buttons[index];
    image.alt = button.dataset.imageCaption;
    caption.textContent = button.dataset.imageCaption;
    stopVideo();
    const video = videoSource(button.dataset.videoUrl);
    if (video) {
      const src = esc(video.src);
      figure.insertAdjacentHTML('afterbegin', video.kind === 'video'
        ? `<video class="page-lightbox-player" src="${src}" controls autoplay playsinline></video>`
        : `<iframe class="page-lightbox-player" src="${src}" title="${esc(button.dataset.imageCaption)}" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe>`);
      image.style.display = 'none';
    } else {
      image.src = button.dataset.fullImage;
    }
    lightbox.classList.toggle('has-navigation', buttons.length > 1);
  };
  const close = () => {
    stopVideo();
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
  };
  buttons.forEach((button, buttonIndex) => button.addEventListener('click', () => {
    show(buttonIndex);
    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden', 'false');
  }));
  lightbox.querySelector('.page-lightbox-close').addEventListener('click', close);
  lightbox.querySelector('.prev').addEventListener('click', () => show(index - 1));
  lightbox.querySelector('.next').addEventListener('click', () => show(index + 1));
  lightbox.addEventListener('click', (event) => {
    if (event.target === lightbox) close();
  });
  document.addEventListener('keydown', (event) => {
    if (!lightbox.classList.contains('open')) return;
    if (event.key === 'Escape') close();
    if (buttons.length > 1 && event.key === 'ArrowLeft') show(index - 1);
    if (buttons.length > 1 && event.key === 'ArrowRight') show(index + 1);
  });
}

async function initPage() {
  try {
    const data = await loadSite();
    const site = data.site || {};
    const page = document.body.dataset.page;
    const about = site.about || {};
    const contact = site.contact || {};
    const services = site.services || [];

    $('#pageName').textContent = site.name || 'KKD Films Production';
    if ($('#pageTagline')) $('#pageTagline').textContent = site.tagline || '';

    if (page === 'about') {
      $('#pageBody').innerHTML = `
        <div class="page-grid">
          <div>
            <h2>Stories that move people.</h2>
            <p class="lead">${esc(about.heading || '')}</p>
            ${about.image ? `<img class="page-feature-image" src="${esc(imageSrc(about.image))}" onerror="imageError(event)" alt="KKD Films on set" loading="lazy">` : ''}
          </div>
          <div>
            <p>${esc(about.body || '')}</p>
            <ul class="page-list">${(about.points || []).map((point) => `<li>${esc(point)}</li>`).join('')}</ul>
          </div>
        </div>
        <div class="page-stats">${(site.stats || []).map((stat) => `<div><strong>${esc(stat.value)}</strong><span>${esc(stat.label)}</span></div>`).join('')}</div>
        <div class="page-story">
          <h2>From concept to final execution.</h2>
          <p>KKD Films Production brings development, direction, camera and post together under one roof, so a story moves from an idea to a finished film without losing its voice.</p>
          ${(site.testimonials || []).length ? `<blockquote>"${esc(site.testimonials[0].quote)}"<cite>${esc(site.testimonials[0].name)}  -  ${esc(site.testimonials[0].role || '')}</cite></blockquote>` : ''}
        </div>`;

    } else if (page === 'services') {
      // Services listing page — shows intro + all category cards
      $('#pageBody').innerHTML = `
        <div class="services-intro">
          <div class="page-kicker-inner">Our brand services</div>
          <h2>Our Services</h2>
          <p class="lead">${esc(site.name || 'KKD Films Production')} develops, shoots and finishes films for brands, artists and organisations. From the first treatment to the final master, the whole production happens in-house.</p>
        </div>
        <div class="page-cards">
          ${services.map((svc, index) => `
            <a class="page-card" href="/service/${esc(String(svc.title || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-'))}/">
              <span class="page-card-number">${esc(svc.num || String(index + 1).padStart(2, '0'))}</span>
              <h3>${esc(svc.title)}</h3>
              <p>${esc(svc.description || '')}</p>
              <small>View gallery →</small>
            </a>
          `).join('')}
        </div>`;

    } else if (page === 'service') {
      // Individual service page — shows one category with its full gallery
      const pathParts = location.pathname.split('/').filter(Boolean);
      const currentSlug = pathParts[pathParts.length - 1] || '';
      const svc = findServiceBySlug(services, currentSlug);
      const title = svc ? svc.title : currentSlug.replace(/-/g, ' ');
      const description = svc ? svc.description : '';
      const representative = svc ? serviceRepresentativeItem(svc) : null;
      const serviceImages = svc ? serviceImagesFor(svc, { withoutRepresentative: true }) : [];

      document.title = `${title} - KKD Films Production`;
      $('.page-title').textContent = title;
      document.querySelector('.page-header').dataset.label = title;

      // Build gallery items: include representative as first item in the grid
      const galleryItems = [];
      if (representative) {
        galleryItems.push({
          image: representative.image,
          name: representative.name || title,
          description: representative.description,
          videoUrl: representative.videoUrl || '',
          isRepresentative: true
        });
      }
      galleryItems.push(...serviceImages);

      $('#pageBody').innerHTML = `
        <div class="services-intro">
          <h2>${esc(title)}</h2>
          <p class="lead">${esc(description || 'Creative services delivered with precision and care.')}</p>
        </div>
        <div class="page-works">
          ${galleryItems.map((g) => `
            <figure class="page-work">
              <button class="page-work-image${g.videoUrl ? ' has-video' : ''}${g.isRepresentative ? ' is-representative' : ''}" type="button" data-full-image="${esc(imageSrc(g.image))}" data-image-caption="${esc(g.name || title)}"${g.videoUrl ? ` data-video-url="${esc(g.videoUrl)}"` : ''}>
                <img src="${esc(imageSrc(g.image))}" onerror="imageError(event)" alt="${esc(g.name || title)}" loading="lazy">
                ${g.videoUrl ? '<span class="page-work-play" aria-hidden="true">▶</span>' : ''}
              </button>
              <figcaption>
                <strong>${esc(g.name || '')}</strong>
                ${g.description ? `<p>${esc(g.description)}</p>` : ''}
              </figcaption>
            </figure>
          `).join('')}
          ${galleryItems.length === 0 ? '<p>Gallery for this service will appear here soon.</p>' : ''}
        </div>
        <div class="page-nav-back">
          <a href="/services/">← Back to all services</a>
        </div>`;
      initImageLightbox('.page-work-image');

    } else if (page === 'portfolio') {
      // Portfolio page — shows all service categories with their galleries
      $('#pageBody').innerHTML = `
        <h2>Check out our work</h2>
        <p class="lead">Selected projects and visual work across all our service categories.</p>
        ${services.map((svc) => {
          const representative = serviceRepresentativeItem(svc);
          const works = serviceImagesFor(svc, { withoutRepresentative: true });
          const svcSlug = String(svc.title || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');
          
          // Build gallery items: include representative as first item in the grid
          const galleryItems = [];
          if (representative) {
            galleryItems.push({
              image: representative.image,
              name: representative.name || svc.title,
              description: representative.description,
              videoUrl: representative.videoUrl || '',
              isRepresentative: true
            });
          }
          galleryItems.push(...works);
          
          return `
            <section class="portfolio-category" id="${esc(svcSlug)}">
              <div class="portfolio-category-head">
                <div>
                  <h3>${esc(svc.title)}</h3>
                  <p>${esc(svc.description || '')}</p>
                </div>
              </div>
              <div class="page-works">
                ${galleryItems.map((g) => `
                  <figure class="page-work">
                    <button class="page-work-image${g.videoUrl ? ' has-video' : ''}${g.isRepresentative ? ' is-representative' : ''}" type="button" data-full-image="${esc(imageSrc(g.image))}" data-image-caption="${esc(g.name || svc.title)}"${g.videoUrl ? ` data-video-url="${esc(g.videoUrl)}"` : ''}>
                      <img src="${esc(imageSrc(g.image))}" onerror="imageError(event)" alt="${esc(g.name || svc.title)}" loading="lazy">
                      ${g.videoUrl ? '<span class="page-work-play" aria-hidden="true">▶</span>' : ''}
                    </button>
                    <figcaption>
                      <strong>${esc(g.name || '')}</strong>
                      ${g.description ? `<p>${esc(g.description)}</p>` : ''}
                    </figcaption>
                  </figure>
                `).join('')}
                ${galleryItems.length === 0 ? '<p>Work for this category will appear here soon.</p>' : ''}
              </div>
            </section>`;
        }).join('') || '<p>Portfolio projects will appear here soon.</p>'}`;
      initImageLightbox('.page-work-image');

    } else if (page === 'blog') {
      // Blog listing page — shows all articles in grid
      const blogs = data.blogs || [];
      $('#pageBody').innerHTML = `
        <div class="blog-grid">
          ${blogs.map((b) => {
            const postUrl = b.slug ? `/blog/${esc(b.slug)}/` : `/blog/${esc(b.id)}/`;
            return `
              <article class="blog-card">
                <a class="blog-card-media" href="${postUrl}" aria-label="${esc(b.title)}">
                  <img src="${esc(imageSrc(b.image))}" onerror="imageError(event)" alt="${esc(b.title)}" loading="lazy">
                </a>
                <div class="blog-card-content">
                  <div class="blog-card-meta">
                    ${b.date ? `<span>${esc(b.date)}</span>` : ''}
                    ${(b.author || '').replace(/\s*[-•]\s*\d+\s*min\s*read\s*/i, '').trim() ? `<span>${esc(b.author)}</span>` : ''}
                  </div>
                  <h3 class="blog-card-title">
                    <a href="${postUrl}">${esc(b.title)}</a>
                  </h3>
                  <p class="blog-card-excerpt">${esc(b.excerpt || '')}</p>
                  <a class="blog-card-link" href="${postUrl}">Read Article <span aria-hidden="true">→</span></a>
                </div>
              </article>`;
          }).join('')}
          ${blogs.length === 0 ? '<p style="grid-column:1/-1;text-align:center;color:var(--muted);padding:60px 0">No articles published yet.</p>' : ''}
        </div>`;


    } else if (page === 'blog-post') {
      // Single blog post page
      const pathParts = location.pathname.split('/').filter(Boolean);
      const currentSlug = pathParts[pathParts.length - 1] || '';
      const posts = data.blogs || [];
      const post = posts.find((b) => b.slug === currentSlug || b.id === currentSlug);
      if (!post) {
        document.title = 'Article - KKD Films Production';
        $('#postTitle').textContent = 'Article not found';
        document.querySelector('.page-header').dataset.label = 'Blog';
        $('#postMeta').textContent = '';
        $('#pageBody').innerHTML = `
          <div class="page-story">
            <div class="page-story-inner">
              <p>This article is not available.</p>
              <div class="page-nav-back" style="margin-top:40px">
                <a href="/blog/">Back to all articles</a>
              </div>
            </div>
          </div>`;
        return;
      }

      const title = post.title || 'Untitled';
      const date = post.date || '';
      const authorField = (post.author || '').trim() || '';
      const image = post.image || '';
      const content = post.content || post.excerpt || '';

      document.title = `${title} - KKD Films Production`;
      $('#postTitle').textContent = title;
      document.querySelector('.page-header').dataset.label = 'Blog';
      document.querySelector('.page-header').classList.add('blog-post-header');

      // Parse author field: "KKD Films — 4 min read" → author + read time
      let authorName = authorField;
      let readTimeText = '';
      const readTimeMatch = authorField.match(/(\d+)\s*(?:min|minute|minutes)\s*read/i);
      if (readTimeMatch) {
        readTimeText = `${readTimeMatch[1]} min read`;
        authorName = authorField.replace(/\s*[-•—]\s*\d+\s*(?:min|minute|minutes)\s*read/i, '').trim();
      }
      const siteName = (data.site && data.site.name) || 'KKD Films Production';
      if (authorName.toLowerCase() === siteName.toLowerCase()) {
        authorName = siteName;
      }

      // Meta line: date · author · read time
      const metaParts = [];
      if (date) metaParts.push(esc(date));
      if (authorName) metaParts.push(esc(authorName));
      if (readTimeText) metaParts.push(esc(readTimeText));
      $('#postMeta').textContent = metaParts.join('  ·  ') || '';

      // Build article: featured image + story + back link
      const featuredImg = image ? `
        <img class="page-featured-image" src="${esc(imageSrc(image))}" onerror="imageError(event)" alt="${esc(title)}" loading="eager">` : '';

      $('#pageBody').innerHTML = `
        ${featuredImg}
        <div class="page-story blog-post-story">
          <div class="page-story-inner blog-post-body">
            ${content || '<p>No content available for this article.</p>'}
          </div>
        </div>
        <div class="page-nav-back">
          <a href="/blog/">← Back to all articles</a>
        </div>`;
      document.querySelector('.page-content').classList.add('blog-post-content');

    } else {
      // Contact page
      const socials = (site.socials || []).map((social) => `<a href="${esc(social.url)}" target="_blank" rel="noopener">${esc(social.name)}</a>`).join(' · ');
      $('#pageBody').innerHTML = `
        <div class="page-contact">
          <div class="page-contact-info">
            <div><strong>Address</strong><span>${esc(contact.address || '')}</span></div>
            <div><strong>Phone</strong><span><a href="tel:${esc(contact.phone || '')}">${esc(contact.phone || '')}</a></span></div>
            <div><strong>Email</strong><span><a href="mailto:${esc(contact.email || '')}">${esc(contact.email || '')}</a></span></div>
            <div><strong>Hours</strong><span>${esc(contact.hours || '')}</span></div>
            <div><strong>Social</strong><span>${socials}</span></div>
            ${contact.mapUrl ? `<div><strong>Map</strong><span><a class="map-link" target="_blank" rel="noopener" href="${esc(contact.mapUrl)}">Open location in Google Maps →</a></span></div>` : `<div><strong>Map</strong><span><a class="map-link" target="_blank" rel="noopener" href="https://www.google.com/maps">Open location in Google Maps →</a></span></div>`}
          </div>
          <form class="page-form" id="pageContactForm">
            <input name="name" required placeholder="Name *">
            <input name="email" type="email" required placeholder="Email *">
            <input name="subject" placeholder="Subject">
            <textarea name="message" required placeholder="Message *"></textarea>
            <button type="submit">Send message →</button>
            <p class="page-status" id="pageStatus" role="status"></p>
          </form>
        </div>`;
      contactForm();
      embedContactMap();
    }
  } catch (error) {
    $('#pageBody').innerHTML = '<p>Content is temporarily unavailable. Please try again shortly.</p>';
  }
}

function embedContactMap() {
  const frame = document.querySelector('.page-map-frame');
  if (!frame) return;
  const url = frame.dataset.mapUrl;
  if (!url) return;
  const iframe = document.createElement('iframe');
  iframe.title = 'Google Maps';
  iframe.setAttribute('loading', 'lazy');
  iframe.src = url;
  iframe.setAttribute('allow', 'geolocation; microphone; camera; encrypted-media; fullscreen');
  iframe.setAttribute('referrerpolicy', 'no-referrer-when-downgrade');
  frame.appendChild(iframe);
}

initPage();
