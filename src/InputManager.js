// SDVX Colors: Left Blue, Right Pink
export const ACTION_CONFIG = [
    { name: "left", keys: ['KeyD', 'KeyF'], mouse: 0, color: 0x0088ff }, // Blue
    { name: "right", keys: ['KeyJ', 'KeyK'], mouse: 2, color: 0xff00ff } // Pink
];

export class InputManager {
  constructor() {
    this.listeners = {};
    this.keyState = {};
    this.mouseState = {};
    
    this.actionStartTimes = {};
    this.keyTimes = {}; // Track time for all keys
    this.scrollDelta = 0;
    
    // Bind methods
    this.handleKey = this.handleKey.bind(this);
    this.handleMouse = this.handleMouse.bind(this);

    // Keyboard
    window.addEventListener('keydown', (e) => this.handleKey(e, true));
    window.addEventListener('keyup', (e) => this.handleKey(e, false));
    
    // Mouse
    window.addEventListener('mousedown', (e) => this.handleMouse(e, true));
    window.addEventListener('mouseup', (e) => this.handleMouse(e, false));
    
    // Scroll
    this.scrollDelta = 0;
    window.addEventListener('wheel', (e) => {
        this.scrollDelta += e.deltaY;
    });
    
    // Prevent Context Menu
    window.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  on(event, callback) {
    this.listeners[event] = callback;
  }

  handleKey(e, isDown) {
    this.keyState[e.code] = isDown;
    
    if (isDown) {
        if (!e.repeat) {
            this.emit('anykey');
            this.keyTimes[e.code] = Date.now();
        }
        
        ACTION_CONFIG.forEach((action, index) => {
            if (action.keys.includes(e.code)) {
                if(!e.repeat) {
                    this.emit('press', { actionIndex: index, source: 'key' });
                    this.actionStartTimes[index] = Date.now();
                }
            }
        });
    }
  }

  handleMouse(e, isDown) {
      if(isDown) this.emit('anykey');
      this.mouseState[e.button] = isDown;
      
      ACTION_CONFIG.forEach((action, index) => {
          if (e.button === action.mouse) {
               if(isDown) {
                   this.emit('press', { actionIndex: index, source: 'mouse' });
                   this.actionStartTimes[index] = Date.now();
               }
          }
      });
  }

  emit(event, data) {
    if (this.listeners[event]) this.listeners[event](data);
  }
  
  isDriftPressed() {
      // Space for drift
      return this.keyState['Space'] === true;
  }
  
  // Check if any key for this action is held
  isActionHeld(index) {
      const action = ACTION_CONFIG[index];
      return action.keys.some(k => this.keyState[k]);
  }

  isMouseHeld(index) {
      const action = ACTION_CONFIG[index];
      return this.mouseState[action.mouse] === true;
  }
  
  getActionStartTime(index) {
      return this.actionStartTimes[index] || 0;
  }
  
  getKeyTime(code) {
      return this.keyTimes[code] || 0;
  }
  
  // Vertical Controls
  isUpPressed() {
      return this.keyState['KeyE'] || this.keyState['KeyI'];
  }
  
  isDownPressed() {
      // z,d k or shift
      // Note: D and K are also covered by Action 0 and 1, but we check raw keys here for the "Landing" mechanic
      return this.keyState['KeyZ'] || 
             this.keyState['ShiftLeft'] || 
             this.keyState['ShiftRight'] || 
             this.keyState['KeyD'] || 
             this.keyState['KeyK'];
  }
  
  getScrollDelta() {
      const delta = this.scrollDelta;
      this.scrollDelta = 0;
      return delta;
  }
}
