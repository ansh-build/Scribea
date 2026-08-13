/**
 * Audio Recorder Module
 * Handles mic + system audio recording using MediaRecorder API.
 */

export class AudioRecorder {
  constructor() {
    this.mediaRecorder = null;
    this.audioChunks = [];
    this.stream = null;
    this.startTime = null;
    this.pausedDuration = 0;
    this.pauseStart = null;
    this.state = 'inactive'; // inactive, recording, paused, stopping
    this.onDataAvailable = null;
    this.onUnexpectedStop = null; // Callback when recording stops unexpectedly
    this.analyser = null;
    this.audioContext = null;
    this.dataArray = null;
    this._displayStream = null; // Store display stream for cleanup
  }

  /**
   * Request mic audio access
   */
  async getMicStream() {
    return await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        sampleRate: 44100,
      }
    });
  }

  /**
   * Request system audio via screen share
   * Note: Not all browsers support audio-only screen capture.
   */
  async getSystemAudioStream() {
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,  // Some browsers require video to be true
        audio: true,
      });

      const audioTracks = displayStream.getAudioTracks();
      if (audioTracks.length === 0) {
        // No audio shared — stop everything and return null
        displayStream.getTracks().forEach(track => track.stop());
        return null;
      }

      // IMPORTANT: Disable video tracks instead of stopping them.
      // Stopping video tracks from getDisplayMedia causes Chrome to end the
      // entire capture session (including audio), which auto-stops the recording.
      displayStream.getVideoTracks().forEach(track => {
        track.enabled = false;
      });

      // Store the full display stream so we can stop ALL tracks during cleanup
      this._displayStream = displayStream;

      // Return an audio-only stream for recording
      return new MediaStream(audioTracks);
    } catch {
      return null;
    }
  }

  /**
   * Start recording. Mode can be 'mic', 'system', or 'both'
   */
  async start(mode = 'mic') {
    this.audioChunks = [];
    let streams = [];

    if (mode === 'mic' || mode === 'both') {
      const micStream = await this.getMicStream();
      streams.push(micStream);
    }

    if (mode === 'system' || mode === 'both') {
      const sysStream = await this.getSystemAudioStream();
      if (sysStream) {
        streams.push(sysStream);
      }
    }

    if (streams.length === 0) {
      throw new Error('No audio streams available');
    }

    // Combine streams if multiple
    if (streams.length > 1) {
      this.audioContext = new AudioContext();
      const destination = this.audioContext.createMediaStreamDestination();

      streams.forEach(stream => {
        const source = this.audioContext.createMediaStreamSource(stream);
        source.connect(destination);
      });

      this.stream = destination.stream;
    } else {
      this.stream = streams[0];
      this.audioContext = new AudioContext();
    }

    // Setup analyser for waveform visualization
    const source = this.audioContext.createMediaStreamSource(this.stream);
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 256;
    source.connect(this.analyser);
    this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);

    // Create MediaRecorder
    const mimeType = this.getSupportedMimeType();
    this.mediaRecorder = new MediaRecorder(this.stream, {
      mimeType,
      audioBitsPerSecond: 128000,
    });

    // Collect audio data in chunks (every 5 seconds for transcription)
    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        this.audioChunks.push(event.data);
        if (this.onDataAvailable) {
          this.onDataAvailable(event.data);
        }
      }
    };

    // Detect unexpected MediaRecorder stop (e.g., browser ended the stream)
    this.mediaRecorder.onstop = () => {
      if (this.state === 'recording' || this.state === 'paused') {
        this._handleUnexpectedStop('Recording stopped unexpectedly');
      }
    };

    this.mediaRecorder.start(5000); // Collect data every 5 seconds
    this.startTime = Date.now();
    this.pausedDuration = 0;
    this.state = 'recording';

    // Store all streams for cleanup
    this._allStreams = streams;

    // Listen for audio tracks ending unexpectedly (e.g., user stops sharing
    // tab, permission revoked, or audio device disconnected)
    this._allStreams.forEach(stream => {
      stream.getAudioTracks().forEach(track => {
        track.addEventListener('ended', () => {
          if (this.state === 'recording' || this.state === 'paused') {
            this._handleUnexpectedStop('Audio source disconnected');
          }
        });
      });
    });
  }

  /**
   * Handle unexpected recording stop and notify via callback
   */
  _handleUnexpectedStop(reason) {
    if (this.onUnexpectedStop) {
      this.onUnexpectedStop(reason);
    }
    this.cleanup();
  }

  /**
   * Get a supported MIME type for recording
   */
  getSupportedMimeType() {
    const types = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
      'audio/mp4',
    ];
    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) return type;
    }
    return 'audio/webm';
  }

  /**
   * Pause recording
   */
  pause() {
    if (this.mediaRecorder && this.state === 'recording') {
      this.mediaRecorder.pause();
      this.pauseStart = Date.now();
      this.state = 'paused';
    }
  }

  /**
   * Resume recording
   */
  resume() {
    if (this.mediaRecorder && this.state === 'paused') {
      this.mediaRecorder.resume();
      if (this.pauseStart) {
        this.pausedDuration += Date.now() - this.pauseStart;
        this.pauseStart = null;
      }
      this.state = 'recording';
    }
  }

  /**
   * Stop recording and return the audio blob
   */
  stop() {
    return new Promise((resolve) => {
      if (!this.mediaRecorder || this.state === 'inactive') {
        resolve(null);
        return;
      }

      // Mark as 'stopping' so the unexpected-stop handler doesn't double-fire
      this.state = 'stopping';

      this.mediaRecorder.onstop = () => {
        const mimeType = this.getSupportedMimeType();
        const audioBlob = new Blob(this.audioChunks, { type: mimeType });
        this.cleanup();
        resolve(audioBlob);
      };

      this.mediaRecorder.stop();
    });
  }

  /**
   * Get elapsed recording time in seconds (excluding paused duration)
   */
  getElapsedTime() {
    if (!this.startTime) return 0;
    const now = this.state === 'paused' ? this.pauseStart : Date.now();
    return Math.floor((now - this.startTime - this.pausedDuration) / 1000);
  }

  /**
   * Get waveform data for visualization
   */
  getWaveformData() {
    if (!this.analyser || !this.dataArray) return new Uint8Array(0);
    this.analyser.getByteFrequencyData(this.dataArray);
    return this.dataArray;
  }

  /**
   * Cleanup all streams and resources
   */
  cleanup() {
    this.state = 'inactive';
    if (this._allStreams) {
      this._allStreams.forEach(stream => {
        stream.getTracks().forEach(track => track.stop());
      });
    }
    // Stop the full display stream (including disabled video tracks)
    if (this._displayStream) {
      this._displayStream.getTracks().forEach(track => track.stop());
      this._displayStream = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close();
    }
    this.mediaRecorder = null;
    this.stream = null;
    this.analyser = null;
    this.audioContext = null;
  }
}
