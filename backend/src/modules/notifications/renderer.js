import { TEMPLATES } from './templates/index.js';
import { wrapInLayout } from './templates/layout.js';

/**
 * Escapes unsafe characters for HTML context to prevent cross-site scripting (XSS)
 * or HTML injection attacks from user-provided input.
 *
 * @param {*} value
 * @returns {string}
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Recursively escapes all string values in an object or array to ensure safe HTML insertion.
 *
 * @param {*} data
 * @returns {*} Sanitized copy of data
 */
export function sanitizeTemplateData(data) {
  if (data === null || data === undefined) {
    return data;
  }
  if (typeof data === 'string') {
    return escapeHtml(data);
  }
  if (Array.isArray(data)) {
    return data.map((item) => sanitizeTemplateData(item));
  }
  if (typeof data === 'object') {
    const sanitized = {};
    for (const [key, value] of Object.entries(data)) {
      sanitized[key] = sanitizeTemplateData(value);
    }
    return sanitized;
  }
  return data;
}

/**
 * Converts an HTML string into clean plain text for fallback email bodies.
 *
 * @param {string} html
 * @returns {string}
 */
export function stripHtml(html) {
  if (!html) return '';

  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<br\s*[\/]?>/gi, '\n')
    .replace(/<\/(p|div|tr|h1|h2|h3|h4|h5|h6|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&bull;/gi, '•')
    .replace(/&times;/gi, 'x')
    .replace(/&copy;/gi, '©')
    .replace(/\n\s*\n\s*\n/g, '\n\n')
    .trim();
}

/**
 * Renders an email by template identifier with full HTML sanitization and layout wrapping.
 *
 * @param {string} templateName - One of NOTIFICATION_TEMPLATES
 * @param {Object} [rawData={}] - Dynamic parameters supplied for template interpolation
 * @returns {{ subject: string, html: string, text: string }}
 */
export function renderEmail(templateName, rawData = {}) {
  const template = TEMPLATES[templateName];
  if (!template) {
    throw new Error(`Email template '${templateName}' is not registered`);
  }

  // Sanitize data for HTML generation to prevent injection
  const safeData = sanitizeTemplateData(rawData);

  const subject = template.subject(safeData);
  const content = template.html(safeData);
  const actionUrl = template.actionUrl ? template.actionUrl(safeData) : null;
  const actionText = template.actionText ? template.actionText(safeData) : null;

  const html = wrapInLayout({
    title: subject,
    content,
    actionUrl,
    actionText,
  });

  const text = template.text ? template.text(rawData) : stripHtml(html);

  return {
    subject,
    html,
    text,
  };
}
