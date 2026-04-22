/* ============================================================
   BOOT SCENE — Create modern pastel textures + preload audio
   ============================================================ */

class BootScene extends Phaser.Scene {
  constructor() { super({ key: 'BootScene' }); }

  preload() {
    this.createChoiceTextures();
    this.createPlayButtonTexture();
    this.createReplayButtonTexture();
    this.createParticleTexture();

    preloadAllAudio();

    // Loading screen
    const W = GAME_CONFIG.width;
    const H = GAME_CONFIG.height;
    this.add.rectangle(W / 2, H / 2, W, H, 0xFEF9F3);

    // Animated loading dots
    const loadText = this.add.text(W / 2, H / 2 - 20, 'Loading audio', {
      fontFamily: 'Inter, Arial',
      fontSize: '28px',
      fontStyle: '600',
      color: '#2D3748'
    }).setOrigin(0.5);

    const dots = this.add.text(W / 2 + 110, H / 2 - 20, '...', {
      fontFamily: 'Inter, Arial',
      fontSize: '28px',
      fontStyle: '600',
      color: '#FF6B8A'
    }).setOrigin(0, 0.5);

    this.tweens.add({
      targets: dots,
      alpha: { from: 0.3, to: 1 },
      duration: 500,
      yoyo: true,
      repeat: -1
    });

    // Headphones emoji centered above
    const icon = this.add.text(W / 2, H / 2 - 80, '🎧', {
      fontSize: '72px'
    }).setOrigin(0.5);

    this.tweens.add({
      targets: icon,
      scale: { from: 1, to: 1.1 },
      duration: 1000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut'
    });
  }

  create() {
    // Classroom mode: skip menu, go straight to game (teacher controls everything)
    const nextScene = GAME_CONFIG.classroomMode ? 'GameScene' : 'MenuScene';
    this.time.delayedCall(500, () => {
      this.scene.start(nextScene);
    });
  }

  // ========== CHOICE TEXTURES — White cards with soft shadow ==========
  createChoiceTextures() {
    const C = GAME_CONFIG.colors;
    const W = 560;
    const H = 120;

    // Normal: white with subtle gray border
    this.makeChoice('choiceNormal', W, H, 0xFFFFFF, C.cardBorder, 1.5);

    // Hover: white with primary border + subtle shadow
    this.makeChoice('choiceHover', W, H, 0xFFFFFF, C.primary, 2.5);

    // Correct: soft green tint
    this.makeChoice('choiceCorrect', W, H, 0xE8F5E9, C.success, 3);

    // Wrong: soft red tint
    this.makeChoice('choiceWrong', W, H, 0xFFEBEE, C.danger, 3);

    // Disabled: gray muted
    this.makeChoice('choiceDisabled', W, H, 0xF7FAFC, 0xCBD5E0, 1);
  }

  makeChoice(name, width, height, bgColor, borderColor, borderWidth) {
    const g = this.add.graphics();

    // Fill
    g.fillStyle(bgColor, 1);
    g.fillRoundedRect(0, 0, width, height, 16);

    // Border
    g.lineStyle(borderWidth, borderColor, 1);
    g.strokeRoundedRect(0, 0, width, height, 16);

    g.generateTexture(name, width, height);
    g.destroy();
  }

  // ========== PLAY BUTTONS — coral (definition) + navy (example) ==========
  createPlayButtonTexture() {
    // Coral pink — Definition (Listen Carefully)
    this._makePlayButton('playButton', 'playGlow', 0xFFB3C1, 0xFF6B8A);
    // Deep navy — Example (Hint) — pairs with coral
    this._makePlayButton('playButtonNavy', 'playGlowNavy', 0x6E7BB8, 0x2F3C7E);
  }

  _makePlayButton(btnKey, glowKey, lightColor, mainColor) {
    const size = 180;

    // Soft outer glow
    const glowG = this.add.graphics();
    for (let i = 6; i >= 0; i--) {
      glowG.fillStyle(mainColor, 0.04 + (i * 0.02));
      glowG.fillCircle(size / 2 + 30, size / 2 + 30, size / 2 + 30 - i * 4);
    }
    glowG.generateTexture(glowKey, size + 60, size + 60);
    glowG.destroy();

    // Main button
    const g = this.add.graphics();

    // Gradient-like effect (2 circles)
    g.fillStyle(lightColor, 1);
    g.fillCircle(size / 2, size / 2, size / 2);

    g.fillStyle(mainColor, 1);
    g.fillCircle(size / 2, size / 2 + 3, size / 2 - 6);

    // Inner highlight (glass effect)
    g.fillStyle(0xFFFFFF, 0.25);
    g.fillEllipse(size / 2, size / 2 - 20, size - 40, size / 2 - 20);

    // Play triangle (white)
    g.fillStyle(0xFFFFFF, 1);
    const cx = size / 2 + 10;
    const cy = size / 2;
    const trSize = 38;
    g.fillTriangle(
      cx - trSize / 2, cy - trSize,
      cx - trSize / 2, cy + trSize,
      cx + trSize, cy
    );

    g.generateTexture(btnKey, size, size);
    g.destroy();
  }

  // ========== REPLAY BUTTON — mint teal circle ==========
  createReplayButtonTexture() {
    const size = 72;
    const C = GAME_CONFIG.colors;

    const g = this.add.graphics();

    // Outer soft glow
    g.fillStyle(C.secondary, 0.12);
    g.fillCircle(size / 2, size / 2, size / 2 + 6);

    // Main mint gradient
    g.fillStyle(C.secondarySoft, 1);
    g.fillCircle(size / 2, size / 2, size / 2);
    g.fillStyle(C.secondary, 1);
    g.fillCircle(size / 2, size / 2 + 2, size / 2 - 4);

    // Highlight
    g.fillStyle(0xFFFFFF, 0.25);
    g.fillEllipse(size / 2, size / 2 - 10, size - 20, size / 2 - 10);

    g.generateTexture('replayButton', size, size);
    g.destroy();
  }

  createParticleTexture() {
    const g = this.add.graphics();
    g.fillStyle(0xFFFFFF, 1);
    g.fillCircle(6, 6, 5);
    g.generateTexture('particle', 12, 12);
    g.destroy();
  }
}

// ============== AUDIO PRELOAD ==============
const audioCache = {};         // definition audio (no target verb)
const exampleAudioCache = {};  // example sentence (CONTAINS target verb — hint)

function preloadAllAudio() {
  VOCABULARY.forEach(entry => {
    const defAudio = new Audio(getAudioPath(entry));
    defAudio.preload = 'auto';
    defAudio.load();
    audioCache[entry.word] = defAudio;

    if (entry.exampleAudio) {
      const exAudio = new Audio(getExampleAudioPath(entry));
      exAudio.preload = 'auto';
      exAudio.load();
      exampleAudioCache[entry.word] = exAudio;
    }
  });
}

function _playFromCache(cache, word, onEnd) {
  const audio = cache[word];
  if (!audio) {
    if (onEnd) onEnd();
    return;
  }
  try {
    audio.pause();
    audio.currentTime = 0;
  } catch (e) {}
  const onEndHandler = () => {
    audio.removeEventListener('ended', onEndHandler);
    if (onEnd) onEnd();
  };
  audio.addEventListener('ended', onEndHandler);
  audio.play().catch(err => {
    console.warn('Audio play failed:', err);
    if (onEnd) onEnd();
  });
}

function playWordAudio(word, onEnd) {
  // Stop any example audio first to avoid overlap
  _stopCache(exampleAudioCache);
  _playFromCache(audioCache, word, onEnd);
}

function playExampleAudio(word, onEnd) {
  // Stop any definition audio first to avoid overlap
  _stopCache(audioCache);
  _playFromCache(exampleAudioCache, word, onEnd);
}

function _stopCache(cache) {
  Object.values(cache).forEach(a => {
    try { a.pause(); a.currentTime = 0; } catch (e) {}
  });
}

function stopAllAudio() {
  _stopCache(audioCache);
  _stopCache(exampleAudioCache);
}
