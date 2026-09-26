export const getApiErrorMessage = (error, fallback = 'Something went wrong. Please try again.') =>
  error?.response?.data?.message || fallback;

export const getApiErrors = (error) =>
  Array.isArray(error?.response?.data?.errors) ? error.response.data.errors : [];
