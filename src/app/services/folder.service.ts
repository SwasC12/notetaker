import { Injectable } from '@angular/core';
import { Preferences } from '@capacitor/preferences';
import { Folder } from '../models/folder.model';

const FOLDERS_KEY = 'notetaker_folders';

@Injectable({ providedIn: 'root' })
export class FolderService {

  private async load(): Promise<Folder[]> {
    const { value } = await Preferences.get({ key: FOLDERS_KEY });
    if (!value) return [];
    return JSON.parse(value) as Folder[];
  }

  private async save(folders: Folder[]): Promise<void> {
    await Preferences.set({ key: FOLDERS_KEY, value: JSON.stringify(folders) });
  }

  async getAll(): Promise<Folder[]> {
    const folders = await this.load();
    return folders.sort((a, b) => a.name.localeCompare(b.name));
  }

  async create(name: string): Promise<Folder> {
    const folders = await this.load();
    const now = Date.now();
    const folder: Folder = {
      id: `folder_${now}_${Math.random().toString(36).slice(2)}`,
      name: name.trim(),
      createdAt: now,
    };
    folders.push(folder);
    await this.save(folders);
    return folder;
  }

  async rename(id: string, name: string): Promise<void> {
    const folders = await this.load();
    const idx = folders.findIndex(f => f.id === id);
    if (idx > -1) {
      folders[idx] = { ...folders[idx], name: name.trim() };
      await this.save(folders);
    }
  }

  async delete(id: string): Promise<void> {
    const folders = await this.load();
    await this.save(folders.filter(f => f.id !== id));
  }
}
