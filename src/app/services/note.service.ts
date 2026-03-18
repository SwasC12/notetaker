import { Injectable } from '@angular/core';
import { Preferences } from '@capacitor/preferences';
import { Note } from '../models/note.model';

const NOTES_KEY = 'notetaker_notes';

@Injectable({ providedIn: 'root' })
export class NoteService {

  private async loadNotes(): Promise<Note[]> {
    const { value } = await Preferences.get({ key: NOTES_KEY });
    if (!value) return [];
    const notes: Note[] = JSON.parse(value);
    // backfill any missing fields from older saved notes
    return notes.map(n => ({
      ...n,
      color:      n.color      ?? '',
      pinned:     n.pinned     ?? false,
      emoji:      n.emoji      ?? '',
      images:     n.images     ?? [],
      archived:   n.archived   ?? false,
      folderId:   n.folderId   ?? '',
      reminderAt: n.reminderAt ?? 0,
    }));
  }

  private async saveNotes(notes: Note[]): Promise<void> {
    await Preferences.set({ key: NOTES_KEY, value: JSON.stringify(notes) });
  }

  async getAll(): Promise<Note[]> {
    const notes = await this.loadNotes();
    return notes.filter(n => !n.archived).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async getArchived(): Promise<Note[]> {
    const notes = await this.loadNotes();
    return notes.filter(n => n.archived).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async getById(id: string): Promise<Note | undefined> {
    const notes = await this.loadNotes();
    return notes.find(n => n.id === id);
  }

  async create(
    title: string, content: string, color = '', emoji = '', pinned = false,
    images: string[] = [], folderId = '', reminderAt = 0
  ): Promise<Note> {
    const notes = await this.loadNotes();
    const now = Date.now();
    const note: Note = {
      id: `note_${now}_${Math.random().toString(36).slice(2)}`,
      title: title.trim() || 'Untitled',
      content,
      color,
      emoji,
      pinned,
      images,
      archived: false,
      folderId,
      reminderAt,
      createdAt: now,
      updatedAt: now,
    };
    notes.push(note);
    await this.saveNotes(notes);
    return note;
  }

  async update(
    id: string, title: string, content: string, color: string, emoji: string, pinned: boolean,
    images: string[] = [], folderId = '', reminderAt = 0
  ): Promise<void> {
    const notes = await this.loadNotes();
    const idx = notes.findIndex(n => n.id === id);
    if (idx > -1) {
      notes[idx] = {
        ...notes[idx],
        title: title.trim() || 'Untitled',
        content,
        color,
        emoji,
        pinned,
        images,
        folderId,
        reminderAt,
        updatedAt: Date.now(),
      };
      await this.saveNotes(notes);
    }
  }

  async togglePin(id: string): Promise<void> {
    const notes = await this.loadNotes();
    const idx = notes.findIndex(n => n.id === id);
    if (idx > -1) {
      notes[idx] = { ...notes[idx], pinned: !notes[idx].pinned };
      await this.saveNotes(notes);
    }
  }

  async archive(id: string): Promise<void> {
    const notes = await this.loadNotes();
    const idx = notes.findIndex(n => n.id === id);
    if (idx > -1) {
      notes[idx] = { ...notes[idx], archived: true, pinned: false };
      await this.saveNotes(notes);
    }
  }

  async unarchive(id: string): Promise<void> {
    const notes = await this.loadNotes();
    const idx = notes.findIndex(n => n.id === id);
    if (idx > -1) {
      notes[idx] = { ...notes[idx], archived: false };
      await this.saveNotes(notes);
    }
  }

  async moveToFolder(id: string, folderId: string): Promise<void> {
    const notes = await this.loadNotes();
    const idx = notes.findIndex(n => n.id === id);
    if (idx > -1) {
      notes[idx] = { ...notes[idx], folderId };
      await this.saveNotes(notes);
    }
  }

  async clearFolder(folderId: string): Promise<void> {
    const notes = await this.loadNotes();
    const updated = notes.map(n => n.folderId === folderId ? { ...n, folderId: '' } : n);
    await this.saveNotes(updated);
  }

  async delete(id: string): Promise<void> {
    const notes = await this.loadNotes();
    await this.saveNotes(notes.filter(n => n.id !== id));
  }
}
