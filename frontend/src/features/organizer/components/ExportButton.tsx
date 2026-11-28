'use client';

import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { isApiError } from '@/lib/api/errors';
import { useExportEventAttendeesMutation } from '../api/organizerApi';
import type { AttendeeExportQuery } from '../types/report.types';

export interface ExportButtonProps {
  eventId: string;
  filters: Pick<AttendeeExportQuery, 'search' | 'status'>;
}

/**
 * Downloads the filtered attendee roster as a server-generated CSV attachment.
 * The export stays in the API layer; no spreadsheet content is built here.
 *
 * @param {ExportButtonProps} props Event id and the roster filters to export
 * @returns {React.ReactElement} Export trigger with loading and error feedback
 */
export function ExportButton({ eventId, filters }: ExportButtonProps): React.ReactElement {
  const [exportAttendees, { isLoading }] = useExportEventAttendeesMutation();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  /**
   * Requests the CSV blob and hands it to the browser as a download.
   */
  const handleExport = async () => {
    setErrorMessage(null);

    try {
      const result = await exportAttendees({ eventId, ...filters }).unwrap();
      const url = URL.createObjectURL(result.blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = result.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      setErrorMessage(
        isApiError(error)
          ? error.message
          : 'Could not export attendees. Please try again.'
      );
    }
  };

  return (
    <div className="flex flex-col items-end gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        isLoading={isLoading}
        onClick={handleExport}
        className="font-mono text-xs uppercase tracking-wider"
      >
        {!isLoading && <Download className="mr-2 h-3.5 w-3.5" />}
        Export CSV
      </Button>
      {errorMessage && (
        <p role="alert" className="text-xs font-mono text-rose-400">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
