import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import mysql from "mysql2/promise";
import dotenv from "dotenv";
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Konfigurasi Database (MySQL Laragon)
  // Gunakan variabel environment jika ada, jika tidak gunakan default Laragon
  const dbConfig = {
    host: process.env.VITE_DB_HOST || 'localhost',
    user: process.env.VITE_DB_USER || 'root',
    password: process.env.VITE_DB_PASSWORD || '',
    database: process.env.VITE_DB_NAME || 'englishstep_db',
  };

  // Helper untuk koneksi DB
  const getDb = async () => {
    try {
      const conn = await mysql.createConnection(dbConfig);
      return conn;
    } catch (err) {
      console.error("❌ Gagal koneksi ke MySQL. Pastikan Laragon START dan DB 'englishstep_db' ada.", (err as Error).message);
      return null;
    }
  };

  // Inisialisasi Tabel (Auto Create if not exists)
  const initDb = async () => {
    const db = await getDb();
    if (!db) return;
    try {
      console.log("📦 Inisialisasi tabel MySQL...");
      
      // Buat tabel users jika belum ada
      await db.execute(`
        CREATE TABLE IF NOT EXISTS users (
          id INT AUTO_INCREMENT PRIMARY KEY,
          email VARCHAR(255) UNIQUE NOT NULL,
          password VARCHAR(255) NOT NULL,
          name VARCHAR(255) NOT NULL,
          role ENUM('murid', 'guru') DEFAULT 'murid',
          level VARCHAR(50) DEFAULT 'Beginner',
          avatar VARCHAR(255)
        )
      `);

      // Pastikan kolom id adalah AUTO_INCREMENT (untuk kasus tabel lama)
      const tables = ['users', 'materials', 'attendance', 'schedules', 'user_progress', 'certificates'];
      for (const table of tables) {
        try {
          await db.execute(`ALTER TABLE ${table} MODIFY COLUMN id INT AUTO_INCREMENT`);
        } catch (e) {
          // Abaikan jika sudah benar atau gagal karena alasan lain
        }
      }

      // Pastikan kolom password ada (untuk kasus tabel lama yang belum ada password)
      try {
        const [columns]: any = await db.execute("SHOW COLUMNS FROM users LIKE 'password'");
        if (columns.length === 0) {
          console.log("🛠️ Menambahkan kolom 'password' ke tabel users...");
          await db.execute("ALTER TABLE users ADD COLUMN password VARCHAR(255) NOT NULL AFTER email");
        }
      } catch (e) {
        console.error("⚠️ Gagal cek/tambah kolom password:", (e as Error).message);
      }

      await db.execute(`
        CREATE TABLE IF NOT EXISTS materials (
          id INT AUTO_INCREMENT PRIMARY KEY,
          title VARCHAR(255) NOT NULL,
          type VARCHAR(50) NOT NULL,
          instructor VARCHAR(255) NOT NULL,
          date DATE NOT NULL,
          rating FLOAT DEFAULT 0
        )
      `);
      
      await db.execute(`
        CREATE TABLE IF NOT EXISTS attendance (
          id INT AUTO_INCREMENT PRIMARY KEY,
          student_name VARCHAR(255) NOT NULL,
          subject VARCHAR(255) NOT NULL,
          status VARCHAR(50) NOT NULL,
          time VARCHAR(50) NOT NULL,
          location VARCHAR(100) NOT NULL,
          date DATE NOT NULL
        )
      `);

      await db.execute(`
        CREATE TABLE IF NOT EXISTS schedules (
          id INT AUTO_INCREMENT PRIMARY KEY,
          subject VARCHAR(255) NOT NULL,
          time VARCHAR(100) NOT NULL,
          day VARCHAR(50) NOT NULL,
          instructor VARCHAR(255) NOT NULL,
          type VARCHAR(50) NOT NULL
        )
      `);

      await db.execute(`
        CREATE TABLE IF NOT EXISTS user_progress (
          id INT AUTO_INCREMENT PRIMARY KEY,
          course_name VARCHAR(255) NOT NULL,
          category VARCHAR(50) NOT NULL,
          total_sessions INT NOT NULL,
          completed_sessions INT NOT NULL,
          instructor VARCHAR(255) NOT NULL
        )
      `);

      await db.execute(`
        CREATE TABLE IF NOT EXISTS certificates (
          id INT AUTO_INCREMENT PRIMARY KEY,
          cert_id VARCHAR(100) NOT NULL,
          course_name VARCHAR(255) NOT NULL,
          issue_date VARCHAR(100),
          grade VARCHAR(10),
          status VARCHAR(50) DEFAULT 'claimed'
        )
      `);
      
      // Seed data if empty
      const [rows]: any = await db.execute("SELECT COUNT(*) as c FROM user_progress");
      if (rows[0].c === 0) {
        console.log("🌱 Seeding user_progress data...");
        await db.execute(`
          INSERT INTO user_progress (course_name, category, total_sessions, completed_sessions, instructor) VALUES 
          ('English Grammar Alpha', 'SMP', 12, 9, 'Ms. Denia'),
          ('Speaking Mastery', 'UMUM', 10, 3, 'Mr. Helmi'),
          ('Vocabulary Builder', 'SD', 8, 8, 'Ms. Denia')
        `);
      }

      // Seed teacher if not exists
      const [teacherExists]: any = await db.execute("SELECT id FROM users WHERE email = 'guru@step.id'");
      if (teacherExists.length === 0) {
        console.log("🌱 Menanam akun Guru (guru@step.id / guru123)...");
        await db.execute(
          "INSERT INTO users (email, password, name, role, level, avatar) VALUES (?, ?, ?, ?, ?, ?)",
          ['guru@step.id', 'guru123', 'Denia Putri Instructor', 'guru', 'Senior Mentor', 'https://api.dicebear.com/7.x/avataaars/svg?seed=Denia']
        );
      } else {
        // Reset password paksa untuk pengembangan
        await db.execute("UPDATE users SET password = ?, role = ? WHERE email = ?", ['guru123', 'guru', 'guru@step.id']);
        console.log("🔄 Akun Guru (guru@step.id) berhasil di-reset passwordnya ke 'guru123'");
      }
      console.log("✅ Database EnglishStep Siap Digunakan!");
      console.log("-----------------------------------------");
      console.log("LOGIN GURU: guru@step.id / guru123");
      console.log("-----------------------------------------");
    } catch (err) {
      console.error("❌ Gagal inisialisasi tabel:", (err as Error).message);
    } finally {
      await db.end();
    }
  };

  await initDb();

  // API ENDPOINTS

  app.post("/api/login", async (req, res) => {
    const { email, password } = req.body;
    const db = await getDb();
    if (!db) return res.status(500).json({ error: "DB offline" });
    try {
      const [rows]: any = await db.execute("SELECT id, name, email, role, level, avatar FROM users WHERE email = ? AND password = ?", [email, password]);
      if (rows.length > 0) {
        res.json(rows[0]);
      } else {
        res.status(401).json({ error: "Email atau password salah" });
      }
    } catch (err) {
      res.status(500).json({ error: err });
    } finally {
      await db.end();
    }
  });

  app.post("/api/register", async (req, res) => {
    const { name, email, password } = req.body;
    const db = await getDb();
    if (!db) return res.status(500).json({ error: "DB offline" });
    try {
      const avatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${name}`;
      const [result]: any = await db.execute(
        "INSERT INTO users (name, email, password, role, level, avatar) VALUES (?, ?, ?, 'murid', 'Beginner', ?)",
        [name, email, password, avatar]
      );
      res.json({ success: true, id: result.insertId });
    } catch (err) {
      res.status(500).json({ error: "Email sudah terdaftar" });
    } finally {
      await db.end();
    }
  });
  
  app.get("/api/materials", async (req, res) => {
    const db = await getDb();
    if (!db) return res.json([]);
    try {
      const [rows]: any = await db.execute("SELECT * FROM materials ORDER BY id DESC");
      res.json(rows);
    } catch (err) {
      res.json([]);
    } finally {
      await db.end();
    }
  });

  app.post("/api/materials", async (req, res) => {
    const { title, type, instructor } = req.body;
    const db = await getDb();
    if (!db) return res.status(500).json({ error: "DB offline" });
    try {
      const date = new Date().toISOString().split('T')[0];
      const [result]: any = await db.execute(
        "INSERT INTO materials (title, type, instructor, date, rating) VALUES (?, ?, ?, ?, ?)",
        [title, type, instructor, date, 0]
      );
      res.json({ success: true, id: result.insertId });
    } catch (err) {
      res.status(500).json({ error: err });
    } finally {
      await db.end();
    }
  });

  app.delete("/api/materials/:id", async (req, res) => {
    const db = await getDb();
    if (!db) return res.status(500).json({ error: "DB offline" });
    try {
      await db.execute("DELETE FROM materials WHERE id = ?", [req.params.id]);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err });
    } finally {
      await db.end();
    }
  });

  app.get("/api/attendance", async (req, res) => {
    const db = await getDb();
    if (!db) return res.json([]);
    try {
      const [rows]: any = await db.execute("SELECT * FROM attendance ORDER BY date DESC");
      res.json(rows);
    } catch (err) {
      res.json([]);
    } finally {
      await db.end();
    }
  });

  app.post("/api/attendance", async (req, res) => {
    const { student_name, subject, status, time, location, date } = req.body;
    const db = await getDb();
    if (!db) return res.status(500).json({ error: "DB offline" });
    try {
      const [result]: any = await db.execute(
        "INSERT INTO attendance (student_name, subject, status, time, location, date) VALUES (?, ?, ?, ?, ?, ?)",
        [student_name, subject, status, time, location, date]
      );
      res.json({ success: true, id: result.insertId });
    } catch (err) {
      res.status(500).json({ error: err });
    } finally {
      await db.end();
    }
  });

  app.get("/api/schedules", async (req, res) => {
    const db = await getDb();
    if (!db) return res.json([]);
    try {
      const [rows]: any = await db.execute("SELECT * FROM schedules");
      res.json(rows);
    } catch (err) {
      res.json([]);
    } finally {
      await db.end();
    }
  });

  app.post("/api/schedules", async (req, res) => {
    const { subject, time, day, instructor, type } = req.body;
    const db = await getDb();
    if (!db) return res.status(500).json({ error: "DB offline" });
    try {
      const [result]: any = await db.execute(
        "INSERT INTO schedules (subject, time, day, instructor, type) VALUES (?, ?, ?, ?, ?)",
        [subject, time, day, instructor, type]
      );
      res.json({ success: true, id: result.insertId });
    } catch (err) {
      res.status(500).json({ error: err });
    } finally {
      await db.end();
    }
  });

  app.get("/api/stats", async (req, res) => {
    const db = await getDb();
    if (!db) return res.json([]);
    try {
      const [m]: any = await db.execute("SELECT COUNT(*) as c FROM materials");
      const [a]: any = await db.execute("SELECT COUNT(*) as c FROM attendance WHERE status = 'Hadir'");
      const [s]: any = await db.execute("SELECT COUNT(*) as c FROM schedules");
      const [c]: any = await db.execute("SELECT COUNT(*) as c FROM certificates");
      
      res.json([
        { id: 1, label: 'Total Materi', value: (m?.[0]?.c || 0).toString(), trend: '+5%', color: 'rose' },
        { id: 2, label: 'Kehadiran Aktif', value: (a?.[0]?.c || 0).toString(), trend: '+2%', color: 'indigo' },
        { id: 3, label: 'Jadwal Kelas', value: (s?.[0]?.c || 0).toString(), trend: 'Normal', color: 'emerald' },
        { id: 4, label: 'Sertifikat', value: (c?.[0]?.c || 0).toString(), trend: '+2', color: 'amber' },
      ]);
    } catch (err) {
      res.json([]);
    } finally {
      await db.end();
    }
  });

  app.get("/api/progress", async (req, res) => {
    const db = await getDb();
    if (!db) return res.json([]);
    try {
      const [rows]: any = await db.execute("SELECT * FROM user_progress");
      res.json(rows);
    } catch (err) {
      res.json([]);
    } finally {
      await db.end();
    }
  });

  app.get("/api/certificates", async (req, res) => {
    const db = await getDb();
    if (!db) return res.json([]);
    try {
      const [rows]: any = await db.execute("SELECT * FROM certificates");
      res.json(rows);
    } catch (err) {
      res.json([]);
    } finally {
      await db.end();
    }
  });

  app.post("/api/certificates", async (req, res) => {
    const { course_name, grade } = req.body;
    const db = await getDb();
    if (!db) return res.status(500).json({ error: "DB offline" });
    try {
      const certId = `CERT-${new Date().getFullYear()}-${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`;
      const issueDate = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
      
      const [result]: any = await db.execute(
        "INSERT INTO certificates (cert_id, course_name, issue_date, grade, status) VALUES (?, ?, ?, ?, ?)",
        [certId, course_name, issueDate, grade || 'A', 'claimed']
      );
      res.json({ success: true, id: result.insertId });
    } catch (err) {
      res.status(500).json({ error: err });
    } finally {
      await db.end();
    }
  });

  app.get("/api/user/:id", async (req, res) => {
    const { id } = req.params;
    const db = await getDb();
    if (!db) return res.status(500).json({ error: "DB offline" });
    try {
      const [rows]: any = await db.execute("SELECT * FROM users WHERE id = ?", [id]);
      if (rows.length > 0) {
        res.json(rows[0]);
      } else {
        res.status(404).json({ error: "User not found" });
      }
    } catch (err) {
      res.status(500).json({ error: err });
    } finally {
      await db.end();
    }
  });

  // Integrasi Vite untuk Frontend
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`\n🚀 EnglishStep Connected to MySQL Database (Laragon)!`);
    console.log(`🌍 Akses di: http://localhost:${PORT}\n`);
  });
}

startServer().catch((err) => {
  console.error("Critical error starting server:", err);
});

