import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase';

/**
 * Ensure a users/{uid} document exists with default student role.
 */
export async function ensureUserDocument(firebaseUser, overrideDisplayName = '') {
  const ref = doc(db, 'users', firebaseUser.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    return { id: snap.id, ...snap.data() };
  }

  const newProfile = {
    uid: firebaseUser.uid,
    email: firebaseUser.email || '',
    displayName:
      overrideDisplayName ||
      firebaseUser.displayName ||
      firebaseUser.email?.split('@')[0] ||
      'Student',
    role: 'student',
    educationLevel: 'college',
    institution: '',
    category: 'General',
    dailyStudyHours: 2,
    preferredLanguage: localStorage.getItem('pathwise_language') || 'en',
    learningGoals: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(ref, newProfile);
  return { id: firebaseUser.uid, ...newProfile };
}

export async function getUserProfile(uid) {
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function getStudentProfile(uid) {
  return getUserProfile(uid);
}

export async function updateUserProfile(uid, updates) {
  const ref = doc(db, 'users', uid);
  const safeUpdates = { ...updates };
  delete safeUpdates.role;
  delete safeUpdates.uid;
  delete safeUpdates.createdAt;
  await updateDoc(ref, {
    ...safeUpdates,
    updatedAt: serverTimestamp(),
  });
}

async function getUserCollectionDocs(collectionName, uid) {
  const q = query(collection(db, collectionName), where('userId', '==', uid));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function createSubject(uid, subject) {
  const ref = await addDoc(collection(db, 'subjects'), {
    userId: uid,
    name: subject.name,
    category: subject.category || 'Academic',
    description: subject.description || '',
    isGlobal: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getUserSubjects(uid) {
  return getUserCollectionDocs('subjects', uid);
}

export async function deleteSubject(subjectId) {
  await deleteDoc(doc(db, 'subjects', subjectId));
}

export async function createTopic(uid, topic) {
  const ref = await addDoc(collection(db, 'topics'), {
    userId: uid,
    subjectId: topic.subjectId,
    name: topic.name,
    difficulty: topic.difficulty || 'intermediate',
    knowledgeLevel: topic.knowledgeLevel || 'average',
    isGlobal: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getUserTopics(uid) {
  return getUserCollectionDocs('topics', uid);
}

export async function deleteTopic(topicId) {
  await deleteDoc(doc(db, 'topics', topicId));
}

export async function createAssessment(uid, assessment) {
  const ref = await addDoc(collection(db, 'assessments'), {
    userId: uid,
    subjectId: assessment.subjectId,
    title: assessment.title,
    score: Number(assessment.score),
    maxScore: Number(assessment.maxScore),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getUserAssessments(uid) {
  return getUserCollectionDocs('assessments', uid);
}

export async function createStudyPlan(uid, plan) {
  const ref = await addDoc(collection(db, 'studyPlans'), {
    userId: uid,
    subjectId: plan.subjectId,
    title: plan.title,
    status: plan.status || 'active',
    description: plan.description || '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getUserStudyPlans(uid) {
  return getUserCollectionDocs('studyPlans', uid);
}

export async function updateStudyPlanStatus(planId, status) {
  await updateDoc(doc(db, 'studyPlans', planId), {
    status,
    updatedAt: serverTimestamp(),
  });
}

export async function upsertLearningProgress(uid, progress) {
  const progressId = `${uid}_${progress.subjectId}`;
  const ref = doc(db, 'learningProgress', progressId);
  const existing = await getDoc(ref);
  const payload = {
    userId: uid,
    subjectId: progress.subjectId,
    percentComplete: Number(progress.percentComplete || 0),
    updatedAt: serverTimestamp(),
  };
  if (!existing.exists()) {
    payload.createdAt = serverTimestamp();
  }
  await setDoc(ref, payload, { merge: true });
  return progressId;
}

export async function getUserLearningProgress(uid) {
  return getUserCollectionDocs('learningProgress', uid);
}

// ===============================================================
// StudySync: study_plans and study_sessions helpers
// ===============================================================

export async function createStudyPlanRecord(uid, plan) {
  const ref = await addDoc(collection(db, 'study_plans'), {
    userId: uid,
    title: plan.title,
    mode: plan.mode || 'manual',
    examDate: plan.examDate || '',
    dailyHours: Number(plan.dailyHours || 2),
    status: plan.status || 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getUserStudyPlanRecords(uid) {
  return getUserCollectionDocs('study_plans', uid);
}

export async function createStudySession(uid, session) {
  const ref = await addDoc(collection(db, 'study_sessions'), {
    userId: uid,
    planId: session.planId || '',
    subjectId: session.subjectId,
    subjectName: session.subjectName || '',
    topicId: session.topicId || '',
    topicName: session.topicName || '',
    date: session.date,
    startTime: session.startTime,
    endTime: session.endTime,
    priority: session.priority || 'medium',
    status: session.status || 'pending',
    source: session.source || 'manual',
    notes: session.notes || '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getUserStudySessions(uid) {
  return getUserCollectionDocs('study_sessions', uid);
}

export async function updateStudySession(sessionId, updates) {
  const safe = { ...updates };
  delete safe.userId;
  delete safe.createdAt;
  await updateDoc(doc(db, 'study_sessions', sessionId), {
    ...safe,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteStudySession(sessionId) {
  await deleteDoc(doc(db, 'study_sessions', sessionId));
}

// ===============================================================
// StudyHeatmap: assessment_results helpers
// ===============================================================

export async function createAssessmentResult(uid, result) {
  const score = Number(result.score);
  const maxScore = Number(result.maxScore);
  const accuracy = maxScore > 0 ? Math.round((score / maxScore) * 1000) / 10 : 0;
  const payload = {
    userId: uid,
    assessmentId: result.assessmentId || '',
    assessmentTitle: result.assessmentTitle,
    subjectId: result.subjectId,
    subjectName: result.subjectName || '',
    topicId: result.topicId || '',
    topicName: result.topicName || '',
    score,
    maxScore,
    accuracy,
    incorrectQuestionNotes: result.incorrectQuestionNotes || '',
    createdAt: serverTimestamp(),
  };
  if (Array.isArray(result.questionDetails) && result.questionDetails.length > 0) {
    payload.questionDetails = result.questionDetails.slice(0, 25);
  }
  const ref = await addDoc(collection(db, 'assessment_results'), payload);
  return ref.id;
}

export async function getUserAssessmentResults(uid) {
  return getUserCollectionDocs('assessment_results', uid);
}

export async function deleteAssessmentResult(resultId) {
  await deleteDoc(doc(db, 'assessment_results', resultId));
}

// ===============================================================
// SkillForge: skill_progress helpers
// ===============================================================

export async function upsertSkillProgress(uid, skill, hasExisting = false) {
  const progressId = `${uid}_${skill.skillId}`;
  const ref = doc(db, 'skill_progress', progressId);
  const totalSteps = Math.max(1, Number(skill.totalSteps || 4));
  const completedSteps = Math.min(
    totalSteps,
    Math.max(0, Number(skill.completedSteps || 0))
  );
  const percentComplete = Math.round((completedSteps / totalSteps) * 100);
  const payload = {
    userId: uid,
    skillId: skill.skillId,
    skillName: skill.skillName,
    category: skill.category,
    level: skill.level || 'beginner',
    completedSteps,
    totalSteps,
    percentComplete,
    status: completedSteps >= totalSteps ? 'completed' : 'in_progress',
    updatedAt: serverTimestamp(),
  };
  if (!hasExisting) {
    payload.createdAt = serverTimestamp();
  }
  await setDoc(ref, payload, { merge: true });
  return progressId;
}

export async function getUserSkillProgress(uid) {
  return getUserCollectionDocs('skill_progress', uid);
}

// ===============================================================
// Notifications helpers
// ===============================================================

export async function createNotification(uid, notification) {
  const payload = {
    userId: uid,
    title: notification.title,
    message: notification.message,
    type: notification.type || 'reminder',
    read: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (notification.subjectName) payload.subjectName = notification.subjectName;
  if (notification.topicName) payload.topicName = notification.topicName;
  if (notification.scheduledDate) payload.scheduledDate = notification.scheduledDate;
  if (notification.scheduledTime) payload.scheduledTime = notification.scheduledTime;
  if (typeof notification.sendEmail === 'boolean') {
    payload.sendEmail = notification.sendEmail;
  }
  if (notification.emailStatus) payload.emailStatus = notification.emailStatus;

  const ref = await addDoc(collection(db, 'notifications'), payload);
  return ref.id;
}

export async function getUserNotifications(uid) {
  return getUserCollectionDocs('notifications', uid);
}

export async function markNotificationRead(notificationId) {
  await updateDoc(doc(db, 'notifications', notificationId), {
    read: true,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteNotification(notificationId) {
  await deleteDoc(doc(db, 'notifications', notificationId));
}

const STUDENT_OWNED_COLLECTIONS = [
  'subjects',
  'study_sessions',
  'study_plans',
  'assessment_results',
  'uploaded_materials',
  'notifications',
  'skill_progress',
];

/**
 * Export all Firestore records belonging to the authenticated student.
 */
export async function exportStudentData(uid) {
  const profile = await getUserProfile(uid);
  const collectionsData = {};
  for (const colName of STUDENT_OWNED_COLLECTIONS) {
    collectionsData[colName] = await getUserCollectionDocs(colName, uid);
  }
  return {
    exportedAt: new Date().toISOString(),
    uid,
    profile,
    ...collectionsData,
  };
}

/**
 * Delete all Firestore records owned by the authenticated student, reporting any partial failures.
 */
export async function deleteAllStudentData(uid) {
  let deletedCount = 0;
  const failedCollections = [];

  for (const colName of STUDENT_OWNED_COLLECTIONS) {
    try {
      const docs = await getUserCollectionDocs(colName, uid);
      for (const item of docs) {
        await deleteDoc(doc(db, colName, item.id));
        deletedCount += 1;
      }
    } catch {
      failedCollections.push(colName);
    }
  }

  try {
    await deleteDoc(doc(db, 'users', uid));
    deletedCount += 1;
  } catch {
    failedCollections.push('users');
  }

  return { deletedCount, failedCollections };
}
