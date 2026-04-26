import React, { useEffect, useRef, useState } from 'react';
import { GameState, LevelPhase, Entity, Particle } from '../types';
import { 
  CANVAS_WIDTH, 
  CANVAS_HEIGHT, 
  BUS_WIDTH, 
  BUS_HEIGHT, 
  PLAYER_SPEED, 
  FRICTION, 
  COLORS, 
  FAN_COLLECT_TARGET 
} from '../constants';
import { audioEngine } from '../lib/AudioEngine';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, Info, Play, RefreshCw } from 'lucide-react';

export default function Game() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState>(GameState.START);
  const [score, setScore] = useState(0);
  const [phase, setPhase] = useState<LevelPhase>(LevelPhase.SAO_PAULO);
  const [shake, setShake] = useState(0);

  // Game state refs for the loop (avoiding closures/stale state)
  const gameRef = useRef({
    player: { x: 100, y: 200, vy: 0, vx: 0 },
    entities: [] as Entity[],
    particles: [] as Particle[],
    bgScroll: 0,
    frameCount: 0,
    keys: {} as Record<string, boolean>,
  });

  const resetGame = () => {
    setScore(0);
    setPhase(LevelPhase.SAO_PAULO);
    gameRef.current = {
      player: { x: 100, y: 200, vy: 0, vx: 0 },
      entities: [],
      particles: [],
      bgScroll: 0,
      frameCount: 0,
      keys: {},
    };
    setGameState(GameState.PLAYING);
    audioEngine.startMusic();
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => { gameRef.current.keys[e.key] = true; };
    const handleKeyUp = (e: KeyboardEvent) => { gameRef.current.keys[e.key] = false; };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  useEffect(() => {
    if (gameState !== GameState.PLAYING) return;

    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;

    let animFrame: number;

    const loop = () => {
      const g = gameRef.current;
      g.frameCount++;

      // Update Player
      if (g.keys['ArrowUp'] || g.keys['w'] || g.keys['W']) g.player.vy -= PLAYER_SPEED;
      if (g.keys['ArrowDown'] || g.keys['s'] || g.keys['S']) g.player.vy += PLAYER_SPEED;
      
      g.player.vy *= FRICTION;
      g.player.y += g.player.vy;

      // Bound player to the ROAD (bottom area)
      // Road starts at CANVAS_HEIGHT - 180, width is 180
      const roadTop = CANVAS_HEIGHT - 180;
      const roadBottom = CANVAS_HEIGHT - 60;
      if (g.player.y < roadTop) { g.player.y = roadTop; g.player.vy = 0; }
      if (g.player.y > roadBottom) { g.player.y = roadBottom; g.player.vy = 0; }

      // Update Phase based on score
      if (score >= 4 && phase === LevelPhase.SAO_PAULO) setPhase(LevelPhase.HIGHWAY);
      if (score >= 8 && phase === LevelPhase.HIGHWAY) setPhase(LevelPhase.RIO);
      if (score >= FAN_COLLECT_TARGET) {
        setGameState(GameState.WIN);
        audioEngine.stopMusic();
        audioEngine.playWin();
        return;
      }

      // Parallax & Background Scroll
      g.bgScroll += 3 + (score * 0.3); // Speed increases with progress

      // Spawn Logic
      if (g.frameCount % 50 === 0) {
        const isHater = Math.random() > 0.7;
        g.entities.push({
          id: Math.random().toString(36),
          x: CANVAS_WIDTH + 50,
          y: roadTop + Math.random() * (roadBottom - roadTop),
          width: 40,
          height: 60,
          vx: -(4 + Math.random() * 4),
          vy: 0,
          type: isHater ? 'hater' : 'fan',
        });
      }

      // Update Entities
      g.entities.forEach((ent, i) => {
        ent.x += ent.vx;
        
        // Collision
        const px = g.player.x;
        const py = g.player.y;
        if (
          px < ent.x + ent.width &&
          px + BUS_WIDTH > ent.x &&
          py < ent.y + ent.height &&
          py + BUS_HEIGHT > ent.y
        ) {
          if (ent.type === 'fan') {
            setScore(prev => prev + 1);
            audioEngine.playCollect();
            // Shiny particles
            for(let j=0; j<10; j++) g.particles.push({
              x: ent.x, y: ent.y,
              vx: (Math.random() - 0.5) * 5,
              vy: (Math.random() - 0.5) * 5,
              color: COLORS.DIAMOND_GLOW,
              life: 1, maxLife: 1, size: 3
            });
          } else {
            setGameState(GameState.LOSE);
            audioEngine.playHit();
            setShake(10);
            return;
          }
          g.entities.splice(i, 1);
        }

        if (ent.x < -100) g.entities.splice(i, 1);
      });

      // Update Particles
      g.particles.forEach((p, i) => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.02;
        if (p.life <= 0) g.particles.splice(i, 1);
      });

      // DRAWING
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      
      // Screen Shake
      ctx.save();
      if (shake > 0) {
        ctx.translate(Math.random() * shake - shake/2, Math.random() * shake - shake/2);
        setShake(prev => Math.max(0, prev - 0.5));
      }

      // Background Rendering (Parallax)
      drawBackground(ctx, g.bgScroll, phase);

      // Draw Entities
      g.entities.forEach(ent => drawCharacter(ctx, ent));

      // Draw Particles
      g.particles.forEach(p => {
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);
      });
      ctx.globalAlpha = 1;

      // Draw Player (Bus)
      drawBus(ctx, g.player.x, g.player.y, g.frameCount);

      ctx.restore();

      animFrame = requestAnimationFrame(loop);
    };

    loop();
    return () => cancelAnimationFrame(animFrame);
  }, [gameState, score, phase, shake]);

  return (
    <div className="relative w-full h-screen bg-[#0a0510] flex items-center justify-center overflow-hidden font-mono">
      <div className="relative w-[1024px] h-[768px] shadow-2xl overflow-hidden bg-gradient-to-r from-[#1a1a2e] via-[#4a1d4a] to-[#8a3a4a]">
        <canvas 
          ref={canvasRef} 
          width={CANVAS_WIDTH} 
          height={CANVAS_HEIGHT}
          className="w-full h-full bg-transparent cursor-none"
        />

        {/* Shine effects on the container */}
        <div className="diamond-shine top-10 left-10" />
        <div className="diamond-shine top-1/2 right-10" />
        <div className="diamond-shine bottom-20 left-1/4" />

        {/* HUD */}
        {gameState === GameState.PLAYING && (
          <div className="absolute top-8 left-8 right-8 flex justify-between items-start pointer-events-none">
            <div className="hud-card w-64">
              <p className="text-theme-gold text-xs font-bold mb-1 uppercase tracking-wider">Fãs Coletados</p>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-bold text-theme-pink">{score}</span>
                <span className="text-white/40 text-sm font-bold">/ {FAN_COLLECT_TARGET}</span>
              </div>
              <div className="w-full h-2 bg-[#333] mt-3 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-theme-pink shadow-[0_0_10px_#ff006e] transition-all duration-300"
                  style={{ width: `${(score / FAN_COLLECT_TARGET) * 100}%` }}
                />
              </div>
            </div>
            
            <div className="hud-card text-right min-w-48">
              <p className="text-theme-gold text-xs font-bold mb-1 uppercase tracking-wider">Destino</p>
              <p className="text-white font-bold text-lg uppercase">
                {phase === LevelPhase.SAO_PAULO ? 'São Paulo' : 
                 phase === LevelPhase.HIGHWAY ? 'Rodovia' : 
                 'Rio de Janeiro'}
              </p>
              <div className="text-[10px] opacity-70 mt-1 uppercase tracking-tight">
                SP {'➔'.repeat(score)} [●] RIO
              </div>
            </div>
          </div>
        )}

        <div className="absolute bottom-10 left-1/2 -translate-x-1/2 text-center pointer-events-none">
          <p className="text-xs tracking-[0.25em] uppercase text-theme-gold font-bold drop-shadow-lg">
            Use [↑] [↓] para dirigir o luxo
          </p>
        </div>

        {/* SCENES */}
        <AnimatePresence>
          {gameState === GameState.START && (
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center p-8 text-center"
            >
              <h1 className="text-7xl font-bold text-theme-purple mb-4 uppercase tracking-tighter drop-shadow-[0_0_30px_rgba(157,78,221,0.6)]">
                ClickBus ShakiFans!
              </h1>
              <p className="text-white/60 mb-10 max-w-md uppercase tracking-widest text-sm font-bold">
                Coloque o máximo da fãs no onibus, e esquive dos haters
              </p>
              <button 
                onClick={resetGame}
                className="group relative px-12 py-5 bg-theme-purple hover:bg-theme-neon transition-all rounded p-1 border-2 border-theme-gold flex items-center gap-3"
              >
                <Play className="fill-theme-gold stroke-theme-gold" size={24} />
                <span className="text-white font-bold text-2xl uppercase tracking-tighter">Iniciar Tour</span>
              </button>
            </motion.div>
          )}

          {gameState === GameState.LOSE && (
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
              className="absolute inset-0 bg-[#300]/90 flex flex-col items-center justify-center p-8 text-center"
            >
              <div className="hud-card border-red-500 shadow-[0_0_20px_#f00] flex flex-col items-center">
                <h2 className="text-6xl font-bold text-white mb-4 uppercase">BLOQUEIO!</h2>
                <p className="text-red-200/60 mb-8 font-bold uppercase tracking-widest">Os haters impediram a diva.</p>
                <button 
                  onClick={resetGame}
                  className="px-10 py-4 bg-white text-red-950 font-bold rounded flex items-center gap-2 hover:scale-105 transition-transform border-2 border-theme-gold"
                >
                  <RefreshCw size={20} />
                  REINICIAR SHOW
                </button>
              </div>
            </motion.div>
          )}

          {gameState === GameState.WIN && (
            <motion.div 
              initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
              className="absolute inset-0 bg-gradient-to-br from-theme-purple/90 to-theme-pink/90 flex flex-col items-center justify-center p-8 text-center"
            >
              <div className="hud-card border-theme-gold shadow-[0_0_30px_#ffbe0b] flex flex-col items-center p-10">
                <div className="w-24 h-24 bg-theme-gold rounded-full flex items-center justify-center mb-8 shadow-[0_0_50px_rgba(255,190,11,0.7)]">
                  <Trophy size={48} className="text-[#0a0510]" />
                </div>
                <h2 className="text-7xl font-bold text-white mb-2 uppercase tracking-tighter">CHEGAMOS!</h2>
                <p className="text-white/80 text-2xl font-bold mb-8 uppercase tracking-[0.3em]">RIO: SHOW LOTADO</p>
                <button 
                  onClick={resetGame}
                  className="px-12 py-5 bg-white text-theme-purple font-bold rounded flex items-center gap-2 hover:scale-105 transition-transform border-2 border-theme-gold"
                >
                  <RefreshCw size={24} />
                  NOVO TOUR
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// --- RENDER HELPERS ---

function drawBus(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number) {
  const hover = Math.sin(frame * 0.1) * 3;
  
  // Body - Diamond Shape
  ctx.fillStyle = COLORS.DIAMOND_PURPLE;
  ctx.beginPath();
  ctx.moveTo(x, y + 10 + hover);
  ctx.lineTo(x + BUS_WIDTH * 0.1, y + hover);
  ctx.lineTo(x + BUS_WIDTH * 0.9, y + hover);
  ctx.lineTo(x + BUS_WIDTH, y + 10 + hover);
  ctx.lineTo(x + BUS_WIDTH, y + BUS_HEIGHT + hover);
  ctx.lineTo(x, y + BUS_HEIGHT + hover);
  ctx.closePath();
  ctx.fill();

  // Glow edges
  ctx.save();
  ctx.strokeStyle = COLORS.DIAMOND_GLOW;
  ctx.lineWidth = 2;
  ctx.shadowBlur = 10;
  ctx.shadowColor = COLORS.DIAMOND_GLOW;
  ctx.stroke();
  ctx.restore();

  // Windows
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(x + 10 + i * 25, y + 5 + hover, 20, 15);
  }

  // Glitter / Sparkles
  if (frame % 5 === 0) {
    ctx.fillStyle = COLORS.WHITE;
    const sx = x + Math.random() * BUS_WIDTH;
    const sy = y + Math.random() * BUS_HEIGHT + hover;
    ctx.fillRect(sx, sy, 2, 2);
  }

  // Wheels
  ctx.fillStyle = '#111';
  ctx.beginPath(); ctx.arc(x + 25, y + BUS_HEIGHT + hover, 8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + BUS_WIDTH - 25, y + BUS_HEIGHT + hover, 8, 0, Math.PI * 2); ctx.fill();
}

function drawCharacter(ctx: CanvasRenderingContext2D, ent: Entity) {
  const isFan = ent.type === 'fan';
  const color = isFan ? COLORS.PINK : COLORS.HATER_DARK;
  
  // Head
  ctx.fillStyle = '#f3c1ad'; // Skin tone
  ctx.fillRect(ent.x + 10, ent.y, 20, 20);
  
  // Eyes
  ctx.fillStyle = '#000';
  ctx.fillRect(ent.x + 14, ent.y + 6, 2, 2);
  ctx.fillRect(ent.x + 24, ent.y + 6, 2, 2);
  
  // Body
  ctx.fillStyle = color;
  ctx.fillRect(ent.x + 5, ent.y + 20, 30, 25);
  
  // Legs
  ctx.fillStyle = '#333';
  ctx.fillRect(ent.x + 8, ent.y + 45, 8, 15);
  ctx.fillRect(ent.x + 24, ent.y + 45, 8, 15);

  // Arms / Signs
  ctx.fillStyle = '#f3c1ad';
  if (isFan) {
    // Waving up
    ctx.fillRect(ent.x - 2, ent.y + 10, 8, 15);
    ctx.fillRect(ent.x + 34, ent.y + 10, 8, 15);
    
    // Sign
    ctx.fillStyle = COLORS.WHITE;
    ctx.fillRect(ent.x - 15, ent.y - 20, 30, 25);
    ctx.fillStyle = COLORS.PINK;
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('SHAK❤️', ent.x - 13, ent.y - 5);
  } else {
    // Arms crossed
    ctx.fillRect(ent.x + 2, ent.y + 25, 36, 6);
    
    // Sign
    ctx.fillStyle = '#444';
    ctx.fillRect(ent.x + 25, ent.y - 20, 30, 25);
    ctx.fillStyle = '#ff0000';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('❌', ent.x + 35, ent.y - 4);
  }
}

function drawBackground(ctx: CanvasRenderingContext2D, scroll: number, phase: LevelPhase) {
  // Layer 1: Sky
  const gradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  if (phase === LevelPhase.SAO_PAULO) {
    gradient.addColorStop(0, '#10002b');
    gradient.addColorStop(0.6, '#3c096c');
    gradient.addColorStop(1, '#ff85a1');
  } else if (phase === LevelPhase.HIGHWAY) {
    gradient.addColorStop(0, '#023e8a');
    gradient.addColorStop(0.5, '#0096c7');
    gradient.addColorStop(1, '#90e0ef');
  } else {
    // Tropical Sunset
    gradient.addColorStop(0, '#ff7b00');
    gradient.addColorStop(0.5, '#ffb700');
    gradient.addColorStop(1, '#00b4d8'); // Horizon transition to sea
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Sea for Rio Phase
  if (phase === LevelPhase.RIO) {
    ctx.fillStyle = '#0077b6';
    ctx.fillRect(0, CANVAS_HEIGHT - 350, CANVAS_WIDTH, 150);
    // Waves
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1;
    const waveScroll = (scroll * 0.5) % 100;
    for (let i = -1; i < 10; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 100 - waveScroll, CANVAS_HEIGHT - 320);
      ctx.quadraticCurveTo(i * 100 + 50 - waveScroll, CANVAS_HEIGHT - 340, i * 100 + 100 - waveScroll, CANVAS_HEIGHT - 320);
      ctx.stroke();
    }
  }

  // Layer 2: Distant Buildings/Mountains
  ctx.fillStyle = phase === LevelPhase.RIO ? '#6a040f' : 'rgba(255,255,255,0.15)';
  const scrollFar = (scroll * 0.4) % CANVAS_WIDTH;
  
  if (phase === LevelPhase.SAO_PAULO) {
    // Urban Skyline
    for(let i=0; i<6; i++) {
        const bx = i * 200 - scrollFar;
        ctx.fillStyle = 'rgba(20, 20, 40, 0.8)';
        ctx.fillRect(bx, CANVAS_HEIGHT - 380, 45, 200);
        ctx.fillRect(bx + 50, CANVAS_HEIGHT - 320, 60, 140);
        ctx.fillRect(bx + 120, CANVAS_HEIGHT - 420, 30, 240);
        // Windows
        ctx.fillStyle = 'rgba(255,190,11,0.2)';
        ctx.fillRect(bx + 10, CANVAS_HEIGHT - 370, 10, 10);
        ctx.fillRect(bx + 60, CANVAS_HEIGHT - 310, 10, 10);
    }
  } else if (phase === LevelPhase.RIO) {
    // Mountains
    ctx.fillStyle = 'rgba(10, 50, 10, 0.4)';
    for(let i=-1; i<3; i++) {
      const mx = i * 600 - (scroll * 0.2) % 600;
      ctx.beginPath();
      ctx.moveTo(mx, CANVAS_HEIGHT - 180);
      ctx.quadraticCurveTo(mx + 300, 100, mx + 600, CANVAS_HEIGHT - 180);
      ctx.fill();
    }

    // Christ the Redeemer silhouette
    const cx = (CANVAS_WIDTH * 0.8) - (scroll * 0.1) % CANVAS_WIDTH;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    // Corcovado Mountain
    ctx.beginPath();
    ctx.moveTo(cx - 150, CANVAS_HEIGHT - 180);
    ctx.quadraticCurveTo(cx, 150, cx + 150, CANVAS_HEIGHT - 180);
    ctx.fill();
    
    // Statue
    const sx = cx;
    const sy = 160;
    ctx.fillRect(sx - 10, sy, 20, 80); // Body
    ctx.fillRect(sx - 60, sy + 15, 120, 10); // Arms
    ctx.beginPath(); // Head
    ctx.arc(sx, sy - 15, 12, 0, Math.PI * 2);
    ctx.fill();

    // Coconut Trees
    for(let i=0; i<4; i++) {
      const tx = i * 300 - (scroll * 1.5) % 1200;
      drawPalmTree(ctx, tx, CANVAS_HEIGHT - 180);
    }
  } else {
    // Highway Mountains
    ctx.fillStyle = 'rgba(46, 204, 113, 0.2)';
    ctx.beginPath();
    for(let i=-1; i<4; i++) {
        const x = i * 500 - (scroll * 0.3) % 500;
        ctx.moveTo(x, CANVAS_HEIGHT - 180);
        ctx.lineTo(x + 250, 80);
        ctx.lineTo(x + 500, CANVAS_HEIGHT - 180);
    }
    ctx.fill();
  }

  // Layer 3: Road (Expanded)
  const ROAD_H = 220;
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(0, CANVAS_HEIGHT - ROAD_H, CANVAS_WIDTH, ROAD_H);
  
  // Upper roadside gold line
  ctx.fillStyle = COLORS.GOLD;
  ctx.fillRect(0, CANVAS_HEIGHT - ROAD_H, CANVAS_WIDTH, 4);

  // Lower roadside gold line
  ctx.fillRect(0, CANVAS_HEIGHT - 4, CANVAS_WIDTH, 4);

  // Road lines (Central dashed)
  ctx.fillStyle = 'rgba(255,190,11,0.4)';
  const scrollRoad = (scroll * 2) % 120;
  for (let i = -1; i < 10; i++) {
    ctx.fillRect(i * 120 - scrollRoad, CANVAS_HEIGHT - (ROAD_H/2) - 3, 60, 6);
  }
}

function drawPalmTree(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  
  // Trunk
  ctx.fillStyle = '#5d4037';
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.quadraticCurveTo(0, -60, 5, -120);
  ctx.lineTo(15, -120);
  ctx.quadraticCurveTo(10, -60, 20, 0);
  ctx.fill();

  // Leaves
  ctx.fillStyle = '#2e7d32';
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.translate(10, -120);
    ctx.rotate((i * 60) * Math.PI / 180);
    ctx.beginPath();
    ctx.ellipse(0, 30, 15, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  
  ctx.restore();
}
