'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { getAllLectures, deleteLecture } from '@/lib/db';
import {
  Search, BookOpen, Trash2, Clock, Calendar,
  ChevronRight, Filter, FileText, Play, Download
} from 'lucide-react';

export default function LibraryPage() {
  const [lectures, setLectures] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // all, completed, processing
  const [sortBy, setSortBy] = useState('newest'); // newest, oldest, longest
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLectures();
  }, []);

  async function loadLectures() {
    try {
      const data = await getAllLectures();
      setLectures(data);
    } catch (err) {
      console.error('Failed to load library:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id, e) {
    e.preventDefault();
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this lecture from your library?')) {
      await deleteLecture(id);
      setLectures(prev => prev.filter(l => l.id !== id));
    }
  }

  const processedLectures = lectures
    .filter(l => {
      const matchesSearch = l.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (l.transcript && l.transcript.toLowerCase().includes(searchQuery.toLowerCase()));
      
      if (filterStatus === 'all') return matchesSearch;
      if (filterStatus === 'completed') return matchesSearch && l.notes;
      if (filterStatus === 'processing') return matchesSearch && !l.notes;
      return matchesSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.createdAt) - new Date(a.createdAt);
      if (sortBy === 'oldest') return new Date(a.createdAt) - new Date(b.createdAt);
      if (sortBy === 'longest') return (b.duration || 0) - (a.duration || 0);
      return 0;
    });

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

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px', padding: '12px 0' }}>
      
      {/* Title block */}
      <div>
        <h1 style={{ fontSize: '22px', fontWeight: '800', letterSpacing: '-0.5px' }}>
          📚 Lecture Library
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginTop: '2px' }}>
          All your recorded archives, auto-transcripts, and compiled study materials.
        </p>
      </div>

      {/* Control Panel: Search & Filters */}
      <div className="glass-card" style={{ padding: '16px', display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flex: 1, minWidth: '260px', position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            className="input-glass"
            placeholder="Search lectures, topics, transcripts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingLeft: '34px', height: '36px' }}
          />
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-secondary)' }}>
            <Filter size={12} />
            <span>Status:</span>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              style={{
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                color: 'var(--text-primary)',
                padding: '4px 8px',
                outline: 'none',
                fontSize: '11px',
                cursor: 'pointer'
              }}
            >
              <option value="all">All Lectures</option>
              <option value="completed">Completed Notes</option>
              <option value="processing">No Notes Compiled</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-secondary)', marginLeft: '8px' }}>
            <span>Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              style={{
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                color: 'var(--text-primary)',
                padding: '4px 8px',
                outline: 'none',
                fontSize: '11px',
                cursor: 'pointer'
              }}
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="longest">Longest Audio</option>
            </select>
          </div>
        </div>
      </div>

      {/* Grid of Lectures */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '48px' }}>
          <p style={{ color: 'var(--text-muted)' }}>Loading lecture archives...</p>
        </div>
      ) : processedLectures.length === 0 ? (
        <div className="glass-card" style={{ padding: '48px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <BookOpen size={36} style={{ color: 'var(--text-muted)', marginBottom: '12px' }} />
          <h3 style={{ fontSize: '15px', fontWeight: '600' }}>No lectures found</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '12px', marginTop: '4px', maxWidth: '300px' }}>
            Try adjusting your search filters or record a new lecture to populate the library.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
          {processedLectures.map((l) => (
            <Link key={l.id} href={`/lecture/${l.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
              <div className="glass-card" style={{
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                height: '100%',
                cursor: 'pointer',
              }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Calendar size={10} />
                      {formatDate(l.createdAt)}
                    </span>
                    <button
                      onClick={(e) => handleDelete(l.id, e)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                        padding: '4px',
                        borderRadius: '6px',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                      className="btn-icon"
                      title="Delete archive"
                    >
                      <Trash2 size={12} style={{ color: 'var(--error)' }} />
                    </button>
                  </div>

                  <h3 style={{ fontSize: '14px', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '8px', lineHeight: '1.4' }}>
                    {l.title}
                  </h3>

                  <p style={{
                    fontSize: '12px',
                    color: 'var(--text-secondary)',
                    lineHeight: '1.5',
                    marginBottom: '16px',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden'
                  }}>
                    {l.notes?.quickSummary || l.transcript?.slice(0, 120) || 'Transcribing in progress...'}
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '12px', borderTop: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    {l.duration > 0 && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '3px', fontSize: '10px', color: 'var(--text-muted)' }}>
                        <Clock size={10} /> {formatDuration(l.duration)}
                      </span>
                    )}
                    {l.notes && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '3px', fontSize: '10px', color: 'var(--success)' }}>
                        <FileText size={10} /> Compiled
                      </span>
                    )}
                  </div>
                  <ChevronRight size={14} style={{ color: 'var(--accent-start)' }} />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
