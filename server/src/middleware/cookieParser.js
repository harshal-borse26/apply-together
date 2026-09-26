const parseCookies = (header = '') => {
  const cookies = {};
  for (const segment of header.split(';')) {
    const separatorIndex = segment.indexOf('=');
    if (separatorIndex === -1) continue;
    const name = segment.slice(0, separatorIndex).trim();
    if (!name) continue;
    const value = segment.slice(separatorIndex + 1).trim();
    try {
      cookies[name] = decodeURIComponent(value);
    } catch {
      cookies[name] = value;
    }
  }
  return cookies;
};

const cookieParser = (req, _res, next) => {
  req.cookies = parseCookies(req.headers.cookie || '');
  next();
};

export default cookieParser;
