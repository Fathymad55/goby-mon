/* preload خاص بالقياس فقط: بيسمح للصفحة تسيب الملف على القرص من غير نافذة حفظ.
   التطبيق الحقيقي بيستخدم preload.js بتاعه (montageNative) — ده مسار قياس مش مسار شحن. */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('__amSave', (name, buf) => ipcRenderer.invoke('am-save', name, buf));
