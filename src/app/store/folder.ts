// The Plate folder the person picked. The browser remembers the folder handle in IndexedDB; the projects themselves are
// files in that folder, so clearing browser data only means picking the folder again.
import { openDB } from 'idb';
import { listProjects, type ListedProject } from './project-files.ts';
import { createStore } from './observable.ts';

declare global {
  interface Window {
    showDirectoryPicker?(o: { id?: string; mode?: 'read' | 'readwrite' }): Promise<FileSystemDirectoryHandle>;
  }
  interface FileSystemHandle {
    queryPermission?(o: { mode: 'readwrite' }): Promise<PermissionState>;
    requestPermission?(o: { mode: 'readwrite' }): Promise<PermissionState>;
  }
}

export interface FolderState {
  status: 'checking' | 'unsupported' | 'none' | 'locked' | 'ready' | 'lost';
  name: string;
  /** `folder`: a real folder (Chrome on a computer). `device`: this browser's own storage (iPhone, Safari). */
  place: 'folder' | 'device';
  /** null while the list is being read. */
  projects: ListedProject[] | null;
}

export const folder = createStore<FolderState>({ status: 'checking', name: '', place: 'folder', projects: null });
let handle: FileSystemDirectoryHandle | null = null;

const db = () => openDB('plate', 1, { upgrade: (d) => void d.createObjectStore('handles') });

export function root(): FileSystemDirectoryHandle {
  if (!handle) throw new Error('no folder');
  return handle;
}

export async function refresh(): Promise<void> {
  try {
    folder.set({ projects: await listProjects(root()) });
  } catch {
    folder.set({ status: 'lost', projects: null });
  }
}

async function use(h: FileSystemDirectoryHandle): Promise<void> {
  handle = h;
  folder.set({ status: 'ready', name: h.name, projects: null });
  await refresh();
}

/** No folder access here, so projects live in the browser's private storage, laid out exactly like the folder. */
async function useDevice(): Promise<void> {
  if (!('createWritable' in (globalThis.FileSystemFileHandle?.prototype ?? {}))) return folder.set({ status: 'unsupported' });
  try {
    const h = await (await navigator.storage.getDirectory()).getDirectoryHandle('plate', { create: true });
    void navigator.storage.persist?.().catch(() => false);
    folder.set({ place: 'device' });
    await use(h);
  } catch {
    folder.set({ status: 'unsupported' });
  }
}

export async function restoreFolder(): Promise<void> {
  if (!window.showDirectoryPicker) return useDevice();
  const saved = await db()
    .then((d) => d.get('handles', 'root') as Promise<FileSystemDirectoryHandle | undefined>)
    .catch(() => undefined);
  if (!saved) return folder.set({ status: 'none' });
  handle = saved;
  const state = (await saved.queryPermission?.({ mode: 'readwrite' })) ?? 'granted';
  if (state === 'granted') await use(saved);
  else folder.set({ status: 'locked', name: saved.name });
}

/** Chrome asks again after a restart; this must run from a click. */
export async function unlockFolder(): Promise<void> {
  if (handle && (await handle.requestPermission?.({ mode: 'readwrite' })) !== 'denied') {
    if ((await handle.queryPermission?.({ mode: 'readwrite' })) !== 'prompt') await use(handle);
  }
}

export async function pickFolder(): Promise<void> {
  let h: FileSystemDirectoryHandle;
  try {
    h = await window.showDirectoryPicker!({ id: 'plate', mode: 'readwrite' });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return;
    throw e;
  }
  await db()
    .then((d) => d.put('handles', h, 'root'))
    .catch(() => undefined);
  await use(h);
}
