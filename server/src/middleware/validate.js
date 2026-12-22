const ApiError = require('../utils/apiError');

function validate(schemas) {
  return (req, res, next) => {
    const details = [];

    for (const key of ['body', 'query', 'params']) {
      if (!schemas[key]) continue;

      const result = schemas[key].safeParse(req[key]);

      if (!result.success) {
        for (const issue of result.error.issues) {
          details.push({
            in: key,
            field: issue.path.join('.'),
            message: issue.message,
          });
        }
      } else {
        Object.defineProperty(req, key, {
          value: result.data,
          writable: true,
          configurable: true,
          enumerable: true,
        });
      }
    }

    if (details.length > 0) {
      const err = new ApiError(400, 'Validation failed', 'VALIDATION_ERROR');
      err.details = details;
      return next(err);
    }

    next();
  };
}

module.exports = { validate };
