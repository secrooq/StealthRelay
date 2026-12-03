'use client';

import React, { useState, useRef } from 'react';
import {
  FileText,
  Layers,
  Video,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  X,
  Lock,
  Globe,
  HardDrive,
  FileSpreadsheet,
  Check,
  ShieldCheck,
  FolderLock
} from 'lucide-react';

export interface SessionMaterial {
  id: string;
  name: string;
  type: 'pdf' | 'ppt' | 'video';
  size: string;
  sizeBytes: number;
  source: 'computer' | 'my_materials' | 'vault';
  vaultPrivacy?: 'anyone_on_internet' | 'private';
  url?: string;
  slidesCount?: number;
  duration?: string;
}

interface AttachMaterialModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAttach: (materials: SessionMaterial[]) => void;
  existingMaterials?: SessionMaterial[];
}

const PREVIOUS_MATERIALS: SessionMaterial[] = [
  {
    id: 'mat-prev-1',
    name: 'Quarterly_All_Hands_2026.pdf',
    type: 'pdf',
    size: '18.4 MB',
    sizeBytes: 18.4 * 1024 * 1024,
    source: 'my_materials',
    slidesCount: 22
  },
  {
    id: 'mat-prev-2',
    name: 'Stealth_Product_Roadmap_Q1.pptx',
    type: 'ppt',
    size: '34.2 MB',
    sizeBytes: 34.2 * 1024 * 1024,
    source: 'my_materials',
    slidesCount: 30
  },
  {
    id: 'mat-prev-3',
    name: 'Architecture_Walkthrough_FIPS.mp4',
    type: 'video',
    size: '320 MB',
    sizeBytes: 320 * 1024 * 1024,
    source: 'my_materials',
    duration: '06:15'
  }
];

const VAULT_MATERIALS: SessionMaterial[] = [
  {
    id: 'mat-vault-1',
    name: 'Encrypted_Board_Deck_2026.pdf',
    type: 'pdf',
    size: '12.8 MB',
    sizeBytes: 12.8 * 1024 * 1024,
    source: 'vault',
    vaultPrivacy: 'anyone_on_internet',
    slidesCount: 16
  },
  {
    id: 'mat-vault-2',
    name: 'Zero_Knowledge_Architecture.pptx',
    type: 'ppt',
    size: '48.1 MB',
    sizeBytes: 48.1 * 1024 * 1024,
    source: 'vault',
    vaultPrivacy: 'anyone_on_internet',
    slidesCount: 28
  },
  {
    id: 'mat-vault-3',
    name: 'Product_Keynote_Recording.mp4',
    type: 'video',
    size: '640 MB',
    sizeBytes: 640 * 1024 * 1024,
    source: 'vault',
    vaultPrivacy: 'anyone_on_internet',
    duration: '12:40'
  },
  {
    id: 'mat-vault-4',
    name: 'Confidential_Master_Keys.vault',
    type: 'pdf',
    size: '3.2 MB',
    sizeBytes: 3.2 * 1024 * 1024,
    source: 'vault',
    vaultPrivacy: 'private',
    slidesCount: 4
  }
];

// Max file limits
const MAX_PPT_PDF_BYTES = 250 * 1024 * 1024; // 250 MB
const MAX_MP4_BYTES = 1024 * 1024 * 1024; // 1 GB

export default function AttachMaterialModal({
  isOpen,
  onClose,
  onAttach,
  existingMaterials = []
}: AttachMaterialModalProps) {
  const [activeTab, setActiveTab] = useState<'computer' | 'my_materials' | 'vault'>('computer');
  const [selectedMaterials, setSelectedMaterials] = useState<SessionMaterial[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [computerFile, setComputerFile] = useState<SessionMaterial | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // Handle file selection from local device
  const handleLocalFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const extension = file.name.split('.').pop()?.toLowerCase();
    let type: 'pdf' | 'ppt' | 'video' | null = null;

    if (extension === 'pdf') {
      type = 'pdf';
    } else if (extension === 'ppt' || extension === 'pptx') {
      type = 'ppt';
    } else if (extension === 'mp4' || extension === 'webm' || extension === 'mov') {
      type = 'video';
    } else {
      setErrorMessage('Unsupported file format. You can attach PDF, PPT, and MP4 video files only.');
      return;
    }

    // Size limit verification
    if ((type === 'pdf' || type === 'ppt') && file.size > MAX_PPT_PDF_BYTES) {
      setErrorMessage(`The maximum size limit for PPT and PDF files is 250MB. (Uploaded: ${(file.size / (1024 * 1024)).toFixed(1)}MB)`);
      return;
    }
    if (type === 'video' && file.size > MAX_MP4_BYTES) {
      setErrorMessage(`The maximum size limit for MP4 files is 1 GB. (Uploaded: ${(file.size / (1024 * 1024)).toFixed(1)}MB)`);
      return;
    }

    const sizeFormatted = file.size > 1024 * 1024
      ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.round(file.size / 1024)} KB`;

    const newMaterial: SessionMaterial = {
      id: `comp-${Date.now()}`,
      name: file.name,
      type,
      size: sizeFormatted,
      sizeBytes: file.size,
      source: 'computer',
      slidesCount: type === 'video' ? undefined : 15,
      duration: type === 'video' ? '05:00' : undefined
    };

    setComputerFile(newMaterial);
    setSelectedMaterials([newMaterial]);
  };

  const toggleMaterialSelection = (material: SessionMaterial) => {
    setErrorMessage(null);

    // Stealth Vault privacy enforcement
    if (material.source === 'vault' && material.vaultPrivacy !== 'anyone_on_internet') {
      setErrorMessage("To view materials shared from Stealth Vault, the materials must be set with 'Anyone on the internet' privacy setting.");
      return;
    }

    const exists = selectedMaterials.some((m) => m.id === material.id);
    if (exists) {
      setSelectedMaterials(selectedMaterials.filter((m) => m.id !== material.id));
    } else {
      setSelectedMaterials([...selectedMaterials, material]);
    }
  };

  const handleConfirmAttach = () => {
    if (selectedMaterials.length === 0) {
      if (activeTab === 'computer' && computerFile) {
        onAttach([computerFile]);
        onClose();
        return;
      }
      setErrorMessage('Please select a material to attach.');
      return;
    }
    onAttach(selectedMaterials);
    onClose();
  };

  return (
    <div
      id="attach-material-modal"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
    >
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xl max-w-2xl w-full flex flex-col overflow-hidden text-neutral-900">
        
        {/* Navigation Tabs (Matching media_1792327696202.png) */}
        <div className="flex items-center border-b border-neutral-200 px-6 pt-4">
          <div className="flex items-center gap-8">
            <button
              id="attach-tab-computer"
              type="button"
              onClick={() => {
                setActiveTab('computer');
                setErrorMessage(null);
              }}
              className={`pb-3 text-sm font-semibold tracking-tight transition cursor-pointer relative ${
                activeTab === 'computer'
                  ? 'text-neutral-900'
                  : 'text-neutral-500 hover:text-neutral-800'
              }`}
            >
              Computer
              {activeTab === 'computer' && (
                <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-blue-600 rounded-full" />
              )}
            </button>

            <button
              id="attach-tab-my-materials"
              type="button"
              onClick={() => {
                setActiveTab('my_materials');
                setErrorMessage(null);
              }}
              className={`pb-3 text-sm font-semibold tracking-tight transition cursor-pointer relative ${
                activeTab === 'my_materials'
                  ? 'text-neutral-900'
                  : 'text-neutral-500 hover:text-neutral-800'
              }`}
            >
              My Materials
              {activeTab === 'my_materials' && (
                <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-blue-600 rounded-full" />
              )}
            </button>

            <button
              id="attach-tab-vault"
              type="button"
              onClick={() => {
                setActiveTab('vault');
                setErrorMessage(null);
              }}
              className={`pb-3 text-sm font-semibold tracking-tight transition cursor-pointer relative flex items-center gap-1.5 ${
                activeTab === 'vault'
                  ? 'text-neutral-900'
                  : 'text-neutral-500 hover:text-neutral-800'
              }`}
            >
              <span>Stealth Vault</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-blue-50 text-blue-700 font-bold border border-blue-200">
                WorkDrive
              </span>
              {activeTab === 'vault' && (
                <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-blue-600 rounded-full" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="ml-auto text-neutral-400 hover:text-neutral-800 pb-3"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 min-h-[360px] flex flex-col justify-center">
          {/* TAB 1: COMPUTER (Matching media_1792327696202.png) */}
          {activeTab === 'computer' && (
            <div className="border border-dashed border-neutral-300 rounded-2xl p-8 flex flex-col items-center justify-center text-center bg-neutral-50/40 relative">
              {/* Illustration matching user screenshot media_1792327696202.png */}
              <div className="w-24 h-24 mb-3 relative flex items-center justify-center">
                {/* Back card */}
                <div className="absolute w-16 h-18 bg-white border border-neutral-300 rounded-lg shadow-2xs rotate-[-8deg] flex flex-col p-1.5 items-center justify-center">
                  <div className="text-[10px] text-neutral-400">PDF</div>
                </div>
                {/* Front card */}
                <div className="relative w-18 h-20 bg-white border-2 border-neutral-400 rounded-xl shadow-xs flex flex-col p-2 z-10">
                  <div className="w-full flex items-center justify-between border-b border-neutral-100 pb-1">
                    <span className="w-2.5 h-1 bg-neutral-300 rounded-full" />
                    <span className="text-[8px] font-bold text-neutral-400">+</span>
                  </div>
                  <div className="space-y-1.5 mt-2">
                    <div className="w-full h-1 bg-neutral-200 rounded-full" />
                    <div className="w-3/4 h-1 bg-neutral-200 rounded-full" />
                    <div className="w-5/6 h-1 bg-neutral-200 rounded-full" />
                  </div>
                </div>
              </div>

              <h4 className="text-sm font-semibold text-neutral-900">
                Attach from your Computer
              </h4>
              <p className="text-xs text-neutral-500 mt-1">
                Note: You can attach pdf, ppt and video files only.
              </p>
              <div className="text-[11px] text-neutral-400 mt-1 flex items-center gap-2">
                <span>PPT & PDF: Max 250MB</span>
                <span>&bull;</span>
                <span>MP4 Video: Max 1 GB</span>
              </div>

              {/* Browse Button */}
              <div className="mt-5">
                <input
                  ref={fileInputRef}
                  id="computer-file-input"
                  type="file"
                  accept=".pdf,.ppt,.pptx,.mp4,.webm"
                  onChange={handleLocalFileSelect}
                  className="hidden"
                />
                <button
                  id="computer-browse-file-btn"
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 bg-neutral-900 hover:bg-black text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer flex items-center gap-2"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Browse File</span>
                </button>
              </div>

              {/* Selected File Preview */}
              {computerFile && (
                <div className="mt-4 p-3 bg-white border border-blue-200 rounded-xl shadow-2xs flex items-center justify-between w-full max-w-sm animate-in fade-in">
                  <div className="flex items-center gap-2.5 text-left truncate">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                      {computerFile.type === 'video' ? (
                        <Video className="w-4 h-4" />
                      ) : (
                        <FileText className="w-4 h-4" />
                      )}
                    </div>
                    <div className="truncate">
                      <p className="text-xs font-bold text-neutral-900 truncate">
                        {computerFile.name}
                      </p>
                      <p className="text-[10px] text-neutral-500">
                        {computerFile.size} &bull; {computerFile.type.toUpperCase()}
                      </p>
                    </div>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 ml-2" />
                </div>
              )}
            </div>
          )}

          {/* TAB 2: MY MATERIALS */}
          {activeTab === 'my_materials' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-700">
                  Select previously used materials from your account:
                </span>
                <span className="text-[11px] text-neutral-400">
                  {selectedMaterials.length} selected
                </span>
              </div>

              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                {PREVIOUS_MATERIALS.map((m) => {
                  const isSelected = selectedMaterials.some((s) => s.id === m.id);
                  return (
                    <div
                      key={m.id}
                      onClick={() => toggleMaterialSelection(m)}
                      className={`p-3 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                        isSelected
                          ? 'border-blue-500 bg-blue-50/60 shadow-2xs'
                          : 'border-neutral-200 hover:bg-neutral-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            m.type === 'video'
                              ? 'bg-purple-100 text-purple-700'
                              : m.type === 'ppt'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {m.type === 'video' ? (
                            <Video className="w-4 h-4" />
                          ) : m.type === 'ppt' ? (
                            <Layers className="w-4 h-4" />
                          ) : (
                            <FileText className="w-4 h-4" />
                          )}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-neutral-900">{m.name}</div>
                          <div className="text-[10px] text-neutral-500">
                            {m.size} &bull; {m.type.toUpperCase()} {m.slidesCount ? `(${m.slidesCount} slides)` : `(${m.duration})`}
                          </div>
                        </div>
                      </div>

                      <div
                        className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                          isSelected
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'border-neutral-300 bg-white'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: STEALTH VAULT (WORKDRIVE) */}
          {activeTab === 'vault' && (
            <div className="space-y-3">
              {/* Privacy Setting Rule Callout (Specified by User) */}
              <div className="bg-blue-50/80 border border-blue-200/90 rounded-xl p-3 flex items-start gap-2.5">
                <Globe className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <div className="text-xs text-blue-900 leading-relaxed">
                  <span className="font-bold">Vault Privacy Requirement:</span> To view materials shared from Stealth Vault, the materials must be set with{' '}
                  <span className="font-bold underline">&quot;Anyone on the internet&quot;</span> privacy setting.
                </div>
              </div>

              <div className="space-y-2 max-h-[230px] overflow-y-auto pr-1">
                {VAULT_MATERIALS.map((m) => {
                  const isSelected = selectedMaterials.some((s) => s.id === m.id);
                  const isRestricted = m.vaultPrivacy !== 'anyone_on_internet';

                  return (
                    <div
                      key={m.id}
                      onClick={() => toggleMaterialSelection(m)}
                      className={`p-3 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                        isRestricted
                          ? 'border-neutral-200 bg-neutral-50/50 opacity-60 cursor-not-allowed'
                          : isSelected
                          ? 'border-blue-500 bg-blue-50/60 shadow-2xs'
                          : 'border-neutral-200 hover:bg-neutral-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            m.type === 'video'
                              ? 'bg-purple-100 text-purple-700'
                              : m.type === 'ppt'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {m.type === 'video' ? (
                            <Video className="w-4 h-4" />
                          ) : m.type === 'ppt' ? (
                            <Layers className="w-4 h-4" />
                          ) : (
                            <FileText className="w-4 h-4" />
                          )}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-neutral-900 flex items-center gap-1.5">
                            <span>{m.name}</span>
                            {isRestricted ? (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-bold flex items-center gap-0.5">
                                <Lock className="w-2.5 h-2.5" />
                                <span>Private</span>
                              </span>
                            ) : (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-bold flex items-center gap-0.5">
                                <Globe className="w-2.5 h-2.5" />
                                <span>Anyone on internet</span>
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-neutral-500">
                            {m.size} &bull; Sovereign Vault &bull; {m.type.toUpperCase()}
                          </div>
                        </div>
                      </div>

                      <div
                        className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                          isSelected
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'border-neutral-300 bg-white'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Validation Error Notice */}
          {errorMessage && (
            <div className="mt-3 p-2.5 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-xs text-red-700 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>

        {/* Modal Footer (Matching media_1792327696202.png) */}
        <div className="border-t border-neutral-100 px-6 py-4 flex items-center justify-center gap-3 bg-neutral-50/60">
          <button
            id="attach-material-cancel-btn"
            type="button"
            onClick={onClose}
            className="px-6 py-2 border border-neutral-300 hover:bg-neutral-100 text-neutral-700 text-xs font-semibold rounded-full transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            id="attach-material-confirm-btn"
            type="button"
            onClick={handleConfirmAttach}
            className="px-7 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-full shadow-xs transition cursor-pointer"
          >
            Attach
          </button>
        </div>

      </div>
    </div>
  );
}
