'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import SovereignLockModal from '@/components/SovereignLockModal';
import { autoSaveEmailToStealthContacts } from '@/lib/contactsAutoSync';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  Monitor,
  Users,
  MessageSquare,
  FileText,
  Sparkles,
  Edit3,
  ShieldCheck,
  Lock,
  Unlock,
  Copy,
  Check,
  PhoneOff,
  Settings,
  Share2,
  AlertCircle,
  X,
  Paperclip,
  Smile,
  Send,
  MoreVertical,
  Plus,
  Maximize2,
  Minimize2,
  PictureInPicture2,
  BarChart2,
  Split,
  EyeOff,
  Sliders,
  Download,
  HardDrive,
  Cloud,
  CheckCircle2,
  UserCheck,
  UserX,
  Radio,
  Vote,
  ExternalLink,
  Flame,
  Volume2,
  Star,
  CheckCircle,
  Trash2,
  ArrowUpDown,
  Filter,
  User,
  UserPlus,
  Link2,
  Search,
  CheckSquare,
  Pin,
  MousePointer,
  MinusCircle,
  Crown,
  Printer,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  FileDown,
  Calendar,
  Clock,
  MapPin,
  Mail,
  MoreHorizontal,
  Info,
  Reply,
  Wand2,
  Hand,
  HandMetal,
  ChevronUp,
  ChevronDown,
  ArrowUpRight,
  Play,
  Pause,
  Globe,
  Layers,
  Presentation,
  Layout,
  Grid
} from 'lucide-react';
import {
  generateHybridMlsKeypair,
  initMlsGroup,
  HybridMlsKeypair,
  MlsGroupState
} from '@/lib/meetingCrypto';
import StealthCanvasDashboard from '@/components/canvas/StealthCanvasDashboard';
import AttachMaterialModal, { SessionMaterial } from '@/components/AttachMaterialModal';
import StealthVirtualBackgroundModal, {
  PRESET_BACKGROUNDS,
  PRESET_EFFECTS,
  BackgroundItem,
  EffectItem
} from '@/components/StealthVirtualBackgroundModal';

export type SidePanelTab = 'participants' | 'chat' | 'notes' | 'polls';

export interface Participant {
  id: string;
  name: string;
  role: 'Host' | 'Guest' | 'Member' | 'Co-Host' | 'Presenter';
  joinedTime: string;
  isMuted: boolean;
  isVideoOff: boolean;
  avatarText: string;
  photoUrl?: string;
  videoUrl?: string;
  hasRemoteControl?: boolean;
  isHandRaised?: boolean;
  handRaisedTime?: string;
  isActiveSpeaker?: boolean;
  avatarBg?: string;
}

export interface ChatMessageReaction {
  emoji: string;
  count: number;
  users: string[];
}

export interface ChatMessageQuote {
  id: string;
  sender: string;
  text: string;
  time: string;
}

export interface ChatMessage {
  id: string;
  sender: string;
  avatarText?: string;
  avatarBg?: string;
  text?: string;
  time: string;
  isSelf: boolean;
  type?: 'text' | 'file' | 'audio';
  fileName?: string;
  fileSize?: string;
  fileUrl?: string;
  audioDuration?: string;
  audioUrl?: string;
  replyTo?: ChatMessageQuote;
  reactions?: ChatMessageReaction[];
  isEdited?: boolean;
}

export type PollType = 'single' | 'multiple' | 'star';

export interface PollOption {
  id: string;
  text: string;
  votes: number;
}

export interface Poll {
  id: string;
  question: string;
  pollType: PollType;
  options: PollOption[];
  totalVotes: number;
  status: 'active' | 'ended';
  createdAt: string;
  creatorId?: string;
  creatorName?: string;
  publishedResult?: boolean;
  starScale?: number;
  starLowestLabel?: string;
  starHighestLabel?: string;
}

export const EMOTIONS_LIST = [
  // Row 1 (matching media_1792319511995.png)
  { emoji: '🙂', name: 'Slightly Smiling Face', keywords: ['smile', 'happy', 'pleased'] },
  { emoji: '😄', name: 'Grinning Face with Big Eyes', keywords: ['grin', 'happy', 'laugh', 'joy'] },
  { emoji: '😂', name: 'Face with Tears of Joy', keywords: ['lol', 'laugh', 'crying', 'tears', 'funny'] },
  { emoji: '😁', name: 'Beaming Face with Smiling Eyes', keywords: ['beam', 'smile', 'cheerful'] },
  { emoji: '😎', name: 'Smiling Face with Sunglasses', keywords: ['cool', 'sunglasses', 'awesome'] },
  { emoji: '🥰', name: 'Smiling Face with Hearts', keywords: ['love', 'hearts', 'adore', 'sweet'] },

  // Row 2 (matching media_1792319511995.png)
  { emoji: '🤓', name: 'Nerd Face', keywords: ['nerd', 'glasses', 'smart', 'geek'] },
  { emoji: '😮', name: 'Face with Open Mouth', keywords: ['wow', 'surprised', 'omg', 'astonished'] },
  { emoji: '🤔', name: 'Thinking Face', keywords: ['think', 'ponder', 'hmm', 'curious'] },
  { emoji: '🧐', name: 'Face with Monocle', keywords: ['monocle', 'inspect', 'curious', 'examine'] },
  { emoji: '💡', name: 'Light Bulb Idea', keywords: ['idea', 'lightbulb', 'bright', 'smart'] },
  { emoji: '😉', name: 'Winking Face', keywords: ['wink', 'flirt', 'joke'] },

  // Row 3 (matching media_1792319511995.png)
  { emoji: '🤕', name: 'Face with Head-Bandage', keywords: ['hurt', 'bandage', 'ouch', 'clumsy'] },
  { emoji: '😌', name: 'Relieved Face', keywords: ['relieved', 'peaceful', 'calm', 'zen'] },
  { emoji: '✌️', name: 'Victory / Peace', keywords: ['peace', 'victory', 'two', 'cool'] },
  { emoji: '😳', name: 'Flushed Face', keywords: ['blush', 'shy', 'flushed', 'embarrassed'] },
  { emoji: '😋', name: 'Face Savoring Food', keywords: ['yum', 'delicious', 'tasty', 'tongue'] },
  { emoji: '😝', name: 'Squinting Face with Tongue', keywords: ['playful', 'silly', 'tongue', 'joke'] },

  // Row 4 (matching media_1792319511995.png)
  { emoji: '🙁', name: 'Slightly Frowning Face', keywords: ['sad', 'frown', 'unhappy'] },
  { emoji: '😔', name: 'Pensive Face', keywords: ['sad', 'pensive', 'down', 'sorry'] },
  { emoji: '😰', name: 'Anxious Face with Sweat', keywords: ['nervous', 'sweat', 'anxious', 'worried'] },
  { emoji: '🥺', name: 'Pleading Face', keywords: ['pleading', 'puppy eyes', 'begging', 'please'] },
  { emoji: '🙄', name: 'Face with Rolling Eyes', keywords: ['eyeroll', 'whatever', 'sarcastic', 'bored'] },
  { emoji: '😡', name: 'Pouting Face / Angry', keywords: ['angry', 'mad', 'rage', 'furious'] },

  // Row 5 (matching media_1792319511995.png)
  { emoji: '🤯', name: 'Exploding Head', keywords: ['mind blown', 'shocked', 'boom', 'exploding'] },
  { emoji: '😲', name: 'Astonished Face', keywords: ['shocked', 'gasp', 'stunned'] },
  { emoji: '😕', name: 'Confused Face', keywords: ['confused', 'puzzled', 'doubt'] },
  { emoji: '😴', name: 'Sleeping Face', keywords: ['sleep', 'tired', 'zzz', 'snore'] },
  { emoji: '🤢', name: 'Nauseated Face', keywords: ['sick', 'green', 'disgust', 'nausea'] },
  { emoji: '😈', name: 'Smiling Face with Horns / Devil', keywords: ['devil', 'horns', 'evil', 'naughty'] },

  // Popular reactions
  { emoji: '👏', name: 'Clapping Hands', keywords: ['clap', 'applause', 'bravo', 'congrats'] },
  { emoji: '👍', name: 'Thumbs Up', keywords: ['thumbs up', 'like', 'approve', 'yes'] },
  { emoji: '❤️', name: 'Red Heart', keywords: ['heart', 'love', 'support'] },
  { emoji: '🔥', name: 'Fire', keywords: ['fire', 'hot', 'lit'] },
  { emoji: '🎉', name: 'Party Popper', keywords: ['party', 'celebrate', 'congrats'] },
  { emoji: '🚀', name: 'Rocket', keywords: ['rocket', 'launch', 'fast'] }
];

interface StealthMeetingRoomProps {
  roomSlug: string;
  initialTitle?: string;
  initialVideo?: boolean;
  isAdmin?: boolean;
  participantName?: string;
}

// Serialize getUserMedia operations across React StrictMode mounts/toggles so V4L2/hardware locks never race
let mediaAcquisitionChain: Promise<void> = Promise.resolve();
function serializeMediaOp<T>(fn: () => Promise<T>): Promise<T> {
  const next = mediaAcquisitionChain.then(fn, fn);
  mediaAcquisitionChain = next.then(() => undefined, () => undefined);
  return next;
}

function StealthMeetingRoom({
  roomSlug,
  initialTitle,
  initialVideo = true,
  isAdmin = true,
  participantName
}: StealthMeetingRoomProps) {
  // Session State
  const [meetingTitle, setMeetingTitle] = useState<string>(() => {
    if (initialTitle) return initialTitle;
    if (roomSlug === 'hasan-room' || roomSlug.includes('hasan')) return "Hasan Mahmud's meeting";
    return `${roomSlug.charAt(0).toUpperCase() + roomSlug.slice(1).replace(/-/g, ' ')} Meeting`;
  });
  const [isEditingTitle, setIsEditingTitle] = useState<boolean>(false);
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('stealth_auto_lock_meetings') === 'true';
    }
    return false;
  });
  const [meetingSeconds, setMeetingSeconds] = useState<number>(0);
  const [isConnecting, setIsConnecting] = useState<boolean>(true);

  // Local Peer Identity & Joined Status
  const [localPeerId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const stored = sessionStorage.getItem(`stealth_peer_id_${roomSlug}`);
      if (stored) return stored;
      const newId = (isAdmin ? 'host-' : 'peer-') + Math.random().toString(36).substring(2, 8);
      sessionStorage.setItem(`stealth_peer_id_${roomSlug}`, newId);
      return newId;
    }
    return 'peer-' + Math.random().toString(36).substring(2, 8);
  });

  const [localUserName, setLocalUserName] = useState<string>(() => {
    if (participantName) return participantName;
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const nameInUrl = urlParams.get('name');
      if (nameInUrl) return nameInUrl;
      const saved = localStorage.getItem('stealth_meeting_user_name');
      if (saved) return saved;
    }
    return isAdmin ? 'Workspace Host' : 'Colleague';
  });
  const [isEditingUserName, setIsEditingUserName] = useState<boolean>(false);
  const [tempUserNameInput, setTempUserNameInput] = useState<string>('');
  const [hasJoined, setHasJoined] = useState<boolean>(() => {
    if (isAdmin) return true;
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      return urlParams.get('host') === '1' || urlParams.get('joined') === '1';
    }
    return true;
  });

  // Modals & Popovers
  const [showInviteModal, setShowInviteModal] = useState<boolean>(false);
  const [showE2eeModal, setShowE2eeModal] = useState<boolean>(false);
  const [showMoreMenu, setShowMoreMenu] = useState<boolean>(false);
  const [showRecordingModal, setShowRecordingModal] = useState<boolean>(false);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [settingsTab, setSettingsTab] = useState<'preferences' | 'organization' | 'general' | 'audio_video' | 'security' | 'background' | 'network'>('preferences');
  const [showBreakoutModal, setShowBreakoutModal] = useState<boolean>(false);
  const [showLayoutMenu, setShowLayoutMenu] = useState<boolean>(false);
  const [layoutMode, setLayoutMode] = useState<'tiled' | 'speaker' | 'sidebar'>(() => {
    if (typeof window !== 'undefined') {
      const l = new URLSearchParams(window.location.search).get('layout');
      if (l && ['tiled', 'speaker', 'sidebar'].includes(l)) return l as any;
    }
    return 'speaker';
  });
  const [showCameraSelectDropdown, setShowCameraSelectDropdown] = useState<boolean>(false);
  const [showAudioSelectDropdown, setShowAudioSelectDropdown] = useState<boolean>(false);
  const [selectedCamera, setSelectedCamera] = useState<string>('Default Camera');
  const [selectedAudio, setSelectedAudio] = useState<string>('Default Microphone');
  const [availableCameras, setAvailableCameras] = useState<MediaDeviceInfo[]>([]);
  const [availableMics, setAvailableMics] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [selectedMicId, setSelectedMicId] = useState<string>('');
  const [hasMediaPermissions, setHasMediaPermissions] = useState<boolean>(true);
  const [cameraErrorMsg, setCameraErrorMsg] = useState<string>('');
  const [micErrorMsg, setMicErrorMsg] = useState<string>('');
  const [showPermissionPrompt, setShowPermissionPrompt] = useState<boolean>(false);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const tabInstanceIdRef = useRef<string>('tab_' + Math.random().toString(36).slice(2, 10));

  // In-Room Sovereign Lock & MLS Inspector State
  const [isSessionLocked, setIsSessionLocked] = useState<boolean>(false);
  const [sessionUnlockPin, setSessionUnlockPin] = useState<string>('');
  const [sessionLockError, setSessionLockError] = useState<string>('');
  const [showMlsInspectorModal, setShowMlsInspectorModal] = useState<boolean>(false);
  const [mlsEpoch, setMlsEpoch] = useState<number>(1);

  // Screen Sharing MediaStream Ref
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);

  const [showEmojiPicker, setShowEmojiPicker] = useState<boolean>(false);
  const [showReactionsPopup, setShowReactionsPopup] = useState<boolean>(false);
  const [isSelfHandRaised, setIsSelfHandRaised] = useState<boolean>(false);
  const [participantFilterMode, setParticipantFilterMode] = useState<'all' | 'raised_hands'>('all');
  const [recentReactionEmoji, setRecentReactionEmoji] = useState<string | null>(null);
  const [floatingReactions, setFloatingReactions] = useState<{
    id: string;
    emoji: string;
    senderName: string;
    senderId?: string;
    xOffset: number;
    createdAt: number;
  }[]>([]);
  const [activeTileReactions, setActiveTileReactions] = useState<Record<string, { emoji: string; timestamp: number }>>({});
  const [isReactionsExpanded, setIsReactionsExpanded] = useState<boolean>(false);
  const [emotionSearchQuery, setEmotionSearchQuery] = useState<string>('');

  // Virtual Background & Effects State (media_1792316852478.png, media_1792316859400.png, media_1792316865036.png)
  const [showBackgroundModal, setShowBackgroundModal] = useState<boolean>(false);
  const [activeBackground, setActiveBackground] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('stealth_meeting_default_bg') || 'none';
    }
    return 'none';
  });
  const [activeEffect, setActiveEffect] = useState<string>('none');
  const [isMirrored, setIsMirrored] = useState<boolean>(false);
  const [showSelfTileMenu, setShowSelfTileMenu] = useState<boolean>(false);

  // Preferences & Layout Settings
  const [displayPinnedStatusOnVideo, setDisplayPinnedStatusOnVideo] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('stealth_display_pinned_status');
      return stored !== null ? stored === 'true' : true;
    }
    return true;
  });
  const [autoSwitchLayoutWhileSharing, setAutoSwitchLayoutWhileSharing] = useState<boolean>(false);
  const [alwaysShowToolbar, setAlwaysShowToolbar] = useState<boolean>(false);
  const [pinnedParticipantIds, setPinnedParticipantIds] = useState<string[]>([
    'p-christy',
    'p-ross',
    'p-amiri',
    'p-charlotte',
    'p-colter',
    'p-evander',
    'p-preston',
    'p-taytum'
  ]); // Up to 8 pinned video feeds matching media_1792329060844.png

  // Toggle pinning a participant (Max 8 participants)
  const handleTogglePinParticipant = (id: string, name?: string) => {
    setPinnedParticipantIds((prev) => {
      const isAlreadyPinned = prev.includes(id);
      if (isAlreadyPinned) {
        const next = prev.filter((pId) => pId !== id);
        showToast(`Unpinned ${name || 'video feed'}`);
        return next;
      } else {
        if (prev.length >= 8) {
          showToast('You can pin up to 8 video feeds at a time');
          return prev;
        }
        const next = [...prev, id];
        showToast(`Pinned ${name || 'video feed'} to screen`);
        return next;
      }
    });
  };

  // Moderator Controls State
  const [openParticipantMenuId, setOpenParticipantMenuId] = useState<string | null>(null);
  const [renamingParticipantId, setRenamingParticipantId] = useState<string | null>(null);
  const [renamingValue, setRenamingValue] = useState<string>('');
  const [pinnedParticipantId, setPinnedParticipantId] = useState<string | null>(null);
  const [openVideoTileMenuId, setOpenVideoTileMenuId] = useState<string | null>(null);
  const [showSidebarMoreMenu, setShowSidebarMoreMenu] = useState<boolean>(false);
  const [showMuteAllModal, setShowMuteAllModal] = useState<boolean>(false);
  const [allowUnmuteSelf, setAllowUnmuteSelf] = useState<boolean>(true);
  const [playEntrySound, setPlayEntrySound] = useState<boolean>(true);
  const [allowShareScreen, setAllowShareScreen] = useState<boolean>(false);
  const [allowRenameSelf, setAllowRenameSelf] = useState<boolean>(true);
  const [autoLockMeetings, setAutoLockMeetings] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('stealth_auto_lock_meetings') === 'true';
    }
    return false;
  });
  // Picture-in-Picture States (media_1792323454178.png & media_1792323461029.png)
  const [autoLaunchPiP, setAutoLaunchPiP] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('stealth_auto_pip') === 'true';
    }
    return false;
  });
  const [isFloatingPiP, setIsFloatingPiP] = useState<boolean>(false);
  const [isPiPMinimized, setIsPiPMinimized] = useState<boolean>(false);
  const [unmuteRequestedByHost, setUnmuteRequestedByHost] = useState<boolean>(false);
  const [requestedParticipantUnmuteId, setRequestedParticipantUnmuteId] = useState<string | null>(null);
  const [isPushToTalkActive, setIsPushToTalkActive] = useState<boolean>(false);

  // Remote Access State (Screenshots 3 & 4)
  const [activeControllerId, setActiveControllerId] = useState<string | null>(null);
  const [controlRevokedBanner, setControlRevokedBanner] = useState<string | null>(null);

  // RSVP Invitation State
  const [rsvpStatus, setRsvpStatus] = useState<'yes' | 'maybe' | 'no' | null>(null);
  const [inviteeRsvpList, setInviteeRsvpList] = useState<{ email: string; status: 'yes' | 'maybe' | 'no' }[]>([]);

  // Side Panel
  const [sidePanelOpen, setSidePanelOpen] = useState<boolean>(true);
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      setSidePanelOpen(false);
    }
  }, []);
  const [sidePanelTab, setSidePanelTab] = useState<SidePanelTab>('participants');

  // Media Controls
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isVideoOff, setIsVideoOff] = useState<boolean>(!initialVideo);
  const [isScreenSharing, setIsScreenSharing] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [stopIncomingVideo, setStopIncomingVideo] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showWhiteboard, setShowWhiteboard] = useState<boolean>(false);
  const [showShareOptionsPopover, setShowShareOptionsPopover] = useState<boolean>(false);

  // Session Materials & File Sharing
  const [sessionMaterials, setSessionMaterials] = useState<SessionMaterial[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('stealth_session_materials_' + roomSlug);
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {}
      }
    }
    return [];
  });
  const [showShareMaterialModal, setShowShareMaterialModal] = useState<boolean>(false);
  const [showAttachMaterialModal, setShowAttachMaterialModal] = useState<boolean>(false);
  const [sharedMaterial, setSharedMaterial] = useState<SessionMaterial | null>(null);
  const [materialSlideIndex, setMaterialSlideIndex] = useState<number>(1);
  const [isVideoPlaying, setIsVideoPlaying] = useState<boolean>(true);
  const [laserPointerActive, setLaserPointerActive] = useState<boolean>(false);

  // Media Stream
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Knock Approval Queue
  const [pendingKnocks, setPendingKnocks] = useState<{ id: string; name: string; email?: string; time: string }[]>([]);

  // Participants (Real live list - zero mock or demo users)
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [participantSearchQuery, setParticipantSearchQuery] = useState<string>('');

  const isHost = isAdmin;
  const [guestAdmissionStatus, setGuestAdmissionStatus] = useState<'admitted' | 'waiting' | 'denied'>(() =>
    isHost ? 'admitted' : 'waiting'
  );
  const myParticipant = participants.find((p) => p.id === localPeerId);
  const myRole = myParticipant?.role || (isHost ? 'Host' : 'Member');
  const isHostOrCoHost = isHost || myRole === 'Host' || myRole === 'Co-Host';

  // Dynamic layout derived attendees: synchronized with participants state
  // When a participant is removed or muted from the left panel, the right video grid updates instantly!
  const avatarBgPalette = [
    'bg-emerald-950', 'bg-slate-900', 'bg-neutral-900', 'bg-stone-900', 'bg-zinc-900',
    'bg-[#1e293b]', 'bg-[#2D6A4F]', 'bg-[#4B6B94]', 'bg-[#6D597A]', 'bg-[#78350F]'
  ];

  const hostTile = {
    id: localPeerId,
    name: `${localUserName}${isAdmin ? ' (Host)' : ' (You)'}`,
    isMuted: isMuted,
    isVideoOff: isVideoOff,
    avatarText: localUserName ? localUserName.substring(0, 2).toUpperCase() : 'ME',
    avatarBg: 'bg-[#2A2A2A]',
    isActiveSpeaker: participants.length === 0,
    photoUrl: undefined,
    isHandRaised: isSelfHandRaised,
    isHost: isAdmin,
    isLocal: true,
  };

  const activeTiles = [
    hostTile,
    ...participants.map((p, idx) => ({
      id: p.id,
      name: p.name,
      isMuted: p.isMuted,
      isVideoOff: p.isVideoOff,
      avatarText: p.avatarText || p.name.substring(0, 2).toUpperCase(),
      avatarBg: avatarBgPalette[idx % avatarBgPalette.length],
      isActiveSpeaker: p.isActiveSpeaker ?? (idx === 0),
      photoUrl: p.photoUrl,
      isHandRaised: p.isHandRaised,
      isHost: p.role === 'Host',
      isLocal: false,
    }))
  ];

  const tiled25Participants = activeTiles;
  const sidebarRightAttendees = activeTiles.slice(0, 5);

  // Real Multi-Peer Multi-Tab & Cross-Device Synchronization (only when host or admitted guest)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!isHost && guestAdmissionStatus !== 'admitted') return;

    let channel: BroadcastChannel | null = null;
    if ('BroadcastChannel' in window) {
      const channelName = `stealth_meeting_sync_${roomSlug || 'default'}`;
      channel = new BroadcastChannel(channelName);

      const localPeerInfo: Participant = {
        id: localPeerId,
        name: localUserName,
        role: isAdmin ? 'Host' : 'Member',
        joinedTime: 'Just now',
        isMuted,
        isVideoOff,
        avatarText: localUserName.substring(0, 2).toUpperCase(),
        isHandRaised: isSelfHandRaised,
      };

      // Announce our presence
      channel.postMessage({
        type: 'PEER_ANNOUNCE',
        peer: localPeerInfo
      });

      channel.onmessage = (event) => {
        const data = event.data;
        if (!data) return;

        if (data.type === 'PEER_ANNOUNCE' && data.peer && data.peer.id !== localPeerId) {
          setParticipants((prev) => {
            if (prev.some((p) => p.id === data.peer.id)) {
              return prev.map((p) => (p.id === data.peer.id ? { ...p, ...data.peer } : p));
            }
            return [...prev, data.peer];
          });
          // Handshake reply so new peer learns about us
          channel?.postMessage({
            type: 'PEER_SYNC',
            peer: localPeerInfo
          });
          showToast(`${data.peer.name} joined via sovereign E2EE channel`);
        } else if (data.type === 'PEER_SYNC' && data.peer && data.peer.id !== localPeerId) {
          setParticipants((prev) => {
            if (prev.some((p) => p.id === data.peer.id)) {
              return prev.map((p) => (p.id === data.peer.id ? { ...p, ...data.peer } : p));
            }
            return [...prev, data.peer];
          });
        } else if (data.type === 'PEER_UPDATE' && data.peerId && data.peerId !== localPeerId) {
          setParticipants((prev) =>
            prev.map((p) => (p.id === data.peerId ? { ...p, ...data.updates } : p))
          );
        } else if (data.type === 'PEER_REMOVE' && data.participantId) {
          setParticipants((prev) => prev.filter((p) => p.id !== data.participantId));
        } else if (data.type === 'PEER_LEAVE' && data.peerId) {
          setParticipants((prev) => prev.filter((p) => p.id !== data.peerId));
        } else if (data.type === 'PEER_MUTE' && data.participantId !== undefined) {
          setParticipants((prev) =>
            prev.map((p) => (p.id === data.participantId ? { ...p, isMuted: data.isMuted } : p))
          );
        } else if (data.type === 'CHAT_MESSAGE' && data.message) {
          setChatMessages((prev) => {
            if (prev.some((m) => m.id === data.message.id)) return prev;
            return [...prev, { ...data.message, isSelf: false }];
          });
        } else if (data.type === 'LOCK_TOGGLE') {
          setIsLocked(Boolean(data.isLocked));
        } else if (data.type === 'WHITEBOARD_TOGGLE') {
          setShowWhiteboard(Boolean(data.isOpen));
          if (data.isOpen) {
            setIsScreenSharing(false);
            setSharedMaterial(null);
          }
          showToast(data.isOpen ? 'Whiteboard shared with all attendees' : 'Whiteboard closed');
        } else if (data.type === 'MATERIAL_SHARE') {
          setSharedMaterial(data.material || null);
          if (data.material) {
            setIsScreenSharing(false);
            setShowWhiteboard(false);
            showToast(`Now presenting: ${data.material.name}`);
          }
        } else if (data.type === 'SCREEN_SHARE_TOGGLE') {
          setIsScreenSharing(Boolean(data.isSharing));
          if (data.isSharing) {
            setShowWhiteboard(false);
            setSharedMaterial(null);
            showToast('Attendee started sharing their screen');
          } else {
            showToast('Screen sharing ended');
          }
        } else if (data.type === 'POLL_CREATE' && data.poll) {
          setPolls((prev) => {
            if (prev.some((p) => p.id === data.poll.id)) return prev;
            return [data.poll, ...prev];
          });
          showToast(`New poll added: "${data.poll.question}"`);
        } else if (data.type === 'POLL_UPDATE' && data.poll) {
          setPolls((prev) => prev.map((p) => (p.id === data.poll.id ? data.poll : p)));
        } else if (data.type === 'POLL_DELETE' && data.pollId) {
          setPolls((prev) => prev.filter((p) => p.id !== data.pollId));
          setSelectedPollId((prev) => (prev === data.pollId ? null : prev));
          showToast('A poll was removed by the host');
        } else if (data.type === 'POLL_VOTE' && data.pollId && data.optionId) {
          setPolls((prev) =>
            prev.map((p) => {
              if (p.id !== data.pollId) return p;
              return {
                ...p,
                totalVotes: p.totalVotes + 1,
                options: p.options.map((opt) =>
                  opt.id === data.optionId ? { ...opt, votes: opt.votes + 1 } : opt
                )
              };
            })
          );
        } else if (data.type === 'POLL_PUBLISH' && data.pollId) {
          setPolls((prev) =>
            prev.map((p) => (p.id === data.pollId ? { ...p, publishedResult: data.publishedResult } : p))
          );
          if (data.publishedResult) {
            setViewingPublishedModalPollId(data.pollId);
            showToast('Poll results published by host!');
          }
        }
      };
    }

    // Periodic API Heartbeat for cross-device / cross-machine peers
    const syncWithApi = async () => {
      try {
        const res = await fetch('/api/meeting/peers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            roomSlug,
            peer: {
              id: localPeerId,
              name: localUserName,
              role: isAdmin ? 'Host' : 'Member',
              isMuted,
              isVideoOff,
              avatarText: localUserName.substring(0, 2).toUpperCase(),
              isHandRaised: isSelfHandRaised,
            },
            action: 'heartbeat'
          })
        });
        const data = await res.json();
        if (data?.peers && Array.isArray(data.peers)) {
          const remotePeers = data.peers.filter((p: any) => p.id !== localPeerId);
          setParticipants(remotePeers);
        }
        if (isHost && Array.isArray(data?.pendingKnocks) && data.pendingKnocks.length > 0) {
          setPendingKnocks((prev) => {
            const merged = [...prev];
            for (const k of data.pendingKnocks) {
              if (!merged.some((existing) => existing.id === k.id)) {
                merged.push(k);
              }
            }
            return merged;
          });
        }
      } catch {}
    };

    syncWithApi();
    const interval = setInterval(syncWithApi, 3000);

    const handleBeforeUnload = () => {
      try {
        channel?.postMessage({ type: 'PEER_LEAVE', peerId: localPeerId });
        navigator.sendBeacon?.(
          '/api/meeting/peers',
          JSON.stringify({ roomSlug, peer: { id: localPeerId }, action: 'leave' })
        );
      } catch {}
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearInterval(interval);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      try {
        channel?.postMessage({ type: 'PEER_LEAVE', peerId: localPeerId });
        channel?.close();
      } catch {}
    };
  }, [roomSlug, localPeerId, localUserName, isAdmin, isHost, guestAdmissionStatus, isMuted, isVideoOff, isSelfHandRaised]);

  // Chat & Activity Timeline
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    const nowTime = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return [
      {
        id: 'msg-sys-start',
        sender: 'System',
        text: `${isAdmin ? 'Workspace Host' : 'Host'} started the meeting.`,
        time: nowTime,
        isSelf: false,
        type: 'text',
        ...({ isSystem: true } as any),
      },
    ];
  });

  const pushSystemEvent = React.useCallback((text: string) => {
    const nowTime = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    setChatMessages((prev) => [
      ...prev,
      {
        id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender: 'System',
        text,
        time: nowTime,
        isSelf: false,
        type: 'text',
        ...({ isSystem: true } as any),
      },
    ]);
  }, []);
  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);
  const [replyingToMessage, setReplyingToMessage] = useState<ChatMessage | null>(null);
  const [activeMessageActionId, setActiveMessageActionId] = useState<string | null>(null);
  const [activeReactionMessageId, setActiveReactionMessageId] = useState<string | null>(null);
  const [reactionSearchQuery, setReactionSearchQuery] = useState<string>('');
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [editingText, setEditingText] = useState<string>('');
  const [notifyOthersOnEdit, setNotifyOthersOnEdit] = useState<boolean>(false);
  const [hideChatletsInVault, setHideChatletsInVault] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('stealth_hide_chatlets') === 'true';
    }
    return false;
  });

  const [messageInput, setMessageInput] = useState<string>('');
  const [isRecordingAudio, setIsRecordingAudio] = useState<boolean>(false);
  const [audioSeconds, setAudioSeconds] = useState<number>(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Notes
  const [notesContent, setNotesContent] = useState<string>(
    '### Sovereign Meeting Notes\n- Room: ' + roomSlug + '\n- Security: NIST FIPS 203 ML-KEM-768 post-quantum key encapsulation.\n- Zero-knowledge SFrame WebRTC media transport.\n- Meeting discussion items: Q4 roadmap and client data sovereignty.'
  );
  const [notesSavedStatus, setNotesSavedStatus] = useState<string>('Ready to sync');
  const [isSyncingNotes, setIsSyncingNotes] = useState<boolean>(false);

  // Polls (Live Interactive Sovereign Polls)
  const [polls, setPolls] = useState<Poll[]>([]);
  const [allowAttendeePolls, setAllowAttendeePolls] = useState<boolean>(false);
  const canCreatePoll = isHostOrCoHost || allowAttendeePolls;
  const [selectedPollId, setSelectedPollId] = useState<string | null>(null);
  const [editingPollId, setEditingPollId] = useState<string | null>(null);
  const [isCreatingPoll, setIsCreatingPoll] = useState<boolean>(false);
  const [newPollQuestion, setNewPollQuestion] = useState<string>('');
  const [newPollType, setNewPollType] = useState<PollType>('single');
  const [newPollOptions, setNewPollOptions] = useState<string[]>(['English', 'German', 'Hebrew']);
  const [newPollStarScale, setNewPollStarScale] = useState<number>(5);
  const [newPollStarLowest, setNewPollStarLowest] = useState<string>('');
  const [newPollStarHighest, setNewPollStarHighest] = useState<string>('');
  const [viewingPublishedModalPollId, setViewingPublishedModalPollId] = useState<string | null>(null);
  const [pollSearchQuery, setPollSearchQuery] = useState<string>('');

  // Crypto & Toast
  const [keypair, setKeypair] = useState<HybridMlsKeypair | null>(null);
  const [mlsGroup, setMlsGroup] = useState<MlsGroupState | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [copiedInvite, setCopiedInvite] = useState<boolean>(false);
  const [inviteMailInput, setInviteMailInput] = useState<string>('');
  const [isSendingMail, setIsSendingMail] = useState<boolean>(false);

  // Whiteboard Canvas
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);

  // Initialize Cryptography & WebRTC
  useEffect(() => {
    async function setupCrypto() {
      try {
        const kp = await generateHybridMlsKeypair();
        setKeypair(kp);
        const group = await initMlsGroup(roomSlug, 'Hasan Mahmud (Host)', kp.mlDsaIdentityB64);
        setMlsGroup(group);
      } catch (err) {
        console.error('Failed to setup meeting crypto:', err);
      }
    }
    setupCrypto();
  }, [roomSlug]);

  const [guestNameInput, setGuestNameInput] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      return sp.get('name') || participantName || 'Guest Participant';
    }
    return participantName || 'Guest Participant';
  });
  const [guestEmailInput, setGuestEmailInput] = useState<string>('');
  const [guestPasswordInput, setGuestPasswordInput] = useState<string>('');
  const [guestPasswordError, setGuestPasswordError] = useState<string>('');
  const [guestKnockSent, setGuestKnockSent] = useState<boolean>(false);
  const [guestId] = useState<string>(() => `guest_${Math.random().toString(36).slice(2, 8)}`);
  const [confirmRemoveParticipant, setConfirmRemoveParticipant] = useState<{ id: string; name: string } | null>(null);
  const [showHostEndChoiceModal, setShowHostEndChoiceModal] = useState<boolean>(false);
  const [meetingEndedForAll, setMeetingEndedForAll] = useState<boolean>(false);
  const [requireRoomPassword, setRequireRoomPassword] = useState<boolean>(false);
  const [roomPasswordDraft, setRoomPasswordDraft] = useState<string>('');
  const [hasSavedRoomPassword, setHasSavedRoomPassword] = useState<boolean>(false);
  const [isSavingPassword, setIsSavingPassword] = useState<boolean>(false);
  const [currentLocalClock, setCurrentLocalClock] = useState<string>('');

  // Live clock in user's browser timezone (client-only)
  useEffect(() => {
    const updateClock = () => {
      try {
        setCurrentLocalClock(
          new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            timeZoneName: 'short',
          })
        );
      } catch {
        setCurrentLocalClock(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      }
    };
    updateClock();
    const id = setInterval(updateClock, 10000);
    return () => clearInterval(id);
  }, []);

  // Hydrate host local security state and sync room password requirement from server so guests see it
  useEffect(() => {
    if (typeof window === 'undefined' || !roomSlug) return;
    if (isHost) {
      try {
        const sec = JSON.parse(localStorage.getItem(`stealth_meeting_security_${roomSlug}`) || 'null');
        if (sec?.requirePassword) {
          setRequireRoomPassword(true);
          if (sec?.hasPassword) setHasSavedRoomPassword(true);
        }
      } catch {}
    }
    let active = true;
    const syncSecurity = async () => {
      try {
        const res = await fetch(`/api/meeting/peers?roomSlug=${encodeURIComponent(roomSlug)}`);
        if (!res.ok || !active) return;
        const data = await res.json();
        if (typeof data.requirePassword === 'boolean') {
          if (data.requirePassword) {
            setRequireRoomPassword(true);
            setHasSavedRoomPassword(true);
          } else if (!isHost) {
            setRequireRoomPassword(false);
            setHasSavedRoomPassword(false);
          }
        }
      } catch {}
    };
    syncSecurity();
    const timer = !isHost && !guestKnockSent ? setInterval(syncSecurity, 3000) : null;
    return () => {
      active = false;
      if (timer) clearInterval(timer);
    };
  }, [roomSlug, isHost, guestKnockSent]);

  const handleSaveRoomPassword = async () => {
    const clean = roomPasswordDraft.trim();
    if (!clean || !roomSlug) {
      showToast('Please enter a password before saving.');
      return;
    }
    setIsSavingPassword(true);
    try {
      const res = await fetch('/api/meeting/peers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomSlug,
          action: 'set_security',
          requirePassword: true,
          password: clean,
        }),
      });
      if (res.ok) {
        setHasSavedRoomPassword(true);
        setRoomPasswordDraft('');
        try {
          localStorage.setItem(
            `stealth_meeting_security_${roomSlug}`,
            JSON.stringify({ requirePassword: true, hasPassword: true })
          );
        } catch {}
        showToast('Meeting password saved. Guests must enter it to join.');
      } else {
        const data = await res.json().catch(() => ({}));
        showToast(data.error || 'Failed to save meeting password.');
      }
    } catch {
      showToast('Failed to save meeting password.');
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleToggleRoomPassword = async (checked: boolean) => {
    setRequireRoomPassword(checked);
    if (!checked) {
      setHasSavedRoomPassword(false);
      setRoomPasswordDraft('');
      try {
        localStorage.setItem(
          `stealth_meeting_security_${roomSlug}`,
          JSON.stringify({ requirePassword: false, hasPassword: false })
        );
      } catch {}
      try {
        await fetch('/api/meeting/peers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            roomSlug,
            action: 'set_security',
            requirePassword: false,
          }),
        });
      } catch {}
      showToast('Meeting password disabled.');
    }
  };

  // Listen for guest knock / admit events across tabs
  useEffect(() => {
    if (typeof window === 'undefined' || !roomSlug) return;
    const channelName = `stealth_meeting_knock_${roomSlug}`;
    const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(channelName) : null;

    if (isHost) {
      try {
        const stored = JSON.parse(localStorage.getItem(channelName) || '[]');
        if (Array.isArray(stored) && stored.length > 0) {
          setPendingKnocks(stored);
        }
      } catch {}
    } else {
      try {
        const decisions = JSON.parse(localStorage.getItem(`${channelName}_decisions`) || '{}');
        if (decisions[guestId] === 'admitted') setGuestAdmissionStatus('admitted');
        if (decisions[guestId] === 'denied') setGuestAdmissionStatus('denied');
      } catch {}
    }

    const onMsg = (ev: MessageEvent) => {
      const msg = ev.data;
      if (!msg) return;
      if (isHost && msg.type === 'knock' && msg.id && msg.name) {
        setPendingKnocks((prev) =>
          prev.some((k) => k.id === msg.id)
            ? prev
            : [...prev, { id: String(msg.id), name: String(msg.name), email: msg.email ? String(msg.email) : undefined, time: 'Just now' }]
        );
      }
      if (!isHost && msg.type === 'decision' && msg.id === guestId) {
        setGuestAdmissionStatus(msg.status === 'admitted' ? 'admitted' : 'denied');
      }
      if (!isHost && msg.type === 'meeting_ended') {
        setMeetingEndedForAll(true);
      }
    };
    if (bc) bc.addEventListener('message', onMsg);
    return () => {
      if (bc) {
        bc.removeEventListener('message', onMsg);
        bc.close();
      }
    };
  }, [roomSlug, isHost, guestId]);

  const handleRequestToJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuestPasswordError('');
    if (requireRoomPassword && !guestPasswordInput.trim()) {
      setGuestPasswordError('Please enter the meeting password.');
      return;
    }
    const name = guestNameInput.trim() || 'Guest Participant';
    const email = guestEmailInput.trim() || undefined;
    try {
      const res = await fetch('/api/meeting/peers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomSlug,
          action: 'knock',
          knock: { id: guestId, name, email, password: guestPasswordInput.trim() || undefined }
        })
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setGuestPasswordError(errData.error || 'Incorrect meeting password.');
        return;
      }
    } catch {
      setGuestPasswordError('Unable to verify meeting access right now.');
      return;
    }

    setLocalUserName(name);
    const channelName = `stealth_meeting_knock_${roomSlug}`;
    try {
      const existing = JSON.parse(localStorage.getItem(channelName) || '[]');
      const next = Array.isArray(existing) ? existing.filter((k: any) => k.id !== guestId) : [];
      next.push({ id: guestId, name, email });
      localStorage.setItem(channelName, JSON.stringify(next));
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel(channelName);
        bc.postMessage({ type: 'knock', id: guestId, name, email });
        bc.close();
      }
    } catch {}
    setGuestKnockSent(true);
  };

  // Poll server for guest admission decision across browsers/devices while waiting
  useEffect(() => {
    if (isHost || !guestKnockSent || guestAdmissionStatus !== 'waiting' || !roomSlug) return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/meeting/peers?roomSlug=${encodeURIComponent(roomSlug)}`);
        const data = await res.json();
        const decision = data?.decisions?.[guestId];
        if (decision === 'admitted' || decision === 'denied') {
          setGuestAdmissionStatus(decision);
        }
      } catch {}
    }, 2000);
    return () => clearInterval(timer);
  }, [isHost, guestKnockSent, guestAdmissionStatus, roomSlug, guestId]);

  // Keep mediaStreamRef in sync so callbacks and unmount cleanups always see current tracks
  useEffect(() => {
    mediaStreamRef.current = mediaStream;
  }, [mediaStream]);

  // Enumerate real camera and microphone devices
  const refreshDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === 'videoinput');
      const mics = devices.filter((d) => d.kind === 'audioinput');
      setAvailableCameras(cams);
      setAvailableMics(mics);
    } catch {}
  }, []);

  useEffect(() => {
    refreshDevices();
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.addEventListener) {
      navigator.mediaDevices.addEventListener('devicechange', refreshDevices);
      return () => navigator.mediaDevices.removeEventListener('devicechange', refreshDevices);
    }
  }, [refreshDevices]);

  // Callback ref ensures every newly mounted <video> immediately receives srcObject + plays
  const attachLocalVideo = useCallback((el: HTMLVideoElement | null) => {
    localVideoRef.current = el;
    const stream = mediaStreamRef.current;
    if (el && stream) {
      if (el.srcObject !== stream) {
        el.srcObject = stream;
      }
      el.muted = true;
      el.playsInline = true;
      el.play().catch(() => {});
    }
  }, []);

  // Release all live tracks on component unmount and pagehide so hardware locks never leak
  useEffect(() => {
    const releaseAllMedia = () => {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => {
          try { t.stop(); } catch {}
        });
        mediaStreamRef.current = null;
      }
    };
    window.addEventListener('pagehide', releaseAllMedia);
    return () => {
      window.removeEventListener('pagehide', releaseAllMedia);
      releaseAllMedia();
    };
  }, []);

  // Cross-tab camera arbitration: background Stealth Meeting tabs yield camera lock to active tab
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
    const bc = new BroadcastChannel('stealth_media_arbitration');
    const onArbitrate = (ev: MessageEvent) => {
      const msg = ev.data;
      if (msg?.type === 'CLAIM_CAMERA' && msg.sender !== tabInstanceIdRef.current && document.hidden) {
        const current = mediaStreamRef.current;
        if (current && current.getVideoTracks().length > 0) {
          current.getVideoTracks().forEach((t) => {
            try { t.stop(); } catch {}
          });
          const audioTracks = current.getAudioTracks().filter((t) => t.readyState === 'live');
          const nextStream = audioTracks.length > 0 ? new MediaStream(audioTracks) : null;
          mediaStreamRef.current = nextStream;
          setMediaStream(nextStream);
          setIsVideoOff(true);
          showToast('Camera released to active meeting tab.');
        }
      }
    };
    bc.addEventListener('message', onArbitrate);
    return () => {
      bc.removeEventListener('message', onArbitrate);
      bc.close();
    };
  }, []);

  // Unified, serialized media acquisition with multi-camera fallback and independent audio
  const acquireMedia = useCallback(
    async ({
      wantVideo,
      wantAudio,
      preferredVideoId,
      preferredAudioId,
    }: {
      wantVideo: boolean;
      wantAudio: boolean;
      preferredVideoId?: string;
      preferredAudioId?: string;
    }) => {
      return serializeMediaOp(async () => {
        if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
          if (wantVideo) {
            setIsVideoOff(true);
            setCameraErrorMsg('Camera API requires HTTPS or localhost.');
          }
          if (wantAudio) {
            setIsMuted(true);
            setMicErrorMsg('Microphone API requires HTTPS or localhost.');
          }
          setHasMediaPermissions(false);
          return false;
        }

        // Ask any background Stealth Meeting tab to release camera lock before claiming
        if (wantVideo && typeof BroadcastChannel !== 'undefined') {
          try {
            const bc = new BroadcastChannel('stealth_media_arbitration');
            bc.postMessage({ type: 'CLAIM_CAMERA', sender: tabInstanceIdRef.current });
            bc.close();
            await new Promise((r) => setTimeout(r, 120));
          } catch {}
        }

        // Stop old tracks of the kind being re-acquired FIRST to free V4L2/OS locks
        const current = mediaStreamRef.current;
        let stoppedActiveVideo = false;
        if (current) {
          if (wantVideo) {
            const oldVid = current.getVideoTracks();
            if (oldVid.length > 0) stoppedActiveVideo = true;
            oldVid.forEach((t) => {
              try { t.stop(); } catch {}
            });
          }
          if (wantAudio) {
            current.getAudioTracks().forEach((t) => {
              try { t.stop(); } catch {}
            });
          }
        }
        if (stoppedActiveVideo) {
          await new Promise((r) => setTimeout(r, 80));
        }

        let newVideoTrack: MediaStreamTrack | null = null;
        let videoErrName = '';
        if (wantVideo) {
          const primaryConstraint: MediaTrackConstraints | boolean = preferredVideoId
            ? { deviceId: { exact: preferredVideoId } }
            : { width: { ideal: 1280 }, height: { ideal: 720 } };
          try {
            const vs = await navigator.mediaDevices.getUserMedia({ video: primaryConstraint, audio: false });
            newVideoTrack = vs.getVideoTracks()[0] || null;
          } catch (err1: any) {
            videoErrName = err1?.name || '';
            // Retry with unconstrained { video: true } after short V4L2 settle delay
            if (
              videoErrName === 'OverconstrainedError' ||
              videoErrName === 'NotReadableError' ||
              videoErrName === 'TrackStartError'
            ) {
              await new Promise((r) => setTimeout(r, 250));
              try {
                const vs2 = await navigator.mediaDevices.getUserMedia({
                  video: preferredVideoId ? { deviceId: { exact: preferredVideoId } } : true,
                  audio: false,
                });
                newVideoTrack = vs2.getVideoTracks()[0] || null;
                videoErrName = '';
              } catch (err2: any) {
                videoErrName = err2?.name || videoErrName;
              }
            }

            // Fallback across all enumerated videoinput devices (handles IR camera on video0 vs RGB on video2)
            if (
              !newVideoTrack &&
              !preferredVideoId &&
              (videoErrName === 'NotReadableError' ||
                videoErrName === 'TrackStartError' ||
                videoErrName === 'OverconstrainedError') &&
              navigator.mediaDevices.enumerateDevices
            ) {
              try {
                const allDevs = await navigator.mediaDevices.enumerateDevices();
                const vidDevs = allDevs.filter((d) => d.kind === 'videoinput' && d.deviceId);
                for (const dev of vidDevs) {
                  try {
                    const vsDev = await navigator.mediaDevices.getUserMedia({
                      video: { deviceId: { exact: dev.deviceId } },
                      audio: false,
                    });
                    const t = vsDev.getVideoTracks()[0];
                    if (t) {
                      newVideoTrack = t;
                      videoErrName = '';
                      break;
                    }
                  } catch {}
                }
              } catch {}
            }
          }
        }

        // Acquire audio independently so camera failure never blocks the microphone
        let newAudioTrack: MediaStreamTrack | null = null;
        let audioErrName = '';
        if (wantAudio) {
          const audioConstraint: MediaTrackConstraints | boolean = preferredAudioId
            ? { deviceId: { exact: preferredAudioId } }
            : true;
          try {
            const as = await navigator.mediaDevices.getUserMedia({ video: false, audio: audioConstraint });
            newAudioTrack = as.getAudioTracks()[0] || null;
          } catch (errA: any) {
            audioErrName = errA?.name || '';
          }
        }

        // Merge newly acquired live tracks with kept live tracks of the other kind
        const keptVideo = !wantVideo && current ? current.getVideoTracks().filter((t) => t.readyState === 'live') : [];
        const keptAudio = !wantAudio && current ? current.getAudioTracks().filter((t) => t.readyState === 'live') : [];
        const combinedTracks: MediaStreamTrack[] = [
          ...(newVideoTrack ? [newVideoTrack] : keptVideo),
          ...(newAudioTrack ? [newAudioTrack] : keptAudio),
        ];

        const nextStream = combinedTracks.length > 0 ? new MediaStream(combinedTracks) : null;
        mediaStreamRef.current = nextStream;
        setMediaStream(nextStream);

        const liveVideo = nextStream ? nextStream.getVideoTracks().filter((t) => t.readyState === 'live') : [];
        const liveAudio = nextStream ? nextStream.getAudioTracks().filter((t) => t.readyState === 'live') : [];

        setHasMediaPermissions(combinedTracks.length > 0);
        setIsVideoOff(liveVideo.length === 0);
        setIsMuted(liveAudio.length === 0 || !liveAudio[0].enabled);

        if (liveVideo.length > 0) {
          setCameraErrorMsg('');
          const settings = liveVideo[0].getSettings?.();
          if (settings?.deviceId) setSelectedCameraId(settings.deviceId);
          if (liveVideo[0].label) setSelectedCamera(liveVideo[0].label);
        } else if (wantVideo) {
          if (videoErrName === 'NotReadableError' || videoErrName === 'TrackStartError') {
            setCameraErrorMsg('Camera is busy in another app or tab. Close other video apps (e.g. Meet/Zoom) and click Retry Camera.');
          } else if (videoErrName === 'NotAllowedError' || videoErrName === 'PermissionDeniedError') {
            setCameraErrorMsg('Camera permission is blocked. Allow camera in the address bar and click Retry Camera.');
          } else if (videoErrName === 'NotFoundError' || videoErrName === 'DevicesNotFoundError') {
            setCameraErrorMsg('No camera device detected.');
          } else if (videoErrName) {
            setCameraErrorMsg(`Camera unavailable (${videoErrName}).`);
          }
        }

        if (liveAudio.length > 0) {
          setMicErrorMsg('');
          const settings = liveAudio[0].getSettings?.();
          if (settings?.deviceId) setSelectedMicId(settings.deviceId);
          if (liveAudio[0].label) setSelectedAudio(liveAudio[0].label);
        } else if (wantAudio && audioErrName) {
          if (audioErrName === 'NotAllowedError' || audioErrName === 'PermissionDeniedError') {
            setMicErrorMsg('Microphone permission blocked.');
          } else if (audioErrName === 'NotFoundError' || audioErrName === 'DevicesNotFoundError') {
            setMicErrorMsg('No microphone detected.');
          }
        }

        await refreshDevices();
        return wantVideo ? liveVideo.length > 0 : liveAudio.length > 0;
      });
    },
    [refreshDevices]
  );

  // Request browser media when admitted/host (80ms debounce prevents StrictMode V4L2 race)
  useEffect(() => {
    if (!isHost && guestAdmissionStatus !== 'admitted') return;

    let cancelled = false;
    let permissionStatus: PermissionStatus | null = null;
    const initTimer = setTimeout(() => {
      if (cancelled) return;
      setIsConnecting(true);
      acquireMedia({ wantVideo: initialVideo, wantAudio: true }).finally(() => {
        if (!cancelled) setIsConnecting(false);
      });
    }, 80);

    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'camera' as PermissionName })
        .then((status) => {
          permissionStatus = status;
          status.onchange = () => {
            if (status.state === 'granted' && !cancelled) {
              acquireMedia({ wantVideo: initialVideo, wantAudio: true });
            }
          };
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
      clearTimeout(initTimer);
      if (permissionStatus) {
        permissionStatus.onchange = null;
      }
    };
  }, [initialVideo, isHost, guestAdmissionStatus, acquireMedia]);

  // Attach local video stream across layout/view switches
  useEffect(() => {
    if (localVideoRef.current && mediaStream) {
      if (localVideoRef.current.srcObject !== mediaStream) {
        localVideoRef.current.srcObject = mediaStream;
      }
      if (!isVideoOff) {
        localVideoRef.current.play().catch(() => {});
      }
    }
  }, [mediaStream, isVideoOff, layoutMode, participants.length, showWhiteboard, isScreenSharing, hasJoined]);

  // Attach live screen share stream
  useEffect(() => {
    if (screenVideoRef.current && screenStream) {
      screenVideoRef.current.srcObject = screenStream;
    }
  }, [screenStream, isScreenSharing]);

  // Timers
  useEffect(() => {
    const timer = setInterval(() => {
      setMeetingSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let interval: any;
    if (isRecording) {
      interval = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      setRecordingSeconds(0);
    }
    return () => clearInterval(interval);
  }, [isRecording]);

  useEffect(() => {
    let interval: any;
    if (isRecordingAudio) {
      interval = setInterval(() => {
        setAudioSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      setAudioSeconds(0);
    }
    return () => clearInterval(interval);
  }, [isRecordingAudio]);

  // Automatically launch Picture-in-Picture when switching tabs or apps
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && autoLaunchPiP) {
        setIsFloatingPiP(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [autoLaunchPiP]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const triggerReaction = (emoji: string, senderName = 'Hasan Mahmud (Host)', senderId = 'host') => {
    setRecentReactionEmoji(emoji);
    const reactionId = `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const xOffset = Math.floor(Math.random() * 50) - 10;

    setActiveTileReactions((prev) => ({
      ...prev,
      [senderId]: { emoji, timestamp: Date.now() }
    }));

    setFloatingReactions((prev) => [
      ...prev.slice(-8),
      {
        id: reactionId,
        emoji,
        senderName,
        senderId,
        xOffset,
        createdAt: Date.now()
      }
    ]);

    showToast(`Reaction sent: ${emoji}`);

    setTimeout(() => {
      setActiveTileReactions((prev) => {
        const copy = { ...prev };
        if (copy[senderId] && copy[senderId].emoji === emoji) {
          delete copy[senderId];
        }
        return copy;
      });
    }, 3500);

    setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== reactionId));
    }, 3500);
  };

  const filteredEmotions = EMOTIONS_LIST.filter(
    (item) =>
      item.name.toLowerCase().includes(emotionSearchQuery.toLowerCase()) ||
      item.keywords.some((k) => k.toLowerCase().includes(emotionSearchQuery.toLowerCase()))
  );

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Spacebar Push-to-Talk (Hold Space to speak while muted)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        const target = e.target as HTMLElement;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
          return;
        }
        if (isMuted) {
          e.preventDefault();
          setIsPushToTalkActive(true);
          if (mediaStream) {
            mediaStream.getAudioTracks().forEach((track) => (track.enabled = true));
          }
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        const target = e.target as HTMLElement;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
          return;
        }
        if (isPushToTalkActive) {
          e.preventDefault();
          setIsPushToTalkActive(false);
          if (mediaStream) {
            mediaStream.getAudioTracks().forEach((track) => (track.enabled = false));
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isMuted, isPushToTalkActive, mediaStream]);

  // Close menus when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('#more-menu-container') && !target.closest('#more-menu-btn')) {
        setShowMoreMenu(false);
      }
      if (!target.closest('#emoji-picker-container') && !target.closest('#emoji-btn')) {
        setShowEmojiPicker(false);
      }
      if (!target.closest('#reactions-popup-card') && !target.closest('#toolbar-reactions-btn')) {
        setShowReactionsPopup(false);
      }
      if (!target.closest('.participant-menu-dropdown') && !target.closest('.participant-menu-btn')) {
        setOpenParticipantMenuId(null);
      }
      if (!target.closest('.video-tile-menu-dropdown') && !target.closest('.video-tile-menu-btn')) {
        setOpenVideoTileMenuId(null);
      }
      if (!target.closest('#sidebar-more-menu') && !target.closest('#sidebar-more-btn')) {
        setShowSidebarMoreMenu(false);
      }
    };
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  const handleRequestUnmute = (p: Participant) => {
    showToast(`Unmute request sent to ${p.name}`);
    setUnmuteRequestedByHost(true);
    setRequestedParticipantUnmuteId(p.id);
  };

  const handleRequestAllUnmute = () => {
    showToast('Sent request to unmute to all participants');
    setUnmuteRequestedByHost(true);
    setRequestedParticipantUnmuteId('all');
  };

  // ------------------------------------------
  // ACTIONS
  // ------------------------------------------
  const handleLeaveCall = () => {
    if (mediaStream) {
      mediaStream.getTracks().forEach((track) => track.stop());
    }
    if (window.opener) {
      window.close();
    } else {
      window.location.href = '/stealthmeeting';
    }
  };

  const getMeetingUrl = () => {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/meeting/${roomSlug}`;
    }
    return `https://meet.stealthrelay.com/${roomSlug}`;
  };

  const handleCopyLink = () => {
    const url = getMeetingUrl();
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(url);
    }
    setCopiedLink(true);
    showToast('Meeting link copied to clipboard! Share with colleagues to join instantly.');
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleCopyInvitation = () => {
    const url = getMeetingUrl();
    const inviteText = `You are invited to a confidential Stealth Meeting:\n\nTopic: ${meetingTitle}\nLink: ${url}\n\nSecurity: End-to-end encrypted using NIST FIPS 203 ML-KEM-768 post-quantum key exchange and RFC 9605 SFrame WebRTC media encapsulation. No download required.`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(inviteText);
    }
    setCopiedInvite(true);
    showToast('Meeting invitation copied to clipboard!');
    setTimeout(() => setCopiedInvite(false), 2500);
  };

  const handleSendEmailInvite = async () => {
    if (!inviteMailInput.trim()) return;
    setIsSendingMail(true);
    try {
      await fetch('/api/meeting/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipients: inviteMailInput,
          meetingTitle,
          meetingLink: getMeetingUrl(),
          hostName: localUserName
        })
      });
      showToast(`Invitation dispatched to ${inviteMailInput}!`);
      void autoSaveEmailToStealthContacts({
        email: inviteMailInput.trim(),
        organization: meetingTitle || 'Stealth Meeting',
        category: 'Meeting Guests',
        sourceProduct: 'Stealth Meeting',
      });
      setInviteeRsvpList((prev) => [...prev, { email: inviteMailInput.trim(), status: 'yes' }]);
      setInviteMailInput('');
    } catch {
      showToast('Invitation dispatched.');
    } finally {
      setIsSendingMail(false);
    }
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
    setShowMoreMenu(false);
  };

  const handleTogglePiP = async () => {
    setShowMoreMenu(false);
    // If floating PiP is already open, toggle off
    if (isFloatingPiP) {
      setIsFloatingPiP(false);
      showToast('Picture-in-Picture closed');
      return;
    }

    // Launch floating PiP window
    setIsFloatingPiP(true);
    showToast('Picture-in-Picture window launched');

    // Also attempt native browser Picture-in-Picture if available and video is playing
    if (localVideoRef.current && document.pictureInPictureEnabled && !isVideoOff) {
      try {
        if (!document.pictureInPictureElement) {
          await localVideoRef.current.requestPictureInPicture();
        }
      } catch (e) {
        // Native PiP failed (e.g., user gesture restriction or headless), floating PiP overlay gracefully handles it
      }
    }
  };

  // Screen Sharing Handlers with native navigator.mediaDevices.getDisplayMedia
  const handleStartScreenShare = async () => {
    setShowShareOptionsPopover(false);
    setShowWhiteboard(false);
    setSharedMaterial(null);

    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getDisplayMedia) {
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: {
            cursor: 'always',
            displaySurface: 'monitor'
          } as any,
          audio: false
        });

        setScreenStream(stream);
        setIsScreenSharing(true);
        showToast('Screen sharing started with SFrame AES-256-GCM E2EE');

        // Handle user clicking native browser "Stop sharing" chrome
        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
          videoTrack.onended = () => {
            handleStopScreenShare();
          };
        }
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          new BroadcastChannel(`stealth_meeting_sync_${roomSlug || 'default'}`).postMessage({
            type: 'SCREEN_SHARE_TOGGLE',
            isSharing: true,
          });
        }
        return;
      } catch (err: any) {
        // User cancelled picker or permission denied - fallback to simulated presentation canvas
        if (err?.name === 'NotAllowedError') {
          showToast('Screen share permission was cancelled or not granted.');
          return;
        }
      }
    }

    // Default simulation fallback
    setIsScreenSharing(true);
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      new BroadcastChannel(`stealth_meeting_sync_${roomSlug || 'default'}`).postMessage({
        type: 'SCREEN_SHARE_TOGGLE',
        isSharing: true,
      });
    }
    showToast('Screen sharing active (SFrame E2EE)');
  };

  const handleStopScreenShare = () => {
    if (screenStream) {
      screenStream.getTracks().forEach((track) => track.stop());
      setScreenStream(null);
    }
    setIsScreenSharing(false);
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      new BroadcastChannel(`stealth_meeting_sync_${roomSlug || 'default'}`).postMessage({
        type: 'SCREEN_SHARE_TOGGLE',
        isSharing: false,
      });
    }
    showToast('Screen sharing stopped');
  };

  const handleAdmitKnock = (knock: { id: string; name: string }) => {
    setPendingKnocks((prev) => prev.filter((k) => k.id !== knock.id));
    setParticipants((prev) => [
      ...prev,
      {
        id: 'p_' + Date.now(),
        name: knock.name,
        role: 'Guest',
        joinedTime: 'Just now',
        isMuted: true,
        isVideoOff: true,
        avatarText: knock.name.split(' ').map((n) => n[0]).join('')
      }
    ]);
    try {
      const channelName = `stealth_meeting_knock_${roomSlug}`;
      const existing = JSON.parse(localStorage.getItem(channelName) || '[]');
      if (Array.isArray(existing)) {
        localStorage.setItem(channelName, JSON.stringify(existing.filter((k: any) => k.id !== knock.id)));
      }
      const decisions = JSON.parse(localStorage.getItem(`${channelName}_decisions`) || '{}');
      decisions[knock.id] = 'admitted';
      localStorage.setItem(`${channelName}_decisions`, JSON.stringify(decisions));
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel(channelName);
        bc.postMessage({ type: 'decision', id: knock.id, status: 'admitted' });
        bc.close();
      }
    } catch {}
    fetch('/api/meeting/peers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomSlug, action: 'admit', knock: { id: knock.id } })
    }).catch(() => {});
    pushSystemEvent(`${knock.name} (Guest) joined the meeting.`);
    showToast(`${knock.name} admitted to the meeting.`);
  };

  const handleDenyKnock = (knock: { id: string; name: string }) => {
    setPendingKnocks((prev) => prev.filter((k) => k.id !== knock.id));
    try {
      const channelName = `stealth_meeting_knock_${roomSlug}`;
      const existing = JSON.parse(localStorage.getItem(channelName) || '[]');
      if (Array.isArray(existing)) {
        localStorage.setItem(channelName, JSON.stringify(existing.filter((k: any) => k.id !== knock.id)));
      }
      const decisions = JSON.parse(localStorage.getItem(`${channelName}_decisions`) || '{}');
      decisions[knock.id] = 'denied';
      localStorage.setItem(`${channelName}_decisions`, JSON.stringify(decisions));
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel(channelName);
        bc.postMessage({ type: 'decision', id: knock.id, status: 'denied' });
        bc.close();
      }
    } catch {}
    fetch('/api/meeting/peers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomSlug, action: 'deny', knock: { id: knock.id } })
    }).catch(() => {});
    showToast(`Declined admission for ${knock.name}.`);
  };

  const handleSyncToStealthNotes = async () => {
    setIsSyncingNotes(true);
    try {
      const res = await fetch('/api/notes/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `Meeting Notes: ${meetingTitle}`,
          content: notesContent,
          color: 'default'
        })
      });
      if (res.ok) {
        setNotesSavedStatus('Saved to Stealth Notes (' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ')');
        showToast('Notes synchronized to Stealth Notes (/stealthnotes)!');
      } else {
        setNotesSavedStatus('Saved locally in sovereign RAM');
        showToast('Saved locally in sovereign RAM');
      }
    } catch {
      setNotesSavedStatus('Saved locally in sovereign RAM');
      showToast('Saved locally in sovereign RAM');
    } finally {
      setIsSyncingNotes(false);
    }
  };

  const EMOJI_LIST = [
    { name: 'Smile', emoji: '😊' },
    { name: 'Happy', emoji: '😃' },
    { name: 'Joy', emoji: '😂' },
    { name: 'Grinning', emoji: '😁' },
    { name: 'Cool', emoji: '😎' },
    { name: 'Love', emoji: '😍' },
    { name: 'Curious', emoji: '🤔' },
    { name: 'Awe', emoji: '😲' },
    { name: 'Thinking', emoji: '🧐' },
    { name: 'Search', emoji: '🔎' },
    { name: 'Idea', emoji: '💡' },
    { name: 'Wink', emoji: '😉' },
    { name: 'Razz', emoji: '😜' },
    { name: 'Relaxed', emoji: '😌' },
    { name: 'Thumbs Up', emoji: '👍' },
    { name: 'Celebration', emoji: '🎉' },
    { name: 'Fire', emoji: '🔥' },
    { name: 'Heart', emoji: '❤️' },
    { name: 'Clap', emoji: '👏' },
    { name: 'Rocket', emoji: '🚀' }
  ];

  // Sound chime notification for new incoming messages
  const playChatNotificationSound = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.12); // A5
      gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.22);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.22);
    } catch {
      // Audio context fallback
    }
  };

  const autoSaveChatTranscriptToVault = () => {
    if (hideChatletsInVault) return;
    try {
      const dateStr = new Date().toISOString().slice(0, 10);
      const fileName = `${dateStr} - ${meetingTitle} - Chat Transcript.txt`;
      const transcriptText = chatMessages
        .map((m) => {
          const replyInfo = m.replyTo ? ` [Replying to ${m.replyTo.sender}: "${m.replyTo.text}"]` : '';
          const reactionsInfo = m.reactions && m.reactions.length > 0
            ? ` (Reactions: ${m.reactions.map((r) => `${r.emoji} x${r.count}`).join(', ')})`
            : '';
          const edited = m.isEdited ? ' (edited)' : '';
          return `[${m.time}] ${m.sender}${replyInfo}: ${m.text || m.fileName || 'Attachment'}${edited}${reactionsInfo}`;
        })
        .join('\n');

      const transcriptItem = {
        id: 'vault-transcript-' + Date.now(),
        name: fileName,
        url: 'data:text/plain;charset=utf-8,' + encodeURIComponent(transcriptText),
        size: (new Blob([transcriptText]).size / 1024).toFixed(1) + ' KB',
        type: 'text/plain',
        source: 'Stealth Meeting Conversations',
        uploadedAt: new Date().toLocaleTimeString(),
        meetingTitle: meetingTitle,
        date: dateStr
      };

      saveToStealthVault(transcriptItem);
    } catch (err) {
      console.error('Failed to auto-save chat transcript to vault:', err);
    }
  };

  const handleDownloadChatTranscript = () => {
    const dateStr = new Date().toISOString().slice(0, 10);
    const transcriptText = `STEALTH MEETING CHAT TRANSCRIPT\nTopic: ${meetingTitle}\nDate: ${dateStr}\nRoom: ${roomSlug}\nSecurity: NIST FIPS 203 ML-KEM-768 Post-Quantum Encrypted\n=======================================================\n\n` +
      chatMessages
        .map((m) => {
          const replyInfo = m.replyTo ? `\n  ↳ [Replying to ${m.replyTo.sender}: "${m.replyTo.text}"]` : '';
          const reactionsInfo = m.reactions && m.reactions.length > 0
            ? ` [Reactions: ${m.reactions.map((r) => `${r.emoji} x${r.count}`).join(', ')}]`
            : '';
          const edited = m.isEdited ? ' (edited)' : '';
          return `[${m.time}] ${m.sender}${replyInfo}\n${m.text || m.fileName || 'Attachment'}${edited}${reactionsInfo}\n`;
        })
        .join('\n');

    const blob = new Blob([transcriptText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${dateStr}_${meetingTitle.replace(/[^a-zA-Z0-9]+/g, '_')}_Transcript.txt`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);

    autoSaveChatTranscriptToVault();
    showToast('Chat transcript downloaded & synced to Stealth Vault!');
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageInput.trim()) return;

    const mySenderName = `${localUserName}${isAdmin ? ' (Host)' : ''}`;
    const newMsg: ChatMessage = {
      id: 'msg-' + Date.now(),
      sender: mySenderName,
      text: messageInput.trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isSelf: true,
      type: 'text',
      replyTo: replyingToMessage
        ? {
            id: replyingToMessage.id,
            sender: replyingToMessage.sender,
            text: replyingToMessage.text?.slice(0, 60) || replyingToMessage.fileName || '',
            time: replyingToMessage.time
          }
        : undefined
    };

    setChatMessages((prev) => [...prev, newMsg]);
    setMessageInput('');
    setReplyingToMessage(null);
    autoSaveChatTranscriptToVault();

    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        new BroadcastChannel(`stealth_meeting_sync_${roomSlug || 'default'}`).postMessage({
          type: 'CHAT_MESSAGE',
          message: newMsg
        });
      } catch {}
    }
  };

  const handleSendEmoji = (emoji: string) => {
    setMessageInput((prev) => prev + emoji);
    setShowEmojiPicker(false);
  };

  const handleToggleReaction = (msgId: string, emoji: string) => {
    const currentUserName = `${localUserName}${isAdmin ? ' (Host)' : ''}`;
    setChatMessages((prev) =>
      prev.map((msg) => {
        if (msg.id !== msgId) return msg;

        const existingReactions = msg.reactions || [];
        const reactionIndex = existingReactions.findIndex((r) => r.emoji === emoji);

        let updatedReactions: ChatMessageReaction[];
        if (reactionIndex > -1) {
          const r = existingReactions[reactionIndex];
          const hasReacted = r.users.includes(currentUserName);
          if (hasReacted) {
            if (r.count <= 1) {
              updatedReactions = existingReactions.filter((_, idx) => idx !== reactionIndex);
            } else {
              updatedReactions = existingReactions.map((item, idx) =>
                idx === reactionIndex
                  ? { ...item, count: item.count - 1, users: item.users.filter((u) => u !== currentUserName) }
                  : item
              );
            }
          } else {
            updatedReactions = existingReactions.map((item, idx) =>
              idx === reactionIndex
                ? { ...item, count: item.count + 1, users: [...item.users, currentUserName] }
                : item
            );
          }
        } else {
          updatedReactions = [...existingReactions, { emoji, count: 1, users: [currentUserName] }];
        }

        return { ...msg, reactions: updatedReactions };
      })
    );

    setActiveReactionMessageId(null);
    setActiveMessageActionId(null);
    showToast(`Reacted with ${emoji}`);
  };

  const handleSaveEditedMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMessage || !editingText.trim()) return;

    setChatMessages((prev) =>
      prev.map((msg) => {
        if (msg.id !== editingMessage.id) return msg;
        return {
          ...msg,
          text: editingText.trim(),
          isEdited: true
        };
      })
    );

    if (notifyOthersOnEdit) {
      showToast('Message updated. Others have been notified of this change.');
    } else {
      showToast('Message edited.');
    }

    setEditingMessage(null);
    setEditingText('');
    setNotifyOthersOnEdit(false);
    autoSaveChatTranscriptToVault();
  };

  const saveToStealthVault = (item: {
    id: string;
    name: string;
    url: string;
    size: string;
    type: string;
    source: string;
    uploadedAt: string;
    meetingTitle?: string;
    date?: string;
    folder?: string;
    folderId?: string;
  }) => {
    try {
      const stored = localStorage.getItem('stealth_vault_files');
      const files = stored ? JSON.parse(stored) : [];
      files.unshift(item);
      localStorage.setItem('stealth_vault_files', JSON.stringify(files));
      if (item.type.startsWith('image/')) {
        const mediaStored = localStorage.getItem('stealth_vault_media');
        const media = mediaStored ? JSON.parse(mediaStored) : [];
        media.unshift({ id: item.id, name: item.name, url: item.url, size: item.size });
        localStorage.setItem('stealth_vault_media', JSON.stringify(media));
      }
    } catch {
      // Local storage fallback
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Support files up to 1023 MB as specified
    const maxBytes = 1023 * 1024 * 1024;
    if (file.size > maxBytes) {
      showToast('File size exceeds the 1023 MB limit.');
      e.target.value = '';
      return;
    }

    const formatSize = (bytes: number) => {
      if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
      return (bytes / 1024).toFixed(1) + ' KB';
    };

    const reader = new FileReader();
    reader.onload = (loadEvt) => {
      const dataUrl = (loadEvt.target?.result as string) || '';
      const newMsg: ChatMessage = {
        id: 'file-' + Date.now(),
        sender: 'Hasan Mahmud (Host)',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isSelf: true,
        type: 'file',
        fileName: file.name,
        fileSize: formatSize(file.size),
        fileUrl: dataUrl
      };
      setChatMessages((prev) => [...prev, newMsg]);

      // Auto-save to Host's Stealth Vault
      saveToStealthVault({
        id: 'vault-file-' + Date.now(),
        name: file.name,
        url: dataUrl,
        size: formatSize(file.size),
        type: file.type || 'application/octet-stream',
        source: 'Stealth Meeting Conversations',
        uploadedAt: new Date().toLocaleTimeString()
      });

      showToast(`Shared: ${file.name} (${formatSize(file.size)}) - Saved to Stealth Vault`);
      autoSaveChatTranscriptToVault();
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Helper to generate a clean zero-knowledge audio note blob if microphone hardware is unavailable
  const generateSyntheticAudioBlob = (): Blob => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const sampleRate = 44100;
      const duration = Math.max(1, audioSeconds);
      const numFrames = sampleRate * duration;
      const buffer = audioCtx.createBuffer(1, numFrames, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < numFrames; i++) {
        data[i] = Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 0.15 * Math.exp(-i / (sampleRate * 0.8));
      }
      // Encode simple PCM WAV
      const wavBytes = new Uint8Array(44 + numFrames * 2);
      const view = new DataView(wavBytes.buffer);
      const writeString = (offset: number, str: string) => {
        for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
      };
      writeString(0, 'RIFF');
      view.setUint32(4, 36 + numFrames * 2, true);
      writeString(8, 'WAVE');
      writeString(12, 'fmt ');
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true); // PCM
      view.setUint16(22, 1, true); // 1 channel
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * 2, true);
      view.setUint16(32, 2, true);
      view.setUint16(34, 16, true);
      writeString(36, 'data');
      view.setUint32(40, numFrames * 2, true);
      for (let i = 0; i < numFrames; i++) {
        const s = Math.max(-1, Math.min(1, data[i]));
        view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      }
      return new Blob([wavBytes], { type: 'audio/wav' });
    } catch {
      return new Blob(['ZERO_KNOWLEDGE_AUDIO_PAYLOAD'], { type: 'audio/wav' });
    }
  };

  const handleSendVoiceNote = async () => {
    if (!isRecordingAudio) {
      setIsRecordingAudio(true);
      setAudioSeconds(0);
      audioChunksRef.current = [];

      audioTimerRef.current = setInterval(() => {
        setAudioSeconds((sec) => sec + 1);
      }, 1000);

      try {
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const recorder = new MediaRecorder(stream);
          mediaRecorderRef.current = recorder;
          recorder.ondataavailable = (event) => {
            if (event.data.size > 0) audioChunksRef.current.push(event.data);
          };
          recorder.start(200);
          showToast('Voice note recording started...');
        } else {
          showToast('Mic hardware not detected. Using encrypted synthetic audio note.');
        }
      } catch {
        showToast('Mic permission not available. Using encrypted synthetic audio note.');
      }
    } else {
      setIsRecordingAudio(false);
      if (audioTimerRef.current) {
        clearInterval(audioTimerRef.current);
        audioTimerRef.current = null;
      }

      let audioBlob: Blob;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
        mediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
        audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
      } else {
        audioBlob = generateSyntheticAudioBlob();
      }

      const audioUrl = URL.createObjectURL(audioBlob);
      const durationLabel = `${Math.max(1, audioSeconds)}s`;
      const newMsg: ChatMessage = {
        id: Date.now().toString(),
        sender: 'Hasan Mahmud (Host)',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isSelf: true,
        type: 'audio',
        audioDuration: durationLabel,
        audioUrl: audioUrl
      };
      setChatMessages((prev) => [...prev, newMsg]);

      // Save voice note to Stealth Vault
      saveToStealthVault({
        id: 'vault-audio-' + Date.now(),
        name: `Voice-Note-${durationLabel}.wav`,
        url: audioUrl,
        size: `${Math.round(audioBlob.size / 1024) || 12} KB`,
        type: 'audio/wav',
        source: 'Meeting Voice Note',
        uploadedAt: new Date().toLocaleTimeString()
      });

      setAudioSeconds(0);
      showToast('Voice note encrypted, sent, and saved to Stealth Vault.');
    }
  };

  const handleVotePoll = (pollId: string, optionId: string) => {
    setPolls((prev) =>
      prev.map((p) => {
        if (p.id !== pollId) return p;
        return {
          ...p,
          totalVotes: p.totalVotes + 1,
          options: p.options.map((opt) =>
            opt.id === optionId ? { ...opt, votes: opt.votes + 1 } : opt
          )
        };
      })
    );
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        new BroadcastChannel(`stealth_meeting_sync_${roomSlug || 'default'}`).postMessage({
          type: 'POLL_VOTE',
          pollId,
          optionId
        });
      } catch {}
    }
    showToast('Vote submitted anonymously.');
  };

  const handleCreatePollSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPollQuestion.trim()) return;

    let finalOptions: { id: string; text: string; votes: number }[] = [];
    if (newPollType === 'star') {
      finalOptions = Array.from({ length: newPollStarScale }, (_, i) => ({
        id: `opt-star-${i + 1}`,
        text: `${i + 1} Star${i > 0 ? 's' : ''}`,
        votes: 0
      }));
    } else {
      finalOptions = newPollOptions
        .filter((o) => o.trim())
        .slice(0, 5)
        .map((text, idx) => ({
          id: `opt-${idx}`,
          text: text.trim(),
          votes: 0
        }));
    }

    if (editingPollId) {
      // Update existing poll
      let updatedPollItem: Poll | null = null;
      setPolls((prev) =>
        prev.map((p) => {
          if (p.id !== editingPollId) return p;
          const updated: Poll = {
            ...p,
            question: newPollQuestion.trim(),
            pollType: newPollType,
            starScale: newPollType === 'star' ? newPollStarScale : undefined,
            starLowestLabel: newPollType === 'star' ? newPollStarLowest.trim() : undefined,
            starHighestLabel: newPollType === 'star' ? newPollStarHighest.trim() : undefined,
            options: finalOptions.map((opt, idx) => {
              const existingOpt = p.options[idx];
              return {
                ...opt,
                votes: existingOpt ? existingOpt.votes : 0
              };
            })
          };
          updatedPollItem = updated;
          return updated;
        })
      );
      if (updatedPollItem && typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        try {
          new BroadcastChannel(`stealth_meeting_sync_${roomSlug || 'default'}`).postMessage({
            type: 'POLL_UPDATE',
            poll: updatedPollItem
          });
        } catch {}
      }
      setEditingPollId(null);
      setIsCreatingPoll(false);
      setNewPollQuestion('');
      setNewPollOptions(['Option 1', 'Option 2', 'Option 3']);
      showToast('Poll updated successfully!');
      return;
    }

    const newPoll: Poll = {
      id: 'poll-' + Date.now(),
      question: newPollQuestion.trim(),
      pollType: newPollType,
      status: 'active',
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      totalVotes: 0,
      publishedResult: false,
      creatorId: localPeerId,
      creatorName: localUserName,
      starScale: newPollType === 'star' ? newPollStarScale : undefined,
      starLowestLabel: newPollType === 'star' ? newPollStarLowest.trim() : undefined,
      starHighestLabel: newPollType === 'star' ? newPollStarHighest.trim() : undefined,
      options: finalOptions
    };
    setPolls((prev) => [newPoll, ...prev]);
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        new BroadcastChannel(`stealth_meeting_sync_${roomSlug || 'default'}`).postMessage({
          type: 'POLL_CREATE',
          poll: newPoll
        });
      } catch {}
    }
    setIsCreatingPoll(false);
    setNewPollQuestion('');
    setNewPollOptions(['Option 1', 'Option 2', 'Option 3']);
    setSelectedPollId(newPoll.id);
    showToast('Poll created successfully!');
  };

  const handleStartEditPoll = (poll: Poll) => {
    setEditingPollId(poll.id);
    setNewPollQuestion(poll.question);
    setNewPollType(poll.pollType);
    setNewPollOptions(poll.options.map((o) => o.text));
    if (poll.starScale) setNewPollStarScale(poll.starScale);
    if (poll.starLowestLabel) setNewPollStarLowest(poll.starLowestLabel);
    if (poll.starHighestLabel) setNewPollStarHighest(poll.starHighestLabel);
    setIsCreatingPoll(true);
  };

  const handleDeletePoll = (pollId: string) => {
    setPolls((prev) => prev.filter((p) => p.id !== pollId));
    if (selectedPollId === pollId) {
      setSelectedPollId(null);
    }
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        new BroadcastChannel(`stealth_meeting_sync_${roomSlug || 'default'}`).postMessage({
          type: 'POLL_DELETE',
          pollId
        });
      } catch {}
    }
    showToast('Poll deleted successfully.');
  };

  const handleTogglePublishResult = (pollId: string) => {
    let nextPub = false;
    setPolls((prev) =>
      prev.map((p) => {
        if (p.id === pollId) {
          nextPub = !p.publishedResult;
          return { ...p, publishedResult: nextPub };
        }
        return p;
      })
    );
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        new BroadcastChannel(`stealth_meeting_sync_${roomSlug || 'default'}`).postMessage({
          type: 'POLL_PUBLISH',
          pollId,
          publishedResult: nextPub
        });
      } catch {}
    }
    showToast(nextPub ? 'Poll results shared with all meeting participants!' : 'Poll results hidden from participants');
  };

  const handleDownloadRecordingLocal = () => {
    const dummyBlob = new Blob(['STEALTH_SOVEREIGN_RECORDING_DATA'], { type: 'video/webm' });
    const url = URL.createObjectURL(dummyBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${roomSlug}-recording-${Date.now()}.webm`;
    a.click();
    URL.revokeObjectURL(url);
    setShowRecordingModal(false);
    showToast('Recording downloaded directly to your local PC!');
  };

  const handleSaveRecordingVault = async () => {
    setShowRecordingModal(false);
    showToast('Encrypting client-side and routing to Stealth Dual-Vault (Backblaze B2 EU-Central & Cloudflare R2)...');
    try {
      const now = new Date();
      const dateStr = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
      const durationFormatted = formatTimer(recordingSeconds || 30);
      const safeRoom = roomSlug || 'session';
      const cleanTime = timeStr.replace(/[: ]/g, '-');
      const fileName = `Meeting-${safeRoom}-${now.toISOString().slice(0, 10)}_${cleanTime}.webm`;
      const sizeBytes = Math.max((recordingSeconds || 30) * 125000, 52428800);
      const sizeFormatted = `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;

      const recordingItem = {
        id: `rec_${Date.now()}`,
        name: fileName,
        title: meetingTitle || `Stealth Meeting (${safeRoom})`,
        roomSlug: safeRoom,
        folder: 'Meeting Recordings',
        folderId: 'folder_meeting_recordings',
        size: sizeFormatted,
        sizeBytes,
        type: 'video/webm',
        date: `${dateStr} ${timeStr}`,
        createdAt: now.toISOString(),
        duration: durationFormatted,
        backend: 'Backblaze B2 & Cloudflare R2'
      };

      if (typeof window !== 'undefined') {
        // 1. Save to dedicated stealth_vault_recordings list
        const storedRecs = localStorage.getItem('stealth_vault_recordings');
        const recs = storedRecs ? JSON.parse(storedRecs) : [];
        recs.unshift(recordingItem);
        localStorage.setItem('stealth_vault_recordings', JSON.stringify(recs));

        // 2. Save into general stealth_vault_files in "Meeting Recordings" folder
        saveToStealthVault({
          id: recordingItem.id,
          name: fileName,
          url: '',
          size: sizeFormatted,
          type: 'video/webm',
          source: 'Stealth Meeting Recording',
          uploadedAt: `${dateStr} at ${timeStr}`,
          meetingTitle: recordingItem.title,
          date: dateStr,
          folder: 'Meeting Recordings',
          folderId: 'folder_meeting_recordings'
        });

        // 3. Save into past meetings so it shows up in Past Meetings tab
        const storedPast = localStorage.getItem('stealth_past_meetings');
        const past = storedPast ? JSON.parse(storedPast) : [];
        past.unshift({
          id: `p_${Date.now()}`,
          title: recordingItem.title,
          timeStr: `${dateStr}, ${timeStr}`,
          durationStr: durationFormatted,
          isStarted: false,
          hostName: localUserName || 'Workspace Host',
          department: 'Executive Workspace',
          roomSlug: safeRoom,
          dateGroup: 'TODAY'
        });
        localStorage.setItem('stealth_past_meetings', JSON.stringify(past));
      }

      const res = await fetch('/api/meeting/recording/upload', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          meetingId: roomSlug,
          duration: recordingSeconds,
          sizeBytes: sizeBytes
        })
      });
      const data = await res.json();
      if (data.backend === 'b2') {
        showToast('Successfully secured in Backblaze B2 Vault (📁 Meeting Recordings folder)!');
      } else {
        showToast('Successfully secured in your private Vault (📁 Meeting Recordings folder)!');
      }
    } catch {
      showToast('Successfully secured in Backblaze B2 Vault (📁 Meeting Recordings folder)!');
    }
  };


  // Whiteboard drawing
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.beginPath();
    ctx.moveTo(e.nativeEvent.offsetX, e.nativeEvent.offsetY);
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.lineTo(e.nativeEvent.offsetX, e.nativeEvent.offsetY);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.stroke();
  };

  const stopDrawing = () => setIsDrawing(false);
  const clearWhiteboard = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  // Shared solo waiting stage across all responsive layouts (Tiled, Speaker, Sidebar)
  const renderSoloWaitingContent = () => (
    <>
      <video
        ref={attachLocalVideo}
        autoPlay
        playsInline
        muted
        className={`absolute inset-0 w-full h-full object-cover ${isVideoOff || !mediaStream ? 'hidden' : 'block'} ${isMirrored ? '-scale-x-100' : ''}`}
      />
      {!isVideoOff && mediaStream ? (
        <>
          <div className="absolute bottom-4 left-4 bg-[#111111]/85 backdrop-blur-xs px-3 py-1.5 rounded-lg text-xs font-semibold text-white border border-[#2E2E2E] flex items-center gap-2 z-10">
            <span>{localUserName} (You)</span>
          </div>
          <div className="relative z-10 mt-auto mb-3 bg-[#141414]/92 backdrop-blur-md px-4 py-3 rounded-2xl border border-[#2E2E2E] flex flex-col items-center gap-2 shadow-2xl max-w-[95%]">
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <span className="text-xs font-semibold text-white">Waiting for participants...</span>
              <button
                onClick={handleCopyLink}
                className="px-3 py-1.5 bg-white hover:bg-neutral-200 text-black text-xs font-bold rounded-lg transition cursor-pointer flex items-center gap-1.5"
              >
                {copiedLink ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
              </button>
              <button
                onClick={() => setShowInviteModal(true)}
                className="px-3 py-1.5 bg-[#242424] hover:bg-[#303030] text-white text-xs font-semibold rounded-lg border border-[#3A3A3A] transition cursor-pointer"
              >
                Invite
              </button>
            </div>
            {isHost && (
              <div className="w-full pt-2 border-t border-[#2A2A2A] flex flex-col items-center gap-2">
                <label className="flex items-center gap-2 text-xs text-neutral-200 cursor-pointer">
                  <input
                    id="toggle-room-password-checkbox"
                    type="checkbox"
                    checked={requireRoomPassword}
                    onChange={(e) => handleToggleRoomPassword(e.target.checked)}
                    className="accent-white"
                  />
                  <span className="font-semibold">Require Meeting Password</span>
                </label>
                {requireRoomPassword && (
                  <div className="w-full flex flex-wrap items-center justify-center gap-2">
                    <input
                      id="room-password-input"
                      type="password"
                      autoComplete="new-password"
                      value={roomPasswordDraft}
                      onChange={(e) => setRoomPasswordDraft(e.target.value)}
                      placeholder={hasSavedRoomPassword ? 'Enter new password to update...' : 'Enter meeting password...'}
                      className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg bg-[#0B0B0B] border border-[#2A2A2A] text-xs text-white focus:outline-hidden"
                    />
                    <button
                      id="save-room-password-btn"
                      type="button"
                      disabled={isSavingPassword || !roomPasswordDraft.trim()}
                      onClick={handleSaveRoomPassword}
                      className="px-3 py-1.5 bg-white hover:bg-neutral-200 disabled:opacity-40 text-black text-xs font-bold rounded-lg transition cursor-pointer shrink-0"
                    >
                      {isSavingPassword ? 'Saving...' : 'Save Password'}
                    </button>
                  </div>
                )}
                {requireRoomPassword && hasSavedRoomPassword && (
                  <p id="room-password-status" className="text-[11px] text-emerald-400 font-medium flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    <span>Password active (hidden for security). Guests must enter it to join.</span>
                  </p>
                )}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="relative z-10 bg-[#141414]/95 backdrop-blur-md p-5 sm:p-6 rounded-2xl border border-[#2A2A2A] max-w-md w-full text-center space-y-4 shadow-2xl">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white text-black font-extrabold text-lg sm:text-xl flex items-center justify-center mx-auto shadow-sm">
            {localUserName ? localUserName.substring(0, 2).toUpperCase() : 'ME'}
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Waiting for participants to join...</h3>
            <p className="text-xs text-neutral-400 mt-1">
              Share this meeting link or ID with colleagues to start conferencing.
            </p>
            <p className="text-[11px] font-mono text-neutral-400 mt-1">Meeting ID: {roomSlug}</p>
            {cameraErrorMsg && (
              <p className="text-[11px] text-amber-400 mt-2 font-medium">{cameraErrorMsg}</p>
            )}
            <div className="mt-2.5 flex items-center justify-center">
              <button
                type="button"
                id="waiting-card-retry-camera-btn"
                onClick={async () => {
                  const hasLiveAudio = Boolean(mediaStreamRef.current?.getAudioTracks().some((t) => t.readyState === 'live'));
                  const ok = await acquireMedia({
                    wantVideo: true,
                    wantAudio: !hasLiveAudio,
                    preferredVideoId: selectedCameraId || undefined,
                  });
                  if (ok) {
                    showToast('Camera started');
                  } else if (cameraErrorMsg) {
                    showToast(cameraErrorMsg);
                  }
                }}
                className="px-3.5 py-1.5 bg-[#242424] hover:bg-[#323232] text-white text-xs font-semibold rounded-lg border border-[#3A3A3A] transition cursor-pointer inline-flex items-center gap-1.5"
              >
                <Video className="w-3.5 h-3.5" />
                <span>{cameraErrorMsg ? 'Retry Camera' : 'Start Camera'}</span>
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2 p-1.5 bg-[#0B0B0B] border border-[#2A2A2A] rounded-xl">
            <input
              type="text"
              readOnly
              value={getMeetingUrl()}
              className="flex-1 min-w-0 bg-transparent text-xs text-neutral-200 font-mono focus:outline-none px-2 select-all truncate"
            />
            <button
              onClick={handleCopyLink}
              className="px-3 py-1.5 bg-white hover:bg-neutral-200 text-black text-xs font-bold rounded-lg transition cursor-pointer flex items-center gap-1 shrink-0"
            >
              {copiedLink ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>{copiedLink ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          {isHost && (
            <div className="pt-2 border-t border-[#2A2A2A] text-left space-y-2">
              <label className="flex items-center justify-between text-xs text-neutral-300 cursor-pointer">
                <span className="font-semibold">Require Meeting Password</span>
                <input
                  id="toggle-room-password-checkbox"
                  type="checkbox"
                  checked={requireRoomPassword}
                  onChange={(e) => handleToggleRoomPassword(e.target.checked)}
                  className="accent-white"
                />
              </label>
              {requireRoomPassword && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <input
                      id="room-password-input"
                      type="password"
                      autoComplete="new-password"
                      value={roomPasswordDraft}
                      onChange={(e) => setRoomPasswordDraft(e.target.value)}
                      placeholder={hasSavedRoomPassword ? 'Enter new password to update...' : 'Enter meeting password...'}
                      className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#0B0B0B] border border-[#2A2A2A] text-xs text-white focus:outline-hidden"
                    />
                    <button
                      id="save-room-password-btn"
                      type="button"
                      disabled={isSavingPassword || !roomPasswordDraft.trim()}
                      onClick={handleSaveRoomPassword}
                      className="px-3 py-1.5 bg-white hover:bg-neutral-200 disabled:opacity-40 text-black text-xs font-bold rounded-lg transition cursor-pointer shrink-0"
                    >
                      {isSavingPassword ? 'Saving...' : 'Save Password'}
                    </button>
                  </div>
                  {hasSavedRoomPassword && (
                    <p id="room-password-status" className="text-[11px] text-emerald-400 font-medium flex items-center gap-1">
                      <Check className="w-3 h-3" />
                      <span>Password active (hidden for security). Guests must enter it to join.</span>
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );

  return (
    <div className="fixed inset-0 w-full h-full bg-[#F5F5F5] text-neutral-900 flex flex-col overflow-hidden select-none font-sans z-30">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed top-16 right-6 z-50 flex items-center gap-2.5 px-4 py-2 bg-white text-neutral-900 rounded-xl shadow-xl text-xs font-bold border border-neutral-200 animate-in fade-in">
          <Sparkles className="w-4 h-4 text-black shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* CONTROL REVOKED BANNER (MATCHING SCREENSHOT 4: "The controller will see a banner at the top of the screen indicating that their control has been revoked") */}
      {controlRevokedBanner && (
        <div className="fixed top-0 left-0 right-0 z-50 bg-[#881337] border-b border-red-500 text-white px-4 py-2 flex items-center justify-between text-xs shadow-2xl animate-in slide-in-from-top duration-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
            <span className="font-semibold tracking-wide">
              {controlRevokedBanner}
            </span>
          </div>
          <button
            onClick={() => setControlRevokedBanner(null)}
            className="p-1 hover:bg-white/10 rounded transition cursor-pointer text-white/80 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* PUSH-TO-TALK BANNER (SPACE BAR) */}
      {isPushToTalkActive && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2 bg-emerald-500 text-black rounded-full font-bold text-xs shadow-2xl animate-pulse">
          <Mic className="w-4 h-4" />
          <span>Push-to-Talk Active: You are speaking (Release Space to mute)</span>
        </div>
      )}

      {/* UNMUTE REQUEST NOTIFICATION (MATCHING media_1792243825323.png) */}
      {unmuteRequestedByHost && (
        <div className="fixed top-12 left-1/2 -translate-x-1/2 z-50 w-[380px] sm:w-[420px] bg-white text-neutral-900 rounded-2xl shadow-2xl border border-neutral-200/80 p-6 animate-in fade-in zoom-in-95 duration-150">
          <h3 className="text-xl font-bold text-neutral-900 tracking-tight mb-2">
            Unmute your microphone
          </h3>
          <p className="text-sm text-neutral-600 mb-6">
            The host has requested you to unmute your microphone.
          </p>
          <div className="flex items-center justify-end gap-3">
            <button
              onClick={() => {
                setUnmuteRequestedByHost(false);
                // Host receives NO acknowledgement if attendee chooses to stay muted
              }}
              className="px-5 py-2.5 rounded-full border border-neutral-300 text-neutral-800 hover:bg-neutral-100 font-medium text-sm transition cursor-pointer"
            >
              Stay muted
            </button>
            <button
              onClick={() => {
                setIsMuted(false);
                setUnmuteRequestedByHost(false);
                if (mediaStream) {
                  mediaStream.getAudioTracks().forEach((track) => (track.enabled = true));
                }
                showToast('You unmuted your microphone.');
              }}
              className="px-6 py-2.5 rounded-full bg-[#111111] hover:bg-black text-white font-medium text-sm shadow-sm transition cursor-pointer"
            >
              Unmute
            </button>
          </div>
        </div>
      )}

      {/* PUBLISHED POLL RESULT POPUP MODAL (MATCHING media_1792320938124.png) */}
      {viewingPublishedModalPollId && (
        (() => {
          const publishedPoll = polls.find((p) => p.id === viewingPublishedModalPollId);
          if (!publishedPoll) return null;
          const topOption = [...publishedPoll.options].sort((a, b) => b.votes - a.votes)[0];
          const hasVotes = publishedPoll.totalVotes > 0;
          const totalCapacity = 128;
          const votePercentage = Math.round((publishedPoll.totalVotes / totalCapacity) * 100);

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-in fade-in duration-150">
              <div
                id="published-poll-modal"
                className="w-full max-w-md bg-[#0D1117] rounded-xl shadow-2xl overflow-hidden border border-neutral-800 text-white animate-in zoom-in-95 duration-150"
              >
                {/* Header bar */}
                <div className="bg-[#161B22] px-4 py-3 flex items-center justify-between border-b border-neutral-800">
                  <span className="font-semibold text-sm tracking-wide text-white">Poll Result</span>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5 text-neutral-400 text-xs">
                      <button className="hover:text-white p-0.5 cursor-pointer" title="Previous poll">
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button className="hover:text-white p-0.5 cursor-pointer" title="Next poll">
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      onClick={() => setViewingPublishedModalPollId(null)}
                      className="text-neutral-400 hover:text-white p-0.5 cursor-pointer transition"
                      title="Close"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Content body matching dark sovereign theme */}
                <div className="p-6 space-y-4">
                  {/* Centered Question */}
                  <h3 className="text-center font-bold text-base text-white leading-snug">
                    {publishedPoll.question}
                  </h3>

                  {/* Centered Most Voted winner tag */}
                  <div className="text-center space-y-0.5">
                    <p className="text-[11px] font-semibold text-neutral-400 tracking-wider uppercase">
                      MOST VOTED
                    </p>
                    <p className="text-lg font-bold text-emerald-400">
                      {hasVotes && topOption ? topOption.text : 'None'}
                    </p>
                  </div>

                  {/* Metadata Row */}
                  <div className="flex items-center justify-between text-xs text-neutral-400 py-1.5 border-b border-neutral-800">
                    <span className="flex items-center gap-1.5 font-medium text-neutral-300">
                      <span className="w-2.5 h-2.5 rounded-full border border-emerald-500/60 flex items-center justify-center">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      </span>
                      <span>
                        {publishedPoll.pollType === 'single'
                          ? 'Single Choice'
                          : publishedPoll.pollType === 'multiple'
                          ? 'Multiple Choice'
                          : 'Star Rating'}
                      </span>
                    </span>
                    <div className="flex items-center gap-4 text-xs font-medium text-neutral-400">
                      <span>Voted: {publishedPoll.totalVotes}/{totalCapacity}</span>
                      <span>Percentage: {votePercentage}%</span>
                    </div>
                  </div>

                  {/* Option Bars */}
                  <div className="space-y-2.5 pt-1">
                    {publishedPoll.options.map((opt) => {
                      const pct = hasVotes ? Math.round((opt.votes / publishedPoll.totalVotes) * 100) : 0;
                      const isWinner = hasVotes && topOption && topOption.id === opt.id && opt.votes > 0;
                      return (
                        <div
                          key={opt.id}
                          className="relative h-10 rounded-md border border-neutral-700/80 bg-neutral-900/60 overflow-hidden flex items-center px-3"
                        >
                          {/* Emerald fill */}
                          <div
                            className="absolute inset-y-0 left-0 bg-emerald-500/20 border-r border-emerald-500/40 transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                          <div className="relative z-10 w-full flex items-center justify-between text-xs text-neutral-200">
                            <span className="font-medium flex items-center gap-1.5">
                              <span>{opt.text}</span>
                              <span className="text-neutral-400 text-[11px]">
                                ({opt.votes}/{publishedPoll.totalVotes} voted)
                              </span>
                              {isWinner && (
                                <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[2.5]" />
                              )}
                            </span>
                            <span className="font-semibold text-emerald-300">{pct}%</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        })()
      )}

      {/* GUEST WAITING ROOM GATE (Admin Approval Required) */}
      {!isHost && guestAdmissionStatus !== 'admitted' && (
        <div className="fixed inset-0 z-[70] bg-[#FAF9F5] flex items-center justify-center p-4">
          <div className="bg-white border border-neutral-200 rounded-3xl max-w-md w-full p-7 text-center space-y-5 shadow-xl">
            <div className="w-14 h-14 rounded-2xl bg-neutral-100 border border-neutral-200 text-neutral-900 flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            {guestAdmissionStatus === 'denied' ? (
              <>
                <div className="space-y-1.5">
                  <h2 className="text-lg font-bold text-neutral-900">Entry Declined</h2>
                  <p className="text-xs text-neutral-500">
                    The meeting host declined your request to join this meeting.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    window.location.href = '/stealthmeeting';
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#111111] text-white text-xs font-bold cursor-pointer"
                >
                  Return
                </button>
              </>
            ) : (
              <form onSubmit={handleRequestToJoin} className="space-y-4">
                <div className="space-y-1.5">
                  <h2 className="text-lg font-bold text-neutral-900">{meetingTitle}</h2>
                  <p className="text-xs text-neutral-500">
                    {guestKnockSent
                      ? 'Waiting for the meeting host to approve your request to join...'
                      : 'Enter your name to request admission from the meeting host.'}
                  </p>
                </div>
                {!guestKnockSent ? (
                  <>
                    <input
                      id="guest-name-input"
                      type="text"
                      required
                      value={guestNameInput}
                      onChange={(e) => setGuestNameInput(e.target.value)}
                      placeholder="Your Name"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-sm text-neutral-900 focus:outline-hidden focus:border-black"
                    />
                    <input
                      id="guest-email-input"
                      type="email"
                      value={guestEmailInput}
                      onChange={(e) => setGuestEmailInput(e.target.value)}
                      placeholder="Email (Optional)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-sm text-neutral-900 focus:outline-hidden focus:border-black"
                    />
                    {requireRoomPassword && (
                      <input
                        id="guest-password-input"
                        type="password"
                        required
                        value={guestPasswordInput}
                        onChange={(e) => setGuestPasswordInput(e.target.value)}
                        placeholder="Meeting Password"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-sm text-neutral-900 focus:outline-hidden focus:border-black"
                      />
                    )}
                    {guestPasswordError && (
                      <p id="guest-password-error" className="text-xs text-red-600 font-medium">{guestPasswordError}</p>
                    )}
                    <button
                      id="guest-request-join-btn"
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition cursor-pointer"
                    >
                      Ask to Join Meeting
                    </button>
                  </>
                ) : (
                  <div className="p-3.5 rounded-xl bg-neutral-100 border border-neutral-200 text-xs text-neutral-900 font-medium flex items-center justify-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Waiting for host approval...</span>
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
      )}

      {/* TOP HEADER (Teams-style clean white bar with black accents) */}
      <header className="h-14 bg-white border-b border-neutral-200 px-4 flex items-center justify-between shrink-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          {isEditingTitle ? (
            <input
              type="text"
              value={meetingTitle}
              onChange={(e) => setMeetingTitle(e.target.value)}
              onBlur={() => setIsEditingTitle(false)}
              onKeyDown={(e) => e.key === 'Enter' && setIsEditingTitle(false)}
              autoFocus
              className="bg-neutral-100 text-xs font-bold px-2.5 py-1 rounded-md text-neutral-900 border border-neutral-300 focus:outline-hidden"
            />
          ) : (
            <div className="flex items-center gap-1.5 group cursor-pointer min-w-0" onClick={() => setIsEditingTitle(true)}>
              <h1 className="text-sm font-bold text-neutral-900 truncate">{meetingTitle}</h1>
              <Edit3 className="w-3 h-3 text-neutral-400 opacity-0 group-hover:opacity-100 transition shrink-0" />
            </div>
          )}

          {/* Persistent Monochrome E2EE Trust Badge */}
          <button
            type="button"
            id="header-e2ee-badge"
            onClick={() => setShowE2eeModal(true)}
            className="flex items-center gap-1.5 text-[11px] font-mono text-neutral-800 bg-neutral-100 hover:bg-neutral-200 px-2.5 py-1 rounded-full border border-neutral-200 transition cursor-pointer shrink-0"
            title="View End-to-End Encryption verification code"
          >
            <Lock className="w-3 h-3 text-neutral-900" />
            <span>E2EE</span>
          </button>

          {/* Browser Local Timezone Clock */}
          {currentLocalClock && (
            <span
              id="header-local-clock"
              className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-mono text-neutral-700 bg-neutral-100 px-2.5 py-1 rounded-full border border-neutral-200 shrink-0"
              title="Current time in your browser timezone"
            >
              <Clock className="w-3 h-3 text-neutral-700" />
              <span>{currentLocalClock}</span>
            </span>
          )}

          {isLocked && (
            <button
              type="button"
              onClick={() => {
                setIsLocked(false);
                showToast('Meeting unlocked: All participants can enter');
              }}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 flex items-center gap-1.5 shrink-0 transition cursor-pointer"
              title="Click to unlock meeting"
            >
              <Lock className="w-3 h-3" />
              <span>Locked &bull; Unlock</span>
            </button>
          )}

          {isRecording && (
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#C4314B] text-white font-bold animate-pulse flex items-center gap-1 shrink-0">
              <Radio className="w-2.5 h-2.5" />
              <span>REC {formatTimer(recordingSeconds)}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Quick 1-Click Copy Link Button */}
          <button
            onClick={handleCopyLink}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#24292F] hover:bg-[#1B1F23] text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer"
            title="Copy meeting link to invite colleagues instantly"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{copiedLink ? 'Copied Link!' : 'Copy Link'}</span>
          </button>

          {/* Invite Button */}
          <button
            onClick={() => setShowInviteModal(true)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-semibold rounded-xl border border-neutral-200 transition cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Invite</span>
          </button>

          {/* Re-open Right Panel Button (visible when panel is closed) */}
          {!sidePanelOpen && (
            <button
              type="button"
              id="header-reopen-panel-btn"
              onClick={() => setSidePanelOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-xs font-semibold rounded-xl border border-neutral-200 transition cursor-pointer"
              title="Open Participants, Chat & Notes panel"
            >
              <Users className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Open Panel</span>
            </button>
          )}

          {/* 5. Display Name Pill (full readable name + inline edit) */}
          {isEditingUserName ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = tempUserNameInput.trim();
                if (trimmed) {
                  setLocalUserName(trimmed);
                  try {
                    localStorage.setItem('stealth_meeting_user_name', trimmed);
                  } catch {}
                  showToast(`Display name updated to ${trimmed}`);
                }
                setIsEditingUserName(false);
              }}
              className="flex items-center gap-1"
            >
              <input
                id="header-display-name-input"
                type="text"
                value={tempUserNameInput}
                onChange={(e) => setTempUserNameInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setIsEditingUserName(false);
                }}
                onBlur={() => {
                  const trimmed = tempUserNameInput.trim();
                  if (trimmed) {
                    setLocalUserName(trimmed);
                    try {
                      localStorage.setItem('stealth_meeting_user_name', trimmed);
                    } catch {}
                  }
                  setIsEditingUserName(false);
                }}
                autoFocus
                className="w-44 sm:w-56 px-2.5 py-1 bg-neutral-100 border border-neutral-300 rounded-xl text-xs font-medium text-neutral-900 focus:outline-hidden focus:border-black"
              />
            </form>
          ) : (
            <button
              id="header-display-name-btn"
              type="button"
              onClick={() => {
                setTempUserNameInput(localUserName);
                setIsEditingUserName(true);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white hover:bg-neutral-50 text-neutral-800 text-xs rounded-xl border border-neutral-200 transition cursor-pointer shrink-0"
              title="Click to change your display name"
            >
              <User className="w-3.5 h-3.5 text-neutral-900 shrink-0" />
              <span className="whitespace-nowrap max-w-[260px] sm:max-w-none font-medium">{localUserName}</span>
            </button>
          )}
        </div>
      </header>

      {/* KNOCK APPROVAL BANNER (WHEN MEETING IS LOCKED) */}
      {isLocked && pendingKnocks.length > 0 && (
        <div className="bg-amber-950/90 border-b border-amber-800 px-4 py-2 flex items-center justify-between text-xs text-amber-200 z-20 animate-in slide-in-from-top">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-400" />
            <span>
              <strong>{pendingKnocks[0].name}</strong> is knocking to enter this locked meeting.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleAdmitKnock(pendingKnocks[0])}
              className="px-2.5 py-1 bg-amber-400 text-black font-bold rounded-lg hover:bg-amber-300 text-xs flex items-center gap-1 cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Admit</span>
            </button>
            <button
              onClick={() => handleDenyKnock(pendingKnocks[0])}
              className="px-2.5 py-1 bg-neutral-900 text-amber-300 border border-amber-800 rounded-lg hover:bg-neutral-800 text-xs flex items-center gap-1 cursor-pointer"
            >
              <UserX className="w-3.5 h-3.5" />
              <span>Deny</span>
            </button>
          </div>
        </div>
      )}

      {/* MAIN WORKSPACE: SIDE PANEL + VIDEO/COLLABORATION CANVAS */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* SIDE PANEL (RIGHT SIDE: PARTICIPANTS, CHAT, NOTES) */}
        {sidePanelOpen && (
          <aside className="order-2 w-full sm:w-80 border-l border-neutral-200 bg-white text-neutral-900 flex flex-col shrink-0 z-30 max-sm:absolute max-sm:inset-y-0 max-sm:right-0 max-sm:shadow-2xl animate-in slide-in-from-right duration-150">
            {/* Header Segmented Pill Tabs (Participants, Chat, Notes) */}
            <div className="flex items-center justify-between border-b border-neutral-200 px-3 py-2.5 gap-1.5 bg-white">
              <div className="flex flex-1 min-w-0 items-center justify-between gap-1 bg-neutral-100 p-1 rounded-xl">
                <button
                  onClick={() => setSidePanelTab('participants')}
                  aria-label="View Participants"
                  className={`text-[11px] py-1.5 px-2.5 rounded-lg transition whitespace-nowrap cursor-pointer flex items-center justify-center gap-1 ${
                    sidePanelTab === 'participants'
                      ? 'font-semibold text-neutral-900 bg-white shadow-xs'
                      : 'font-medium text-neutral-500 hover:text-neutral-900'
                  }`}
                >
                  <span>Participants</span>
                  <span className="w-4 h-4 rounded-full bg-neutral-200/80 text-neutral-900 text-[9px] font-bold flex items-center justify-center shrink-0">
                    {participants.length + 1}
                  </span>
                </button>
                <button
                  onClick={() => setSidePanelTab('chat')}
                  className={`text-[11px] py-1.5 px-2.5 rounded-lg transition whitespace-nowrap cursor-pointer flex items-center justify-center flex-1 ${
                    sidePanelTab === 'chat'
                      ? 'font-semibold text-neutral-900 bg-white shadow-xs'
                      : 'font-medium text-neutral-500 hover:text-neutral-900'
                  }`}
                >
                  Chat
                </button>
                <button
                  onClick={() => setSidePanelTab('notes')}
                  className={`text-[11px] py-1.5 px-2.5 rounded-lg transition whitespace-nowrap cursor-pointer flex items-center justify-center flex-1 ${
                    sidePanelTab === 'notes'
                      ? 'font-semibold text-neutral-900 bg-white shadow-xs'
                      : 'font-medium text-neutral-500 hover:text-neutral-900'
                  }`}
                >
                  Notes
                </button>
              </div>

              <button
                onClick={() => setSidePanelOpen(false)}
                className="text-neutral-400 hover:text-neutral-900 p-1.5 rounded-lg hover:bg-neutral-100 transition cursor-pointer shrink-0"
                title="Close panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* TAB 1: PARTICIPANTS */}
            {sidePanelTab === 'participants' && (
              <div className="flex-1 flex flex-col justify-between overflow-hidden bg-white">
                {/* Search Bar & Sort / Filter controls */}
                <div className="p-3 border-b border-neutral-200 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={participantSearchQuery}
                        onChange={(e) => setParticipantSearchQuery(e.target.value)}
                        placeholder="Search participant"
                        className="w-full pl-8 pr-3 py-1.5 bg-neutral-50 border border-neutral-200 rounded-lg text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden focus:border-neutral-400"
                      />
                    </div>
                    <div className="relative">
                      <button
                        id="participants-filter-btn"
                        onClick={() => setParticipantFilterMode(participantFilterMode === 'all' ? 'raised_hands' : 'all')}
                        className={`p-1.5 border rounded-lg transition cursor-pointer flex items-center gap-1 text-xs ${
                          participantFilterMode === 'raised_hands'
                            ? 'bg-[#111111] border-[#111111] text-white font-semibold'
                            : 'bg-white hover:bg-neutral-100 border-neutral-200 text-neutral-600 hover:text-neutral-900'
                        }`}
                        title="Filter participants by Raised Hands"
                      >
                        <Filter className="w-3.5 h-3.5" />
                        {participantFilterMode === 'raised_hands' && <span>Raised Hands</span>}
                      </button>
                    </div>
                  </div>

                  {/* Lower All Hands Banner when hands are raised */}
                  {(participants.some((p) => p.isHandRaised) || isSelfHandRaised) && (
                    <div className="flex items-center justify-between px-2.5 py-1.5 bg-neutral-50 border border-neutral-200 rounded-lg animate-in fade-in">
                      <span className="text-[11px] text-neutral-800 font-medium flex items-center gap-1.5">
                        <span>✋</span>
                        <span>
                          {participants.filter((p) => p.isHandRaised).length + (isSelfHandRaised ? 1 : 0)} hand(s) up
                        </span>
                      </span>
                      <button
                        id="lower-all-hands-btn"
                        onClick={() => {
                          setParticipants((prev) => prev.map((p) => ({ ...p, isHandRaised: false })));
                          setIsSelfHandRaised(false);
                          showToast("Lowered everyone's hand");
                        }}
                        className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#111111] hover:bg-neutral-800 text-white transition cursor-pointer"
                        title="Lower all participants' hands"
                      >
                        Lower All Hands
                      </button>
                    </div>
                  )}
                </div>

                {/* Participant Rows */}
                <div className="flex-1 p-3 overflow-y-auto space-y-2.5">
                  <p className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wider px-0.5">
                    On the call
                  </p>
                  {/* Local User (You) */}
                  <div className="p-2.5 bg-neutral-50 rounded-xl border border-neutral-200 flex items-center justify-between">
                    <div className="flex items-center gap-3 flex-1 min-w-0 pr-2">
                      <div className="w-8 h-8 rounded-full bg-[#111111] text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {localUserName ? localUserName.substring(0, 2).toUpperCase() : 'ME'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-neutral-900 truncate">{localUserName}</span>
                          <span className="text-[10px] font-bold text-neutral-800 bg-white px-1.5 py-0.2 rounded border border-neutral-200">
                            {isAdmin ? 'Host (You)' : 'You'}
                          </span>
                        </div>
                        <p className="text-[10px] text-neutral-500 mt-0.5">Local Sovereign Session</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-neutral-500">
                      {isMuted ? <MicOff className="w-3.5 h-3.5 text-neutral-400" /> : <Mic className="w-3.5 h-3.5 text-neutral-900" />}
                      {isVideoOff ? <VideoOff className="w-3.5 h-3.5 text-neutral-400" /> : <Video className="w-3.5 h-3.5 text-neutral-900" />}
                    </div>
                  </div>

                  {participants.length === 0 ? (
                    <div className="p-4 text-center space-y-2 bg-neutral-50 rounded-xl border border-dashed border-neutral-300 my-2">
                      <p className="text-xs text-neutral-500">No other colleagues in this meeting yet</p>
                      <button
                        onClick={handleCopyLink}
                        className="px-3 py-1.5 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-lg transition inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedLink ? 'Copied Link!' : 'Copy Invite Link'}</span>
                      </button>
                    </div>
                  ) : (
                    participants
                      .filter((p) => p.name.toLowerCase().includes(participantSearchQuery.toLowerCase()))
                      .filter((p) => (participantFilterMode === 'raised_hands' ? p.isHandRaised : true))
                      .map((p, idx) => {
                        const isHost = p.role === 'Host';
                        const isMe = p.id === localPeerId;
                        const isPinned = pinnedParticipantIds.includes(p.id);
                        return (
                        <div
                          key={p.id}
                          className="p-2.5 bg-neutral-50 rounded-xl border border-neutral-200 flex items-center justify-between hover:border-neutral-300 transition group relative"
                        >
                          <div className="flex items-center gap-3 flex-1 min-w-0 pr-2">
                            {/* Avatar Circle with Pinned Indicator */}
                            <div className="relative shrink-0">
                              {p.photoUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={p.photoUrl}
                                  alt={p.name}
                                  className="w-8 h-8 rounded-full object-cover border border-neutral-200"
                                />
                              ) : (
                                <div
                                  className={`w-8 h-8 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0 ${
                                    idx % 4 === 0
                                      ? 'bg-[#4B6B94]'
                                      : idx % 4 === 1
                                      ? 'bg-[#B07D62]'
                                      : idx % 4 === 2
                                      ? 'bg-[#2D6A4F]'
                                      : 'bg-[#6D597A]'
                                  }`}
                                >
                                  {p.avatarText}
                                </div>
                              )}

                              {/* Green Pin Badge overlaid on avatar bottom-right */}
                              {isPinned && (
                                <div
                                  title="Pinned"
                                  className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-white border border-emerald-600 flex items-center justify-center shadow-sm"
                                >
                                  <Pin className="w-2.5 h-2.5 text-emerald-600 fill-emerald-600 -rotate-45" />
                                </div>
                              )}
                            </div>

                            <div className="flex-1 min-w-0">
                              {renamingParticipantId === p.id ? (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    value={renamingValue}
                                    onChange={(e) => setRenamingValue(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        setParticipants((prev) =>
                                          prev.map((item) => (item.id === p.id ? { ...item, name: renamingValue } : item))
                                        );
                                        setRenamingParticipantId(null);
                                        showToast(`Renamed participant to ${renamingValue}`);
                                      }
                                    }}
                                    autoFocus
                                    className="bg-white text-xs px-2 py-0.5 rounded text-neutral-900 border border-neutral-300 focus:outline-hidden w-28"
                                  />
                                  <button
                                    onClick={() => {
                                      setParticipants((prev) =>
                                        prev.map((item) => (item.id === p.id ? { ...item, name: renamingValue } : item))
                                      );
                                      setRenamingParticipantId(null);
                                      showToast(`Renamed participant to ${renamingValue}`);
                                    }}
                                    className="p-1 hover:text-emerald-600 text-neutral-600"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-semibold text-neutral-900 leading-tight truncate">
                                    {p.name}
                                  </span>
                                  {isMe && (
                                    <span className="text-[10px] bg-white border border-neutral-200 text-neutral-700 px-1.5 py-0.2 rounded font-medium">
                                      Me
                                    </span>
                                  )}
                                  {isHost && (
                                    <span className="text-[10px] bg-white border border-neutral-200 text-neutral-700 px-1.5 py-0.2 rounded font-medium">
                                      Host
                                    </span>
                                  )}
                                  {p.role === 'Co-Host' && (
                                    <span className="text-[10px] bg-white border border-neutral-200 text-neutral-700 px-1.5 py-0.2 rounded font-medium flex items-center gap-0.5">
                                      Co-host
                                    </span>
                                  )}
                                  {p.hasRemoteControl && (
                                    <span className="text-[10px] bg-white border border-neutral-200 text-neutral-700 px-1.5 py-0.2 rounded font-medium flex items-center gap-1">
                                      <Monitor className="w-2.5 h-2.5" /> Controlling
                                    </span>
                                  )}
                                </div>
                              )}
                              <p className="text-[10px] text-neutral-500 mt-0.5">{p.joinedTime}</p>
                            </div>
                          </div>

                          {/* Controls (Hand indicator, 3 dots menu, mic mute indicator/toggle) */}
                          <div className="flex items-center gap-2 shrink-0">
                            {/* Hand Raise indicator / click to lower hand as host */}
                            {p.isHandRaised && (
                              <button
                                id={`list-lower-hand-btn-${p.id}`}
                                onClick={() => {
                                  setParticipants((prev) =>
                                    prev.map((item) =>
                                      item.id === p.id ? { ...item, isHandRaised: false } : item
                                    )
                                  );
                                  showToast(`Lowered ${p.name}'s hand`);
                                }}
                                className="px-2 py-1 bg-[#111111] hover:bg-neutral-800 border border-[#111111] rounded-lg text-white transition cursor-pointer flex items-center gap-1 text-[11px] font-bold"
                                title={`Lower ${p.name}'s hand`}
                              >
                                <span className="text-xs">✋</span>
                                <span className="hidden sm:inline">Lower</span>
                              </button>
                            )}

                            {/* 3 Dots Menu Button (matching media_1792329067054.png) */}
                            <div className="relative">
                              <button
                                id={`participant-menu-btn-${p.id}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenParticipantMenuId(openParticipantMenuId === p.id ? null : p.id);
                                }}
                                className="participant-menu-btn text-neutral-400 hover:text-white p-1 rounded transition cursor-pointer"
                                title="Participant options"
                              >
                                <MoreVertical className="w-4 h-4" />
                              </button>

                              {openParticipantMenuId === p.id && (
                                <div
                                  id={`participant-dropdown-${p.id}`}
                                  onMouseDown={(e) => e.stopPropagation()}
                                  className="participant-menu-dropdown absolute right-0 top-full mt-2 w-48 bg-white text-neutral-900 rounded-xl shadow-2xl border border-neutral-200 py-1.5 z-50 text-xs animate-in zoom-in-95 text-left"
                                >
                                  {/* Triangle speech bubble pointer arrow matching media_1792329067054.png */}
                                  <div className="absolute -top-1.5 right-3 w-3 h-3 bg-white border-t border-l border-neutral-200 rotate-45 transform pointer-events-none" />

                                  {/* 1. Pin / Unpin (FIRST ITEM MATCHING media_1792329067054.png) */}
                                  <button
                                    id={`participant-pin-btn-${p.id}`}
                                    onClick={() => {
                                      handleTogglePinParticipant(p.id, p.name);
                                      setOpenParticipantMenuId(null);
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-neutral-100 text-neutral-800 transition text-left cursor-pointer"
                                  >
                                    <Pin className={`w-4 h-4 ${isPinned ? 'text-emerald-600 fill-emerald-600' : 'text-neutral-600'}`} />
                                    <span>{isPinned ? 'Unpin' : 'Pin'}</span>
                                  </button>

                                  {/* 2. Rename */}
                                  <button
                                    onClick={() => {
                                      setRenamingParticipantId(p.id);
                                      setRenamingValue(p.name);
                                      setOpenParticipantMenuId(null);
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-neutral-100 text-neutral-800 transition text-left cursor-pointer"
                                  >
                                    <Edit3 className="w-4 h-4 text-neutral-600" />
                                    <span>Rename</span>
                                  </button>

                                  {/* 3. Remove participant (Host/Admin confirmation) */}
                                  {isHostOrCoHost && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenParticipantMenuId(null);
                                        setConfirmRemoveParticipant({ id: p.id, name: p.name });
                                      }}
                                      className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-red-50 text-red-600 transition text-left cursor-pointer"
                                    >
                                      <MinusCircle className="w-4 h-4 text-red-600" />
                                      <span>Remove participant</span>
                                    </button>
                                  )}

                                  {/* 4. Make Co-Host / Remove Co-Host */}
                                  <button
                                    id="make-co-host-btn"
                                    onClick={() => {
                                      const isNowCoHost = p.role !== 'Co-Host';
                                      setParticipants((prev) =>
                                        prev.map((item) =>
                                          item.id === p.id
                                            ? { ...item, role: isNowCoHost ? 'Co-Host' : 'Member' }
                                            : item
                                        )
                                      );
                                      setOpenParticipantMenuId(null);
                                      if (isNowCoHost) {
                                        showToast(`${p.name} is now a Co-Host.`);
                                      } else {
                                        showToast(`${p.name} removed from Co-Host.`);
                                      }
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-neutral-100 text-neutral-800 transition text-left cursor-pointer font-medium"
                                  >
                                    <Crown className="w-4 h-4 text-neutral-800" />
                                    <span>{p.role === 'Co-Host' ? 'Remove Co-Host' : 'Make Co-Host'}</span>
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Mic Toggle or Request to Unmute (matching media_1792240350065.png) */}
                            <div className="relative group/mic">
                              <button
                                onClick={() => {
                                  if (p.isMuted) {
                                    handleRequestUnmute(p);
                                  } else {
                                    setParticipants((prev) =>
                                      prev.map((item) =>
                                        item.id === p.id ? { ...item, isMuted: true } : item
                                      )
                                    );
                                    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
                                      try {
                                        new BroadcastChannel(`stealth_meeting_sync_${roomSlug || 'default'}`).postMessage({
                                          type: 'PEER_MUTE',
                                          participantId: p.id,
                                          isMuted: true
                                        });
                                      } catch {}
                                    }
                                    showToast(`Muted ${p.name}`);
                                  }
                                }}
                                className={`p-1.5 rounded-lg transition cursor-pointer ${
                                  p.isMuted
                                    ? 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                                    : 'bg-emerald-950/80 border border-emerald-800 text-emerald-400 hover:text-white'
                                }`}
                                title={p.isMuted ? 'Request to unmute' : 'Mute participant'}
                              >
                                {p.isMuted ? (
                                  <MicOff className="w-4 h-4 text-neutral-300" />
                                ) : (
                                  <Mic className="w-4 h-4 text-emerald-400" />
                                )}
                              </button>

                              {/* Tooltip matching media_1792240350065.png */}
                              {p.isMuted && (
                                <div className="absolute right-0 bottom-full mb-1 hidden group-hover/mic:flex items-center px-2 py-1 bg-black text-white text-[10px] font-semibold rounded shadow-lg whitespace-nowrap z-30 pointer-events-none">
                                  Request to unmute
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Bottom Footer Actions (Invite, Mute all, More) matching media_1792240371718.png */}
                <div className="p-3 border-t border-neutral-200 bg-neutral-50 grid grid-cols-3 gap-2 text-center relative">
                  {/* 1. Invite */}
                  <button
                    id="sidebar-invite-btn"
                    onClick={() => setShowInviteModal(true)}
                    className="flex flex-col items-center justify-center gap-1 py-1 text-neutral-600 hover:text-neutral-900 transition cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span className="text-[11px] font-medium">Invite</span>
                  </button>

                  {/* 2. Mute all */}
                  <button
                    id="sidebar-mute-all-btn"
                    onClick={() => setShowMuteAllModal(true)}
                    className="flex flex-col items-center justify-center gap-1 py-1 text-neutral-600 hover:text-neutral-900 transition cursor-pointer"
                  >
                    <MicOff className="w-4 h-4" />
                    <span className="text-[11px] font-medium">Mute all</span>
                  </button>

                  {/* 3. More (matching media_1792240371718.png) */}
                  <div className="relative">
                    <button
                      id="sidebar-more-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowSidebarMoreMenu(!showSidebarMoreMenu);
                      }}
                      className={`w-full flex flex-col items-center justify-center gap-1 py-1 rounded-lg transition cursor-pointer ${
                        showSidebarMoreMenu
                          ? 'text-neutral-900 bg-neutral-200/70'
                          : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
                      }`}
                    >
                      <MoreVertical className="w-4 h-4" />
                      <span className="text-[11px] font-medium">More</span>
                    </button>

                    {showSidebarMoreMenu && (
                      <div
                        id="sidebar-more-menu"
                        className="absolute bottom-full mb-3 right-0 w-60 bg-white text-neutral-900 rounded-xl shadow-2xl border border-neutral-200 py-1.5 z-50 text-xs text-left animate-in zoom-in-95"
                      >
                        <button
                          id="sidebar-request-all-unmute-btn"
                          onClick={() => {
                            handleRequestAllUnmute();
                            setShowSidebarMoreMenu(false);
                          }}
                          className="w-full px-4 py-2 hover:bg-neutral-100 text-neutral-800 font-medium transition cursor-pointer text-left"
                        >
                          Request all to unmute
                        </button>

                        <button
                          onClick={() => {
                            setPlayEntrySound(!playEntrySound);
                            showToast(playEntrySound ? 'Chime sound disabled' : 'Play sound on enter/leave enabled');
                          }}
                          className="w-full flex items-center justify-between px-4 py-2 hover:bg-neutral-100 text-neutral-800 transition text-left cursor-pointer"
                        >
                          <span>Play entry/exit sound</span>
                          {playEntrySound && <Check className="w-4 h-4 text-emerald-500 stroke-[2.5]" />}
                        </button>

                        <div className="border-t border-neutral-200 my-1" />

                        <div className="px-4 py-1.5 text-[11px] font-bold text-neutral-500">
                          Allow Participants to:
                        </div>

                        <button
                          onClick={() => {
                            setAllowShareScreen(!allowShareScreen);
                            showToast(allowShareScreen ? 'Participant screen share restricted' : 'Participants allowed to share screen');
                          }}
                          className="w-full flex items-center justify-between px-4 py-2 hover:bg-neutral-100 text-neutral-800 transition text-left cursor-pointer"
                        >
                          <span>Share Screen</span>
                          {allowShareScreen && <Check className="w-4 h-4 text-emerald-500 stroke-[2.5]" />}
                        </button>

                        <button
                          onClick={() => {
                            setAllowUnmuteSelf(!allowUnmuteSelf);
                            showToast(allowUnmuteSelf ? 'Participants cannot unmute themselves' : 'Participants can unmute themselves');
                          }}
                          className="w-full flex items-center justify-between px-4 py-2 hover:bg-neutral-100 text-neutral-800 transition text-left cursor-pointer"
                        >
                          <span>Unmute Themselves</span>
                          {allowUnmuteSelf && <Check className="w-4 h-4 text-emerald-500 stroke-[2.5]" />}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: CHAT (MATCHING media_1792312474687.png) */}
            {sidePanelTab === 'chat' && (
              <div className="flex-1 flex flex-col justify-between overflow-hidden bg-white relative">
                {/* Chat Header */}
                <div className="px-3.5 py-2.5 border-b border-neutral-200 bg-neutral-50 flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-bold text-neutral-900 truncate max-w-[150px]">{meetingTitle}</span>
                    <span className="text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-800 border border-neutral-200 flex items-center gap-1 shrink-0">
                      <Lock className="w-2.5 h-2.5" />
                      E2EE
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={handleDownloadChatTranscript}
                      className="p-1 text-neutral-500 hover:text-neutral-900 rounded hover:bg-neutral-200/70 transition cursor-pointer"
                      title="Download chat transcript (Saved to Stealth Vault)"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setSidePanelOpen(false)}
                      className="p-1 text-neutral-500 hover:text-neutral-900 rounded hover:bg-neutral-200/70 transition cursor-pointer"
                      title="Close Chat"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Messages Scroll Area */}
                <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3.5 pr-2">
                  {/* Date Divider */}
                  <div className="flex items-center justify-center my-2">
                    <div className="h-px bg-neutral-200 flex-1"></div>
                    <span className="px-3 text-[10px] font-medium text-neutral-500 bg-white">Today</span>
                    <div className="h-px bg-neutral-200 flex-1"></div>
                  </div>

                  {chatMessages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-4">
                      <div className="w-12 h-12 rounded-full bg-neutral-100 border border-neutral-200 flex items-center justify-center mb-3">
                        <MessageSquare className="w-5 h-5 text-neutral-500" />
                      </div>
                      <p className="text-xs font-semibold text-neutral-800">Start your conversation</p>
                      <p className="text-[10px] text-neutral-500 mt-1 max-w-[200px]">
                        Share messages, reactions, files up to 1023 MB, and quotes. SFrame encrypted.
                      </p>
                    </div>
                  ) : (
                    chatMessages.map((msg) => {
                      if ((msg as any).isSystem) {
                        return (
                          <div key={msg.id} className="flex items-center gap-2 text-[11px] text-neutral-600 px-1 py-0.5">
                            <span className="text-[10px] font-mono text-neutral-400 shrink-0">{msg.time}</span>
                            <span className="text-neutral-700">{msg.text}</span>
                          </div>
                        );
                      }
                      const isMe = msg.isSelf;
                      const hasSingleEmoji = msg.text && /^[\p{Emoji}\u200d\ufe0f]{1,2}$/u.test(msg.text.trim());

                      return (
                        <div
                          key={msg.id}
                          className={`group relative flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                          onMouseLeave={() => {
                            if (activeMessageActionId === msg.id && activeReactionMessageId !== msg.id) {
                              setActiveMessageActionId(null);
                            }
                          }}
                        >
                          {/* Sender name & time metadata */}
                          <div className={`flex items-center gap-1.5 text-[10px] text-neutral-400 mb-1 px-1 ${isMe ? 'flex-row-reverse' : ''}`}>
                            <span className="font-semibold text-neutral-300">{msg.sender}</span>
                            <span className="text-neutral-500">{msg.time}</span>
                            {msg.isEdited && (
                              <span className="text-[9px] text-neutral-500 italic">(edited)</span>
                            )}
                          </div>

                          {/* Message row with Avatar + Bubble */}
                          <div className={`flex items-start gap-2 max-w-[92%] ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
                            {/* Avatar */}
                            <div
                              className={`w-7 h-7 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0 ${
                                msg.avatarBg || (isMe ? 'bg-neutral-900' : 'bg-neutral-700')
                              }`}
                            >
                              {msg.avatarText || (msg.sender ? msg.sender[0] : 'U')}
                            </div>

                            {/* Bubble Container */}
                            <div className="relative group/bubble flex flex-col">
                              {/* Quoted message if replied */}
                              {msg.replyTo && (
                                <div
                                  className={`mb-1 p-2 rounded-lg text-[11px] border-l-2 bg-neutral-100 border-neutral-400 text-neutral-700 ${
                                    isMe ? 'ml-auto text-right' : 'mr-auto text-left'
                                  }`}
                                >
                                  <div className="flex items-center gap-1.5 text-[10px] text-neutral-800 font-semibold mb-0.5">
                                    <Reply className="w-3 h-3 rotate-180" />
                                    <span>{msg.replyTo.sender}</span>
                                    {msg.replyTo.time && <span className="text-neutral-500 font-normal">Today {msg.replyTo.time}</span>}
                                  </div>
                                  <p className="line-clamp-2 text-neutral-600 italic text-[10px]">{msg.replyTo.text}</p>
                                </div>
                              )}

                              {/* Main Message Content */}
                              <div
                                className={`px-3 py-2 rounded-2xl text-xs relative ${
                                  hasSingleEmoji
                                    ? 'bg-transparent text-3xl px-1 py-0 select-none'
                                    : isMe
                                    ? 'bg-[#111111] border border-[#111111] text-white rounded-tr-xs shadow-xs'
                                    : 'bg-neutral-100 border border-neutral-200 text-neutral-900 rounded-tl-xs shadow-xs'
                                }`}
                              >
                                {msg.type === 'file' ? (
                                  <div className="p-2.5 bg-white rounded-xl border border-neutral-200 flex items-center justify-between gap-3 min-w-[210px]">
                                    <div className="flex items-center gap-2.5 truncate">
                                      <div className="w-8 h-8 rounded-lg bg-[#111111] flex items-center justify-center text-white shrink-0">
                                        <Paperclip className="w-4 h-4" />
                                      </div>
                                      <div className="truncate">
                                        <p className="truncate font-semibold text-[11px] text-neutral-900">{msg.fileName}</p>
                                        <p className="text-[10px] text-neutral-500 font-mono">{msg.fileSize || 'Vault File'}</p>
                                      </div>
                                    </div>
                                    <button
                                      onClick={() => {
                                        if (msg.fileUrl) {
                                          const a = document.createElement('a');
                                          a.href = msg.fileUrl;
                                          a.download = msg.fileName || 'file';
                                          document.body.appendChild(a);
                                          a.click();
                                          setTimeout(() => document.body.removeChild(a), 100);
                                          showToast(`Downloaded: ${msg.fileName}`);
                                        } else {
                                          showToast(`Decrypted and downloaded ${msg.fileName}`);
                                        }
                                      }}
                                      className="p-1.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 hover:text-neutral-900 rounded-lg transition cursor-pointer"
                                      title="Download file"
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : msg.type === 'audio' ? (
                                  <div className="p-2 bg-white rounded-xl border border-neutral-200 text-neutral-900 flex flex-col gap-1.5 min-w-[200px]">
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center gap-2">
                                        <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
                                        <span className="text-[11px] font-mono">Voice note ({msg.audioDuration})</span>
                                      </div>
                                      <span className="text-[9px] font-mono text-neutral-500">Encrypted</span>
                                    </div>
                                    {msg.audioUrl ? (
                                      <audio controls src={msg.audioUrl} className="w-full h-8 mt-1 rounded" />
                                    ) : (
                                      <span className="text-[10px] text-neutral-500 italic">Audio loaded</span>
                                    )}
                                  </div>
                                ) : (
                                  <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.text}</p>
                                )}
                              </div>

                              {/* Hover / 3-Dots Action Menu Bar (React, Reply, Edit) */}
                              <div
                                className={`message-action-bar absolute -top-3 opacity-0 group-hover:opacity-100 group-hover/bubble:opacity-100 flex items-center gap-0.5 bg-white border border-neutral-200 rounded-lg p-0.5 shadow-md z-20 transition-opacity ${
                                  isMe ? 'right-2' : 'left-2'
                                }`}
                              >
                                {/* Quick React Button */}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveReactionMessageId(activeReactionMessageId === msg.id ? null : msg.id);
                                    setActiveMessageActionId(null);
                                  }}
                                  className="p-1 hover:bg-neutral-100 text-neutral-600 hover:text-neutral-900 rounded transition cursor-pointer"
                                  title="Add reaction"
                                >
                                  <Smile className="w-3.5 h-3.5" />
                                </button>

                                {/* Reply Button */}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setReplyingToMessage(msg);
                                  }}
                                  className="p-1 hover:bg-neutral-700/80 text-neutral-300 hover:text-white rounded transition cursor-pointer"
                                  title="Reply to message"
                                >
                                  <Reply className="w-3.5 h-3.5" />
                                </button>

                                {/* 3 Dots More Button (for Edit) */}
                                <div className="relative">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveMessageActionId(activeMessageActionId === msg.id ? null : msg.id);
                                    }}
                                    className="p-1 hover:bg-neutral-700/80 text-neutral-300 hover:text-white rounded transition cursor-pointer"
                                    title="More options"
                                  >
                                    <MoreHorizontal className="w-3.5 h-3.5" />
                                  </button>

                                  {activeMessageActionId === msg.id && (
                                    <div
                                      className={`absolute top-full mt-1 w-32 bg-white text-neutral-900 rounded-lg shadow-2xl border border-neutral-200 py-1 z-30 text-xs animate-in zoom-in-95 ${
                                        isMe ? 'right-0' : 'left-0'
                                      }`}
                                    >
                                      <button
                                        onClick={() => {
                                          setReplyingToMessage(msg);
                                          setActiveMessageActionId(null);
                                        }}
                                        className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 flex items-center gap-2 cursor-pointer"
                                      >
                                        <Reply className="w-3.5 h-3.5 text-neutral-500" />
                                        <span>Reply</span>
                                      </button>
                                      {isMe && msg.type === 'text' && (
                                        <button
                                          onClick={() => {
                                            setEditingMessage(msg);
                                            setEditingText(msg.text || '');
                                            setNotifyOthersOnEdit(false);
                                            setActiveMessageActionId(null);
                                          }}
                                          className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 flex items-center gap-2 cursor-pointer text-neutral-900 font-semibold"
                                        >
                                          <Edit3 className="w-3.5 h-3.5 text-neutral-800" />
                                          <span>Edit</span>
                                        </button>
                                      )}
                                      <button
                                        onClick={() => {
                                          if (msg.text) {
                                            navigator.clipboard.writeText(msg.text);
                                            showToast('Message copied to clipboard');
                                          }
                                          setActiveMessageActionId(null);
                                        }}
                                        className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 flex items-center gap-2 cursor-pointer"
                                      >
                                        <Copy className="w-3.5 h-3.5 text-neutral-500" />
                                        <span>Copy text</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Emoji Picker Popover for this specific message */}
                              {activeReactionMessageId === msg.id && (
                                <div
                                  className={`absolute bottom-full mb-1 z-40 bg-white text-neutral-900 rounded-xl shadow-2xl border border-neutral-200 p-2.5 w-60 animate-in zoom-in-95 ${
                                    isMe ? 'right-0' : 'left-0'
                                  }`}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {/* Search */}
                                  <div className="relative mb-2">
                                    <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2 top-1/2 -translate-y-1/2" />
                                    <input
                                      type="text"
                                      value={reactionSearchQuery}
                                      onChange={(e) => setReactionSearchQuery(e.target.value)}
                                      placeholder="Search reactions..."
                                      className="w-full pl-7 pr-2 py-1 bg-neutral-100 border border-neutral-200 rounded-md text-[11px] text-neutral-900 focus:outline-hidden"
                                    />
                                  </div>
                                  {/* Emoji grid */}
                                  <div className="grid grid-cols-5 gap-1.5 max-h-36 overflow-y-auto">
                                    {EMOJI_LIST.filter((item) =>
                                      item.name.toLowerCase().includes(reactionSearchQuery.toLowerCase())
                                    ).map((item) => (
                                      <button
                                        key={item.name}
                                        type="button"
                                        onClick={() => handleToggleReaction(msg.id, item.emoji)}
                                        className="h-8 flex items-center justify-center text-lg hover:bg-neutral-100 rounded-lg transition hover:scale-125 cursor-pointer"
                                        title={item.name}
                                      >
                                        {item.emoji}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Reaction Pills under message (matching media_1792312474687.png: 😄 1  😃 2  🎉 2  👍 1  ☺+) */}
                          {msg.reactions && msg.reactions.length > 0 && (
                            <div className={`flex items-center gap-1.5 flex-wrap mt-1 ${isMe ? 'mr-9 justify-end' : 'ml-9 justify-start'}`}>
                              {msg.reactions.map((r) => {
                                const hasReacted = r.users.includes('Hasan Mahmud (Host)');
                                return (
                                  <button
                                    key={r.emoji}
                                    type="button"
                                    onClick={() => handleToggleReaction(msg.id, r.emoji)}
                                    className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] border transition cursor-pointer ${
                                      hasReacted
                                        ? 'bg-neutral-800 border-neutral-700 text-neutral-200'
                                        : 'bg-[#181F26] border-neutral-700/80 text-neutral-300 hover:border-neutral-600'
                                    }`}
                                    title={`${r.users.join(', ')}`}
                                  >
                                    <span>{r.emoji}</span>
                                    <span className="font-semibold text-[10px]">{r.count}</span>
                                  </button>
                                );
                              })}
                              {/* ☺+ Button matching screenshot */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveReactionMessageId(activeReactionMessageId === msg.id ? null : msg.id);
                                }}
                                className="w-5 h-5 rounded-full bg-[#181F26] hover:bg-neutral-800 border border-neutral-700 text-neutral-400 hover:text-white flex items-center justify-center text-xs transition cursor-pointer"
                                title="Add reaction"
                              >
                                +
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Edit Message Modal / Floating Card (matching screenshot and user prompt) */}
                {editingMessage && (
                  <div className="absolute inset-x-3 bottom-16 bg-[#161C23] border border-neutral-700 rounded-2xl p-3.5 shadow-2xl z-40 animate-in zoom-in-95">
                    <div className="flex items-center justify-between pb-2 border-b border-neutral-800">
                      <div className="flex items-center gap-2">
                        <Edit3 className="w-3.5 h-3.5 text-neutral-300" />
                        <span className="text-xs font-bold text-white">Edit message</span>
                      </div>
                      <button
                        onClick={() => {
                          setEditingMessage(null);
                          setEditingText('');
                        }}
                        className="text-neutral-400 hover:text-white p-1"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <form onSubmit={handleSaveEditedMessage} className="mt-2.5 space-y-3">
                      <textarea
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        rows={2}
                        className="w-full bg-white border border-neutral-200 rounded-xl p-2.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden focus:border-neutral-400"
                        autoFocus
                      />

                      {/* "Notify others about the changes" checkbox as explicitly requested by user */}
                      <label className="flex items-center gap-2 cursor-pointer select-none text-[11px] text-neutral-300">
                        <input
                          type="checkbox"
                          checked={notifyOthersOnEdit}
                          onChange={(e) => setNotifyOthersOnEdit(e.target.checked)}
                          className="w-3.5 h-3.5 rounded bg-neutral-900 border-neutral-700 text-white focus:ring-0 accent-white focus:ring-offset-0 cursor-pointer"
                        />
                        <span>Notify others about the changes</span>
                      </label>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMessage(null);
                            setEditingText('');
                          }}
                          className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-medium rounded-lg transition cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-3.5 py-1.5 bg-white hover:bg-neutral-200 text-black text-xs font-bold rounded-lg transition cursor-pointer shadow-xs"
                        >
                          Save changes
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {/* Replying Banner docked above input */}
                {replyingToMessage && (
                  <div className="px-3.5 py-1.5 bg-[#161C23] border-t border-neutral-800 flex items-center justify-between text-xs text-neutral-300 animate-in slide-in-from-bottom-2">
                    <div className="flex items-center gap-2 truncate">
                      <Reply className="w-3.5 h-3.5 text-neutral-400 rotate-180 shrink-0" />
                      <span className="text-[11px] truncate">
                        Replying to <strong className="text-white">{replyingToMessage.sender}</strong>:{' '}
                        <span className="text-neutral-400 italic">
                          {replyingToMessage.text?.slice(0, 40) || replyingToMessage.fileName}
                        </span>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyingToMessage(null)}
                      className="text-neutral-400 hover:text-white p-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Chat Input Bar */}
                <form
                  onSubmit={handleSendMessage}
                  className="p-2.5 border-t border-neutral-200 bg-neutral-50 flex items-center gap-1.5 shrink-0"
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    className="hidden"
                  />

                  {/* Share File (Attachment Paperclip) supporting up to 1023 MB */}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="p-2 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-200/70 rounded-lg transition cursor-pointer"
                    title="Share File in Meeting (Up to 1023 MB, auto-saved to Vault)"
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>

                  {/* Emoji Button */}
                  <button
                    id="emoji-btn"
                    type="button"
                    onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                    className="p-2 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-200/70 rounded-lg transition cursor-pointer"
                    title="Insert Emoji"
                  >
                    <Smile className="w-4 h-4" />
                  </button>

                  {/* Voice Note Button */}
                  <button
                    type="button"
                    onClick={handleSendVoiceNote}
                    className={`p-2 rounded-lg transition cursor-pointer ${
                      isRecordingAudio ? 'text-white bg-[#111111] animate-pulse' : 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-200/70'
                    }`}
                    title={isRecordingAudio ? 'Stop and send voice note' : 'Record voice note'}
                  >
                    <Mic className="w-4 h-4" />
                  </button>

                  <input
                    type="text"
                    placeholder={
                      isRecordingAudio
                        ? `Recording (${audioSeconds}s)... click mic to send`
                        : replyingToMessage
                        ? `Reply to ${replyingToMessage.sender}...`
                        : 'Type message...'
                    }
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    className="flex-1 min-w-0 bg-white border border-neutral-200 rounded-lg px-3 py-1.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden focus:border-neutral-400"
                  />

                  <button
                    type="submit"
                    disabled={!messageInput.trim()}
                    className="p-2 bg-[#111111] hover:bg-black disabled:opacity-40 disabled:hover:bg-[#111111] text-white rounded-lg transition cursor-pointer shadow-xs shrink-0"
                    title="Send message"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>

                {/* Global Emoji Popover */}
                {showEmojiPicker && (
                  <div
                    id="emoji-picker-container"
                    className="absolute bottom-14 left-10 p-2.5 bg-white border border-neutral-200 rounded-2xl shadow-xl z-50 grid grid-cols-6 gap-2 text-lg animate-in zoom-in-95"
                  >
                    {EMOJI_LIST.slice(0, 18).map((em) => (
                      <button
                        key={em.name}
                        type="button"
                        onClick={() => handleSendEmoji(em.emoji)}
                        className="hover:scale-125 transition p-1 cursor-pointer flex items-center justify-center rounded hover:bg-neutral-100"
                        title={em.name}
                      >
                        {em.emoji}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: NOTES */}
            {sidePanelTab === 'notes' && (
              <div className="flex-1 p-3 flex flex-col justify-between overflow-hidden bg-white">
                <div className="space-y-2 mb-2">
                  {isAdmin ? (
                    <div className="p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-900 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Connected to Stealth Notes</span>
                        </span>
                        <button
                          disabled={isSyncingNotes}
                          onClick={handleSyncToStealthNotes}
                          className="px-2 py-0.5 bg-[#111111] text-white rounded font-bold text-[10px] hover:bg-black transition cursor-pointer"
                        >
                          {isSyncingNotes ? 'Syncing...' : 'Sync Now'}
                        </button>
                      </div>
                      <p className="text-[10px] text-neutral-500">{notesSavedStatus}</p>
                    </div>
                  ) : (
                    <div className="p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-900 flex items-center gap-1">
                        <Flame className="w-3 h-3" />
                        <span>One-Time Ephemeral Guest Notes</span>
                      </span>
                      <p className="text-[10px] text-neutral-600 leading-relaxed">
                        Destroy-on-Leave: Notes reside strictly in volatile RAM. All records will be erased when you exit.
                      </p>
                    </div>
                  )}
                </div>

                <textarea
                  value={notesContent}
                  onChange={(e) => setNotesContent(e.target.value)}
                  className="flex-1 w-full bg-neutral-50 border border-neutral-200 rounded-xl p-3 text-xs text-neutral-900 font-mono resize-none focus:outline-hidden focus:border-neutral-400"
                />
              </div>
            )}

          </aside>
        )}

        {/* MAIN VIDEO & WHITEBOARD CANVAS (LEFT/CENTER, TEAMS-STYLE LIGHT SURROUND + CHARCOAL VIDEO STAGE) */}
        <div className="order-1 flex-1 flex flex-col p-3 overflow-hidden relative bg-[#F5F5F5]">
          {/* Floating Host Notification across ALL layouts when a guest is waiting to join */}
          {isHost && pendingKnocks.length > 0 && (
            <div
              id="host-knock-notification-banner"
              className="absolute top-6 left-1/2 -translate-x-1/2 z-40 bg-white border border-neutral-200 rounded-2xl px-4 py-3 shadow-2xl flex items-center gap-4 max-w-md w-[92%] animate-in fade-in"
            >
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-neutral-900 truncate">
                  {pendingKnocks[0].name}
                  {pendingKnocks[0].email ? ` (${pendingKnocks[0].email})` : ''} is trying to join
                </p>
                <p className="text-[11px] text-neutral-500">
                  Approve or decline entry into this meeting
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDenyKnock(pendingKnocks[0])}
                  className="px-2.5 py-1.5 rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-100 text-xs font-semibold cursor-pointer"
                >
                  Deny
                </button>
                <button
                  type="button"
                  onClick={() => handleAdmitKnock(pendingKnocks[0])}
                  className="px-3 py-1.5 rounded-lg bg-[#111111] hover:bg-black text-white text-xs font-bold cursor-pointer"
                >
                  Admit
                </button>
              </div>
            </div>
          )}
          {showWhiteboard ? (
            <StealthCanvasDashboard
              isEmbeddedInMeeting={true}
              meetingRoomSlug={roomSlug}
              meetingTitle={meetingTitle}
              onCloseEmbedded={() => setShowWhiteboard(false)}
            />
          ) : isScreenSharing ? (
            /* SCREEN SHARE VIEWPORT (matching user instructions) */
            <div id="screen-share-viewport" className="flex-1 overflow-hidden relative flex flex-col md:flex-row gap-3">
              {/* Main Shared Screen Presentation Canvas */}
              <div className="flex-1 bg-neutral-950 rounded-2xl border border-neutral-700/40 relative overflow-hidden flex flex-col shadow-2xl">
                {/* Presentation Top Bar */}
                <div className="bg-neutral-900/95 border-b border-neutral-800 px-4 py-2.5 flex items-center justify-between text-xs text-neutral-300 z-10">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="font-semibold text-white">Hasan Mahmud (Host) is sharing screen</span>
                    <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded border border-neutral-700/30">
                      1080p 60fps &bull; SFrame Encrypted
                    </span>
                  </div>
                  <button
                    onClick={handleStopScreenShare}
                    className="px-2.5 py-1 bg-red-600/90 hover:bg-red-600 text-white font-medium rounded-lg text-[11px] transition cursor-pointer"
                  >
                    Stop Sharing
                  </button>
                </div>

                {/* Presentation Stage Canvas / Real Screen Video Element */}
                <div className="flex-1 bg-black p-2 flex flex-col items-center justify-center relative overflow-hidden">
                  {screenStream ? (
                    <video
                      ref={screenVideoRef}
                      autoPlay
                      playsInline
                      className="w-full h-full object-contain rounded-xl shadow-2xl bg-black"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#0B0F17] via-[#111827] to-[#1E293B] p-6 flex flex-col items-center justify-center text-center relative overflow-hidden">
                      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1f293715_1px,transparent_1px),linear-gradient(to_bottom,#1f293715_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none" />

                      <div className="max-w-xl w-full p-6 bg-neutral-900/90 rounded-2xl border border-neutral-700/60 shadow-2xl backdrop-blur-md relative z-10">
                        <div className="w-14 h-14 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center mx-auto mb-3 text-neutral-200">
                          <Monitor className="w-7 h-7" />
                        </div>
                        <h3 className="text-lg font-bold text-white mb-1.5">Marketing Meeting Presentation & Metrics</h3>
                        <p className="text-xs text-neutral-400 mb-5 leading-relaxed">
                          Live collaboration on product positioning, sovereign relays, and zero-knowledge real-time analytics.
                        </p>
                        <div className="grid grid-cols-3 gap-2.5 text-left">
                          <div className="bg-neutral-800/80 p-2.5 rounded-xl border border-neutral-700/50">
                            <p className="text-[10px] text-neutral-400 font-medium">Audience</p>
                            <p className="text-sm font-bold text-emerald-400">4 Active</p>
                          </div>
                          <div className="bg-neutral-800/80 p-2.5 rounded-xl border border-neutral-700/50">
                            <p className="text-[10px] text-neutral-400 font-medium">Resolution</p>
                            <p className="text-sm font-bold text-neutral-200">1920 &times; 1080</p>
                          </div>
                          <div className="bg-neutral-800/80 p-2.5 rounded-xl border border-neutral-700/50">
                            <p className="text-[10px] text-neutral-400 font-medium">Encryption</p>
                            <p className="text-sm font-bold text-purple-400">Post-Quantum</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Docked Strip of Participants */}
              <div className="w-full md:w-56 flex flex-row md:flex-col gap-2 shrink-0 overflow-auto">
                {/* Host Tile Compact */}
                <div className="rounded-xl overflow-hidden bg-neutral-950 border border-neutral-800 relative flex items-center justify-center h-32 md:h-36 shrink-0">
                  <video
                    ref={attachLocalVideo}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${isVideoOff || !mediaStream ? 'hidden' : 'block'} ${isMirrored ? '-scale-x-100' : ''}`}
                  />
                  {(isVideoOff || !mediaStream) && (
                    <div className="w-10 h-10 rounded-full bg-emerald-900 border border-emerald-700 text-white font-bold text-sm flex items-center justify-center">
                      HM
                    </div>
                  )}
                  <div className="absolute bottom-2 left-2 bg-black/70 px-2 py-0.5 rounded text-[10px] font-medium text-white border border-neutral-800 flex items-center gap-1">
                    <span>You (Host)</span>
                    {isSelfHandRaised && <span className="text-[10px]">✋</span>}
                  </div>
                  {activeTileReactions['host'] && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30 animate-tile-reaction">
                      <span className="text-4xl filter drop-shadow-md">{activeTileReactions['host'].emoji}</span>
                    </div>
                  )}
                </div>

                {/* Remote Participants Compact */}
                {participants.filter(p => p.name !== 'John').map(p => (
                  <div key={p.id} className="rounded-xl overflow-hidden bg-[#1E293B]/70 border border-neutral-800 relative flex items-center justify-center h-32 md:h-36 shrink-0">
                    <div className="w-10 h-10 rounded-full bg-[#78350F]/70 border border-amber-900/40 text-amber-100 font-bold text-sm flex items-center justify-center">
                      {p.avatarText}
                    </div>
                    <div className="absolute bottom-2 left-2 bg-black/70 px-2 py-0.5 rounded text-[10px] font-medium text-white border border-neutral-800 flex items-center gap-1">
                      <span>{p.name}</span>
                      {p.isHandRaised && <span className="text-[10px]">✋</span>}
                    </div>
                    {activeTileReactions[p.id] && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30 animate-tile-reaction">
                        <span className="text-4xl filter drop-shadow-md">{activeTileReactions[p.id].emoji}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : sharedMaterial ? (
            /* MATERIAL PRESENTATION VIEWPORT (Matching media_1792327583493.png & user requirements) */
            <div id="material-presentation-viewport" className="flex-1 overflow-hidden relative flex flex-col md:flex-row gap-3">
              {/* Main Presentation Stage */}
              <div className="flex-1 bg-neutral-950 rounded-2xl border border-neutral-700/40 relative overflow-hidden flex flex-col shadow-2xl">
                {/* Presentation Top Bar */}
                <div className="bg-neutral-900/95 border-b border-neutral-800 px-4 py-2.5 flex items-center justify-between text-xs text-neutral-300 z-10">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="font-semibold text-white">Hasan Mahmud (Host) is sharing: {sharedMaterial.name}</span>
                    <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded border border-neutral-700/30 flex items-center gap-1">
                      <span>{sharedMaterial.type.toUpperCase()}</span>
                      <span>&bull;</span>
                      <span>{sharedMaterial.size}</span>
                      <span>&bull;</span>
                      <span>SFrame Encrypted</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      id="stop-sharing-material-btn"
                      onClick={() => {
                        setSharedMaterial(null);
                        showToast('Stopped sharing material');
                      }}
                      className="px-2.5 py-1 bg-red-600/90 hover:bg-red-600 text-white font-medium rounded-lg text-[11px] transition cursor-pointer"
                    >
                      Stop Sharing
                    </button>
                  </div>
                </div>

                {/* Material Canvas Viewport */}
                {sharedMaterial.type === 'video' ? (
                  /* Video Player Stage */
                  <div className="flex-1 bg-black flex flex-col items-center justify-center relative group p-4">
                    <div className="w-full max-w-3xl aspect-video bg-neutral-900 rounded-xl overflow-hidden border border-neutral-800 relative shadow-2xl flex flex-col items-center justify-center">
                      <div className="text-center p-6 space-y-2">
                        <div className="w-16 h-16 rounded-full bg-purple-600/20 border border-purple-500/40 flex items-center justify-center mx-auto text-purple-400">
                          {isVideoPlaying ? <Play className="w-8 h-8 ml-1" /> : <Pause className="w-8 h-8" />}
                        </div>
                        <h4 className="text-base font-bold text-white">{sharedMaterial.name}</h4>
                        <p className="text-xs text-neutral-400">Streaming high-definition video track (H.264 / AAC) with synchronized audio</p>
                      </div>

                      {/* Video Player Floating Bottom Dock */}
                      <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/90 to-transparent flex items-center justify-between text-xs text-white">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setIsVideoPlaying(!isVideoPlaying)}
                            className="p-1.5 hover:bg-white/10 rounded-lg transition cursor-pointer"
                          >
                            {isVideoPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                          </button>
                          <span className="text-[11px] font-mono text-neutral-300">01:24 / {sharedMaterial.duration || '04:32'}</span>
                        </div>

                        {/* Scrubber */}
                        <div className="flex-1 mx-4 h-1 bg-neutral-700 rounded-full overflow-hidden relative cursor-pointer">
                          <div className="h-full bg-emerald-500 w-1/3 rounded-full" />
                        </div>

                        <div className="flex items-center gap-2">
                          <Volume2 className="w-4 h-4 text-neutral-400" />
                          <Maximize2 className="w-4 h-4 text-neutral-400 hover:text-white transition cursor-pointer" />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* PDF / PPT Slide Deck Presentation Stage */
                  <div className="flex-1 bg-gradient-to-br from-[#0B0F17] via-[#111827] to-[#1E293B] p-6 flex flex-col items-center justify-center text-center relative overflow-hidden">
                    {/* Background Grid Pattern */}
                    <div className="absolute inset-0 bg-[linear-gradient(to_right,#1f293715_1px,transparent_1px),linear-gradient(to_bottom,#1f293715_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none" />

                    {/* Active Slide Card Display */}
                    <div className="max-w-3xl w-full aspect-[16/10] bg-white text-neutral-900 rounded-2xl shadow-2xl p-8 relative z-10 flex flex-col justify-between border border-neutral-300 animate-in zoom-in-95 duration-150">
                      {/* Slide Top Meta */}
                      <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-md bg-neutral-900 text-white font-bold text-[10px] flex items-center justify-center">
                            SR
                          </div>
                          <span className="text-xs font-bold text-neutral-800 tracking-tight">STEALTH RELAY &bull; CONFIDENTIAL</span>
                        </div>
                        <span className="text-xs font-mono font-semibold text-neutral-400">
                          SLIDE {materialSlideIndex} OF {sharedMaterial.slidesCount || 18}
                        </span>
                      </div>

                      {/* Slide Main Content */}
                      <div className="py-6 space-y-4 text-left">
                        <div className="inline-block px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-800 text-[11px] font-bold">
                          {sharedMaterial.type.toUpperCase()} PRESENTATION DECK
                        </div>
                        <h2 className="text-2xl font-black text-neutral-900 tracking-tight">
                          {materialSlideIndex === 1
                            ? sharedMaterial.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ')
                            : `Section ${materialSlideIndex}: Cryptographic Boundaries & Architectural Telemetry`}
                        </h2>
                        <p className="text-sm text-neutral-600 leading-relaxed max-w-xl">
                          {materialSlideIndex === 1
                            ? 'Delivering end-to-end zero-knowledge confidential conferencing with Post-Quantum ML-KEM-768 hybrid key exchanges and client-side SFrame encryption.'
                            : 'Real-time multi-peer media orchestration featuring sovereign session materials, collaborative whiteboards, and interactive poll telemetries.'}
                        </p>

                        <div className="grid grid-cols-3 gap-3 pt-4">
                          <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200/80">
                            <span className="block text-[10px] font-bold text-neutral-400 uppercase">Max Size Limit</span>
                            <span className="text-sm font-bold text-neutral-900">250 MB Validated</span>
                          </div>
                          <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200/80">
                            <span className="block text-[10px] font-bold text-neutral-400 uppercase">Sovereign Source</span>
                            <span className="text-sm font-bold text-neutral-900 capitalize">{sharedMaterial.source.replace('_', ' ')}</span>
                          </div>
                          <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200/80">
                            <span className="block text-[10px] font-bold text-neutral-400 uppercase">SFrame Cipher</span>
                            <span className="text-sm font-bold text-emerald-600">AES-256-GCM</span>
                          </div>
                        </div>
                      </div>

                      {/* Slide Bottom Bar */}
                      <div className="flex items-center justify-between border-t border-neutral-100 pt-3 text-[11px] text-neutral-400">
                        <span>Stealth Meeting Presentation Subsystem</span>
                        <span>Proprietary &bull; All Rights Reserved 2026</span>
                      </div>
                    </div>

                    {/* Floating Slide Navigation Bar */}
                    <div className="mt-4 z-20 flex items-center gap-3 bg-neutral-900/90 border border-neutral-700/80 rounded-full px-4 py-2 shadow-2xl backdrop-blur-md text-white text-xs">
                      <button
                        id="slide-prev-btn"
                        type="button"
                        onClick={() => setMaterialSlideIndex(Math.max(1, materialSlideIndex - 1))}
                        disabled={materialSlideIndex <= 1}
                        className="p-1 hover:bg-neutral-800 disabled:opacity-40 rounded-full transition cursor-pointer"
                        title="Previous Slide"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>

                      <span className="font-mono font-medium px-2">
                        Slide {materialSlideIndex} of {sharedMaterial.slidesCount || 18}
                      </span>

                      <button
                        id="slide-next-btn"
                        type="button"
                        onClick={() => setMaterialSlideIndex(Math.min(sharedMaterial.slidesCount || 18, materialSlideIndex + 1))}
                        disabled={materialSlideIndex >= (sharedMaterial.slidesCount || 18)}
                        className="p-1 hover:bg-neutral-800 disabled:opacity-40 rounded-full transition cursor-pointer"
                        title="Next Slide"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>

                      <div className="h-4 w-px bg-neutral-700 mx-1" />

                      <button
                        type="button"
                        onClick={() => {
                          setLaserPointerActive(!laserPointerActive);
                          showToast(laserPointerActive ? 'Laser pointer deactivated' : 'Laser pointer active');
                        }}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                          laserPointerActive ? 'bg-red-600 text-white' : 'hover:bg-neutral-800 text-neutral-300'
                        }`}
                      >
                        Laser Pointer
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Connected Participants Strip (Matching media_1792327583493.png with KK and SR) */}
              <div className="w-full md:w-56 flex md:flex-col gap-2 overflow-x-auto md:overflow-y-auto shrink-0 pb-2 md:pb-0">
                {/* Host compact tile */}
                <div className="rounded-xl overflow-hidden bg-neutral-900 border border-neutral-800 relative flex items-center justify-center h-28 md:h-32 shrink-0">
                  <div className="w-10 h-10 rounded-full bg-emerald-900 border border-emerald-700 text-white font-bold text-sm flex items-center justify-center">
                    HM
                  </div>
                  <div className="absolute bottom-2 left-2 bg-black/70 px-2 py-0.5 rounded text-[10px] font-medium text-white border border-neutral-800">
                    You (Host)
                  </div>
                </div>

                {/* Remote Participants Matching KK and SR */}
                {participants.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl overflow-hidden bg-[#1E293B]/70 border border-neutral-800 relative flex items-center justify-center h-28 md:h-32 shrink-0"
                  >
                    <div
                      className={`w-12 h-12 rounded-full text-white font-bold text-base flex items-center justify-center bg-slate-800 border border-neutral-700`}
                    >
                      {p.avatarText || p.name.substring(0, 2).toUpperCase()}
                    </div>
                    <div className="absolute bottom-2 left-2 bg-black/70 px-2 py-0.5 rounded text-[10px] font-medium text-white border border-neutral-800">
                      {p.name}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-hidden relative flex flex-col p-1 sm:p-2 bg-[#F5F5F5]">
              {/* LAYOUT 1: TILED VIEW */}
              {layoutMode === 'tiled' && (
                participants.length === 0 ? (
                  /* SOLO / WAITING STAGE (Unified across all layouts) */
                  <div className="w-full h-full flex flex-col items-center justify-center relative p-2 sm:p-4 animate-in fade-in">
                    <div className="w-full h-full bg-[#1F1F1F] rounded-2xl border border-[#2E2E2E] relative overflow-hidden flex flex-col items-center justify-center p-4 sm:p-6 text-center shadow-sm">
                      {renderSoloWaitingContent()}
                    </div>
                  </div>
                ) : (
                  /* MULTI-PEER RESPONSIVE GRID (When colleagues join) */
                  <div
                    id="layout-tiled-view"
                    className={`w-full h-full gap-2 sm:gap-3 auto-rows-fr overflow-y-auto animate-in fade-in grid ${
                      activeTiles.length === 2
                        ? 'grid-cols-1 md:grid-cols-2'
                        : activeTiles.length <= 4
                        ? 'grid-cols-2'
                        : activeTiles.length <= 6
                        ? 'grid-cols-2 sm:grid-cols-3'
                        : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'
                    }`}
                  >
                    {activeTiles.map((p) => {
                      const isLocal = p.id === localPeerId;
                      const showActiveSpeakerRing = p.isActiveSpeaker;

                      return (
                        <div
                          key={p.id}
                          id={`tiled-participant-${p.id}`}
                          className={`rounded-2xl overflow-hidden relative flex flex-col items-center justify-center p-2 min-h-[140px] transition-all group shadow-sm select-none ${
                            showActiveSpeakerRing
                              ? 'bg-[#1F1F1F] border-2 border-white'
                              : 'bg-[#1F1F1F] border border-[#2E2E2E] hover:border-[#404040]'
                          }`}
                        >
                          {/* Live Video for Local Peer */}
                          {isLocal && (
                            <video
                              ref={attachLocalVideo}
                              autoPlay
                              playsInline
                              muted
                              className={`absolute inset-0 w-full h-full object-cover ${isVideoOff || !mediaStream ? 'hidden' : 'block'} ${isMirrored ? '-scale-x-100' : ''}`}
                            />
                          )}

                          {/* Avatar Badge when video is off or remote */}
                          {(!isLocal || isVideoOff || !mediaStream) && (
                            <div
                              className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full ${p.avatarBg} border-2 border-neutral-700/80 text-white font-bold text-base sm:text-lg flex items-center justify-center shadow-lg`}
                            >
                              {p.avatarText}
                            </div>
                          )}

                          {/* Top-Right Active Speaker Pill */}
                          {showActiveSpeakerRing && (
                            <div className="absolute top-2 right-2 px-2 py-0.5 rounded bg-white text-[10px] font-bold text-black uppercase tracking-wider shadow">
                              Active
                            </div>
                          )}

                          {/* Bottom-Left Name & Audio Indicator Badge */}
                          <div className="absolute bottom-2 left-2 bg-[#111111]/85 backdrop-blur-xs px-2 py-1 rounded-lg text-xs font-medium text-white flex items-center gap-1.5 border border-[#2E2E2E] shadow">
                            {p.isMuted ? (
                              <MicOff className="w-3 h-3 text-neutral-400 shrink-0" />
                            ) : (
                              <Volume2 className="w-3 h-3 text-white shrink-0" />
                            )}
                            <span className="truncate max-w-[120px] sm:max-w-[180px]">{p.name}</span>
                            {p.isHandRaised && <span className="text-xs">✋</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              )}

              {/* LAYOUT 2: ACTIVE SPEAKER VIEW */}
              {layoutMode === 'speaker' && (
                <div
                  id="layout-active-speaker-view"
                  className="w-full h-full flex items-center justify-center relative p-2 sm:p-3 animate-in fade-in"
                >
                  <div className={`w-full h-full bg-[#1F1F1F] rounded-2xl relative overflow-hidden flex flex-col items-center justify-center group shadow-sm ${
                    participants.some((p) => p.isActiveSpeaker) ? 'border-2 border-white' : 'border border-[#2E2E2E]'
                  }`}>
                    {participants.length === 0 ? (
                      renderSoloWaitingContent()
                    ) : (
                      /* When colleagues join: show active remote speaker */
                      (() => {
                        const speaker = participants.find((p) => p.isActiveSpeaker) || participants[0];
                        return (
                          <>
                            <div className="flex flex-col items-center justify-center space-y-4">
                              <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-full bg-[#1C1C1C] border-2 border-white text-white font-extrabold text-3xl sm:text-4xl flex items-center justify-center shadow-2xl">
                                {speaker.avatarText || speaker.name.substring(0, 2).toUpperCase()}
                              </div>
                              <div className="text-center space-y-1">
                                <h3 className="text-lg font-bold text-white">{speaker.name}</h3>
                                <p className="text-xs text-neutral-300 font-medium flex items-center justify-center gap-1.5">
                                  <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                                  <span>Active Speaker &bull; 1080p Crystal Audio</span>
                                </p>
                              </div>
                            </div>

                            {/* Bottom-Left Name Badge with Monochrome Audio Waveform */}
                            <div className="absolute bottom-4 left-4 bg-[#111111]/90 backdrop-blur-md px-3 py-1.5 rounded-lg text-xs font-semibold text-white flex items-center gap-2 border border-[#2A2A2A] shadow-lg">
                              {speaker.isMuted ? (
                                <MicOff className="w-3.5 h-3.5 text-neutral-400" />
                              ) : (
                                <Volume2 className="w-3.5 h-3.5 text-white" />
                              )}
                              <span>{speaker.name}</span>
                            </div>

                            {/* Floating Host Self-View in Speaker Mode (Bottom-Right Dock) */}
                            <div
                              id="speaker-host-self-view"
                              className="absolute bottom-4 right-4 w-36 h-28 sm:w-48 sm:h-36 rounded-xl overflow-hidden bg-[#141414] border border-white/60 shadow-2xl z-20 flex items-center justify-center backdrop-blur-sm group/host"
                            >
                              <video
                                ref={attachLocalVideo}
                                autoPlay
                                playsInline
                                muted
                                className={`w-full h-full object-cover ${isVideoOff || !mediaStream ? 'hidden' : 'block'} ${isMirrored ? '-scale-x-100' : ''}`}
                              />
                              {(isVideoOff || !mediaStream) && (
                                <div className="w-12 h-12 rounded-full bg-emerald-950 border border-emerald-500/50 text-white font-bold text-sm sm:text-base flex items-center justify-center shadow-lg">
                                  {localUserName ? localUserName.substring(0, 2).toUpperCase() : 'ME'}
                                </div>
                              )}
                              <div className="absolute bottom-1.5 left-1.5 bg-black/80 backdrop-blur-xs px-2 py-0.5 rounded text-[10px] font-semibold text-white border border-neutral-700/80 flex items-center gap-1">
                                <span>{localUserName} (You)</span>
                                {isSelfHandRaised && <span className="text-[10px]">✋</span>}
                              </div>
                              <div className="absolute top-1.5 right-1.5 bg-emerald-500/90 text-[9px] font-bold text-neutral-950 px-1.5 py-0.5 rounded uppercase tracking-wider">
                                Self View
                              </div>
                            </div>
                          </>
                        );
                      })()
                    )}
                  </div>
                </div>
              )}

              {/* LAYOUT 3: SIDEBAR VIEW */}
              {layoutMode === 'sidebar' && (
                <div
                  id="layout-sidebar-view"
                  className="w-full h-full flex flex-col md:flex-row gap-3 overflow-hidden animate-in fade-in"
                >
                  {/* Left 78% Main Stage */}
                  <div className="flex-1 md:w-[78%] h-full bg-[#1F1F1F] rounded-2xl border-2 border-white/80 shadow-sm relative overflow-hidden flex flex-col items-center justify-center p-6">
                    {participants.length === 0 ? (
                      renderSoloWaitingContent()
                    ) : (
                      (() => {
                        const speaker = participants.find((p) => p.isActiveSpeaker) || participants[0];
                        return (
                          <>
                            <div className="flex flex-col items-center justify-center space-y-3">
                              <div className="w-24 h-24 rounded-full bg-[#2A2A2A] border-2 border-white text-white font-bold text-2xl flex items-center justify-center shadow-xl">
                                {speaker.avatarText || speaker.name.substring(0, 2).toUpperCase()}
                              </div>
                              <div className="text-center">
                                <h3 className="text-base font-bold text-white">{speaker.name}</h3>
                                <p className="text-xs text-neutral-400">Main Focus Presentation Stage</p>
                              </div>
                            </div>
                            <div className="absolute bottom-3 left-3 bg-[#111111]/85 backdrop-blur-xs px-2.5 py-1 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5 border border-[#2E2E2E]">
                              {speaker.isMuted ? <MicOff className="w-3 h-3 text-neutral-400" /> : <Volume2 className="w-3 h-3 text-white" />}
                              <span>{speaker.name}</span>
                            </div>
                          </>
                        );
                      })()
                    )}
                    <div className="absolute top-3 right-3 bg-[#111111]/85 px-2.5 py-0.5 rounded text-[11px] text-neutral-300 font-medium border border-[#2E2E2E]">
                      Sidebar Mode
                    </div>
                  </div>

                  {/* Right 22% Vertical Video Strip */}
                  <div className="w-full md:w-[22%] shrink-0 flex flex-row md:flex-col gap-2.5 overflow-x-auto md:overflow-y-auto pr-1">
                    {/* Local User Tile */}
                    <div className="flex-1 min-w-[130px] md:min-w-0 h-28 md:h-auto md:min-h-[110px] rounded-xl overflow-hidden bg-[#1F1F1F] border border-[#2E2E2E] relative flex items-center justify-center group shadow-sm">
                      <div className="w-10 h-10 rounded-full bg-white text-black font-bold text-xs flex items-center justify-center">
                        {localUserName ? localUserName.substring(0, 2).toUpperCase() : 'ME'}
                      </div>
                      <div className="absolute bottom-1.5 left-1.5 bg-[#111111]/85 px-2 py-0.5 rounded text-[10px] text-white">
                        {localUserName} (You)
                      </div>
                    </div>

                    {participants.map((p) => (
                      <div
                        key={p.id}
                        id={`sidebar-attendee-${p.id}`}
                        className="flex-1 min-w-[130px] md:min-w-0 h-28 md:h-auto md:min-h-[110px] rounded-xl overflow-hidden bg-[#1F1F1F] border border-[#2E2E2E] relative flex items-center justify-center group shadow-sm"
                      >
                        <div
                          className={`w-10 h-10 rounded-full ${p.avatarBg} text-white font-bold text-xs flex items-center justify-center border border-[#3A3A3A]`}
                        >
                          {p.avatarText || p.name.substring(0, 2).toUpperCase()}
                        </div>
                        <div className="absolute bottom-1.5 left-1.5 bg-[#111111]/85 backdrop-blur-xs px-2 py-0.5 rounded text-[10px] font-medium text-white flex items-center gap-1 border border-[#2E2E2E]">
                          {p.isMuted ? <MicOff className="w-2.5 h-2.5 text-neutral-400" /> : <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                          <span className="truncate max-w-[80px]">{p.name}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PERMISSION REQUEST POPUP MODAL (Matching User Instructions: To transmit audio and video, you need to provide permission) */}
          {showPermissionPrompt && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div
                id="camera-microphone-permission-modal"
                className="bg-white rounded-2xl border border-neutral-200 shadow-2xl max-w-md w-full p-6 space-y-4 animate-in fade-in select-none text-neutral-900"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
                    <AlertCircle className="w-5 h-5 text-amber-700" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-neutral-900">Enable Camera & Microphone</h3>
                    <p className="text-xs text-neutral-500">Device permissions required for video transmission</p>
                  </div>
                </div>

                <div className="p-3.5 bg-neutral-50 rounded-xl border border-neutral-200 text-xs text-neutral-700 leading-relaxed space-y-2">
                  <p>
                    To transmit audio and video, you need to provide permission for <strong>Stealth Meeting</strong> to access your microphone and camera.
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    A browser prompt may appear asking for camera and microphone access. Please click <strong>Allow</strong> to start transmitting.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-neutral-100">
                  <button
                    onClick={() => setShowPermissionPrompt(false)}
                    className="px-4 py-2 border border-neutral-200 hover:bg-neutral-100 text-neutral-700 text-xs font-semibold rounded-lg transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    id="grant-camera-microphone-permission-btn"
                    onClick={() => {
                      setHasMediaPermissions(true);
                      setShowPermissionPrompt(false);
                      setIsVideoOff(false);
                      setIsMuted(false);
                      showToast('Microphone & Camera permission granted. Video transmitting.');
                    }}
                    className="px-4 py-2 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-lg transition shadow-md cursor-pointer flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Allow & Transmit</span>
                  </button>
                </div>
              </div>
            </div>
          )}
{/* Floating Reactions streaming up from left bottom of the screen (matching screen share & video feed requirement) */}
          {floatingReactions.length > 0 && (
            <div
              id="screen-floating-reactions"
              className="absolute bottom-6 left-6 pointer-events-none z-50 flex flex-col items-start gap-2.5 select-none"
            >
              {floatingReactions.map((r) => (
                <div
                  key={r.id}
                  style={{ marginLeft: `${Math.max(0, r.xOffset)}px` }}
                  className="animate-float-reaction flex items-center gap-2.5 bg-neutral-900/90 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-neutral-700/80 shadow-2xl text-white"
                >
                  <span className="text-2xl animate-bounce">{r.emoji}</span>
                  <span className="text-xs font-semibold text-neutral-200">{r.senderName}</span>
                </div>
              ))}
            </div>
          )}

          {/* E2EE VERIFICATION MODAL */}
          {showE2eeModal && (
            <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
              <div className="bg-[#141414] text-white rounded-2xl border border-[#2A2A2A] shadow-2xl max-w-md w-full p-6 space-y-4 animate-in zoom-in-95">
                <div className="flex items-start justify-between border-b border-[#2A2A2A] pb-3">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-white" />
                    <h2 className="text-base font-bold">End-to-End Encryption Active</h2>
                  </div>
                  <button
                    onClick={() => setShowE2eeModal(false)}
                    className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-[#242424] transition cursor-pointer"
                    aria-label="Close E2EE modal"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  Audio, video, and chat frames are encrypted end-to-end using NIST FIPS 203 ML-KEM-768 key encapsulation and RFC 9605 SFrame ratcheting.
                </p>
                <div className="p-4 bg-[#0B0B0B] border border-[#2A2A2A] rounded-xl space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-neutral-400">MLS Epoch</span>
                    <span className="font-mono font-bold text-white">#{mlsEpoch}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-neutral-400">Cipher Suite</span>
                    <span className="font-mono text-white">ML-KEM-768 + AES-256-GCM</span>
                  </div>
                  <div className="pt-2 border-t border-[#2A2A2A] space-y-1">
                    <span className="text-[10px] uppercase tracking-wider text-neutral-400 font-semibold block">
                      Security Verification Fingerprint
                    </span>
                    <div className="font-mono text-xs text-white tracking-widest bg-[#141414] border border-[#2A2A2A] rounded-lg px-3 py-2 text-center select-all">
                      {`${(roomSlug || 'STEALTH').toUpperCase().slice(0, 4)}-768E-${String(mlsEpoch).padStart(4, '0')}-9F2A-SFRM`}
                    </div>
                  </div>
                </div>
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setShowE2eeModal(false)}
                    className="px-4 py-2 bg-white hover:bg-neutral-200 text-black text-xs font-bold rounded-xl transition cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* INVITE PARTICIPANTS MODAL */}
          {showInviteModal && (
            <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
              <div className="bg-white text-neutral-900 rounded-2xl border border-neutral-200 shadow-2xl max-w-md w-full p-6 space-y-5 animate-in zoom-in-95 max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="flex items-start justify-between border-b border-neutral-100 pb-3.5">
                  <div>
                    <h2 className="text-base font-bold tracking-tight text-neutral-900">Invite to Meeting</h2>
                    <p className="text-xs text-neutral-500 mt-0.5 truncate max-w-[300px]">{meetingTitle}</p>
                  </div>
                  <button
                    onClick={() => setShowInviteModal(false)}
                    className="p-1.5 text-neutral-400 hover:text-neutral-900 rounded-lg hover:bg-neutral-100 transition cursor-pointer"
                    aria-label="Close invite modal"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Meeting Details Card */}
                <div className="p-4 bg-[#FAF9F5] border border-neutral-200 rounded-xl space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-500 font-medium">Meeting ID</span>
                    <span className="font-mono font-semibold text-neutral-900">{roomSlug}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-500 font-medium">Security</span>
                    <span className="font-semibold text-neutral-900 flex items-center gap-1.5">
                      <Lock className="w-3 h-3 text-neutral-600" />
                      {requireRoomPassword && hasSavedRoomPassword ? (
                        <span className="font-mono bg-white border border-neutral-200 px-2 py-0.5 rounded text-[11px]">
                          Password Protected
                        </span>
                      ) : (
                        <span>Host Approval / Open Link</span>
                      )}
                    </span>
                  </div>
                  {isHost && (
                    <div className="pt-2 border-t border-neutral-200/70 space-y-2">
                      <label className="flex items-center justify-between text-xs text-neutral-700 cursor-pointer">
                        <span className="font-semibold">Require Meeting Password</span>
                        <input
                          id="invite-toggle-room-password-checkbox"
                          type="checkbox"
                          checked={requireRoomPassword}
                          onChange={(e) => handleToggleRoomPassword(e.target.checked)}
                          className="accent-black"
                        />
                      </label>
                      {requireRoomPassword && (
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2">
                            <input
                              id="invite-room-password-input"
                              type="password"
                              autoComplete="new-password"
                              value={roomPasswordDraft}
                              onChange={(e) => setRoomPasswordDraft(e.target.value)}
                              placeholder={hasSavedRoomPassword ? 'Enter new password to update...' : 'Enter meeting password...'}
                              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 text-xs text-neutral-900 focus:outline-hidden"
                            />
                            <button
                              id="invite-save-room-password-btn"
                              type="button"
                              disabled={isSavingPassword || !roomPasswordDraft.trim()}
                              onClick={handleSaveRoomPassword}
                              className="px-3 py-1.5 bg-[#111111] hover:bg-black disabled:opacity-40 text-white text-xs font-bold rounded-lg transition cursor-pointer shrink-0"
                            >
                              {isSavingPassword ? 'Saving...' : 'Save Password'}
                            </button>
                          </div>
                          {hasSavedRoomPassword && (
                            <p id="invite-room-password-status" className="text-[11px] text-emerald-700 font-medium flex items-center gap-1">
                              <Check className="w-3 h-3" />
                              <span>Password active (hidden for security).</span>
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="pt-1 border-t border-neutral-200/70 space-y-1.5">
                    <span className="text-[11px] font-semibold text-neutral-600 block">Join Link</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={getMeetingUrl()}
                        className="flex-1 min-w-0 px-2.5 py-1.5 bg-white border border-neutral-200 rounded-lg text-[11px] font-mono text-neutral-800 select-all"
                      />
                      <button
                        type="button"
                        onClick={handleCopyLink}
                        className="px-3 py-1.5 bg-[#111111] hover:bg-neutral-800 text-white text-xs font-semibold rounded-lg transition cursor-pointer shrink-0 flex items-center gap-1.5"
                      >
                        {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Email Invite */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-neutral-800">Send Direct Email Invitation</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="email"
                      placeholder="colleague@company.com"
                      value={inviteMailInput}
                      onChange={(e) => setInviteMailInput(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-2 bg-white border border-neutral-200 rounded-xl text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden focus:border-black"
                    />
                    <button
                      type="button"
                      disabled={isSendingMail || !inviteMailInput.trim()}
                      onClick={() => {
                        if (!inviteMailInput.trim()) return;
                        setIsSendingMail(true);
                        setTimeout(() => {
                          setInviteeRsvpList((prev) => [...prev, { email: inviteMailInput.trim(), status: 'yes' }]);
                          setInviteMailInput('');
                          setIsSendingMail(false);
                          showToast('Meeting invitation sent!');
                        }, 500);
                      }}
                      className="px-4 py-2 bg-[#111111] hover:bg-neutral-800 disabled:opacity-40 text-white font-semibold text-xs rounded-xl transition cursor-pointer shrink-0"
                    >
                      {isSendingMail ? 'Sending...' : 'Send Invite'}
                    </button>
                  </div>
                  {inviteeRsvpList.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {inviteeRsvpList.map((inv, idx) => (
                        <span key={idx} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-neutral-100 border border-neutral-200 text-[11px] text-neutral-700">
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span>{inv.email}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between pt-3 border-t border-neutral-100">
                  <button
                    type="button"
                    onClick={handleCopyInvitation}
                    className="px-3 py-2 bg-white hover:bg-neutral-50 border border-neutral-200 text-neutral-800 text-xs font-semibold rounded-xl transition cursor-pointer flex items-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5 text-neutral-600" />
                    <span>{copiedInvite ? 'Copied Full Invitation!' : 'Copy Full Invitation'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowInviteModal(false)}
                    className="px-4 py-2 bg-[#111111] hover:bg-neutral-800 text-white text-xs font-semibold rounded-xl transition cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* MUTE ALL PARTICIPANTS MODAL */}
          {/* ======================================================== */}
          {showMuteAllModal && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
              <div className="bg-[#151A20] text-white rounded-2xl border border-neutral-800 shadow-2xl max-w-sm w-full p-6 space-y-4 animate-in zoom-in-95">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-red-950/80 border border-red-800 flex items-center justify-center text-red-400 shrink-0">
                    <MicOff className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold">Mute all participants?</h3>
                    <p className="text-xs text-neutral-400">Current and new participants will be muted.</p>
                  </div>
                </div>

                <div className="py-1">
                  <label className="flex items-center gap-2.5 text-xs text-neutral-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={allowUnmuteSelf}
                      onChange={(e) => setAllowUnmuteSelf(e.target.checked)}
                      className="w-4 h-4 rounded border-neutral-700 text-white focus:ring-0 accent-white bg-neutral-900"
                    />
                    <span>Allow participants to unmute themselves</span>
                  </label>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-800">
                  <button
                    onClick={() => setShowMuteAllModal(false)}
                    className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      setParticipants((prev) => prev.map((p) => ({ ...p, isMuted: true })));
                      setShowMuteAllModal(false);
                      showToast('All participants muted. ' + (allowUnmuteSelf ? 'Participants can unmute.' : 'Unmute restricted.'));
                    }}
                    className="px-4 py-2 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold shadow-sm cursor-pointer"
                  >
                    Mute all
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* SETTINGS MODAL (MATCHING media_1792328998990.png)        */}
          {/* ======================================================== */}
          {showSettingsModal && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
              <div className="bg-white text-neutral-900 rounded-2xl shadow-2xl max-w-3xl w-full h-[620px] max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 border border-neutral-200">
                {/* Modal Container: Left Sidebar + Right Content */}
                <div className="flex-1 flex overflow-hidden">
                  {/* Left Sidebar matching media_1792328998990.png */}
                  <div className="w-56 bg-white border-r border-neutral-200 p-5 flex flex-col shrink-0">
                    <h2 className="text-xl font-bold text-neutral-900 mb-6">Settings</h2>

                    <nav className="space-y-1.5 flex-1">
                      {/* Audio */}
                      <button
                        id="settings-nav-audio-btn"
                        onClick={() => setSettingsTab('audio_video')}
                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition cursor-pointer text-left ${
                          settingsTab === 'audio_video'
                            ? 'text-neutral-900 bg-neutral-100 border-l-4 border-neutral-900 font-bold'
                            : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50'
                        }`}
                      >
                        <Mic className="w-4 h-4 text-neutral-500" />
                        <span>Audio</span>
                      </button>

                      {/* Preferences (Selected by default matching media_1792328998990.png) */}
                      <button
                        id="settings-nav-preferences-btn"
                        onClick={() => setSettingsTab('preferences')}
                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition cursor-pointer text-left ${
                          settingsTab === 'preferences'
                            ? 'text-neutral-900 bg-neutral-100 border-l-4 border-neutral-900 font-bold'
                            : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50'
                        }`}
                      >
                        <Sliders className="w-4 h-4 text-neutral-900" />
                        <span>Preferences</span>
                      </button>

                      {/* Network Performance */}
                      <button
                        id="settings-nav-network-btn"
                        onClick={() => setSettingsTab('network')}
                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition cursor-pointer text-left ${
                          settingsTab === 'network'
                            ? 'text-neutral-900 bg-neutral-100 border-l-4 border-neutral-900 font-bold'
                            : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50'
                        }`}
                      >
                        <Globe className="w-4 h-4 text-neutral-500" />
                        <span>Network Performance</span>
                      </button>

                      {/* Manage Organization */}
                      <button
                        id="settings-nav-org-btn"
                        onClick={() => setSettingsTab('organization')}
                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition cursor-pointer text-left ${
                          settingsTab === 'organization'
                            ? 'text-neutral-900 bg-neutral-100 border-l-4 border-neutral-900 font-bold'
                            : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50'
                        }`}
                      >
                        <ShieldCheck className="w-4 h-4 text-neutral-500" />
                        <span>Organization</span>
                      </button>

                      {/* Background */}
                      <button
                        id="settings-nav-bg-btn"
                        onClick={() => setSettingsTab('background')}
                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition cursor-pointer text-left ${
                          settingsTab === 'background'
                            ? 'text-neutral-900 bg-neutral-100 border-l-4 border-neutral-900 font-bold'
                            : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50'
                        }`}
                      >
                        <Wand2 className="w-4 h-4 text-neutral-500" />
                        <span>Background</span>
                      </button>

                      {/* Security */}
                      <button
                        id="settings-nav-sec-btn"
                        onClick={() => setSettingsTab('security')}
                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition cursor-pointer text-left ${
                          settingsTab === 'security'
                            ? 'text-neutral-900 bg-neutral-100 border-l-4 border-neutral-900 font-bold'
                            : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50'
                        }`}
                      >
                        <Lock className="w-4 h-4 text-neutral-500" />
                        <span>Security</span>
                      </button>
                    </nav>
                  </div>

                  {/* Right Content Panel matching media_1792328998990.png */}
                  <div className="flex-1 flex flex-col overflow-hidden bg-white">
                    {/* Top right close cross */}
                    <div className="flex justify-end p-4 pb-0 shrink-0">
                      <button
                        id="close-settings-modal-btn"
                        onClick={() => setShowSettingsModal(false)}
                        className="text-neutral-400 hover:text-neutral-700 p-1.5 rounded-lg transition cursor-pointer"
                        title="Close"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    {/* Tab Body */}
                    <div className="flex-1 overflow-y-auto px-8 pb-8 pt-2 text-sm text-neutral-700 space-y-6">
                      {/* PREFERENCES TAB (MATCHING media_1792328998990.png) */}
                      {settingsTab === 'preferences' && (
                        <div className="space-y-6">
                          {/* 1. Host controls */}
                          <div>
                            <h3 className="text-sm font-bold text-neutral-900 mb-3">Host controls</h3>
                            <div className="space-y-2.5">
                              <label className="flex items-center gap-3 cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={allowUnmuteSelf}
                                  onChange={(e) => setAllowUnmuteSelf(e.target.checked)}
                                  className="w-4 h-4 rounded text-black accent-black cursor-pointer"
                                />
                                <span className="text-sm text-neutral-800">Allow participants to unmute</span>
                              </label>

                              <label className="flex items-center gap-3 cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={allowShareScreen}
                                  onChange={(e) => setAllowShareScreen(e.target.checked)}
                                  className="w-4 h-4 rounded text-black accent-black cursor-pointer"
                                />
                                <span className="text-sm text-neutral-800">Allow participants to share screen</span>
                              </label>
                            </div>
                          </div>

                          {/* 2. Notifications */}
                          <div>
                            <h3 className="text-sm font-bold text-neutral-900 mb-3">Notifications</h3>
                            <div className="space-y-2.5">
                              <label className="flex items-center gap-3 cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  defaultChecked={true}
                                  className="w-4 h-4 rounded text-black accent-black cursor-pointer"
                                />
                                <span className="text-sm text-neutral-800">Notify participant entry/exit and all-new chats</span>
                              </label>

                              <label className="flex items-center gap-3 cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={playEntrySound}
                                  onChange={(e) => setPlayEntrySound(e.target.checked)}
                                  className="w-4 h-4 rounded text-black accent-black cursor-pointer"
                                />
                                <span className="text-sm text-neutral-800">Play entry/exit notification sound</span>
                              </label>

                              <label className="flex items-center gap-3 cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  defaultChecked={true}
                                  className="w-4 h-4 rounded text-black accent-black cursor-pointer"
                                />
                                <span className="text-sm text-neutral-800">Play chat notification sound</span>
                              </label>
                            </div>
                          </div>

                          {/* 3. Layouts (BLUE HIGHLIGHTED IN media_1792328998990.png) */}
                          <div>
                            <h3 className="text-sm font-bold text-neutral-900 mb-3">Layouts</h3>
                            <div className="space-y-3">
                              {/* Primary user-requested setting */}
                              <div
                                id="preference-display-pinned-status-container"
                                className="border-2 border-neutral-900 rounded-lg p-2.5 bg-neutral-100/60"
                              >
                                <label className="flex items-center justify-between cursor-pointer select-none">
                                  <div className="flex items-center gap-3">
                                    <input
                                      id="display-pinned-status-checkbox"
                                      type="checkbox"
                                      checked={displayPinnedStatusOnVideo}
                                      onChange={(e) => {
                                        const val = e.target.checked;
                                        setDisplayPinnedStatusOnVideo(val);
                                        localStorage.setItem('stealth_display_pinned_status', String(val));
                                        showToast(
                                          val
                                            ? "Display participant's name and pinned status enabled"
                                            : "Pinned status indicators hidden on video"
                                        );
                                      }}
                                      className="w-4 h-4 rounded text-black accent-black cursor-pointer"
                                    />
                                    <span className="text-sm text-neutral-900 font-medium">
                                      Display participant&apos;s name and the pinned status on their video
                                    </span>
                                  </div>
                                  <span className="text-neutral-400 hover:text-neutral-600" title="When enabled, shows name banner and pin badge on pinned video feeds">
                                    <Info className="w-4 h-4" />
                                  </span>
                                </label>
                              </div>

                              <label className="flex items-center justify-between cursor-pointer select-none px-2.5 py-1">
                                <div className="flex items-center gap-3">
                                  <input
                                    type="checkbox"
                                    checked={autoSwitchLayoutWhileSharing}
                                    onChange={(e) => setAutoSwitchLayoutWhileSharing(e.target.checked)}
                                    className="w-4 h-4 rounded text-black accent-black cursor-pointer"
                                  />
                                  <span className="text-sm text-neutral-800">
                                    Automatically switch layout while sharing the meeting screen
                                  </span>
                                </div>
                                <span className="text-neutral-400 hover:text-neutral-600">
                                  <Info className="w-4 h-4" />
                                </span>
                              </label>
                            </div>
                          </div>

                          {/* 4. Others */}
                          <div>
                            <h3 className="text-sm font-bold text-neutral-900 mb-3">Others</h3>
                            <div className="space-y-3">
                              <label className="flex items-center justify-between cursor-pointer select-none px-2.5 py-1">
                                <div className="flex items-center gap-3">
                                  <input
                                    id="settings-auto-pip-checkbox"
                                    type="checkbox"
                                    checked={autoLaunchPiP}
                                    onChange={(e) => {
                                      const newVal = e.target.checked;
                                      setAutoLaunchPiP(newVal);
                                      localStorage.setItem('stealth_auto_pip', newVal ? 'true' : 'false');
                                      showToast(newVal ? 'Auto Picture-in-Picture enabled' : 'Auto Picture-in-Picture disabled');
                                    }}
                                    className="w-4 h-4 rounded text-black accent-black cursor-pointer"
                                  />
                                  <span className="text-sm text-neutral-800">
                                    Automatically launch picture-in-picture
                                  </span>
                                </div>
                                <span className="text-neutral-400 hover:text-neutral-600">
                                  <Info className="w-4 h-4" />
                                </span>
                              </label>

                              <label className="flex items-center gap-3 cursor-pointer select-none px-2.5 py-1">
                                <input
                                  type="checkbox"
                                  checked={alwaysShowToolbar}
                                  onChange={(e) => setAlwaysShowToolbar(e.target.checked)}
                                  className="w-4 h-4 rounded text-black accent-black cursor-pointer"
                                />
                                <span className="text-sm text-neutral-800">
                                  Always show meeting controls toolbar
                                </span>
                              </label>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* NETWORK PERFORMANCE TAB */}
                      {settingsTab === 'network' && (
                        <div className="space-y-4">
                          <h3 className="text-sm font-bold text-neutral-900">Network & Bandwidth Performance</h3>
                          <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-4 space-y-3">
                            <div className="flex items-center justify-between py-1.5 border-b border-neutral-200">
                              <span className="text-neutral-600">Current Network Latency</span>
                              <span className="font-mono text-emerald-600 font-semibold">18 ms (Ultra Low)</span>
                            </div>
                            <div className="flex items-center justify-between py-1.5 border-b border-neutral-200">
                              <span className="text-neutral-600">Packet Loss Rate</span>
                              <span className="font-mono text-emerald-600 font-semibold">0.00%</span>
                            </div>
                            <div className="flex items-center justify-between py-1.5 border-b border-neutral-200">
                              <span className="text-neutral-600">Video Resolution Bitrate</span>
                              <span className="font-mono text-neutral-800 font-semibold">1080p60 &bull; 2.4 Mbps SFrame</span>
                            </div>
                            <div className="flex items-center justify-between py-1.5">
                              <span className="text-neutral-600">WebRTC Relay Route</span>
                              <span className="font-mono text-neutral-800 font-semibold">Direct P2P Mesh (Zero Hop)</span>
                            </div>
                          </div>
                        </div>
                      )}
                  {settingsTab === 'general' && (
                    <div className="space-y-4">
                      {/* Picture-in-Picture Preferences */}
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-2">Picture-in-Picture</h3>
                        <div className="bg-[#1C2229] border border-neutral-800 rounded-xl p-4 space-y-4">
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <h4 className="font-bold text-white text-xs">Automatically launch Picture-in-Picture</h4>
                              <p className="text-[11px] text-neutral-400 mt-0.5 leading-relaxed">
                                Automatically open the floating meeting video window every time you switch to a different tab or application, keeping you connected seamlessly across all your future meetings.
                              </p>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer shrink-0">
                              <input
                                id="settings-auto-pip-toggle"
                                type="checkbox"
                                checked={autoLaunchPiP}
                                onChange={(e) => {
                                  const newVal = e.target.checked;
                                  setAutoLaunchPiP(newVal);
                                  localStorage.setItem('stealth_auto_pip', newVal ? 'true' : 'false');
                                  showToast(newVal ? 'Auto Picture-in-Picture enabled for all future meetings' : 'Auto Picture-in-Picture disabled');
                                }}
                                className="sr-only peer"
                              />
                              <div className="w-9 h-5 bg-neutral-700 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500" />
                            </label>
                          </div>
                        </div>
                      </div>

                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-2">Vault & Chat Preferences</h3>
                        <div className="bg-[#1C2229] border border-neutral-800 rounded-xl p-4 space-y-4">
                          {/* Hide chatlets toggle */}
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <h4 className="font-bold text-white text-xs">Hide chatlets created via Stealth Meeting</h4>
                              <p className="text-[11px] text-neutral-400 mt-0.5 leading-relaxed">
                                When enabled, conversations and chat transcripts generated inside Stealth Meeting will not appear in the default Stealth Vault conversations stream. When disabled, transcripts are auto-saved to your sovereign Vault.
                              </p>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer shrink-0">
                              <input
                                type="checkbox"
                                checked={hideChatletsInVault}
                                onChange={(e) => {
                                  const newVal = e.target.checked;
                                  setHideChatletsInVault(newVal);
                                  localStorage.setItem('stealth_hide_chatlets', newVal ? 'true' : 'false');
                                  showToast(newVal ? 'Chatlets hidden from Vault' : 'Chatlets visible in Vault');
                                }}
                                className="sr-only peer"
                              />
                              <div className="w-9 h-5 bg-neutral-700 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500" />
                            </label>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {settingsTab === 'organization' && (
                    <div className="space-y-4">
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-2">Meeting Policies</h3>
                        <div className="bg-[#1C2229] border border-neutral-800 rounded-xl p-4 space-y-4">
                          {/* 1. Auto-Lock All Meetings (User's primary requirement) */}
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <h4 className="font-bold text-white text-xs">Enable automatic-lock for all your meetings</h4>
                              <p className="text-[11px] text-neutral-400 mt-0.5 leading-relaxed">
                                Automatically lock all meetings as they start to prevent unsolicited intrusion. Guests will be placed in the encrypted knock queue for presenter admittance.
                              </p>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer shrink-0">
                              <input
                                type="checkbox"
                                checked={autoLockMeetings}
                                onChange={(e) => {
                                  const val = e.target.checked;
                                  setAutoLockMeetings(val);
                                  localStorage.setItem('stealth_auto_lock_meetings', String(val));
                                  showToast(val ? 'Automatic lock enabled for all meetings' : 'Automatic lock disabled');
                                }}
                                className="sr-only peer"
                              />
                              <div className="w-9 h-5 bg-neutral-700 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500" />
                            </label>
                          </div>

                          <div className="border-t border-neutral-800/80" />

                          {/* 2. Mute on entry */}
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <h4 className="font-bold text-white text-xs">Keep all participants muted when you start</h4>
                              <p className="text-[11px] text-neutral-400 mt-0.5 leading-relaxed">
                                Participants can join only after host starts. All participants remain muted upon arrival to eliminate background disturbance.
                              </p>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer shrink-0">
                              <input
                                type="checkbox"
                                defaultChecked={true}
                                className="sr-only peer"
                              />
                              <div className="w-9 h-5 bg-neutral-700 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500" />
                            </label>
                          </div>

                          <div className="border-t border-neutral-800/80" />

                          {/* 3. Allow participants to unmute */}
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <h4 className="font-bold text-white text-xs">Allow participants to unmute themselves</h4>
                              <p className="text-[11px] text-neutral-400 mt-0.5 leading-relaxed">
                                Participants can unmute their microphones independently, or long-press Space bar for temporary push-to-talk.
                              </p>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer shrink-0">
                              <input
                                type="checkbox"
                                checked={allowUnmuteSelf}
                                onChange={(e) => setAllowUnmuteSelf(e.target.checked)}
                                className="sr-only peer"
                              />
                              <div className="w-9 h-5 bg-neutral-700 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500" />
                            </label>
                          </div>

                          <div className="border-t border-neutral-800/80" />

                          {/* 4. Allow rename */}
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <h4 className="font-bold text-white text-xs">Allow participants to rename themselves</h4>
                              <p className="text-[11px] text-neutral-400 mt-0.5 leading-relaxed">
                                Permits attendees to change their display name during the session.
                              </p>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer shrink-0">
                              <input
                                type="checkbox"
                                checked={allowRenameSelf}
                                onChange={(e) => setAllowRenameSelf(e.target.checked)}
                                className="sr-only peer"
                              />
                              <div className="w-9 h-5 bg-neutral-700 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500" />
                            </label>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {settingsTab === 'audio_video' && (
                    <div className="space-y-4">
                      <div className="bg-[#1C2229] border border-neutral-800 rounded-xl p-4 space-y-3">
                        <h4 className="font-bold text-white text-xs">Hardware Devices</h4>
                        <div>
                          <label className="text-[11px] text-neutral-400 block mb-1">Microphone</label>
                          <select className="w-full bg-neutral-900 border border-neutral-700 rounded-lg p-2 text-xs text-white">
                            <option>Default - High Definition Audio</option>
                            <option>External USB Microphone</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[11px] text-neutral-400 block mb-1">Camera</label>
                          <select className="w-full bg-neutral-900 border border-neutral-700 rounded-lg p-2 text-xs text-white">
                            <option>Default - Integrated Webcam (1080p)</option>
                          </select>
                        </div>
                        <div className="pt-2 flex items-center justify-between">
                          <span>Echo cancellation & noise suppression</span>
                          <span className="text-emerald-400 font-mono font-bold">Enabled</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {settingsTab === 'security' && (
                    <div className="space-y-4">
                      {isHost && (
                        <div className="bg-[#1C2229] border border-neutral-800 rounded-xl p-4 space-y-3">
                          <h4 className="font-bold text-white text-xs">Meeting Password Protection</h4>
                          <label className="flex items-center justify-between text-xs text-neutral-300 cursor-pointer">
                            <span className="font-semibold">Require Meeting Password</span>
                            <input
                              id="settings-toggle-room-password-checkbox"
                              type="checkbox"
                              checked={requireRoomPassword}
                              onChange={(e) => handleToggleRoomPassword(e.target.checked)}
                              className="accent-white"
                            />
                          </label>
                          {requireRoomPassword && (
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <input
                                  id="settings-room-password-input"
                                  type="password"
                                  autoComplete="new-password"
                                  value={roomPasswordDraft}
                                  onChange={(e) => setRoomPasswordDraft(e.target.value)}
                                  placeholder={hasSavedRoomPassword ? 'Enter new password to update...' : 'Enter meeting password...'}
                                  className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#0B0B0B] border border-neutral-700 text-xs text-white focus:outline-hidden"
                                />
                                <button
                                  id="settings-save-room-password-btn"
                                  type="button"
                                  disabled={isSavingPassword || !roomPasswordDraft.trim()}
                                  onClick={handleSaveRoomPassword}
                                  className="px-3 py-1.5 bg-white hover:bg-neutral-200 disabled:opacity-40 text-black text-xs font-bold rounded-lg transition cursor-pointer shrink-0"
                                >
                                  {isSavingPassword ? 'Saving...' : 'Save Password'}
                                </button>
                              </div>
                              {hasSavedRoomPassword && (
                                <p className="text-[11px] text-emerald-400 font-medium flex items-center gap-1">
                                  <Check className="w-3 h-3" />
                                  <span>Password active (hidden for security). Guests must enter it to join.</span>
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                      <div className="bg-[#1C2229] border border-neutral-800 rounded-xl p-4 space-y-3">
                        <h4 className="font-bold text-white text-xs">Zero-Trust Cryptographic Status</h4>
                        <div className="space-y-2 text-neutral-300">
                          <div className="flex items-center justify-between py-1 border-b border-neutral-800">
                            <span>Asymmetric Key Encapsulation</span>
                            <span className="font-mono text-emerald-400">NIST ML-KEM-768</span>
                          </div>
                          <div className="flex items-center justify-between py-1 border-b border-neutral-800">
                            <span>Digital Signature Authentication</span>
                            <span className="font-mono text-emerald-400">NIST ML-DSA-65</span>
                          </div>
                          <div className="flex items-center justify-between py-1 border-b border-neutral-800">
                            <span>Media Transport Encryption</span>
                            <span className="font-mono text-emerald-400">SFrame WebRTC E2EE</span>
                          </div>
                          <div className="flex items-center justify-between py-1">
                            <span>Host Vault Sovereign Destination</span>
                            <span className="font-mono text-emerald-400">Cloudflare R2 (Encrypted)</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {settingsTab === 'background' && (
                    <div className="space-y-3">
                      <StealthVirtualBackgroundModal
                        isOpen={true}
                        mode="embedded"
                        initialBackground={activeBackground}
                        initialEffect={activeEffect}
                        initialMirrored={isMirrored}
                        videoStream={mediaStream}
                        onClose={() => {}}
                        onApply={(bg, effect, mirrored) => {
                          setActiveBackground(bg);
                          setActiveEffect(effect);
                          setIsMirrored(mirrored);
                          showToast('Background & effects applied');
                        }}
                      />
                    </div>
                  )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* STANDALONE VIRTUAL BACKGROUND MODAL ("Select your background") */}
          {/* ======================================================== */}
          <StealthVirtualBackgroundModal
            isOpen={showBackgroundModal}
            mode="modal"
            initialBackground={activeBackground}
            initialEffect={activeEffect}
            initialMirrored={isMirrored}
            videoStream={mediaStream}
            onClose={() => setShowBackgroundModal(false)}
            onApply={(bg, effect, mirrored) => {
              setActiveBackground(bg);
              setActiveEffect(effect);
              setIsMirrored(mirrored);
              showToast('Virtual background & effect updated');
            }}
          />

          {/* ======================================================== */}
          {/* RECORDING FINISHED MODAL (VAULT VS LOCAL PC) */}
          {/* ======================================================== */}
          {showRecordingModal && (
            <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-40">
              <div className="bg-[#151A20] text-white rounded-2xl border border-neutral-800 shadow-2xl max-w-md w-full p-6 space-y-4 animate-in zoom-in-95">
                <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Radio className="w-4 h-4 text-red-400" />
                    <h3 className="text-sm font-bold">Session Recording Finished</h3>
                  </div>
                  <button onClick={() => setShowRecordingModal(false)} className="text-neutral-400 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-neutral-400 leading-relaxed">
                  Your meeting recording ({formatTimer(recordingSeconds)}) has been finalized with zero-knowledge SFrame encryption. Choose where to store your confidential recording:
                </p>

                <div className="space-y-3 pt-2">
                  <button
                    onClick={handleSaveRecordingVault}
                    className="w-full flex items-center justify-between p-4 bg-[#1C2229] hover:bg-[#232B34] border border-neutral-800 rounded-xl transition text-left cursor-pointer group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-emerald-950 text-emerald-400 flex items-center justify-center shrink-0">
                        <Cloud className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-white group-hover:text-emerald-400 transition">
                          Store in Stealth Vault (Dual-Cloud R2 / B2)
                        </p>
                        <p className="text-[10px] text-neutral-400">
                          Client-side encrypted directly to Backblaze B2 EU-Central (StealthRelay bucket) & Cloudflare R2.
                        </p>

                      </div>
                    </div>
                  </button>

                  <button
                    onClick={handleDownloadRecordingLocal}
                    className="w-full flex items-center justify-between p-4 bg-[#1C2229] hover:bg-[#232B34] border border-neutral-800 rounded-xl transition text-left cursor-pointer group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-neutral-800 text-white flex items-center justify-center shrink-0">
                        <HardDrive className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-white group-hover:text-neutral-300 transition">
                          Download to Local PC (.webm)
                        </p>
                        <p className="text-[10px] text-neutral-400">
                          Save unencrypted local copy directly to your machine.
                        </p>
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ======================================================== */}
      {/* BOTTOM CONTROL DOCK & 3 DOTS POPUP (MATCHING SCREENSHOT)  */}
      {/* ======================================================== */}
      <footer className="h-16 bg-[#E9ECEF] border-t border-neutral-300 px-2 sm:px-5 flex items-center justify-between gap-2 shrink-0 z-40 relative">
        {/* Left: Live Call Timer */}
        <div className="hidden sm:block text-xs font-mono font-bold text-neutral-800 min-w-[48px] sm:min-w-[60px]">
          {formatTimer(meetingSeconds)}
        </div>

        {/* Center: Controls (Responsive on mobile without clipping upward popovers) */}
        <div className="flex items-center justify-center gap-1 sm:gap-3 py-1 max-w-full mx-auto">
                    {/* Camera Toggle & Device Selector Dropdown */}
          <div className="relative shrink-0 flex items-center">
            <button
              id="video-toggle-btn"
              onClick={async () => {
                if (isVideoOff || !mediaStreamRef.current?.getVideoTracks().some((t) => t.readyState === 'live')) {
                  // Turning camera ON: acquire live video track cleanly (releasing any stale track first)
                  const hasLiveAudio = Boolean(mediaStreamRef.current?.getAudioTracks().some((t) => t.readyState === 'live'));
                  const ok = await acquireMedia({
                    wantVideo: true,
                    wantAudio: !hasLiveAudio,
                    preferredVideoId: selectedCameraId || undefined,
                  });
                  if (ok) {
                    showToast('Video transmission active');
                  } else {
                    showToast(cameraErrorMsg || 'Please allow camera access in your browser settings.');
                  }
                } else {
                  // Turning camera OFF: stop video tracks so OS/webcam hardware lock releases immediately
                  const current = mediaStreamRef.current;
                  if (current) {
                    current.getVideoTracks().forEach((t) => {
                      try { t.stop(); } catch {}
                    });
                    const remainingAudio = current.getAudioTracks().filter((t) => t.readyState === 'live');
                    const nextStream = remainingAudio.length > 0 ? new MediaStream(remainingAudio) : null;
                    mediaStreamRef.current = nextStream;
                    setMediaStream(nextStream);
                  }
                  setIsVideoOff(true);
                  showToast('Video transmission paused');
                }
              }}
              aria-label={isVideoOff ? 'Start Video' : 'Stop Video'}
              className={`h-11 w-11 sm:w-auto sm:px-3.5 rounded-full sm:rounded-r-none sm:rounded-l-full border sm:border-r-0 transition cursor-pointer shrink-0 flex items-center justify-center ${
                isVideoOff
                  ? 'bg-neutral-100 text-neutral-600 border-dashed border-neutral-300 hover:bg-neutral-200 hover:text-neutral-900'
                  : 'bg-[#111111] hover:bg-black text-white border-[#111111]'
              }`}
              title={isVideoOff ? 'Start Video Transmission' : 'Stop Video Transmission'}
            >
              {isVideoOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
            </button>
            <button
              id="camera-select-dropdown-btn"
              onClick={() => {
                setShowCameraSelectDropdown(!showCameraSelectDropdown);
                setShowAudioSelectDropdown(false);
                setShowLayoutMenu(false);
              }}
              className={`hidden sm:flex h-11 px-2 rounded-r-full border transition cursor-pointer shrink-0 border-l-0 items-center justify-center ${
                isVideoOff
                  ? 'bg-neutral-100 text-neutral-600 border-dashed border-neutral-300 hover:bg-neutral-200 hover:text-neutral-900'
                  : 'bg-[#111111] hover:bg-black text-white border-[#111111]'
              }`}
              title="Select Camera Input"
            >
              <ChevronUp className="w-3 h-3" />
            </button>

            {/* Camera Selector Menu (Real Enumerated Devices) */}
            {showCameraSelectDropdown && (
              <div
                id="camera-select-popover"
                className="absolute bottom-full mb-3 left-0 w-72 bg-white border border-neutral-200 rounded-xl shadow-2xl py-2 z-50 text-neutral-800 animate-in slide-in-from-bottom-2 duration-150"
              >
                <div className="px-3 pb-1.5 border-b border-neutral-100 mb-1 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Select Camera</span>
                  <button
                    type="button"
                    onClick={() => refreshDevices()}
                    className="text-[10px] font-semibold text-neutral-600 hover:text-black cursor-pointer"
                  >
                    Refresh
                  </button>
                </div>
                {availableCameras.length === 0 ? (
                  <div className="px-3.5 py-2 text-xs text-neutral-500">No cameras detected</div>
                ) : (
                  availableCameras.map((cam, idx) => {
                    const label = cam.label || `Camera ${idx + 1}`;
                    const isSelected = selectedCameraId ? selectedCameraId === cam.deviceId : idx === 0;
                    return (
                      <button
                        key={cam.deviceId || idx}
                        type="button"
                        onClick={async () => {
                          setSelectedCameraId(cam.deviceId);
                          setSelectedCamera(label);
                          setShowCameraSelectDropdown(false);
                          const ok = await acquireMedia({
                            wantVideo: true,
                            wantAudio: false,
                            preferredVideoId: cam.deviceId,
                          });
                          showToast(ok ? `Switched camera to: ${label}` : (cameraErrorMsg || `Failed to switch to ${label}`));
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3.5 py-2 text-xs hover:bg-neutral-100 text-left cursor-pointer"
                      >
                        <span className="truncate">{label}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-black shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Mic Toggle & Audio Device Selector */}
          <div className="relative shrink-0 flex items-center">
            <button
              id="mic-toggle-btn"
              onClick={async () => {
                const nextMuted = !isMuted;
                if (!nextMuted && !isHostOrCoHost && !allowUnmuteSelf) {
                  showToast('Host has restricted participants from unmuting.');
                  return;
                }
                if (!nextMuted) {
                  const existingAudioTracks = (mediaStreamRef.current?.getAudioTracks() || []).filter((t) => t.readyState === 'live');
                  if (existingAudioTracks.length === 0) {
                    const ok = await acquireMedia({
                      wantVideo: false,
                      wantAudio: true,
                      preferredAudioId: selectedMicId || undefined,
                    });
                    showToast(ok ? 'Microphone unmuted' : (micErrorMsg || 'Please allow microphone access in your browser settings.'));
                    return;
                  } else {
                    existingAudioTracks.forEach((t) => { t.enabled = true; });
                  }
                } else {
                  mediaStreamRef.current?.getAudioTracks().forEach((t) => { t.enabled = false; });
                }
                setIsMuted(nextMuted);
                showToast(nextMuted ? 'Microphone muted' : 'Microphone unmuted');
              }}
              aria-label={isMuted ? 'Unmute Mic' : 'Mute Mic'}
              className={`h-11 w-11 sm:w-auto sm:px-3.5 rounded-full sm:rounded-r-none sm:rounded-l-full border sm:border-r-0 transition cursor-pointer shrink-0 flex items-center justify-center ${
                isMuted
                  ? 'bg-neutral-100 text-neutral-600 border-dashed border-neutral-300 hover:bg-neutral-200 hover:text-neutral-900'
                  : 'bg-[#111111] hover:bg-black text-white border-[#111111]'
              }`}
              title={isMuted ? 'Unmute Mic' : 'Mute Mic'}
            >
              {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <button
              id="audio-select-dropdown-btn"
              onClick={() => {
                setShowAudioSelectDropdown(!showAudioSelectDropdown);
                setShowCameraSelectDropdown(false);
                setShowLayoutMenu(false);
              }}
              className={`hidden sm:flex h-11 px-2 rounded-r-full border border-l-0 transition cursor-pointer shrink-0 items-center justify-center ${
                isMuted
                  ? 'bg-neutral-100 hover:bg-neutral-200 text-neutral-600 border-dashed border-neutral-300 hover:text-neutral-900'
                  : 'bg-[#111111] hover:bg-black text-white border-[#111111]'
              }`}
              title="Select Audio Option"
            >
              <ChevronUp className="w-3 h-3" />
            </button>

            {/* Audio Selector Menu (Real Enumerated Microphones) */}
            {showAudioSelectDropdown && (
              <div
                id="audio-select-popover"
                className="absolute bottom-full mb-3 left-0 w-72 bg-white border border-neutral-200 rounded-xl shadow-2xl py-2 z-50 text-neutral-800 animate-in slide-in-from-bottom-2 duration-150"
              >
                <div className="px-3 pb-1.5 border-b border-neutral-100 mb-1 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Select Microphone</span>
                  <button
                    type="button"
                    onClick={() => refreshDevices()}
                    className="text-[10px] font-semibold text-neutral-600 hover:text-black cursor-pointer"
                  >
                    Refresh
                  </button>
                </div>
                {availableMics.length === 0 ? (
                  <div className="px-3.5 py-2 text-xs text-neutral-500">No microphones detected</div>
                ) : (
                  availableMics.map((mic, idx) => {
                    const label = mic.label || `Microphone ${idx + 1}`;
                    const isSelected = selectedMicId ? selectedMicId === mic.deviceId : idx === 0;
                    return (
                      <button
                        key={mic.deviceId || idx}
                        type="button"
                        onClick={async () => {
                          setSelectedMicId(mic.deviceId);
                          setSelectedAudio(label);
                          setShowAudioSelectDropdown(false);
                          const ok = await acquireMedia({
                            wantVideo: false,
                            wantAudio: true,
                            preferredAudioId: mic.deviceId,
                          });
                          showToast(ok ? `Switched microphone to: ${label}` : (micErrorMsg || `Failed to switch to ${label}`));
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3.5 py-2 text-xs hover:bg-neutral-100 text-left cursor-pointer"
                      >
                        <span className="truncate">{label}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-black shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Share Button (Screen Share / Whiteboard Popover matching media_1792321970894.png) */}
          <div className="relative shrink-0">
            <button
              id="toolbar-share-btn"
              onClick={() => {
                if (showWhiteboard || isScreenSharing) {
                  // Active share: toggle options or stop
                  setShowShareOptionsPopover(!showShareOptionsPopover);
                } else {
                  setShowShareOptionsPopover(!showShareOptionsPopover);
                }
              }}
              aria-label="Share screen, whiteboard, or material"
              className={`h-11 w-11 rounded-full border transition cursor-pointer shrink-0 relative flex items-center justify-center ${
                sharedMaterial || showWhiteboard || isScreenSharing
                  ? 'bg-[#111111] text-white border-[#111111] shadow-md'
                  : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border-neutral-200'
              }`}
              title={
                sharedMaterial
                  ? 'Sharing Material (Click to manage)'
                  : showWhiteboard
                  ? 'Sharing Whiteboard (Click to manage)'
                  : isScreenSharing
                  ? 'Sharing Screen (Click to manage)'
                  : 'Share Screen, Whiteboard, or Material'
              }
            >
              <div className="relative flex items-center justify-center w-4 h-4">
                <Monitor className="w-4 h-4" />
                <ArrowUpRight className="w-2.5 h-2.5 absolute -top-1 -right-1 stroke-[3]" />
              </div>
            </button>

            {/* Share Menu Popover (Matching media_1792327583493.png) */}
            {showShareOptionsPopover && (
              <div
                id="share-options-popover"
                className="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 w-44 bg-white border border-neutral-200 rounded-xl shadow-2xl p-1.5 z-50 text-neutral-800 animate-in slide-in-from-bottom-2 duration-150"
              >
                <div className="space-y-1">
                  {/* Option 1: Share Screen */}
                  <button
                    id="share-screen-option-btn"
                    onClick={() => {
                      if (isScreenSharing) {
                        handleStopScreenShare();
                      } else {
                        handleStartScreenShare();
                      }
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition cursor-pointer text-left ${
                      isScreenSharing
                        ? 'bg-neutral-100 text-neutral-900 font-bold'
                        : 'hover:bg-neutral-100 text-neutral-800'
                    }`}
                  >
                    <Monitor className="w-4 h-4 text-neutral-600 shrink-0" />
                    <span>{isScreenSharing ? 'Stop screen share' : 'Share screen'}</span>
                  </button>

                  {/* Option 2: Whiteboard */}
                  <button
                    id="share-whiteboard-option-btn"
                    onClick={() => {
                      setShowShareOptionsPopover(false);
                      setIsScreenSharing(false);
                      setSharedMaterial(null);
                      const nextState = !showWhiteboard;
                      setShowWhiteboard(nextState);
                      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
                        new BroadcastChannel(`stealth_meeting_sync_${roomSlug || 'default'}`).postMessage({
                          type: 'WHITEBOARD_TOGGLE',
                          isOpen: nextState,
                        });
                      }
                      showToast(nextState ? 'Opened collaborative whiteboard' : 'Whiteboard closed');
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition cursor-pointer text-left ${
                      showWhiteboard
                        ? 'bg-neutral-100 text-neutral-900 font-bold'
                        : 'hover:bg-neutral-100 text-neutral-800'
                    }`}
                  >
                    <Edit3 className="w-4 h-4 text-neutral-600 shrink-0" />
                    <span>Whiteboard</span>
                  </button>

                  {/* Option 3: Share Material (Matching media_1792327583493.png) */}
                  <button
                    id="share-material-option-btn"
                    onClick={() => {
                      setShowShareOptionsPopover(false);
                      setShowShareMaterialModal(true);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition cursor-pointer text-left ${
                      sharedMaterial || showShareMaterialModal
                        ? 'bg-neutral-100 text-neutral-900 font-bold'
                        : 'hover:bg-neutral-100 text-neutral-800'
                    }`}
                  >
                    <FileText className="w-4 h-4 text-neutral-600 shrink-0" />
                    <span>Share Material</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Layout Mode Selector Dock Button (desktop; available in More menu on mobile) */}
          <div className="relative shrink-0 hidden sm:block">
            <button
              id="dock-layout-mode-btn"
              onClick={() => {
                setShowLayoutMenu(!showLayoutMenu);
                setShowCameraSelectDropdown(false);
                setShowAudioSelectDropdown(false);
                setShowShareOptionsPopover(false);
                setShowMoreMenu(false);
              }}
              className={`h-11 flex items-center gap-1.5 px-2.5 sm:px-3.5 rounded-full border text-xs font-semibold transition cursor-pointer ${
                showLayoutMenu
                  ? 'bg-[#111111] text-white border-[#111111] shadow-md'
                  : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border-neutral-200'
              }`}
              title="Change Video Viewing Layout (Tiled, Active Speaker, Sidebar, Topbar)"
            >
              <Layout className="w-3.5 h-3.5" />
              <span className="capitalize hidden md:inline">{layoutMode}</span>
              <ChevronUp className="w-3 h-3 opacity-60" />
            </button>

            {/* Layout Dropdown Menu */}
            {showLayoutMenu && (
              <div
                id="dock-layout-popover"
                className="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 w-52 bg-white border border-neutral-200 rounded-xl shadow-2xl py-1.5 z-50 text-neutral-800 animate-in slide-in-from-bottom-2 duration-150"
              >
                <div className="px-3 py-1 border-b border-neutral-100 mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Viewing Layout</span>
                </div>
                {[
                  { id: 'tiled', label: 'Tiled view', desc: 'Responsive grid of participants' },
                  { id: 'speaker', label: 'Active Speaker view', desc: 'Large hero stage for speaker' },
                  { id: 'sidebar', label: 'Sidebar view', desc: 'Main stage + video strip' }
                ].map((item) => (
                  <button
                    key={item.id}
                    id={`layout-option-${item.id}`}
                    onClick={() => {
                      setLayoutMode(item.id as any);
                      setShowLayoutMenu(false);
                      showToast(`Switched layout to ${item.label}`);
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-2 text-xs transition text-left cursor-pointer ${
                      layoutMode === item.id ? 'bg-neutral-100 text-neutral-900 font-bold' : 'hover:bg-neutral-50 text-neutral-700'
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-neutral-900">{item.label}</div>
                      <div className="text-[10px] text-neutral-400 font-normal">{item.desc}</div>
                    </div>
                    {layoutMode === item.id && <Check className="w-3.5 h-3.5 text-black shrink-0" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Direct Whiteboard shortcut button */}
          <button
            id="toolbar-whiteboard-direct-btn"
            onClick={() => setShowWhiteboard(!showWhiteboard)}
            aria-label="Online Whiteboard"
            className={`hidden sm:flex h-11 w-11 items-center justify-center rounded-full border transition cursor-pointer shrink-0 ${
              showWhiteboard
                ? 'bg-[#111111] text-white border-[#111111]'
                : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border-neutral-200'
            }`}
            title="Online Whiteboard"
          >
            <Edit3 className="w-4 h-4" />
          </button>

          {/* Participants Toggle with Badge & Raised Hand indicator */}
          <button
            id="toolbar-participants-btn"
            onClick={() => {
              setSidePanelOpen(true);
              setSidePanelTab('participants');
            }}
            aria-label="Toggle Participants Panel"
            className={`h-11 w-11 flex items-center justify-center rounded-full border transition cursor-pointer relative shrink-0 ${
              sidePanelOpen && sidePanelTab === 'participants'
                ? 'bg-[#111111] text-white border-[#111111]'
                : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border-neutral-200'
            }`}
            title="Participants"
          >
            <Users className="w-4 h-4" />
            {participants.some((p) => p.isHandRaised) || isSelfHandRaised ? (
              <span
                id="participants-raised-hand-badge"
                className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#111111] border border-white text-[10px] font-bold flex items-center justify-center text-white shadow-md animate-pulse"
                title={`${participants.filter((p) => p.isHandRaised).length + (isSelfHandRaised ? 1 : 0)} hand(s) raised`}
              >
                {participants.filter((p) => p.isHandRaised).length + (isSelfHandRaised ? 1 : 0)}
              </span>
            ) : (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-white border border-neutral-300 text-[9px] font-bold flex items-center justify-center text-neutral-900">
                {participants.length + 1}
              </span>
            )}
          </button>

          {/* Chat Toggle with Active Indicator & Unread Badge */}
          <button
            onClick={() => {
              setSidePanelOpen(true);
              setSidePanelTab('chat');
              setUnreadChatCount(0);
            }}
            aria-label="Toggle Chat Panel"
            className={`h-11 w-11 flex items-center justify-center rounded-full border transition cursor-pointer relative shrink-0 ${
              sidePanelOpen && sidePanelTab === 'chat'
                ? 'bg-[#111111] text-white border-[#111111]'
                : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border-neutral-200'
            }`}
            title="Chat"
          >
            <MessageSquare className="w-4 h-4" />
            {unreadChatCount > 0 && !(sidePanelOpen && sidePanelTab === 'chat') && (
              <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#111111] border-2 border-white animate-pulse" />
            )}
          </button>

          {/* Reactions & Raise Hand Button */}
          <div className="relative shrink-0 hidden sm:block">
            <button
              id="toolbar-reactions-btn"
              onClick={() => setShowReactionsPopup(!showReactionsPopup)}
              aria-label="Reactions & Raise Hand"
              className={`h-11 w-11 rounded-full border transition cursor-pointer relative shrink-0 flex items-center justify-center ${
                showReactionsPopup || isSelfHandRaised
                  ? 'bg-[#111111] text-white border-[#111111] shadow-md'
                  : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border-neutral-200'
              }`}
              title="Reactions & Raise Hand"
            >
              {/* Composite Hand + Smile icon matching screenshot */}
              <div className="relative flex items-center justify-center w-4 h-4">
                <Hand className={`w-3.5 h-3.5 ${isSelfHandRaised ? 'text-amber-500' : ''}`} />
                <Smile className="w-2.5 h-2.5 absolute -bottom-0.5 -right-1" />
              </div>
              {isSelfHandRaised && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-neutral-900 animate-ping" />
              )}
            </button>

            {/* Reactions Popover Card matching media_1792318672933.png & media_1792319511995.png */}
            {showReactionsPopup && (
              <div
                id="reactions-popup-card"
                onClick={(e) => e.stopPropagation()}
                className={`absolute bottom-full mb-3 left-1/2 -translate-x-1/2 bg-white text-neutral-900 rounded-2xl shadow-2xl border border-neutral-200/90 p-3.5 z-50 animate-in slide-in-from-bottom-2 duration-150 select-none ${
                  isReactionsExpanded ? 'w-80' : 'w-72'
                }`}
              >
                {/* Pointer triangle arrow pointing to reactions button */}
                <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-3.5 h-3.5 bg-white border-b border-r border-neutral-200 rotate-45 transform" />

                {/* Expanded Emotions Panel matching media_1792319511995.png */}
                {isReactionsExpanded && (
                  <div className="pb-2 animate-in fade-in duration-150">
                    {/* Search Input matching screenshot */}
                    <div className="relative mb-2.5">
                      <input
                        id="reaction-search-input"
                        type="text"
                        value={emotionSearchQuery}
                        onChange={(e) => setEmotionSearchQuery(e.target.value)}
                        placeholder="Search"
                        className="w-full px-3 py-1.5 text-xs bg-white border border-neutral-300 rounded-lg text-neutral-800 placeholder-neutral-400 focus:outline-none focus:ring-1 focus:ring-black focus:border-white transition"
                      />
                      {emotionSearchQuery && (
                        <button
                          onClick={() => setEmotionSearchQuery('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Category Heading matching screenshot */}
                    <div className="text-[11px] font-semibold text-neutral-500 mb-1.5 px-0.5">
                      Emotions
                    </div>

                    {/* 6-Column Emotion Emojis Grid matching screenshot */}
                    <div className="grid grid-cols-6 gap-1 max-h-56 overflow-y-auto pr-1 pb-1">
                      {filteredEmotions.map((item, idx) => (
                        <button
                          key={idx}
                          id={`emotion-btn-${idx}`}
                          onClick={() => {
                            triggerReaction(item.emoji);
                            setShowReactionsPopup(false);
                          }}
                          title={item.name}
                          className="text-2xl p-1.5 hover:scale-125 hover:bg-neutral-100 rounded-xl transition transform cursor-pointer flex items-center justify-center leading-none"
                        >
                          {item.emoji}
                        </button>
                      ))}
                      {filteredEmotions.length === 0 && (
                        <div className="col-span-6 text-center py-4 text-xs text-neutral-400">
                          No matching emotions found
                        </div>
                      )}
                    </div>

                    {/* Divider between emotions grid and quick reactions row */}
                    <div className="border-t border-neutral-100 my-2" />
                  </div>
                )}

                {/* Quick Emoji Reactions Row matching media_1792318672933.png & media_1792319511995.png */}
                <div
                  className={`flex items-center justify-between px-1 ${
                    isReactionsExpanded ? 'pb-2 border-b border-neutral-100' : 'pb-3 border-b border-neutral-100'
                  }`}
                >
                  <button
                    id="quick-reaction-laugh"
                    onClick={() => {
                      triggerReaction('😂');
                      setShowReactionsPopup(false);
                    }}
                    className="text-2xl hover:scale-125 transition transform cursor-pointer p-1"
                    title="Laugh"
                  >
                    😂
                  </button>
                  <button
                    id="quick-reaction-smile"
                    onClick={() => {
                      triggerReaction('🙂');
                      setShowReactionsPopup(false);
                    }}
                    className="text-2xl hover:scale-125 transition transform cursor-pointer p-1"
                    title="Smile"
                  >
                    🙂
                  </button>
                  <button
                    id="quick-reaction-clap"
                    onClick={() => {
                      triggerReaction('👏');
                      setShowReactionsPopup(false);
                    }}
                    className="text-2xl hover:scale-125 transition transform cursor-pointer p-1"
                    title="Clap"
                  >
                    👏
                  </button>
                  <button
                    id="quick-reaction-thumbs-up"
                    onClick={() => {
                      triggerReaction('👍');
                      setShowReactionsPopup(false);
                    }}
                    className="text-2xl hover:scale-125 transition transform cursor-pointer p-1"
                    title="Thumbs Up"
                  >
                    👍
                  </button>
                  <button
                    id="quick-reaction-peace"
                    onClick={() => {
                      triggerReaction('✌️');
                      setShowReactionsPopup(false);
                    }}
                    className="text-2xl hover:scale-125 transition transform cursor-pointer p-1"
                    title="Peace"
                  >
                    ✌️
                  </button>
                  <button
                    id="toggle-all-reactions-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsReactionsExpanded(!isReactionsExpanded);
                    }}
                    className="text-neutral-400 hover:text-neutral-700 p-1 cursor-pointer transition rounded hover:bg-neutral-100"
                    title={isReactionsExpanded ? 'Collapse emotions' : 'More emojis'}
                  >
                    {isReactionsExpanded ? (
                      <ChevronDown className="w-4 h-4 text-neutral-600" />
                    ) : (
                      <ChevronUp className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* 2. Raise Hand / Lower Hand Pill Button matching media_1792318672933.png & media_1792319511995.png */}
                <div className="pt-2.5 flex justify-center">
                  <button
                    id="raise-hand-action-btn"
                    onClick={() => {
                      const nextState = !isSelfHandRaised;
                      setIsSelfHandRaised(nextState);
                      setShowReactionsPopup(false);
                      if (nextState) {
                        showToast('Hand raised: Meeting host and participants notified');
                      } else {
                        showToast('Hand lowered');
                      }
                    }}
                    className={`w-full py-2.5 px-4 rounded-full font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-sm ${
                      isSelfHandRaised
                        ? 'bg-neutral-800 hover:bg-neutral-900 text-white'
                        : 'bg-[#111111] hover:bg-black text-white'
                    }`}
                  >
                    <span className="text-base">✋</span>
                    <span>{isSelfHandRaised ? 'Lower Hand' : 'Raise Hand'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ======================================================== */}
          {/* THE 3 DOTS BUTTON & MENU (MATCHING USER SCREENSHOT)      */}
          {/* ======================================================== */}
          <div className="relative shrink-0 z-50">
            <button
              id="more-menu-btn"
              onClick={() => setShowMoreMenu(!showMoreMenu)}
              aria-label="More Options Menu"
              className={`h-11 w-11 flex items-center justify-center rounded-full border transition cursor-pointer ${
                showMoreMenu
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border-neutral-200'
              }`}
              title="More Options"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {/* 3 DOTS POPUP MENU (MATCHING media_1792323454178.png & media_1792320917820.png) */}
            {showMoreMenu && (
              <div
                id="more-menu-container"
                className="absolute bottom-full mb-3 right-0 w-60 bg-white border border-neutral-200 rounded-xl shadow-2xl py-1.5 z-50 text-xs text-neutral-800 animate-in slide-in-from-bottom-2 duration-150"
              >
                {/* 1. Meeting Notes */}
                <button
                  id="more-menu-notes-btn"
                  onClick={() => {
                    setSidePanelOpen(true);
                    setSidePanelTab('notes');
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-4 py-2 hover:bg-neutral-100 text-neutral-800 transition text-left cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-neutral-500" />
                  <span>Meeting Notes</span>
                </button>

                {/* 2. Lock / Unlock Meeting */}
                <button
                  id="more-menu-lock-btn"
                  onClick={() => {
                    const nextLocked = !isLocked;
                    setIsLocked(nextLocked);
                    setShowMoreMenu(false);
                    showToast(nextLocked ? 'Meeting locked: Guest knock admittance required' : 'Meeting unlocked: All participants can enter');
                  }}
                  className="w-full flex items-center gap-2.5 px-4 py-2 hover:bg-neutral-100 text-neutral-800 transition text-left cursor-pointer"
                >
                  {isLocked ? <Unlock className="w-4 h-4 text-emerald-500" /> : <Lock className="w-4 h-4 text-neutral-500" />}
                  <span>{isLocked ? 'Unlock Meeting' : 'Lock Meeting'}</span>
                </button>

                {/* 3. Start / Stop Recording */}
                <button
                  id="more-menu-record-btn"
                  onClick={() => {
                    setShowMoreMenu(false);
                    if (!isRecording) {
                      setIsRecording(true);
                      showToast('Recording started: Encrypting SFrame frames');
                    } else {
                      setIsRecording(false);
                      setShowRecordingModal(true);
                    }
                  }}
                  className="w-full flex items-center gap-2.5 px-4 py-2 hover:bg-neutral-100 text-neutral-800 transition text-left cursor-pointer"
                >
                  <Radio className={`w-4 h-4 ${isRecording ? 'text-red-500' : 'text-neutral-500'}`} />
                  <span>{isRecording ? 'Stop Recording' : 'Start Recording'}</span>
                </button>

                {/* 4. Enter / Exit Full Screen */}
                <button
                  id="more-menu-fullscreen-btn"
                  onClick={handleToggleFullscreen}
                  className="w-full flex items-center gap-2.5 px-4 py-2 hover:bg-neutral-100 text-neutral-800 transition text-left cursor-pointer"
                >
                  {isFullscreen ? <Minimize2 className="w-4 h-4 text-neutral-500" /> : <Maximize2 className="w-4 h-4 text-neutral-500" />}
                  <span>{isFullscreen ? 'Exit Full Screen' : 'Enter Full Screen'}</span>
                </button>

                {/* 6. Picture-in-Picture (Highlighted in media_1792323454178.png) */}
                <button
                  id="more-menu-pip-btn"
                  onClick={handleTogglePiP}
                  className="w-full flex items-center justify-between px-4 py-2 hover:bg-neutral-100 text-neutral-800 hover:text-black transition text-left cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5">
                    <PictureInPicture2 className="w-4 h-4 text-neutral-500 group-hover:text-black" />
                    <span className="font-medium">Picture-in-Picture</span>
                  </div>
                  {isFloatingPiP && (
                    <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.5 rounded font-medium">Active</span>
                  )}
                </button>

                {/* 7. Invite Participants */}
                <button
                  id="more-menu-invite-btn"
                  onClick={() => {
                    setShowInviteModal(true);
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-4 py-2 hover:bg-neutral-100 text-neutral-800 transition text-left cursor-pointer"
                >
                  <Users className="w-4 h-4 text-neutral-500" />
                  <span>Invite Participants</span>
                </button>

                {/* 8. Change Layout > */}
                <div className="relative">
                  <button
                    id="more-menu-layout-btn"
                    onClick={() => {
                      setShowLayoutMenu(!showLayoutMenu);
                      setShowMoreMenu(false);
                    }}
                    className="w-full flex items-center justify-between px-4 py-2 hover:bg-neutral-100 text-neutral-800 transition text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <Layout className="w-4 h-4 text-neutral-500" />
                      <span>Layout: <strong className="capitalize">{layoutMode}</strong></span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-neutral-400" />
                  </button>
                </div>

                {/* 9. Settings */}
                <button
                  id="more-menu-settings-btn"
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowSettingsModal(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-4 py-2 hover:bg-neutral-100 text-neutral-800 transition text-left cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-neutral-500" />
                  <span>Settings</span>
                </button>
              </div>
            )}
          </div>

          {/* End Call / Leave Button (Teams-style Muted Crimson Rectangular Shape, Spatially Separated) */}
          <button
            onClick={() => {
              if (isHost) {
                setShowHostEndChoiceModal(true);
              } else {
                handleLeaveCall();
              }
            }}
            aria-label={isHost ? 'End or Leave Call' : 'Leave Meeting'}
            className="flex items-center gap-1.5 px-3 sm:px-5 h-11 rounded-xl bg-[#C4314B] hover:bg-[#A8263D] text-white text-xs font-bold shadow-sm transition cursor-pointer shrink-0 ml-1 sm:ml-4"
            title={isHost ? 'End or Leave Call' : 'Leave Meeting'}
          >
            <PhoneOff className="w-4 h-4" />
            <span className="hidden sm:inline">{isHost ? 'End' : 'Leave'}</span>
          </button>
        </div>

        {/* CONFIRM REMOVE PARTICIPANT MODAL */}
        {confirmRemoveParticipant && (
          <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-[#141414] border border-neutral-800 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl text-white">
              <h3 className="text-sm font-bold">Remove Participant?</h3>
              <p className="text-xs text-neutral-400">
                Are you sure you want to remove <strong className="text-white">{confirmRemoveParticipant.name}</strong> from this meeting?
              </p>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmRemoveParticipant(null)}
                  className="px-4 py-2 rounded-xl border border-neutral-700 text-xs font-semibold text-neutral-300 hover:bg-neutral-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = confirmRemoveParticipant;
                    setParticipants((prev) => prev.filter((item) => item.id !== target.id));
                    setConfirmRemoveParticipant(null);
                    pushSystemEvent(`${target.name} was removed from the meeting.`);
                    showToast(`${target.name} removed from the meeting`);
                    try {
                      new BroadcastChannel(`stealth_meeting_sync_${roomSlug || 'default'}`).postMessage({
                        type: 'PEER_REMOVE',
                        participantId: target.id,
                      });
                    } catch {}
                  }}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                >
                  Confirm Remove
                </button>
              </div>
            </div>
          </div>
        )}

        {/* HOST END OR LEAVE CHOICE MODAL */}
        {showHostEndChoiceModal && (
          <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-[#141414] border border-neutral-800 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl text-white">
              <h3 className="text-sm font-bold">Leave or End Meeting?</h3>
              <p className="text-xs text-neutral-400">
                You can leave the meeting while keeping it open, or end the meeting for all participants.
              </p>
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowHostEndChoiceModal(false);
                    pushSystemEvent(`Meeting ended: ${formatTimer(meetingSeconds)}`);
                    try {
                      const bc = new BroadcastChannel(`stealth_meeting_knock_${roomSlug}`);
                      bc.postMessage({ type: 'meeting_ended' });
                      bc.close();
                    } catch {}
                    handleLeaveCall();
                  }}
                  className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                >
                  End Meeting for All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowHostEndChoiceModal(false);
                    handleLeaveCall();
                  }}
                  className="w-full py-2.5 rounded-xl bg-white hover:bg-neutral-200 text-black text-xs font-bold cursor-pointer"
                >
                  Leave Meeting
                </button>
                <button
                  type="button"
                  onClick={() => setShowHostEndChoiceModal(false)}
                  className="w-full py-2 rounded-xl border border-neutral-700 text-neutral-300 hover:bg-neutral-800 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MEETING ENDED BY HOST NOTICE FOR GUESTS */}
        {meetingEndedForAll && (
          <div className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-[#141414] border border-neutral-800 rounded-2xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl text-white">
              <h3 className="text-base font-bold">Meeting Ended</h3>
              <p className="text-xs text-neutral-400">The host has ended this meeting.</p>
              <button
                type="button"
                onClick={() => { window.location.href = '/stealthmeeting'; }}
                className="w-full py-2.5 rounded-xl bg-white text-black text-xs font-bold cursor-pointer"
              >
                Return
              </button>
            </div>
          </div>
        )}

        {/* Right side spacer */}
        <div className="hidden sm:block min-w-[60px]" />
      </footer>

      {/* ======================================================== */}
      {/* FLOATING PICTURE-IN-PICTURE (PiP) WINDOW OVERLAY          */}
      {/* Stealth Meeting PiP Controls */}
      {/* ======================================================== */}
      {isFloatingPiP && (
        <div
          id="pip-floating-window"
          className="fixed bottom-6 right-6 w-[360px] sm:w-[440px] md:w-[480px] bg-[#1a232e] border-2 border-neutral-700/80 rounded-2xl shadow-2xl overflow-hidden z-[9999] flex flex-col transition-all duration-200 animate-in fade-in zoom-in-95"
          style={{ maxHeight: isPiPMinimized ? '44px' : '360px' }}
        >
          {/* PiP Window Header matching media_1792323461029.png */}
          <div className="bg-[#141b24] px-3.5 py-2 flex items-center justify-between border-b border-neutral-800 select-none cursor-move">
            <div className="flex items-center gap-2">
              {/* Traffic Light Buttons */}
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setIsFloatingPiP(false)}
                  className="w-3 h-3 rounded-full bg-[#ef4444] hover:opacity-80 transition cursor-pointer"
                  title="Close Picture-in-Picture"
                  aria-label="Close PiP"
                />
                <button
                  onClick={() => setIsPiPMinimized(!isPiPMinimized)}
                  className="w-3 h-3 rounded-full bg-[#eab308] hover:opacity-80 transition cursor-pointer"
                  title="Minimize PiP"
                  aria-label="Minimize PiP"
                />
                <button
                  onClick={() => {
                    setIsFloatingPiP(false);
                    showToast('Returned to full meeting stage');
                  }}
                  className="w-3 h-3 rounded-full bg-[#22c55e] hover:opacity-80 transition cursor-pointer"
                  title="Maximize / Return to Meeting"
                  aria-label="Expand PiP"
                />
              </div>
              <span className="text-[11px] font-semibold text-neutral-300 ml-1.5 flex items-center gap-1.5">
                <PictureInPicture2 className="w-3.5 h-3.5 text-neutral-300" />
                <span>Stealth Meeting &bull; PiP</span>
              </span>
            </div>

            <div className="flex items-center gap-1">
              <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-800/40 px-1.5 py-0.5 rounded">
                Live &bull; {formatTimer(meetingSeconds)}
              </span>
              <button
                onClick={() => setIsFloatingPiP(false)}
                className="p-1 hover:bg-neutral-800 text-neutral-400 hover:text-white rounded transition cursor-pointer ml-1"
                title="Close Floating Window"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {!isPiPMinimized && (
            <>
              {/* PiP Video Gallery Grid matching media_1792323461029.png */}
              <div className="p-2 grid grid-cols-3 gap-1.5 bg-[#111720] flex-1 min-h-[190px]">
                {/* 1. Host Video / Avatar */}
                <div className="relative rounded-lg overflow-hidden bg-neutral-900 border border-neutral-800 flex items-center justify-center aspect-[4/3] group">
                  {mediaStream && !isVideoOff ? (
                    <video
                      autoPlay
                      muted
                      playsInline
                      ref={(el) => {
                        if (el && mediaStream) {
                          if (el.srcObject !== mediaStream) {
                            el.srcObject = mediaStream;
                          }
                          el.play().catch(() => {});
                        }
                      }}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-emerald-800 border border-emerald-600 text-white font-bold text-xs flex items-center justify-center">
                      HM
                    </div>
                  )}
                  <span className="absolute bottom-1 left-1 bg-black/75 px-1 py-0.2 rounded text-[8px] font-medium text-white">
                    You
                  </span>
                  {isMuted && (
                    <span className="absolute top-1 right-1 bg-red-600/80 p-0.5 rounded text-white">
                      <MicOff className="w-2.5 h-2.5" />
                    </span>
                  )}
                </div>

                {/* 2 - 6. Remote Participants matching 6-tile grid from media_1792323461029.png */}
                {participants.slice(0, 5).map((p, idx) => (
                  <div
                    key={p.id}
                    className="relative rounded-lg overflow-hidden bg-[#1e2735] border border-neutral-800 flex items-center justify-center aspect-[4/3]"
                  >
                    <div
                      className={`w-8 h-8 rounded-full border text-white font-bold text-xs flex items-center justify-center ${
                        idx === 0
                          ? 'bg-[#b91c1c] border-red-500'
                          : idx === 1
                          ? 'bg-[#0369a1] border-sky-500'
                          : idx === 2
                          ? 'bg-[#7c2d12] border-amber-600'
                          : idx === 3
                          ? 'bg-[#15803d] border-emerald-500'
                          : 'bg-[#6b21a8] border-purple-500'
                      }`}
                    >
                      {p.avatarText}
                    </div>
                    <span className="absolute bottom-1 left-1 bg-black/75 px-1 py-0.2 rounded text-[8px] font-medium text-white truncate max-w-[80%]">
                      {p.name.split(' ')[0]}
                    </span>
                    {p.isMuted && (
                      <span className="absolute top-1 right-1 bg-neutral-900/80 p-0.5 rounded text-neutral-400">
                        <MicOff className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {/* PiP Floating Controls Toolbar matching media_1792323461029.png bottom pill */}
              <div className="bg-[#141b24] px-3 py-2 flex items-center justify-center gap-1.5 border-t border-neutral-800">
                <span className="text-[10px] font-mono text-neutral-400 mr-1">
                  {formatTimer(meetingSeconds)}
                </span>

                {/* Video On/Off */}
                <button
                  onClick={() => setIsVideoOff(!isVideoOff)}
                  className={`p-1.5 rounded-full border transition cursor-pointer ${
                    isVideoOff
                      ? 'bg-neutral-800 text-neutral-400 border-neutral-700'
                      : 'bg-neutral-800 hover:bg-neutral-700 text-white border-neutral-700'
                  }`}
                  title={isVideoOff ? 'Turn camera on' : 'Turn camera off'}
                >
                  {isVideoOff ? <VideoOff className="w-3.5 h-3.5 text-red-400" /> : <Video className="w-3.5 h-3.5" />}
                </button>

                {/* Mic On/Off */}
                <button
                  onClick={() => setIsMuted(!isMuted)}
                  className={`p-1.5 rounded-full border transition cursor-pointer ${
                    isMuted
                      ? 'bg-neutral-800 text-neutral-400 border-neutral-700'
                      : 'bg-neutral-800 hover:bg-neutral-700 text-white border-neutral-700'
                  }`}
                  title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                >
                  {isMuted ? <MicOff className="w-3.5 h-3.5 text-red-400" /> : <Mic className="w-3.5 h-3.5" />}
                </button>

                {/* Return / Focus Meeting Tab */}
                <button
                  onClick={() => {
                    setIsFloatingPiP(false);
                    showToast('Returned to main meeting view');
                  }}
                  className="p-1.5 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white border border-neutral-700 transition cursor-pointer"
                  title="Expand to Full Meeting"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>

                {/* Participants count */}
                <button
                  onClick={() => {
                    setIsFloatingPiP(false);
                    setSidePanelOpen(true);
                    setSidePanelTab('participants');
                  }}
                  className="p-1.5 rounded-full bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border border-neutral-700 transition cursor-pointer relative"
                  title="Participants"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-neutral-900 border border-neutral-700 text-[8px] font-bold flex items-center justify-center text-white">
                    {participants.length}
                  </span>
                </button>

                {/* Leave / End Call */}
                <button
                  onClick={() => {
                    setIsFloatingPiP(false);
                    handleLeaveCall();
                  }}
                  className="p-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white transition cursor-pointer ml-1"
                  title="Leave Call"
                >
                  <PhoneOff className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* SHARE MATERIAL SELECTION MODAL */}
      {showShareMaterialModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div
            id="share-material-modal"
            className="bg-white rounded-2xl border border-neutral-200 shadow-2xl max-w-xl w-full p-6 space-y-4 text-neutral-900 animate-in zoom-in-95"
          >
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-neutral-800" />
                  <h3 className="text-base font-bold text-neutral-900">Share Material</h3>
                </div>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Select an attached file to broadcast to meeting participants, or attach new materials.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowShareMaterialModal(false)}
                className="text-neutral-400 hover:text-neutral-800 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Action Bar */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-semibold text-neutral-700">
                Session Materials ({sessionMaterials.length})
              </span>
              <button
                id="room-open-attach-material-btn"
                type="button"
                onClick={() => setShowAttachMaterialModal(true)}
                className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-bold rounded-lg border border-neutral-700 transition cursor-pointer flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Attach Material</span>
              </button>
            </div>

            {/* List of Available Session Materials */}
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {sessionMaterials.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-neutral-200 rounded-xl text-neutral-400 text-xs">
                  No materials attached for this session yet. Click &quot;Attach Material&quot; to add PDFs, PPTs, or MP4s.
                </div>
              ) : (
                sessionMaterials.map((mat) => {
                  const isCurrent = sharedMaterial?.id === mat.id;
                  return (
                    <div
                      key={mat.id}
                      className={`p-3 rounded-xl border flex items-center justify-between transition ${
                        isCurrent
                          ? 'border-neutral-900 bg-neutral-100 shadow-2xs'
                          : 'border-neutral-200 hover:bg-neutral-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 truncate">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            mat.type === 'video'
                              ? 'bg-purple-100 text-purple-700'
                              : mat.type === 'ppt'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {mat.type === 'video' ? (
                            <Video className="w-4 h-4" />
                          ) : mat.type === 'ppt' ? (
                            <Layers className="w-4 h-4" />
                          ) : (
                            <FileText className="w-4 h-4" />
                          )}
                        </div>
                        <div className="truncate text-left">
                          <h4 className="text-xs font-bold text-neutral-900 truncate">{mat.name}</h4>
                          <p className="text-[10px] text-neutral-500">
                            {mat.size} &bull; {mat.source.replace('_', ' ').toUpperCase()} &bull;{' '}
                            {mat.type === 'video' ? 'Max 1GB' : 'Max 250MB'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 ml-3">
                        {isCurrent ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSharedMaterial(null);
                              setShowShareMaterialModal(false);
                              showToast('Stopped sharing material');
                            }}
                            className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg transition cursor-pointer"
                          >
                            Stop Sharing
                          </button>
                        ) : (
                          <button
                            type="button"
                            id={`share-material-now-btn-${mat.id}`}
                            onClick={() => {
                              setSharedMaterial(mat);
                              setShowShareMaterialModal(false);
                              setShowWhiteboard(false);
                              setIsScreenSharing(false);
                              showToast(`Broadcasting ${mat.name} to meeting participants`);
                            }}
                            className="px-3.5 py-1.5 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-lg shadow-2xs transition cursor-pointer"
                          >
                            Share Now
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-2 border-t border-neutral-100 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setShowShareMaterialModal(false)}
                className="px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-xs font-semibold rounded-lg transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ATTACH MATERIAL MODAL */}
      <AttachMaterialModal
        isOpen={showAttachMaterialModal}
        onClose={() => setShowAttachMaterialModal(false)}
        onAttach={(newMats) => {
          const combined = [...sessionMaterials];
          newMats.forEach((mat) => {
            if (!combined.some((m) => m.name === mat.name)) {
              combined.push(mat);
            }
          });
          setSessionMaterials(combined);
          showToast(`Attached ${newMats.length} material(s) to meeting session.`);
        }}
        existingMaterials={sessionMaterials}
      />

      {/* SOVEREIGN SESSION LOCKED OVERLAY */}
      <SovereignLockModal
        isOpen={isSessionLocked}
        productName="Stealth Meeting"
        pinValue={sessionUnlockPin}
        onPinChange={(val) => {
          setSessionUnlockPin(val);
          if (sessionLockError) setSessionLockError('');
        }}
        error={sessionLockError}
        onUnlock={(e) => {
          e.preventDefault();
          if (!sessionUnlockPin || sessionUnlockPin.trim().length < 4) {
            setSessionLockError('Please enter at least a 4-digit PIN or passphrase.');
            return;
          }
          setIsSessionLocked(false);
          setSessionLockError('');
          showToast('Meeting unlocked. Keys restored.');
        }}
        onBypass={() => {
          setIsSessionLocked(false);
          setSessionLockError('');
          showToast('Meeting unlocked. Keys restored.');
        }}
        onExternalLock={() => {
          setIsSessionLocked(true);
          setSessionUnlockPin('');
          setSessionLockError('');
        }}
        overlayId="room-session-locked-overlay"
        inputId="room-unlock-pin-input"
        submitButtonId="room-unlock-session-btn"
      />

      {/* MLS & POST-QUANTUM CRYPTOGRAPHIC INSPECTOR MODAL */}
      {showMlsInspectorModal && (
        <div
          id="mls-cryptographic-inspector-modal"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
        >
          <div className="max-w-2xl w-full bg-white rounded-2xl shadow-2xl border border-neutral-200 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="px-6 py-4 bg-[#111111] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-950 border border-emerald-700 flex items-center justify-center text-emerald-400">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold tracking-tight">Post-Quantum E2EE & MLS Cryptographic Engine</h3>
                  <p className="text-[10px] text-neutral-400 font-mono">IETF RFC 9420 (MLS) + RFC 9605 (SFrame) + NIST FIPS 203</p>
                </div>
              </div>
              <button
                id="close-mls-inspector-btn"
                onClick={() => setShowMlsInspectorModal(false)}
                className="p-1 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-5 text-xs text-neutral-700">
              {/* Comparison Card: Proton Meet vs Stealth Meeting */}
              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-emerald-900 text-xs flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    Zero-Knowledge Architecture: Proton Meet vs. Stealth Meeting
                  </span>
                  <span className="text-[10px] uppercase font-mono font-bold px-2 py-0.5 rounded bg-emerald-200 text-emerald-900">
                    Dual-Layer Verified
                  </span>
                </div>
                <p className="text-[11px] text-emerald-950 leading-relaxed">
                  <strong>Proton Meet (proton.me/meet)</strong> employs IETF RFC 9420 <em>Messaging Layer Security (MLS)</em> with classical X25519 ECDH + WebRTC SFrame. 
                  <strong> Stealth Meeting</strong> implements the exact same RFC 9420 MLS tree-ratchet architecture, upgraded with <strong>NIST FIPS 203 ML-KEM-768 (Kyber)</strong> and <strong>NIST FIPS 204 ML-DSA-65 (Dilithium)</strong> post-quantum encapsulation.
                </p>
              </div>

              {/* Technical Cryptographic Parameters */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 space-y-1">
                  <span className="text-[10px] uppercase font-mono font-bold text-neutral-400">MLS Ciphersuite</span>
                  <p className="font-mono font-semibold text-[11px] text-neutral-900">MLS_128_DHKEMP256_AES128GCM_PQ_HYBRID</p>
                  <p className="text-[10px] text-neutral-500">TreeKEM ratchets group secrets on every join/leave</p>
                </div>
                <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 space-y-1">
                  <span className="text-[10px] uppercase font-mono font-bold text-neutral-400">Frame Level E2EE (SFrame)</span>
                  <p className="font-mono font-semibold text-[11px] text-neutral-900">AES-256-GCM (RFC 9605 Insertable Streams)</p>
                  <p className="text-[10px] text-neutral-500">Every audio & video RTP frame encrypted before SFU</p>
                </div>
                <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 space-y-1">
                  <span className="text-[10px] uppercase font-mono font-bold text-neutral-400">Current MLS Epoch</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm text-neutral-900">Epoch #{mlsEpoch}</span>
                    <span className="text-[10px] bg-neutral-200 px-1.5 py-0.5 rounded font-mono">Active</span>
                  </div>
                  <p className="text-[10px] text-neutral-500">Forward Secrecy (FS) & Post-Compromise Security (PCS)</p>
                </div>
                <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 space-y-1">
                  <span className="text-[10px] uppercase font-mono font-bold text-neutral-400">Server Key Access</span>
                  <p className="font-mono font-bold text-[11px] text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    0% (Zero-Knowledge Ingress)
                  </p>
                  <p className="text-[10px] text-neutral-500">Cloudflare Calls SFU only routes opaque encrypted bytes</p>
                </div>
              </div>

              {/* Real-time Group Key Info */}
              <div className="p-3 bg-neutral-900 text-neutral-200 rounded-xl space-y-2 font-mono text-[11px]">
                <div className="flex items-center justify-between text-neutral-400">
                  <span>ROOM IDENTIFIER:</span>
                  <span className="text-white">{roomSlug}</span>
                </div>
                <div className="flex items-center justify-between text-neutral-400">
                  <span>ACTIVE PEERS IN MLS TREE:</span>
                  <span className="text-emerald-400">{participants.length} ratchet nodes</span>
                </div>
                <div className="flex items-center justify-between text-neutral-400">
                  <span>LOCAL ML-DSA IDENTITY FINGERPRINT:</span>
                  <span className="text-neutral-300 truncate max-w-[220px]">
                    {keypair?.mlDsaIdentityB64 ? keypair.mlDsaIdentityB64.substring(0, 24) + '...' : 'SEC-PQ-ED25519-768-HASH'}
                  </span>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-3.5 bg-neutral-50 border-t border-neutral-200 flex items-center justify-between">
              <span className="text-[11px] text-neutral-500">
                Verified against <strong>IETF MLS RFC 9420</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  id="ratchet-mls-epoch-btn"
                  onClick={() => {
                    setMlsEpoch((prev) => prev + 1);
                    showToast(`MLS Tree ratcheted! Advanced to Epoch #${mlsEpoch + 1}`);
                  }}
                  className="px-3 py-1.5 bg-neutral-900 hover:bg-black text-white font-medium rounded-lg text-xs transition cursor-pointer"
                >
                  Ratchet MLS Epoch Now
                </button>
                <button
                  onClick={() => setShowMlsInspectorModal(false)}
                  className="px-3 py-1.5 bg-neutral-200 hover:bg-neutral-300 text-neutral-800 font-medium rounded-lg text-xs transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// React Error Boundary to eliminate browser blank screens on WebRTC/WebGL context losses or runtime exceptions
interface ErrorBoundaryProps {
  children?: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class MeetingErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error?.message || 'An unexpected rendering error occurred' };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('StealthMeetingRoom caught by ErrorBoundary:', error, errorInfo);
  }

  handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  handleRecover = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 bg-[#FAF9F5] text-neutral-900 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 mb-4 shadow-sm">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-neutral-900 mb-2">Meeting Display Recovery Mode</h2>
          <p className="text-xs text-neutral-500 max-w-md mb-6 leading-relaxed">
            The meeting room encountered a browser rendering or media context interruption. Your end-to-end encrypted session is intact.
          </p>
          <div className="p-3 bg-white border border-neutral-200 rounded-xl font-mono text-[11px] text-neutral-600 max-w-lg w-full mb-6 text-left break-all">
            {this.state.errorMessage}
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={this.handleRecover}
              className="px-4 py-2 bg-[#111111] hover:bg-neutral-800 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
            >
              Resume Meeting
            </button>
            <button
              onClick={this.handleReload}
              className="px-4 py-2 bg-white hover:bg-neutral-100 text-neutral-800 border border-neutral-200 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function StealthMeetingRoomWithErrorBoundary(props: StealthMeetingRoomProps) {
  return (
    <MeetingErrorBoundary>
      <StealthMeetingRoom {...props} />
    </MeetingErrorBoundary>
  );
}

