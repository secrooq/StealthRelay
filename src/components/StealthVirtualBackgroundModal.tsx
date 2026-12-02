'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Wand2,
  X,
  HelpCircle,
  Upload,
  Check,
  Trash2,
  Sparkles,
  Sliders,
  Monitor,
  AlertCircle,
  CheckCircle2,
  Info,
  Maximize2
} from 'lucide-react';

export interface BackgroundItem {
  id: string;
  name: string;
  url: string;
  ratio?: '16:9' | '4:3';
  isCustom?: boolean;
}

export interface EffectItem {
  id: string;
  name: string;
  filterCss: string;
  previewBg: string;
}

// Preset high-resolution virtual backgrounds matching reference images
export const PRESET_BACKGROUNDS: BackgroundItem[] = [
  {
    id: 'beach-palms',
    name: 'Tropical Beach',
    url: '/backgrounds/beach-palms.jpg',
    ratio: '16:9'
  },
  {
    id: 'modern-living',
    name: 'Modern Living Room',
    url: '/backgrounds/modern-living.jpg',
    ratio: '16:9'
  },
  {
    id: 'minimalist-shelf',
    name: 'Minimalist Plant Shelf',
    url: '/backgrounds/minimalist-shelf.jpg',
    ratio: '16:9'
  },
  {
    id: 'art-gallery',
    name: 'Art Gallery',
    url: '/backgrounds/art-gallery.jpg',
    ratio: '16:9'
  },
  {
    id: 'bookshelf-library',
    name: 'Executive Library',
    url: '/backgrounds/bookshelf-library.jpg',
    ratio: '16:9'
  },
  {
    id: 'sunset-deer',
    name: 'Sunset Deer Ridge',
    url: '/backgrounds/sunset-deer.jpg',
    ratio: '16:9'
  },
  {
    id: 'autumn-lake',
    name: 'Autumn Pier',
    url: '/backgrounds/autumn-lake.jpg',
    ratio: '16:9'
  },
  {
    id: 'wood-studio',
    name: 'Wood Panel Studio',
    url: '/backgrounds/wood-studio.jpg',
    ratio: '16:9'
  },
  {
    id: 'luxury-view',
    name: 'Luxury Penthouse',
    url: '/backgrounds/luxury-view.jpg',
    ratio: '16:9'
  },
  {
    id: 'abstract-tiles',
    name: 'Geometric Mosaic',
    url: '/backgrounds/abstract-tiles.jpg',
    ratio: '16:9'
  },
  {
    id: 'nordic-workspace',
    name: 'Nordic Workspace',
    url: '/backgrounds/nordic-workspace.jpg',
    ratio: '16:9'
  },
  {
    id: 'yellow-meadow',
    name: 'Golden Field',
    url: '/backgrounds/yellow-meadow.jpg',
    ratio: '16:9'
  },
  {
    id: 'ocean-surf',
    name: 'Ocean Waves',
    url: '/backgrounds/ocean-surf.jpg',
    ratio: '16:9'
  },
  {
    id: 'mountain-mist',
    name: 'Alpine Pines',
    url: '/backgrounds/mountain-mist.jpg',
    ratio: '16:9'
  }
];

// Preset filters matching media_1792316865036.png
export const PRESET_EFFECTS: EffectItem[] = [
  {
    id: 'none',
    name: 'No Effect',
    filterCss: 'none',
    previewBg: 'bg-neutral-200'
  },
  {
    id: 'bw',
    name: 'Monochrome (B&W)',
    filterCss: 'grayscale(100%) contrast(1.15)',
    previewBg: 'bg-gradient-to-br from-neutral-400 to-neutral-800'
  },
  {
    id: 'cool-blue',
    name: 'Cool Cyan Duotone',
    filterCss: 'hue-rotate(180deg) saturate(1.5)',
    previewBg: 'bg-gradient-to-br from-cyan-400 to-blue-600'
  },
  {
    id: 'vintage-warm',
    name: 'Vintage Amber Glow',
    filterCss: 'sepia(0.6) saturate(1.4) hue-rotate(-15deg)',
    previewBg: 'bg-gradient-to-br from-yellow-300 to-amber-600'
  },
  {
    id: 'sunset-sepia',
    name: 'Golden Hour Tint',
    filterCss: 'sepia(0.85) contrast(0.95)',
    previewBg: 'bg-gradient-to-br from-amber-200 to-orange-500'
  },
  {
    id: 'cyberpunk-magenta',
    name: 'Cyberpunk Violet',
    filterCss: 'hue-rotate(285deg) saturate(1.8) contrast(1.1)',
    previewBg: 'bg-gradient-to-br from-fuchsia-400 to-purple-800'
  }
];

interface StealthVirtualBackgroundModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (bgIdOrUrl: string, effectId: string, isMirrored: boolean) => void;
  initialBackground?: string;
  initialEffect?: string;
  initialMirrored?: boolean;
  videoStream?: MediaStream | null;
  mode?: 'modal' | 'embedded'; // modal = "Select your background", embedded = Settings tab
}

export default function StealthVirtualBackgroundModal({
  isOpen,
  onClose,
  onApply,
  initialBackground = 'none',
  initialEffect = 'none',
  initialMirrored = false,
  videoStream,
  mode = 'modal'
}: StealthVirtualBackgroundModalProps) {
  // Tabs: 'backgrounds' | 'effects' matching screenshots
  const [activeTab, setActiveTab] = useState<'backgrounds' | 'effects'>('backgrounds');

  // Staged selection before user hits "Okay"
  const [selectedBg, setSelectedBg] = useState<string>(initialBackground);
  const [selectedEffect, setSelectedEffect] = useState<string>(initialEffect);
  const [isMirrored, setIsMirrored] = useState<boolean>(initialMirrored);

  // Custom uploaded backgrounds (<15MB, max 20)
  const [customBgs, setCustomBgs] = useState<BackgroundItem[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('stealth_custom_backgrounds');
        if (saved) return JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to parse saved custom backgrounds:', e);
      }
    }
    return [];
  });

  // System requirements & best practices popup
  const [showSystemReqs, setShowSystemReqs] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Video element for live preview in modal
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Detect Firefox for 4:3 aspect ratio recommendation
  const [isFirefox, setIsFirefox] = useState<boolean>(false);

  useEffect(() => {
    if (typeof navigator !== 'undefined') {
      setIsFirefox(/firefox/i.test(navigator.userAgent));
    }
  }, []);

  // Sync initial values when modal opens
  useEffect(() => {
    if (isOpen) {
      setSelectedBg(initialBackground);
      setSelectedEffect(initialEffect);
      setIsMirrored(initialMirrored);
      setUploadError(null);
    }
  }, [isOpen, initialBackground, initialEffect, initialMirrored]);

  // Attach stream to modal video preview
  useEffect(() => {
    if (previewVideoRef.current && videoStream) {
      previewVideoRef.current.srcObject = videoStream;
    }
  }, [videoStream, isOpen]);

  // Persist custom backgrounds
  const saveCustomBgs = (updated: BackgroundItem[]) => {
    setCustomBgs(updated);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('stealth_custom_backgrounds', JSON.stringify(updated));
      } catch (e) {
        console.warn('LocalStorage save failed:', e);
      }
    }
  };

  // Handle file upload (<15 MB, max 20 images)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check count limit
    if (customBgs.length >= 20) {
      setUploadError('Maximum of 20 custom images reached. Delete an existing image before adding a new one.');
      return;
    }

    // Check size limit: 15 MB = 15 * 1024 * 1024 bytes
    const maxSizeBytes = 15 * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      setUploadError(`Custom images must be less than 15 MB in size. (Selected file: ${(file.size / (1024 * 1024)).toFixed(1)} MB)`);
      return;
    }

    setUploadError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const newItem: BackgroundItem = {
        id: `custom-${Date.now()}`,
        name: file.name.replace(/\.[^/.]+$/, ''),
        url: result,
        isCustom: true,
        ratio: isFirefox ? '4:3' : '16:9'
      };
      const updated = [newItem, ...customBgs];
      saveCustomBgs(updated);
      setSelectedBg(newItem.id);
    };
    reader.readAsDataURL(file);
    // Reset file input so same file can be re-selected if desired
    e.target.value = '';
  };

  const handleDeleteCustomBg = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = customBgs.filter((b) => b.id !== id);
    saveCustomBgs(updated);
    if (selectedBg === id) {
      setSelectedBg('none');
    }
  };

  const handleApply = () => {
    // Save chosen background as default for future meetings
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('stealth_meeting_default_bg', selectedBg);
        localStorage.setItem('stealth_meeting_default_effect', selectedEffect);
        localStorage.setItem('stealth_meeting_mirror_video', isMirrored ? 'true' : 'false');
      } catch (e) {
        console.warn('Failed to save default virtual background:', e);
      }
    }
    onApply(selectedBg, selectedEffect, isMirrored);
    onClose();
  };

  if (!isOpen && mode === 'modal') return null;

  // Selected background object or URL
  const activeBgObj =
    PRESET_BACKGROUNDS.find((b) => b.id === selectedBg) ||
    customBgs.find((b) => b.id === selectedBg);

  const activeEffectObj = PRESET_EFFECTS.find((e) => e.id === selectedEffect) || PRESET_EFFECTS[0];

  // Modal content layout
  const content = (
    <div className="flex flex-col h-full space-y-4">
      {/* Hidden file input for custom uploads */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileUpload}
      />

      {/* 1. Large Live Video Preview with Selected Virtual Background / Effect */}
      <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-neutral-900 border border-neutral-200 shadow-md flex items-center justify-center select-none group">
        {/* Virtual Background Layer */}
        {selectedBg === 'blur' ? (
          <div className="absolute inset-0 bg-neutral-800/80 backdrop-blur-2xl z-0" />
        ) : activeBgObj ? (
          <div
            className="absolute inset-0 bg-cover bg-center transition-all duration-300 z-0"
            style={{ backgroundImage: `url(${activeBgObj.url})` }}
          />
        ) : (
          <div className="absolute inset-0 bg-neutral-900 z-0" />
        )}

        {/* Live Camera Stream or Simulated Presenter Avatar */}
        <div
          className={`relative z-10 w-full h-full flex items-center justify-center transition-all duration-300 ${
            isMirrored ? '-scale-x-100' : ''
          }`}
          style={{ filter: activeEffectObj.filterCss }}
        >
          {videoStream ? (
            <div className="relative w-full h-full flex items-center justify-center">
              {/* If virtual background is selected, render presenter avatar cutout on top of background */}
              {selectedBg !== 'none' ? (
                <div className="relative flex flex-col items-center justify-center h-full">
                  <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-full overflow-hidden border-4 border-white/30 shadow-2xl relative bg-blue-600/30 flex items-center justify-center">
                    <img
                      src="/backgrounds/presenter.jpg"
                      alt="Live Camera Presenter"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              ) : (
                <video
                  ref={previewVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              )}
            </div>
          ) : (
            // Presenter Cutout Representation matching reference photo (Christy Joe / Nathan)
            <div className="relative flex flex-col items-center justify-center h-full">
              <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-full overflow-hidden border-4 border-white/30 shadow-2xl relative bg-blue-600/30 flex items-center justify-center">
                <img
                  src="/backgrounds/presenter.jpg"
                  alt="Live Camera Presenter"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          )}
        </div>

        {/* Live Preview Label & Aspect Ratio Pill */}
        <div className="absolute top-3 left-3 z-20 flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-black/60 text-white backdrop-blur-xs border border-white/10 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Live Preview
          </span>
          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-black/40 text-neutral-300 backdrop-blur-xs border border-white/5">
            {isFirefox ? '4:3 (Firefox Preferred)' : '16:9'}
          </span>
        </div>

        {/* Mirror indicator on preview */}
        {isMirrored && (
          <div className="absolute top-3 right-3 z-20 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-blue-600/80 text-white backdrop-blur-xs shadow-xs">
            Mirrored
          </div>
        )}
      </div>

      {/* 2. Sub-Tabs Header: Backgrounds | Effects + Mirror My Video Checkbox */}
      <div className="flex items-center justify-between border-b border-neutral-200 pb-2 pt-1">
        <div className="flex items-center gap-6">
          <button
            type="button"
            id="tab-backgrounds-btn"
            onClick={() => setActiveTab('backgrounds')}
            className={`text-xs font-bold pb-2 relative transition cursor-pointer ${
              activeTab === 'backgrounds'
                ? 'text-neutral-900 border-b-2 border-blue-600'
                : 'text-neutral-500 hover:text-neutral-900'
            }`}
          >
            Backgrounds
          </button>
          <button
            type="button"
            id="tab-effects-btn"
            onClick={() => setActiveTab('effects')}
            className={`text-xs font-bold pb-2 relative transition cursor-pointer ${
              activeTab === 'effects'
                ? 'text-neutral-900 border-b-2 border-blue-600'
                : 'text-neutral-500 hover:text-neutral-900'
            }`}
          >
            Effects
          </button>
        </div>

        {/* Mirror My Video Checkbox matching media_1792316852478.png */}
        <label className="flex items-center gap-2 text-xs font-medium text-neutral-700 cursor-pointer select-none">
          <input
            type="checkbox"
            id="mirror-video-checkbox"
            checked={isMirrored}
            onChange={(e) => setIsMirrored(e.target.checked)}
            className="w-4 h-4 text-blue-600 rounded-sm border-neutral-300 focus:ring-blue-500 cursor-pointer"
          />
          <span>Mirror My video</span>
        </label>
      </div>

      {/* Upload Error Banner if >15MB or >20 images */}
      {uploadError && (
        <div className="p-2.5 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center justify-between gap-2 animate-in fade-in">
          <div className="flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
            <span>{uploadError}</span>
          </div>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="text-red-400 hover:text-red-700 p-0.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3. Tab Body: Backgrounds Grid OR Effects Grid */}
      <div className="flex-1 overflow-y-auto max-h-[260px] pr-1 py-1">
        {activeTab === 'backgrounds' && (
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
            {/* Card 1: None (⊘) */}
            <button
              type="button"
              id="bg-none-card"
              onClick={() => setSelectedBg('none')}
              className={`h-16 rounded-xl border flex flex-col items-center justify-center transition cursor-pointer relative group ${
                selectedBg === 'none'
                  ? 'border-blue-600 ring-2 ring-blue-500/20 bg-blue-50/50'
                  : 'border-neutral-200 bg-neutral-100 hover:bg-neutral-200/70'
              }`}
              title="None (disable virtual background)"
            >
              <div className="w-6 h-6 rounded-full border-2 border-neutral-600 flex items-center justify-center relative">
                <div className="w-full h-0.5 bg-neutral-600 rotate-45 transform" />
              </div>
              <span className="text-[10px] font-medium text-neutral-600 mt-1">None</span>
              {selectedBg === 'none' && (
                <div className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full bg-blue-600 text-white flex items-center justify-center">
                  <Check className="w-2.5 h-2.5" />
                </div>
              )}
            </button>

            {/* Card 2: Upload a Custom Image ([🖼+] New) matching media_1792316894750.png */}
            <button
              type="button"
              id="upload-custom-bg-btn"
              onClick={() => fileInputRef.current?.click()}
              className="h-16 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 hover:bg-blue-50 hover:border-blue-400 flex flex-col items-center justify-center transition cursor-pointer relative group text-neutral-600 hover:text-blue-600"
              title="Upload a custom image (<15 MB, max 20 images)"
            >
              <div className="relative">
                <Upload className="w-5 h-5 text-neutral-500 group-hover:text-blue-600" />
                <span className="absolute -bottom-1 -right-1 text-[9px] font-bold">+</span>
              </div>
              <span className="text-[10px] font-bold mt-1">New</span>
              {/* Tooltip on hover matching media_1792316894750.png */}
              <div className="absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-1 bg-neutral-900 text-white text-[10px] rounded-md shadow-md opacity-0 group-hover:opacity-100 transition whitespace-nowrap pointer-events-none z-30">
                Upload a custom image
              </div>
            </button>

            {/* Card 3: Blur */}
            <button
              type="button"
              id="bg-blur-card"
              onClick={() => setSelectedBg('blur')}
              className={`h-16 rounded-xl border flex flex-col items-center justify-center transition cursor-pointer relative overflow-hidden group ${
                selectedBg === 'blur'
                  ? 'border-blue-600 ring-2 ring-blue-500/20'
                  : 'border-neutral-200 hover:border-neutral-400'
              }`}
              title="Blur background"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-amber-100 via-orange-50 to-neutral-200 filter blur-xs" />
              <span className="relative z-10 text-xs font-bold text-neutral-800 drop-shadow-xs">Blur</span>
              {selectedBg === 'blur' && (
                <div className="absolute top-1 right-1 z-20 w-3.5 h-3.5 rounded-full bg-blue-600 text-white flex items-center justify-center">
                  <Check className="w-2.5 h-2.5" />
                </div>
              )}
            </button>

            {/* Custom Uploaded Backgrounds */}
            {customBgs.map((item) => (
              <div
                key={item.id}
                onClick={() => setSelectedBg(item.id)}
                className={`h-16 rounded-xl border overflow-hidden relative cursor-pointer group transition ${
                  selectedBg === item.id
                    ? 'border-blue-600 ring-2 ring-blue-500/30'
                    : 'border-neutral-200 hover:border-neutral-400'
                }`}
                title={item.name}
              >
                <img
                  src={item.url}
                  alt={item.name}
                  className="w-full h-full object-cover transition group-hover:scale-105"
                />
                {/* Delete button on hover */}
                <button
                  type="button"
                  onClick={(e) => handleDeleteCustomBg(item.id, e)}
                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 hover:bg-red-600 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition shadow-xs z-10"
                  title="Delete custom background"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
                {selectedBg === item.id && (
                  <div className="absolute bottom-1 left-1 w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xs">
                    <Check className="w-2.5 h-2.5" />
                  </div>
                )}
              </div>
            ))}

            {/* Preset Virtual Backgrounds */}
            {PRESET_BACKGROUNDS.map((item) => (
              <button
                type="button"
                id={`bg-opt-${item.id}`}
                key={item.id}
                onClick={() => setSelectedBg(item.id)}
                className={`h-16 rounded-xl border overflow-hidden relative cursor-pointer group transition ${
                  selectedBg === item.id
                    ? 'border-blue-600 ring-2 ring-blue-500/30 shadow-md'
                    : 'border-neutral-200 hover:border-neutral-400'
                }`}
                title={item.name}
              >
                <img
                  src={item.url}
                  alt={item.name}
                  className="w-full h-full object-cover transition group-hover:scale-105"
                />
                {selectedBg === item.id && (
                  <div className="absolute bottom-1.5 left-1.5 w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xs">
                    <Check className="w-2.5 h-2.5" />
                  </div>
                )}
              </button>
            ))}
          </div>
        )}

        {/* Effects Tab matching media_1792316865036.png */}
        {activeTab === 'effects' && (
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            {PRESET_EFFECTS.map((eff) => (
              <button
                type="button"
                key={eff.id}
                id={`effect-opt-${eff.id}`}
                onClick={() => setSelectedEffect(eff.id)}
                className={`h-20 rounded-xl border overflow-hidden relative cursor-pointer group transition flex flex-col justify-between p-2 ${
                  selectedEffect === eff.id
                    ? 'border-blue-600 ring-2 ring-blue-500/30 shadow-md'
                    : 'border-neutral-200 hover:border-neutral-400'
                }`}
                title={eff.name}
              >
                {/* Thumbnail Preview Area */}
                {eff.id === 'none' ? (
                  <div className="w-full h-10 rounded-lg bg-neutral-100 border border-neutral-200 flex items-center justify-center">
                    <div className="w-5 h-5 rounded-full border-2 border-neutral-400 flex items-center justify-center">
                      <div className="w-full h-0.5 bg-neutral-400 rotate-45 transform" />
                    </div>
                  </div>
                ) : (
                  <div
                    className={`w-full h-10 rounded-lg overflow-hidden relative border border-black/10`}
                  >
                    <img
                      src="/backgrounds/modern-living.jpg"
                      alt={eff.name}
                      className="w-full h-full object-cover"
                      style={{ filter: eff.filterCss }}
                    />
                  </div>
                )}

                <span className="text-[10px] font-medium text-neutral-800 text-left truncate mt-1">
                  {eff.name}
                </span>

                {selectedEffect === eff.id && (
                  <div className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xs">
                    <Check className="w-2.5 h-2.5" />
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 4. Footer Note and Bottom Actions */}
      <div className="flex flex-col sm:flex-row items-center justify-between pt-2 border-t border-neutral-100 gap-3">
        <div className="flex items-center gap-2 text-[11px] text-neutral-500">
          <span>Your chosen background will be saved as default for future meetings.</span>
          <button
            type="button"
            id="sys-req-btn"
            onClick={() => setShowSystemReqs(true)}
            className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-medium cursor-pointer"
            title="System Requirements & Best Practices"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Requirements</span>
          </button>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <button
            type="button"
            id="cancel-bg-btn"
            onClick={onClose}
            className="px-5 py-2 rounded-full border border-neutral-300 text-neutral-700 hover:bg-neutral-50 font-semibold text-xs transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            id="apply-bg-btn"
            onClick={handleApply}
            className="px-6 py-2 rounded-full bg-[#0070F3] hover:bg-blue-600 text-white font-bold text-xs transition shadow-2xs cursor-pointer"
          >
            Okay
          </button>
        </div>
      </div>

      {/* 5. System Requirements & Best Practices Modal ("?" Symbol Popup) */}
      {showSystemReqs && (
        <div className="fixed inset-0 z-60 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                  ?
                </div>
                <h3 className="text-sm font-bold text-neutral-900">
                  Virtual Background Requirements & Best Practices
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSystemReqs(false)}
                className="text-neutral-400 hover:text-neutral-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs text-neutral-700">
              {/* Device / OS Support */}
              <div className="bg-neutral-50 rounded-xl p-3 border border-neutral-200 space-y-1.5">
                <h4 className="font-bold text-neutral-900 flex items-center gap-1.5">
                  <Monitor className="w-3.5 h-3.5 text-emerald-600" />
                  Supported Operating Systems & Browsers
                </h4>
                <ul className="list-disc list-inside space-y-0.5 text-neutral-600 text-[11px]">
                  <li>macOS 10.15+ (Apple Silicon & Intel)</li>
                  <li>Windows 10 / 11 (64-bit) with WebGL 2.0 acceleration</li>
                  <li>Linux (Ubuntu 20.04+, Debian, Fedora) with hardware acceleration enabled</li>
                  <li>Chrome 92+, Edge 92+, Safari 15+, Firefox 90+ (4:3 ratio preferred for Firefox)</li>
                </ul>
              </div>

              {/* Recommended Best Practices */}
              <div className="bg-emerald-50/50 rounded-xl p-3 border border-emerald-200 space-y-1.5">
                <h4 className="font-bold text-emerald-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Recommended Best Practices
                </h4>
                <ul className="space-y-1 text-emerald-800 text-[11px]">
                  <li className="flex items-start gap-1.5">
                    &bull; Avoid having an open window or strong light directly behind you for better camera focus.
                  </li>
                  <li className="flex items-start gap-1.5">
                    &bull; To achieve the best virtual background effect, use a solid color background (preferably green).
                  </li>
                  <li className="flex items-start gap-1.5">
                    &bull; Higher quality cameras and 1080p sensors result in cleaner boundary detection.
                  </li>
                  <li className="flex items-start gap-1.5">
                    &bull; Use uniform ambient lighting without harsh directional shadows.
                  </li>
                  <li className="flex items-start gap-1.5">
                    &bull; Do not wear clothing that is the same color as the background.
                  </li>
                </ul>
              </div>

              {/* Custom Image Specifications */}
              <div className="bg-blue-50/50 rounded-xl p-3 border border-blue-200 space-y-1 text-[11px] text-blue-900">
                <div className="font-bold">Custom Image Specifications:</div>
                <div>&bull; Max file size: <strong>15 MB</strong> per image</div>
                <div>&bull; Max custom library count: <strong>20 images</strong></div>
                <div>&bull; Recommended aspect ratio: <strong>16:9</strong> (4:3 for Firefox browser)</div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                id="close-sys-req-btn"
                onClick={() => setShowSystemReqs(false)}
                className="px-4 py-2 bg-neutral-900 hover:bg-black text-white text-xs font-bold rounded-lg cursor-pointer"
              >
                Understood
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  // If in embedded mode (inside Settings modal):
  if (mode === 'embedded') {
    return content;
  }

  // Standalone "Select your background" Modal matching media_1792316859400.png
  return (
    <div id="select-background-modal" className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xl max-w-xl w-full p-6 space-y-3 animate-in zoom-in-95">
        {/* Header matching media_1792316859400.png */}
        <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-neutral-900 tracking-tight">
              Select your background
            </h2>
            <button
              type="button"
              id="header-system-help-btn"
              onClick={() => setShowSystemReqs(true)}
              className="text-neutral-400 hover:text-blue-600 transition"
              title="System requirements and advice"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            id="close-bg-modal-btn"
            onClick={onClose}
            className="text-neutral-400 hover:text-neutral-900 cursor-pointer p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {content}
      </div>
    </div>
  );
}
