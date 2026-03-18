import { Injectable } from '@angular/core';
import { NoteService } from './note.service';

@Injectable({ providedIn: 'root' })
export class NotificationService {

  constructor(private noteService: NoteService) {}

  get isSupported(): boolean {
    return 'Notification' in window;
  }

  get permission(): NotificationPermission {
    return this.isSupported ? Notification.permission : 'denied';
  }

  async requestPermission(): Promise<boolean> {
    if (!this.isSupported) return false;
    const result = await Notification.requestPermission();
    return result === 'granted';
  }

  show(title: string, body: string): void {
    if (!this.isSupported || Notification.permission !== 'granted') return;
    new Notification(title, { body, icon: '/assets/icon/favicon.png' });
  }

  scheduleReminder(noteTitle: string, reminderAt: number): void {
    const delay = reminderAt - Date.now();
    if (delay <= 0) return;
    setTimeout(() => {
      this.show('Reminder: ' + noteTitle, 'You have a note waiting for you.');
    }, delay);
  }

  async checkDueReminders(): Promise<void> {
    if (!this.isSupported || Notification.permission !== 'granted') return;
    const notes = await this.noteService.getAll();
    const now = Date.now();
    for (const note of notes) {
      if (note.reminderAt && note.reminderAt > now) {
        this.scheduleReminder(note.title, note.reminderAt);
      }
    }
  }
}
