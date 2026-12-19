import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { apiRequest } from '../services/apiClient';
import { db } from './firebase';

const MAX_PDF_SIZE_BYTES = 10 * 1024 * 1024;
const CHUNK_SIZE_BYTES = 6 * 1024 * 1024;
const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;

function sendChunk(uploadUrl, file, start, end, uniqueUploadId, signData) {
  const chunk = file.slice(start, end);
  const formData = new FormData();
  formData.append('file', chunk, file.name);
  formData.append('api_key', signData.apiKey);
  formData.append('timestamp', String(signData.timestamp));
  formData.append('signature', signData.signature);
  formData.append('folder', signData.folder);
  formData.append('type', signData.type || 'private');

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', uploadUrl, true);
    xhr.setRequestHeader('X-Unique-Upload-Id', uniqueUploadId);
    xhr.setRequestHeader(
      'Content-Range',
      `bytes ${start}-${end - 1}/${file.size}`
    );

    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(data);
        } else {
          reject(
            new Error(data.error?.message || 'Cloudinary PDF upload failed.')
          );
        }
      } catch {
        reject(new Error('Invalid response from Cloudinary.'));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading PDF to Cloudinary.'));
    };

    xhr.send(formData);
  });
}

/**
 * Upload a PDF study material to Cloudinary (with chunking for larger files)
 * and save its metadata in Firestore `uploaded_materials`.
 */
export async function uploadStudyMaterialPdf(
  uid,
  file,
  { subjectId = 'general', subjectName = '', extractedText = '' } = {},
  onProgress
) {
  if (!file) {
    throw new Error('No file selected.');
  }
  if (file.type !== 'application/pdf') {
    throw new Error('Only PDF files are allowed.');
  }
  if (file.size > MAX_PDF_SIZE_BYTES) {
    throw new Error('PDF file must be 10 MB or smaller.');
  }
  if (!CLOUDINARY_CLOUD_NAME) {
    throw new Error('Cloudinary configuration is missing.');
  }

  const signData = await apiRequest('/materials/sign-upload', {
    method: 'POST',
    body: JSON.stringify({ subjectId, fileSizeBytes: file.size }),
  });

  const cloudName = signData.cloudName || CLOUDINARY_CLOUD_NAME;
  const uploadUrl = `https://api.cloudinary.com/v1_1/${cloudName}/raw/upload`;
  let data = {};

  if (file.size <= CHUNK_SIZE_BYTES) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('api_key', signData.apiKey);
    formData.append('timestamp', String(signData.timestamp));
    formData.append('signature', signData.signature);
    formData.append('folder', signData.folder);
    formData.append('type', signData.type || 'private');

    data = await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', uploadUrl, true);

      xhr.upload.onprogress = (event) => {
        if (onProgress && event.lengthComputable && event.total > 0) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300 && parsed.public_id) {
            resolve(parsed);
          } else {
            reject(
              new Error(parsed.error?.message || 'Cloudinary PDF upload failed.')
            );
          }
        } catch {
          reject(new Error('Invalid response from Cloudinary.'));
        }
      };

      xhr.onerror = () => {
        reject(new Error('Network error while uploading PDF to Cloudinary.'));
      };

      xhr.send(formData);
    });
  } else {
    const uniqueUploadId = `pw_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let start = 0;
    while (start < file.size) {
      const end = Math.min(start + CHUNK_SIZE_BYTES, file.size);
      data = await sendChunk(uploadUrl, file, start, end, uniqueUploadId, signData);
      if (onProgress) {
        onProgress(Math.round((end / file.size) * 100));
      }
      start = end;
    }
  }

  if (!data.public_id) {
    throw new Error('Cloudinary did not return an asset ID.');
  }

  // Store unsigned private reference URL so no static signed CDN URL is persisted in Firestore
  const privateRefUrl = `https://res.cloudinary.com/${cloudName}/raw/private/${data.public_id}`;

  const docRef = await addDoc(collection(db, 'uploaded_materials'), {
    userId: uid,
    subjectId,
    subjectName,
    name: file.name,
    cloudinaryPublicId: data.public_id,
    secureUrl: privateRefUrl,
    fileType: 'application/pdf',
    sizeBytes: file.size,
    extractedText: (extractedText || '').slice(0, 15000),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return {
    id: docRef.id,
    subjectId,
    subjectName,
    name: file.name,
    cloudinaryPublicId: data.public_id,
    secureUrl: privateRefUrl,
    sizeBytes: file.size,
    extractedText,
  };
}

/**
 * Request a short-lived signed delivery URL from FastAPI after verifying ownership.
 */
export async function getSignedMaterialUrl(cloudinaryPublicId, fallbackUrl = '') {
  if (!cloudinaryPublicId) return fallbackUrl;
  const res = await apiRequest('/materials/signed-url', {
    method: 'POST',
    body: JSON.stringify({ publicId: cloudinaryPublicId, expiresInSeconds: 300 }),
  });
  return res.signedUrl || fallbackUrl;
}

/**
 * List all uploaded study materials for a student from Firestore `uploaded_materials`.
 */
export async function listUserStudyMaterials(uid) {
  const q = query(
    collection(db, 'uploaded_materials'),
    where('userId', '==', uid)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Delete a study material from Cloudinary and remove its Firestore record.
 * Rejects immediately on 401/403 ownership failures; surfaces a warning on 502/503 server config issues.
 */
export async function deleteStudyMaterial(materialId, cloudinaryPublicId = '') {
  let cloudinaryDeleted = true;
  let warning = '';

  if (cloudinaryPublicId) {
    try {
      await apiRequest('/materials/delete', {
        method: 'POST',
        body: JSON.stringify({ publicId: cloudinaryPublicId }),
      });
    } catch (err) {
      const msg = err?.message || 'Cloudinary delete failed.';
      if (msg.includes('401') || msg.includes('403') || msg.toLowerCase().includes('own uploaded files')) {
        throw err;
      }
      cloudinaryDeleted = false;
      warning = `Removed from your list, but Cloudinary file cleanup failed: ${msg}`;
    }
  }

  await deleteDoc(doc(db, 'uploaded_materials', materialId));
  return { cloudinaryDeleted, warning };
}
