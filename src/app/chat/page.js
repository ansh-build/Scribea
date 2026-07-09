'use client';

import { useState, useEffect, useRef } from 'react';
import { getAllLectures } from '@/lib/db';
import {
  Send, MessageSquare, Loader2, Bot, User,
  Sparkles, AlertCircle, BookOpen
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export default function GlobalChatPage() {
  const [lectures, setLectures] = useState([]);
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [lecturesLoading, setLecturesLoading] = useState(true);
  const [error, setError] = useState(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    loadLectures();
  }, []);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  async function loadLectures() {
    try {
      const data = await getAllLectures();
      setLectures(data);
    } catch (err) {
      console.error('Failed to load lectures for global assistant:', err);
    } finally {
      setLecturesLoading(false);
    }
  }

  async function handleSend(e) {
    e.preventDefault();
    if (!inputValue.trim() || loading) return;

    const userMessage = inputValue.trim();
    setInputValue('');
    setError(null);

    const updatedMessages = [...messages, { role: 'user', content: userMessage }];
    setMessages(updatedMessages);
    setLoading(true);

    try {
      const res = await fetch('/api/global-chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-custom-groq-api-key': localStorage.getItem('groq_api_key') || '',
        },
        body: JSON.stringify({
          message: userMessage,
          lectures: lectures.map(l => ({
            title: l.title,
            notes: l.notes,
            transcript: l.transcript
          })),
          chatHistory: messages,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch AI answer');
      }

      setMessages([...updatedMessages, { role: 'assistant', content: data.reply }]);
    } catch (err) {
      console.error('Global assistant error:', err);
      setError(err.message || 'Something went wrong. Please check your GROQ key.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 120px)', gap: '16px', padding: '12px 0' }}>
      
      {/* Title Header */}
      <div>
        <h1 style={{ fontSize: '22px', fontWeight: '800', letterSpacing: '-0.5px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          🤖 SCRIBEA Assistant
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginTop: '2px' }}>
          Ask questions, compare concepts, and query information across your entire lecture library.
        </p>
      </div>

      {/* Main Grid: Info Sidebar & Chat Area */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 3fr) minmax(0, 1fr)', gap: '20px', flex: 1 }} className="platform-grid">
        
        {/* Chat Area */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
          
          {/* Messages feed */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {messages.length === 0 && (
              <div style={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                padding: '32px',
                color: 'var(--text-muted)'
              }}>
                <Bot size={40} style={{ color: 'var(--accent-start)', marginBottom: '16px' }} />
                <h3 style={{ fontSize: '15px', fontWeight: '600', color: 'var(--text-primary)' }}>Personal Library Assistant</h3>
                <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '6px', maxWidth: '360px', lineHeight: '1.5' }}>
                  Ask questions like: "What are the core capabilities of Flexi Agent discussed in my lectures?" or "Summarize the stock market analysis tasks".
                </p>
              </div>
            )}

            {messages.map((msg, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  gap: '12px',
                  alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '85%',
                }}
              >
                {msg.role !== 'user' && (
                  <div style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '50%',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    <Bot size={13} style={{ color: 'var(--accent-start)' }} />
                  </div>
                )}
                
                <div
                  className={msg.role === 'user' ? 'chat-user' : 'chat-ai'}
                  style={{
                    padding: '10px 14px',
                    borderRadius: msg.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                    fontSize: '13px',
                    lineHeight: '1.6',
                    border: msg.role === 'user' ? 'none' : '1px solid var(--border-color)',
                  }}
                >
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                </div>
              </div>
            ))}

            {loading && (
              <div style={{ display: 'flex', gap: '12px', alignSelf: 'flex-start' }}>
                <div style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '50%',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <Bot size={13} style={{ color: 'var(--accent-start)' }} />
                </div>
                <div className="chat-ai" style={{ padding: '10px 14px', borderRadius: '14px 14px 14px 4px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Loader2 size={13} className="animate-spin" />
                  <span>Synthesizing lecture context...</span>
                </div>
              </div>
            )}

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
              }}>
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Form Input */}
          <form onSubmit={handleSend} style={{ padding: '12px 16px', borderTop: '1px solid var(--border-color)', display: 'flex', gap: '8px' }}>
            <input
              className="input-glass"
              placeholder="Ask anything about all lectures..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              disabled={loading || lecturesLoading}
              style={{ flex: 1, height: '40px' }}
            />
            <button
              className="btn-primary"
              type="submit"
              disabled={!inputValue.trim() || loading || lecturesLoading}
              style={{ width: '40px', height: '40px', padding: 0, justifyContent: 'center', borderRadius: '14px' }}
            >
              <Send size={14} />
            </button>
          </form>
        </div>

        {/* Sidebar Info Panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }} className="no-print">
          <div className="glass-card" style={{ padding: '16px' }}>
            <h3 style={{ fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '12px', color: 'var(--accent-start)' }}>
              Library Context
            </h3>
            
            {lecturesLoading ? (
              <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Index listing...</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  Active lectures: <strong>{lectures.length}</strong>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '200px', overflowY: 'auto', marginTop: '8px', borderTop: '1px solid var(--border-color)', paddingTop: '8px' }}>
                  {lectures.map((l) => (
                    <div key={l.id} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-muted)' }}>
                      <BookOpen size={10} style={{ flexShrink: 0 }} />
                      <span style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}>{l.title}</span>
                    </div>
                  ))}
                  {lectures.length === 0 && (
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>No lectures saved.</span>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="glass-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: '700', color: 'var(--success)' }}>
              <Sparkles size={12} />
              Cross-Lecture RAG
            </div>
            <p style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
              Your assistant analyzes content across multiple sessions to find patterns, answer questions, and compare timelines.
            </p>
          </div>
        </div>

      </div>

    </div>
  );
}
