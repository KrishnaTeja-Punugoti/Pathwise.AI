import { useEffect, useMemo, useState } from 'react';
import { Bot, CheckCircle2, FileText, HelpCircle, Paperclip, Search, Send, Sparkles } from 'lucide-react';
import {
  createAssessmentResult,
  getUserSubjects,
  getUserTopics,
} from '../../firebase/firestoreService';
import { listUserStudyMaterials } from '../../firebase/storageService';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../hooks/useTranslation';
import { apiFormRequest, apiRequest } from '../../services/apiClient';

export default function AiAssistantPage() {
  const { user } = useAuth();
  const { language, t } = useTranslation();

  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedTopic, setSelectedTopic] = useState('');
  const [selectedMaterialId, setSelectedMaterialId] = useState('');

  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      sourceType: 'system',
      text: 'Select a subject/topic to get AI explanations and exam prep, or select an uploaded PDF for document-grounded Q&A.',
    },
  ]);
  const [input, setInput] = useState('');
  const [chatFile, setChatFile] = useState(null);
  const [loadingChat, setLoadingChat] = useState(false);
  const [summary, setSummary] = useState('');
  const [questions, setQuestions] = useState([]);
  const [questionCount, setQuestionCount] = useState(5);
  const [practiceTopicQuery, setPracticeTopicQuery] = useState('');
  const [activePracticeTopic, setActivePracticeTopic] = useState('');
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [answers, setAnswers] = useState({});
  const [evaluation, setEvaluation] = useState(null);
  const [savedToAssessments, setSavedToAssessments] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    Promise.all([
      getUserSubjects(user.uid),
      getUserTopics(user.uid),
      listUserStudyMaterials(user.uid),
    ])
      .then(([subs, tops, mats]) => {
        setSubjects(subs);
        setTopics(tops);
        setMaterials(mats);
      })
      .catch(() => {});
  }, [user]);

  const filteredTopics = useMemo(() => {
    const subj = subjects.find((s) => s.name === selectedSubject);
    if (!subj) return topics;
    return topics.filter((top) => top.subjectId === subj.id);
  }, [subjects, topics, selectedSubject]);

  const selectedDoc = materials.find((m) => m.id === selectedMaterialId);

  async function sendPrompt(questionText, fileOverride = chatFile) {
    if (!questionText.trim() && !fileOverride) return;
    const promptText =
      questionText.trim() ||
      `Analyze this file (${fileOverride?.name}) and suggest key study points.`;
    const fileLabel = fileOverride ? `\n[Attached: ${fileOverride.name}]` : '';
    setError('');
    setLoadingChat(true);
    setMessages((prev) => [...prev, { role: 'user', text: `${promptText}${fileLabel}` }]);

    try {
      let res;
      if (fileOverride) {
        const formData = new FormData();
        formData.append('message', promptText);
        formData.append('language', language);
        formData.append('subjectName', selectedSubject || '');
        formData.append('topicName', selectedTopic || '');
        formData.append('file', fileOverride);
        res = await apiFormRequest('/ai/chat-with-file', formData);
        setChatFile(null);
      } else {
        res = await apiRequest('/ai/chat', {
          method: 'POST',
          body: JSON.stringify({
            message: promptText,
            language,
            subjectName: selectedSubject,
            topicName: selectedTopic,
            subjectTopics: filteredTopics.map((top) => top.name),
            documentName: selectedDoc?.name || '',
            documentExcerpt: selectedDoc?.extractedText || '',
          }),
        });
      }
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          sourceType: res.sourceType,
          text: res.reply,
        },
      ]);
    } catch (err) {
      setError(err.message || 'Chat request failed.');
    } finally {
      setLoadingChat(false);
    }
  }

  async function handleSendChat(e) {
    e.preventDefault();
    if ((!input.trim() && !chatFile) || loadingChat) return;
    const text = input.trim();
    const fileToSend = chatFile;
    setInput('');
    await sendPrompt(text, fileToSend);
  }

  async function handleExplainTopic() {
    const topicNames = filteredTopics.map((top) => top.name);
    if (!selectedTopic) {
      const subjectLabel = selectedSubject || 'my subjects';
      const topicsList =
        topicNames.length > 0
          ? `covering these topics: ${topicNames.join(', ')}`
          : 'covering all core topics in this subject';
      await sendPrompt(
        `Explain ${subjectLabel} (${topicsList}) clearly step-by-step with examples and key exam points.`
      );
      return;
    }
    await sendPrompt(
      `Explain "${selectedTopic}" clearly step-by-step with an example and key exam points.`
    );
  }

  async function handleSummarizeDoc() {
    if (!selectedDoc) return;
    setError('');
    try {
      const res = await apiRequest('/ai/summarize', {
        method: 'POST',
        body: JSON.stringify({
          documentName: selectedDoc.name,
          documentExcerpt: selectedDoc.extractedText || '',
          language,
        }),
      });
      setSummary(res.summary);
    } catch (err) {
      setError(err.message || 'Could not summarize document.');
    }
  }

  async function handleGeneratePractice(e) {
    if (e) e.preventDefault();
    setError('');
    setEvaluation(null);
    setSavedToAssessments(false);
    setAnswers({});
    setLoadingQuestions(true);
    const manualTopic = practiceTopicQuery.trim();
    const countMatch = manualTopic.match(/\b(\d{1,2})\b/);
    const requestedCount = countMatch
      ? Math.min(25, Math.max(1, Number(countMatch[1])))
      : Number(questionCount);
    if (countMatch) {
      setQuestionCount(requestedCount);
    }

    const resolvedTopic = manualTopic || selectedTopic || '';
    setActivePracticeTopic(
      manualTopic ||
        selectedTopic ||
        (selectedDoc ? selectedDoc.name : selectedSubject || 'Core Concepts')
    );

    try {
      const res = await apiRequest('/ai/questions', {
        method: 'POST',
        body: JSON.stringify({
          subjectName: selectedSubject || 'General',
          topicName: resolvedTopic,
          subjectTopics: manualTopic ? [] : filteredTopics.map((top) => top.name),
          documentName: selectedDoc?.name || '',
          documentExcerpt: selectedDoc?.extractedText || '',
          questionType: 'mixed',
          count: requestedCount,
          language,
        }),
      });
      setQuestions(res.questions || []);
    } catch (err) {
      setError(err.message || 'Could not generate practice questions.');
    } finally {
      setLoadingQuestions(false);
    }
  }

  async function handleEvaluate() {
    if (questions.length === 0) return;
    setError('');
    setSavedToAssessments(false);
    try {
      const res = await apiRequest('/ai/evaluate', {
        method: 'POST',
        body: JSON.stringify({ questions, answers }),
      });
      setEvaluation(res);

      if (user) {
        const subj = subjects.find((s) => s.name === selectedSubject);
        const top = filteredTopics.find((item) => item.name === selectedTopic);
        const missedNotes = (res.feedback || [])
          .filter((fb) => !fb.isCorrect)
          .map((fb) => {
            const q = questions.find((item) => item.id === fb.questionId);
            return q ? q.prompt.slice(0, 60) : fb.questionId;
          })
          .join(', ')
          .slice(0, 480);

        const questionDetails = questions.map((q) => {
          const fb = (res.feedback || []).find((item) => item.questionId === q.id);
          return {
            id: q.id,
            type: q.type,
            prompt: q.prompt,
            studentAnswer: (answers[q.id] || '').trim() || '(No answer)',
            correctAnswer: q.correctAnswer,
            isCorrect: Boolean(fb?.isCorrect),
            explanation: fb?.explanation || q.explanation || '',
          };
        });

        const titleLabel = activePracticeTopic || selectedSubject || 'Practice Quiz';
        await createAssessmentResult(user.uid, {
          assessmentTitle: `Exam Prep: ${titleLabel}`.slice(0, 190),
          subjectId: subj?.id || 'general',
          subjectName: selectedSubject || 'General',
          topicId: top?.id || '',
          topicName: activePracticeTopic || 'General',
          score: Number(res.score),
          maxScore: Number(res.maxScore),
          incorrectQuestionNotes: missedNotes,
          questionDetails,
        });
        setSavedToAssessments(true);
      }
    } catch (err) {
      setError(err.message || 'Could not evaluate answers.');
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-white">
          <Bot className="h-6 w-6 text-indigo-600" />
          {t('nav.assistant')}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Gemini-powered topic explanations, exam practice questions, answer evaluation, and PDF Q&A.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Context Selectors */}
      <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-medium">Subject</label>
          <select
            value={selectedSubject}
            onChange={(e) => {
              setSelectedSubject(e.target.value);
              setSelectedTopic('');
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">General Study</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">Topic</label>
          <select
            value={selectedTopic}
            onChange={(e) => setSelectedTopic(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">All Topics</option>
            {filteredTopics.map((top) => (
              <option key={top.id} value={top.name}>
                {top.name} ({top.knowledgeLevel})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">
            Uploaded PDF (Optional)
          </label>
          <div className="flex gap-2">
            <select
              value={selectedMaterialId}
              onChange={(e) => setSelectedMaterialId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">No PDF selected</option>
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            {selectedDoc && (
              <button
                type="button"
                onClick={handleSummarizeDoc}
                className="shrink-0 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white"
              >
                Summarize
              </button>
            )}
          </div>
        </div>
      </div>

      {summary && (
        <div className="whitespace-pre-line rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
          <div className="mb-1 flex items-center gap-1.5 font-semibold">
            <FileText className="h-4 w-4" /> PDF Summary
          </div>
          {summary}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Chatbot */}
        <div className="flex h-[480px] flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-semibold">AI Topic Explainer & Chat</h2>
            <button
              type="button"
              disabled={loadingChat}
              onClick={handleExplainTopic}
              className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-violet-500 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Explain Topic
            </button>
          </div>
          <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`rounded-xl p-3 text-xs whitespace-pre-line ${
                  msg.role === 'user'
                    ? 'ml-8 bg-indigo-600 text-white'
                    : 'mr-8 bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'
                }`}
              >
                {msg.text}
              </div>
            ))}
          </div>
          {chatFile && (
            <div className="mt-2 flex items-center justify-between rounded-lg bg-indigo-50 px-3 py-1.5 text-xs text-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-200">
              <span className="truncate">Attached: {chatFile.name}</span>
              <button
                type="button"
                onClick={() => setChatFile(null)}
                className="ml-2 font-semibold"
              >
                ×
              </button>
            </div>
          )}
          <form onSubmit={handleSendChat} className="mt-3 flex items-center gap-2">
            <label
              className="cursor-pointer rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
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
                      setError('Only PDF or image files (PNG, JPG, WEBP, GIF) are supported.');
                    } else if (f.size > 15 * 1024 * 1024) {
                      setError('Attached file must be 15 MB or smaller.');
                    } else {
                      setError('');
                      setChatFile(f);
                    }
                  }
                  e.target.value = '';
                }}
              />
            </label>
            <input
              type="text"
              placeholder="Ask about a topic, PDF, or attached image..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={loadingChat}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>

        {/* Practice Questions & Evaluation */}
        <div className="flex h-[520px] flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 font-semibold">
              <HelpCircle className="h-4 w-4 text-indigo-600" />
              Exam Prep & Evaluation
            </h2>
            <div className="flex items-center gap-2">
              <select
                aria-label="Number of questions"
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value={5}>5 Qs</option>
                <option value={10}>10 Qs</option>
                <option value={15}>15 Qs</option>
                <option value={20}>20 Qs</option>
                <option value={25}>25 Qs</option>
              </select>
              <button
                type="button"
                disabled={loadingQuestions}
                onClick={() => handleGeneratePractice()}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
              >
                {loadingQuestions ? 'Generating...' : 'Generate Exam Questions'}
              </button>
            </div>
          </div>

          <form onSubmit={handleGeneratePractice} className="mb-3 flex gap-2">
            <input
              type="text"
              placeholder="Search or enter any topic to prepare (e.g. Binary Trees, DBMS Normalization)..."
              value={practiceTopicQuery}
              onChange={(e) => setPracticeTopicQuery(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={loadingQuestions}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              title="Generate questions for this topic"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>

          <div className="flex-1 space-y-3 overflow-y-auto pr-1">
            {questions.length === 0 ? (
              <p className="py-16 text-center text-xs text-slate-400">
                Click "Generate Exam Questions" to practice from your selected subject, topic, or PDF.
              </p>
            ) : (
              questions.map((q) => {
                const fb = evaluation?.feedback?.find((f) => f.questionId === q.id);
                return (
                  <div
                    key={q.id}
                    className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800"
                  >
                    <p className="font-semibold">{q.prompt}</p>
                    {q.type === 'mcq' ? (
                      <div className="mt-2 space-y-1">
                        {q.options.map((opt) => (
                          <label key={opt} className="flex items-center gap-2">
                            <input
                              type="radio"
                              name={q.id}
                              value={opt}
                              checked={answers[q.id] === opt}
                              onChange={(e) =>
                                setAnswers((prev) => ({
                                  ...prev,
                                  [q.id]: e.target.value,
                                }))
                              }
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>
                    ) : (
                      <textarea
                        rows={2}
                        placeholder="Write your answer..."
                        value={answers[q.id] || ''}
                        onChange={(e) =>
                          setAnswers((prev) => ({
                            ...prev,
                            [q.id]: e.target.value,
                          }))
                        }
                        className="mt-2 w-full rounded border border-slate-300 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-950"
                      />
                    )}
                    {fb && (
                      <p
                        className={`mt-2 rounded px-2 py-1 ${
                          fb.isCorrect
                            ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                        }`}
                      >
                        <strong>{fb.isCorrect ? 'Correct:' : 'Review:'}</strong>{' '}
                        {fb.explanation}
                      </p>
                    )}
                  </div>
                );
              })
            )}

            {evaluation && (
              <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
                <p className="flex items-center gap-1 font-semibold">
                  <CheckCircle2 className="h-4 w-4" />
                  Score: {evaluation.score}/{evaluation.maxScore} ({evaluation.accuracy}%)
                </p>
                <p className="mt-1">{evaluation.recommendation}</p>
                {savedToAssessments && (
                  <p className="mt-1 font-medium text-emerald-700 dark:text-emerald-300">
                    Automatically saved to Assessments & StudyHeatmap.
                  </p>
                )}
              </div>
            )}
          </div>

          {questions.length > 0 && (
            <button
              type="button"
              onClick={handleEvaluate}
              className="mt-3 w-full rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Evaluate Answers
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
