import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { ActionSheetController, AlertController } from '@ionic/angular';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Note } from '../models/note.model';
import { Folder } from '../models/folder.model';
import { NoteService } from '../services/note.service';
import { FolderService } from '../services/folder.service';
import { textColorForBg } from '../utils/color.util';

type SortMode = 'newest' | 'oldest' | 'az';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: false,
})
export class HomePage {
  notes: Note[] = [];
  archivedNotes: Note[] = [];
  folders: Folder[] = [];
  loading = true;
  searchQuery = '';
  sortMode: SortMode = 'newest';
  selectedFolderId: string | null = null;
  showArchived = false;

  // ── Drag & drop ─────────────────────────────────────────────
  draggedNote: Note | null = null;
  dragOverFolderId: string | null = null;

  // ── Long-press (mobile folder move) ─────────────────────────
  private pressTimer: ReturnType<typeof setTimeout> | null = null;
  private pressMoved = false;

  constructor(
    private noteService: NoteService,
    private folderService: FolderService,
    private router: Router,
    private confirmationService: ConfirmationService,
    private messageService: MessageService,
    private actionSheetCtrl: ActionSheetController,
    private alertCtrl: AlertController,
  ) {}

  async ionViewWillEnter() {
    this.loading = true;
    [this.notes, this.archivedNotes, this.folders] = await Promise.all([
      this.noteService.getAll(),
      this.noteService.getArchived(),
      this.folderService.getAll(),
    ]);
    this.loading = false;
  }

  // ── Derived lists ──────────────────────────────────────────

  get filtered(): Note[] {
    let result = [...this.notes];
    const q = this.searchQuery.trim().toLowerCase();
    if (q) {
      result = result.filter(n =>
        n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
      );
    }
    if (this.selectedFolderId !== null) {
      result = result.filter(n => n.folderId === this.selectedFolderId);
    }
    switch (this.sortMode) {
      case 'oldest': result.sort((a, b) => a.updatedAt - b.updatedAt); break;
      case 'az':     result.sort((a, b) => a.title.localeCompare(b.title)); break;
      default:       result.sort((a, b) => b.updatedAt - a.updatedAt); break;
    }
    return result;
  }

  get pinnedNotes(): Note[]  { return this.filtered.filter(n => n.pinned); }
  get regularNotes(): Note[] { return this.filtered.filter(n => !n.pinned); }

  get filteredArchived(): Note[] {
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) return this.archivedNotes;
    return this.archivedNotes.filter(n =>
      n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
    );
  }

  get totalWords(): number {
    return this.notes.reduce((acc, n) => acc + n.content.split(/\s+/).filter(Boolean).length, 0);
  }

  // ── Note actions ───────────────────────────────────────────

  openNew() { this.router.navigate(['/note-editor', 'new']); }
  openNote(note: Note) { this.router.navigate(['/note-editor', note.id]); }

  async togglePin(event: Event, note: Note) {
    event.stopPropagation();
    await this.noteService.togglePin(note.id);
    this.notes = await this.noteService.getAll();
    this.messageService.add({
      severity: 'info',
      summary: note.pinned ? 'Unpinned' : '📌 Pinned!',
      life: 1500,
    });
  }

  async archiveNote(event: Event, note: Note) {
    event.stopPropagation();
    await this.noteService.archive(note.id);
    this.notes = await this.noteService.getAll();
    this.archivedNotes = await this.noteService.getArchived();
    this.messageService.add({ severity: 'info', summary: '📦 Archived', life: 1500 });
  }

  async unarchiveNote(event: Event, note: Note) {
    event.stopPropagation();
    await this.noteService.unarchive(note.id);
    this.notes = await this.noteService.getAll();
    this.archivedNotes = await this.noteService.getArchived();
    this.messageService.add({ severity: 'success', summary: 'Restored', life: 1500 });
  }

  confirmDelete(event: Event, note: Note) {
    event.stopPropagation();
    this.confirmationService.confirm({
      target: event.target as EventTarget,
      message: `Delete "${note.title}"?`,
      icon: 'pi pi-trash',
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      accept: async () => {
        await this.noteService.delete(note.id);
        this.notes = await this.noteService.getAll();
        this.archivedNotes = await this.noteService.getArchived();
        this.messageService.add({ severity: 'success', summary: 'Deleted', life: 2000 });
      },
    });
  }

  async showSortOptions() {
    const check = (mode: SortMode) => this.sortMode === mode ? '✓  ' : '     ';
    const sheet = await this.actionSheetCtrl.create({
      header: 'Sort notes',
      buttons: [
        { text: `${check('newest')}Newest first`, icon: 'time-outline',      handler: () => { this.sortMode = 'newest'; } },
        { text: `${check('oldest')}Oldest first`, icon: 'hourglass-outline', handler: () => { this.sortMode = 'oldest'; } },
        { text: `${check('az')}A → Z`,           icon: 'text-outline',       handler: () => { this.sortMode = 'az'; } },
        { text: 'Cancel', role: 'cancel', icon: 'close' },
      ],
    });
    await sheet.present();
  }

  // ── Folder management ──────────────────────────────────────

  selectFolder(id: string | null) {
    this.selectedFolderId = this.selectedFolderId === id ? null : id;
  }

  async showCreateFolderPrompt() {
    const alert = await this.alertCtrl.create({
      header: 'New Folder',
      inputs: [{ name: 'name', type: 'text', placeholder: 'Folder name' }],
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Create',
          handler: async (data) => {
            const name = data.name?.trim();
            if (!name) return false;
            await this.folderService.create(name);
            this.folders = await this.folderService.getAll();
            this.messageService.add({ severity: 'success', summary: `Folder "${name}" created`, life: 1800 });
            return true;
          },
        },
      ],
    });
    await alert.present();
  }

  async showFolderOptions(event: Event, folder: Folder) {
    event.stopPropagation();
    const sheet = await this.actionSheetCtrl.create({
      header: folder.name,
      buttons: [
        {
          text: 'Rename',
          icon: 'pencil-outline',
          handler: async () => {
            const alert = await this.alertCtrl.create({
              header: 'Rename Folder',
              inputs: [{ name: 'name', type: 'text', value: folder.name }],
              buttons: [
                { text: 'Cancel', role: 'cancel' },
                {
                  text: 'Save',
                  handler: async (data) => {
                    const name = data.name?.trim();
                    if (!name) return false;
                    await this.folderService.rename(folder.id, name);
                    this.folders = await this.folderService.getAll();
                    return true;
                  },
                },
              ],
            });
            await alert.present();
          },
        },
        {
          text: 'Delete folder',
          icon: 'trash-outline',
          role: 'destructive',
          handler: async () => {
            await this.folderService.delete(folder.id);
            await this.noteService.clearFolder(folder.id);
            if (this.selectedFolderId === folder.id) this.selectedFolderId = null;
            this.folders = await this.folderService.getAll();
            this.notes = await this.noteService.getAll();
            this.messageService.add({ severity: 'warn', summary: `Folder "${folder.name}" deleted`, life: 2000 });
          },
        },
        { text: 'Cancel', role: 'cancel', icon: 'close' },
      ],
    });
    await sheet.present();
  }

  async moveNoteToFolder(note: Note, folderId: string) {
    await this.noteService.moveToFolder(note.id, folderId);
    this.notes = await this.noteService.getAll();
    const folderName = folderId ? this.getFolderName(folderId) : null;
    this.messageService.add({
      severity: 'success',
      summary: folderName ? `Moved to "${folderName}"` : 'Removed from folder',
      life: 1800,
    });
  }

  async showMoveToFolderSheet(note: Note) {
    if (!this.folders.length) {
      this.messageService.add({ severity: 'info', summary: 'Create a folder first', life: 2000 });
      return;
    }
    const buttons: any[] = this.folders.map(f => ({
      text: (note.folderId === f.id ? '✓  ' : '      ') + f.name,
      icon: 'folder-outline',
      handler: async () => { await this.moveNoteToFolder(note, note.folderId === f.id ? '' : f.id); },
    }));
    if (note.folderId) {
      buttons.unshift({
        text: 'Remove from folder',
        icon: 'close-circle-outline',
        handler: async () => { await this.moveNoteToFolder(note, ''); },
      });
    }
    const sheet = await this.actionSheetCtrl.create({
      header: `Move "${note.title}"`,
      buttons: [...buttons, { text: 'Cancel', role: 'cancel', icon: 'close' }],
    });
    await sheet.present();
  }

  // ── Drag & drop ────────────────────────────────────────────

  onNoteDragStart(event: DragEvent, note: Note) {
    this.draggedNote = note;
    event.dataTransfer?.setData('text/plain', note.id);
    // slight delay so the drag image renders before opacity drop
    setTimeout(() => {
      (event.target as HTMLElement).style.opacity = '0.4';
    }, 0);
  }

  onNoteDragEnd(event: DragEvent) {
    (event.target as HTMLElement).style.opacity = '';
    this.draggedNote = null;
    this.dragOverFolderId = null;
  }

  onFolderDragOver(event: DragEvent, folderId: string) {
    if (!this.draggedNote) return;
    event.preventDefault();
    this.dragOverFolderId = folderId;
  }

  onFolderDragLeave() {
    this.dragOverFolderId = null;
  }

  async onFolderDrop(event: DragEvent, folderId: string) {
    event.preventDefault();
    this.dragOverFolderId = null;
    if (!this.draggedNote) return;
    const note = this.draggedNote;
    this.draggedNote = null;
    // 'all' chip means remove from folder
    const targetId = folderId === '__all__' ? '' : folderId;
    if (note.folderId !== targetId) {
      await this.moveNoteToFolder(note, targetId);
    }
  }

  // ── Long-press (mobile) ────────────────────────────────────

  onCardPointerDown(event: PointerEvent, note: Note) {
    if (event.pointerType === 'mouse') return; // mouse uses DnD
    this.pressMoved = false;
    this.pressTimer = setTimeout(async () => {
      this.pressTimer = null;
      await this.showMoveToFolderSheet(note);
    }, 600);
  }

  onCardPointerMove() {
    if (this.pressTimer) {
      clearTimeout(this.pressTimer);
      this.pressTimer = null;
    }
  }

  onCardPointerUp() {
    if (this.pressTimer) {
      clearTimeout(this.pressTimer);
      this.pressTimer = null;
    }
  }

  // ── Helpers ────────────────────────────────────────────────

  formatDate(ts: number): string {
    const diff = Date.now() - ts;
    const mins  = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days  = Math.floor(diff / 86400000);
    if (mins < 1)   return 'Just now';
    if (mins < 60)  return `${mins}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days === 1) return 'Yesterday';
    if (days < 7)   return `${days} days ago`;
    return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  wordCount(content: string): number {
    return content.split(/\s+/).filter(Boolean).length;
  }

  preview(content: string): string {
    return content.length > 100 ? content.slice(0, 100) + '…' : content;
  }

  getFolderName(id: string): string {
    return this.folders.find(f => f.id === id)?.name || '';
  }

  textColorForBg = textColorForBg;
}
