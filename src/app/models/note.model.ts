export interface Note {
  id: string;
  title: string;
  content: string;
  color: string;       // hex bg color, '' = default
  pinned: boolean;
  emoji: string;       // single emoji char, '' = none
  images: string[];    // base64 data URLs
  archived: boolean;
  folderId: string;    // '' = no folder
  reminderAt: number;  // 0 = no reminder (ms timestamp)
  createdAt: number;
  updatedAt: number;
}
