"use client";

import React, { useState, useCallback, useRef } from "react";
import { Upload, FileText, X, AlertCircle, CheckCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface FileInfo {
  name: string;
  size: number;
  pages?: number;
  language?: string;
  document_type?: string;
  estimated_questions?: number;
  estimated_time?: number;
}

interface UploadDropzoneProps {
  onUpload: (file: File) => void;
  uploading: boolean;
  maxSize?: number;
  acceptedFormats?: string[];
}

const FORMAT_LABELS: Record<string, string> = {
  "application/pdf": "PDF",
  "application/msword": "DOC",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "DOCX",
  "text/plain": "TXT",
};

export function UploadDropzone({
  onUpload,
  uploading,
  maxSize = 100 * 1024 * 1024,
  acceptedFormats = ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain"],
}: UploadDropzoneProps) {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const validateFile = useCallback((file: File): string | null => {
    if (!acceptedFormats.includes(file.type)) {
      return `Unsupported file format. Accepted: ${acceptedFormats.map((f) => FORMAT_LABELS[f] || f.split("/").pop()).join(", ")}`;
    }
    if (file.size > maxSize) {
      return `File size exceeds ${(maxSize / 1024 / 1024).toFixed(0)}MB limit`;
    }
    return null;
  }, [acceptedFormats, maxSize]);

  const handleFile = useCallback((file: File) => {
    const err = validateFile(file);
    setError(err);
    setSelectedFile(err ? null : file);
  }, [validateFile]);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleUpload = useCallback(() => {
    if (selectedFile) {
      onUpload(selectedFile);
    }
  }, [selectedFile, onUpload]);

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-4">
      <div
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={() => !selectedFile && !uploading && inputRef.current?.click()}
        className={cn(
          "relative border-2 border-dashed rounded-2xl p-10 md:p-14 text-center cursor-pointer transition-all duration-300",
          "bg-white hover:bg-slate-50/50",
          dragActive && "border-primary bg-primary/5 dropzone-active",
          selectedFile ? "border-primary/30" : "border-slate-200 hover:border-slate-300",
          uploading && "pointer-events-none"
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.doc,.docx,.txt"
          className="hidden"
          onChange={handleInputChange}
          disabled={uploading}
        />

        {uploading ? (
          <div className="space-y-4">
            <div className="flex justify-center">
              <Loader2 className="h-12 w-12 animate-spin text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-900">Uploading document...</p>
              <p className="text-xs text-slate-500 mt-1">Processing your file</p>
            </div>
          </div>
        ) : selectedFile ? (
          <div className="space-y-4">
            <div className="flex justify-center">
              <div className="h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center">
                <FileText className="h-7 w-7 text-primary" />
              </div>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">{selectedFile.name}</p>
              <p className="text-xs text-slate-500 mt-0.5">{formatSize(selectedFile.size)}</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-primary/10 text-primary">
                {FORMAT_LABELS[selectedFile.type] || selectedFile.type.split("/").pop()?.toUpperCase()}
              </span>
            </div>
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setSelectedFile(null); setError(null); }}
                className="text-xs text-slate-400 hover:text-slate-600 underline underline-offset-2"
              >
                Remove
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); handleUpload(); }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-white text-xs font-medium hover:bg-primary/90 transition-colors"
              >
                <Upload className="h-3.5 w-3.5" />
                Start Upload
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex justify-center">
              <div className="h-16 w-16 rounded-2xl bg-slate-100 flex items-center justify-center">
                <Upload className="h-8 w-8 text-slate-400" />
              </div>
            </div>
            <div>
              <p className="text-base font-semibold text-slate-900">
                Drag & Drop Files Here
              </p>
              <p className="text-sm text-slate-500 mt-1">or</p>
              <p className="text-sm font-medium text-primary mt-1">Browse Files</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] text-slate-400">
              {acceptedFormats.map((fmt) => (
                <span key={fmt} className="px-2 py-0.5 rounded-full bg-slate-100 font-medium">
                  {FORMAT_LABELS[fmt] || fmt.split("/").pop()?.toUpperCase()}
                </span>
              ))}
              <span className="px-2 py-0.5 rounded-full bg-slate-100 font-medium">
                Max {(maxSize / 1024 / 1024).toFixed(0)}MB
              </span>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-100">
          <AlertCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
          <div>
            <p className="text-xs font-medium text-red-700">Invalid File</p>
            <p className="text-xs text-red-500 mt-0.5">{error}</p>
          </div>
          <button type="button" onClick={() => setError(null)} className="ml-auto">
            <X className="h-3.5 w-3.5 text-red-400 hover:text-red-600" />
          </button>
        </div>
      )}
    </div>
  );
}
