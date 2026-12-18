import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  createSubject,
  createTopic,
  deleteSubject,
  deleteTopic,
  getUserSubjects,
  getUserTopics,
} from '../../firebase/firestoreService';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../hooks/useTranslation';

export default function SubjectsPage() {
  const { user } = useAuth();
  const { t } = useTranslation();

  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Academic');
  const [description, setDescription] = useState('');

  const [topicSubjectId, setTopicSubjectId] = useState('');
  const [topicName, setTopicName] = useState('');
  const [difficulty, setDifficulty] = useState('intermediate');
  const [knowledgeLevel, setKnowledgeLevel] = useState('average');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [subs, tops] = await Promise.all([
        getUserSubjects(user.uid),
        getUserTopics(user.uid),
      ]);
      setSubjects(subs);
      setTopics(tops);
      if (subs.length > 0 && !topicSubjectId) {
        setTopicSubjectId(subs[0].id);
      }
    } catch (err) {
      setError(err.message || 'Failed to load subjects.');
    }
  }, [user, topicSubjectId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleAddSubject(e) {
    e.preventDefault();
    if (!user || !name.trim()) return;
    setError('');
    try {
      const newId = await createSubject(user.uid, {
        name: name.trim(),
        category: category.trim(),
        description: description.trim(),
      });
      setName('');
      setDescription('');
      setTopicSubjectId(newId);
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to add subject.');
    }
  }

  async function handleAddTopic(e) {
    e.preventDefault();
    if (!user || !topicSubjectId || !topicName.trim()) return;
    setError('');
    try {
      await createTopic(user.uid, {
        subjectId: topicSubjectId,
        name: topicName.trim(),
        difficulty,
        knowledgeLevel,
      });
      setTopicName('');
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to add topic.');
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          {t('nav.subjects')}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Add any academic, technical, or competitive exam subjects and topics.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleAddSubject}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="font-semibold">Add Subject</h2>
          <input
            type="text"
            required
            placeholder="Subject name (e.g. Data Structures, Organic Chemistry)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="text"
            placeholder="Category (Academic, Programming, Competitive Exam)"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="text"
            placeholder="Short description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            Add Subject
          </button>
        </form>

        <form
          onSubmit={handleAddTopic}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="font-semibold">Add Topic</h2>
          <select
            required
            value={topicSubjectId}
            onChange={(e) => setTopicSubjectId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">Select a subject...</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            placeholder="Topic name (e.g. Dynamic Programming, Thermodynamics)"
            value={topicName}
            onChange={(e) => setTopicName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
            <select
              value={knowledgeLevel}
              onChange={(e) => setKnowledgeLevel(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="weak">Weak</option>
              <option value="average">Average</option>
              <option value="strong">Strong</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={subjects.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Add Topic
          </button>
        </form>
      </div>

      <div className="space-y-4">
        {subjects.map((subject) => {
          const subjectTopics = topics.filter(
            (top) => top.subjectId === subject.id
          );
          return (
            <div
              key={subject.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    {subject.category || 'Academic'}
                  </span>
                  <h3 className="mt-2 text-lg font-semibold">{subject.name}</h3>
                  {subject.description && (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      {subject.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteSubject(subject.id);
                    await loadData();
                  }}
                  className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                  aria-label={`Delete ${subject.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {subjectTopics.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {subjectTopics.map((topic) => (
                    <span
                      key={topic.id}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                    >
                      <strong>{topic.name}</strong>
                      <span className="text-slate-400">
                        ({topic.knowledgeLevel})
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteTopic(topic.id);
                          await loadData();
                        }}
                        className="text-rose-500 hover:text-rose-700"
                        aria-label={`Delete ${topic.name}`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
