/* 
   KKD Films Production  -  main.js (guest site)
   Loads content from /api/site and renders the Creativex-style
   one-page site. Falls back to built-in defaults if the API
   is unavailable.
*/

const DEFAULT_DATA = {
  site: {
    name: 'KKD Films Production',
    tagline: 'Stories. Frames. Impact.',
    heroSlides: [
      { image: '/images/hero-1.jpg', title: 'Films that move people', subtitle: 'A full-service film production house in Kathmandu', accent: 'Stories. Frames. Impact.' },
      { image: '/images/hero-2.jpg', title: 'Commercials that sell', subtitle: 'Brand films, TVCs and digital campaigns', accent: 'From first brief to final cut' },
      { image: '/images/hero-3.jpg', title: 'From script to screen', subtitle: 'Direction, cinematography and post-production under one roof', accent: 'Every frame, considered.' }
    ],
    marquee: ['Film Production', 'TV Commercials', 'Music Videos', 'Documentaries', 'Post-Production', 'Photography', 'Aerial & Drone'],
    about: {
      eyebrow: '01  -  Who we are',
      heading: 'A film production house built around story, craft and deadline.',
      body: 'KKD Films Production takes an idea from the first treatment to a finished film. We shoot brand films, commercials, music videos and documentaries for clients across Nepal and beyond.',
      image: '/images/aboutImg.jpg',
      points: ['Concept, script and storyboard development', 'In-house shoot, sound and post-production', 'Delivered for cinema, broadcast and digital']
    },
    services: [
      { num: '01', title: 'Film Production', description: 'Brand films, short narratives and feature projects developed from treatment to final master.' },
      { num: '02', title: 'TV Commercials', description: 'High-impact commercials built for broadcast and digital, from script to media-ready master.' },
      { num: '03', title: 'Music Videos', description: 'Bold visual concepts for artists, shot and cut to the rhythm of the track.' },
      { num: '04', title: 'Documentaries', description: 'Long-form storytelling with a small crew, real people and patient observation.' }
    ],
    stats: [
      { value: '150+', label: 'Films Delivered' },
      { value: '120+', label: 'Happy Clients' },
      { value: '12+', label: 'Years on Set' },
      { value: '24/7', label: 'Production Support' }
    ],
    testimonials: [
      { quote: 'KKD took a two-page brief and came back with a film that felt like it had always been our brand. Every stage was on schedule.', name: 'Sujata Rana', role: 'Brand Manager, Himalayan Java' },
      { quote: 'They shot in difficult locations, kept the crew calm and delivered a documentary we are proud to put our name on.', name: 'Bikash Thapa', role: 'Producer, Kathmandu Arts Trust' }
    ],
    gallery: [],
    contact: { address: 'Jhamsikhel, Lalitpur, Kathmandu, Nepal', phone: '+977 9800000000', email: 'hello@kkdfilms.com', hours: 'Sun – Fri: 9:00 AM – 6:00 PM' },
    socials: [{ name: 'Instagram', url: '#' }, { name: 'Facebook', url: '#' }, { name: 'YouTube', url: '#' }]
  },
  portfolio: [],
  projects: [],
  blogs: [
    {
      id: 'blog-1',
      title: 'What a Film Crew Actually Does on Shoot Day',
      slug: 'what-a-film-crew-actually-does-on-shoot-day',
      date: 'September 21, 2025',
      author: 'KKD Films • 4 min read',
      image: '/images/hero-2.jpg',
      excerpt: 'A shoot day looks like chaos from the outside and choreography from the inside. Here is who does what, and why every role on set exists.'
    },
    {
      id: 'blog-2',
      title: 'Pre-Production Decides 70% of Your Film',
      slug: 'pre-production-decides-70-percent-of-your-film',
      date: 'August 14, 2025',
      author: 'KKD Films • 5 min read',
      image: '/images/hero-1.jpg',
      excerpt: 'Locked script, shot list, locations and schedule: the quiet weeks before the camera rolls are where a film is really made.'
    },
    {
      id: 'blog-3',
      title: 'Colour Grading: Why Two Films Can Look Worlds Apart',
      slug: 'colour-grading-why-two-films-can-look-worlds-apart',
      date: 'July 02, 2025',
      author: 'KKD Films • 4 min read',
      image: '/images/hero-3.jpg',
      excerpt: 'The same camera and the same location can produce a warm commercial or a cold thriller. The difference is the grade.'
    }
  ]
};

let DATA = DEFAULT_DATA;

const DEFAULT_MARQUEES = {
  about: 'The brand.',
  services: 'What we do.',
  portfolio: 'We mean business.',
  blog: 'The journal.',
  projects: 'Case studies.',
  gallery: 'Moments we made.',
  contact: "Let's talk."
};

/* ---------------- helpers ---------------- */

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function esc(str) {
  return String(str == null ? '' : str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function imageSrc(value) {
  const src = String(value || '').trim();
  if (!src) return '';
  if (/^intent:|^GET\s/i.test(src)) return '';
  if (/^(https?:|data:|\/)/i.test(src)) return src;
  return `/uploads/${src.replace(/^uploads[\\/]/i, '').replace(/^[/\\]+/, '')}`;
}

function imageError(event) {
  event.target.onerror = null;
  event.target.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
}

function bindText() {
  $$('[data-bind]').forEach((el) => {
    const path = el.dataset.bind;
    const v = path.split('.').reduce((o, k) => (o ? o[k] : undefined), DATA);
    if (v !== undefined && v !== null) el.textContent = v;
  });
  const htmlEl = $('[data-bind-html]');
  if (htmlEl) {
    const v = htmlEl.dataset.bindHtml.split('.').reduce((o, k) => (o ? o[k] : undefined), DATA);
    if (v) htmlEl.innerHTML = v.replace(/\*\*(.+?)\*\*/g, '<span>$1</span>');
  }
}

/* big scrolling marquee  -  the lead-in words are outlined (<em>), the closing
   word stays solid, so the track mixes hollow and filled type */
function renderMarqueeBig(id, phrase) {
  const el = $(id);
  if (!el) return;
  const words = String(phrase || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return;
  const lead = words.length > 1 ? words.slice(0, -1).join(' ') : '';
  const accent = lead
    ? `<em>${esc(lead)}</em> ${esc(words[words.length - 1])}`
    : `<em>${esc(words[0])}</em>`;
  const span = `<span>${accent}</span>`;
  el.innerHTML = `<div class="marquee-big-track">${span.repeat(6)}${span.repeat(6)}</div>`;
}

/* ---------------- nav panel ---------------- */

function setNav(open) {
  $('#navPanel').classList.toggle('open', open);
  $('#navPanel').setAttribute('aria-hidden', String(!open));
  $('#menuOpenBtn').classList.toggle('open', open);
  $('#menuOpenBtn').setAttribute('aria-expanded', String(open));
  $('#menuOpenBtn').setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  document.body.style.overflow = open ? 'hidden' : '';
}

function initNav() {
  $('#menuOpenBtn').addEventListener('click', () => {
    setNav(!$('#navPanel').classList.contains('open'));
  });
  document.addEventListener('pointerdown', (e) => {
    if ($('#navPanel').classList.contains('open') &&
        !e.target.closest('#navPanel, #menuOpenBtn')) {
      setNav(false);
    }
  });
  $('#navPanel').addEventListener('click', (e) => {
    if (e.target === $('#navPanel')) setNav(false);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#navPanel').classList.contains('open')) setNav(false); });
  $$('#navSocials').forEach((wrap) => {
    wrap.innerHTML = (DATA.site.socials || []).map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join('');
  });

  // nav links: close panel + smooth scroll
  $$('.nav-menu a').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    const target = id && id.startsWith('#') ? $(id) : null;
    setNav(false);
    if (target) {
      e.preventDefault();
        setTimeout(() => target.scrollIntoView({ behavior: 'smooth' }), 120);
    }
  }));

  // scroll-spy
  const map = { home: '#home', about: '#about', services: '#services', portfolio: '#portfolio', blog: '#blog', projects: '#projects', contact: '#contact' };
  const links = $$('.nav-menu a');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) {
        const href = '#' + en.target.id;
        links.forEach((l) => l.classList.toggle('active', l.getAttribute('href') === href));
      }
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  Object.values(map).forEach((sel) => { const el = $(sel); if (el) io.observe(el); });
}

/* ---------------- hero slider ---------------- */

let heroSlides = [];
let heroTimer = null;
let paused = false;
const SLIDE_MS = 6000;
const CIRCUMFERENCE = 150.8; // 2 * PI * 24

/* A hero slide can play a YouTube video instead of showing a photo. Accepts
   the usual share links (watch?v=, youtu.be, /embed/, /shorts/, /live/) or a
   bare video id, and returns the id or an empty string. */
function youtubeId(value) {
  const src = String(value || '').trim();
  if (!src) return '';
  const match = src.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i);
  if (match) return match[1];
  return /^[A-Za-z0-9_-]{11}$/.test(src) ? src : '';
}

/* True for a URL that points straight at a video file  -  an upload lands in
   /uploads as one  -  which a <video> element can play itself. Same rule the
   inner pages use in page.js. */
function isDirectVideoFile(value) {
  const path = String(value || '').split('#')[0].split('?')[0];
  return /\.(mp4|m4v|webm|ogv|ogg|mov)$/i.test(path);
}

/* What a hero slide shows, in order of preference: an uploaded clip, which
   plays natively and so carries no player chrome and no captions; a YouTube
   link, framed; then a background image. */
function heroMedia(slide) {
  const link = String(slide.videoUrl || '').trim();
  if (isDirectVideoFile(link)) return { kind: 'file', src: imageSrc(link) };
  const videoId = youtubeId(link);
  if (videoId) return { kind: 'embed', src: videoId };
  if (slide.image) return { kind: 'image', src: imageSrc(slide.image) };
  return null;
}

function renderHero() {
  const wrap = $('#heroSlides');
  const slides = (DATA.site.heroSlides || []).filter((s) => s && heroMedia(s));
  wrap.innerHTML = slides.map((s, i) => {
    const media = heroMedia(s);
    let body;
    if (media.kind === 'file') {
      body = `<video class="hero-video" src="${esc(media.src)}" muted loop playsinline autoplay preload="auto" aria-hidden="true"></video>`;
    } else if (media.kind === 'embed') {
      body = `<div class="hero-slide-video" data-video-id="${esc(media.src)}"></div>`;
    } else {
      body = `<img src="${esc(media.src)}" onerror="imageError(event)" alt="${esc(s.title || '')}">`;
    }
    return `
    <div class="hero-slide ${i === 0 ? 'active' : ''}">
      ${body}
    </div>`;
  }).join('');
  heroSlides = slides;
  $('#heroPagination').innerHTML = slides.map((_, i) =>
    `<button class="${i === 0 ? 'active' : ''}" data-i="${i}" aria-label="Go to slide ${i + 1}"></button>`).join('');
  $('#heroPagination').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    clearTimeout(heroTimer);
    updateHeroContent(+b.dataset.i);
    tickHero();
  }));
  $('#heroSocials').innerHTML = (DATA.site.socials || []).map((s) =>
    `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join('');
  updateHeroContent(0);
  requestAnimationFrame(() => {
    const hero = wrap.closest('.hero');
    hero.classList.add('is-ready');
    $('.hero-content').classList.add('hero-content-enter');
  });
}

function updateHeroContent(i) {
  const s = heroSlides[i];
  if (!s) return;
  const titleEl = $('#heroTitle');
  titleEl.textContent = 'KKD FILMS';
  $('#heroSub').textContent = s.title || s.subtitle || '';
  $('#heroAccent').textContent = s.accent || DATA.site.tagline || '';
  $$('.hero-slide').forEach((el, idx) => el.classList.toggle('active', idx === i));
  $$('#heroPagination button').forEach((b, idx) => b.classList.toggle('active', idx === i));
  syncHeroMedia(i);
}

/* Run only the media that is on screen: an uploaded clip is paused when its
   slide leaves, and the YouTube frame is mounted on demand, so nothing keeps
   playing behind the slides you cannot see. Muted and chrome-less either way
    -  the hero video is a moving backdrop, not a player. */
function syncHeroMedia(activeIndex) {
  $$('.hero-slide').forEach((slide, index) => {
    const active = index === activeIndex;

    const clip = slide.querySelector('video.hero-video');
    if (clip) {
      if (active) {
        const started = clip.play();
        // Autoplay can still be refused; the poster frame then stands in.
        if (started && started.catch) started.catch(() => {});
      } else {
        clip.pause();
      }
    }

    const holder = slide.querySelector('.hero-slide-video');
    if (!holder) return;
    const frame = holder.querySelector('iframe');
    if (active) {
      if (frame) return;
      const id = holder.dataset.videoId;
      // cc_load_policy=0 keeps subtitles off, so a video with captions still
      // reads as a plain backdrop.
      const params = `autoplay=1&mute=1&controls=0&loop=1&playlist=${id}` +
        '&cc_load_policy=0&playsinline=1&modestbranding=1&rel=0' +
        '&iv_load_policy=3&fs=0&disablekb=1';
      holder.innerHTML = `<iframe class="hero-video-frame" src="https://www.youtube.com/embed/${id}?${params}"` +
        ' title="Hero video" frameborder="0" tabindex="-1" aria-hidden="true"' +
        ' allow="autoplay; encrypted-media; picture-in-picture"></iframe>';
    } else if (frame) {
      holder.innerHTML = '';
    }
  });
}

function tickHero() {
  if (paused) return;
  const fill = $('#progressFill');
  fill.style.transition = 'none';
  fill.style.strokeDashoffset = CIRCUMFERENCE;
  requestAnimationFrame(() => {
    fill.style.transition = `stroke-dashoffset ${SLIDE_MS}ms linear`;
    fill.style.strokeDashoffset = 0;
  });
  heroTimer = setTimeout(() => { advanceHero(1); tickHero(); }, SLIDE_MS);
}

function advanceHero(dir) {
  if (!heroSlides.length) return;
  const cur = heroSlides.findIndex((_, i) => $$('.hero-slide')[i] && $$('.hero-slide')[i].classList.contains('active'));
  const next = (cur + dir + heroSlides.length) % heroSlides.length;
  clearTimeout(heroTimer);
  updateHeroContent(next);
  tickHero();
}

function togglePause() {
  paused = !paused;
  $('#heroProgress').classList.toggle('paused', paused);
  $('#playIcon').textContent = paused ? '▶' : '❚❚';
  if (paused) {
    clearTimeout(heroTimer);
    $('#progressFill').style.transition = 'none';
    $('#progressFill').style.strokeDashoffset = 0;
  } else {
    tickHero();
  }
}

function initHeroGestures() {
  const hero = $('#home');
  if (!hero) return;
  let startX = 0;
  let startY = 0;
  let moved = false;

  hero.addEventListener('pointerdown', (event) => {
    if (event.target.closest('button, a')) return;
    startX = event.clientX;
    startY = event.clientY;
    moved = false;
    hero.setPointerCapture?.(event.pointerId);
  });
  hero.addEventListener('pointermove', (event) => {
    if (Math.abs(event.clientX - startX) > 8 || Math.abs(event.clientY - startY) > 8) moved = true;
  });
  hero.addEventListener('pointerup', (event) => {
    if (event.target.closest('button, a')) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      advanceHero(dx < 0 ? 1 : -1);
      return;
    }
    if (!moved) {
      const bounds = hero.getBoundingClientRect();
      advanceHero(event.clientX < bounds.left + bounds.width / 2 ? -1 : 1);
    }
  });
  hero.addEventListener('pointercancel', () => { moved = true; });
}

/* ---------------- content sections ---------------- */

function renderAbout() {
  const a = DATA.site.about || {};
  if ($('#aboutImg')) $('#aboutImg').src = imageSrc(a.image) || '/images/aboutImg.jpg';
  if ($('#aboutPoints')) $('#aboutPoints').innerHTML = (a.points || []).slice(0, 3).map((p) => `<li>${esc(p)}</li>`).join('');
  if ($('#statsRow')) $('#statsRow').innerHTML = (DATA.site.stats || []).map((s) => `
    <div class="stat">
      <div class="stat-value">${esc(s.value)}</div>
      <div class="stat-label">${esc(s.label)}</div>
    </div>`).join('');
}

function renderServices() {
  const services = DATA.site.services || [];
  const target = $('#servicesShowcase');
  if (!target) return;
  // centre photo of the showcase: the landing image chosen in the admin, else
  // the first service that has a representative image
  const fallbackService = services.find((service) => representativeServiceImage(service));
  const svcBg = imageSrc(DATA.site.servicesLandingImage || representativeServiceImage(fallbackService) || '');

  const svcBlock = (svc, i, isHalf) => `
    <a class="svc-content-block${isHalf ? ' svc-half' : ''}" href="/service/${serviceSlug(svc.title)}/" style="background:${i % 2 === 0 ? 'var(--bg-2)' : '#1e1e1e'}">
      <div class="svc-content-inner">
        <div class="svc-big-num">${esc(svc.num || String(i + 1).padStart(2, '0'))}</div>
        <div class="dot-heading"><span class="dot"></span><span>${esc(svc.title)}</span></div>
        <div class="svc-desc"><p>${esc(svc.description || '')}</p></div>
      </div>
    </a>`;

  if (services.length === 0) {
    target.innerHTML = '<div class="empty-state" style="padding:60px 40px;color:rgba(255,255,255,0.5);text-align:center;">No services yet.</div>';
    return;
  }

  // two services on the left of the centre photo, the remainder on the right
  const leftServices = services.slice(0, 2);
  const rightServices = services.slice(2);
  const leftHtml = leftServices.map((svc, i) => svcBlock(svc, i, false)).join('');
  const rightHtml = rightServices.map((svc, i) => svcBlock(svc, i + leftServices.length, true)).join('');

  target.innerHTML = `
    <div class="svc-col svc-col-left">
      ${leftHtml}
    </div>
    <div class="svc-col svc-col-center">
      <div class="svc-bg-img" style="${svcBg ? `background-image:url('${esc(svcBg)}')` : 'background:#222'}"></div>
    </div>
    <div class="svc-col svc-col-right">
      ${rightHtml || '<div class="svc-content-block" style="background:var(--bg-2)"><div class="svc-content-inner"></div></div>'}
    </div>`;
}

let activeFilter = 'All';
const serviceSlug = (title) => String(title || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');

/* The image that stands for a service on the landing pages: the gallery image
   flagged as representative in the admin, the older single service image, or
   the first gallery image as a last resort. */
function representativeServiceImage(svc) {
  const gallery = (svc && svc.gallery) || [];
  const featured = gallery.find((item) => item && item.featured && item.image);
  return (featured && featured.image) || (svc && svc.image) || (gallery.find((item) => item && item.image) || {}).image || '';
}

function renderPortfolio() {
  const services = DATA.site.services || [];
  const slug = (title) => String(title || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');
  const segments = services.map((svc, idx) => {
    const representativeImage = representativeServiceImage(svc);
    return `
      <section class="works-segment${idx % 2 ? ' is-reversed' : ''}" id="work-${esc(slug(svc.title))}">
        <div class="works-segment-heading">
          <div class="dot-heading"><span class="dot"></span><span>${esc(svc.title)}</span></div>
          <span class="works-segment-number">${String(idx + 1).padStart(2, '0')}</span>
        </div>
        <div class="works-segment-copy">
          <h3>${esc(svc.title)}</h3>
          <p>${esc(svc.description || 'Selected work developed from concept through final delivery.')}</p>
        </div>
        <div class="works-segment-images">
          ${representativeImage ? `<article class="works-segment-image is-large" data-img-src="${esc(imageSrc(representativeImage))}" data-img-caption="${esc(svc.title)}">
            <img src="${esc(imageSrc(representativeImage))}" onerror="imageError(event)" alt="${esc(svc.title)}" loading="lazy">
            <div class="works-hover"><div class="works-plus">+</div></div>
            <div class="works-image-caption">${esc(svc.title)}<span>${esc(svc.description || '')}</span></div>
          </article>` : '<div class="works-segment-image is-large works-image-empty" aria-hidden="true"></div>'}
        </div>
      </section>`;
  }).join('');
  $('#portfolioShowcase').innerHTML = `
    <div class="works-select-heading">
      <div>
        <div class="section-heading"><span>Select works</span></div>
        <div class="works-select" role="navigation" aria-label="Select work category">
          ${services.map((svc, idx) => `<a href="#work-${esc(slug(svc.title))}">${esc(svc.title)}</a>`).join('')}
        </div>
      </div>
      <a class="section-link" href="/portfolio/">View all work <span aria-hidden="true">→</span></a>
    </div>
    <div class="works-segments">${segments}</div>`;
  $$('.works-segment-image').forEach((card) => card.addEventListener('click', () => {
    if (card.dataset.imgSrc) openLightboxSrc(card.dataset.imgSrc, card.dataset.imgCaption);
  }));
}

function renderProjects() {
  if (!$('#projectsList')) return;
  $('#projectsList').innerHTML = (DATA.projects || []).map((p) => `
    <article class="project-row" data-id="${esc(p.id)}">
      <div class="proj-img"><img src="${esc(imageSrc(p.image))}" onerror="imageError(event)" alt="${esc(p.title)}" loading="lazy"></div>
      <div class="project-info">
        <div class="proj-meta">
          <span class="tag">${esc(p.category || 'Project')}</span>
          ${p.client ? `<span class="client">Client  -  ${esc(p.client)}</span>` : ''}
          ${p.year ? `<span class="year">${esc(p.year)}</span>` : ''}
        </div>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.description || '')}</p>
      </div>
      <div class="project-result">
        <span class="label">Outcome</span>
        <span class="value">${esc(p.result || 'Delivered ✓')}</span>
      </div>
    </article>`).join('');

  $$('.project-row').forEach((row) => row.addEventListener('click', () => openLightbox('projects', row.dataset.id)));
}

function renderGallery() {
  if (!$('#galleryStrip')) return;
  const items = DATA.site.gallery || [];
  $('#galleryStrip').innerHTML = items.map((g) => `
    <figure class="gallery-card" data-id="${esc(g.id)}">
      <img src="${esc(imageSrc(g.image))}" onerror="imageError(event)" alt="${esc(g.caption || '')}" loading="lazy">
      <figcaption>${esc(g.caption || '')}</figcaption>
    </figure>`).join('') || '<p class="gallery-hint">Gallery coming soon  -  add images from the admin panel.</p>';

  $$('.gallery-card').forEach((card) => card.addEventListener('click', () => openLightbox('gallery', card.dataset.id)));
}

/* ---------------- blogs / insights ---------------- */

function renderBlogs() {
  const target = $('#blogShowcase');
  if (!target) return;
  const blogs = DATA.blogs || [];
  if (!blogs.length) {
    target.innerHTML = '<div class="empty-state" style="padding:60px 40px;color:rgba(255,255,255,0.5);text-align:center;">No articles published yet. Check back soon.</div>';
    return;
  }
  const displayed = blogs.slice(0, 3);
  target.innerHTML = displayed.map((b) => {
    const postUrl = b.slug ? `/blog/${esc(b.slug)}/` : `/blog/${esc(b.id)}/`;
    return `
      <article class="blog-card reveal">
        <a class="blog-card-media" href="${postUrl}" aria-label="${esc(b.title)}">
          <img src="${esc(imageSrc(b.image))}" onerror="imageError(event)" alt="${esc(b.title)}" loading="lazy">
        </a>
        <div class="blog-card-content">
          <div class="blog-card-meta">
            ${b.date ? `<span class="blog-card-date">${esc(b.date)}</span>` : ''}
            ${b.author ? `<span class="blog-card-author">${esc(b.author)}</span>` : ''}
          </div>
          <h3 class="blog-card-title">
            <a href="${postUrl}">${esc(b.title)}</a>
          </h3>
          <p class="blog-card-excerpt">${esc(b.excerpt || '')}</p>
          <a class="blog-card-link" href="${postUrl}">Read Article <span aria-hidden="true">→</span></a>
        </div>
      </article>`;
  }).join('');
}

/* ---------------- testimonials ---------------- */

let testiIndex = 0;
let testiTimer = null;

function renderTestimonials() {
  if (!$('#testiQuote')) return;
  // Background photo is editable in the admin panel (Site content > Testimonials)
  const testiBg = imageSrc(DATA.site.testimonialsImage || '');
  const testiSection = document.querySelector('.testimonials');
  if (testiSection) {
    if (testiBg) testiSection.style.setProperty('--testi-bg', `url('${esc(testiBg)}')`);
    else testiSection.style.removeProperty('--testi-bg');
  }
  const items = DATA.site.testimonials || [];
  const show = (i) => {
    const t = items[((i % items.length) + items.length) % items.length];
    if (!t) return;
    $('#testiQuote').innerHTML = `<span class="accent">“</span>${esc(t.quote)}<span class="accent">”</span>`;
    $('#testiAuthor').innerHTML = `<b>${esc(t.name)}</b>&nbsp;&nbsp;·&nbsp;&nbsp;${esc(t.role || '')}`;
    $$('.testi-dots button').forEach((d, idx) => d.classList.toggle('active', idx === i));
  };
  $('#testiDots').innerHTML = items.map((_, i) =>
    `<button class="${i === 0 ? 'active' : ''}" data-i="${i}" aria-label="Testimonial ${i + 1}"></button>`).join('');

  const restart = () => {
    clearInterval(testiTimer);
    testiTimer = setInterval(() => { testiIndex++; show(testiIndex); }, 6500);
  };
  $('#testiDots').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    testiIndex = +b.dataset.i;
    show(testiIndex);
    restart();
  }));
  show(0);
  restart();
}

/* ---------------- contact ---------------- */

function renderContact() {
  if (!$('#contactInfo')) return;
  const c = DATA.site.contact || {};
  const rows = [
    { label: 'Street address', html: esc(c.address || '') },
    { label: 'Phone number', html: `<a href="tel:${esc(c.phone || '')}">${esc(c.phone || '')}</a>` },
    { label: 'Email enquiry', html: `<a href="mailto:${esc(c.email || '')}">${esc(c.email || '')}</a>` },
    { label: 'Working hours', html: esc(c.hours || '') }
  ];
  $('#contactInfo').innerHTML = rows.map((r) => `
    <div class="info-item">
      <div class="dot-heading"><span class="dot"></span><span>${r.label}</span></div>
      <p>${r.html}</p>
    </div>`).join('') + `
    <div class="info-item">
      <div class="dot-heading"><span class="dot"></span><span>Follow us</span></div>
      <div class="contact-socials">${(DATA.site.socials || []).map((s) =>
        `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join('')}</div>
    </div>`;
}

function initContactForm() {
  if (!$('#contactForm')) return;
  $('#contactForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const status = $('#formStatus');
    const btn = $('#formSubmit');
    const payload = {
      name: $('#cf-name').value.trim(),
      email: $('#cf-email').value.trim(),
      subject: $('#cf-subject').value.trim(),
      message: $('#cf-message').value.trim()
    };
    if (!payload.name || !payload.email || !payload.message) {
      status.textContent = 'Please fill in the required fields.';
      status.className = 'form-status err';
      return;
    }
    btn.disabled = true;
    status.textContent = 'Sending…';
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Failed');
      status.textContent = 'Message sent! We will get back to you soon.';
      status.className = 'form-status ok';
      form.reset();
    } catch (err) {
      status.textContent = 'Something went wrong. Please try again.';
      status.className = 'form-status err';
    } finally {
      btn.disabled = false;
    }
  });
}

/* ---------------- lightbox ---------------- */

const lightboxItems = [];
let lbIndex = 0;

function openLightbox(source, id) {
  lightboxItems.length = 0;
  const collect = (items, isSiteGallery) => items.forEach((it) => {
    lightboxItems.push({
      image: it.image,
      caption: isSiteGallery ? it.caption : (it.title || it.caption || '')
    });
  });
  if (source === 'portfolio') collect(DATA.portfolio, false);
  else if (source === 'projects') collect(DATA.projects, false);
  else collect(DATA.site.gallery || [], true);

  const el = document.querySelector(`[data-id="${id}"] img`);
  const matchIdx = lightboxItems.findIndex((it) => el && it.image === el.src);
  lbIndex = matchIdx >= 0 ? matchIdx : 0;
  showLightbox();
}

function openLightboxSrc(src, caption) {
  lightboxItems.length = 0;
  lightboxItems.push({ image: src, caption: caption || '' });
  lbIndex = 0;
  $('#lightbox').classList.add('single-image');
  showLightbox();
}

function showLightbox() {
  const it = lightboxItems[lbIndex];
  if (!it) return;
  $('#lbImg').src = it.image;
  $('#lbCaption').textContent = it.caption;
  $('#lightbox').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeLightbox() {
  $('#lightbox').classList.remove('open');
  $('#lightbox').classList.remove('single-image');
  document.body.style.overflow = '';
}

function navLightbox(dir) {
  if (!lightboxItems.length) return;
  lbIndex = (lbIndex + dir + lightboxItems.length) % lightboxItems.length;
  showLightbox();
}

/* ---------------- misc ---------------- */

function initMisc() {
  $('#year').textContent = new Date().getFullYear();

  // to-top visibility
  const toTop = $('.to-top');
  window.addEventListener('scroll', () => toTop.classList.toggle('show', window.scrollY > 600), { passive: true });

  // lightbox
  $('#lbClose').addEventListener('click', closeLightbox);
  $('#lbPrev').addEventListener('click', () => navLightbox(-1));
  $('#lbNext').addEventListener('click', () => navLightbox(1));
  $('#lightbox').addEventListener('click', (e) => { if (e.target === $('#lightbox')) closeLightbox(); });
  document.addEventListener('keydown', (e) => {
    if (!$('#lightbox').classList.contains('open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') navLightbox(-1);
    if (e.key === 'ArrowRight') navLightbox(1);
  });

  // hero controls
  $('#prevSlide').addEventListener('click', () => advanceHero(-1));
  $('#nextSlide').addEventListener('click', () => advanceHero(1));
  $('#heroProgress').addEventListener('click', togglePause);
  initHeroGestures();

  // reveal on scroll
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) {
        en.target.classList.add('in');
        io.unobserve(en.target);
      }
    });
  }, { threshold: 0.12 });
  $$('.reveal').forEach((el) => io.observe(el));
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

/* ---------------- boot ---------------- */

async function init() {
  guardRemoteImages();
  try {
    const res = await fetch('/api/site', { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const json = await res.json();
      if (json && json.site) DATA = json;
    }
  } catch (err) {
    console.warn('API unavailable  -  using default content.', err);
  }

  bindText();
  const marquees = { ...DEFAULT_MARQUEES, ...(DATA.site.marqueeTitles || {}) };
  Object.entries(marquees).forEach(([key, phrase]) => renderMarqueeBig('#mq-' + key, phrase));
  initNav();
  renderHero();
  renderAbout();
  renderServices();
  renderPortfolio();
  renderBlogs();
  renderProjects();
  renderGallery();
  renderTestimonials();
  renderContact();
  initContactForm();
  initMisc();

  tickHero();
  setNav(false);

  setTimeout(() => $('#preloader').classList.add('done'), 900);
}

document.addEventListener('DOMContentLoaded', init);
window.addEventListener('load', () => setTimeout(() => { const p = $('#preloader'); if (p) p.classList.add('done'); }, 300));
