import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, ExternalLink, FileText, Maximize2, Trash2, Upload, X } from 'lucide-react';
import { getUserSubjects } from '../../firebase/firestoreService';
import {
  deleteStudyMaterial,
  getSignedMaterialUrl,
  listUserStudyMaterials,
  uploadStudyMaterialPdf,
} from '../../firebase/storageService';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../hooks/useTranslation';

export default function StudyMaterialsPage() {
  const { user } = useAuth();
  const { t } = useTranslation();

  const [subjects, setSubjects] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [subjectId, setSubjectId] = useState('general');
  const [filterSubject, setFilterSubject] = useState('all');
  const [extractedText, setExtractedText] = useState('');
  const [uploadProgress, setUploadProgress] = useState(null);
  const [viewerDoc, setViewerDoc] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadAll = useCallback(async () => {
    if (!user) return;
    try {
      const [subs, mats] = await Promise.all([
        getUserSubjects(user.uid),
        listUserStudyMaterials(user.uid),
      ]);
      setSubjects(subs);
      setMaterials(mats);
    } catch (err) {
      setError(err.message || 'Failed to load study materials.');
    }
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!viewerDoc) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape') setViewerDoc(null);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewerDoc]);

  async function openViewer(docItem) {
    setError('');
    try {
      const signedUrl = await getSignedMaterialUrl(
        docItem.cloudinaryPublicId,
        docItem.secureUrl
      );
      setViewerDoc({ ...docItem, secureUrl: signedUrl });
    } catch (err) {
      setError(err.message || 'Could not generate secure document link.');
    }
  }

  async function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setError('');
    setNotice('');

    const subj = subjects.find((s) => s.id === subjectId);
    const resolvedSubjectName = subj?.name || 'General';
    try {
      setUploadProgress(0);
      const uploaded = await uploadStudyMaterialPdf(
        user.uid,
        file,
        {
          subjectId,
          subjectName: resolvedSubjectName,
          extractedText: extractedText.trim(),
        },
        setUploadProgress
      );
      setUploadProgress(null);
      setExtractedText('');
      e.target.value = '';
      setMaterials((prev) => [uploaded, ...prev.filter((m) => m.id !== uploaded.id)]);
      setNotice(`Uploaded "${file.name}" under ${resolvedSubjectName}.`);
      await loadAll();
    } catch (err) {
      setUploadProgress(null);
      e.target.value = '';
      setError(err.message || 'PDF upload failed.');
    }
  }

  const subjectOptions = useMemo(() => {
    const names = new Set(['General']);
    subjects.forEach((s) => {
      if (s.name) names.add(s.name);
    });
    materials.forEach((m) => {
      if (m.subjectName) names.add(m.subjectName);
    });
    return Array.from(names);
  }, [subjects, materials]);

  const groupedMaterials = useMemo(() => {
    const groups = {};
    materials.forEach((m) => {
      const label = m.subjectName || 'General';
      if (filterSubject !== 'all' && label !== filterSubject) return;
      if (!groups[label]) groups[label] = [];
      groups[label].push(m);
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [materials, filterSubject]);

  async function openViewer(docItem) {
    setError('');
    try {
      const signedUrl = await getSignedMaterialUrl(
        docItem.cloudinaryPublicId,
        docItem.secureUrl
      );
      setViewerDoc({ ...docItem, secureUrl: signedUrl });
    } catch (err) {
      setError(err.message || 'Could not generate secure document link.');
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          {t('nav.materials')}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Upload PDF study notes (max 10 MB) and click any document to view full screen.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
          {notice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-semibold">Upload PDF Material</h2>
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="general">General Study Material</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <textarea
            rows={4}
            placeholder="Optional: Paste key notes/text from this PDF so the AI Assistant can answer questions strictly from your material..."
            value={extractedText}
            onChange={(e) => setExtractedText(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />

          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 p-6 text-center hover:border-indigo-400 dark:border-slate-700">
            <Upload className="h-6 w-6 text-indigo-600" />
            <span className="text-sm font-medium">
              Select PDF to upload (max 10 MB)
            </span>
            <input
              type="file"
              accept="application/pdf"
              onChange={handleFileSelect}
              className="hidden"
            />
          </label>

          {uploadProgress !== null && (
            <p className="text-xs font-medium text-indigo-600">
              Uploading: {uploadProgress}%
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Uploaded Documents ({materials.length})</h2>
            <select
              aria-label="Filter documents by subject"
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="all">All Subjects</option>
              {subjectOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          {groupedMaterials.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              {materials.length === 0
                ? 'No PDF study materials uploaded yet.'
                : `No PDFs uploaded under "${filterSubject}".`}
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {groupedMaterials.map(([subjLabel, docs]) => (
                <div key={subjLabel} className="space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-1 dark:border-slate-800">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                      <BookOpen className="h-3.5 w-3.5" />
                      {subjLabel}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {docs.length} {docs.length === 1 ? 'file' : 'files'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {docs.map((m) => (
                      <div
                        key={m.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => openViewer(m)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openViewer(m);
                          }
                        }}
                        className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 hover:border-indigo-300 hover:bg-indigo-50/40 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-indigo-700"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <FileText className="h-4 w-4 shrink-0 text-indigo-600" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{m.name}</p>
                            <p className="text-xs text-slate-500">
                              {m.subjectName || 'General'} •{' '}
                              {Math.max(1, Math.round((m.sizeBytes || 0) / 1024))} KB
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openViewer(m);
                            }}
                            className="rounded-lg p-1.5 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/60"
                            title="View full screen"
                          >
                            <Maximize2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={async (e) => {
                              e.stopPropagation();
                              setError('');
                              setNotice('');
                              try {
                                const delRes = await deleteStudyMaterial(
                                  m.id,
                                  m.cloudinaryPublicId
                                );
                                if (viewerDoc?.id === m.id) setViewerDoc(null);
                                if (delRes?.warning) {
                                  setError(delRes.warning);
                                } else {
                                  setNotice(`Deleted "${m.name}".`);
                                }
                                await loadAll();
                              } catch (err) {
                                setError(err.message || 'Could not delete document.');
                              }
                            }}
                            className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                            title="Remove record"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Full-Screen PDF Viewer Modal */}
      {viewerDoc && (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-950/95">
          <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-2">
              <FileText className="h-4 w-4 shrink-0 text-indigo-400" />
              <span className="truncate text-sm font-semibold">{viewerDoc.name}</span>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={viewerDoc.secureUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open Tab
              </a>
              <button
                type="button"
                onClick={() => setViewerDoc(null)}
                className="rounded-lg bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
                aria-label="Close full-screen PDF viewer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
          <iframe
            src={viewerDoc.secureUrl}
            title={viewerDoc.name}
            className="h-full w-full flex-1 bg-white"
          />
        </div>
      )}
    </div>
  );
}
