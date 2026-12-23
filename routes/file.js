const express = require("express");
const multer = require("multer");
const OSS = require("ali-oss");
const ossConfig = require("../config/oss");
const File = require("../models/File");
const crypto = require("crypto");

const router = express.Router();

function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function fixFilename(name) {
  try {
    return Buffer.from(name, "latin1").toString("utf8");
  } catch {
    return name;
  }
}

function getExt(filename = "") {
  const cleanName = String(filename).split("?")[0];
  return (cleanName.split(".").pop() || "").toLowerCase();
}

function getContentTypeByExt(ext) {
  const map = {
    pdf: "application/pdf",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    gif: "image/gif",
    webp: "image/webp",
    bmp: "image/bmp",
    zip: "application/zip",
    rar: "application/vnd.rar",
    "7z": "application/x-7z-compressed",
  };

  return map[ext] || "";
}

function getUploadContentType(file) {
  const ext = getExt(file.originalname);
  return getContentTypeByExt(ext) || file.mimetype || "application/octet-stream";
}

function isPreviewableContentType(contentType = "") {
  return contentType === "application/pdf" || contentType.startsWith("image/");
}

function isPreviewableByKey(key = "") {
  const ext = getExt(key);
  return ["pdf", "jpg", "jpeg", "png", "gif", "webp", "bmp"].includes(ext);
}

function isPdfByKey(key = "") {
  return getExt(key) === "pdf";
}

function getInlineFilename(originalName = "file") {
  const fixedName = fixFilename(originalName);
  return `inline; filename*=UTF-8''${encodeURIComponent(fixedName)}`;
}

// OSS client
const client = new OSS(ossConfig);

// multer：内存存储（注意：100MB 会占用内存）
const upload = multer({
  storage: multer.memoryStorage(),
  // Busboy 在达到阈值时即触发 limit，允许恰好 100 MB。
  limits: { fileSize: 100 * 1024 * 1024 + 1 },
  fileFilter: (req, file, cb) => {
    const ext = getExt(file.originalname);

    const isPdf = file.mimetype === "application/pdf" || ext === "pdf";

    const isImage =
      (file.mimetype && file.mimetype.startsWith("image/")) ||
      ["jpg", "jpeg", "png", "gif", "webp", "bmp"].includes(ext);

    const isArchive =
      [
        "application/zip",
        "application/x-zip-compressed",
        "application/x-rar-compressed",
        "application/vnd.rar",
        "application/x-7z-compressed",
      ].includes(file.mimetype) || ["zip", "rar", "7z"].includes(ext);

    if (!isPdf && !isImage && !isArchive) {
      return cb(new Error("只允许上传 PDF、图片、zip/rar/7z 压缩包"));
    }

    cb(null, true);
  },
});

// POST /api/files/upload
const receiveFile = upload.single("file");
router.post("/files/upload", (req, res, next) => {
  receiveFile(req, res, err => {
    if (err?.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ code: -1, msg: "单个文件不能超过 100 MB" });
    }
    next(err);
  });
}, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ code: -1, msg: "缺少文件 file" });
    }

    const hash = sha256(req.file.buffer);
    const existed = await File.findOne({ hash }).lean();

    if (existed) {
      return res.json({
        code: 0,
        data: {
          objectKey: existed.objectKey,
          mime: existed.mime,
          size: existed.size,
          originalName: existed.originalName,
        },
      });
    }

    const originalName = fixFilename(req.file.originalname);

    const date = new Date().toISOString().slice(0, 10);
    const ext = getExt(req.file.originalname);
    const safeExt = ext ? `.${ext}` : "";
    const objectKey = `uploads/${date}/${Date.now()}_${Math.random()
      .toString(16)
      .slice(2)}${safeExt}`;

    const contentType = getUploadContentType(req.file);
    const isPreviewable = isPreviewableContentType(contentType);

    await client.put(objectKey, req.file.buffer, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": isPreviewable
          ? getInlineFilename(originalName)
          : `attachment; filename*=UTF-8''${encodeURIComponent(originalName)}`,
      },
    });

    await File.create({
      ownerId: req.auth.userId,
      objectKey,
      hash,
      mime: contentType,
      size: req.file.size,
      originalName,
    });

    res.json({
      code: 0,
      data: {
        objectKey,
        mime: contentType,
        size: req.file.size,
        originalName,
      },
    });
  } catch (err) {
    res.status(500).json({ code: -1, msg: err.message || "upload failed" });
  }
});

// GET /api/files/url?key=xxx
router.get("/files/url", async (req, res) => {
  try {
    const key = req.query.key;

    if (!key) {
      return res.status(400).json({ code: -1, msg: "缺少 key" });
    }

    const options = {
      expires: 300,
    };

    if (isPreviewableByKey(key)) {
      options.response = {
        "content-disposition": "inline",
      };
    }

    const url = client.signatureUrl(key, options);

    res.json({ code: 0, data: { url } });
  } catch (err) {
    res.status(500).json({ code: -1, msg: err.message || "sign failed" });
  }
});

module.exports = router;
