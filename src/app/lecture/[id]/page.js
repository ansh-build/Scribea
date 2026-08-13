'use client';

import { useState, useEffect, useRef, use } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { getLecture, updateLecture } from '@/lib/db';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  FileText, BookOpen, GraduationCap, BrainCircuit,
  MessageSquare, Map, Download, Loader2, RefreshCw,
  ChevronLeft, Clock, Calendar, Edit3, Check, X,
  Lightbulb, Target, ListChecks, Quote, Zap,
  HelpCircle, CheckCircle2, XCircle, Send,
  ChevronRight, RotateCcw, Copy, AlertCircle, BarChart2,
  ThumbsUp, Smile, AlertTriangle, Printer, BookMarked,
  Brain, Star, Hash
} from 'lucide-react';

// ——————————————————————————————————————————————
// Helper: compute speaker insights from transcript
// ——————————————————————————————————————————————
function computeSpeakerInsights(transcript, durationSec) {
  if (!transcript || !durationSec || durationSec === 0) {
    return { wpm: 0, fillerPerMin: '0.0', fillerWords: [], tips: [] };
  }

  const words = transcript.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const durationMin = durationSec / 60;
  const wpm = Math.round(wordCount / durationMin);

  // Count filler words
  const fillerPatterns = [
    'um', 'uh', 'umm', 'uhh', 'like', 'you know', 'actually',
    'basically', 'literally', 'so', 'right', 'okay', 'ok',
    'hmm', 'hmmm', 'well', 'i mean',
  ];
  let fillerCount = 0;
  const lowerTranscript = transcript.toLowerCase();
  const foundFillers = {};
  fillerPatterns.forEach(filler => {
    const regex = new RegExp(`\\b${filler}\\b`, 'gi');
    const matches = lowerTranscript.match(regex);
    if (matches) {
      fillerCount += matches.length;
      foundFillers[filler] = matches.length;
    }
  });

  const fillerPerMin = durationMin > 0 ? (fillerCount / durationMin).toFixed(1) : '0.0';

  // Top fillers
  const topFillers = Object.entries(foundFillers)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([word, count]) => `"${word}" (${count}×)`);

  // Generate tips
  const tips = [];
  if (wpm > 170) tips.push({ type: 'warning', text: 'Speaking pace is fast — consider slowing down for clarity.' });
  else if (wpm > 140) tips.push({ type: 'positive', text: 'Speaking pace is good and clear.' });
  else if (wpm > 100) tips.push({ type: 'positive', text: 'Speaking pace is measured and easy to follow.' });
  else if (wpm > 0) tips.push({ type: 'warning', text: 'Speaking pace is slow — try maintaining consistent energy.' });

  if (parseFloat(fillerPerMin) > 3) tips.push({ type: 'warning', text: `High filler word usage (${fillerPerMin}/min). Try pausing instead.` });
  else if (parseFloat(fillerPerMin) > 1) tips.push({ type: 'neutral', text: `Moderate filler words detected (${fillerPerMin}/min).` });
  else tips.push({ type: 'positive', text: 'Very few filler words — great verbal clarity!' });

  if (topFillers.length > 0) {
    tips.push({ type: 'info', text: `Most used fillers: ${topFillers.join(', ')}` });
  }

  return { wpm, fillerPerMin, fillerWords: topFillers, tips, wordCount };
}

let mermaidInitialized = false;

function ensureString(content) {
  if (!content) return '';
  if (Array.isArray(content)) {
    return content.map(item => {
      const str = typeof item === 'string' ? item : JSON.stringify(item);
      if (str.trim().startsWith('-') || str.trim().startsWith('*') || /^\d+\./.test(str.trim())) {
        return str;
      }
      return `- ${str}`;
    }).join('\n');
  }
  if (typeof content === 'object') {
    try {
      return JSON.stringify(content, null, 2);
    } catch {
      return String(content);
    }
  }
  return String(content);
}

export default function LecturePage({ params }) {
  const { id } = use(params);
  const router = useRouter();
  const [lecture, setLecture] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('notes');
  const [generating, setGenerating] = useState({});
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [error, setError] = useState(null);

  // Quiz state
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizRevealed, setQuizRevealed] = useState({});

  // Flashcard state
  const [currentCard, setCurrentCard] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);

  // Chat state
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef(null);

  // Diagrams state
  const [diagrams, setDiagrams] = useState(null);

  useEffect(() => {
    if (id) {
      loadLecture();
    }
  }, [id]);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages]);

  useEffect(() => {
    if (activeTab === 'diagrams' && diagrams) {
      renderMermaid();
    }
  }, [activeTab, diagrams]);

  async function loadLecture() {
    try {
      const data = await getLecture(id);
      if (!data) {
        router.push('/');
        return;
      }
      setLecture(data);
      setTitleInput(data.title);
      if (data.chatHistory) {
        setChatMessages(data.chatHistory);
      }
      if (data.mindmap) {
        setDiagrams(data.mindmap);
      }
    } catch (err) {
      console.error('Failed to load lecture:', err);
      setError('Failed to load lecture');
    } finally {
      setLoading(false);
    }
  }

  async function renderMermaid() {
    try {
      const mermaid = (await import('mermaid')).default;
      if (!mermaidInitialized) {
        mermaid.initialize({
          startOnLoad: false,
          theme: 'dark',
          themeVariables: {
            primaryColor: '#4f46e5',
            primaryTextColor: '#f1f5f9',
            primaryBorderColor: '#312e81',
            lineColor: '#4b5563',
            secondaryColor: '#1e1b4b',
            tertiaryColor: '#07080a',
          },
        });
        mermaidInitialized = true;
      }

      const containers = document.querySelectorAll('.mermaid-render');
      for (const container of containers) {
        const code = container.getAttribute('data-mermaid');
        if (code && !container.hasAttribute('data-rendered')) {
          try {
            const uniqueId = `mermaid-${Math.random().toString(36).slice(2, 9)}`;
            const { svg } = await mermaid.render(uniqueId, code);
            container.innerHTML = svg;
            container.setAttribute('data-rendered', 'true');
          } catch (e) {
            container.innerHTML = `<pre style="color: var(--text-muted); font-size: 11px;">Diagram render error: ${e.message}\n\nCode:\n${code}</pre>`;
          }
        }
      }
    } catch (err) {
      console.error('Mermaid init error:', err);
    }
  }

  async function generateNotes() {
    if (!lecture?.transcript) return;
    setGenerating(prev => ({ ...prev, notes: true }));
    setError(null);

    try {
      const res = await fetch('/api/generate-notes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-custom-groq-api-key': localStorage.getItem('groq_api_key') || '',
        },
        body: JSON.stringify({ transcript: lecture.transcript, title: lecture.title }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate notes');

      const updated = await updateLecture(id, {
        notes: data.notes,
        summary: data.notes.quickSummary,
      });
      setLecture(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(prev => ({ ...prev, notes: false }));
    }
  }

  async function generateQuiz() {
    if (!lecture?.transcript) return;
    setGenerating(prev => ({ ...prev, quiz: true }));
    setError(null);

    try {
      const res = await fetch('/api/generate-quiz', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-custom-groq-api-key': localStorage.getItem('groq_api_key') || '',
        },
        body: JSON.stringify({ transcript: lecture.transcript, title: lecture.title }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate quiz');

      const updated = await updateLecture(id, {
        flashcards: data.flashcards,
        quiz: data.quiz,
      });
      setLecture(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(prev => ({ ...prev, quiz: false }));
    }
  }

  async function generateDiagrams() {
    if (!lecture?.transcript) return;
    setGenerating(prev => ({ ...prev, diagrams: true }));
    setError(null);

    try {
      const res = await fetch('/api/generate-mindmap', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-custom-groq-api-key': localStorage.getItem('groq_api_key') || '',
        },
        body: JSON.stringify({ transcript: lecture.transcript, title: lecture.title }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate diagrams');

      setDiagrams(data);
      const updated = await updateLecture(id, { mindmap: data });
      setLecture(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(prev => ({ ...prev, diagrams: false }));
    }
  }

  async function sendChatMessage() {
    if (!chatInput.trim() || chatLoading) return;

    const userMsg = { role: 'user', content: chatInput.trim() };
    const newMessages = [...chatMessages, userMsg];
    setChatMessages(newMessages);
    setChatInput('');
    setChatLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-custom-groq-api-key': localStorage.getItem('groq_api_key') || '',
        },
        body: JSON.stringify({
          message: userMsg.content,
          transcript: lecture?.transcript || '',
          chatHistory: newMessages,
          title: lecture?.title,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      const aiMsg = { role: 'assistant', content: data.reply };
      const updatedMessages = [...newMessages, aiMsg];
      setChatMessages(updatedMessages);
      await updateLecture(id, { chatHistory: updatedMessages });
    } catch (err) {
      setChatMessages([...newMessages, { role: 'assistant', content: `Error: ${err.message}` }]);
    } finally {
      setChatLoading(false);
    }
  }

  async function saveTitle() {
    if (titleInput.trim() && titleInput !== lecture.title) {
      const updated = await updateLecture(id, { title: titleInput.trim() });
      setLecture(updated);
    }
    setEditingTitle(false);
  }

  function copyToClipboard(text) {
    navigator.clipboard.writeText(text);
  }

  function exportMarkdown() {
    if (!lecture?.notes) return;
    const notes = lecture.notes;
    let md = `# ${lecture.title}\n\n`;
    md += `## Quick Summary\n${notes.quickSummary || ''}\n\n`;
    md += `## Executive Summary\n${notes.executiveSummary || ''}\n\n`;

    if (notes.detailedSummary) {
      md += `## Detailed Summary\n${notes.detailedSummary}\n\n`;
    }
    if (notes.professionalNotes) {
      md += `## Professional Notes\n${notes.professionalNotes}\n\n`;
    }
    if (notes.keyDiscussionPoints?.length) {
      md += `## Key Discussion Points\n${notes.keyDiscussionPoints.map(p => `- ${p}`).join('\n')}\n\n`;
    }
    if (notes.importantConcepts?.length) {
      md += `## Important Concepts\n${notes.importantConcepts.map(p => `- ${p}`).join('\n')}\n\n`;
    }
    if (notes.keyTakeaways?.length) {
      md += `## Key Takeaways\n${notes.keyTakeaways.map(p => `- ${p}`).join('\n')}\n\n`;
    }

    if (notes.chapters) {
      md += `## Topic-wise & Chapter-wise Notes\n\n`;
      notes.chapters.forEach((ch, i) => {
        md += `### ${i + 1}. ${ch.title}\n\n`;
        md += `${ch.detailedNotes || ''}\n\n`;
        if (ch.keyPoints?.length) {
          md += `#### Key Points\n${ch.keyPoints.map(p => `- ${p}`).join('\n')}\n\n`;
        }
        if (ch.definitions?.length) {
          md += `#### Definitions\n${ch.definitions.map(d => `- **${d.term}**: ${d.definition}`).join('\n')}\n\n`;
        }
        if (ch.formulas?.length) {
          md += `#### Formulas\n${ch.formulas.map(f => `- **${f.name}**: \`${f.formula}\` — ${f.explanation}`).join('\n')}\n\n`;
        }
      });
    }

    // Important Info Section
    md += `## ✅ Important Information\n\n`;
    const actionItems = notes.importantInfo?.actionItems || notes.homework?.actionItems || [];
    if (actionItems.length) {
      md += `### Action Items\n${actionItems.map(item => item.startsWith('-') ? item : `- ${item}`).join('\n')}\n\n`;
    }
    const decisions = notes.importantInfo?.importantDecisions || [];
    if (decisions.length) {
      md += `### Important Decisions\n${decisions.map(p => `- ${p}`).join('\n')}\n\n`;
    }
    const followUp = notes.importantInfo?.followUpTasks || [];
    if (followUp.length) {
      md += `### Follow-up Tasks\n${followUp.map(p => `- ${p}`).join('\n')}\n\n`;
    }
    const questions = notes.importantInfo?.questionsRaised || [];
    if (questions.length) {
      md += `### Questions Raised\n${questions.map(p => `- ${p}`).join('\n')}\n\n`;
    }
    const nextSteps = notes.importantInfo?.nextSteps || [];
    if (nextSteps.length) {
      md += `### Next Steps\n${nextSteps.map(p => `- ${p}`).join('\n')}\n\n`;
    }
    const deadlines = notes.importantInfo?.deadlinesDates || notes.homework?.deadlines || [];
    if (deadlines.length) {
      md += `### Deadlines & Important Dates\n${deadlines.map(p => `- ${p}`).join('\n')}\n\n`;
    }
    const quotes = notes.importantQuotes || [];
    if (quotes.length) {
      md += `### Important Quotes\n${quotes.map(p => `> "${p}"`).join('\n\n')}\n\n`;
    }

    // Study Features Section
    md += `## 📚 Study Features\n\n`;
    const revNotes = notes.studyFeatures?.revisionNotes || notes.revisionNotes;
    if (revNotes) {
      md += `### Revision Notes\n${revNotes}\n\n`;
    }
    const oneMin = notes.studyFeatures?.oneMinuteRevision || notes.oneMinuteRevision;
    if (oneMin) {
      md += `### 1-Minute Revision\n${oneMin}\n\n`;
    }
    const cards = notes.studyFeatures?.flashcards || notes.flashcards || [];
    if (cards.length) {
      md += `### Flashcards\n`;
      cards.forEach((c, idx) => {
        md += `**Q${idx + 1}:** ${c.question}\n**A:** ${c.answer}\n\n`;
      });
    }
    const memCards = notes.studyFeatures?.memoryCards || [];
    if (memCards.length) {
      md += `### Memory Cards\n`;
      memCards.forEach((c, idx) => {
        md += `- **${c.term}**: ${c.association}\n`;
      });
      md += `\n`;
    }
    const defs = notes.studyFeatures?.keyDefinitions || [];
    if (defs.length) {
      md += `### Key Definitions\n`;
      defs.forEach(d => {
        md += `- **${d.term}**: ${d.definition}\n`;
      });
      md += `\n`;
    }
    const keywords = notes.studyFeatures?.importantKeywords || notes.keywords || [];
    if (keywords.length) {
      md += `### Important Keywords\n${keywords.map(k => `\`${k}\``).join(', ')}\n\n`;
    }
    const glossary = notes.glossary || [];
    if (glossary.length) {
      md += `### Glossary\n`;
      glossary.forEach(g => {
        md += `- **${g.term}**: ${g.definition}\n`;
      });
      md += `\n`;
    }

    md += `\n---\n*Generated by SCRIBEA*`;

    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${lecture.title.replace(/[^a-z0-9]/gi, '_')}_notes.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handlePrint() {
    window.print();
  }

  function getSentimentTag(index) {
    const sentiments = [
      { text: 'Important Insight', className: 'sentiment-positive' },
      { text: 'General Discussion', className: 'sentiment-neutral' },
      { text: 'Exam Blueprint', className: 'sentiment-important' }
    ];
    return sentiments[index % sentiments.length];
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '50vh', gap: '16px' }}>
        <Loader2 size={32} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-start)' }} />
        <p style={{ color: 'var(--text-muted)' }}>Loading lecture analytics...</p>
      </div>
    );
  }

  if (!lecture) return null;

  const notes = lecture.notes;
  const hasNotes = notes && !notes.parseError;
  const insights = computeSpeakerInsights(lecture.transcript, lecture.duration);

  return (
    <div className="animate-fade-in print-container" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      {/* Error Banner */}
      {error && (
        <div className="no-print" style={{
          padding: '12px 16px',
          borderRadius: '10px',
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.2)',
          color: '#f87171',
          fontSize: '13px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
          <button
            onClick={() => setError(null)}
            style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center' }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Header bar */}
      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <button
            onClick={() => router.push('/')}
            className="btn-secondary"
            style={{ marginBottom: '12px', padding: '6px 12px', fontSize: '12px' }}
          >
            <ChevronLeft size={14} /> Back to Hub
          </button>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {editingTitle ? (
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <input
                  className="input-glass"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && saveTitle()}
                  style={{ fontSize: '18px', fontWeight: '700' }}
                  autoFocus
                />
                <button className="btn-icon" onClick={saveTitle} style={{ width: '32px', height: '32px' }}><Check size={14} /></button>
                <button className="btn-icon" onClick={() => setEditingTitle(false)} style={{ width: '32px', height: '32px' }}><X size={14} /></button>
              </div>
            ) : (
              <h1
                style={{ fontSize: '20px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', letterSpacing: '-0.5px' }}
                onClick={() => setEditingTitle(true)}
              >
                {lecture.title}
                <Edit3 size={14} style={{ color: 'var(--text-muted)' }} />
              </h1>
            )}
          </div>
        </div>

        {/* Action controls */}
        <div style={{ display: 'flex', gap: '8px' }}>
          {hasNotes && (
            <>
              <button className="btn-secondary" onClick={exportMarkdown} style={{ fontSize: '12px', padding: '8px 16px' }}>
                <Download size={14} /> Export MD
              </button>
              <button className="btn-secondary" onClick={handlePrint} style={{ fontSize: '12px', padding: '8px 16px' }}>
                <Printer size={14} /> Print / PDF
              </button>
            </>
          )}
        </div>
      </div>

      {/* Print-only header */}
      <div className="print-only" style={{ display: 'none' }}>
        <h1 style={{ fontSize: '24px', fontWeight: '700', marginBottom: '4px' }}>{lecture.title}</h1>
        <p style={{ fontSize: '12px', color: '#666' }}>
          {new Date(lecture.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
          {lecture.duration > 0 && ` • ${Math.floor(lecture.duration / 60)}m ${lecture.duration % 60}s`}
          {` • Generated by SCRIBEA`}
        </p>
        <hr style={{ margin: '12px 0', borderColor: '#ddd' }} />
      </div>

      {/* Error display */}
      {error && (
        <div style={{
          padding: '12px 16px',
          borderRadius: '10px',
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.2)',
          color: '#f87171',
          fontSize: '13px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          marginBottom: '16px',
        }}>
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      {/* Primary Grid Layout */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '200px minmax(0, 1fr)',
        gap: '24px',
        alignItems: 'start'
      }} className="platform-grid">

        {/* Workspace Sidebar (AI Notebook Nav) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }} className="no-print">
          {[
            { id: 'transcript', label: '📄 Transcript', icon: BookOpen },
            { id: 'notes', label: '📝 Notes', icon: FileText },
            { id: 'flashcards', label: '🧠 Flashcards', icon: GraduationCap },
            { id: 'mindmap', label: '🗺 Mind Map', icon: Brain },
            { id: 'flowchart', label: '📊 Flowchart', icon: BarChart2 },
            { id: 'chat', label: '🤖 Chat with Lecture', icon: MessageSquare },
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: isActive ? '600' : '500',
                  color: isActive ? 'white' : 'var(--text-secondary)',
                  background: isActive ? 'var(--accent-start)' : 'transparent',
                  boxShadow: isActive ? '0 4px 12px rgba(91, 140, 255, 0.2)' : 'none',
                  textAlign: 'left',
                  transition: 'all 0.15s ease',
                  width: '100%'
                }}
              >
                <Icon size={14} style={{ color: isActive ? 'white' : 'var(--text-muted)' }} />
                {tab.label}
              </button>
            );
          })}

          {/* Audio Track Block inside Workspace Sidebar */}
          <div className="glass-card" style={{ padding: '12px', marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Audio Track</div>
            <div style={{ fontSize: '11px', fontFamily: 'monospace', color: 'var(--text-secondary)' }}>
              00:00 / {Math.floor(lecture.duration / 60)}:{(lecture.duration % 60).toString().padStart(2, '0')}
            </div>
            <div style={{ height: '3px', background: 'var(--border-color)', borderRadius: '2px', position: 'relative', overflow: 'hidden' }}>
              <div style={{ width: '0%', height: '100%', background: 'var(--accent-start)', borderRadius: '2px' }} />
            </div>
          </div>
        </div>

        {/* Main Content Pane */}
        <div className="animate-fade-in" key={activeTab}>
          {activeTab === 'transcript' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              
              {/* Speaker Coach Insights header metrics */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                <div className="glass-card" style={{ padding: '14px', borderLeft: '3px solid var(--accent-start)' }}>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Pacing Velocity</div>
                  <div style={{ fontSize: '16px', fontWeight: '800', marginTop: '4px', color: 'var(--text-primary)' }}>{insights.wpm} WPM</div>
                  <div style={{ fontSize: '10px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    {insights.wpm > 170 ? 'Fast pace' : insights.wpm > 140 ? 'Normal / Clear' : insights.wpm > 100 ? 'Measured' : 'Slow pace'}
                  </div>
                </div>
                <div className="glass-card" style={{ padding: '14px', borderLeft: '3px solid var(--success)' }}>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Filler Words Ratio</div>
                  <div style={{ fontSize: '16px', fontWeight: '800', marginTop: '4px', color: 'var(--text-primary)' }}>{insights.fillerPerMin}/min</div>
                  <div style={{ fontSize: '10px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    {insights.fillerWords.length > 0 ? `Most used: ${insights.fillerWords[0]}` : 'Perfect clarity'}
                  </div>
                </div>
              </div>

              {/* Speaker Coach tips */}
              {insights.tips?.length > 0 && (
                <div className="glass-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <h4 style={{ fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>🗣️ Speaker Insights & Recommendations</h4>
                  {insights.tips.map((tip, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                      {tip.type === 'positive' && <Smile size={12} style={{ color: 'var(--success)' }} />}
                      {tip.type === 'warning' && <AlertTriangle size={12} style={{ color: 'var(--warning)' }} />}
                      {tip.type === 'neutral' && <AlertCircle size={12} style={{ color: 'var(--text-muted)' }} />}
                      {tip.type === 'info' && <HelpCircle size={12} style={{ color: 'var(--accent-start)' }} />}
                      <span>{tip.text}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Transcript feed */}
              <div className="glass-card" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <h3 style={{ fontSize: '13px', fontWeight: '700' }}>📝 Live Transcript segments</h3>
                  {lecture.transcript && (
                    <button className="btn-secondary" onClick={() => copyToClipboard(lecture.transcript)} style={{ fontSize: '11px', padding: '4px 8px' }}>
                      <Copy size={12} /> Copy Full Text
                    </button>
                  )}
                </div>

                {lecture.transcript ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '550px', overflowY: 'auto' }}>
                    {lecture.transcriptChunks?.length > 0 ? (
                      lecture.transcriptChunks.map((chunk, i) => {
                        const sentiment = getSentimentTag(i);
                        return (
                          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '4px', padding: '10px 14px', borderRadius: '10px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '10px', fontWeight: '600', color: 'var(--accent-start)', fontFamily: 'monospace' }}>
                                {chunk.timestamp}
                              </span>
                              <span className={`badge ${sentiment.className}`} style={{ fontSize: '9px', padding: '2px 6px' }}>
                                {sentiment.text}
                              </span>
                            </div>
                            <span style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: '1.5', marginTop: '4px' }}>
                              {chunk.text}
                            </span>
                          </div>
                        );
                      })
                    ) : (
                      <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: '1.7', whiteSpace: 'pre-wrap' }}>{lecture.transcript}</p>
                    )}
                  </div>
                ) : (
                  <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '32px', fontSize: '12px' }}>
                    No transcript available yet. Please record or import audio.
                  </p>
                )}
              </div>

            </div>
          )}

          {/* ——— 2. AI Notes Pane ——— */}
          {activeTab === 'notes' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {!hasNotes ? (
                <div className="glass-card" style={{ padding: '48px', textAlign: 'center' }}>
                  <FileText size={40} style={{ color: 'var(--text-muted)', margin: '0 auto 16px' }} />
                  <h3 style={{ fontSize: '15px', fontWeight: '600', marginBottom: '8px' }}>Compile Lecture Notes</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '12px', marginBottom: '20px', maxWidth: '360px', margin: '0 auto 20px' }}>
                    Process transcript using Llama 3.3 to auto-generate topic structures, executive summaries, definitions, and action items.
                  </p>
                  <button className="btn-primary" onClick={generateNotes} disabled={generating.notes || !lecture.transcript}>
                    {generating.notes ? <><Loader2 size={14} className="animate-spin" /> Compiling...</> : <><Sparkles size={14} /> Compile Notes</>}
                  </button>
                </div>
              ) : (
                <>
                  {/* Executive Summary */}
                  {notes.executiveSummary && (
                    <div className="glass-card" style={{ padding: '20px', borderLeft: '3px solid var(--accent-start)' }}>
                      <h3 style={{ fontSize: '13px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Lightbulb size={16} style={{ color: 'var(--warning)' }} /> Executive Summary
                      </h3>
                      <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.6' }}>
                        {notes.executiveSummary}
                      </p>
                    </div>
                  )}

                  {/* Detailed Summary */}
                  {notes.detailedSummary && (
                    <div className="glass-card" style={{ padding: '20px', borderLeft: '3px solid #a1a1aa' }}>
                      <h3 style={{ fontSize: '13px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <FileText size={16} style={{ color: '#a1a1aa' }} /> Detailed Summary
                      </h3>
                      <div className="markdown-content" style={{ fontSize: '13px' }}>
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {ensureString(notes.detailedSummary)}
                        </ReactMarkdown>
                      </div>
                    </div>
                  )}

                  {/* Professional Notes */}
                  {notes.professionalNotes && (
                    <div className="glass-card" style={{ padding: '20px', borderLeft: '3px solid #22c55e' }}>
                      <h3 style={{ fontSize: '13px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <BookMarked size={16} style={{ color: '#22c55e' }} /> Professional Notes (Minutes)
                      </h3>
                      <div className="markdown-content" style={{ fontSize: '13px' }}>
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {ensureString(notes.professionalNotes)}
                        </ReactMarkdown>
                      </div>
                    </div>
                  )}

                  {/* Key Discussion Points, Concepts, Takeaways */}
                  {(notes.keyDiscussionPoints?.length > 0 || notes.importantConcepts?.length > 0 || notes.keyTakeaways?.length > 0) && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
                      {notes.keyDiscussionPoints?.length > 0 && (
                        <div className="glass-card" style={{ padding: '20px' }}>
                          <h4 style={{ fontSize: '12px', fontWeight: '700', color: 'var(--accent-start)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '10px' }}>🗣️ Key Discussion Points</h4>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            {notes.keyDiscussionPoints.map((item, i) => (
                              <div key={i} style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>• {item}</div>
                            ))}
                          </div>
                        </div>
                      )}
                      {notes.importantConcepts?.length > 0 && (
                        <div className="glass-card" style={{ padding: '20px' }}>
                          <h4 style={{ fontSize: '12px', fontWeight: '700', color: '#10b981', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '10px' }}>💡 Important Concepts</h4>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            {notes.importantConcepts.map((item, i) => (
                              <div key={i} style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>• {item}</div>
                            ))}
                          </div>
                        </div>
                      )}
                      {notes.keyTakeaways?.length > 0 && (
                        <div className="glass-card" style={{ padding: '20px' }}>
                          <h4 style={{ fontSize: '12px', fontWeight: '700', color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '10px' }}>🎯 Key Takeaways</h4>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            {notes.keyTakeaways.map((item, i) => (
                              <div key={i} style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>• {item}</div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Chapters (Topic-wise & Chapter-wise Notes) */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <h3 style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-primary)', marginTop: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>📚 Chapter-wise & Topic-wise Notes</h3>
                    {notes.chapters?.map((chapter, i) => (
                      <div key={i} id={`chapter-${i}`} className="glass-card" style={{ padding: '20px' }}>
                        <h3 style={{ fontSize: '14px', fontWeight: '700', marginBottom: '10px', color: 'var(--text-primary)' }}>
                          {chapter.title}
                        </h3>
                        {chapter.summary && (
                          <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '12px', fontStyle: 'italic' }}>
                            {chapter.summary}
                          </p>
                        )}
                        <div className="markdown-content" style={{ fontSize: '13px' }}>
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {ensureString(chapter.detailedNotes)}
                          </ReactMarkdown>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* ✅ Important Info Section */}
                  <div className="glass-card" style={{ padding: '20px', borderLeft: '3px solid #f59e0b' }}>
                    <h3 style={{ fontSize: '13px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <ListChecks size={16} style={{ color: '#f59e0b' }} /> Action Items & Next Steps
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      
                      {/* Checkbox action items */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {(notes.importantInfo?.actionItems || notes.homework?.actionItems || []).map((item, i) => {
                          const cleanText = item.replace(/^-\s*\[\s*[x ]\s*\]\s*/i, '').replace(/^-\s*/, '');
                          const isChecked = item.includes('[x]');
                          return (
                            <div key={i} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '13px' }}>
                              <input type="checkbox" defaultChecked={isChecked} style={{ marginTop: '3px', cursor: 'pointer' }} />
                              <span style={{ color: 'var(--text-secondary)' }}>{cleanText}</span>
                            </div>
                          );
                        })}
                      </div>

                      {/* Decisions & Dates */}
                      {notes.importantInfo?.importantDecisions?.length > 0 && (
                        <div style={{ marginTop: '8px', borderTop: '1px solid var(--border-color)', paddingTop: '10px' }}>
                          <h4 style={{ fontSize: '11px', fontWeight: '700', color: 'var(--success)', textTransform: 'uppercase', marginBottom: '6px' }}>🤝 Important Decisions</h4>
                          {notes.importantInfo.importantDecisions.map((item, idx) => (
                            <div key={idx} style={{ fontSize: '12px', color: 'var(--text-secondary)', padding: '2px 0' }}>• {item}</div>
                          ))}
                        </div>
                      )}

                      {notes.importantInfo?.deadlinesDates?.length > 0 && (
                        <div style={{ marginTop: '8px', borderTop: '1px solid var(--border-color)', paddingTop: '10px' }}>
                          <h4 style={{ fontSize: '11px', fontWeight: '700', color: '#ef4444', textTransform: 'uppercase', marginBottom: '6px' }}>⏰ Deadlines & Dates</h4>
                          {notes.importantInfo.deadlinesDates.map((item, idx) => (
                            <div key={idx} style={{ fontSize: '12px', color: 'var(--text-secondary)', padding: '2px 0' }}>• {item}</div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ——— 3. Study / Flashcards Pane ——— */}
          {activeTab === 'flashcards' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              
              {/* Generate prompt if quiz is missing */}
              {!lecture.quiz ? (
                <div className="glass-card" style={{ padding: '48px', textAlign: 'center' }}>
                  <GraduationCap size={40} style={{ color: 'var(--text-muted)', margin: '0 auto 16px' }} />
                  <h3 style={{ fontSize: '15px', fontWeight: '600', marginBottom: '8px' }}>Compile Flashcards & Quizzes</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '12px', marginBottom: '20px', maxWidth: '360px', margin: '0 auto 20px' }}>
                    Generate structured question answering decks, multiple choice quizzes, and memory revision guides.
                  </p>
                  <button className="btn-primary" onClick={generateQuiz} disabled={generating.quiz || !lecture.transcript}>
                    {generating.quiz ? <><Loader2 size={14} className="animate-spin" /> Compiling...</> : <><Sparkles size={14} /> Compile Practice Set</>}
                  </button>
                </div>
              ) : (
                <>
                  
                  {/* Revision notes on top */}
                  {(notes.studyFeatures?.revisionNotes || notes.revisionNotes) && (
                    <div className="glass-card" style={{ padding: '20px', borderLeft: '3px solid var(--success)' }}>
                      <h3 style={{ fontSize: '13px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px' }}>
                        📚 Revision Guide
                      </h3>
                      <div className="markdown-content" style={{ fontSize: '13px' }}>
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {ensureString(notes.studyFeatures?.revisionNotes || notes.revisionNotes)}
                        </ReactMarkdown>
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 1.8fr)', gap: '20px' }} className="platform-grid">
                    
                    {/* LEFT Side: Flashcard slider */}
                    {lecture.flashcards?.length > 0 && (
                      <div className="glass-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', height: 'fit-content' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--text-muted)', marginBottom: '12px' }}>
                          <span>Card {currentCard + 1} of {lecture.flashcards.length}</span>
                          <span>Difficulty: {lecture.flashcards[currentCard]?.difficulty || 'Medium'}</span>
                        </div>
                        <div
                          onClick={() => setCardFlipped(!cardFlipped)}
                          style={{
                            padding: '24px',
                            background: cardFlipped ? 'rgba(91, 140, 255, 0.04)' : 'var(--bg-secondary)',
                            borderRadius: '12px',
                            border: `1px solid ${cardFlipped ? 'rgba(91, 140, 255, 0.2)' : 'var(--border-color)'}`,
                            cursor: 'pointer',
                            textAlign: 'center',
                            minHeight: '140px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '13px',
                            fontWeight: '600',
                            lineHeight: '1.5',
                            transition: 'all 0.2s ease',
                          }}
                        >
                          {cardFlipped ? lecture.flashcards[currentCard]?.answer : lecture.flashcards[currentCard]?.question}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '12px' }}>
                          <button className="btn-secondary" style={{ padding: '6px 12px', fontSize: '11px' }} onClick={() => { setCurrentCard(prev => Math.max(0, prev - 1)); setCardFlipped(false); }} disabled={currentCard === 0}>
                            Previous
                          </button>
                          <span style={{ fontSize: '10px', alignSelf: 'center', color: 'var(--text-muted)' }}>Click to flip card</span>
                          <button className="btn-secondary" style={{ padding: '6px 12px', fontSize: '11px' }} onClick={() => { setCardFlipped(false); setCurrentCard(prev => Math.min(lecture.flashcards.length - 1, prev + 1)); }} disabled={currentCard === lecture.flashcards.length - 1}>
                            Next
                          </button>
                        </div>
                      </div>
                    )}

                    {/* RIGHT Side: Quiz questions */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      
                      {/* MCQ quiz */}
                      {lecture.quiz.mcq?.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                          <h4 style={{ fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Multiple Choice Practice</h4>
                          {lecture.quiz.mcq.slice(0, 3).map((q, qi) => (
                            <div key={qi} className="glass-card" style={{ padding: '16px' }}>
                              <div style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '10px' }}>
                                {qi + 1}. {q.question}
                              </div>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                {q.options.map((opt, idx) => {
                                  const letter = opt.charAt(0);
                                  const qKey = `mcq-${qi}`;
                                  const isSelected = quizAnswers[qKey] === letter;
                                  const isRevealed = quizRevealed[qKey];
                                  const isCorrect = letter === q.correct;

                                  return (
                                    <button
                                      key={idx}
                                      onClick={() => {
                                        setQuizAnswers(prev => ({ ...prev, [qKey]: letter }));
                                        setQuizRevealed(prev => ({ ...prev, [qKey]: true }));
                                      }}
                                      style={{
                                        padding: '8px 12px',
                                        borderRadius: '8px',
                                        border: '1px solid',
                                        borderColor: isRevealed
                                          ? (isCorrect ? 'var(--success)' : isSelected ? 'var(--error)' : 'var(--border-color)')
                                          : isSelected ? 'var(--accent-start)' : 'var(--border-color)',
                                        background: isRevealed
                                          ? (isCorrect ? 'rgba(34, 197, 94, 0.08)' : isSelected ? 'rgba(239, 68, 68, 0.08)' : 'var(--bg-secondary)')
                                          : 'var(--bg-secondary)',
                                        fontSize: '11px',
                                        textAlign: 'left',
                                        cursor: isRevealed ? 'default' : 'pointer',
                                        color: 'var(--text-secondary)',
                                      }}
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                              {quizRevealed[`mcq-${qi}`] && q.explanation && (
                                <div style={{ marginTop: '8px', fontSize: '11px', color: 'var(--text-muted)', padding: '6px 8px', borderRadius: '6px', background: 'rgba(91, 140, 255, 0.05)' }}>
                                  💡 {q.explanation}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                  </div>
                </>
              )}

            </div>
          )}

          {/* ——— 4. Mind Map Pane ——— */}
          {activeTab === 'mindmap' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {!diagrams ? (
                <div className="glass-card" style={{ padding: '48px', textAlign: 'center' }}>
                  <Brain size={40} style={{ color: 'var(--text-muted)', margin: '0 auto 16px' }} />
                  <h3 style={{ fontSize: '15px', fontWeight: '600', marginBottom: '8px' }}>Generate Mind Map</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '12px', marginBottom: '20px', maxWidth: '360px', margin: '0 auto 20px' }}>
                    Compile graphical concept and mind maps of all key topics using Mermaid.
                  </p>
                  <button className="btn-primary" onClick={generateDiagrams} disabled={generating.diagrams || !lecture.transcript}>
                    {generating.diagrams ? <><Loader2 size={14} className="animate-spin" /> Creating...</> : <><Brain size={14} /> Create Mind Map</>}
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  {diagrams.mindmap && (
                    <div className="glass-card" style={{ padding: '20px' }}>
                      <h3 style={{ fontSize: '13px', fontWeight: '700', marginBottom: '12px' }}>🧠 Mind Map</h3>
                      <div className="mermaid-render mermaid-container" data-mermaid={diagrams.mindmap} style={{ overflow: 'auto' }} />
                    </div>
                  )}
                  {diagrams.conceptMap && (
                    <div className="glass-card" style={{ padding: '20px' }}>
                      <h3 style={{ fontSize: '13px', fontWeight: '700', marginBottom: '12px' }}>🔗 Concept Map</h3>
                      <div className="mermaid-render mermaid-container" data-mermaid={diagrams.conceptMap} style={{ overflow: 'auto' }} />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ——— 5. Flowchart Pane ——— */}
          {activeTab === 'flowchart' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {!diagrams ? (
                <div className="glass-card" style={{ padding: '48px', textAlign: 'center' }}>
                  <BarChart2 size={40} style={{ color: 'var(--text-muted)', margin: '0 auto 16px' }} />
                  <h3 style={{ fontSize: '15px', fontWeight: '600', marginBottom: '8px' }}>Generate Flowchart</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '12px', marginBottom: '20px', maxWidth: '360px', margin: '0 auto 20px' }}>
                    Analyze logical structures and build step-by-step flowchart representations.
                  </p>
                  <button className="btn-primary" onClick={generateDiagrams} disabled={generating.diagrams || !lecture.transcript}>
                    {generating.diagrams ? <><Loader2 size={14} className="animate-spin" /> Creating...</> : <><BarChart2 size={14} /> Create Flowchart</>}
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  {diagrams.flowchart ? (
                    <div className="glass-card" style={{ padding: '20px' }}>
                      <h3 style={{ fontSize: '13px', fontWeight: '700', marginBottom: '12px' }}>📊 Process Flowchart</h3>
                      <div className="mermaid-render mermaid-container" data-mermaid={diagrams.flowchart} style={{ overflow: 'auto' }} />
                    </div>
                  ) : (
                    <div className="glass-card" style={{ padding: '32px', textAlign: 'center' }}>
                      <p style={{ color: 'var(--text-muted)', fontSize: '12px' }}>No flowchart diagram parsed from this lecture notes archive.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ——— 6. Chat with Lecture Pane ——— */}
          {activeTab === 'chat' && (
            <div className="glass-card no-print" style={{ display: 'flex', flexDirection: 'column', height: '480px', overflow: 'hidden' }}>
              <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <MessageSquare size={14} style={{ color: 'var(--accent-start)' }} />
                <span style={{ fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Lecture Chat Copilot</span>
              </div>
              
              <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {chatMessages.length === 0 && (
                  <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '48px 0', fontSize: '12px' }}>
                    Ask specific questions about topics, quotes, or deadlines from this lecture.
                  </div>
                )}
                {chatMessages.map((msg, i) => (
                  <div key={i} style={{ alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
                    <div
                      className={msg.role === 'user' ? 'chat-user' : 'chat-ai'}
                      style={{
                        padding: '10px 14px',
                        borderRadius: msg.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                        fontSize: '12px',
                        lineHeight: '1.5',
                        border: msg.role === 'user' ? 'none' : '1px solid var(--border-color)'
                      }}
                    >
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{ensureString(msg.content)}</ReactMarkdown>
                    </div>
                  </div>
                ))}
                {chatLoading && (
                  <div style={{ alignSelf: 'flex-start' }}>
                    <div className="chat-ai" style={{ padding: '8px 12px', borderRadius: '14px 14px 14px 4px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', border: '1px solid var(--border-color)' }}>
                      <Loader2 size={12} className="animate-spin" />
                      <span>Searching transcript...</span>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              <div style={{ padding: '8px 12px', borderTop: '1px solid var(--border-color)', display: 'flex', gap: '6px' }}>
                <input
                  className="input-glass"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendChatMessage()}
                  placeholder="Ask a question about this lecture..."
                  style={{ fontSize: '12px', padding: '8px 12px', height: '36px' }}
                />
                <button className="btn-primary" onClick={sendChatMessage} style={{ width: '36px', height: '36px', padding: 0, justifyContent: 'center' }}>
                  <Send size={12} />
                </button>
              </div>
            </div>
          )}

        </div>
      </div>

      <style jsx global>{`
        @media (max-width: 1024px) {
          .platform-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}

function Sparkles({ size = 16, ...props }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
      <path d="M5 3v4" /><path d="M19 17v4" /><path d="M3 5h4" /><path d="M17 19h4" />
    </svg>
  );
}
