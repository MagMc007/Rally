'use client';

import React, { useEffect } from 'react';
import { Camera, CameraOff, RefreshCw, VideoOff } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { useQrScanner } from '../hooks/useQrScanner';
import type { CameraState } from '../types/checkIn.types';

/** Properties accepted by the viewfinder component. */
export interface QrScannerProps {
  /** Identifier of the element that hosts the camera video feed. */
  elementId?: string;
  /** Invoked once per accepted QR decode. */
  onDecode: (token: string) => void;
  /** Suspends scan callbacks while a result is being handled. */
  paused?: boolean;
  /** Notifies the parent when the camera lifecycle state changes. */
  onCameraStateChange?: (state: CameraState) => void;
}

const DEFAULT_ELEMENT_ID = 'rally-qr-scanner';

/** Guidance shown beneath the viewfinder for each camera failure state. */
const CAMERA_HELP: Partial<Record<CameraState, string>> = {
  denied: 'Permission was denied. Re-enable camera access in your browser site settings, then start again.',
  'no-camera': 'No camera was found. Connect a camera or use a device with one.',
  'insecure-context': 'Camera access needs HTTPS (or localhost). Reopen the scanner over a secure connection.',
  unsupported: 'This browser cannot scan codes from the camera. Try a recent mobile browser.',
  error: 'The camera could not be started. Check that no other app is using it, then try again.',
};

/**
 * Renders the optical viewfinder and manages its camera through the scanner hook.
 * The host element is kept separate from the decorative overlay so the scanner
 * library can insert and remove its video element without disturbing the UI.
 *
 * @param {QrScannerProps} props Component properties
 * @returns {React.ReactElement} Viewfinder with camera controls
 */
export function QrScanner({
  elementId = DEFAULT_ELEMENT_ID,
  onDecode,
  paused = false,
  onCameraStateChange,
}: QrScannerProps): React.ReactElement {
  const {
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
  } = useQrScanner({ elementId, onDecode });

  useEffect(() => {
    if (paused) {
      pause();
    } else {
      resume();
    }
  }, [paused, pause, resume]);

  useEffect(() => {
    onCameraStateChange?.(state);
  }, [state, onCameraStateChange]);

  const isActive = state === 'active';
  const isRequesting = state === 'requesting';
  const helpText = CAMERA_HELP[state];

  return (
    <div className="space-y-4">
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-[var(--line)] bg-[#09090f]">
        <div id={elementId} className="absolute inset-0" />

        <div className="top-left absolute top-6 left-6 h-6 w-6 border-l-2 border-t-2 border-white/80" />
        <div className="top-right absolute right-6 top-6 h-6 w-6 border-r-2 border-t-2 border-white/80" />
        <div className="bottom-left absolute bottom-6 left-6 h-6 w-6 border-b-2 border-l-2 border-white/80" />
        <div className="bottom-right absolute bottom-6 right-6 h-6 w-6 border-b-2 border-r-2 border-white/80" />

        {isActive && (
          <div className="pointer-events-none absolute inset-x-[10%] top-1/2 h-0.5 animate-pulse bg-gradient-to-r from-transparent via-[#ff2a85] to-transparent shadow-[0_0_10px_#ff2a85]" />
        )}

        {!isActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-8 text-center">
            <p className="max-w-[220px] font-mono text-[0.7rem] uppercase leading-relaxed tracking-[0.12em] text-[var(--muted)]">
              {isRequesting ? 'REQUESTING CAMERA ACCESS' : "POINT THE CAMERA AT THE ATTENDEE'S QR"}
            </p>
            {isRequesting ? (
              <RefreshCw size={22} className="animate-spin text-emerald-400" />
            ) : (
              <button
                type="button"
                onClick={() => {
                  void start();
                }}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-transparent px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--fg)] transition-colors hover:border-[var(--fg)] hover:bg-[var(--surface)]"
              >
                <Camera size={15} />
                <span>START CAMERA</span>
              </button>
            )}
          </div>
        )}
      </div>

      {helpText && (
        <p className="max-w-md font-mono text-[0.68rem] leading-relaxed text-[var(--muted)]" role="status">
          {errorMessage || helpText}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {isActive ? (
          <button
            type="button"
            onClick={() => {
              void stop();
            }}
            className="inline-flex items-center gap-2 rounded-full border border-rose-500/30 bg-rose-500/10 px-4 py-2 font-mono text-[0.68rem] uppercase tracking-wider text-rose-300 transition-colors hover:bg-rose-500/20"
          >
            <VideoOff size={14} />
            <span>STOP CAMERA</span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-wider text-[var(--muted)]">
            <CameraOff size={14} />
            <span>Camera {state === 'idle' ? 'not started' : 'unavailable'}</span>
          </span>
        )}

        {devices.length > 1 && isActive && (
          <button
            type="button"
            onClick={() => {
              void switchToNextDevice();
            }}
            className="rounded-full border border-[var(--line)] px-4 py-2 font-mono text-[0.68rem] uppercase tracking-wider text-[var(--fg)] transition-colors hover:border-[var(--fg)]"
          >
            Switch camera
          </button>
        )}

        {devices.length > 1 && (
          <label className="flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-wider text-[var(--muted)]">
            <span>Camera</span>
            <select
              value={activeDeviceId ?? devices[0].id}
              onChange={(event) => {
                void switchDevice(event.target.value);
              }}
              className="max-w-[220px] rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1.5 text-[var(--fg)] outline-none"
            >
              {devices.map((device) => (
                <option key={device.id} value={device.id}>
                  {device.label || 'Camera'}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className={cn('font-mono text-[0.65rem] uppercase tracking-wider text-[var(--muted)]')}>
        {isActive ? 'SCANNER ACTIVE' : 'SCANNER IDLE'}
      </div>
    </div>
  );
}
