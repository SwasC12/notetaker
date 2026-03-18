import { Component, OnInit, ViewChild, ElementRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NoteService } from '../services/note.service';
import { FolderService } from '../services/folder.service';
import { NotificationService } from '../services/notification.service';
import { Folder } from '../models/folder.model';
import { textColorForBg } from '../utils/color.util';

export const NOTE_COLORS = [
  { hex: '',        label: 'Default' },
  { hex: '#FFF9C4', label: 'Yellow' },
  { hex: '#FCE4EC', label: 'Pink' },
  { hex: '#E8F5E9', label: 'Green' },
  { hex: '#E3F2FD', label: 'Blue' },
  { hex: '#F3E5F5', label: 'Purple' },
  { hex: '#FFF3E0', label: 'Orange' },
  { hex: '#E0F2F1', label: 'Teal' },
  { hex: '#FBE9E7', label: 'Coral' },
  { hex: '#F1F8E9', label: 'Lime' },
];

export const NOTE_EMOJIS = ['', '💡', '💼', '❤️', '🎯', '⭐', '😄', '🎨', '🔥', '📋', '🌿', '🎵', '✈️', '🏆'];

@Component({
  selector: 'app-note-editor',
  templateUrl: './note-editor.page.html',
  styleUrls: ['./note-editor.page.scss'],
  standalone: false,
})
export class NoteEditorPage implements OnInit {
  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;

  noteId: string | null = null;
  title         = '';
  content       = '';
  color         = '';
  emoji         = '';
  pinned        = false;
  images: string[] = [];
  folderId      = '';
  reminderInput = '';   // datetime-local string "YYYY-MM-DDTHH:mm"
  isNew         = true;

  folders: Folder[] = [];
  colors = NOTE_COLORS;
  emojis = NOTE_EMOJIS;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private noteService: NoteService,
    private folderService: FolderService,
    private notificationService: NotificationService,
  ) {}

  async ngOnInit() {
    this.noteId = this.route.snapshot.paramMap.get('id');
    this.isNew  = this.noteId === 'new';
    this.folders = await this.folderService.getAll();

    if (!this.isNew && this.noteId) {
      const note = await this.noteService.getById(this.noteId);
      if (note) {
        this.title        = note.title;
        this.content      = note.content;
        this.color        = note.color;
        this.emoji        = note.emoji;
        this.pinned       = note.pinned;
        this.images       = [...(note.images || [])];
        this.folderId     = note.folderId || '';
        if (note.reminderAt) {
          const d = new Date(note.reminderAt);
          // Format for datetime-local input: YYYY-MM-DDTHH:mm
          const pad = (n: number) => String(n).padStart(2, '0');
          this.reminderInput = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
        }
      }
    }
  }

  get wordCount(): number {
    return this.content.split(/\s+/).filter(Boolean).length;
  }

  get charCount(): number {
    return this.content.length;
  }

  get editorBg(): string {
    return this.color || 'var(--ion-background-color)';
  }

  get minReminderDate(): string {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
  }

  get reminderTimestamp(): number {
    if (!this.reminderInput) return 0;
    return new Date(this.reminderInput).getTime();
  }

  getFolderName(id: string): string {
    return this.folders.find(f => f.id === id)?.name || '';
  }

  formatReminder(): string {
    if (!this.reminderInput) return '';
    const d = new Date(this.reminderInput);
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }

  triggerImagePick(): void {
    this.fileInput.nativeElement.click();
  }

  onImageFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;
    Array.from(input.files).forEach(file => {
      const reader = new FileReader();
      reader.onload = () => {
        this.images = [...this.images, reader.result as string];
      };
      reader.readAsDataURL(file);
    });
    input.value = '';
  }

  removeImage(index: number): void {
    this.images = this.images.filter((_, i) => i !== index);
  }

  async save() {
    if (!this.title.trim() && !this.content.trim() && !this.images.length) {
      window.history.back();
      return;
    }
    const reminderAt = this.reminderTimestamp;
    if (this.isNew) {
      await this.noteService.create(this.title, this.content, this.color, this.emoji, this.pinned, this.images, this.folderId, reminderAt);
    } else if (this.noteId) {
      await this.noteService.update(this.noteId, this.title, this.content, this.color, this.emoji, this.pinned, this.images, this.folderId, reminderAt);
    }
    if (reminderAt > Date.now()) {
      const granted = this.notificationService.permission === 'granted'
        || await this.notificationService.requestPermission();
      if (granted) {
        this.notificationService.scheduleReminder(this.title || 'Untitled', reminderAt);
      }
    }
    this.router.navigate(['/home']);
  }

  cancel() { window.history.back(); }

  // ── Lightbox ───────────────────────────────────────────────
  lightboxImage: string | null = null;
  lightboxIndex = 0;

  openLightbox(img: string, index: number) {
    this.lightboxImage = img;
    this.lightboxIndex = index;
  }

  closeLightbox() { this.lightboxImage = null; }

  lightboxPrev() {
    if (this.lightboxIndex > 0) {
      this.lightboxIndex--;
      this.lightboxImage = this.images[this.lightboxIndex];
    }
  }

  lightboxNext() {
    if (this.lightboxIndex < this.images.length - 1) {
      this.lightboxIndex++;
      this.lightboxImage = this.images[this.lightboxIndex];
    }
  }

  textColorForBg = textColorForBg;
}
