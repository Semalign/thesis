import express from "express";
import { createServer as createViteServer } from "vite";
import { WebSocketServer, WebSocket } from "ws";
import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import multer from "multer";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const UPLOADS_DIR = path.join(__dirname, "uploads");
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR);
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + "-" + file.originalname);
  },
});

const upload = multer({ storage });

console.log("Starting server.ts...");

let db: Database.Database;
try {
  db = new Database("project_state.db");
  console.log("Database connected.");
  // Initialize DB
  db.exec(`
    CREATE TABLE IF NOT EXISTS deliverables (
      week_id TEXT PRIMARY KEY,
      status TEXT DEFAULT 'Pending',
      file_name TEXT,
      advisor_remark TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    
    CREATE TABLE IF NOT EXISTS project_docs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      content TEXT,
      grade TEXT,
      advisor_remark TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS concepts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      description TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS gallery (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      url TEXT,
      caption TEXT,
      type TEXT DEFAULT 'image',
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role TEXT,
      text TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
} catch (err) {
  console.error("Database initialization failed:", err);
  // Fallback to in-memory if file fails
  db = new Database(":memory:");
}

async function startServer() {
  const app = express();
  const PORT = 3000;
  console.log(`NODE_ENV: ${process.env.NODE_ENV}`);

  app.use(express.json());
  app.use("/uploads", express.static(UPLOADS_DIR));

  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() });
  });

  // API to get initial state
  app.get("/api/deliverables", (req, res) => {
    const rows = db.prepare("SELECT * FROM deliverables").all();
    res.json(rows);
  });

  app.get("/api/project-docs", (req, res) => {
    const row = db.prepare("SELECT * FROM project_docs ORDER BY id DESC LIMIT 1").get();
    res.json(row || { content: "", grade: "", advisor_remark: "" });
  });

  app.get("/api/concepts", (req, res) => {
    const rows = db.prepare("SELECT * FROM concepts ORDER BY updated_at DESC").all();
    res.json(rows);
  });

  app.get("/api/gallery", (req, res) => {
    const rows = db.prepare("SELECT * FROM gallery ORDER BY updated_at DESC").all();
    res.json(rows);
  });

  app.get("/api/messages", (req, res) => {
    const rows = db.prepare("SELECT * FROM messages ORDER BY timestamp ASC").all();
    res.json(rows);
  });

  app.post("/api/upload", upload.single("file"), (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }
    const fileUrl = `/uploads/${req.file.filename}`;
    res.json({ url: fileUrl });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log("-------------------------------------------");
    console.log(`🚀 5G Roadmap Tracker is LIVE`);
    console.log(`📡 Mode: ${process.env.NODE_ENV}`);
    console.log(`🔗 URL: http://localhost:${PORT}`);
    console.log("-------------------------------------------");
  });

  // WebSocket Server
  const wss = new WebSocketServer({ server });

  const broadcast = (data: any) => {
    const message = JSON.stringify(data);
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  };

  wss.on("connection", (ws) => {
    console.log("Client connected");

    ws.on("message", (message) => {
      try {
        const data = JSON.parse(message.toString());
        
        if (data.type === "SUBMIT_DELIVERABLE") {
          const { week_id, file_name } = data.payload;
          db.prepare(`
            INSERT INTO deliverables (week_id, status, file_name, updated_at)
            VALUES (?, 'Submitted', ?, CURRENT_TIMESTAMP)
            ON CONFLICT(week_id) DO UPDATE SET
              status = 'Submitted',
              file_name = EXCLUDED.file_name,
              updated_at = CURRENT_TIMESTAMP
          `).run(week_id, file_name);
          
          broadcast({ type: "STATE_UPDATED", payload: { week_id, status: 'Submitted', file_name } });
        }

        if (data.type === "REVIEW_DELIVERABLE") {
          const { week_id, status, advisor_remark } = data.payload;
          db.prepare(`
            UPDATE deliverables 
            SET status = ?, advisor_remark = ?, updated_at = CURRENT_TIMESTAMP
            WHERE week_id = ?
          `).run(status, advisor_remark, week_id);
          
          broadcast({ type: "STATE_UPDATED", payload: { week_id, status, advisor_remark } });
        }

        if (data.type === "UPDATE_DOC") {
          const { content } = data.payload;
          db.prepare(`
            INSERT INTO project_docs (content, updated_at)
            VALUES (?, CURRENT_TIMESTAMP)
          `).run(content);
          broadcast({ type: "DOC_UPDATED", payload: { content } });
        }

        if (data.type === "GRADE_DOC") {
          const { grade, advisor_remark } = data.payload;
          db.prepare(`
            UPDATE project_docs 
            SET grade = ?, advisor_remark = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = (SELECT MAX(id) FROM project_docs)
          `).run(grade, advisor_remark);
          broadcast({ type: "DOC_GRADED", payload: { grade, advisor_remark } });
        }

        if (data.type === "ADD_CONCEPT") {
          const { title, description } = data.payload;
          const result = db.prepare(`
            INSERT INTO concepts (title, description, updated_at)
            VALUES (?, ?, CURRENT_TIMESTAMP)
          `).run(title, description);
          broadcast({ type: "CONCEPT_ADDED", payload: { id: result.lastInsertRowid, title, description } });
        }

        if (data.type === "ADD_GALLERY_ITEM") {
          const { url, caption, type } = data.payload;
          const result = db.prepare(`
            INSERT INTO gallery (url, caption, type, updated_at)
            VALUES (?, ?, ?, CURRENT_TIMESTAMP)
          `).run(url, caption, type || 'image');
          broadcast({ type: "GALLERY_ITEM_ADDED", payload: { id: result.lastInsertRowid, url, caption, type: type || 'image' } });
        }

        if (data.type === "SEND_MESSAGE") {
          const { role, text } = data.payload;
          const result = db.prepare(`
            INSERT INTO messages (role, text, timestamp)
            VALUES (?, ?, CURRENT_TIMESTAMP)
          `).run(role, text);
          broadcast({ type: "MESSAGE_RECEIVED", payload: { id: result.lastInsertRowid, role, text, timestamp: new Date().toISOString() } });
        }
      } catch (err) {
        console.error("WS Message Error:", err);
      }
    });
  });
}

startServer();
