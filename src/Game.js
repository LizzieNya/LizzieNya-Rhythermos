import * as THREE from 'three';
import { AudioManager } from './AudioManager.js';
import { InputManager, ACTION_CONFIG } from './InputManager.js';
import { SONG_DATA, BPM } from './SongData.js';

export class Game {
  constructor() {
    this.audioManager = new AudioManager();
    this.inputManager = new InputManager();
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(80, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    
    // Game State
    this.notes = [];
    this.lasers = [];
    this.particles = []; // Particle System
    this.score = 0;
    this.combo = 0;
    this.isPlaying = false;
    this.gameSpeed = 40; // Units per second
    
    // Camera State
    this.cameraBaseZ = 0;
    this.cameraOffset = new THREE.Vector3(0, 4, 8); // Offset relative to player position
    this.cameraTargetLook = new THREE.Vector3(0, 0, -20);
    this.swerveOffset = 0; // Current horizontal offset from swerving
    this.magnetX = null; // Target X from active lasers (Auto-aim)
    this.magnetY = null; // Target Y (Vertical Lock)
    this.magnetYaw = 0; // Target Yaw from active lasers
    this.magnetPitch = 0; // Target Pitch
    this.shipYaw = 0; // Current Yaw
    this.shipPitch = 0;
    this.cameraShake = 0;
    
    // Vertical State
    this.verticalOffset = 0;
    this.verticalTarget = 0; // 0 = Ground, 4 = Air
  }

  init() {
    document.body.appendChild(this.renderer.domElement);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(0x050510);
    
    // Environment
    this.createEnvironment();
    
    // Player Ship/Cursor
    this.createPlayer();
    
    // Input
    this.inputManager.on('press', (d) => this.handleInput(d.actionIndex));
    this.inputManager.on('anykey', () => { if(!this.isPlaying) this.start(); });
    
    // UI
    this.createUI();
    
    window.addEventListener('resize', () => {
        this.camera.aspect = window.innerWidth/window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
    
    this.animate();
  }
  
  createEnvironment() {
      // 1. Moving Grid Tunnel (Floor)
      const gridGeo = new THREE.PlaneGeometry(200, 1000, 40, 200);
      const gridMat = new THREE.MeshBasicMaterial({ 
          color: 0xff00ff, 
          wireframe: true,
          transparent: true,
          opacity: 0.2
      });
      this.grid = new THREE.Mesh(gridGeo, gridMat);
      this.grid.rotation.x = -Math.PI/2;
      this.grid.position.y = -2;
      this.grid.position.z = -250;
      this.scene.add(this.grid);
      
      // 2. Ceiling Grid (Mirrored, lighter color)
      this.gridCeil = new THREE.Mesh(gridGeo, new THREE.MeshBasicMaterial({
          color: 0x00ffff,
          wireframe: true,
          transparent: true,
          opacity: 0.1
      }));
      this.gridCeil.rotation.x = -Math.PI/2;
      this.gridCeil.position.y = 20;
      this.gridCeil.position.z = -250;
      this.scene.add(this.gridCeil);
      
      // 3. Retro Sun (Horizon)
      const sunGeo = new THREE.CircleGeometry(40, 32);
      const sunMat = new THREE.MeshBasicMaterial({ color: 0xffaa00, transparent: true, opacity: 0.8 });
      this.sun = new THREE.Mesh(sunGeo, sunMat);
      this.sun.position.set(0, 10, -150);
      this.scene.add(this.sun);
      
      // Sun Glow Ring
      const ringGeo = new THREE.RingGeometry(40, 45, 32);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xff0055, side: THREE.DoubleSide, transparent: true, opacity: 0.5 });
      this.sunRing = new THREE.Mesh(ringGeo, ringMat);
      this.sunRing.position.set(0, 10, -151);
      this.scene.add(this.sunRing);

      // 4. Starfield / Particles
      const starsGeo = new THREE.BufferGeometry();
      const count = 3000;
      const pos = new Float32Array(count * 3);
      for(let i=0; i<count*3; i++) {
          pos[i] = (Math.random() - 0.5) * 600;
      }
      starsGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const starsMat = new THREE.PointsMaterial({color: 0xffffff, size: 0.6});
      this.stars = new THREE.Points(starsGeo, starsMat);
      this.scene.add(this.stars);
  }
  
  createPlayer() {
      this.shipGroup = new THREE.Group();
      
      // Judgement Line
      const judgementGeo = new THREE.BoxGeometry(16, 0.2, 0.4);
      const judgementMat = new THREE.MeshBasicMaterial({ 
          color: 0x00ffff,
          transparent: true,
          opacity: 0.8
      });
      const judgementLine = new THREE.Mesh(judgementGeo, judgementMat);
      this.shipGroup.add(judgementLine);
      
      // Main Body (More visible - solid core with wireframe shell)
      const bodyGeo = new THREE.ConeGeometry(1.0, 3, 4);
      const bodyMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.rotation.x = -Math.PI/2;
      body.position.y = 0.5; // Slightly elevated
      this.shipGroup.add(body);
      
      // Wireframe Shell
      const shell = new THREE.Mesh(
          new THREE.ConeGeometry(1.2, 3.2, 4),
          new THREE.MeshBasicMaterial({ color: 0x00ffff, wireframe: true })
      );
      shell.rotation.x = -Math.PI/2;
      shell.position.y = 0.5;
      this.shipGroup.add(shell);
      
      // Engine Glow
      const glow = new THREE.Mesh(
          new THREE.SphereGeometry(0.6),
          new THREE.MeshBasicMaterial({ color: 0x00ffff })
      );
      this.shipGroup.add(glow);
      
      
      this.scene.add(this.shipGroup);
  }
  
  createUI() {
    this.uiScore = document.createElement('div');
    this.uiScore.style.cssText = "position:absolute; top:20px; right:40px; color:white; font-family:monospace; font-size:40px; text-shadow: 0 0 10px #fff;";
    this.uiScore.innerText = "0000000";
    document.body.appendChild(this.uiScore);
    
    this.uiCombo = document.createElement('div');
    this.uiCombo.style.cssText = "position:absolute; bottom:20px; left:50%; transform:translateX(-50%); color:white; font-family:monospace; font-size:60px; text-align:center; opacity:0; transition: opacity 0.1s;";
    this.uiCombo.innerText = "KOMBO!";
    document.body.appendChild(this.uiCombo);

    this.uiOverlay = document.createElement('div');
    this.uiOverlay.style.cssText = "position:absolute; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.5); display:flex; justify-content:center; align-items:center; color:white; font-family:monospace; font-size:30px; pointer-events:none;";
    this.uiOverlay.innerText = "PRESS ANY KEY TO START";
    document.body.appendChild(this.uiOverlay);
  }
  
  start() {
      if(this.isPlaying) return;
      this.isPlaying = true;
      this.uiOverlay.style.display = 'none';
      this.audioManager.start();
      
      // Pre-spawn objects based on Song Data
      this.spawnSongObjects();
  }
  
  spawnSongObjects() {
      SONG_DATA.chart.forEach(event => {
          if (event.type === 'note') {
              this.createNote(event);
          } else if (event.type === 'laser') {
              this.createLaser(event);
          }
      });
  }
  
  createNote(data) {
      // Visual
      const geo = new THREE.BoxGeometry(2, 1, 1);
      const color = ACTION_CONFIG[data.side].color;
      const mat = new THREE.MeshBasicMaterial({ color: color, wireframe: false }); // Filled looks better for neon
      const mesh = new THREE.Mesh(geo, mat);
      
      // Wireframe overlay
      const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(geo),
          new THREE.LineBasicMaterial({ color: 0xffffff })
      );
      mesh.add(edges);
      
      // Position will be set in update loop relative to camera Z
      // Initial Static Position matching Time
      const zPos = -(data.time * this.gameSpeed);
      mesh.position.set(data.side === 0 ? -3 : 3, 0, zPos);
      
      this.scene.add(mesh);
      this.notes.push({ mesh, data, active: true, hit: false });
  }
  
  createLaser(data) {
      const zStart = -(data.time * this.gameSpeed);
      const zEnd = -((data.time + data.duration) * this.gameSpeed);
      
      const xStart = data.startX !== undefined ? data.startX : (data.side === 0 ? -6 : 6);
      const xEnd = data.endX !== undefined ? data.endX : xStart;
      
      // Determine Heights (Y)
      // Height 0 (Ground) = 2, Height 1 (Air) = 6
      const getHeightY = (h) => (h === 1 ? 6 : 2);
      const yStart = getHeightY(data.startHeight !== undefined ? data.startHeight : (data.height || 0));
      const yEnd = getHeightY(data.endHeight !== undefined ? data.endHeight : (data.height || 0));

      const start = new THREE.Vector3(xStart, yStart, zStart);
      const end = new THREE.Vector3(xEnd, yEnd, zEnd);
      
      const len = start.distanceTo(end);
      
      // Laser Geometry
      const width = 0.8;
      const geo = new THREE.BoxGeometry(width, 0.2, len);
      
      // Material (Double sided for visibility)
      const color = ACTION_CONFIG[data.side].color;
      const mat = new THREE.MeshBasicMaterial({ 
          color: color, 
          transparent: true, 
          opacity: 0.6,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(geo, mat);
      
      // Position at Midpoint
      const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
      mesh.position.copy(mid);
      
      // Orient
      mesh.lookAt(end);
      
      this.scene.add(mesh);
      this.lasers.push({ mesh, data, start, end, zStart, zEnd });
  }
  
  // Particle System
  createParticle(pos, color, velocity, lifeTime = 1.0, size = 0.5) {
      const geo = new THREE.BufferGeometry();
      const p = new Float32Array([pos.x, pos.y, pos.z]);
      geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
      
      const mat = new THREE.PointsMaterial({ color: color, size: size, transparent: true });
      const sprite = new THREE.Points(geo, mat);
      
      this.scene.add(sprite);
      
      this.particles.push({
          mesh: sprite,
          velocity: velocity,
          life: lifeTime,
          maxLife: lifeTime
      });
  }
  
  updateParticles() {
      const dt = 0.016; // approx 60fps
      for(let i=this.particles.length-1; i>=0; i--) {
          const p = this.particles[i];
          p.life -= dt;
          
          if (p.life <= 0) {
               this.scene.remove(p.mesh);
               this.particles.splice(i, 1);
               continue;
          }
          
          const pos = p.mesh.geometry.attributes.position;
          pos.array[0] += p.velocity.x * dt;
          pos.array[1] += p.velocity.y * dt;
          pos.array[2] += p.velocity.z * dt;
          pos.needsUpdate = true;
          
          p.mesh.material.opacity = p.life / p.maxLife;
      }
  }

  generateBurst(pos, color) {
       for(let i=0; i<8; i++) {
           const vel = new THREE.Vector3(
               (Math.random()-0.5)*20, 
               (Math.random()-0.5)*20, 
               (Math.random()-0.5)*20
           );
           this.createParticle(pos, color, vel, 0.5 + Math.random()*0.5, 0.8);
       }
  }
  
  handleInput(side) {
      if(!this.isPlaying) return;
      
      const songTime = this.audioManager.getSongTime();
      const hitWindow = 0.15; // 150ms
      
      // Find closest note in that lane
      const hittable = this.notes.filter(n => n.active && !n.hit && n.data.side === side && Math.abs(n.data.time - songTime) < hitWindow);
      
      if (hittable.length > 0) {
          // Sort by closest (time difference)
          hittable.sort((a,b) => Math.abs(a.data.time - songTime) - Math.abs(b.data.time - songTime));
          const target = hittable[0];
          
          // Hit!
          target.hit = true;
          target.active = false;
          target.mesh.visible = false; // Hide immediately
          
          this.score += 500;
          this.combo++;
          this.updateUI();
          
          this.generateBurst(target.mesh.position, ACTION_CONFIG[side].color);
      } else {
          // Miss / Bad timing (Ignore for now or penalty)
          // console.log("Miss");
      }
  }

  updateUI() {
      this.uiScore.innerText = this.score.toString().padStart(7, '0');
      this.uiCombo.innerText = `${this.combo} CHAIN`;
      this.uiCombo.style.opacity = this.combo > 1 ? 1 : 0;
      
      // Small pulse effect
      this.uiCombo.style.transform = `translateX(-50%) scale(1.2)`;
      setTimeout(() => {
           this.uiCombo.style.transform = `translateX(-50%) scale(1.0)`;
      }, 50);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    
    // Update Particles Global
    this.updateParticles();
    
    if (this.isPlaying) {
        const songTime = this.audioManager.getSongTime();
        
        // 1. Move Camera Forward based on Song Time
        // The camera's Z position is -songTime * gameSpeed
        this.cameraBaseZ = -songTime * this.gameSpeed;

        // Infinite Grid Logic
        // Snap grid Z to the nearest segment to create infinite illusion
        // Segment size = 5 units
        this.grid.position.z = (Math.floor(this.cameraBaseZ / 5) * 5) - 250;
        
        // 2. Handle Drift / Swerve Logic
        const spaceHeld = this.inputManager.isDriftPressed();
        
        // Helper to get latest timestamp of any ACTIVE key in a list
        const getLatestKeyTime = (codes) => {
            let maxTime = 0;
            codes.forEach(code => {
                if (this.inputManager.keyState[code]) {
                    maxTime = Math.max(maxTime, this.inputManager.getKeyTime(code));
                }
            });
            return maxTime;
        };

        const leftKeysRaw = ['KeyD', 'KeyF', 'KeyA', 'KeyE'];
        const rightKeysRaw = ['KeyJ', 'KeyK', 'KeyI'];

        const leftKeyTime = spaceHeld ? getLatestKeyTime(leftKeysRaw) : 0;
        const rightKeyTime = spaceHeld ? getLatestKeyTime(rightKeysRaw) : 0;
        
        const mouseLeftHeld = this.inputManager.isMouseHeld(0);
        const mouseRightHeld = this.inputManager.isMouseHeld(1);
        
        const mouseLeftTime = mouseLeftHeld ? this.inputManager.getActionStartTime(0) : 0;
        const mouseRightTime = mouseRightHeld ? this.inputManager.getActionStartTime(1) : 0;
        
        // Determine intended direction based on latest input
        const finalLeftTime = Math.max(leftKeyTime, mouseLeftTime);
        const finalRightTime = Math.max(rightKeyTime, mouseRightTime);
        
        let targetSwerve = 0;
        // Increased movement range for Aiming Mechanic (±6)
        if (finalLeftTime > 0 || finalRightTime > 0) {
            targetSwerve = (finalLeftTime > finalRightTime) ? -6 : 6;
        }
        
        const wantLeft = (finalLeftTime > 0 || finalRightTime > 0); 
        const wantRight = (finalLeftTime > 0 || finalRightTime > 0);
        
        // Vertical Logic (Hold to Fly)
        // Vertical Logic (Scroll or Key)
        const scrollDelta = this.inputManager.getScrollDelta();
        
        // Keys (Hold or Toggle support)
        if (this.inputManager.isUpPressed()) {
            this.verticalTarget = 4;
        } else if (this.inputManager.isDownPressed()) {
            this.verticalTarget = 0;
        }
        
        // Scroll (Toggle)
        if (scrollDelta < -5) this.verticalTarget = 4; // Scroll Up -> Fly
        if (scrollDelta > 5) this.verticalTarget = 0;  // Scroll Down -> Land
        // Faster interpolation for snappier feel
        this.verticalOffset += (this.verticalTarget - this.verticalOffset) * 0.2;

        // Smoothly interpolate current swerve
        // Combine Input Drive + Magnet Pull
        // Input Drive
        let drive = (targetSwerve - this.swerveOffset) * 0.1;
        
        // Magnet Pull (Rail Grinding Assist)
        if (this.magnetX !== null) {
            // Check if player is trying to break free
            const distToMagnet = this.magnetX - this.swerveOffset;
            const inputWantsLeft = targetSwerve < -1;
            const inputWantsRight = targetSwerve > 1;
            
            // If magnet pulls Right (dist > 0) but Input wants Left
            const breakingLock = (distToMagnet > 0 && inputWantsLeft) || (distToMagnet < 0 && inputWantsRight);
            
            if (!breakingLock) {
                // Stronger pull if close, makes it feel like locking in
                const dist = Math.abs(this.magnetX - this.swerveOffset);
                if(dist < 5.0) {
                     // Strong snap to "move along the line" - Grinding Physics
                     // Also pull Vertical if on sloped laser
                     drive += (this.magnetX - this.swerveOffset) * 0.8;
                     
                     // Vertical Lock
                     if (this.magnetY !== null) {
                          // Adjust verticalTarget naturally
                          const targetOffset = Math.max(0, this.magnetY - 2);
                          const vDiff = targetOffset - this.verticalOffset;
                          this.verticalOffset += vDiff * 0.15; // Smooth vert lock
                     }
                     
                     // Add Grind Shake/Feel
                     this.cameraShake = 0.05;

                     // Continuous Grind Particles
                     if (Math.random() < 0.5) {
                         const pPos = new THREE.Vector3().copy(this.shipGroup.position);
                         // Add some randomness
                         pPos.x += (Math.random()-0.5)*0.5;
                         pPos.y += (Math.random()-0.5)*0.5;
                         
                         // Velocity OPPOSITE to movement (illusion of speed)
                         const vel = new THREE.Vector3(
                             (Math.random()-0.5)*5,
                             (Math.random()-0.5)*5,
                             20 + Math.random()*20 // Fly towards camera (Z+)
                         );
                         // Use default color if currLaserSide is undefined
                         const side = this.currLaserSide !== undefined ? this.currLaserSide : 0;
                         const color = ACTION_CONFIG[side].color;
                         this.createParticle(pPos, color, vel, 0.4, 0.4);
                     }
                }
            } else {
                // Determine 'Snap Out' force - Give a little boost to escape
                drive *= 2.0; 
            }
        }
        
        this.swerveOffset += drive;
        
        // Tilt Camera based on Swerve & Height
        this.camera.rotation.z = -this.swerveOffset * 0.05 + (Math.random()-0.5)*this.cameraShake;
        // Pitch camera slightly up when flying + Shake
        this.camera.rotation.x = -0.1 + (this.verticalOffset * 0.02) + (Math.random()-0.5)*this.cameraShake;
        
        // Decay Shake
        this.cameraShake *= 0.8;
        
        // Yaw Ship to match Laser Direction
        // Smooth interpolation
        this.shipYaw += (this.magnetYaw - this.shipYaw) * 0.2;
        this.shipPitch += (this.magnetPitch - this.shipPitch) * 0.2;
        
        this.shipGroup.rotation.y = this.shipYaw;
        this.shipGroup.rotation.x = -Math.PI/2 + this.shipPitch; // Apply pitch tilt
        
        // Ship Trail (Engine)
        if (Math.random() < 0.3) {
            const tPos = new THREE.Vector3(0, 0, 0); // Local
            tPos.applyMatrix4(this.shipGroup.matrixWorld);
            const tVel = new THREE.Vector3((Math.random()-0.5), (Math.random()-0.5), 10);
            this.createParticle(tPos, 0x00ffff, tVel, 0.5, 0.3);
        }
        
        // Position Camera (Follows player height partially)
        this.camera.position.set(
            this.cameraOffset.x + this.swerveOffset,
            this.cameraOffset.y + (this.verticalOffset * 0.8) + (Math.random()-0.5)*this.cameraShake, // Follow height closely
            this.cameraBaseZ + this.cameraOffset.z
        );
        
        // Update Player Ship Position relative to Camera
        this.shipGroup.position.set(
            this.swerveOffset, 
            this.verticalOffset + (Math.random()-0.5)*(this.cameraShake*0.5), // Vertical movement 
            this.cameraBaseZ // Exact synchronization with hit logic
        );
        
        // Visuals: Wings open when high
        const isHigh = this.verticalOffset > 2;
        if(isHigh) {
            // this.shipGroup.rotation.x = -Math.PI/2 + 0.2; // Handled by pitch now
            this.shipGroup.scale.set(1.5, 1, 1);
        } else {
            // this.shipGroup.rotation.x = -Math.PI/2;
            this.shipGroup.scale.set(1, 1, 1);
        }
        
        // Tilt Ship (Roll)
        this.shipGroup.rotation.z = -this.swerveOffset * 0.1;
        
        // 3. Check Laser Overlap logic (Scoring)
        // Check if we are inside any active laser region
        this.checkLasers(songTime);
        
        // 3.5 Check Beam Hits on Notes (Auto-destroy notes in beam path)
        this.checkBeamHits(songTime);
        
        // 4. Cleanup old notes
        this.cleanupNotes(songTime);
        
        // 5. Visual sync
        // Pulse background based on beat
        if (songTime % (60/BPM) < 0.1) {
             this.grid.material.opacity = 0.4;
        } else {
             this.grid.material.opacity = 0.2;
        }
    } else {
        // Idle animation
        const time = Date.now() * 0.001;
        
        // Gentle Camera Drift
        this.camera.position.x = Math.sin(time * 0.5) * 2;
        this.camera.position.y = 4 + Math.cos(time * 0.3) * 1;
        this.camera.lookAt(0, 0, -20);
        
        // Sun Pulse
        const s = 1 + Math.sin(time * 4) * 0.05;
        this.sun.scale.set(s, s, 1);
        this.sunRing.rotation.z -= 0.005;
        
        // Grid motion
        this.grid.position.z = (time * 10) % 5 - 250;
        this.gridCeil.position.z = (time * 10) % 5 - 250;
    }
    
    this.renderer.render(this.scene, this.camera);
  }
  
  checkLasers(songTime) {
       const playerZ = -songTime * this.gameSpeed;
       let activeTargetsX = [];
       let activeTargetsY = [];
       let activeYaws = [];
       let activePitches = [];
       
       this.lasers.forEach(laser => {
           // Check Z overlap
           if (playerZ < laser.zStart && playerZ > laser.zEnd) {
               const progress = Math.min(1, Math.max(0, (playerZ - laser.zStart) / (laser.zEnd - laser.zStart)));
               
               // Interpolate 3D Target
               // Using ThreeJS lerp for vector
               const target = new THREE.Vector3().lerpVectors(laser.start, laser.end, progress);
               const laserTargetX = target.x;
               const laserTargetY = target.y;

               const shipX = this.shipGroup.position.x;
               // Map ship verticalOffset (0-4) to World Y (2-6)
               const shipY = this.verticalOffset + 2; 
               
               // Hit window ~2.5 units wide, 2.0 units high
               const planeHitX = Math.abs(shipX - laserTargetX) < 2.5;
               const planeHitY = Math.abs(shipY - laserTargetY) < 2.5; // Slightly forgiving
               
               const isActive = planeHitX && planeHitY;
                   
               if (isActive) {
                   // Scoring Tick - Consistent
                   this.score += 2;
                   this.updateUI();
                   
                   // Add to Auto-Aim targets since we are on it
                   activeTargetsX.push(laserTargetX);
                   activeTargetsY.push(laserTargetY);
                   
                   this.currLaserSide = laser.data.side; // Track side for particle color
                   
                   // Extract rotation from mesh
                   activeYaws.push(laser.mesh.rotation.y);
                   activePitches.push(laser.mesh.rotation.x);
                   
                   // Visual feedback (throttled)
                   if (Math.random() < 0.3) { 
                       // Sparks at contact point
                       this.generateBurst(new THREE.Vector3(laserTargetX, laserTargetY, playerZ), ACTION_CONFIG[laser.data.side].color);
                       // Camera Jolt
                       this.cameraShake = Math.max(this.cameraShake, 0.1);
                   }
                   laser.mesh.material.opacity = 1.0; // Glow brighter
               } else {
                   laser.mesh.material.opacity = 0.3; // Dim if missed
               }
           }
       });
       
       // Update Magnet Targets
       if (activeTargetsX.length > 0) {
           const sumX = activeTargetsX.reduce((a, b) => a + b, 0);
           this.magnetX = sumX / activeTargetsX.length;
           
           const sumY = activeTargetsY.reduce((a, b) => a + b, 0);
           this.magnetY = sumY / activeTargetsY.length;
           
           const sumYaw = activeYaws.reduce((a,b) => a+b, 0);
           this.magnetYaw = sumYaw / activeYaws.length;
           
           const sumPitch = activePitches.reduce((a,b) => a+b, 0);
           this.magnetPitch = sumPitch / activePitches.length;

       } else {
           this.magnetX = null;
           this.magnetY = null;
           this.magnetYaw = 0; 
           this.magnetPitch = 0;
       }
  }

  
   checkBeamHits(songTime) {
       // If grinding, we have a wider "destruction" radius
       const isGrinding = this.magnetX !== null;
       const hitWindow = 0.2; // 200ms window for collision
       const shipX = this.shipGroup.position.x;
       
       this.notes.forEach(n => {
           if (n.active && !n.hit) {
               // Check if Ship is physically touching note
               const noteX = n.data.side === 0 ? -3 : 3;
               
               // Collision Check
               // If grinding, allow ANY hit on the note if we are roughly over it, regardless of height?
               // Standard: X distance < 1.5
               // Grind Bonus: X distance < 2.5
               let limit = 1.5;
               if (isGrinding) limit = 3.0;
               
               const isTouching = Math.abs(shipX - noteX) < limit;
                                  
               if (isTouching) {
                   // Check timing
                   if (Math.abs(n.data.time - songTime) < hitWindow) {
                       // Hit!
                       n.hit = true;
                       n.active = false;
                       n.mesh.visible = false;
                       
                       this.score += 500;
                       this.combo++;
                       this.updateUI();
                       this.generateBurst(n.mesh.position, ACTION_CONFIG[n.data.side].color);
                   }
               }
           }
       });
   }
   
   cleanupNotes(songTime) {
      this.notes.forEach(n => {
          if (n.active && n.data.time < songTime - 0.5) {
              // Missed
              n.active = false;
              n.mesh.material.color.setHex(0x555555); // Grey out
              this.combo = 0;
              this.updateUI();
          }
      });
  }
}
