'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { getAllLectures, deleteLecture } from '@/lib/db';
import {
  Mic, Plus, Clock, BookOpen, Trash2,
  Search, Calendar, ChevronRight, Sparkles,
  FileText, BrainCircuit, GraduationCap, BarChart2,
  MessageSquare, TrendingUp
} from 'lucide-react';

export default function DashboardPage() {
  const [lectures, setLectures] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLectures();
  }, []);

  async function loadLectures() {
    try {
      const data = await getAllLectures();
      setLectures(data);
    } catch (err) {
      console.error('Failed to load lectures:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id, e) {
    e.preventDefault();
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this lecture?')) {
      await deleteLecture(id);
      setLectures(prev => prev.filter(l => l.id !== id));
    }
  }

  const filteredLectures = lectures.filter(l =>
    l.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (l.transcript && l.transcript.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  function formatDuration(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  }

  function formatDate(dateString) {
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  const statusColors = {
    recording: 'badge-red',
    transcribing: 'badge-yellow',
    processing: 'badge-blue',
    completed: 'badge-green',
  };

  const totalDuration = lectures.reduce((acc, l) => acc + (l.duration || 0), 0);
  const avgDurationMins = lectures.length ? Math.round((totalDuration / lectures.length) / 60) : 0;
  const speakerScore = lectures.length ? 88 : 0;
  const fillerWordRatio = lectures.length ? '1.2/m' : '0.0/m';

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
      
      {/* Search Copilot Header Block (macOS Spotlight / Linear.app Command Palette style) */}
      <div style={{
        padding: '24px 0 12px 0',
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <h1 style={{ fontSize: '24px', fontWeight: '800', letterSpacing: '-0.5px' }}>
              SCRIBEA
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginTop: '2px' }}>
              Bespoke meeting intelligence and notes compilation hub.
            </p>
          </div>
          <Link href="/record" style={{ textDecoration: 'none' }}>
            <button className="btn-primary">
              <Mic size={14} />
              Record Lecture
            </button>
          </Link>
        </div>

        {/* Command Search Palette */}
        <div style={{
          position: 'relative',
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-color)',
          borderRadius: '10px',
          display: 'flex',
          alignItems: 'center',
          boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.03)',
        }}>
          <Search size={16} style={{
            marginLeft: '16px',
            color: 'var(--text-muted)',
          }} />
          <input
            className="input-glass"
            placeholder="Type a command or search lectures by topic, tags, or transcript keywords..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              background: 'transparent',
              border: 'none',
              padding: '14px 16px 14px 12px',
              fontSize: '13px',
              color: 'var(--text-primary)',
              width: '100%',
              outline: 'none',
              boxShadow: 'none',
            }}
          />
        </div>
      </div>

      {/* Analytics Panel */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        border: '1px solid var(--border-color)',
        borderRadius: '12px',
        overflow: 'hidden',
        background: 'var(--bg-secondary)',
      }} className="metrics-grid">
        {[
          { label: 'Total Sessions', value: lectures.length },
          { label: 'Hours Analysed', value: (totalDuration / 3600).toFixed(1) + 'h' },
          { label: 'Clarity Index', value: lectures.length ? `${speakerScore}%` : 'N/A' },
          { label: 'Filler Words Ratio', value: fillerWordRatio },
        ].map((widget, i) => (
          <div
            key={i}
            style={{
              padding: '24px',
              background: 'var(--bg-card)',
              borderRight: i === 3 ? 'none' : '1px solid var(--border-color)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
            }}
            className="metric-card"
          >
            <span style={{ fontSize: '11px', fontWeight: '500', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              {widget.label}
            </span>
            <span style={{ fontSize: '28px', fontWeight: '800', marginTop: '6px', letterSpacing: '-1px' }}>
              {widget.value}
            </span>
          </div>
        ))}
      </div>

      {/* Lectures List Grid */}
      <div>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '16px',
        }}>
          <h2 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--text-primary)' }}>
            📂 Recorded Lectures
          </h2>
          {searchQuery && (
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              Found {filteredLectures.length} matches
            </span>
          )}
        </div>

        {loading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
            {[1, 2, 3].map(i => (
              <div key={i} className="skeleton" style={{ height: '180px', borderRadius: '12px' }} />
            ))}
          </div>
        ) : filteredLectures.length === 0 ? (
          <div className="glass-card" style={{
            padding: '64px 32px',
            textAlign: 'center',
            background: 'transparent',
            borderStyle: 'dashed',
          }}>
            <GraduationCap size={40} style={{ color: 'var(--text-muted)', margin: '0 auto 16px' }} />
            <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '8px' }}>
              {searchQuery ? 'No lectures found' : 'Ready to begin'}
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginBottom: '20px' }}>
              {searchQuery
                ? 'Try a different search term or query'
                : 'Your lectures list is empty. Start recording your classroom audio right away.'}
            </p>
            {!searchQuery && (
              <Link href="/record" style={{ textDecoration: 'none' }}>
                <button className="btn-primary">
                  <Plus size={14} />
                  Start Recording
                </button>
              </Link>
            )}
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
            gap: '16px',
          }}>
            {filteredLectures.map((lecture, index) => (
              <Link
                href={`/lecture/${lecture.id}`}
                key={lecture.id}
                style={{ textDecoration: 'none', animationDelay: `${index * 0.05}s` }}
                className="animate-fade-in"
              >
                <div className="glass-card" style={{
                  padding: '20px',
                  cursor: 'pointer',
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}>
                  <div>
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      marginBottom: '8px',
                    }}>
                      <span className={`badge ${statusColors[lecture.status] || 'badge-blue'}`}>
                        {lecture.status}
                      </span>
                      <button
                        className="btn-icon"
                        style={{ width: '28px', height: '28px', borderRadius: '6px' }}
                        onClick={(e) => handleDelete(lecture.id, e)}
                        title="Delete session"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>

                    <h3 style={{
                      fontSize: '14px',
                      fontWeight: '700',
                      color: 'var(--text-primary)',
                      lineHeight: '1.4',
                    }}>
                      {lecture.title}
                    </h3>

                    {lecture.summary && (
                      <p style={{
                        fontSize: '12px',
                        color: 'var(--text-secondary)',
                        lineHeight: '1.5',
                        marginTop: '6px',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}>
                        {typeof lecture.summary === 'string' ? lecture.summary : lecture.summary?.quick}
                      </p>
                    )}
                  </div>

                  <div>
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      fontSize: '11px',
                      color: 'var(--text-muted)',
                      paddingTop: '8px',
                      borderTop: '1px solid var(--border-color)',
                    }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                        <Calendar size={11} />
                        {formatDate(lecture.createdAt)}
                      </span>
                      {lecture.duration > 0 && (
                        <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                          <Clock size={11} />
                          {formatDuration(lecture.duration)}
                        </span>
                      )}
                    </div>

                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      marginTop: '8px',
                      flexWrap: 'wrap',
                    }}>
                      {lecture.notes && <span className="badge badge-purple" style={{ fontSize: '10px', padding: '2px 6px' }}><FileText size={8} /> Notes</span>}
                      {lecture.flashcards && <span className="badge badge-blue" style={{ fontSize: '10px', padding: '2px 6px' }}><BookOpen size={8} /> Cards</span>}
                      {lecture.quiz && <span className="badge badge-green" style={{ fontSize: '10px', padding: '2px 6px' }}><BrainCircuit size={8} /> Quiz</span>}
                      <ChevronRight size={12} style={{ marginLeft: 'auto', color: 'var(--text-muted)' }} />
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <style jsx global>{`
        @media (max-width: 768px) {
          .metrics-grid {
            grid-template-columns: 1fr 1fr !important;
          }
          .metric-card {
            border-right: none !important;
            border-bottom: 1px solid var(--border-color);
          }
          .metric-card:nth-child(2n) {
            border-left: 1px solid var(--border-color);
          }
        }
      `}</style>
    </div>
  );
}
