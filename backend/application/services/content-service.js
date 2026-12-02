const crypto = require('crypto');

const SITE_KEYS = [
  'name', 'logo', 'tagline', 'marquee', 'marqueeTitles', 'about', 'services', 'servicesLandingImage', 'stats',
  'testimonials', 'testimonialsImage', 'contact', 'socials'
];

function uid(prefix) {
  return `${prefix || 'id'}-${crypto.randomBytes(4).toString('hex')}`;
}

const DEFAULT_BLOGS = [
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
];

class ContentService {
  constructor(store) {
    this.store = store;
  }

  async _ensureBlogs(db) {
    if (!Array.isArray(db.blogs) || db.blogs.length === 0) {
      db.blogs = [...DEFAULT_BLOGS];
      try {
        await this.store.save(db);
      } catch (e) {
        /* ignore save error if readonly */
      }
    }
    return db.blogs;
  }

  async getSite() {
    const db = await this.store.load();
    const blogs = await this._ensureBlogs(db);
    return { ok: true, site: db.site, portfolio: db.portfolio, projects: db.projects, blogs };
  }

  async getAdmin() {
    const db = await this.store.load();
    const blogs = await this._ensureBlogs(db);
    return {
      ok: true,
      site: db.site,
      portfolio: db.portfolio,
      projects: db.projects,
      blogs,
      messages: db.messages,
      admin: {
        username: db.admin && db.admin.username,
        name: db.admin && db.admin.name,
        email: db.admin && db.admin.email
      }
    };
  }

  async getBlog(slugOrId) {
    const db = await this.store.load();
    const blogs = await this._ensureBlogs(db);
    const item = blogs.find((b) => b.slug === slugOrId || b.id === slugOrId);
    if (!item) return { error: 'Blog post not found', status: 404 };
    return { ok: true, item };
  }

  async updateSite(incoming) {
    const db = await this.store.load();
    db.site = db.site || {};
    for (const key of SITE_KEYS) {
      if (incoming[key] !== undefined) db.site[key] = incoming[key];
    }
    await this.store.save(db);
    return { ok: true, site: db.site };
  }

  async addMessage({ name, email, subject, message }) {
    const db = await this.store.load();
    db.messages = db.messages || [];
    const item = {
      id: uid('msg'),
      name: String(name).slice(0, 120),
      email: String(email).slice(0, 160),
      subject: String(subject || '').slice(0, 160),
      message: String(message).slice(0, 4000),
      date: new Date().toISOString()
    };
    db.messages.unshift(item);
    await this.store.save(db);
    return item;
  }

  async createMessage(body) {
    if (!body || !body.name || !body.email || !body.message) {
      return { error: 'Name, email and message are required', status: 400 };
    }
    const item = await this.addMessage({
      name: body.name,
      email: body.email,
      subject: body.subject,
      message: body.message
    });
    return { ok: true, item };
  }

  async list(collectionName) {
    const db = await this.store.load();
    if (collectionName === 'blogs') await this._ensureBlogs(db);
    return { ok: true, items: db[collectionName] || [] };
  }

  async create(collectionName, body) {
    const db = await this.store.load();
    const prefix = collectionName === 'portfolio' ? 'p' : (collectionName === 'blogs' ? 'blog' : 'pr');
    const item = { ...(body || {}), id: uid(prefix) };
    if (collectionName === 'blogs') {
      if (!item.slug && item.title) {
        item.slug = item.title.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      }
      if (!item.date) {
        item.date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      }
      if (!item.author) {
        item.author = 'KKD Films • 4 min read';
      }
    }
    db[collectionName] = db[collectionName] || [];
    db[collectionName].push(item);
    await this.store.save(db);
    return { ok: true, item };
  }

  async update(collectionName, id, body, notFoundMessage = 'Item not found') {
    const db = await this.store.load();
    const items = db[collectionName] || [];
    const index = items.findIndex((item) => item.id === id);
    if (index === -1) return { error: notFoundMessage, status: 404 };
    const updated = { ...items[index], ...(body || {}), id };
    if (collectionName === 'blogs' && !updated.slug && updated.title) {
      updated.slug = updated.title.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    }
    items[index] = updated;
    await this.store.save(db);
    return { ok: true, item: items[index] };
  }

  async remove(collectionName, id) {
    const db = await this.store.load();
    db[collectionName] = (db[collectionName] || []).filter((item) => item.id !== id);
    await this.store.save(db);
    return { ok: true };
  }

  async removeMessage(id) {
    return this.remove('messages', id);
  }

  async createSlide(body) {
    const db = await this.store.load();
    const item = { ...(body || {}), id: uid('slide') };
    db.site.heroSlides = db.site.heroSlides || [];
    db.site.heroSlides.push(item);
    await this.store.save(db);
    return { ok: true, item };
  }

  async updateSlide(id, body) {
    const db = await this.store.load();
    const items = db.site.heroSlides || [];
    const index = items.findIndex((item) => item.id === id);
    if (index === -1) return { error: 'Slide not found', status: 404 };
    items[index] = { ...items[index], ...(body || {}), id };
    await this.store.save(db);
    return { ok: true, item: items[index] };
  }

  async removeSlide(id) {
    const db = await this.store.load();
    db.site.heroSlides = (db.site.heroSlides || []).filter((item) => item.id !== id);
    await this.store.save(db);
    return { ok: true };
  }

  async createGalleryItem(body) {
    const db = await this.store.load();
    const item = { ...(body || {}), id: uid('g') };
    db.site.gallery = db.site.gallery || [];
    db.site.gallery.push(item);
    await this.store.save(db);
    return { ok: true, item };
  }

  async updateGalleryItem(id, body) {
    const db = await this.store.load();
    const items = db.site.gallery || [];
    const index = items.findIndex((item) => item.id === id);
    if (index === -1) return { error: 'Item not found', status: 404 };
    items[index] = { ...items[index], ...(body || {}), id };
    await this.store.save(db);
    return { ok: true, item: items[index] };
  }

  async removeGalleryItem(id) {
    const db = await this.store.load();
    db.site.gallery = (db.site.gallery || []).filter((item) => item.id !== id);
    await this.store.save(db);
    return { ok: true };
  }

  _findServiceIndex(db, serviceId) {
    const services = db.site.services || [];
    return services.findIndex((s) => s.num === serviceId || String(services.indexOf(s) + 1) === serviceId);
  }

  async listServiceGallery(serviceId) {
    const db = await this.store.load();
    const idx = this._findServiceIndex(db, serviceId);
    if (idx === -1) return { error: 'Service not found', status: 404 };
    return { ok: true, items: (db.site.services[idx].gallery || []) };
  }

  async addServiceGalleryImage(serviceId, body) {
    const db = await this.store.load();
    const idx = this._findServiceIndex(db, serviceId);
    if (idx === -1) return { error: 'Service not found', status: 404 };
    const svc = db.site.services[idx];
    svc.gallery = svc.gallery || [];
    const item = { ...(body || {}), id: uid('sg') };
    svc.gallery.push(item);
    await this.store.save(db);
    return { ok: true, item };
  }

  async updateServiceGalleryImage(serviceId, imageId, body) {
    const db = await this.store.load();
    const idx = this._findServiceIndex(db, serviceId);
    if (idx === -1) return { error: 'Service not found', status: 404 };
    const gallery = db.site.services[idx].gallery || [];
    const imgIdx = gallery.findIndex((g) => g.id === imageId);
    if (imgIdx === -1) return { error: 'Image not found', status: 404 };
    gallery[imgIdx] = { ...gallery[imgIdx], ...(body || {}), id: imageId };
    await this.store.save(db);
    return { ok: true, item: gallery[imgIdx] };
  }

  async removeServiceGalleryImage(serviceId, imageId) {
    const db = await this.store.load();
    const idx = this._findServiceIndex(db, serviceId);
    if (idx === -1) return { error: 'Service not found', status: 404 };
    const svc = db.site.services[idx];
    svc.gallery = (svc.gallery || []).filter((g) => g.id !== imageId);
    await this.store.save(db);
    return { ok: true };
  }

  async createService(body) {
    const db = await this.store.load();
    db.site.services = db.site.services || [];
    const num = String(db.site.services.length + 1).padStart(2, '0');
    const item = {
      num,
      title: (body && body.title) || 'New Service',
      description: (body && body.description) || '',
      image: (body && body.image) || '',
      gallery: []
    };
    db.site.services.push(item);
    await this.store.save(db);
    return { ok: true, item };
  }

  async updateService(idx, body) {
    const db = await this.store.load();
    const services = db.site.services || [];
    if (idx < 0 || idx >= services.length) return { error: 'Service not found', status: 404 };
    const svc = services[idx];
    if (body.title !== undefined) svc.title = body.title;
    if (body.description !== undefined) svc.description = body.description;
    if (body.image !== undefined) svc.image = body.image;
    if (body.gallery !== undefined) svc.gallery = body.gallery;
    await this.store.save(db);
    return { ok: true, item: svc };
  }

  async removeService(idx) {
    const db = await this.store.load();
    const services = db.site.services || [];
    if (idx < 0 || idx >= services.length) return { error: 'Service not found', status: 404 };
    services.splice(idx, 1);
    services.forEach((s, i) => { s.num = String(i + 1).padStart(2, '0'); });
    await this.store.save(db);
    return { ok: true };
  }
}

module.exports = { ContentService };
