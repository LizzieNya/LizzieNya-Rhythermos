
export const BPM = 145; 
const BEAT_TIME = 60 / BPM;

// Frequencies
const N = {
  B2: 123.47,
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46
};

// A driving synthwave/electronic melody
const MELODY_SEQUENCE = [
  // Measure 1
  { beat: 0, note: N.E4, dur: 0.25 }, { beat: 0.5, note: N.E4, dur: 0.25 }, { beat: 1, note: N.G4, dur: 0.25 }, { beat: 1.5, note: N.E4, dur: 0.25 },
  { beat: 2, note: N.A4, dur: 0.25 }, { beat: 2.5, note: N.G4, dur: 0.25 }, { beat: 3, note: N.D5, dur: 0.25 }, { beat: 3.5, note: N.B4, dur: 0.25 },
  // Measure 2
  { beat: 4, note: N.E4, dur: 0.25 }, { beat: 4.5, note: N.E4, dur: 0.25 }, { beat: 5, note: N.G4, dur: 0.25 }, { beat: 5.5, note: N.E4, dur: 0.25 },
  { beat: 6, note: N.C5, dur: 0.25 }, { beat: 6.5, note: N.B4, dur: 0.25 }, { beat: 7, note: N.A4, dur: 0.25 }, { beat: 7.5, note: N.G4, dur: 0.25 },
];

const BASS_SEQUENCE = [
  { beat: 0, note: N.E3, dur: 0.4 }, { beat: 0.5, note: N.E3, dur: 0.4 }, { beat: 2, note: N.E3, dur: 0.4 }, { beat: 2.5, note: N.G3, dur: 0.4 },
  { beat: 4, note: N.C3, dur: 0.4 }, { beat: 4.5, note: N.C3, dur: 0.4 }, { beat: 6, note: N.D3, dur: 0.4 }, { beat: 7, note: N.B2, dur: 0.4 },
];

export const SONG_DATA = {
  bpm: BPM,
  chart: [],
  tracks: []
};

// Generate 4 loops (around 30-40 seconds of song)
// Generate longer track with variations
for(let i=0; i<200; i++) {
    const offset = i * 8; // 8 beats per loop (2 measures)
    
    // Musical Variation Logic
    let transpose = 0;
    let sequenceType = 0; // 0 = A, 1 = B
    
    // Progression every 8 loops:
    // 0-7: Base
    // 8-15: Up 5 semitones (Subdominant)
    // 16-23: Up 7 semitones (Dominant)
    // 24-31: Base Variation B
    
    const section = Math.floor(i / 8) % 4;
    if (section === 1) transpose = 5;
    if (section === 2) transpose = 7;
    if (section === 3) { transpose = 0; sequenceType = 1; }
    
    // Simple helper to shift frequency
    const shiftFreq = (freq, semitones) => freq * Math.pow(2, semitones / 12);
    
    // Audio Tracks
    MELODY_SEQUENCE.forEach(n => {
       const freq = shiftFreq(n.note, transpose);
       
       // Variation B: Change rhythm slightly or mute some notes
       if (sequenceType === 1 && Math.random() < 0.3) return; 
       
       SONG_DATA.tracks.push({ time: (offset + n.beat) * BEAT_TIME, freq: freq, duration: n.dur * BEAT_TIME, type: 'melody' });
    });
    BASS_SEQUENCE.forEach(n => {
       const freq = shiftFreq(n.note, transpose);
       SONG_DATA.tracks.push({ time: (offset + n.beat) * BEAT_TIME, freq: freq, duration: n.dur * BEAT_TIME, type: 'bass' });
    });
    
    // Chart

    // Pattern: 
    // Loop 0,1: Simple Taps
    // Loop 2,3: Introduce Lasers
    // Loop 4+: Chaos
    
    // Track active lasers for this loop iteration
    // Note: This is simplified; accurate collision needs global tracking but local is fine for generation
    let laserEndTimes = [-1, -1];

    MELODY_SEQUENCE.forEach((n, idx) => {
        const absBeat = offset + n.beat;
        const time = absBeat * BEAT_TIME;
        
        // Laser Logic (Start of beat usually)
        if (i >= 2 && n.beat % 1 === 0) {
             // Logic: If no laser, chance to start one
             // Or fixed pattern based on 'i'
             
             // Simple alternating laser pattern for demo
             // Loop 2, 6, 10... (Straight Lasers - Ground)
             if (i % 8 === 2) { 
                 if (n.beat === 0) {
                    SONG_DATA.chart.push({ time, type: 'laser', side: 0, duration: 4 * BEAT_TIME, height: 0 });
                    laserEndTimes[0] = time + 4 * BEAT_TIME;
                 }
                 if (n.beat === 4) {
                    SONG_DATA.chart.push({ time, type: 'laser', side: 1, duration: 4 * BEAT_TIME, height: 0 });
                    laserEndTimes[1] = time + 4 * BEAT_TIME;
                 }
             } 
             // Loop 3, 7... (Switching Lasers - Ground)
             else if (i % 8 === 3) {
                 if (n.beat === 0) {
                    SONG_DATA.chart.push({ time, type: 'laser', side: 0, duration: 2 * BEAT_TIME, height: 0, startX: -6, endX: -6 });
                    SONG_DATA.chart.push({ time: time + 2*BEAT_TIME, type: 'laser', side: 1, duration: 2 * BEAT_TIME, height: 0, startX: 6, endX: 6 });
                    laserEndTimes[0] = time + 2 * BEAT_TIME;
                    laserEndTimes[1] = time + 4 * BEAT_TIME;
                 }
                 if (n.beat === 4) {
                    SONG_DATA.chart.push({ time, type: 'laser', side: 1, duration: 2 * BEAT_TIME, height: 0, startX: 6, endX: 6 });
                    SONG_DATA.chart.push({ time: time + 2*BEAT_TIME, type: 'laser', side: 0, duration: 2 * BEAT_TIME, height: 0, startX: -6, endX: -6 });
                    laserEndTimes[1] = time + 2 * BEAT_TIME;
                    laserEndTimes[0] = time + 4 * BEAT_TIME;
                 }
             }
             // Loop 4, 8... (AIR LASERS!)
             else if (i % 8 === 4) {
                 if (n.beat === 0) {
                    // Left Air Laser
                    SONG_DATA.chart.push({ time, type: 'laser', side: 0, duration: 4 * BEAT_TIME, height: 1, startX: -6, endX: -6 });
                    laserEndTimes[0] = time + 4 * BEAT_TIME;
                 }
                 if (n.beat === 4) {
                    // Right Air Laser
                    SONG_DATA.chart.push({ time, type: 'laser', side: 1, duration: 4 * BEAT_TIME, height: 1, startX: 6, endX: 6 });
                    laserEndTimes[1] = time + 4 * BEAT_TIME;
                 }
             }
             // Loop 5, 9... (Moving / Slanted Lasers!)
             else if (i % 8 === 5) {
                 if (n.beat === 0) {
                    // Left moves to Center
                    SONG_DATA.chart.push({ time, type: 'laser', side: 0, duration: 4 * BEAT_TIME, height: 0, startX: -6, endX: 0 });
                    laserEndTimes[0] = time + 4 * BEAT_TIME;
                 }
                 if (n.beat === 4) {
                    // Right moves to Center
                    SONG_DATA.chart.push({ time, type: 'laser', side: 1, duration: 4 * BEAT_TIME, height: 0, startX: 6, endX: 0 });
                    laserEndTimes[1] = time + 4 * BEAT_TIME;
                 }
             }
             // Loop 6: Parallel Center
             else if (i % 8 === 6) {
                  if (n.beat === 0) {
                       // Both move to center-ish
                      SONG_DATA.chart.push({ time, type: 'laser', side: 0, duration: 8 * BEAT_TIME, height: 0, startX: -6, endX: -2 }); 
                      laserEndTimes[0] = time + 8 * BEAT_TIME;
                  }
                  if (n.beat === 4) {
                      SONG_DATA.chart.push({ time, type: 'laser', side: 1, duration: 8 * BEAT_TIME, height: 0, startX: 6, endX: 2 });
                      laserEndTimes[1] = time + 8 * BEAT_TIME;
                  }
             }
             // Loop 7: 3D X-Crossing (Rise/Fall)
             else if (i % 8 === 7) {
                 if (n.beat === 0) {
                    // Left: Bottom-Left -> Top-Right
                    SONG_DATA.chart.push({ time, type: 'laser', side: 0, duration: 8 * BEAT_TIME, startHeight: 0, endHeight: 1, startX: -6, endX: 6 });
                    laserEndTimes[0] = time + 8 * BEAT_TIME;
                 }
                 if (n.beat === 0) { // Same time start
                    // Right: Top-Right -> Bottom-Left (Cross) - wait, avoid perfect collision? 
                    // Let's do parallel but opposite Vertical
                    // Right: Top-Right -> Bottom-Right
                    SONG_DATA.chart.push({ time, type: 'laser', side: 1, duration: 8 * BEAT_TIME, startHeight: 1, endHeight: 0, startX: 6, endX: -6 });
                    laserEndTimes[1] = time + 8 * BEAT_TIME;
                 }
             }
        }
        
        // Note Logic
        if (idx % 2 === 0) { 
            const lane = (idx % 4 === 0) ? 0 : 1;
            SONG_DATA.chart.push({
                time: time,
                type: 'note',
                side: lane
            });
        }
    });
}
