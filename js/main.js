/**
 * ANTIGRAVITY — main.js
 * Game Loop and Phase Management.
 */

const Game = (() => {
  let lastTime = 0;
  let animId;
  let level = 0;
  let state = 'MENU'; // MENU, PLAY, PAUSED, GAMEOVER, VICTORY, LEVEL_TRANSITION
  
  const LEVEL_NAMES = [
    "Nível 1: O Eco",
    "Nível 2: O Matadouro",
    "Nível 3: Corredores Cegos",
    "Nível 4: A Fome",
    "Nível 5: Labirinto de Sangue",
    "Nível 6: Antigravity"
  ];
  
  // DOM Elements
  let uiMenu, uiTitle, uiPlayBtn;
  let uiOverlay, uiMessage, uiSubmsg;
  let scoreEl, dotsEl;

  function init(){
    uiMenu = document.getElementById('menu');
    uiPlayBtn = document.getElementById('play-btn');
    uiOverlay = document.getElementById('overlay');
    uiMessage = document.getElementById('msg-title');
    uiSubmsg = document.getElementById('msg-sub');
    scoreEl = document.getElementById('score');
    dotsEl = document.getElementById('dots-left');

    Renderer.init();
    Audio.init();
    Player.init(); // just bindings
    
    uiPlayBtn.addEventListener('click', () => {
      Audio.resume();
      Audio.click();
      startGame();
    });

    // Pause UI bindings
    document.getElementById('pause-btn').addEventListener('click', togglePause);
    document.getElementById('resume-btn').addEventListener('click', togglePause);
    document.getElementById('restart-btn').addEventListener('click', () => {
        togglePause();
        startLevel();
    });

    window.addEventListener('keydown', (e) => {
        if(e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
            if(state === 'PLAY' || state === 'PAUSED') togglePause();
        }
    });

    setupSwipeControls();

    requestAnimationFrame(menuLoop);
  }

  function setupSwipeControls() {
    let startX = 0, startY = 0;
    const threshold = 30; // pixels

    // Touch events
    window.addEventListener('touchstart', (e) => {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
    }, {passive: false});

    window.addEventListener('touchend', (e) => {
        handleGesture(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
    }, {passive: false});

    // Mouse events (for testing on desktop)
    window.addEventListener('mousedown', (e) => {
        startX = e.clientX;
        startY = e.clientY;
    });

    window.addEventListener('mouseup', (e) => {
        handleGesture(e.clientX, e.clientY);
    });

    function handleGesture(endX, endY) {
        const dx = endX - startX;
        const dy = endY - startY;

        if (Math.abs(dx) > Math.abs(dy)) {
            if (Math.abs(dx) > threshold) {
                Player.setDirection(dx > 0 ? 'right' : 'left', true);
            }
        } else {
            if (Math.abs(dy) > threshold) {
                Player.setDirection(dy > 0 ? 'down' : 'up', true);
            }
        }
    }
  }

  function togglePause() {
    if (state === 'PLAY') {
        state = 'PAUSED';
        document.getElementById('pause-menu').style.display = 'flex';
        Audio.stopChase(); // Optional: pause audio logic
    } else if (state === 'PAUSED') {
        state = 'PLAY';
        document.getElementById('pause-menu').style.display = 'none';
        lastTime = performance.now();
        animId = requestAnimationFrame(gameLoop);
    }
  }

  function menuLoop(now){
    if(state === 'MENU'){
      // Glitchy visual logic can be CSS mostly
      requestAnimationFrame(menuLoop);
    }
  }

  function startGame(){
    level = 0;
    document.getElementById('score-wrap').style.display = 'block';
    document.getElementById('pause-btn').style.display = 'block';
    startLevel();
  }

  function startLevel(){
    state = 'STARTING';
    uiMenu.style.display = 'none';
    uiOverlay.style.display = 'flex';
    uiMessage.textContent = LEVEL_NAMES[level];
    
    if(level === 2) uiSubmsg.textContent = "[ A lanterna falha... ]";
    else if(level === 4) uiSubmsg.textContent = "[ Piso pegajoso... ]";
    else if(level === 5) uiSubmsg.textContent = "[ Realidade distorcida. ]";
    else uiSubmsg.textContent = "";

    GameMap.init(); // resets dots
    Renderer.preRenderMaze(level);
    Player.init();
    Entity.init(level);
    
    Audio.stopChase();
    Object.keys(document.body.style).forEach(k => document.body.style[k]=''); // reset styles
    document.body.className = '';

    // Wait 3 seconds, then start playing
    setTimeout(() => {
      uiOverlay.style.display = 'none';
      state = 'PLAY';
      lastTime = performance.now();
      Audio.startDrone();
      
      // Delay before Pac-Man wakes up
      setTimeout(() => { 
        if(state==='PLAY') Entity.activate(); 
      }, 3000 - level*300);

      animId = requestAnimationFrame(gameLoop);
    }, 3000);
  }

  function gameLoop(now){
    if(state !== 'PLAY') return;
    
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    // 1. Update logic
    const isLabirintoSangue = (level === 4);
    const speedMult = isLabirintoSangue ? 0.6 : 1.0;
    
    const isCorredoresCegos = (level >= 2);
    
    const isAntigravity = (level === 5);
    if(isAntigravity) {
       // visual shake
       const rX = (Math.random()-0.5)*10;
       const rY = (Math.random()-0.5)*10;
       document.getElementById('game-canvas').style.transform = `translate(${rX}px, ${rY}px) scale(1.02)`;
       // gravity flip sporadically? (maybe just flip CSS 180deg)
       if(Math.random()<0.005){
           const flipped = document.body.classList.contains('flipped');
           if(flipped) document.body.classList.remove('flipped');
           else document.body.classList.add('flipped');
       }
    }

    const pts = Player.update(dt * speedMult, isCorredoresCegos);
    if(pts){
       // UI update dots
       dotsEl.textContent = GameMap.dotsLeft();
       if(GameMap.dotsLeft() <= 0){
           winLevel();
           return;
       }
    }

    const pPos = Player.getPos();
    Entity.update(dt, pPos.row, pPos.col);

    // Prox logic
    let proximity = 0;
    if(Entity.isActive()){
      const ePos = Entity.getPos();
      const dist = Math.abs(pPos.row-ePos.row) + Math.abs(pPos.col-ePos.col);
      
      if(dist < 10) proximity = 1 - (dist/10);
      else proximity = 0;

      // Audio cues
      if(proximity > 0.1){
        Audio.startChase();
        Audio.playWaka(proximity);
      } else {
        Audio.stopChase();
      }

      // Death collision
      const pX = pPos.x, pY = pPos.y;
      const eX = ePos.x, eY = ePos.y;
      const dPixel = Math.sqrt((pX-eX)**2 + (pY-eY)**2);
      if(dPixel < GameMap.TILE){
        die();
        return;
      }
    }

    // 2. Render
    Renderer.renderAll(dt, Player, Entity, GameMap.getMap(), level, proximity);

    animId = requestAnimationFrame(gameLoop);
  }

  function die(){
    state = 'GAMEOVER';
    cancelAnimationFrame(animId);
    Audio.playDeath();
    
    uiOverlay.style.display = 'flex';
    document.getElementById('pause-btn').style.display = 'none';
    uiMessage.textContent = "ALIMENTADO";
    uiMessage.style.color = "#FF0000";
    uiSubmsg.textContent = "... clique para recomeçar o pesadelo ...";
    document.getElementById('game-canvas').style.filter = "grayscale(100%) brightness(50%) sepia(100%) hue-rotate(-50deg)";
    document.body.className = ''; // remove flips
    
    setTimeout(() => {
      window.onclick = () => {
        window.onclick = null;
        document.getElementById('game-canvas').style.filter = "none";
        uiMessage.style.color = "#FFFFFF";
        startGame(); // full restart
      }
    }, 2000);
  }

  function winLevel(){
    state = 'LEVEL_TRANSITION';
    cancelAnimationFrame(animId);
    Audio.playVictory();
    
    uiOverlay.style.display = 'flex';
    uiMessage.textContent = "MEMÓRIAS RESTAURADAS";
    uiMessage.style.color = "#00FFFF";
    uiSubmsg.textContent = "";
    document.body.className = '';
    
    setTimeout(() => {
      level++;
      uiMessage.style.color = "#FFFFFF";
      if(level < LEVEL_NAMES.length){
         startLevel();
      } else {
         gameComplete();
      }
    }, 4000);
  }

  function gameComplete(){
    state = 'VICTORY';
    uiMenu.style.display = 'flex';
    uiOverlay.style.display = 'none';
    document.querySelector('.title').textContent = "SOBREVIVENTE";
    document.querySelector('.title').style.color = "#FFFFFF";
    document.querySelector('.subtitle').innerHTML = "A Entidade não lhe devorou.<br>Mas o labirinto ainda chama.";
    uiPlayBtn.textContent = "DESPERTAR NOVAMENTE";
  }

  return { init };
})();

window.onload = Game.init;
