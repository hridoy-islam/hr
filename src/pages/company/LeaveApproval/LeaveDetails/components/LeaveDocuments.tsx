import React, { useRef, useState } from 'react';
import { FileText, Upload } from 'lucide-react';
import { Label } from '@/components/ui/label';
import axiosInstance from '@/lib/axios';
import { getFileNameFromUrl } from './types';

interface Props {
  documents: string[];
  onChange: (docs: string[]) => void;
  entityId: string;
  disabled?: boolean;
}

const LeaveDocuments: React.FC<Props> = ({
  documents,
  onChange,
  entityId,
  disabled
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const tooBig = files.find((f) => f.size > 20 * 1024 * 1024);
    if (tooBig) {
      setError(`File too large: ${tooBig.name}. Must be less than 20MB.`);
      return;
    }

    setUploading(true);
    setError(null);
    try {
      const urls = await Promise.all(
        files.map(async (file) => {
          const formData = new FormData();
          formData.append('entityId', entityId);
          formData.append('file_type', 'document');
          formData.append('file', file);
          const res = await axiosInstance.post('/documents', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
          });
          return res.data?.data?.fileUrl as string;
        })
      );
      onChange([...documents, ...urls.filter(Boolean)]);
    } catch {
      setError('Failed to upload one or more documents.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <Label className="text-sm font-semibold text-black">Attachments</Label>

      {!disabled && (
        <div className="relative flex h-24 flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 p-6 hover:border-theme">
          <input
            ref={inputRef}
            type="file"
            multiple
            onChange={handleSelect}
            disabled={uploading}
            className="absolute inset-0 z-10 cursor-pointer opacity-0"
          />
          {uploading ? (
            <p className="text-sm font-medium text-theme">Uploading files...</p>
          ) : (
            <div className="pointer-events-none flex flex-col items-center gap-1 text-center">
              <Upload className="h-5 w-5 text-black" />
              <span className="text-sm font-semibold text-black">
                Click or drag to upload
              </span>
              <span className="text-xs text-black">(Max 20MB)</span>
            </div>
          )}
        </div>
      )}

      {error && <p className="text-sm font-medium text-red-500">{error}</p>}

      {documents.length > 0 ? (
        <ul className="space-y-2">
          {documents.map((url, index) => (
            <li
              key={`${url}-${index}`}
              className="flex items-center justify-between rounded-md border border-gray-200 px-3 py-2 text-sm"
            >
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 overflow-hidden text-black hover:underline"
              >
                <FileText className="h-4 w-4 flex-shrink-0 text-theme" />
                <span className="truncate">{getFileNameFromUrl(url)}</span>
              </a>
              {!disabled && (
                <button
                  type="button"
                  onClick={() =>
                    onChange(documents.filter((_, i) => i !== index))
                  }
                  className="ml-3 text-lg leading-none text-red-500"
                >
                  &times;
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        disabled && <p className="text-sm text-black">No attachments.</p>
      )}
    </div>
  );
};

export default LeaveDocuments;
