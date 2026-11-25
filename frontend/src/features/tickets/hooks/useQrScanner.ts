'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Html5Qrcode } from 'html5-qrcode';
import type { CameraState } from '../types/checkIn.types';

/**
 * Enumerated camera device exposed to the scanner UI for front/back switching.
 */
export interface ScannerDevice {
  id: string;
  label: string;
}

/**
 * Browser capability flags inspected before starting the camera stream.
 */
export interface ScannerEnvironment {
  isSecureContext?: boolean;
  hasMediaDevices?: boolean;
}

export interface UseQrScannerOptions {
  /** DOM element ID where html5-qrcode mounts the video viewfinder. */
  elementId: string;
  /** Invoked when a non-debounced QR payload is decoded while unpaused. */
  onDecode: (token: string) => void;
  /** Minimum milliseconds before the same token can trigger onDecode again. */
  debounceMs?: number;
  /** Target decode frames per second. */
  fps?: number;
  /** Square viewfinder scan region size in pixels. */
  qrboxSize?: number;
  /** Whether to request camera access automatically on mount. */
  autoStart?: boolean;
}

export interface UseQrScannerResult {
  cameraState: CameraState;
  errorMessage: string | null;
  devices: ScannerDevice[];
  activeDeviceId: string | null;
  canSwitchCamera: boolean;
  isPaused: boolean;
  start: (deviceId?: string) => Promise<void>;
  stop: () => Promise<void>;
  pause: () => void;
  resume: () => void;
  switchCamera: () => Promise<void>;
}

const DEFAULT_DEBOUNCE_MS = 2500;
const DEFAULT_FPS = 10;
const DEFAULT_QRBOX_SIZE = 240;
const MAX_DEBOUNCE_CACHE_SIZE = 50;

// Mirrors Html5QrcodeScannerState values (SCANNING = 2, PAUSED = 3) without importing html5-qrcode at module scope.
const SCANNER_STATE_SCANNING = 2;
const SCANNER_STATE_PAUSED = 3;

/**
 * Checks whether the current browser environment supports camera capture.
 * Returns null when ready, or the specific blocking CameraState otherwise.
 *
 * @param {ScannerEnvironment} [env] Optional environment override for testing
 * @returns {CameraState | null} Blocking camera state or null if supported
 */
export function checkScannerEnvironment(env?: ScannerEnvironment): CameraState | null {
  const isSecure =
    env?.isSecureContext ?? (typeof window !== 'undefined' ? window.isSecureContext : true);
  if (!isSecure) {
    return 'insecure-context';
  }

  const hasMedia =
    env?.hasMediaDevices ??
    (typeof navigator !== 'undefined' &&
      typeof navigator.mediaDevices?.getUserMedia === 'function');
  if (!hasMedia) {
    return 'unsupported';
  }

  return null;
}

/**
 * Maps a camera startup error from html5-qrcode / getUserMedia to a typed CameraState.
 *
 * @param {unknown} error Caught error value
 * @param {ScannerEnvironment} [env] Optional environment override for testing
 * @returns {CameraState} Classified camera failure state
 */
export function classifyCameraError(error: unknown, env?: ScannerEnvironment): CameraState {
  const envIssue = checkScannerEnvironment(env);
  if (envIssue) {
    return envIssue;
  }

  const name =
    error && typeof error === 'object' && 'name' in error
      ? String((error as { name: unknown }).name)
      : '';
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : error && typeof error === 'object' && 'message' in error
          ? String((error as { message: unknown }).message)
          : '';

  const combined = `${name} ${message}`.toLowerCase();

  if (
    name === 'NotAllowedError' ||
    name === 'PermissionDeniedError' ||
    combined.includes('permission denied') ||
    combined.includes('notallowederror') ||
    combined.includes('permission dismissed')
  ) {
    return 'denied';
  }

  if (
    name === 'NotFoundError' ||
    name === 'DevicesNotFoundError' ||
    combined.includes('requested device not found') ||
    combined.includes('no cameras found') ||
    combined.includes('no camera')
  ) {
    return 'no-camera';
  }

  if (combined.includes('secure context') || combined.includes('only secure origins')) {
    return 'insecure-context';
  }

  if (name === 'NotSupportedError' || combined.includes('not supported')) {
    return 'unsupported';
  }

  return 'error';
}

/**
 * Returns the next camera device in the list for front/back switching.
 *
 * @param {readonly ScannerDevice[]} devices Available camera devices
 * @param {string | null} currentDeviceId Currently active device ID
 * @returns {ScannerDevice | null} Next device to switch to, or null when switching is not possible
 */
export function getNextCameraDevice(
  devices: readonly ScannerDevice[],
  currentDeviceId: string | null
): ScannerDevice | null {
  if (devices.length < 2) {
    return null;
  }

  const currentIndex = currentDeviceId
    ? devices.findIndex((device) => device.id === currentDeviceId)
    : -1;

  const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % devices.length;
  return devices[nextIndex] ?? null;
}

export interface DecodeDebounceInput {
  token: string;
  isPaused: boolean;
  lastSeenMs: number | undefined;
  nowMs: number;
  cooldownMs: number;
}

/**
 * Determines whether a decoded QR token should trigger an admission check,
 * enforcing pause gating and per-token cooldown debouncing.
 *
 * @param {DecodeDebounceInput} input Token, pause flag, previous timestamp and cooldown
 * @returns {boolean} True when the decode should be forwarded
 */
export function shouldAcceptDecode({
  token,
  isPaused,
  lastSeenMs,
  nowMs,
  cooldownMs,
}: DecodeDebounceInput): boolean {
  if (isPaused) {
    return false;
  }

  if (token.trim().length === 0) {
    return false;
  }

  if (lastSeenMs !== undefined && nowMs - lastSeenMs < cooldownMs) {
    return false;
  }

  return true;
}

/**
 * Returns true when an Html5Qrcode instance is in a state that requires stop() cleanup.
 *
 * @param {number} state Numeric Html5QrcodeScannerState value
 * @returns {boolean} True if scanning or paused
 */
export function isScannerStoppableState(state: number): boolean {
  return state === SCANNER_STATE_SCANNING || state === SCANNER_STATE_PAUSED;
}

async function stopScannerInstance(scanner: Html5Qrcode | null): Promise<void> {
  if (!scanner) {
    return;
  }

  try {
    if (isScannerStoppableState(scanner.getState())) {
      await scanner.stop();
    }
  } catch {
    // Ignore stop errors when the underlying media track has already ended.
  }

  try {
    scanner.clear();
  } catch {
    // Ignore clear errors if the container was already unmounted.
  }
}

/**
 * Manages the html5-qrcode camera lifecycle: environment-facing startup,
 * device enumeration/switching, clean shutdown on unmount or tab hide,
 * pause/resume control, and per-token decode debouncing.
 *
 * This hook never calls the backend API; decoded tokens are emitted via `onDecode`.
 *
 * @param {UseQrScannerOptions} options Scanner element ID, decode callback and timings
 * @returns {UseQrScannerResult} Camera state, device controls and lifecycle actions
 */
export function useQrScanner({
  elementId,
  onDecode,
  debounceMs = DEFAULT_DEBOUNCE_MS,
  fps = DEFAULT_FPS,
  qrboxSize = DEFAULT_QRBOX_SIZE,
  autoStart = false,
}: UseQrScannerOptions): UseQrScannerResult {
  const [cameraState, setCameraState] = useState<CameraState>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [devices, setDevices] = useState<ScannerDevice[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const isMountedRef = useRef(true);
  const isStartingRef = useRef(false);
  const isPausedRef = useRef(false);
  const activeDeviceIdRef = useRef<string | null>(null);
  const onDecodeRef = useRef(onDecode);
  const debounceCacheRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    onDecodeRef.current = onDecode;
  }, [onDecode]);

  useEffect(() => {
    activeDeviceIdRef.current = activeDeviceId;
  }, [activeDeviceId]);

  const stop = useCallback(async () => {
    isStartingRef.current = false;
    const instance = scannerRef.current;
    scannerRef.current = null;

    await stopScannerInstance(instance);

    if (isMountedRef.current) {
      isPausedRef.current = false;
      setIsPaused(false);
      setCameraState('idle');
    }
  }, []);

  const start = useCallback(
    async (overrideDeviceId?: string) => {
      if (isStartingRef.current) {
        return;
      }

      const envIssue = checkScannerEnvironment();
      if (envIssue) {
        setCameraState(envIssue);
        setErrorMessage(null);
        return;
      }

      isStartingRef.current = true;
      setCameraState('requesting');
      setErrorMessage(null);
      isPausedRef.current = false;
      setIsPaused(false);

      if (scannerRef.current) {
        const previous = scannerRef.current;
        scannerRef.current = null;
        await stopScannerInstance(previous);
      }

      try {
        const { Html5Qrcode } = await import('html5-qrcode');

        const isHidden =
          typeof document !== 'undefined' && document.visibilityState === 'hidden';
        if (!isMountedRef.current || isHidden) {
          isStartingRef.current = false;
          if (isMountedRef.current) {
            setCameraState('idle');
          }
          return;
        }

        const scanner = new Html5Qrcode(elementId, { verbose: false });
        scannerRef.current = scanner;

        const targetDeviceId = overrideDeviceId ?? activeDeviceIdRef.current;
        const cameraConfig: string | MediaTrackConstraints = targetDeviceId
          ? targetDeviceId
          : { facingMode: 'environment' };

        await scanner.start(
          cameraConfig,
          {
            fps,
            qrbox: { width: qrboxSize, height: qrboxSize },
          },
          (decodedText) => {
            const nowMs = Date.now();
            const cache = debounceCacheRef.current;
            const lastSeenMs = cache.get(decodedText);

            if (
              !shouldAcceptDecode({
                token: decodedText,
                isPaused: isPausedRef.current,
                lastSeenMs,
                nowMs,
                cooldownMs: debounceMs,
              })
            ) {
              return;
            }

            if (cache.size >= MAX_DEBOUNCE_CACHE_SIZE) {
              const oldestKey = cache.keys().next().value;
              if (oldestKey !== undefined) {
                cache.delete(oldestKey);
              }
            }

            cache.set(decodedText, nowMs);
            onDecodeRef.current(decodedText);
          },
          () => {
            // Frame-level decode misses are expected while aiming the viewfinder.
          }
        );

        const hiddenAfterStart =
          typeof document !== 'undefined' && document.visibilityState === 'hidden';
        if (!isMountedRef.current || hiddenAfterStart) {
          scannerRef.current = null;
          await stopScannerInstance(scanner);
          isStartingRef.current = false;
          if (isMountedRef.current) {
            setCameraState('idle');
          }
          return;
        }

        isStartingRef.current = false;
        setCameraState('active');

        try {
          const enumerated = await Html5Qrcode.getCameras();
          if (!isMountedRef.current) {
            return;
          }

          const mappedDevices: ScannerDevice[] = enumerated.map((device, index) => ({
            id: device.id,
            label: device.label || `Camera ${index + 1}`,
          }));
          setDevices(mappedDevices);

          if (overrideDeviceId) {
            setActiveDeviceId(overrideDeviceId);
          } else if (!activeDeviceIdRef.current && mappedDevices.length > 0) {
            let runningDeviceId: string | undefined;
            try {
              runningDeviceId = scanner.getRunningTrackSettings()?.deviceId;
            } catch {
              runningDeviceId = undefined;
            }
            if (runningDeviceId && mappedDevices.some((d) => d.id === runningDeviceId)) {
              setActiveDeviceId(runningDeviceId);
            }
          }
        } catch {
          // Device enumeration failure should not interrupt an active camera stream.
        }
      } catch (error) {
        isStartingRef.current = false;
        scannerRef.current = null;

        if (isMountedRef.current) {
          setCameraState(classifyCameraError(error));
          setErrorMessage(error instanceof Error ? error.message : String(error));
        }
      }
    },
    [debounceMs, elementId, fps, qrboxSize]
  );

  const pause = useCallback(() => {
    const scanner = scannerRef.current;
    if (!scanner) {
      return;
    }

    try {
      if (scanner.getState() === SCANNER_STATE_SCANNING) {
        scanner.pause(true);
        isPausedRef.current = true;
        setIsPaused(true);
      }
    } catch {
      // Ignore pause errors if scanner transitioned concurrently.
    }
  }, []);

  const resume = useCallback(() => {
    const scanner = scannerRef.current;
    if (!scanner) {
      return;
    }

    try {
      if (scanner.getState() === SCANNER_STATE_PAUSED) {
        scanner.resume();
        isPausedRef.current = false;
        setIsPaused(false);
      }
    } catch {
      // Ignore resume errors if scanner transitioned concurrently.
    }
  }, []);

  const switchCamera = useCallback(async () => {
    const nextDevice = getNextCameraDevice(devices, activeDeviceId);
    if (!nextDevice) {
      return;
    }

    await start(nextDevice.id);
  }, [activeDeviceId, devices, start]);

  useEffect(() => {
    isMountedRef.current = true;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void stop();
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    if (autoStart) {
      queueMicrotask(() => {
        if (isMountedRef.current) {
          void start();
        }
      });
    }

    return () => {
      isMountedRef.current = false;
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      const instance = scannerRef.current;
      scannerRef.current = null;
      void stopScannerInstance(instance);
    };
  }, [autoStart, start, stop]);

  return {
    cameraState,
    errorMessage,
    devices,
    activeDeviceId,
    canSwitchCamera: devices.length > 1,
    isPaused,
    start,
    stop,
    pause,
    resume,
    switchCamera,
  };
}

