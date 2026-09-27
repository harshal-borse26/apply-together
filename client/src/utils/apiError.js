export const getApiErrorMessage = (error, fallback = 'Something went wrong. Please try again.') =>
  error?.response?.data?.message || fallback;

export const getApiErrors = (error) =>
  Array.isArray(error?.response?.data?.errors) ? error.response.data.errors : [];

/** Maps API field errors ({ path, message }) to a field -> message object. */
export const getApiFieldErrors = (error) =>
  getApiErrors(error).reduce((acc, item) => {
    if (item?.path) acc[item.path] = item.message;
    return acc;
  }, {});
