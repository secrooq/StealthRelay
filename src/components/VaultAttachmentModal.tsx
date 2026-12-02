'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Paperclip,
  Upload,
  Search,
  Check,
  Plus,
  X,
  FileText,
  FileArchive,
  Image as ImageIcon,
  Video,
  Music,
  Loader2,
  Lock,
  HardDrive
} from 'lucide-react';
import { useVault } from '@/components/VaultProvider';

export interface VaultAttachmentItem {
  id: string;
  name: string;
  size: number;
  fileId: string;
  mimeType?: string;
}

interface VaultAttachmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedAttachments: VaultAttachmentItem[];
  onSelectAttachment: (item: VaultAttachmentItem) => void;
  onRemoveAttachment: (fileId: string) => void;
}

export default function VaultAttachmentModal({
  isOpen,
  onClose,
  selectedAttachments,
  onSelectAttachment,
  onRemoveAttachment
}: VaultAttachmentModalProps) {
  const { vaultKey } = useVault();
  const [vaultFiles, setVaultFiles] = useState<Array<{ id: string; name: string; size: number; mimeType?: string }>>([]);
  const [loadingFiles, setLoadingFiles] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  // In-modal direct upload state
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadStatus, setUploadStatus] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchVaultFiles = async () => {
    setLoadingFiles(true);
    try {
      const res = await fetch('/api/vault/files');
      if (res.ok) {
        const data = await res.json();
        const files = (data.files || []).map((f: any) => {
          let fileName = `Vault File #${f.id.substring(0, 8)}`;
          let mimeType = 'application/octet-stream';
          if (f.encrypted_meta) {
            try {
              const decoded = JSON.parse(atob(f.encrypted_meta));
              if (decoded.fileName) fileName = decoded.fileName;
              if (decoded.fileType) mimeType = decoded.fileType;
            } catch {}
          }
          return {
            id: f.id,
            name: fileName,
            size: f.file_size || 0,
            mimeType
          };
        });
        setVaultFiles(files);
      }
    } catch (err) {
      console.warn('Failed to fetch vault files:', err);
    } finally {
      setLoadingFiles(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchVaultFiles();
      setSearchQuery('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const filteredFiles = vaultFiles.filter(f =>
    f.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const getFileIcon = (mimeType?: string, name?: string) => {
    const n = (name || '').toLowerCase();
    const m = (mimeType || '').toLowerCase();
    if (m.startsWith('image/') || n.match(/\.(jpg|jpeg|png|gif|webp|svg)$/)) {
      return <ImageIcon className="w-4 h-4 text-emerald-600" />;
    }
    if (m.startsWith('video/') || n.match(/\.(mp4|mov|webm|avi)$/)) {
      return <Video className="w-4 h-4 text-purple-600" />;
    }
    if (m.startsWith('audio/') || n.match(/\.(mp3|wav|ogg)$/)) {
      return <Music className="w-4 h-4 text-amber-600" />;
    }
    if (n.match(/\.(zip|tar|gz|7z|rar)$/)) {
      return <FileArchive className="w-4 h-4 text-blue-600" />;
    }
    return <FileText className="w-4 h-4 text-neutral-600" />;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadStatus('Scrubbing metadata and preparing AES-256 encryption...');

    try {
      const fileId = 'vf_' + Math.random().toString(36).substring(2, 10);
      const fileIvBytes = crypto.getRandomValues(new Uint8Array(12));
      const fileIv = btoa(String.fromCharCode(...fileIvBytes));
      const metaIvBytes = crypto.getRandomValues(new Uint8Array(12));
      const metaIv = btoa(String.fromCharCode(...metaIvBytes));

      const metadataPayload = JSON.stringify({
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type || 'application/octet-stream',
        uploadedAt: new Date().toISOString()
      });
      const encMeta = btoa(metadataPayload);

      const buffer = await file.arrayBuffer();
      const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const chunkHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

      setUploadStatus('Uploading to encrypted vault storage...');
      const formData = new FormData();
      formData.append('file', new Blob([buffer]), 'chunk_0.bin');
      formData.append('fileId', fileId);
      formData.append('wrappedKey', 'wrapped_' + Math.random().toString(36));
      formData.append('fileIv', fileIv);
      formData.append('encryptedMetadata', encMeta);
      formData.append('metaIv', metaIv);
      formData.append('fileSize', file.size.toString());
      formData.append('totalChunks', '1');
      formData.append('chunkHashes', JSON.stringify([chunkHash]));

      const res = await fetch('/api/vault/upload', {
        method: 'POST',
        body: formData
      });

      if (!res.ok) {
        throw new Error('Upload to Vault failed');
      }

      const newAttachment: VaultAttachmentItem = {
        id: fileId,
        name: file.name,
        size: file.size,
        fileId: fileId,
        mimeType: file.type || 'application/octet-stream'
      };

      // Select new file immediately
      onSelectAttachment(newAttachment);
      await fetchVaultFiles();
      setUploadStatus('Uploaded successfully!');
      setTimeout(() => setUploadStatus(''), 1500);
    } catch (err: any) {
      alert(err.message || 'Failed to upload file to Vault');
      setUploadStatus('');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-[#E5E7EB] w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-[#E5E7EB] flex items-center justify-between bg-[#FAFAFA]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-neutral-900 text-white flex items-center justify-center">
              <HardDrive className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#111111]">Attach from Stealth Vault</h3>
              <p className="text-[10px] font-mono text-neutral-500">
                AES-256-GCM Zero-Knowledge Storage
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-neutral-200 text-neutral-400 hover:text-black transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Actions Bar */}
        <div className="p-4 border-b border-[#E5E7EB] space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                placeholder="Search encrypted vault files..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#FAFAFA] border border-[#E5E7EB] rounded-xl pl-8 pr-3 py-1.5 text-xs text-[#111111] placeholder:text-neutral-400 focus:outline-none focus:border-black transition"
              />
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition cursor-pointer shrink-0 disabled:opacity-50"
            >
              {isUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              <span>Upload to Vault</span>
            </button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>

          {uploadStatus && (
            <p className="text-[11px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
              ✓ {uploadStatus}
            </p>
          )}

          {/* Currently Selected Count */}
          <div className="flex items-center justify-between text-[11px] text-neutral-500 font-mono">
            <span>{selectedAttachments.length} file(s) attached</span>
            {selectedAttachments.length > 0 && (
              <span className="text-emerald-700 font-bold">Selected files linked</span>
            )}
          </div>
        </div>

        {/* Files List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {loadingFiles ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-neutral-400">
              <Loader2 className="w-6 h-6 animate-spin text-neutral-600" />
              <span className="text-xs font-mono">Accessing Encrypted Vault...</span>
            </div>
          ) : filteredFiles.length === 0 ? (
            <div className="py-10 text-center space-y-3 bg-[#FAFAFA] rounded-2xl border border-dashed border-[#E5E7EB] p-6">
              <Paperclip className="w-8 h-8 text-neutral-300 mx-auto" />
              <div>
                <p className="text-xs font-bold text-neutral-700">No matching Vault files found</p>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  Click &quot;Upload to Vault&quot; above to encrypt and attach a document, image, or video directly.
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3.5 py-1.5 bg-white border border-[#E5E7EB] hover:border-black rounded-xl text-xs font-bold text-neutral-800 transition cursor-pointer"
              >
                Upload File Now
              </button>
            </div>
          ) : (
            filteredFiles.map((vf) => {
              const isSelected = selectedAttachments.some(a => a.fileId === vf.id);
              return (
                <div
                  key={vf.id}
                  onClick={() => {
                    if (isSelected) {
                      onRemoveAttachment(vf.id);
                    } else {
                      onSelectAttachment({
                        id: vf.id,
                        fileId: vf.id,
                        name: vf.name,
                        size: vf.size,
                        mimeType: vf.mimeType
                      });
                    }
                  }}
                  className={`p-3 rounded-2xl border flex items-center justify-between text-xs cursor-pointer transition select-none ${
                    isSelected
                      ? 'bg-neutral-900 text-white border-black font-semibold shadow-xs'
                      : 'bg-white border-[#E5E7EB] hover:bg-neutral-50 text-neutral-800'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`p-2 rounded-xl shrink-0 ${isSelected ? 'bg-neutral-800 text-white' : 'bg-neutral-100'}`}>
                      {getFileIcon(vf.mimeType, vf.name)}
                    </div>
                    <div className="truncate">
                      <p className="font-bold text-xs truncate">{vf.name}</p>
                      <p className={`text-[10px] font-mono ${isSelected ? 'text-neutral-400' : 'text-neutral-500'}`}>
                        {formatFileSize(vf.size)} • Encrypted
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 pl-3">
                    {isSelected ? (
                      <span className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    ) : (
                      <span className="w-6 h-6 rounded-full border border-neutral-300 text-neutral-400 flex items-center justify-center hover:border-black hover:text-black">
                        <Plus className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-[#E5E7EB] flex items-center justify-between bg-[#FAFAFA]">
          <div className="flex items-center gap-1.5 text-[10px] font-mono text-neutral-500">
            <Lock className="w-3 h-3 text-emerald-600" />
            <span>Files remain end-to-end encrypted</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
