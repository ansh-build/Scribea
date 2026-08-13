'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { AudioRecorder } from '@/lib/audioRecorder';
import { createLecture, updateLecture } from '@/lib/db';
import {
  Mic, MicOff, Monitor, Play, Pause, Square,
  Radio, Clock, Volume2, Loader2, AlertCircle,
  CheckCircle2, Globe, Languages
} from 'lucide-react';

export default function RecordPage() {
  const router = useRouter();
  const chunkBufferRef = useRef([]);
  const elapsedTimeRef = useRef(0);
  const recorderRef = useRef(null);
  const waveformRef = useRef(null);
  const animFrameRef = useRef(null);
  const recognitionRef = useRef(null);

  const [recordingState, setRecordingState] = useState('idle'); // idle, recording, paused
  const [audioMode, setAudioMode] = useState('mic'); // mic, system, both
  const [elapsedTime, setElapsedTime] = useState(0);
  const [lectureId, setLectureId] = useState(null);
  const [transcript, setTranscript] = useState('');
  const [transcriptChunks, setTranscriptChunks] = useState([]);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [error, setError] = useState(null);
  const [lectureTitle, setLectureTitle] = useState('');
  const [language, setLanguage] = useState('en-IN'); // en-IN, hi-IN, auto
  const [interimText, setInterimText] = useState('');
  const [speechSupported, setSpeechSupported] = useState(true);

  // Check Web Speech API support
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechSupported(false);
    }
  }, []);

  // Timer effect
  useEffect(() => {
    let interval;
    if (recordingState === 'recording') {
      interval = setInterval(() => {
        if (recorderRef.current) {
          const t = recorderRef.current.getElapsedTime();
          elapsedTimeRef.current = t;
          setElapsedTime(t);
        }
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [recordingState]);

  // Waveform animation
  useEffect(() => {
    if (recordingState === 'recording' && waveformRef.current) {
      const canvas = waveformRef.current;
      const ctx = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;

      function draw() {
        if (!recorderRef.current || recorderRef.current.state !== 'recording') return;

        const data = recorderRef.current.getWaveformData();
        ctx.clearRect(0, 0, width, height);

        const barCount = 48;
        const barWidth = width / barCount - 2;
        const step = Math.floor(data.length / barCount);

        const gradient = ctx.createLinearGradient(0, height, 0, 0);
        gradient.addColorStop(0, '#4f46e5');
        gradient.addColorStop(1, '#818cf8');
        ctx.fillStyle = gradient;

        for (let i = 0; i < barCount; i++) {
          const value = data[i * step] || 0;
          const barHeight = (value / 255) * height * 0.85;

          ctx.beginPath();
          ctx.roundRect(
            i * (barWidth + 2),
            height - barHeight,
            barWidth,
            barHeight,
            [3, 3, 0, 0]
          );
          ctx.fill();
        }

        animFrameRef.current = requestAnimationFrame(draw);
      }

      draw();
    } else {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
    }
    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
    };
  }, [recordingState]);

  // drawWaveform is now inlined in the useEffect above to avoid stale closure issues

  // Initialize Web Speech API
  function startSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Web Speech API is not supported in this browser. Please use Chrome or Edge.');
      return null;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    // Set language
    if (language === 'auto') {
      // Use en-IN which handles Hinglish well
      recognition.lang = 'en-IN';
    } else {
      recognition.lang = language;
    }

    let chunkIndex = 0;

    recognition.onresult = (event) => {
      setIsTranscribing(true);
      let finalText = '';
      let interim = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalText += result[0].transcript;
        } else {
          interim += result[0].transcript;
        }
      }

      setInterimText(interim);

      if (finalText.trim()) {
        const chunk = {
          text: finalText.trim(),
          timestamp: formatTime(elapsedTimeRef.current),
          index: chunkIndex++,
        };

        setTranscriptChunks(prev => [...prev, chunk]);
        setTranscript(prev => prev + (prev ? ' ' : '') + chunk.text);
        setInterimText('');
      }

      setIsTranscribing(false);
    };

    recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      if (event.error === 'not-allowed') {
        setError('Microphone access denied. Please allow microphone permissions.');
      } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
        // Auto-restart on recoverable errors
        console.log('Restarting speech recognition after error:', event.error);
      }
    };

    recognition.onend = () => {
      // Auto-restart if still recording (recognition can stop on its own)
      if (recorderRef.current && recorderRef.current.state === 'recording') {
        try {
          recognition.start();
        } catch (e) {
          // Ignore if already started
        }
      }
    };

    return recognition;
  }

  // Start recording
  async function handleStart() {
    try {
      setError(null);
      setTranscript('');
      setTranscriptChunks([]);
      setInterimText('');

      const recorder = new AudioRecorder();

      // Handle unexpected recording stop (e.g., audio source disconnected,
      // user stopped sharing screen, or browser ended the capture)
      recorder.onUnexpectedStop = (reason) => {
        console.warn('Recording stopped unexpectedly:', reason);
        if (recognitionRef.current) {
          try { recognitionRef.current.stop(); } catch (e) { /* ignore */ }
          recognitionRef.current = null;
        }
        recorderRef.current = null;
        setRecordingState('idle');
        setError(`Recording stopped: ${reason}. Please check your audio source and try again.`);
      };

      await recorder.start(audioMode);
      recorderRef.current = recorder;

      // Start Web Speech API for transcription (non-critical — recording
      // continues even if speech recognition fails to start)
      try {
        const recognition = startSpeechRecognition();
        if (recognition) {
          recognition.start();
          recognitionRef.current = recognition;
        }
      } catch (speechErr) {
        console.warn('Speech recognition failed to start:', speechErr);
      }

      // Create lecture in DB
      const lecture = await createLecture({
        title: lectureTitle || undefined,
        platform: 'manual',
      });
      setLectureId(lecture.id);
      setRecordingState('recording');
    } catch (err) {
      console.error('Recording failed:', err);
      // Clean up recorder if it was already started
      if (recorderRef.current) {
        recorderRef.current.cleanup();
        recorderRef.current = null;
      }
      setError(err.message || 'Failed to access microphone. Please allow microphone permissions.');
    }
  }


  // Pause/Resume
  function handlePauseResume() {
    if (!recorderRef.current) return;
    if (recordingState === 'recording') {
      recorderRef.current.pause();
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch (e) { /* ignore */ }
      }
      setRecordingState('paused');
    } else if (recordingState === 'paused') {
      recorderRef.current.resume();
      if (recognitionRef.current) {
        try { recognitionRef.current.start(); } catch (e) { /* ignore */ }
      }
      setRecordingState('recording');
    }
  }

  // Stop recording
  async function handleStop() {
    if (!recorderRef.current) return;

    // Stop speech recognition
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch (e) { /* ignore */ }
      recognitionRef.current = null;
    }

    const audioBlob = await recorderRef.current.stop();
    recorderRef.current = null;
    setRecordingState('idle');

    // Update lecture in DB
    if (lectureId) {
      const fullTranscript = transcriptChunks.map(c => c.text).join(' ');
      await updateLecture(lectureId, {
        status: 'completed',
        duration: elapsedTime,
        transcript: fullTranscript || transcript,
        transcriptChunks,
      });

      // Navigate to the lecture detail page
      router.push(`/lecture/${lectureId}`);
    }
  }

  function formatTime(seconds) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }

  const audioModes = [
    { id: 'mic', label: 'Microphone', icon: Mic, desc: 'Record from your mic' },
    { id: 'system', label: 'System Audio', icon: Monitor, desc: 'Record system/tab audio' },
    { id: 'both', label: 'Both', icon: Volume2, desc: 'Mic + System audio combined' },
  ];

  const languages = [
    { id: 'en-IN', label: 'English', flag: '🇬🇧' },
    { id: 'hi-IN', label: 'Hindi', flag: '🇮🇳' },
    { id: 'auto', label: 'Hinglish', flag: '🌐' },
  ];

  return (
    <div className="animate-fade-in" style={{ maxWidth: '800px', margin: '0 auto' }}>
      {/* Title */}
      <div style={{ textAlign: 'center', marginBottom: '32px' }}>
        <h1 style={{ fontSize: '28px', fontWeight: '700', marginBottom: '8px' }}>
          🎙️ <span className="gradient-text">Record Lecture</span>
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
          Record your online class and get AI-powered notes automatically
        </p>
        {/* Free transcription badge */}
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          marginTop: '8px',
          padding: '4px 12px',
          borderRadius: '999px',
          background: 'rgba(16, 185, 129, 0.1)',
          border: '1px solid rgba(16, 185, 129, 0.2)',
          fontSize: '11px',
          color: '#34d399',
          fontWeight: '600',
        }}>
          <CheckCircle2 size={12} />
          Free Real-Time Transcription • No API Key Required
        </div>
      </div>

      {!speechSupported && (
        <div style={{
          padding: '16px',
          borderRadius: '12px',
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.2)',
          color: '#f87171',
          fontSize: '13px',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          marginBottom: '24px',
        }}>
          <AlertCircle size={18} />
          <div>
            <strong>Browser not supported.</strong> Web Speech API is required for live transcription.
            Please use <strong>Google Chrome</strong> or <strong>Microsoft Edge</strong>.
          </div>
        </div>
      )}

      {/* Lecture Title Input */}
      {recordingState === 'idle' && (
        <div style={{ marginBottom: '24px' }}>
          <input
            className="input-glass"
            placeholder="Lecture title (optional) — e.g., 'Physics Ch.4 - Waves'"
            value={lectureTitle}
            onChange={(e) => setLectureTitle(e.target.value)}
            style={{ textAlign: 'center', fontSize: '15px', padding: '14px' }}
          />
        </div>
      )}

      {/* Audio Mode + Language Selection */}
      {recordingState === 'idle' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginBottom: '24px' }}>
          {/* Audio Source */}
          <div>
            <p style={{
              fontSize: '13px',
              fontWeight: '600',
              color: 'var(--text-secondary)',
              marginBottom: '10px',
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
            }}>
              Audio Source
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
              {audioModes.map((mode) => {
                const Icon = mode.icon;
                const isSelected = audioMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    onClick={() => setAudioMode(mode.id)}
                    className="glass-card"
                    style={{
                      padding: '16px 12px',
                      cursor: 'pointer',
                      textAlign: 'center',
                      border: isSelected
                        ? '2px solid var(--accent-start)'
                        : '1px solid var(--border-color)',
                      background: isSelected
                        ? 'rgba(124, 58, 237, 0.1)'
                        : 'var(--glass-bg)',
                    }}
                  >
                    <Icon
                      size={24}
                      style={{
                        margin: '0 auto 8px',
                        color: isSelected ? 'var(--accent-start)' : 'var(--text-muted)',
                      }}
                    />
                    <div style={{
                      fontSize: '13px',
                      fontWeight: '600',
                      color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}>
                      {mode.label}
                    </div>
                    <div style={{
                      fontSize: '11px',
                      color: 'var(--text-muted)',
                      marginTop: '4px',
                    }}>
                      {mode.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Language Selector */}
          <div>
            <p style={{
              fontSize: '13px',
              fontWeight: '600',
              color: 'var(--text-secondary)',
              marginBottom: '10px',
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}>
              <Languages size={14} />
              Transcription Language
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
              {languages.map((lang) => {
                const isSelected = language === lang.id;
                return (
                  <button
                    key={lang.id}
                    onClick={() => setLanguage(lang.id)}
                    className="glass-card"
                    style={{
                      padding: '12px',
                      cursor: 'pointer',
                      textAlign: 'center',
                      border: isSelected
                        ? '2px solid var(--accent-start)'
                        : '1px solid var(--border-color)',
                      background: isSelected
                        ? 'rgba(124, 58, 237, 0.1)'
                        : 'var(--glass-bg)',
                    }}
                  >
                    <div style={{ fontSize: '20px', marginBottom: '4px' }}>{lang.flag}</div>
                    <div style={{
                      fontSize: '12px',
                      fontWeight: '600',
                      color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}>
                      {lang.label}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Recording UI */}
      <div className="glass-card" style={{
        padding: '32px',
        textAlign: 'center',
      }}>
        {/* Timer Display */}
        <div style={{
          fontSize: '56px',
          fontWeight: '300',
          fontFamily: 'var(--font-geist-mono), monospace',
          letterSpacing: '2px',
          marginBottom: '8px',
          color: recordingState === 'recording' ? 'var(--recording-pulse)' : 'var(--text-primary)',
        }}>
          {formatTime(elapsedTime)}
        </div>

        {/* Status */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          marginBottom: '24px',
          fontSize: '14px',
          color: 'var(--text-secondary)',
        }}>
          {recordingState === 'recording' && (
            <>
              <span className="recording-dot" />
              <span>Recording...</span>
              {isTranscribing && (
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--accent-start)' }}>
                  <Loader2 size={14} className="animate-spin" style={{ animation: 'spin 1s linear infinite' }} />
                  Transcribing
                </span>
              )}
            </>
          )}
          {recordingState === 'paused' && (
            <>
              <Pause size={14} />
              <span>Paused</span>
            </>
          )}
          {recordingState === 'idle' && (
            <>
              <Radio size={14} />
              <span>Ready to record</span>
            </>
          )}
        </div>

        {/* Waveform Canvas */}
        {recordingState !== 'idle' && (
          <div style={{
            marginBottom: '24px',
            background: 'var(--bg-secondary)',
            borderRadius: '12px',
            padding: '12px',
            border: '1px solid var(--border-color)',
          }}>
            <canvas
              ref={waveformRef}
              width={700}
              height={100}
              style={{ width: '100%', height: '100px', display: 'block' }}
            />
          </div>
        )}

        {/* Control Buttons */}
        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
          {recordingState === 'idle' ? (
            <button
              className="btn-primary"
              onClick={handleStart}
              disabled={!speechSupported}
              style={{ padding: '16px 40px', fontSize: '16px' }}
            >
              <Mic size={20} />
              Start Recording
            </button>
          ) : (
            <>
              <button className="btn-secondary" onClick={handlePauseResume} style={{ padding: '14px 28px' }}>
                {recordingState === 'paused' ? <Play size={18} /> : <Pause size={18} />}
                {recordingState === 'paused' ? 'Resume' : 'Pause'}
              </button>
              <button className="btn-danger" onClick={handleStop} style={{ padding: '14px 28px' }}>
                <Square size={18} />
                Stop & Generate Notes
              </button>
            </>
          )}
        </div>

        {/* Error */}
        {error && (
          <div style={{
            marginTop: '16px',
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
            {error}
          </div>
        )}
      </div>

      {/* Live Transcript */}
      {(transcriptChunks.length > 0 || interimText) && (
        <div className="glass-card animate-slide-up" style={{ marginTop: '24px', padding: '24px' }}>
          <h3 style={{
            fontSize: '16px',
            fontWeight: '600',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}>
            📝 Live Transcript
            <span style={{
              fontSize: '10px',
              padding: '2px 8px',
              borderRadius: '999px',
              background: 'rgba(16, 185, 129, 0.12)',
              color: '#34d399',
              fontWeight: '600',
            }}>
              Web Speech API
            </span>
          </h3>

          <div style={{
            maxHeight: '300px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}>
            {transcriptChunks.map((chunk, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  gap: '12px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'var(--bg-card)',
                }}
              >
                <span style={{
                  fontSize: '11px',
                  fontWeight: '600',
                  color: 'var(--accent-start)',
                  fontFamily: 'monospace',
                  minWidth: '50px',
                  paddingTop: '2px',
                }}>
                  {chunk.timestamp}
                </span>
                <span style={{
                  fontSize: '14px',
                  color: 'var(--text-secondary)',
                  lineHeight: '1.5',
                }}>
                  {chunk.text}
                </span>
              </div>
            ))}

            {/* Interim (live typing) text */}
            {interimText && (
              <div
                style={{
                  display: 'flex',
                  gap: '12px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'var(--bg-card)',
                  opacity: 0.6,
                }}
              >
                <span style={{
                  fontSize: '11px',
                  fontWeight: '600',
                  color: 'var(--accent-start)',
                  fontFamily: 'monospace',
                  minWidth: '50px',
                  paddingTop: '2px',
                }}>
                  ...
                </span>
                <span style={{
                  fontSize: '14px',
                  color: 'var(--text-muted)',
                  lineHeight: '1.5',
                  fontStyle: 'italic',
                }}>
                  {interimText}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
