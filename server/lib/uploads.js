import multer from "multer";
import path from "node:path";
import crypto from "node:crypto";
import { UPLOAD_DIR } from "../db.js";

const ALLOWED = {
  image: [".jpg", ".jpeg", ".png", ".webp", ".gif"],
  doc: [".pdf", ".jpg", ".jpeg", ".png", ".webp", ".doc", ".docx", ".xls", ".xlsx"],
};

const storage = multer.diskStorage({
  destination(req, file, cb) {
    // CMS content (gallery, sliders, videos, pages, settings…) is served to
    // the PUBLIC site → photos/ (docs/ is session-gated and would 401 for
    // visitors, showing broken images).
    const sub = req.uploadTarget === "cms"
      ? "photos"
      : file.fieldname === "photo" || file.fieldname === "image" || file.fieldname === "thumb" || file.fieldname === "logo"
        ? "photos"
        : file.fieldname === "file" && req.uploadTarget === "library"
          ? "library"
          : "docs";
    cb(null, path.join(UPLOAD_DIR, sub));
  },
  filename(req, file, cb) {
    const ext = path.extname(file.originalname || "").toLowerCase().slice(0, 10);
    const safe = crypto.randomBytes(8).toString("hex") + ext;
    cb(null, safe);
  },
});

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname || "").toLowerCase();
  const group = file.fieldname === "photo" || file.fieldname === "image" || file.fieldname === "thumb" || file.fieldname === "logo" ? "image" : "doc";
  if (!ALLOWED[group].includes(ext)) {
    return cb(new Error(`File type ${ext || "unknown"} is not allowed. Allowed: ${ALLOWED[group].join(", ")}`));
  }
  cb(null, true);
}

export const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 8 * 1024 * 1024, files: 6 },
});
/** multer error handler -> 400 json */
export function uploadMiddleware(fieldName, target) {
  return (req, res, next) => {
    if (target) req.uploadTarget = target;
    const mw = upload.array(fieldName, 6);
    mw(req, res, (err) => {
      if (err) return res.status(400).json({ error: err.message });
      next();
    });
  };
}

export function uploadedPath(file) {
  if (!file) return null;
  return `/uploads/${path.basename(path.dirname(file.path))}/${file.filename}`;
}
