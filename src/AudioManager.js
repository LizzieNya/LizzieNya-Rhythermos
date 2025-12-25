import { SONG_DATA } from './SongData.js';

export class AudioManager {
  constructor() {
    this.audioContext = null;
    this.masterGain = null;
    this.isPlaying = false;
    this.startTime = 0;
    this.scheduledNotes = new Set();
  }

  init() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    this.audioContext = new AudioContext();
    this.masterGain = this.audioContext.createGain();
    this.masterGain.gain.value = 0.6;
    this.masterGain.connect(this.audioContext.destination);
  }

  start() {
    if (!this.audioContext) this.init();
    if (this.audioContext.state === 'suspended') this.audioContext.resume();
    
    this.isPlaying = true;
    this.startTime = this.audioContext.currentTime + 0.1; 
    this.scheduledNotes.clear();
    
    this.scheduleNext();
  }
  
  scheduleNext() {
    if (!this.isPlaying) return;
    
    const lookahead = 0.15; 
    const currentTime = this.audioContext.currentTime;
    const songTime = currentTime - this.startTime;
    
    SONG_DATA.tracks.forEach((note, index) => {
        // Optimization: In real app, tracks should be sorted and we only check range
        // For now, this is fine for short songs
        if (note.time >= songTime && note.time < songTime + lookahead) {
            const id = `${index}_${note.time}`;
            if(!this.scheduledNotes.has(id)){
                this.playNote(note.time + this.startTime, note.freq, note.duration, note.type);
                this.scheduledNotes.add(id);
            }
        }
    });

    requestAnimationFrame(() => this.scheduleNext());
  }

  playNote(time, freq, duration, type) {
    if (!isFinite(freq)) return;
    const osc = this.audioContext.createOscillator();
    const gain = this.audioContext.createGain();
    
    osc.frequency.value = freq;
    
    if (type === 'melody') {
        osc.type = 'sawtooth';
        // Pluck envelope
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(0.15, time + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
    } else {
        osc.type = 'square';
        // Bass envelope
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(0.3, time + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
    }

    osc.connect(gain);
    gain.connect(this.masterGain);
    
    osc.start(time);
    osc.stop(time + duration + 0.1);
  }

  getSongTime() {
    if(!this.audioContext) return 0;
    return Math.max(0, this.audioContext.currentTime - this.startTime);
  }
}
