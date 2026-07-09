/**
 * Database Layer - IndexedDB via localforage
 * Handles all lecture data persistence locally in the browser.
 */
import localforage from 'localforage';

// Configure localforage instance
const lectureDB = localforage.createInstance({
  name: 'ai-note-taker',
  storeName: 'lectures',
  description: 'Stores lecture recordings, transcripts, and AI-generated notes'
});

/**
 * Generate a unique ID for new lectures
 */
export function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

/**
 * Create a new lecture entry
 */
export async function createLecture(data) {
  const lecture = {
    id: generateId(),
    title: data.title || `Lecture - ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    duration: data.duration || 0,
    status: 'recording', // recording, transcribing, processing, completed
    transcript: '',
    transcriptChunks: [], // Array of { text, timestamp }
    audioBlob: null,
    notes: null,        // AI generated notes object
    summary: null,
    flashcards: null,
    quiz: null,
    mindmap: null,
    chatHistory: [],
    tags: [],
    platform: data.platform || 'unknown', // google-meet, zoom, teams
  };

  await lectureDB.setItem(lecture.id, lecture);
  return lecture;
}

/**
 * Get a lecture by ID
 */
export async function getLecture(id) {
  return await lectureDB.getItem(id);
}

/**
 * Update a lecture
 */
export async function updateLecture(id, updates) {
  const lecture = await lectureDB.getItem(id);
  if (!lecture) throw new Error('Lecture not found');

  const updated = {
    ...lecture,
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  await lectureDB.setItem(id, updated);
  return updated;
}

/**
 * Delete a lecture
 */
export async function deleteLecture(id) {
  await lectureDB.removeItem(id);
}

/**
 * Get all lectures sorted by creation date (newest first)
 */
export async function getAllLectures() {
  const lectures = [];
  await lectureDB.iterate((value) => {
    lectures.push(value);
  });
  return lectures.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

/**
 * Search lectures by title or transcript content
 */
export async function searchLectures(query) {
  const all = await getAllLectures();
  const lower = query.toLowerCase();
  return all.filter(l =>
    l.title.toLowerCase().includes(lower) ||
    (l.transcript && l.transcript.toLowerCase().includes(lower))
  );
}
