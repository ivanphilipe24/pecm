/**
 * ANTIGRAVITY — entity.js
 * The Entity (monstrous Pac-Man) — AI, movement, blood trail.
 */

const Entity = (() => {
  const DIRS = [
    {name:'up',   dr:-1,dc:0},
    {name:'down', dr:1, dc:0},
    {name:'left', dr:0, dc:-1},
    {name:'right',dr:0, dc:1},
  ];

  let row,col,targetRow,targetCol;
  let x,y;                         // pixel
  let dir;                         // current facing {name,dr,dc}
  let speed;                       // tiles/sec
  let moving;
  let pathTimer;
  let pathInterval;
  let bloodTrail;                  // Set of "r,c"
  let mouthPhase;                  // 0-1 for animation
  let active;
  let chasing;                     // is actively chasing the player?
  let scatterTarget;

  /* ── level settings ─────────────────────────────── */
  const LEVEL_SPEEDS  = [2.2, 2.8, 3.2, 3.8, 3.0, 4.5];
  const LEVEL_PATH_IV = [1.8, 1.4, 1.0, 0.6, 1.2, 0.4];

  function init(level){
    const lvl = Math.min(level, LEVEL_SPEEDS.length-1);
    row=1; col=1;
    targetRow=row; targetCol=col;
    x=col*GameMap.TILE+GameMap.TILE/2;
    y=row*GameMap.TILE+GameMap.TILE/2;
    dir=DIRS[1]; // down
    speed = LEVEL_SPEEDS[lvl];
    pathInterval = LEVEL_PATH_IV[lvl];
    pathTimer=0;
    moving=false;
    mouthPhase=0;
    bloodTrail=new Set();
    active=false;
    chasing=false;
    scatterTarget={r:1,c:26};
  }

  function activate(){ active=true; }

  function update(dt, playerRow, playerCol){
    if(!active) return;
    mouthPhase = (mouthPhase + dt * 6) % 2; // 0→1→2 cycle

    pathTimer += dt;

    if(!moving){
      // choose next tile
      if(pathTimer >= pathInterval){
        pathTimer = 0;
        _chooseTarget(playerRow, playerCol);
      }
      _tryMove(playerRow, playerCol);
    }

    if(moving){
      const tx = targetCol*GameMap.TILE+GameMap.TILE/2;
      const ty = targetRow*GameMap.TILE+GameMap.TILE/2;
      const dx = tx-x, dy = ty-y;
      const dist = Math.sqrt(dx*dx+dy*dy);
      const step = speed * GameMap.TILE * dt;

      if(dist <= step){
        x=tx; y=ty; row=targetRow; col=targetCol;
        moving=false;
        // blood
        bloodTrail.add(row+','+col);
        // tunnel
        const wrap = GameMap.wrapTunnel(row,col);
        if(wrap){ row=wrap.r; col=wrap.c; x=col*GameMap.TILE+GameMap.TILE/2; y=row*GameMap.TILE+GameMap.TILE/2; }
      } else {
        x += (dx/dist)*step;
        y += (dy/dist)*step;
      }
    }
  }

  function _chooseTarget(pr,pc){
    // Direct chase toward player
    const path = GameMap.findPath(row,col,pr,pc,false);
    if(path && path.length>0){
      chasing=true;
    } else {
      chasing=false;
      // scatter to random tile
      scatterTarget = GameMap.randomOpenTile(row,col,3);
    }
  }

  function _tryMove(pr,pc){
    let bestDir=null, bestDist=Infinity;
    let target;

    if(chasing){
      target={r:pr,c:pc};
    } else {
      target=scatterTarget;
    }

    // For direct path chase, use BFS first step
    if(chasing){
      const path = GameMap.findPath(row,col,pr,pc,false);
      if(path && path.length>0){
        const next=path[0];
        targetRow=next.r; targetCol=next.c;
        _setDirFromTarget();
        moving=true;
        return;
      }
    }

    // Fallback: greedy toward target
    for(const d of DIRS){
      const nr=row+d.dr;
      let nc=col+d.dc;
      if(nc<0) nc=GameMap.COLS-1; if(nc>=GameMap.COLS) nc=0;
      if(!GameMap.walkable(nr,nc,false)) continue;
      // don't reverse
      if(dir && d.dr===-dir.dr && d.dc===-dir.dc) continue;
      const dist = Math.abs(nr-target.r)+Math.abs(nc-target.c);
      if(dist<bestDist){ bestDist=dist; bestDir=d; }
    }
    if(bestDir){
      targetRow=row+bestDir.dr;
      targetCol=col+bestDir.dc;
      if(targetCol<0) targetCol=GameMap.COLS-1;
      if(targetCol>=GameMap.COLS) targetCol=0;
      dir=bestDir;
      moving=true;
    }
  }

  function _setDirFromTarget(){
    const dr=targetRow-row, dc=targetCol-col;
    for(const d of DIRS){
      if(d.dr===dr&&d.dc===dc){ dir=d; return; }
    }
  }

  /* ── getters ────────────────────────────────────── */
  function getPos(){ return {row,col,x,y}; }
  function getDir(){ return dir; }
  function getMouth(){ return Math.abs(mouthPhase-1); } // 0→1→0
  function getBlood(){ return bloodTrail; }
  function isActive(){ return active; }

  return { init,activate,update,getPos,getDir,getMouth,getBlood,isActive };
})();
