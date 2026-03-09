import { MaterialItem, MaterialPassportItem } from './gemini';

export interface HistoryItem {
  id: number;
  timestamp: string;
  targetProduct: string;
  materials: MaterialPassportItem[];
  imageData: string;
  layoutData: any;
}

export async function fetchHistory(): Promise<HistoryItem[]> {
  const res = await fetch('/api/history');
  if (!res.ok) throw new Error('Failed to fetch history');
  return res.json();
}

export async function saveHistory(item: Omit<HistoryItem, 'id' | 'timestamp'>) {
  const res = await fetch('/api/history', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(item),
  });
  if (!res.ok) throw new Error('Failed to save history');
  return res.json();
}

export async function clearHistory() {
  const res = await fetch('/api/history', { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to clear history');
  return res.json();
}
