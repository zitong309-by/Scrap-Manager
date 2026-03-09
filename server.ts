import express from 'express';
import { createServer as createViteServer } from 'vite';
import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Increase payload limit for base64 images
  app.use(express.json({ limit: '50mb' }));

  // Initialize SQLite Database
  const db = new Database('history.db');
  db.exec(`
    CREATE TABLE IF NOT EXISTS history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp TEXT,
      targetProduct TEXT,
      materials TEXT,
      imageData TEXT,
      layoutData TEXT
    )
  `);

  // API Routes
  app.get('/api/history', (req, res) => {
    try {
      const stmt = db.prepare('SELECT * FROM history ORDER BY id DESC');
      const rows = stmt.all();
      // Parse JSON strings back to objects
      const history = rows.map((row: any) => ({
        ...row,
        materials: JSON.parse(row.materials),
        layoutData: row.layoutData ? JSON.parse(row.layoutData) : null
      }));
      res.json(history);
    } catch (error) {
      console.error('Error fetching history:', error);
      res.status(500).json({ error: 'Failed to fetch history' });
    }
  });

  app.post('/api/history', (req, res) => {
    try {
      const { targetProduct, materials, imageData, layoutData } = req.body;
      const timestamp = new Date().toISOString();
      
      const stmt = db.prepare(`
        INSERT INTO history (timestamp, targetProduct, materials, imageData, layoutData)
        VALUES (?, ?, ?, ?, ?)
      `);
      
      const info = stmt.run(
        timestamp, 
        targetProduct, 
        JSON.stringify(materials), 
        imageData, 
        layoutData ? JSON.stringify(layoutData) : null
      );
      
      res.json({ success: true, id: info.lastInsertRowid });
    } catch (error) {
      console.error('Error saving history:', error);
      res.status(500).json({ error: 'Failed to save history' });
    }
  });

  app.delete('/api/history', (req, res) => {
    try {
      db.prepare('DELETE FROM history').run();
      res.json({ success: true });
    } catch (error) {
      console.error('Error clearing history:', error);
      res.status(500).json({ error: 'Failed to clear history' });
    }
  });

  // Vite Middleware
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Production static serving (if needed, but mainly for dev here)
    app.use(express.static(path.resolve(__dirname, 'dist')));
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
