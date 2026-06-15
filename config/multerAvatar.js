const multer = require('multer');
const path = require('path');
const fs = require('fs');

// ضمان وجود مجلد الرفع للصور الشخصية
const uploadDir = path.join(__dirname, '../uploads/avatars');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // اسم الملف يكون user-[id].[ext]
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueName = `user-${req.user.id}${ext}`;
    cb(null, uniqueName);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|webp/;
  const isValid = allowedTypes.test(path.extname(file.originalname).toLowerCase()) &&
                  allowedTypes.test(file.mimetype);
  if (isValid) {
    cb(null, true);
  } else {
    cb(new Error('نوع الملف غير مسموح به. يُسمح فقط بـ jpg, jpeg, png, webp'), false);
  }
};

const uploadAvatar = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB حد أقصى
});

module.exports = uploadAvatar;
