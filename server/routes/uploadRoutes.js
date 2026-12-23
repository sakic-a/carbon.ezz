const express = require("express");
const fs = require("fs");
const router = express.Router();
const upload = require("../middleware/upload");
const defaultDb = require("../db");

async function persistFileToDb(dbClient, file) {
  if (!dbClient || !file || !file.path) return;
  try {
    const buffer = await fs.promises.readFile(file.path);
    await dbClient.query(
      `INSERT INTO uploaded_files (filename, mime_type, data)
       VALUES ($1, $2, $3)
       ON CONFLICT (filename) DO UPDATE SET mime_type = EXCLUDED.mime_type, data = EXCLUDED.data`,
      [file.filename, file.mimetype || "image/jpeg", buffer]
    );
  } catch (err) {
    console.error("Failed to persist uploaded file to DB:", err.message);
  }
}

module.exports = function (authenticateToken, requireAdmin, dbClient = defaultDb) {
  // 1. Single product main image upload
  router.post("/upload", authenticateToken, requireAdmin, (req, res) => {
    upload.single("image")(req, res, async (err) => {
      if (err) {
        return res.status(400).json({ success: false, error: err.message });
      }
      if (!req.file) {
        return res.status(400).json({ success: false, error: "No file provided!" });
      }
      await persistFileToDb(dbClient, req.file);
      res.json({
        success: true,
        imageUrl: `/uploads/${req.file.filename}`,
      });
    });
  });

  // 2. Multi-file gallery upload (limit to 10 images at once)
  router.post("/upload-gallery", authenticateToken, requireAdmin, (req, res) => {
    upload.array("gallery", 10)(req, res, async (err) => {
      if (err) {
        return res.status(400).json({ success: false, error: err.message });
      }
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({ success: false, error: "No files provided!" });
      }
      await Promise.all(req.files.map((file) => persistFileToDb(dbClient, file)));
      const imageUrls = req.files.map((file) => `/uploads/${file.filename}`);
      res.json({
        success: true,
        imageUrls: imageUrls,
      });
    });
  });

  return router;
};
