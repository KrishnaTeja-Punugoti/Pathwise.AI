import { useEffect, useRef, useState } from 'react';
import { Bot, GripHorizontal, Paperclip, Send, Sparkles, Trash2, X } from 'lucide-react';
import {
  getUserAssessmentResults,
  getUserStudySessions,
  getUserSubjects,
  getUserTopics,
} from '../../firebase/firestoreService';
import { listUserStudyMaterials } from '../../firebase/storageService';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../hooks/useTranslation';
import { apiFormRequest, apiRequest } from '../../services/apiClient';
import ChittiFloatingBot from './ChittiFloatingBot';

const STORAGE_KEY = 'pathwise_minirobo_chat';

const INITIAL_MESSAGE = {
  role: 'assistant',
  text: "Hi! I'm Chitti. Ask me about any topic, upload a PDF/image, or ask me to summarize your PathWise performance!",
};

export default function FloatingAiChatbot() {
  const { user, profile } = useAuth();
  const { language } = useTranslation();
  const containerRef = useRef(null);
  const dragStateRef = useRef({
    dragging: false,
    moved: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(() => ({
    x: typeof window !== 'undefined' ? Math.max(16, window.innerWidth - 108) : 20,
    y: typeof window !== 'undefined' ? Math.max(16, window.innerHeight - 108) : 20,
  }));
  const [messages, setMessages] = useState(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage read errors
    }
    return [INITIAL_MESSAGE];
  });
  const [input, setInput] = useState('');
  const [attachedFile, setAttachedFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // Ignore storage write errors
    }
  }, [messages]);

  useEffect(() => {
    if (!open) return;
    function handlePointerDownOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('pointerdown', handlePointerDownOutside);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDownOutside);
    };
  }, [open]);

  useEffect(() => {
    function handlePointerMove(e) {
      const d = dragStateRef.current;
      if (!d.dragging) return;
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        d.moved = true;
      }
      const maxX = Math.max(16, window.innerWidth - 100);
      const maxY = Math.max(16, window.innerHeight - 100);
      setPosition({
        x: Math.min(maxX, Math.max(12, d.originX + dx)),
        y: Math.min(maxY, Math.max(12, d.originY + dy)),
      });
    }

    function handlePointerUp() {
      dragStateRef.current.dragging = false;
    }

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  function startDrag(e) {
    dragStateRef.current = {
      dragging: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      originX: position.x,
      originY: position.y,
    };
  }

  async function buildAppContext() {
    if (!user) return null;
    try {
      const [subjects, topics, studySessions, assessmentResults, materials] =
        await Promise.all([
          getUserSubjects(user.uid),
          getUserTopics(user.uid),
          getUserStudySessions(user.uid),
          getUserAssessmentResults(user.uid),
          listUserStudyMaterials(user.uid),
        ]);
      return {
        profile: profile
          ? {
              displayName: profile.displayName || '',
              educationLevel: profile.educationLevel || '',
              category: profile.category || '',
              dailyStudyHours: profile.dailyStudyHours ?? 2,
              learningGoals: profile.learningGoals || '',
            }
          : null,
        subjects: subjects.map((s) => ({
          name: s.name,
          category: s.category || 'Academic',
        })),
        topics: topics.map((t) => ({
          name: t.name,
          knowledgeLevel: t.knowledgeLevel || 'average',
        })),
        studySessions: studySessions.map((s) => ({
          date: s.date,
          startTime: s.startTime,
          endTime: s.endTime,
          subjectName: s.subjectName || '',
          topicName: s.topicName || '',
          status: s.status,
        })),
        assessmentResults: assessmentResults.map((r) => ({
          assessmentTitle: r.assessmentTitle,
          subjectName: r.subjectName || '',
          topicName: r.topicName || '',
          score: r.score,
          maxScore: r.maxScore,
          accuracy: r.accuracy,
          incorrectQuestionNotes: r.incorrectQuestionNotes || '',
        })),
        materials: materials.map((m) => ({
          name: m.name,
          subjectName: m.subjectName || '',
        })),
      };
    } catch {
      return null;
    }
  }

  async function sendQuestion(questionText, fileOverride = attachedFile) {
    if ((!questionText.trim() && !fileOverride) || loading) return;
    const promptText =
      questionText.trim() ||
      `Analyze this file (${fileOverride?.name}) and suggest key points.`;
    const fileLabel = fileOverride ? `\n[Attached: ${fileOverride.name}]` : '';
    setError('');
    setLoading(true);
    setMessages((prev) => [
      ...prev,
      { role: 'user', text: `${promptText}${fileLabel}` },
    ]);

    try {
      let res;
      if (fileOverride) {
        const formData = new FormData();
        formData.append('message', promptText);
        formData.append('language', language);
        formData.append('subjectName', 'General Assistant');
        formData.append('file', fileOverride);
        res = await apiFormRequest('/ai/chat-with-file', formData);
        setAttachedFile(null);
      } else {
        const appContext = await buildAppContext();
        res = await apiRequest('/ai/chat', {
          method: 'POST',
          body: JSON.stringify({
            message: promptText,
            language,
            subjectName: 'General Assistant',
            appContext,
          }),
        });
      }
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: res.reply || 'No response received.' },
      ]);
    } catch (err) {
      setError(err.message || 'Could not reach PathWise AI.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if ((!input.trim() && !attachedFile) || loading) return;
    const text = input.trim();
    const fileToSend = attachedFile;
    setInput('');
    await sendQuestion(text, fileToSend);
  }

  const openLeft =
    position.x > (typeof window !== 'undefined' ? window.innerWidth / 2 : 400);
  const openUp =
    position.y > (typeof window !== 'undefined' ? window.innerHeight / 2 : 300);

  return (
    <div
      ref={containerRef}
      style={{ left: `${position.x}px`, top: `${position.y}px` }}
      className="fixed z-50"
    >
      {open && (
        <div
          className={`absolute ${openUp ? 'bottom-24' : 'top-24'} ${
            openLeft ? 'right-0' : 'left-0'
          } flex h-[480px] w-[92vw] max-w-sm flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900`}
        >
          {/* Draggable Header */}
          <div
            onPointerDown={startDrag}
            className="flex cursor-move select-none items-center justify-between bg-indigo-600 px-4 py-3 text-white"
            title="Drag to move"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
                <Bot className="h-5 w-5" />
              </div>
              <div className="leading-tight">
                <p className="flex items-center gap-1 text-sm font-semibold">
                  Chitti AI
                  <GripHorizontal className="h-3.5 w-3.5 opacity-75" />
                </p>
                <p className="flex items-center gap-1 text-[10px] text-indigo-100">
                  <Sparkles className="h-3 w-3" /> PathWise Gemini Companion
                </p>
              </div>
            </div>
            <div
              className="flex items-center gap-1"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => {
                  setMessages([INITIAL_MESSAGE]);
                  sessionStorage.removeItem(STORAGE_KEY);
                  setError('');
                }}
                className="rounded-lg p-1.5 text-indigo-100 hover:bg-white/15"
                title="Clear chat"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-indigo-100 hover:bg-white/15"
                title="Close chatbot"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`rounded-xl px-3 py-2 text-xs whitespace-pre-line ${
                  msg.role === 'user'
                    ? 'ml-8 bg-indigo-600 text-white'
                    : 'mr-8 bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'
                }`}
              >
                {msg.text}
              </div>
            ))}
            {loading && (
              <div className="mr-8 rounded-xl bg-slate-100 px-3 py-2 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                Thinking...
              </div>
            )}
            {error && (
              <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                {error}
              </div>
            )}
          </div>

          {/* Quick prompts */}
          <div className="flex gap-1.5 overflow-x-auto border-t border-slate-100 px-3 py-2 dark:border-slate-800">
            {[
              'Summarize my performance',
              'What are my weak topics?',
              'Exam revision tips',
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={loading}
                onClick={() => sendQuestion(chip)}
                className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Attachment chip */}
          {attachedFile && (
            <div className="flex items-center justify-between border-t border-slate-100 bg-indigo-50/70 px-3 py-1.5 text-[11px] text-indigo-800 dark:border-slate-800 dark:bg-indigo-950/40 dark:text-indigo-200">
              <span className="truncate">Attached: {attachedFile.name}</span>
              <button
                type="button"
                onClick={() => setAttachedFile(null)}
                className="ml-2 text-indigo-600 hover:text-indigo-800 dark:text-indigo-300"
              >
                ×
              </button>
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-slate-200 p-3 dark:border-slate-800"
          >
            <label
              className="cursor-pointer rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              title="Attach PDF or Image"
            >
              <Paperclip className="h-4 w-4" />
              <input
                type="file"
                accept="application/pdf,image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    const allowed = new Set([
                      'application/pdf',
                      'image/png',
                      'image/jpeg',
                      'image/jpg',
                      'image/webp',
                      'image/gif',
                    ]);
                    if (!allowed.has((f.type || '').toLowerCase())) {
                      setMessages((prev) => [
                        ...prev,
                        { role: 'assistant', text: 'Only PDF or image files (PNG, JPG, WEBP, GIF) are supported.' },
                      ]);
                    } else if (f.size > 15 * 1024 * 1024) {
                      setMessages((prev) => [
                        ...prev,
                        { role: 'assistant', text: 'Attached file must be 15 MB or smaller.' },
                      ]);
                    } else {
                      setAttachedFile(f);
                    }
                  }
                  e.target.value = '';
                }}
              />
            </label>
            <input
              type="text"
              placeholder="Ask about your performance or any topic..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-3 py-2 text-white hover:bg-indigo-500 disabled:opacity-50"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      <ChittiFloatingBot
        isOpen={open}
        alignRight={openLeft}
        onPointerDown={startDrag}
        onClick={() => {
          if (!dragStateRef.current.moved) {
            setOpen((prev) => !prev);
          }
        }}
      />
    </div>
  );
}
