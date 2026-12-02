function asyncHandler(handler) {
  return (req, res, next) => {
    try {
      const result = handler(req, res, next);
      return result && result.then ? result.catch(next) : undefined;
    } catch (err) {
      return next(err);
    }
  };
}

module.exports = { asyncHandler };
