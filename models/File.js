const mongoose = require("mongoose");

const FileSchema = new mongoose.Schema({
  ownerId: { type: mongoose.Types.ObjectId, required: true, index: true },
  objectKey: { type: String, required: true, unique: true },
  mime: { type: String, required: true },
  hash: { type: String, required: true, unique: true, index: true },
  size: { type: Number, required: true },
  originalName: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("File", FileSchema);
