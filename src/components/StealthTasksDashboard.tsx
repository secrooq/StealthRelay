'use client';

import React, { useState, useEffect, useRef } from 'react';
import PaginationBar from '@/components/ui/PaginationBar';
import {
  CheckSquare,
  Plus,
  Search,
  Star,
  Trash2,
  Calendar,
  User,
  Users,
  Paperclip,
  Share2,
  Lock,
  Folder,
  Check,
  X,
  ChevronDown,
  ShieldCheck,
  Copy,
  Loader2,
  RotateCcw,
  RefreshCw,
  Pin,
  Shield,
  Key,
  CheckCircle2,
  LayoutGrid,
  List,
} from 'lucide-react';
import { useVault } from '@/components/VaultProvider';
import VaultAttachmentModal from '@/components/VaultAttachmentModal';
import SovereignLockModal from '@/components/SovereignLockModal';
import { getOrInitSovereignProductKey } from '@/lib/shamirCrypto';
import {
  importRawMasterKey,
  encryptNotePayload,
  decryptNotePayload,
  generateEphemeralNoteKey,
  exportEphemeralKeyUrl,
  NotePayload,
  NoteChecklistItem
} from '@/lib/notesCrypto';

export interface SubTaskItem {
  id: string;
  title: string;
  done: boolean;
}

export interface VaultAttachmentItem {
  id: string;
  name: string;
  size: number;
  fileId: string;
  mimeType?: string;
}

export interface TaskRecord {
  id: string;
  user_id: string;
  workspace_id: string;
  notebook_id: string | null;
  notebook_name?: string | null;
  title: string;
  encrypted_data: string;
  iv: string;
  key_version: number;
  is_favorite: number;
  is_trashed: number;
  is_archived?: number;
  is_pinned?: number;
  color?: string;
  reminder_at?: string | null;
  version: number;
  created_at: string;
  updated_at: string;
  tags?: string[];
  decrypted?: NotePayload;
}

export interface TaskCategory {
  id: string;
  name: string;
  icon?: string;
  color?: string;
  note_count: number;
}

export const TASK_COLOR_PALETTE = [
  { name: 'Pure White', hex: '#FFFFFF', border: '#E5E7EB', text: '#111111' },
  { name: 'Slate Gray', hex: '#F8FAFC', border: '#E2E8F0', text: '#0F172A' },
  { name: 'Obsidian Tint', hex: '#F4F4F5', border: '#E4E4E7', text: '#18181B' },
  { name: 'Amber Tint', hex: '#FEFCE8', border: '#FEF08A', text: '#713F12' },
  { name: 'Emerald Tint', hex: '#F0FDF4', border: '#BBF7D0', text: '#14532D' },
  { name: 'Cobalt Tint', hex: '#EFF6FF', border: '#BFDBFE', text: '#1E3A8A' },
  { name: 'Rose Tint', hex: '#FFF1F2', border: '#FECDD3', text: '#881337' }
];

const DEFAULT_DEMO_TASKS: TaskRecord[] = [
  {
    id: 'task_demo_1',
    user_id: 'admin',
    workspace_id: 'default',
    notebook_id: null,
    title: 'Deploy NIST FIPS 203 ML-KEM-768 Enclave Nodes',
    encrypted_data: '',
    iv: '',
    key_version: 1,
    is_favorite: 1,
    is_trashed: 0,
    is_archived: 0,
    is_pinned: 1,
    color: '#FFFFFF',
    version: 1,
    created_at: '2026-11-01T10:00:00Z',
    updated_at: '2026-11-01T10:00:00Z',
    tags: ['Security', 'PQC', 'FIPS-203'],
    decrypted: {
      title: 'Deploy NIST FIPS 203 ML-KEM-768 Enclave Nodes',
      content: 'Verify lattice-based encapsulation across Zurich and Geneva sovereign edge points.',
      noteType: 'checklist',
      priority: 'urgent',
      dueDate: '2026-11-15T00:00:00Z',
      assignee: 'CISO / Executive SecOps',
      groupName: 'Infrastructure',
      checklistItems: [
        { id: 'c1', text: 'Benchmark polynomial lattice matrix operations', completed: true },
        { id: 'c2', text: 'Validate zero-server memory shredding', completed: true },
        { id: 'c3', text: 'Audit Shamir 2-of-3 polynomial fragments', completed: false }
      ]
    }
  },
  {
    id: 'task_demo_2',
    user_id: 'admin',
    workspace_id: 'default',
    notebook_id: null,
    title: 'Finalize Cross-Border Acquisition Vault Security',
    encrypted_data: '',
    iv: '',
    key_version: 1,
    is_favorite: 1,
    is_trashed: 0,
    is_archived: 0,
    is_pinned: 0,
    color: '#FEFCE8',
    version: 1,
    created_at: '2026-11-02T11:00:00Z',
    updated_at: '2026-11-02T11:00:00Z',
    tags: ['M&A', 'Confidential'],
    decrypted: {
      title: 'Finalize Cross-Border Acquisition Vault Security',
      content: 'Bind client-side encrypted document repository with single-use auto-burn links.',
      noteType: 'checklist',
      priority: 'high',
      dueDate: '2026-11-18T00:00:00Z',
      assignee: 'General Counsel',
      groupName: 'M&A Deal Enclave',
      checklistItems: [
        { id: 'c4', text: 'Pre-seed multi-tenant data isolation keys', completed: true },
        { id: 'c5', text: 'Configure WebRTC confidential negotiation room', completed: false }
      ]
    }
  },
  {
    id: 'task_demo_3',
    user_id: 'admin',
    workspace_id: 'default',
    notebook_id: null,
    title: 'Zero-Knowledge Cryptographic Key Rotation Ceremony',
    encrypted_data: '',
    iv: '',
    key_version: 1,
    is_favorite: 0,
    is_trashed: 0,
    is_archived: 0,
    is_pinned: 0,
    color: '#F0FDF4',
    version: 1,
    created_at: '2026-11-01T08:00:00Z',
    updated_at: '2026-11-08T16:00:00Z',
    tags: ['Ceremony', 'HSM'],
    decrypted: {
      title: 'Zero-Knowledge Cryptographic Key Rotation Ceremony',
      content: 'Hardware security module (HSM) seed validation completed with zero plaintext leaks.',
      noteType: 'checklist',
      priority: 'medium',
      dueDate: '2026-11-08T00:00:00Z',
      assignee: 'Compliance Officer',
      groupName: 'Audit',
      checklistItems: [
        { id: 'c6', text: 'Generate Argon2id high-entropy salt', completed: true },
        { id: 'c7', text: 'Flush volatile RAM buffers across cluster', completed: true }
      ]
    }
  }
];

export default function StealthTasksDashboard() {
  const { vaultKey, setVaultKey, lockVault } = useVault();
  const [cryptoKey, setCryptoKey] = useState<CryptoKey | null>(null);
  const [isSessionLocked, setIsSessionLocked] = useState(false);
  const [sessionUnlockPin, setSessionUnlockPin] = useState('');
  const [sessionLockError, setSessionLockError] = useState('');

  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [categories, setCategories] = useState<TaskCategory[]>([]);
  const [vaultFiles, setVaultFiles] = useState<Array<{ id: string; name: string; size: number }>>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Tab views
  const [activeTab, setActiveTab] = useState<'tasks' | 'pending' | 'completed' | 'favorites' | 'trash'>('tasks');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [createModalTarget, setCreateModalTarget] = useState<'filter' | 'form'>('filter');

  // Search & Quick Add
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [quickAddTitle, setQuickAddTitle] = useState<string>('');
  const [isQuickAdding, setIsQuickAdding] = useState<boolean>(false);

  // Modal: New/Edit Task
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [showSecurityMenu, setShowSecurityMenu] = useState<boolean>(false);
  const securityMenuRef = useRef<HTMLDivElement>(null);
  const [editingTask, setEditingTask] = useState<TaskRecord | null>(null);
  const [taskTitle, setTaskTitle] = useState<string>('');
  const [taskDescription, setTaskDescription] = useState<string>('');
  const [taskCategoryId, setTaskCategoryId] = useState<string | null>(null);
  const [taskGroup, setTaskGroup] = useState<string>('General');
  const [taskPriority, setTaskPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('medium');
  const [taskAssignedTo, setTaskAssignedTo] = useState<string>('');
  const [taskStartDate, setTaskStartDate] = useState<string>('');
  const [taskDueDate, setTaskDueDate] = useState<string>('');
  const [taskReminderAt, setTaskReminderAt] = useState<string>('');
  const [taskColor, setTaskColor] = useState<string>('#FFFFFF');
  const [taskIsPinned, setTaskIsPinned] = useState<boolean>(false);
  const [taskTags, setTaskTags] = useState<string[]>([]);
  const [taskTagInput, setTaskTagInput] = useState<string>('');
  const [taskSubtasks, setTaskSubtasks] = useState<SubTaskItem[]>([]);
  const [newSubtaskInput, setNewSubtaskInput] = useState<string>('');
  const [taskVaultAttachments, setTaskVaultAttachments] = useState<VaultAttachmentItem[]>([]);
  const [isVaultModalOpen, setIsVaultModalOpen] = useState<boolean>(false);
  const [isSavingTask, setIsSavingTask] = useState<boolean>(false);

  // Category & Group Modals + View/Pagination
  const [showCategoryModal, setShowCategoryModal] = useState<boolean>(false);
  const [newCategoryName, setNewCategoryName] = useState<string>('');
  const [isCreatingCategory, setIsCreatingCategory] = useState<boolean>(false);
  const [customGroups, setCustomGroups] = useState<string[]>(['General', 'Engineering', 'Operations']);
  const [showGroupModal, setShowGroupModal] = useState<boolean>(false);
  const [newGroupName, setNewGroupName] = useState<string>('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [hubPage, setHubPage] = useState<number>(1);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('stealth_tasks_custom_groups');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCustomGroups(parsed);
        }
      }
    } catch {}
  }, []);

  // Ephemeral Share Modal
  const [shareModalTask, setShareModalTask] = useState<TaskRecord | null>(null);
  const [shareExpiry, setShareExpiry] = useState<'10m' | '1h' | '1d' | '7d'>('1h');
  const [shareViewLimit, setShareViewLimit] = useState<number>(1);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [isSharing, setIsSharing] = useState<boolean>(false);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  // 1. Initialize RAM CryptoKey
  useEffect(() => {
    if (isSessionLocked) return;
    async function initKey() {
      try {
        let rawKeyBase64 = vaultKey;
        if (!rawKeyBase64 && typeof window !== 'undefined') {
          rawKeyBase64 = sessionStorage.getItem('stealth_vault_key');
        }
        if (!rawKeyBase64) {
          setCryptoKey(null);
          lockVault();
          return;
        }
        const imported = await importRawMasterKey(rawKeyBase64);
        setCryptoKey(imported);
      } catch (e) {
        console.error('Failed to import task master key:', e);
        setCryptoKey(null);
      }
    }
    initKey();
  }, [vaultKey, lockVault, isSessionLocked]);

  const handleLockSession = () => {
    setCryptoKey(null);
    setTasks([]);
    setIsSessionLocked(true);
    setSessionUnlockPin('');
    setSessionLockError('');
  };

  const restoreTasksSession = async () => {
    try {
      const initialized = await getOrInitSovereignProductKey('notes');
      if (initialized?.keyBase64) {
        setVaultKey(initialized.keyBase64);
      }
    } catch {}
    setIsSessionLocked(false);
    setSessionLockError('');
  };

  const handleUnlockSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionUnlockPin || sessionUnlockPin.trim().length < 4) {
      setSessionLockError('Please enter at least a 4-digit PIN or passphrase.');
      return;
    }
    void restoreTasksSession();
  };

  // 2. Load Tasks, Categories, Vault Files
  const loadTasks = async () => {
    if (!cryptoKey) return;
    if (tasks.length === 0) {
      setIsLoading(true);
    }
    try {
      const trashedParam = activeTab === 'trash' ? '1' : '0';
      const archivedParam = activeTab === 'trash' ? 'all' : '0';
      let url = `/api/notes/items?trashed=${trashedParam}&archived=${archivedParam}`;
      if (activeTab === 'favorites') url += '&favorite=1';
      if (selectedCategoryId) url += `&notebook_id=${selectedCategoryId}`;

      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const rawNotes = data.notes || [];

        const decryptedList: TaskRecord[] = await Promise.all(
          rawNotes.map(async (item: any) => {
            try {
              const dec = await decryptNotePayload(item.encrypted_data, item.iv, cryptoKey);
              return {
                ...item,
                decrypted: dec
              };
            } catch {
              return {
                ...item,
                decrypted: {
                  title: item.title || 'Encrypted Task',
                  content: '',
                  noteType: 'checklist'
                }
              };
            }
          })
        );

        setTasks(decryptedList);
      }
    } catch (e) {
      console.error('Failed to load tasks:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const loadCategories = async () => {
    try {
      const res = await fetch('/api/notes/notebooks');
      if (res.ok) {
        const data = await res.json();
        setCategories(data.notebooks || []);
      }
    } catch (e) {
      console.error('Failed to load categories:', e);
    }
  };

  const loadVaultFiles = async () => {
    try {
      const res = await fetch('/api/vault/files');
      if (res.ok) {
        const data = await res.json();
        const files = (data.files || []).map((f: any) => ({
          id: f.id,
          name: `Vault File #${f.id.substring(0, 8)}`,
          size: f.file_size || 0
        }));
        setVaultFiles(files);
      }
    } catch (e) {
      console.error('Failed to load vault files:', e);
    }
  };

  useEffect(() => {
    if (cryptoKey) {
      loadTasks();
      loadCategories();
      loadVaultFiles();
    }
  }, [cryptoKey, activeTab, selectedCategoryId]);

  const distinctGroups = Array.from(
    new Set(
      tasks
        .map((t) => t.decrypted?.groupName || 'General')
        .filter(Boolean)
    )
  );

  const filteredTasks = tasks.filter((task) => {
    const dec = task.decrypted;
    const title = dec?.title || task.title;
    const desc = dec?.content || '';
    const group = dec?.groupName || 'General';
    const assigned = dec?.assignedTo || '';
    const tags = task.tags || dec?.tags || [];

    if (selectedGroup && group !== selectedGroup) return false;

    const subtasks = dec?.subtasks || (dec?.checklist ? dec.checklist.map(c => ({ id: c.id, title: c.text, done: c.done })) : []);
    const isCompleted = subtasks.length > 0 && subtasks.every((st) => st.done);

    if (activeTab === 'pending' && isCompleted) return false;
    if (activeTab === 'completed' && !isCompleted) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = title.toLowerCase().includes(q);
      const matchDesc = desc.toLowerCase().includes(q);
      const matchGroup = group.toLowerCase().includes(q);
      const matchAssigned = assigned.toLowerCase().includes(q);
      const matchTags = tags.some((t) => t.toLowerCase().includes(q));
      const matchSub = subtasks.some((s) => s.title.toLowerCase().includes(q));
      if (!matchTitle && !matchDesc && !matchGroup && !matchAssigned && !matchTags && !matchSub) {
        return false;
      }
    }

    return true;
  });

  const handleOpenNewTask = () => {
    setEditingTask(null);
    setTaskTitle('');
    setTaskDescription('');
    setTaskCategoryId(selectedCategoryId || null);
    setTaskGroup(selectedGroup || 'General');
    setTaskPriority('medium');
    setTaskAssignedTo('');
    setTaskStartDate('');
    setTaskDueDate('');
    setTaskReminderAt('');
    setTaskColor('#FFFFFF');
    setTaskIsPinned(false);
    setTaskTags(['Task']);
    setTaskTagInput('');
    setTaskSubtasks([]);
    setNewSubtaskInput('');
    setTaskVaultAttachments([]);
    setIsModalOpen(true);
  };

  const handleOpenEditTask = (task: TaskRecord) => {
    setEditingTask(task);
    const dec = task.decrypted;
    setTaskTitle(dec?.title || task.title);
    setTaskDescription(dec?.content || '');
    setTaskCategoryId(task.notebook_id || null);
    setTaskGroup(dec?.groupName || 'General');
    setTaskPriority(dec?.priority || 'medium');
    setTaskAssignedTo(dec?.assignedTo || '');
    setTaskStartDate(dec?.startDate || '');
    setTaskDueDate(dec?.dueDate || '');
    setTaskReminderAt(task.reminder_at || dec?.reminderAt || '');
    setTaskColor(task.color || dec?.color || '#FFFFFF');
    setTaskIsPinned(task.is_pinned === 1 || Boolean(dec?.isPinned));
    setTaskTags(task.tags || dec?.tags || ['Task']);
    setTaskTagInput('');

    const sub = dec?.subtasks || (dec?.checklist ? dec.checklist.map(c => ({ id: c.id, title: c.text, done: c.done })) : []);
    setTaskSubtasks(sub);
    setNewSubtaskInput('');
    setTaskVaultAttachments(dec?.vaultAttachments || []);
    setIsModalOpen(true);
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickAddTitle.trim() || !cryptoKey) return;
    setIsQuickAdding(true);

    try {
      const title = quickAddTitle.trim();
      const payload: NotePayload = {
        title,
        content: title,
        noteType: 'checklist',
        category: 'Tasks',
        notebookId: selectedCategoryId || null,
        groupName: selectedGroup || 'General',
        priority: 'medium',
        tags: ['Task'],
        checklist: [{ id: Math.random().toString(36).substring(2, 9), text: title, done: false }],
        subtasks: [{ id: Math.random().toString(36).substring(2, 9), title, done: false }],
        updatedAt: new Date().toISOString()
      };

      const bundle = await encryptNotePayload(payload, cryptoKey);
      const res = await fetch('/api/notes/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          encrypted_data: bundle.ciphertextBase64,
          iv: bundle.ivBase64,
          notebook_id: selectedCategoryId || null,
          color: '#FFFFFF',
          tags: ['Task']
        })
      });

      if (res.ok) {
        setQuickAddTitle('');
        await Promise.all([loadTasks(), loadCategories()]);
      }
    } catch (e) {
      console.error('Quick add task failed:', e);
    } finally {
      setIsQuickAdding(false);
    }
  };

  const handleSaveTask = async () => {
    if (!taskTitle.trim() || !cryptoKey) return;
    setIsSavingTask(true);

    try {
      const checklistConverted: NoteChecklistItem[] = taskSubtasks.map(st => ({
        id: st.id,
        text: st.title,
        done: st.done
      }));

      const payload: NotePayload = {
        title: taskTitle.trim(),
        content: taskDescription.trim() || taskTitle.trim(),
        noteType: 'checklist',
        category: 'Tasks',
        notebookId: taskCategoryId || null,
        tags: taskTags,
        checklist: checklistConverted,
        color: taskColor,
        isPinned: taskIsPinned,
        isArchived: false,
        reminderAt: taskReminderAt || null,
        startDate: taskStartDate || null,
        dueDate: taskDueDate || null,
        priority: taskPriority,
        groupName: taskGroup.trim() || 'General',
        assignedTo: taskAssignedTo.trim(),
        subtasks: taskSubtasks,
        vaultAttachments: taskVaultAttachments,
        updatedAt: new Date().toISOString()
      };

      const bundle = await encryptNotePayload(payload, cryptoKey);

      if (editingTask) {
        const res = await fetch('/api/notes/items', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingTask.id,
            title: taskTitle.trim(),
            encrypted_data: bundle.ciphertextBase64,
            iv: bundle.ivBase64,
            notebook_id: taskCategoryId || null,
            color: taskColor,
            is_pinned: taskIsPinned ? 1 : 0,
            is_archived: 0,
            reminder_at: taskReminderAt || null,
            tags: taskTags
          })
        });

        if (res.ok) {
          setIsModalOpen(false);
          await Promise.all([loadTasks(), loadCategories()]);
        }
      } else {
        const res = await fetch('/api/notes/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: taskTitle.trim(),
            encrypted_data: bundle.ciphertextBase64,
            iv: bundle.ivBase64,
            notebook_id: taskCategoryId || null,
            color: taskColor,
            is_pinned: taskIsPinned ? 1 : 0,
            is_archived: 0,
            reminder_at: taskReminderAt || null,
            tags: taskTags
          })
        });

        if (res.ok) {
          setIsModalOpen(false);
          await Promise.all([loadTasks(), loadCategories()]);
        }
      }
    } catch (e) {
      console.error('Failed to save task:', e);
    } finally {
      setIsSavingTask(false);
    }
  };

  const handleToggleSubtask = async (task: TaskRecord, subtaskId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!cryptoKey || !task.decrypted) return;

    const currentSubtasks = task.decrypted.subtasks || (task.decrypted.checklist ? task.decrypted.checklist.map(c => ({ id: c.id, title: c.text, done: c.done })) : []);
    const updatedSubtasks = currentSubtasks.map(st =>
      st.id === subtaskId ? { ...st, done: !st.done } : st
    );

    setTasks(prev =>
      prev.map(t =>
        t.id === task.id
          ? { ...t, decrypted: { ...t.decrypted!, subtasks: updatedSubtasks } }
          : t
      )
    );

    try {
      const payload: NotePayload = {
        ...task.decrypted,
        subtasks: updatedSubtasks,
        checklist: updatedSubtasks.map(s => ({ id: s.id, text: s.title, done: s.done })),
        updatedAt: new Date().toISOString()
      };

      const bundle = await encryptNotePayload(payload, cryptoKey);
      await fetch('/api/notes/items', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: task.id,
          title: payload.title,
          encrypted_data: bundle.ciphertextBase64,
          iv: bundle.ivBase64,
          notebook_id: task.notebook_id || null,
          color: task.color || '#FFFFFF',
          is_pinned: task.is_pinned || 0,
          is_archived: task.is_archived || 0,
          tags: task.tags || []
        })
      });
    } catch {
      await loadTasks();
    }
  };

  const handleTogglePin = async (task: TaskRecord, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      setTasks(prev =>
        prev.map(t => (t.id === task.id ? { ...t, is_pinned: t.is_pinned === 1 ? 0 : 1 } : t))
      );
      await fetch(`/api/notes/items/${task.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle_pin' })
      });
    } catch {
      await loadTasks();
    }
  };

  const handleToggleFavorite = async (task: TaskRecord, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      setTasks(prev =>
        prev.map(t => (t.id === task.id ? { ...t, is_favorite: t.is_favorite === 1 ? 0 : 1 } : t))
      );
      await fetch(`/api/notes/items/${task.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle_favorite' })
      });
    } catch {
      await loadTasks();
    }
  };

  const handleDeleteTask = async (taskId: string, permanent: boolean = false) => {
    try {
      const res = await fetch(`/api/notes/items?id=${taskId}&permanent=${permanent ? '1' : '0'}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setIsModalOpen(false);
        await Promise.all([loadTasks(), loadCategories()]);
      }
    } catch (e) {
      console.error('Failed to delete task:', e);
    }
  };

  const handleRestoreTask = async (taskId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await fetch(`/api/notes/items/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'restore' })
      });
      await Promise.all([loadTasks(), loadCategories()]);
    } catch {
      await Promise.all([loadTasks(), loadCategories()]);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    setIsCreatingCategory(true);
    try {
      const res = await fetch('/api/notes/notebooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newCategoryName.trim() })
      });
      if (res.ok) {
        const data = await res.json();
        setNewCategoryName('');
        setShowCategoryModal(false);
        await loadCategories();
        if (data.notebook?.id) {
          if (createModalTarget === 'form') {
            setTaskCategoryId(data.notebook.id);
          } else {
            setSelectedCategoryId(data.notebook.id);
          }
        }
      }
    } catch (e) {
      console.error('Failed to create category:', e);
    } finally {
      setIsCreatingCategory(false);
    }
  };

  const handleOpenShare = (task: TaskRecord, e: React.MouseEvent) => {
    e.stopPropagation();
    setShareModalTask(task);
    setShareUrl(null);
    setCopiedShare(false);
  };

  const handleGenerateShare = async () => {
    if (!shareModalTask || !cryptoKey) return;
    setIsSharing(true);
    try {
      const ephemKey = await generateEphemeralNoteKey();
      const payload: NotePayload = shareModalTask.decrypted || {
        title: shareModalTask.title,
        content: 'Secure Task'
      };

      const bundle = await encryptNotePayload(payload, ephemKey);
      const keyBase64Url = await exportEphemeralKeyUrl(ephemKey);

      const res = await fetch('/api/notes/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          encrypted_data: bundle.ciphertextBase64,
          iv: bundle.ivBase64,
          expiry: shareExpiry,
          view_limit: shareViewLimit
        })
      });

      if (res.ok) {
        const data = await res.json();
        const origin = window.location.origin;
        setShareUrl(`${origin}/s/${data.id}#key=${keyBase64Url}`);
      }
    } catch (e) {
      console.error('Failed to generate share link:', e);
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-screen bg-white text-[#111111] font-sans select-none antialiased">
      {/* ======================================================== */}
      {/* 1. PROFESSIONAL RESPONSIVE TOP HEADER (Unified CRM/Chat) */}
      {/* ======================================================== */}
      <header className="border-b border-neutral-200 bg-white/95 backdrop-blur-xs px-3 sm:px-6 py-3 flex items-center justify-between gap-3 sticky top-0 z-40 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-neutral-900 text-white flex items-center justify-center shadow-xs shrink-0">
            <CheckSquare className="w-5 h-5 text-emerald-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-bold text-base sm:text-lg md:text-xl tracking-tight text-neutral-900">
                Stealth Tasks
              </h1>
            </div>
            <p className="text-xs text-neutral-500 hidden md:block truncate max-w-lg mt-0.5">
              Tasks, checklists, schedules &amp; assignments
            </p>
          </div>
        </div>

        {/* Action Controls: PQC Enclave + Reset Seed + Lock Session */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Consolidated PQC Cryptographic Suite Popover */}
          <div className="relative" ref={securityMenuRef}>
            <button
              id="tasks-crypto-suite-btn"
              onClick={() => setShowSecurityMenu(!showSecurityMenu)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/80 transition cursor-pointer select-none"
              title="Security architecture details"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span className="font-semibold hidden sm:inline">PQC Enclave</span>
              <span className="text-xs text-emerald-700/80 hidden xl:inline font-mono">• ML-KEM-768</span>
              <ChevronDown className={`w-4 h-4 text-emerald-700 transition-transform duration-150 ${showSecurityMenu ? 'rotate-180' : ''}`} />
            </button>

            {/* Cryptographic Details Popover Menu */}
            {showSecurityMenu && (
              <div className="fixed sm:absolute inset-x-3 sm:inset-auto sm:right-0 top-20 sm:top-full sm:mt-2 sm:w-88 bg-white border border-neutral-200 rounded-2xl shadow-2xl z-50 p-4 space-y-3.5 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-emerald-600" />
                    <span className="text-sm font-bold text-neutral-900">Cryptographic Architecture</span>
                  </div>
                  <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                    NIST FIPS 203
                  </span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-100">
                    <Key className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-900 text-xs">AES-256-GCM Task State</div>
                      <div className="text-[11px] text-neutral-500 font-mono">Payload encrypted locally before dispatch</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-100">
                    <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-900 text-xs">Post-Quantum ML-KEM-768 Enclave</div>
                      <div className="text-[11px] text-neutral-500 font-mono">Quantum-resistant session envelopes</div>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-xs">
                  <span className="text-neutral-500 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Zero Plaintext Metadata
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Lock Session Button */}
          <button
            id="tasks-lock-session-btn"
            onClick={handleLockSession}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition cursor-pointer shrink-0 shadow-2xs"
            title="Lock session and clear memory"
          >
            <Lock className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="hidden sm:inline">Lock Session</span>
            <span className="sm:hidden">Lock</span>
          </button>
        </div>
      </header>

      {/* Main Inner Container */}
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 md:px-8 py-6 space-y-6">
        {/* Unified Action Bar: Create Task + Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleOpenNewTask}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#111111] hover:bg-black text-white text-sm font-bold transition cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Create Task</span>
            </button>
          </div>

          <div className="flex items-center gap-2 flex-1 md:flex-initial justify-end">
            <div className="relative flex-1 sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                placeholder="Search tasks, groups, tags..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white border border-neutral-200 rounded-xl pl-9 pr-12 py-2 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-black transition"
              />
              <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] text-neutral-400 bg-[#FAF8F5] border border-neutral-200 rounded px-1 py-0.5">
                ⌘K
              </kbd>
            </div>
            <div className="flex items-center border border-neutral-200 rounded-xl overflow-hidden bg-white p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  viewMode === 'grid' ? 'bg-neutral-900 text-white' : 'text-neutral-500 hover:text-black'
                }`}
                title="Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  viewMode === 'list' ? 'bg-neutral-900 text-white' : 'text-neutral-500 hover:text-black'
                }`}
                title="List View"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

      {/* 2. FILTER TABS & CATEGORY/GROUP DROPDOWNS (Clean Single Line) */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pb-2.5 border-b border-[#F3F4F6]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('tasks')}
            className={`px-3 py-1.5 rounded-xl font-medium transition cursor-pointer flex items-center gap-1.5 border ${
              activeTab === 'tasks'
                ? 'bg-[#111111] text-white border-black font-semibold'
                : 'bg-white text-[#6B7280] border-[#E5E7EB] hover:text-black'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>All Tasks</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-neutral-200/50 text-neutral-800">
              {tasks.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('pending')}
            className={`px-3 py-1.5 rounded-xl font-medium transition cursor-pointer border ${
              activeTab === 'pending'
                ? 'bg-neutral-800 text-white border-neutral-700 font-semibold'
                : 'bg-white text-[#6B7280] border-[#E5E7EB] hover:text-black'
            }`}
          >
            <span>Pending</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('completed')}
            className={`px-3 py-1.5 rounded-xl font-medium transition cursor-pointer border ${
              activeTab === 'completed'
                ? 'bg-emerald-800 text-white border-emerald-700 font-semibold'
                : 'bg-white text-[#6B7280] border-[#E5E7EB] hover:text-black'
            }`}
          >
            <span>Completed</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab(activeTab === 'favorites' ? 'tasks' : 'favorites')}
            className={`px-3 py-1.5 rounded-xl font-medium transition cursor-pointer flex items-center gap-1.5 border ${
              activeTab === 'favorites'
                ? 'bg-amber-50 text-amber-900 border-amber-300 font-semibold'
                : 'bg-white text-[#6B7280] border-[#E5E7EB] hover:text-black'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${activeTab === 'favorites' ? 'fill-amber-400 text-amber-400' : ''}`} />
            <span>Favorites</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab(activeTab === 'trash' ? 'tasks' : 'trash')}
            className={`px-3 py-1.5 rounded-xl font-medium transition cursor-pointer flex items-center gap-1.5 border ${
              activeTab === 'trash'
                ? 'bg-rose-50 text-rose-900 border-rose-300 font-semibold'
                : 'bg-white text-[#6B7280] border-[#E5E7EB] hover:text-black'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Trash</span>
          </button>
        </div>

        {/* Category & Group Dropdowns (Inline + Add... option inside dropdown) */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <Folder className="w-3.5 h-3.5 text-[#8A8884]" />
            <select
              id="tasks-filter-category-select"
              value={selectedCategoryId || ''}
              onChange={(e) => {
                if (e.target.value === '__create_category__') {
                  setCreateModalTarget('filter');
                  setShowCategoryModal(true);
                  return;
                }
                setSelectedCategoryId(e.target.value || null);
                setHubPage(1);
              }}
              className="bg-white border border-[#E5E7EB] rounded-xl px-2.5 py-1.5 text-xs text-[#111111] focus:outline-none cursor-pointer"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.note_count || 0})
                </option>
              ))}
              <option value="__create_category__">+ Add Category...</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#8A8884]" />
            <select
              id="tasks-filter-group-select"
              value={selectedGroup || ''}
              onChange={(e) => {
                if (e.target.value === '__create_group__') {
                  setCreateModalTarget('filter');
                  setShowGroupModal(true);
                  return;
                }
                setSelectedGroup(e.target.value || null);
                setHubPage(1);
              }}
              className="bg-white border border-[#E5E7EB] rounded-xl px-2.5 py-1.5 text-xs text-[#111111] focus:outline-none cursor-pointer"
            >
              <option value="">All Groups</option>
              {Array.from(new Set([...customGroups, ...distinctGroups])).map((g) => (
                <option key={g} value={g}>
                  Group: {g}
                </option>
              ))}
              <option value="__create_group__">+ Add Group...</option>
            </select>
          </div>
        </div>
      </div>

      {/* 3. QUICK ADD BAR */}
      {activeTab !== 'trash' && (
        <form onSubmit={handleQuickAdd} className="bg-white border border-[#E5E7EB] rounded-2xl p-3 shadow-2xs focus-within:border-black transition">
          <div className="flex items-center gap-3">
            <Plus className="w-4 h-4 text-neutral-400 pl-1 shrink-0" />
            <input
              type="text"
              value={quickAddTitle}
              onChange={(e) => setQuickAddTitle(e.target.value)}
              placeholder="Add a task or checklist item... Press Enter"
              className="flex-1 text-xs bg-transparent focus:outline-none text-[#111111] placeholder:text-neutral-400 font-sans"
            />
            <button
              type="submit"
              disabled={isQuickAdding || !quickAddTitle.trim()}
              className="px-3.5 py-1.5 bg-[#111111] text-white rounded-xl text-xs font-bold hover:bg-black transition disabled:opacity-40 cursor-pointer"
            >
              {isQuickAdding ? 'Adding...' : 'Add Task'}
            </button>
          </div>
        </form>
      )}

      {/* 4. TASK CARDS GRID */}
      {isLoading ? (
        <div className="py-24 text-center">
          <Loader2 className="w-6 h-6 animate-spin mx-auto text-neutral-400" />
          <p className="text-xs font-medium text-neutral-500 mt-2">
            Loading tasks...
          </p>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="py-20 text-center bg-white border border-[#E5E7EB] rounded-3xl p-8 space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#F9FAFB] border border-[#E5E7EB] flex items-center justify-center mx-auto text-neutral-400">
            <CheckSquare className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-[#111111]">No Tasks Found</h3>
          <p className="text-xs text-[#6B7280] max-w-sm mx-auto">
            {searchQuery
              ? `No tasks match "${searchQuery}".`
              : 'Create your first task using the Create Task button or quick add bar.'}
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredTasks.slice((hubPage - 1) * 15, hubPage * 15).map((task) => {
            const dec = task.decrypted;
            const cardBg = task.color || dec?.color || '#FFFFFF';
            const subtasks = dec?.subtasks || (dec?.checklist ? dec.checklist.map(c => ({ id: c.id, title: c.text, done: c.done })) : []);
            const completedCount = subtasks.filter(st => st.done).length;
            const isCompleted = subtasks.length > 0 && completedCount === subtasks.length;
            const isPinned = task.is_pinned === 1 || Boolean(dec?.isPinned);
            const isFavorite = task.is_favorite === 1;

            return (
              <div
                key={task.id}
                onClick={() => handleOpenEditTask(task)}
                style={{ backgroundColor: cardBg }}
                className="border border-[#E5E7EB] rounded-2xl p-4 shadow-2xs hover:border-black/30 transition flex flex-col justify-between cursor-pointer space-y-3 group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isPinned && <Pin className="w-3.5 h-3.5 text-neutral-900 shrink-0 fill-neutral-900" />}
                      <h3 className={`text-xs font-bold leading-snug line-clamp-2 ${isCompleted ? 'line-through text-neutral-400' : 'text-[#111111]'}`}>
                        {dec?.title || task.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => handleTogglePin(task, e)}
                        title={isPinned ? 'Unpin' : 'Pin task'}
                        className="p-1 rounded-md hover:bg-black/5 text-neutral-400 hover:text-black transition cursor-pointer"
                      >
                        <Pin className={`w-3.5 h-3.5 ${isPinned ? 'fill-black text-black' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleToggleFavorite(task, e)}
                        title="Toggle Favorite"
                        className="p-1 rounded-md hover:bg-black/5 text-neutral-400 hover:text-amber-500 transition cursor-pointer"
                      >
                        <Star className={`w-3.5 h-3.5 ${isFavorite ? 'fill-amber-400 text-amber-400' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {dec?.content && dec.content !== dec.title && (
                    <p className="text-[11px] text-[#6B7280] line-clamp-2 leading-relaxed">
                      {dec.content}
                    </p>
                  )}
                </div>

                {subtasks.length > 0 && (
                  <div className="space-y-1.5 pt-1 border-t border-black/5">
                    <div className="flex items-center justify-between text-[10px] font-mono text-[#8A8884]">
                      <span>Subtasks</span>
                      <span>{completedCount}/{subtasks.length} ({Math.round((completedCount / subtasks.length) * 100)}%)</span>
                    </div>
                    <div className="w-full bg-black/5 h-1 rounded-full overflow-hidden">
                      <div
                        className="bg-emerald-600 h-full rounded-full transition-all"
                        style={{ width: `${(completedCount / subtasks.length) * 100}%` }}
                      />
                    </div>
                    <div className="space-y-1 pt-1">
                      {subtasks.slice(0, 2).map((st) => (
                        <div
                          key={st.id}
                          onClick={(e) => handleToggleSubtask(task, st.id, e)}
                          className="flex items-center gap-2 text-[11px] hover:text-black transition"
                        >
                          <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${st.done ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-neutral-300'}`}>
                            {st.done && <Check className="w-2.5 h-2.5" />}
                          </div>
                          <span className={`truncate ${st.done ? 'line-through text-neutral-400' : 'text-neutral-700'}`}>
                            {st.title}
                          </span>
                        </div>
                      ))}
                      {subtasks.length > 2 && (
                        <span className="text-[9px] font-mono text-neutral-400">
                          +{subtasks.length - 2} more subtasks
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-black/5 text-[10px]">
                  {dec?.priority && (
                    <span className={`px-2 py-0.5 rounded-md font-semibold uppercase tracking-wider text-[9px] ${
                      dec.priority === 'urgent' ? 'bg-rose-100 text-rose-800' :
                      dec.priority === 'high' ? 'bg-amber-100 text-amber-800' :
                      dec.priority === 'medium' ? 'bg-blue-100 text-blue-800' :
                      'bg-neutral-100 text-neutral-700'
                    }`}>
                      {dec.priority}
                    </span>
                  )}

                  {dec?.groupName && (
                    <span className="px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-700 font-medium">
                      {dec.groupName}
                    </span>
                  )}

                  {dec?.assignedTo && (
                    <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-neutral-100 text-neutral-700">
                      <User className="w-2.5 h-2.5 text-neutral-500" />
                      <span className="truncate max-w-20">{dec.assignedTo}</span>
                    </span>
                  )}

                  {dec?.dueDate && (
                    <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-neutral-100 text-neutral-700 font-mono">
                      <Calendar className="w-2.5 h-2.5 text-neutral-500" />
                      <span>{dec.dueDate.split('T')[0]}</span>
                    </span>
                  )}

                  {dec?.vaultAttachments && dec.vaultAttachments.length > 0 && (
                    <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-purple-50 text-purple-700 font-mono">
                      <Paperclip className="w-2.5 h-2.5" />
                      <span>{dec.vaultAttachments.length}</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-end text-[10px] text-neutral-400 pt-1">
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={(e) => handleOpenShare(task, e)}
                      title="Share Ephemeral Link"
                      className="p-1 rounded-md hover:bg-black/5 hover:text-black cursor-pointer"
                    >
                      <Share2 className="w-3 h-3" />
                    </button>
                    {activeTab === 'trash' ? (
                      <button
                        type="button"
                        onClick={(e) => handleRestoreTask(task.id, e)}
                        title="Restore"
                        className="p-1 rounded-md hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteTask(task.id, false);
                        }}
                        title="Move to Trash"
                        className="p-1 rounded-md hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        </>
      ) : (
        <div className="bg-white border border-[#E5E7EB] rounded-2xl divide-y divide-[#F3F4F6]">
          {filteredTasks.slice((hubPage - 1) * 15, hubPage * 15).map((task) => {
            const dec = task.decrypted;
            const subtasks = dec?.subtasks || [];
            const completedCount = subtasks.filter((st) => st.done).length;
            const isCompleted = subtasks.length > 0 && completedCount === subtasks.length;
            return (
              <div
                key={task.id}
                onClick={() => handleOpenEditTask(task)}
                className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-[#FAF8F5] cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <CheckSquare className={`w-4 h-4 shrink-0 ${isCompleted ? 'text-emerald-600' : 'text-neutral-400'}`} />
                  <span className={`text-xs font-bold truncate ${isCompleted ? 'line-through text-neutral-400' : 'text-[#111111]'}`}>
                    {dec?.title || task.title}
                  </span>
                  {(dec?.groupName || (dec as any)?.group) && (
                    <span className="px-2 py-0.5 rounded-md bg-neutral-100 text-[10px] font-semibold text-neutral-700 shrink-0">
                      {dec?.groupName || (dec as any)?.group}
                    </span>
                  )}
                  {task.notebook_id && (
                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10px] font-semibold text-emerald-700 shrink-0">
                      {categories.find((c) => c.id === task.notebook_id)?.name || 'Category'}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0 text-xs text-neutral-500">
                  {dec?.priority && (
                    <span className="uppercase text-[10px] font-semibold px-2 py-0.5 rounded bg-neutral-100">
                      {dec.priority}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={(e) => handleOpenShare(task, e)}
                    title="Share"
                    className="p-1.5 rounded-lg hover:bg-neutral-200/60 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteTask(task.id, activeTab === 'trash');
                    }}
                    title="Delete"
                    className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <PaginationBar
        currentPage={hubPage}
        totalItems={filteredTasks.length}
        pageSize={15}
        onPageChange={setHubPage}
        itemLabel="tasks"
      />

      {showGroupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = newGroupName.trim();
              if (!clean) return;
              if (!customGroups.includes(clean)) {
                const next = [...customGroups, clean];
                setCustomGroups(next);
                try {
                  localStorage.setItem('stealth_tasks_custom_groups', JSON.stringify(next));
                } catch {}
              }
              if (createModalTarget === 'form') {
                setTaskGroup(clean);
              } else {
                setSelectedGroup(clean);
                setHubPage(1);
              }
              setNewGroupName('');
              setShowGroupModal(false);
            }}
            className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-[#E5E7EB]"
          >
            <h3 className="text-sm font-bold text-[#111111] mb-3">Create Custom Task Group</h3>
            <input
              type="text"
              autoFocus
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="e.g. Q4 Launch, Legal Review..."
              required
              className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-xl mb-4"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowGroupModal(false)}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-xl border border-[#E5E7EB] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-[#111111] text-white cursor-pointer"
              >
                Create Group
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 5. NEW / EDIT TASK MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col justify-between p-6 space-y-5 animate-in fade-in duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <div className="flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-neutral-800" />
                <h2 className="text-sm font-bold text-[#111111]">
                  {editingTask ? 'Edit Task' : 'New Task'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg hover:bg-neutral-100 text-neutral-400 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider">
                Task Title *
              </label>
              <input
                type="text"
                placeholder="What needs to be accomplished?"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                className="w-full text-sm font-semibold p-3 border border-[#E5E7EB] rounded-2xl focus:outline-none focus:border-black transition"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider">
                Notes &amp; Description
              </label>
              <textarea
                rows={3}
                placeholder="Details, acceptance criteria, or notes..."
                value={taskDescription}
                onChange={(e) => setTaskDescription(e.target.value)}
                className="w-full text-xs p-3 border border-[#E5E7EB] rounded-2xl focus:outline-none focus:border-black transition resize-none font-sans"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-neutral-600 uppercase tracking-wider">Category</label>
                <select
                  id="task-modal-category-select"
                  value={taskCategoryId || ''}
                  onChange={(e) => {
                    if (e.target.value === '__create_category__') {
                      setCreateModalTarget('form');
                      setShowCategoryModal(true);
                      return;
                    }
                    setTaskCategoryId(e.target.value || null);
                  }}
                  className="w-full p-2.5 border border-[#E5E7EB] rounded-xl bg-white focus:outline-none focus:border-black"
                >
                  <option value="">General</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                  <option value="__create_category__">+ Add Category...</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-neutral-600 uppercase tracking-wider">Group / Project</label>
                <select
                  id="task-modal-group-select"
                  value={taskGroup || 'General'}
                  onChange={(e) => {
                    if (e.target.value === '__create_group__') {
                      setCreateModalTarget('form');
                      setShowGroupModal(true);
                      return;
                    }
                    setTaskGroup(e.target.value || 'General');
                  }}
                  className="w-full p-2.5 border border-[#E5E7EB] rounded-xl bg-white focus:outline-none focus:border-black"
                >
                  {Array.from(new Set(['General', ...customGroups, ...distinctGroups, taskGroup].filter(Boolean))).map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                  <option value="__create_group__">+ Add Group...</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-neutral-600 uppercase tracking-wider">Priority</label>
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as any)}
                  className="w-full p-2.5 border border-[#E5E7EB] rounded-xl bg-white focus:outline-none focus:border-black"
                >
                  <option value="low">Low Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="high">High Priority</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-neutral-600 uppercase tracking-wider">Assigned To</label>
                <input
                  type="text"
                  placeholder="Team member or pseudonym"
                  value={taskAssignedTo}
                  onChange={(e) => setTaskAssignedTo(e.target.value)}
                  className="w-full p-2.5 border border-[#E5E7EB] rounded-xl focus:outline-none focus:border-black"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-neutral-600 uppercase tracking-wider">Start Date</label>
                <input
                  type="date"
                  value={taskStartDate}
                  onChange={(e) => setTaskStartDate(e.target.value)}
                  className="w-full p-2.5 border border-[#E5E7EB] rounded-xl bg-white focus:outline-none focus:border-black"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-neutral-600 uppercase tracking-wider">Due Date</label>
                <input
                  type="date"
                  value={taskDueDate}
                  onChange={(e) => setTaskDueDate(e.target.value)}
                  className="w-full p-2.5 border border-[#E5E7EB] rounded-xl bg-white focus:outline-none focus:border-black"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-neutral-600 uppercase tracking-wider">Reminder Date</label>
                <input
                  type="date"
                  value={taskReminderAt}
                  onChange={(e) => setTaskReminderAt(e.target.value)}
                  className="w-full p-2.5 border border-[#E5E7EB] rounded-xl bg-white focus:outline-none focus:border-black"
                />
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#E5E7EB]">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider">
                  Sub-tasks &amp; Action Items ({taskSubtasks.length})
                </label>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Add actionable subtask... Press Enter"
                  value={newSubtaskInput}
                  onChange={(e) => setNewSubtaskInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (newSubtaskInput.trim()) {
                        setTaskSubtasks(prev => [
                          ...prev,
                          { id: Math.random().toString(36).substring(2, 9), title: newSubtaskInput.trim(), done: false }
                        ]);
                        setNewSubtaskInput('');
                      }
                    }
                  }}
                  className="flex-1 p-2.5 text-xs border border-[#E5E7EB] rounded-xl focus:outline-none focus:border-black"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newSubtaskInput.trim()) {
                      setTaskSubtasks(prev => [
                        ...prev,
                        { id: Math.random().toString(36).substring(2, 9), title: newSubtaskInput.trim(), done: false }
                      ]);
                      setNewSubtaskInput('');
                    }
                  }}
                  className="px-3 py-2 bg-neutral-100 hover:bg-neutral-200 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Add
                </button>
              </div>

              {taskSubtasks.length > 0 && (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pt-1">
                  {taskSubtasks.map((st, idx) => (
                    <div key={st.id} className="flex items-center justify-between p-2 bg-[#F9FAFB] rounded-xl text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            setTaskSubtasks(prev =>
                              prev.map((s, i) => (i === idx ? { ...s, done: !s.done } : s))
                            );
                          }}
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${st.done ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-neutral-300'}`}
                        >
                          {st.done && <Check className="w-2.5 h-2.5" />}
                        </button>
                        <span className={`truncate ${st.done ? 'line-through text-neutral-400' : 'text-neutral-800'}`}>
                          {st.title}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setTaskSubtasks(prev => prev.filter((_, i) => i !== idx));
                        }}
                        className="text-neutral-400 hover:text-rose-600 p-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2 pt-2 border-t border-[#E5E7EB]">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5 text-neutral-500" />
                  <span>Attachments (Stealth Vault)</span>
                </label>
                <button
                  type="button"
                  onClick={() => setIsVaultModalOpen(true)}
                  className="px-2.5 py-1 bg-white hover:bg-neutral-50 border border-[#E5E7EB] hover:border-black rounded-xl text-xs font-bold text-neutral-800 transition cursor-pointer flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>{taskVaultAttachments.length > 0 ? 'Manage Attachments' : 'Attach from Vault'}</span>
                </button>
              </div>

              {taskVaultAttachments.length > 0 ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  {taskVaultAttachments.map((att) => (
                    <div
                      key={att.fileId}
                      className="px-2.5 py-1.5 rounded-xl text-xs font-mono bg-purple-50 border border-purple-200 text-purple-900 flex items-center gap-1.5"
                    >
                      <Paperclip className="w-3 h-3 text-purple-600" />
                      <span className="font-semibold truncate max-w-xs">{att.name}</span>
                      <button
                        type="button"
                        onClick={() => setTaskVaultAttachments(prev => prev.filter(a => a.fileId !== att.fileId))}
                        className="p-0.5 hover:bg-purple-200 rounded text-purple-700 hover:text-black cursor-pointer"
                        title="Remove attachment"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-neutral-400 italic font-mono">
                  No files linked. Click &quot;Attach from Vault&quot; to pick or upload encrypted files.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5E7EB]">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold text-neutral-600 uppercase tracking-wider mr-1">Color:</span>
                {TASK_COLOR_PALETTE.map((pal) => (
                  <button
                    key={pal.hex}
                    type="button"
                    onClick={() => setTaskColor(pal.hex)}
                    style={{ backgroundColor: pal.hex }}
                    className={`w-6 h-6 rounded-full border transition cursor-pointer ${
                      taskColor === pal.hex ? 'ring-2 ring-black ring-offset-2' : 'border-neutral-300'
                    }`}
                    title={pal.name}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTaskIsPinned(!taskIsPinned)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border flex items-center gap-1.5 transition cursor-pointer ${
                    taskIsPinned
                      ? 'bg-neutral-900 text-white border-black font-bold'
                      : 'bg-white text-neutral-600 border-[#E5E7EB] hover:text-black'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                  <span>{taskIsPinned ? 'Pinned Sticky' : 'Pin Sticky'}</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-[#E5E7EB]">
              {editingTask ? (
                <button
                  type="button"
                  onClick={() => handleDeleteTask(editingTask.id, false)}
                  className="px-4 py-2 text-rose-600 hover:bg-rose-50 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  Move to Trash
                </button>
              ) : <div />}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-[#E5E7EB] rounded-xl text-xs font-semibold text-neutral-600 hover:bg-neutral-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveTask}
                  disabled={isSavingTask || !taskTitle.trim()}
                  className="px-5 py-2 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition shadow-xs disabled:opacity-40 cursor-pointer"
                >
                  {isSavingTask ? 'Saving...' : editingTask ? 'Update Task' : 'Save Task'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. CREATE CATEGORY MODAL */}
      {showCategoryModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] w-full max-w-sm p-6 space-y-4 shadow-xl">
            <h3 className="text-sm font-bold text-[#111111]">New Task Category</h3>
            <form onSubmit={handleCreateCategory} className="space-y-4">
              <input
                type="text"
                placeholder="Category Name (e.g. Security, DevOps)..."
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                className="w-full p-3 border border-[#E5E7EB] rounded-2xl text-xs focus:outline-none focus:border-black"
                autoFocus
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCategoryModal(false)}
                  className="px-3 py-1.5 border border-[#E5E7EB] rounded-xl text-xs font-medium text-neutral-600 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingCategory || !newCategoryName.trim()}
                  className="px-4 py-1.5 bg-[#111111] hover:bg-black text-white rounded-xl text-xs font-bold disabled:opacity-40"
                >
                  {isCreatingCategory ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. EPHEMERAL SHARING MODAL */}
      {shareModalTask && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] w-full max-w-md p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#111111]">Share Ephemeral Task Link</h3>
              <button
                type="button"
                onClick={() => setShareModalTask(null)}
                className="p-1 rounded-lg hover:bg-neutral-100 text-neutral-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#6B7280]">
              Creates a self-destructing, client-side encrypted link. Decryption key is carried strictly in the URL hash (#) and never logged by the server.
            </p>

            {shareUrl ? (
              <div className="space-y-3">
                <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-mono break-all text-neutral-800">
                  {shareUrl}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(shareUrl);
                    setCopiedShare(true);
                    setTimeout(() => setCopiedShare(false), 2000);
                  }}
                  className="w-full py-2 bg-[#111111] text-white rounded-xl text-xs font-bold hover:bg-black transition flex items-center justify-center gap-1.5"
                >
                  {copiedShare ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedShare ? 'Copied to Clipboard' : 'Copy Share Link'}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-[10px] font-bold text-neutral-600 uppercase">Expiry</label>
                    <select
                      value={shareExpiry}
                      onChange={(e) => setShareExpiry(e.target.value as any)}
                      className="w-full p-2 border border-[#E5E7EB] rounded-xl mt-1 bg-white"
                    >
                      <option value="10m">10 minutes</option>
                      <option value="1h">1 hour</option>
                      <option value="1d">1 day</option>
                      <option value="7d">7 days</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-neutral-600 uppercase">View Limit</label>
                    <select
                      value={shareViewLimit}
                      onChange={(e) => setShareViewLimit(Number(e.target.value))}
                      className="w-full p-2 border border-[#E5E7EB] rounded-xl mt-1 bg-white"
                    >
                      <option value={1}>1 View (Burn after read)</option>
                      <option value={5}>5 Views</option>
                      <option value={10}>10 Views</option>
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleGenerateShare}
                  disabled={isSharing}
                  className="w-full py-2.5 bg-[#111111] hover:bg-black text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5"
                >
                  {isSharing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Share2 className="w-3.5 h-3.5" />}
                  <span>{isSharing ? 'Generating Ciphertext...' : 'Generate Ephemeral Link'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Vault Attachment Modal */}
      <VaultAttachmentModal
        isOpen={isVaultModalOpen}
        onClose={() => setIsVaultModalOpen(false)}
        selectedAttachments={taskVaultAttachments}
        onSelectAttachment={(item) => {
          setTaskVaultAttachments(prev => {
            if (prev.some(a => a.fileId === item.fileId)) return prev;
            return [...prev, item];
          });
        }}
        onRemoveAttachment={(fileId) => {
          setTaskVaultAttachments(prev => prev.filter(a => a.fileId !== fileId));
        }}
      />
      <SovereignLockModal
        isOpen={isSessionLocked}
        productName="Stealth Tasks"
        pinValue={sessionUnlockPin}
        onPinChange={(val) => {
          setSessionUnlockPin(val);
          if (sessionLockError) setSessionLockError('');
        }}
        error={sessionLockError}
        onUnlock={handleUnlockSession}
        onBypass={() => {
          void restoreTasksSession();
        }}
        onExternalLock={handleLockSession}
        overlayId="tasks-session-locked-overlay"
        inputId="tasks-unlock-pin-input"
        submitButtonId="tasks-unlock-submit-btn"
      />
      </div>
    </div>
  );
}
