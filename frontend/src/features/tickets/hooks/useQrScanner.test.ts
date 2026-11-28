import { describe, expect, it } from 'vitest';
import {
  checkScannerEnvironment,
  classifyCameraError,
  getNextCameraDevice,
  isScannerStoppableState,
  shouldAcceptDecode,
  type ScannerDevice,
} from './useQrScanner';

describe('useQrScanner helpers', () => {
  describe('checkScannerEnvironment', () => {
    it('returns insecure-context when not in a secure context', () => {
      expect(
        checkScannerEnvironment({ isSecureContext: false, hasMediaDevices: true })
      ).toBe('insecure-context');
    });

    it('returns unsupported when mediaDevices.getUserMedia is unavailable', () => {
      expect(
        checkScannerEnvironment({ isSecureContext: true, hasMediaDevices: false })
      ).toBe('unsupported');
    });

    it('returns null when environment supports camera capture', () => {
      expect(
        checkScannerEnvironment({ isSecureContext: true, hasMediaDevices: true })
      ).toBeNull();
    });
  });

  describe('classifyCameraError', () => {
    const validEnv = { isSecureContext: true, hasMediaDevices: true };

    it('prioritizes environment checks before inspecting error details', () => {
      const error = new DOMException('Denied', 'NotAllowedError');
      expect(
        classifyCameraError(error, { isSecureContext: false, hasMediaDevices: true })
      ).toBe('insecure-context');
      expect(
        classifyCameraError(error, { isSecureContext: true, hasMediaDevices: false })
      ).toBe('unsupported');
    });

    it('classifies permission errors as denied', () => {
      const notAllowed = Object.assign(new Error('Permission denied'), {
        name: 'NotAllowedError',
      });
      const permDenied = Object.assign(new Error('User denied access'), {
        name: 'PermissionDeniedError',
      });

      expect(classifyCameraError(notAllowed, validEnv)).toBe('denied');
      expect(classifyCameraError(permDenied, validEnv)).toBe('denied');
      expect(classifyCameraError('NotAllowedError: Permission dismissed', validEnv)).toBe('denied');
    });

    it('classifies missing device errors as no-camera', () => {
      const notFound = Object.assign(new Error('Requested device not found'), {
        name: 'NotFoundError',
      });
      const devicesNotFound = Object.assign(new Error('No cameras'), {
        name: 'DevicesNotFoundError',
      });

      expect(classifyCameraError(notFound, validEnv)).toBe('no-camera');
      expect(classifyCameraError(devicesNotFound, validEnv)).toBe('no-camera');
      expect(classifyCameraError('No cameras found on this device', validEnv)).toBe('no-camera');
    });

    it('classifies secure-origin error messages as insecure-context', () => {
      expect(
        classifyCameraError(new Error('Only secure origins are allowed'), validEnv)
      ).toBe('insecure-context');
    });

    it('classifies NotSupportedError as unsupported', () => {
      const notSupported = Object.assign(new Error('Camera API unsupported'), {
        name: 'NotSupportedError',
      });
      expect(classifyCameraError(notSupported, validEnv)).toBe('unsupported');
    });

    it('falls back to error for hardware/unknown failures', () => {
      const inUse = Object.assign(new Error('Device in use'), {
        name: 'NotReadableError',
      });
      expect(classifyCameraError(inUse, validEnv)).toBe('error');
      expect(classifyCameraError(null, validEnv)).toBe('error');
      expect(classifyCameraError({}, validEnv)).toBe('error');
    });
  });

  describe('getNextCameraDevice', () => {
    const devices: ScannerDevice[] = [
      { id: 'cam-back', label: 'Back Camera' },
      { id: 'cam-front', label: 'Front Camera' },
      { id: 'cam-wide', label: 'Ultra Wide' },
    ];

    it('returns null when fewer than two devices exist', () => {
      expect(getNextCameraDevice([], null)).toBeNull();
      expect(getNextCameraDevice([devices[0]], 'cam-back')).toBeNull();
    });

    it('cycles through devices and wraps back to the first device', () => {
      expect(getNextCameraDevice(devices, 'cam-back')).toEqual(devices[1]);
      expect(getNextCameraDevice(devices, 'cam-front')).toEqual(devices[2]);
      expect(getNextCameraDevice(devices, 'cam-wide')).toEqual(devices[0]);
    });

    it('selects the first device when currentDeviceId is null or unknown', () => {
      expect(getNextCameraDevice(devices, null)).toEqual(devices[0]);
      expect(getNextCameraDevice(devices, 'non-existent')).toEqual(devices[0]);
    });
  });

  describe('shouldAcceptDecode', () => {
    const cooldownMs = 2500;

    it('accepts the first decode of a non-empty token when unpaused', () => {
      expect(
        shouldAcceptDecode({
          token: 'v1.ticket.sig',
          isPaused: false,
          lastSeenMs: undefined,
          nowMs: 10_000,
          cooldownMs,
        })
      ).toBe(true);
    });

    it('rejects repeated decodes of the same token within the debounce window', () => {
      expect(
        shouldAcceptDecode({
          token: 'v1.ticket.sig',
          isPaused: false,
          lastSeenMs: 10_000,
          nowMs: 12_499,
          cooldownMs,
        })
      ).toBe(false);
    });

    it('accepts the same token once the debounce window has elapsed', () => {
      expect(
        shouldAcceptDecode({
          token: 'v1.ticket.sig',
          isPaused: false,
          lastSeenMs: 10_000,
          nowMs: 12_500,
          cooldownMs,
        })
      ).toBe(true);
    });

    it('rejects any decode while the scanner is paused', () => {
      expect(
        shouldAcceptDecode({
          token: 'v1.other.sig',
          isPaused: true,
          lastSeenMs: undefined,
          nowMs: 10_000,
          cooldownMs,
        })
      ).toBe(false);
    });

    it('rejects empty or whitespace-only tokens', () => {
      expect(
        shouldAcceptDecode({
          token: '   ',
          isPaused: false,
          lastSeenMs: undefined,
          nowMs: 10_000,
          cooldownMs,
        })
      ).toBe(false);
    });
  });

  describe('isScannerStoppableState', () => {
    it('returns true only for SCANNING (2) and PAUSED (3)', () => {
      expect(isScannerStoppableState(0)).toBe(false);
      expect(isScannerStoppableState(1)).toBe(false);
      expect(isScannerStoppableState(2)).toBe(true);
      expect(isScannerStoppableState(3)).toBe(true);
    });
  });
});

