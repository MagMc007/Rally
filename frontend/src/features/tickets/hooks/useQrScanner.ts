'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Html5Qrcode } from 'html5-qrcode';
import type { CameraState } from '../types/checkIn.types';

/** Camera descriptor exposed to the scanner view for device switching. */
export interface QrScannerDevice {
  id: string;
  label: string;
}

/** Alias used by scanner helpers that cycle through available cameras. */
export type ScannerDevice = QrScannerDevice;

/** Browser capabilities required before a camera can be opened. */
export interface ScannerEnvironment {
  isSecureContext: boolean;
  hasMediaDevices: boolean;
}

/** Inputs considered when deciding whether a decode should be reported. */
export interface DecodeAcceptanceInput {
  token: string;
  isPaused: boolean;
  lastSeenMs?: number;
  nowMs: number;
  cooldownMs: number;
}

/** Configuration accepted by the scanner hook. */
export interface UseQrScannerOptions {
  /** DOM element identifier that receives the camera video feed. */
  elementId: string;
  /** Callback invoked once per accepted decode. */
  onDecode: (token: string) => void;
  /** Minimum interval before the same token may be reported again. */
  debounceMs?: number;
}

/** State and controls returned by the scanner hook. */
export interface UseQrScannerResult {
  state: CameraState;
  devices: QrScannerDevice[];
  activeDeviceId: string | null;
  errorMessage: string | null;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  switchDevice: (deviceId: string) => Promise<void>;
  switchToNextDevice: () => Promise<void>;
  pause: () => void;
  resume: () => void;
}

const DEFAULT_DEBOUNCE_MS = 1200;

/**
 * Detects environment blockers before the camera is opened.
 *
 * @param {ScannerEnvironment} environment Secure-context and media-device availability
 * @returns {CameraState | null} Blocking state, or null when capture is available
 */
export function checkScannerEnvironment({
  isSecureContext,
  hasMediaDevices,
}: ScannerEnvironment): CameraState | null {
  if (!isSecureContext) {
    return 'insecure-context';
  }
  if (!hasMediaDevices) {
    return 'unsupported';
  }
  return null;
}

/**
 * Classifies a camera rejection, giving environment blockers priority over error details.
 *
 * @param {unknown} error Rejection raised while starting or reading the camera
 * @param {ScannerEnvironment} environment Secure-context and media-device availability
 * @returns {CameraState} Presentable camera state
 */
export function classifyCameraError(
  error: unknown,
  environment: ScannerEnvironment
): CameraState {
  const environmentBlocker = checkScannerEnvironment(environment);
  if (environmentBlocker) {
    return environmentBlocker;
  }

  const name = error instanceof Error ? error.name : '';
  const message =
    error instanceof Error ? error.message : typeof error === 'string' ? error : '';

  if (
    name === 'NotAllowedError' ||
    name === 'PermissionDeniedError' ||
    name === 'SecurityError' ||
    /notallowed|permission denied|permission dismissed/i.test(message)
  ) {
    return 'denied';
  }

  if (
    name === 'NotFoundError' ||
    name === 'DevicesNotFoundError' ||
    name === 'OverconstrainedError' ||
    /no cameras? found|requested device not found/i.test(message)
  ) {
    return 'no-camera';
  }

  if (/secure origin|insecure context|requires https/i.test(message)) {
    return 'insecure-context';
  }

  if (name === 'NotSupportedError' || /not supported|unsupported/i.test(message)) {
    return 'unsupported';
  }

  return 'error';
}

/**
 * Resolves a camera state into the short explanation shown beneath the viewfinder.
 *
 * @param {CameraState} state Classified camera state
 * @param {string} [detail] Raw rejection message from the browser
 * @returns {string} Explanation for door staff
 */
function cameraHelpMessage(state: CameraState, detail = ''): string {
  switch (state) {
    case 'insecure-context':
      return 'Camera access requires HTTPS or localhost. Open the scanner over a secure connection.';
    case 'unsupported':
      return 'This browser does not support camera scanning. Try a recent mobile browser.';
    case 'denied':
      return 'Camera permission was denied. Enable it in your browser site settings, then start again.';
    case 'no-camera':
      return 'No camera was found on this device.';
    default:
      return detail || 'The camera could not be started. Try again.';
  }
}

/**
 * Returns the next camera in the list, wrapping back to the first one.
 *
 * @param {ScannerDevice[]} devices Cameras discovered on the device
 * @param {string | null} currentDeviceId Currently selected camera identifier
 * @returns {ScannerDevice | null} Next camera, or null when switching is impossible
 */
export function getNextCameraDevice(
  devices: ScannerDevice[],
  currentDeviceId: string | null
): ScannerDevice | null {
  if (devices.length < 2) {
    return null;
  }
  const currentIndex = devices.findIndex((device) => device.id === currentDeviceId);
  return devices[(currentIndex + 1) % devices.length];
}

/**
 * Applies pause and per-token debounce rules to a decoded value.
 *
 * @param {DecodeAcceptanceInput} input Decode, clock and cooldown values
 * @returns {boolean} True when the decode should be reported to the caller
 */
export function shouldAcceptDecode({
  token,
  isPaused,
  lastSeenMs,
  nowMs,
  cooldownMs,
}: DecodeAcceptanceInput): boolean {
  const trimmed = token.trim();
  if (isPaused || !trimmed) {
    return false;
  }
  return lastSeenMs === undefined || nowMs - lastSeenMs >= cooldownMs;
}

/**
 * Reports whether the scanner state allows a camera stream to be stopped.
 * Values follow Html5QrcodeScannerState: 2 = SCANNING, 3 = PAUSED.
 *
 * @param {number} state Numeric scanner state
 * @returns {boolean} True when a running stream can be stopped
 */
export function isScannerStoppableState(state: number): boolean {
  return state === 2 || state === 3;
}

/**
 * Owns the optical scanner lifecycle without performing any check-in request.
 * The camera is released on unmount and whenever the tab becomes hidden, and
 * repeated decodes of the same token are suppressed during the debounce window.
 *
 * @param {UseQrScannerOptions} options Scanner element, decode callback and debounce window
 * @returns {UseQrScannerResult} Camera state, devices and lifecycle controls
 */
export function useQrScanner({
  elementId,
  onDecode,
  debounceMs = DEFAULT_DEBOUNCE_MS,
}: UseQrScannerOptions): UseQrScannerResult {
  const [state, setState] = useState<CameraState>('idle');
  const [devices, setDevices] = useState<QrScannerDevice[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const mountedRef = useRef(true);
  const generationRef = useRef(0);
  const onDecodeRef = useRef(onDecode);
  const lastTokenRef = useRef<string | null>(null);
  const lastDecodedAtRef = useRef(0);
  const pausedRef = useRef(false);
  const resumeDeviceRef = useRef<string | null>(null);
  const wasRunningRef = useRef(false);

  useEffect(() => {
    onDecodeRef.current = onDecode;
  }, [onDecode]);

  const applyState = useCallback((next: CameraState, message: string | null = null) => {
    if (!mountedRef.current) {
      return;
    }
    setState(next);
    setErrorMessage(message);
  }, []);

  const handleDecode = useCallback(
    (token: string) => {
      const trimmed = token.trim();
      const now = Date.now();
      const accepted = shouldAcceptDecode({
        token: trimmed,
        isPaused: pausedRef.current,
        lastSeenMs: trimmed === lastTokenRef.current ? lastDecodedAtRef.current : undefined,
        nowMs: now,
        cooldownMs: debounceMs,
      });
      if (!accepted) {
        return;
      }
      lastTokenRef.current = trimmed;
      lastDecodedAtRef.current = now;
      onDecodeRef.current(trimmed);
    },
    [debounceMs]
  );

  const stop = useCallback(async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    if (!scanner) {
      return;
    }

    try {
      if (isScannerStoppableState(scanner.getState())) {
        await scanner.stop();
      }
      scanner.clear();
    } catch {
      // The camera may already have been released by the browser.
    }

    pausedRef.current = false;
    lastTokenRef.current = null;
    if (mountedRef.current) {
      setState('idle');
      setActiveDeviceId(null);
    }
  }, []);

  const start = useCallback(async () => {
    if (!mountedRef.current || scannerRef.current) {
      return;
    }

    const generation = ++generationRef.current;
    applyState('requesting');

    try {
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import('html5-qrcode');
      if (!mountedRef.current || generation !== generationRef.current) {
        return;
      }

      const blocker = checkScannerEnvironment({
        isSecureContext: typeof window === 'undefined' || window.isSecureContext,
        hasMediaDevices:
          typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia),
      });
      if (blocker) {
        applyState(blocker, cameraHelpMessage(blocker));
        return;
      }

      const available = await Html5Qrcode.getCameras();
      if (!mountedRef.current || generation !== generationRef.current) {
        return;
      }
      if (available.length === 0) {
        applyState('no-camera', 'No camera was found on this device.');
        return;
      }

      const scanner = new Html5Qrcode(elementId, {
        verbose: false,
        formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
      });
      const target = resumeDeviceRef.current ?? { facingMode: 'environment' };

      await scanner.start(
        target,
        { fps: 10, qrbox: { width: 240, height: 240 } },
        handleDecode,
        () => {
          // Frame-level decode misses are expected while a QR is being aligned.
        }
      );

      if (!mountedRef.current || generation !== generationRef.current) {
        if (isScannerStoppableState(scanner.getState())) {
          await scanner.stop().catch(() => undefined);
        }
        scanner.clear();
        return;
      }

      const runningId = scanner.getRunningTrackSettings().deviceId ?? null;
      scannerRef.current = scanner;
      resumeDeviceRef.current = runningId;
      pausedRef.current = false;
      setDevices(available.map((device) => ({ id: device.id, label: device.label })));
      setActiveDeviceId(runningId);
      applyState('active');
    } catch (error) {
      if (!mountedRef.current || generation !== generationRef.current) {
        return;
      }
      const failure = classifyCameraError(error, {
        isSecureContext: typeof window === 'undefined' || window.isSecureContext,
        hasMediaDevices:
          typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia),
      });
      applyState(failure, cameraHelpMessage(failure, error instanceof Error ? error.message : ''));
    }
  }, [applyState, elementId, handleDecode]);

  const switchDevice = useCallback(
    async (deviceId: string) => {
      resumeDeviceRef.current = deviceId;
      if (scannerRef.current) {
        await stop();
      }
      await start();
    },
    [start, stop]
  );

  const switchToNextDevice = useCallback(async () => {
    const next = getNextCameraDevice(devices, activeDeviceId);
    if (next) {
      await switchDevice(next.id);
    }
  }, [activeDeviceId, devices, switchDevice]);

  const pause = useCallback(() => {
    if (scannerRef.current && !pausedRef.current) {
      scannerRef.current.pause(true);
      pausedRef.current = true;
    }
  }, []);

  const resume = useCallback(() => {
    if (scannerRef.current && pausedRef.current) {
      scannerRef.current.resume();
      pausedRef.current = false;
    }
  }, []);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (scannerRef.current) {
          wasRunningRef.current = true;
          void stop();
        }
        return;
      }

      if (wasRunningRef.current) {
        wasRunningRef.current = false;
        void start();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [start, stop]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      generationRef.current += 1;
      const scanner = scannerRef.current;
      scannerRef.current = null;
      if (scanner) {
        try {
          if (isScannerStoppableState(scanner.getState())) {
            void scanner.stop();
          }
          scanner.clear();
        } catch {
          // Nothing to release when the camera never started.
        }
      }
    };
  }, []);

  return {
    state,
    devices,
    activeDeviceId,
    errorMessage,
    start,
    stop,
    switchDevice,
    switchToNextDevice,
    pause,
    resume,
  };
}
