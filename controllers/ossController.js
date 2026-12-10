const crypto = require("crypto");
const ossConfig = require("../config/oss");

function base64(str) {
  return Buffer.from(str).toString("base64");
}

function hmacSha1Base64(key, msg) {
  return crypto.createHmac("sha1", key).update(msg).digest("base64");
}

exports.getUploadPolicy = (req, res) => {
  const type = (req.query.type || "").toLowerCase();

  if (!["pdf", "image"].includes(type)) {
    return res.status(400).json({ message: "type must be pdf or image" });
  }

  const dir = `uploads/${new Date().toISOString().slice(0, 10)}/`;

  const host = `https://${ossConfig.bucket}.${ossConfig.region}.aliyuncs.com`;

  const expireSeconds = 60;
  const expiration = new Date(Date.now() + expireSeconds * 1000).toISOString();

  const maxSize = 100 * 1024 * 1024;
  const contentTypePrefix = type === "pdf" ? "application/pdf" : "image/";

  const policyObj = {
    expiration,
    conditions: [
      ["starts-with", "$key", dir],
      ["content-length-range", 1, maxSize],
      ["starts-with", "$Content-Type", contentTypePrefix]
    ]
  };

  const policy = base64(JSON.stringify(policyObj));
  const signature = hmacSha1Base64(ossConfig.accessKeySecret, policy);

  res.json({
    accessid: ossConfig.accessKeyId,
    policy,
    signature,
    dir,
    host,
    expire: Math.floor(Date.now() / 1000) + expireSeconds
  });
};
