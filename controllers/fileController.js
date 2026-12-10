const OSS = require("ali-oss");
const File = require("../models/File");
const ossConfig = require("../config/oss");

const client = new OSS(ossConfig);

exports.createFileRecord = async (req, res) => {
  const { objectKey, mime, size, originalName } = req.body;

  if (!objectKey || !mime || !size || !originalName) {
    return res.status(400).json({ message: "missing fields" });
  }

  if (size > 100 * 1024 * 1024) {
    return res.status(400).json({ message: "file too large" });
  }

  if (!objectKey.startsWith("uploads/")) {
    return res.status(400).json({ message: "invalid objectKey" });
  }

  const file = await File.create({
    ownerId: req.user._id,
    objectKey,
    mime,
    size,
    originalName
  });

  res.json({ id: file._id });
};

exports.getSignedUrl = async (req, res) => {
  const file = await File.findById(req.params.id);
  if (!file) return res.status(404).json({ message: "not found" });

  if (String(file.ownerId) !== String(req.user._id)) {
    return res.status(403).json({ message: "forbidden" });
  }

  const url = client.signatureUrl(file.objectKey, { expires: 300 });

  res.json({ url });
};
