import sanitizeHtmlLib from 'sanitize-html';

/**
 * Strict schema-based HTML sanitizer for rich text email bodies.
 * Rejects unsafe tags, scripts, event handlers, and javascript: / data: protocols.
 */
const SANITIZE_OPTIONS = {
  allowedTags: [
    'p',
    'br',
    'strong',
    'b',
    'em',
    'i',
    'u',
    's',
    'strike',
    'a',
    'ul',
    'ol',
    'li',
    'h1',
    'h2',
    'h3',
    'h4',
    'blockquote',
    'div',
    'span',
  ],
  allowedAttributes: {
    a: ['href', 'target', 'rel'],
    div: ['style'],
    p: ['style'],
    span: ['style'],
    h1: ['style'],
    h2: ['style'],
    h3: ['style'],
    h4: ['style'],
    li: ['style'],
  },
  allowedStyles: {
    '*': {
      'text-align': [/^(left|center|right|justify)$/i],
    },
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: {
    a: ['http', 'https', 'mailto'],
  },
  transformTags: {
    a: (tagName, attribs) => {
      // Force safe rel and target
      const href = attribs.href || '';
      return {
        tagName: 'a',
        attribs: {
          ...attribs,
          href,
          rel: 'noopener noreferrer',
          target: '_blank',
        },
      };
    },
  },
};

/**
 * Sanitize an HTML string on the server using our strict allowlist.
 *
 * @param {string} html
 * @returns {string} Sanitized safe HTML
 */
export const sanitizeHtml = (html) => {
  if (!html || typeof html !== 'string') return '';
  return sanitizeHtmlLib(html, SANITIZE_OPTIONS);
};

/**
 * Convert an HTML string to a readable plain-text alternative.
 * Preserves paragraphs, line breaks, bullet lists, and anchor links.
 *
 * @param {string} html
 * @returns {string} Clean plain text
 */
export const htmlToPlainText = (html) => {
  if (!html || typeof html !== 'string') return '';

  let text = html;

  // Convert links: <a href="url">text</a> -> text (url)
  text = text.replace(/<a\b[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gi, (match, href, content) => {
    const cleanContent = content.replace(/<[^>]+>/g, '').trim();
    if (!href || href === cleanContent) return cleanContent;
    return `${cleanContent} (${href})`;
  });

  // Convert block elements & breaks to newlines
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<\/p>/gi, '\n\n');
  text = text.replace(/<\/div>/gi, '\n');
  text = text.replace(/<\/h[1-6]>/gi, '\n\n');
  text = text.replace(/<li[^>]*>/gi, '• ');
  text = text.replace(/<\/li>/gi, '\n');
  text = text.replace(/<\/ul>|<\/ol>/gi, '\n');
  text = text.replace(/<\/blockquote>/gi, '\n\n');

  // Strip any remaining tags
  text = text.replace(/<[^>]+>/g, '');

  // Decode common HTML entities
  text = text
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

  // Normalize excessive blank lines (max 2 consecutive newlines)
  text = text.replace(/\n{3,}/g, '\n\n');

  return text.trim();
};
