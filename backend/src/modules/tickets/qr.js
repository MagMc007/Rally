import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { env } from '../../config/env.js';
import { QR_CONFIG } from './constants.js';

/**
 * Generates a short, non-sequential, human-readable unique ticket identifier.
 * Uses a cryptographically secure pseudorandom number generator (CSPRNG)
 * with an unambiguous alphanumeric alphabet to prevent human transcription errors.
 *
 * @returns {string} Human-readable ticket code (e.g. "RLY-8F3K29QX")
 */
export function generateTicketCode() {
  const alphabet = QR_CONFIG.CODE_ALPHABET;
  const alphabetLength = alphabet.length;
  const length = QR_CONFIG.TICKET_CODE_LENGTH;
  const randomBytes = crypto.randomBytes(length);

  let code = '';
  for (let i = 0; i < length; i++) {
    code += alphabet[randomBytes[i] % alphabetLength];
  }

  return `${QR_CONFIG.TICKET_CODE_PREFIX}${code}`;
}

/**
 * Encodes a JSON payload into a Base64URL string without padding.
 *
 * @param {object} obj JSON serializable object
 * @returns {string} Base64URL encoded string
 */
function toBase64Url(obj) {
  return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
}

/**
 * Decodes a Base64URL string into an object.
 *
 * @param {string} str Base64URL string
 * @returns {object} Parsed JSON object
 */
function fromBase64Url(str) {
  return JSON.parse(Buffer.from(str, 'base64url').toString('utf8'));
}

/**
 * Computes an HMAC-SHA256 signature for a string using a secret key.
 *
 * @param {string} data Input data string
 * @param {string} secret Secret signing key
 * @returns {Buffer} Raw signature digest buffer
 */
function computeHmac(data, secret) {
  return crypto.createHmac('sha256', secret).update(data, 'utf8').digest();
}

/**
 * Signs a ticket payload into a secure, tamper-proof QR validation token.
 * Token format: base64url(JSON({ tid, eid, v, iat })) + "." + base64url(HMAC_SHA256(payload, secret))
 *
 * @param {object} params
 * @param {string} params.ticketId UUID of the ticket
 * @param {string} params.eventId UUID of the event
 * @param {number} [params.version=1] Token schema version for secret rotation support
 * @param {number} [params.issuedAt] Issuance timestamp in milliseconds
 * @param {string} [params.secret] Custom secret key (defaults to env.QR_SIGNING_SECRET)
 * @returns {string} Signed QR token string
 */
export function signQrToken({
  ticketId,
  eventId,
  version = QR_CONFIG.CURRENT_VERSION,
  issuedAt = Date.now(),
  secret = env.QR_SIGNING_SECRET,
}) {
  if (!ticketId || !eventId) {
    throw new Error('Both ticketId and eventId are required to construct a QR token');
  }

  const payload = {
    tid: ticketId,
    eid: eventId,
    v: version,
    iat: issuedAt,
  };

  const encodedPayload = toBase64Url(payload);
  const signatureBuffer = computeHmac(encodedPayload, secret);
  const encodedSignature = signatureBuffer.toString('base64url');

  return `${encodedPayload}.${encodedSignature}`;
}

/**
 * Cryptographically verifies a signed QR token using constant-time comparison.
 * Extracts and returns the verified token payload upon success.
 *
 * @param {string} token Signed QR token string
 * @param {string} [secret] Secret signing key (defaults to env.QR_SIGNING_SECRET)
 * @returns {{ valid: boolean, payload?: { tid: string, eid: string, v: number, iat: number }, error?: string }}
 */
export function verifyQrToken(token, secret = env.QR_SIGNING_SECRET) {
  if (!token || typeof token !== 'string') {
    return { valid: false, error: 'TOKEN_REQUIRED' };
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return { valid: false, error: 'MALFORMED_TOKEN' };
  }

  const [encodedPayload, encodedSignature] = parts;

  if (!encodedPayload || !encodedSignature) {
    return { valid: false, error: 'MALFORMED_TOKEN' };
  }

  try {
    const expectedSignatureBuffer = computeHmac(encodedPayload, secret);
    const providedSignatureBuffer = Buffer.from(encodedSignature, 'base64url');

    if (expectedSignatureBuffer.length !== providedSignatureBuffer.length) {
      return { valid: false, error: 'INVALID_SIGNATURE_LENGTH' };
    }

    const signaturesMatch = crypto.timingSafeEqual(
      expectedSignatureBuffer,
      providedSignatureBuffer
    );

    if (!signaturesMatch) {
      return { valid: false, error: 'INVALID_SIGNATURE' };
    }

    const payload = fromBase64Url(encodedPayload);

    if (!payload.tid || !payload.eid || typeof payload.v !== 'number') {
      return { valid: false, error: 'INVALID_PAYLOAD_STRUCTURE' };
    }

    return {
      valid: true,
      payload,
    };
  } catch (err) {
    return { valid: false, error: 'VERIFICATION_FAILED' };
  }
}

/**
 * Generates a base64 Data URL representation of a QR code for direct frontend display.
 *
 * @param {string} token Content string to encode into the QR image
 * @param {object} [options] Rendering overrides (width, margin, color)
 * @returns {Promise<string>} Data URL (e.g. "data:image/png;base64,...")
 */
export async function renderQrDataUrl(token, options = {}) {
  const qrOptions = {
    errorCorrectionLevel: QR_CONFIG.ERROR_CORRECTION_LEVEL,
    margin: QR_CONFIG.DEFAULT_QR_MARGIN,
    width: QR_CONFIG.DEFAULT_QR_WIDTH,
    color: {
      dark: '#000000',
      light: '#ffffff',
    },
    ...options,
  };

  return QRCode.toDataURL(token, qrOptions);
}

/**
 * Generates a raw PNG Buffer representation of a QR code for file streaming and email attachments.
 *
 * @param {string} token Content string to encode into the QR image
 * @param {object} [options] Rendering overrides (width, margin, color)
 * @returns {Promise<Buffer>} PNG image buffer
 */
export async function renderQrBuffer(token, options = {}) {
  const qrOptions = {
    errorCorrectionLevel: QR_CONFIG.ERROR_CORRECTION_LEVEL,
    margin: QR_CONFIG.DEFAULT_QR_MARGIN,
    width: QR_CONFIG.DEFAULT_QR_WIDTH,
    color: {
      dark: '#000000',
      light: '#ffffff',
    },
    ...options,
  };

  return QRCode.toBuffer(token, qrOptions);
}

/**
 * Generates an SVG string representation of a QR code for vector rendering.
 *
 * @param {string} token Content string to encode into the QR image
 * @param {object} [options] Rendering overrides
 * @returns {Promise<string>} SVG XML string
 */
export async function renderQrSvg(token, options = {}) {
  const qrOptions = {
    type: 'svg',
    errorCorrectionLevel: QR_CONFIG.ERROR_CORRECTION_LEVEL,
    margin: QR_CONFIG.DEFAULT_QR_MARGIN,
    width: QR_CONFIG.DEFAULT_QR_WIDTH,
    ...options,
  };

  return QRCode.toString(token, qrOptions);
}

export default {
  generateTicketCode,
  signQrToken,
  verifyQrToken,
  renderQrDataUrl,
  renderQrBuffer,
  renderQrSvg,
};
