function sendResult(res, result) {
  if (result && result.error) return res.status(result.status).json({ error: result.error });
  return res.json(result);
}

function createContentController(contentService) {
  const crud = (collectionName) => ({
    list: async (req, res) => sendResult(res, await contentService.list(collectionName)),
    create: async (req, res) => sendResult(res, await contentService.create(collectionName, req.body)),
    update: async (req, res) => sendResult(
      res,
      await contentService.update(collectionName, req.params.id, req.body)
    ),
    remove: async (req, res) => sendResult(res, await contentService.remove(collectionName, req.params.id))
  });

  return {
    getSite: async (req, res) => sendResult(res, await contentService.getSite()),
    getAdmin: async (req, res) => sendResult(res, await contentService.getAdmin()),

    contact: async (req, res) => {
      const { name, email, subject, message } = req.body || {};
      if (!name || !email || !message) {
        return res.status(400).json({ error: 'Name, email and message are required' });
      }
      if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email.trim()) ||
        typeof message !== 'string' || message.length > 5000) {
        return res.status(400).json({ error: 'Please provide a valid email and message (max 5000 characters)' });
      }
      await contentService.addMessage({ name, email, subject, message });
      res.json({ ok: true });
    },

    updateSite: async (req, res) => sendResult(res, await contentService.updateSite(req.body || {})),


    portfolio: crud('portfolio'),
    projects: crud('projects'),
    blogs: crud('blogs'),
    getBlog: async (req, res) => sendResult(res, await contentService.getBlog(req.params.slugOrId)),
    messages: {
      list: async (req, res) => sendResult(res, await contentService.list('messages')),
      create: async (req, res) => sendResult(res, await contentService.createMessage(req.body)),
      update: async (req, res) => sendResult(
        res,
        await contentService.update('messages', req.params.id, req.body)
      ),
      remove: async (req, res) => sendResult(res, await contentService.removeMessage(req.params.id))
    },

    createSlide: async (req, res) => sendResult(res, await contentService.createSlide(req.body)),
    updateSlide: async (req, res) => sendResult(
      res,
      await contentService.updateSlide(req.params.id, req.body)
    ),
    removeSlide: async (req, res) => sendResult(res, await contentService.removeSlide(req.params.id)),

    createGallery: async (req, res) => sendResult(res, await contentService.createGalleryItem(req.body)),
    updateGallery: async (req, res) => sendResult(
      res,
      await contentService.updateGalleryItem(req.params.id, req.body)
    ),
    removeGallery: async (req, res) => sendResult(res, await contentService.removeGalleryItem(req.params.id)),

    listServiceGallery: async (req, res) => sendResult(res, await contentService.listServiceGallery(req.params.serviceId)),
    addServiceGalleryImage: async (req, res) => sendResult(res, await contentService.addServiceGalleryImage(req.params.serviceId, req.body)),
    updateServiceGalleryImage: async (req, res) => sendResult(
      res,
      await contentService.updateServiceGalleryImage(req.params.serviceId, req.params.imageId, req.body)
    ),
    removeServiceGalleryImage: async (req, res) => sendResult(
      res,
      await contentService.removeServiceGalleryImage(req.params.serviceId, req.params.imageId)
    ),

    createService: async (req, res) => sendResult(res, await contentService.createService(req.body)),
    updateService: async (req, res) => sendResult(
      res,
      await contentService.updateService(parseInt(req.params.idx, 10), req.body)
    ),
    removeService: async (req, res) => sendResult(
      res,
      await contentService.removeService(parseInt(req.params.idx, 10))
    ),

    removeMessage: async (req, res) => sendResult(res, await contentService.removeMessage(req.params.id))
  };
}

module.exports = { createContentController };
