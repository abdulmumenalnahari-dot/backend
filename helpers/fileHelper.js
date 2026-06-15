const fs = require('fs');
const path = require('path');

/**
 * يقرأ ملف JSON ويعيد البيانات كـ Array أو Object
 * @param {string} fileName - اسم الملف بدون مسار (مثال: 'users.json')
 * @returns {Array|Object}
 */
const readData = (fileName) => {
  const filePath = path.join(__dirname, '../data', fileName);
  const rawData = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(rawData);
};

/**
 * يكتب البيانات على ملف JSON ويحفظها
 * @param {string} fileName - اسم الملف بدون مسار (مثال: 'users.json')
 * @param {Array|Object} data - البيانات المراد حفظها
 */
const writeData = (fileName, data) => {
  const filePath = path.join(__dirname, '../data', fileName);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
};

module.exports = { readData, writeData };
