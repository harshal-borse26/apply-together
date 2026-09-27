import { ApiError } from '../utils/ApiError.js';

// Express 5 exposes req.query as a getter-only property, so a plain assignment
// throws in strict mode. Redefine the property instead of shadowing the getter.
const applyValidated = (req, source, data) => {
  if (source === 'query') {
    Object.defineProperty(req, 'query', {
      value: data,
      writable: true,
      configurable: true,
      enumerable: true,
    });
    return;
  }
  req[source] = data;
};

const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);

  if (!result.success) {
    const errors = result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    return next(new ApiError(400, 'Validation failed', errors));
  }

  applyValidated(req, source, result.data);
  return next();
};

export default validate;
