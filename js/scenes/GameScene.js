/* ============================================================
   GAME SCENE — Modern Pastel Edition
   ============================================================
   Flow: audio plays → 4 choices → click
   - Dùng HẾT 16 audio (no repeat)
   - Replay có tính phí (-5 pts)
   - Wrong (-25 pts)
*/

class GameScene extends Phaser.Scene {
  constructor() { super({ key: 'GameScene' }); }

  init() {
    this.questionIndex = 0;
    this.totalScore = 0;
    this.totalFirstTry = 0;
    this.questionResults = [];
    this.isQuestionActive = false;
    this.currentReplays = 0;
    this.currentAttempts = 0;
    this.currentExamplePlays = 0;  // số lần dùng "Hear Example" hint cho câu hiện tại
    this.currentHadWrong = false;  // track xem câu này có bị sai không

    // Main queue: 16 audio lần lượt
    if (GAME_CONFIG.useAllAudioNoRepeat) {
      this.mainQueue = generateFullQuestionSet();
    } else {
      this.mainQueue = [];
    }

    // Retry queue: các câu sai sẽ được thêm vào đây
    this.retryQueue = [];
    this.isInRetryMode = false;
    this.retryPassCount = 0;  // đếm pass để tránh infinite loop
    this.maxRetryPasses = GAME_CONFIG.maxRetryPasses || 3;
  }

  create() {
    console.log('[GameScene] create() running, classroomMode =', GAME_CONFIG.classroomMode);
    this.createBackground();
    this.createHUD();
    this.createPlayArea();
    this.createChoiceButtons();

    // CLASSROOM MODE: setup sync handlers
    if (GAME_CONFIG.classroomMode) {
      console.log('[GameScene] Setting up classroom sync');
      this.setupClassroomSync();
    }

    this.cameras.main.fadeIn(400, 254, 249, 243);
    this.time.delayedCall(500, () => this.nextQuestion());
  }

  // ========== CLASSROOM SYNC ==========
  setupClassroomSync() {
    if (typeof SYNC === 'undefined') return;

    // Expose to window for debugging (2-tab testing)
    window.__studentShowAnno = (text) => this.showAnnotation(text);
    window.__studentClearAnno = () => this.clearAnnotations();

    SYNC.on(SYNC.MSG.TEACHER_PLAY_AUDIO, () => {
      if (!this.currentQuestion) return;
      this.currentReplays++;
      this.updateReplayUI();
      this.playCurrentAudio();
    });

    SYNC.on(SYNC.MSG.TEACHER_PLAY_EXAMPLE, () => {
      if (!this.currentQuestion) return;
      this.currentExamplePlays++;
      this.updateReplayUI();
      this.playCurrentExampleAudio();
    });

    SYNC.on(SYNC.MSG.TEACHER_NEXT, () => {
      this.nextQuestion();
    });

    SYNC.on(SYNC.MSG.TEACHER_ANNOTATION, (data) => {
      this.showAnnotation(data.text);
    });

    SYNC.on(SYNC.MSG.TEACHER_CLEAR_ANNO, () => {
      this.clearAnnotations();
    });

    // Update teacher status indicator
    SYNC.onPeerOnline(() => this.updateTeacherStatusInline(true));
    SYNC.onPeerOffline(() => this.updateTeacherStatusInline(false));
  }

  updateTeacherStatusInline(online) {
    const el = document.getElementById('student-teacher-status');
    if (!el) return;
    if (online) {
      el.textContent = '🟢 Teacher online';
      el.className = 'status-online';
    } else {
      el.textContent = '⚪ Waiting for teacher';
      el.className = 'status-offline';
    }
  }

  showAnnotation(text) {
    // Delegate to global (registered in main.js, works even if scene unloaded)
    if (typeof window.showStudentAnnotation === 'function') {
      window.showStudentAnnotation(text);
    }
  }

  clearAnnotations() {
    if (typeof window.clearStudentAnnotations === 'function') {
      window.clearStudentAnnotations();
    }
  }

  // ========== BACKGROUND — soft pastel ==========
  createBackground() {
    const W = GAME_CONFIG.width;
    const H = GAME_CONFIG.height;

    this.add.rectangle(W / 2, H / 2, W, H, 0xFEF9F3);

    // Subtle pastel blobs
    const blobs = [
      { x: W * 0.1, y: H * 0.15, r: 180, color: 0xFFB3C1, alpha: 0.12 },
      { x: W * 0.9, y: H * 0.25, r: 160, color: 0xA8EAE5, alpha: 0.15 },
      { x: W * 0.15, y: H * 0.85, r: 140, color: 0xFFD93D, alpha: 0.1 },
      { x: W * 0.85, y: H * 0.8, r: 190, color: 0xC7B8EA, alpha: 0.1 }
    ];

    blobs.forEach(b => {
      this.add.circle(b.x, b.y, b.r, b.color, b.alpha);
    });
  }

  // ========== HUD — clean minimal ==========
  createHUD() {
    const W = GAME_CONFIG.width;
    const C = GAME_CONFIG.colors;

    // Top-left: progress chip (rộng hơn để chứa text to)
    this.questionChip = this.createChip(160, 62, 260, 'Question', this.getProgressText(), C.primary);

    // Top-center: replay · wrong · example-hint indicator
    this.replayChip = this.createChip(W / 2, 62, 360, 'Replays · Wrong · Hint', '0 · 0 · 💡0', C.secondary);

    // Top-right: score chip
    this.scoreChip = this.createChip(W - 160, 62, 260, 'Score', '0', C.accent, true);

    // Progress bar
    this.createProgressBar(W / 2, 100);
  }

  createChip(x, y, width, labelText, valueText, accentColor, darkText) {
    const CHIP_H = 60;   // tăng từ 44 → 60 để text to dễ đọc
    const topY = y - CHIP_H / 2;

    const shadowG = this.add.graphics();
    shadowG.fillStyle(0x2D3748, 0.06);
    shadowG.fillRoundedRect(x - width / 2, topY + 3, width, CHIP_H, CHIP_H / 2);

    const bg = this.add.graphics();
    bg.fillStyle(0xFFFFFF, 1);
    bg.fillRoundedRect(x - width / 2, topY, width, CHIP_H, CHIP_H / 2);
    bg.lineStyle(2, accentColor, 0.4);
    bg.strokeRoundedRect(x - width / 2, topY, width, CHIP_H, CHIP_H / 2);

    // Dot
    const dot = this.add.circle(x - width / 2 + 20, y, 7, accentColor, 1);

    // Label (to hơn + rõ hơn)
    const label = this.add.text(x - width / 2 + 36, y - 12, labelText.toUpperCase(), {
      fontFamily: 'Inter, Arial',
      fontSize: '12px',
      fontStyle: '700',
      color: '#718096',
      letterSpacing: 2
    }).setOrigin(0, 0.5);

    // Value (to hơn nhiều)
    const valueEl = this.add.text(x - width / 2 + 36, y + 10, valueText, {
      fontFamily: 'Inter, Arial',
      fontSize: '20px',
      fontStyle: '700',
      color: '#2D3748'
    }).setOrigin(0, 0.5);

    return { bg, dot, label, value: valueEl, x, y };
  }

  getProgressText() {
    if (this.isInRetryMode) {
      return '📚 Review ' + this.questionIndex + ' / ' +
             (this.mainQueue.length + this.questionIndex - this.mainQueue.length + this.retryQueue.length);
    }
    return this.questionIndex + ' / ' + this.mainQueue.length;
  }

  createProgressBar(x, y) {
    const W_BAR = 1000;
    const H_BAR = 6;
    const C = GAME_CONFIG.colors;

    // Track (background)
    this.progressTrack = this.add.graphics();
    this.progressTrack.fillStyle(0xE2E8F0, 1);
    this.progressTrack.fillRoundedRect(x - W_BAR / 2, y - H_BAR / 2, W_BAR, H_BAR, H_BAR / 2);

    // Fill
    this.progressFill = this.add.graphics();
    this.updateProgressBar(0);

    this._progressBarX = x - W_BAR / 2;
    this._progressBarY = y - H_BAR / 2;
    this._progressBarW = W_BAR;
    this._progressBarH = H_BAR;
  }

  updateProgressBar(percent) {
    if (!this.progressFill) return;
    const C = GAME_CONFIG.colors;
    this.progressFill.clear();
    const fillW = Math.max(6, this._progressBarW * percent);
    this.progressFill.fillStyle(C.primary, 1);
    this.progressFill.fillRoundedRect(
      this._progressBarX, this._progressBarY,
      fillW, this._progressBarH, this._progressBarH / 2
    );
  }

  // ========== PLAY AREA ==========
  createPlayArea() {
    const W = GAME_CONFIG.width;
    const centerY = 300;
    const offsetX = 165;  // half-distance between two button centers

    // LEFT: Definition (Listen Carefully) — coral
    this._buildAudioButton({
      key: 'def',
      x: W / 2 - offsetX,
      y: centerY,
      textureKey: 'playButton',
      glowKey: 'playGlow',
      labelText: 'LISTEN CAREFULLY',
      labelColor: '#FF6B8A',
      ringColor: 0xFF6B8A,
      barColor: 0xFF6B8A,
      onClick: () => this.onReplayClicked()
    });

    // RIGHT: Example (Hint) — deep navy
    this._buildAudioButton({
      key: 'ex',
      x: W / 2 + offsetX,
      y: centerY,
      textureKey: 'playButtonNavy',
      glowKey: 'playGlowNavy',
      labelText: 'EXAMPLE 💡',
      labelColor: '#2F3C7E',
      labelSubText: '−10 pts hint',
      ringColor: 0x2F3C7E,
      barColor: 0x2F3C7E,
      onClick: () => this.onExampleClicked()
    });
  }

  /**
   * Build 1 audio button (large playButton texture + glow + sonar ring +
   * sound-wave bars + label). Stores refs on `this` keyed by `key` prefix.
   */
  _buildAudioButton({ key, x, y, textureKey, glowKey, labelText, labelColor, labelSubText, ringColor, barColor, onClick }) {
    // Ambient pulsing glow
    const glow = this.add.image(x, y, glowKey || 'playGlow').setAlpha(0.45);
    const ambientTween = this.tweens.add({
      targets: glow,
      scale: { from: 1, to: 1.15 },
      alpha: { from: 0.45, to: 0.25 },
      duration: GAME_CONFIG.anim.playButtonPulse,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut'
    });

    // Main button
    const btn = this.add.image(x, y, textureKey || 'playButton').setInteractive({ useHandCursor: true });

    // Sonar ring (only visible while audio is playing)
    const ring = this.add.graphics();
    ring.lineStyle(5, ringColor, 1);
    ring.strokeCircle(0, 0, 95);
    ring.setPosition(x, y);
    ring.setAlpha(0);

    // Main label
    this.add.text(x, y + 125, labelText, {
      fontFamily: 'Inter, Arial',
      fontSize: '14px',
      fontStyle: '700',
      color: labelColor,
      letterSpacing: 5
    }).setOrigin(0.5);

    // Optional sub-label (e.g. score hint penalty)
    if (labelSubText) {
      this.add.text(x, y + 145, labelSubText, {
        fontFamily: 'Inter, Arial',
        fontSize: '10px',
        fontStyle: '500',
        color: '#A0AEC0'
      }).setOrigin(0.5);
    }

    // Sound-wave bars under the button
    const waveGroup = this.add.container(x, y + 168);
    const waveBars = [];
    const _barColor = barColor || 0xFF6B8A;
    for (let i = 0; i < 5; i++) {
      const bar = this.add.rectangle((i - 2) * 14, 0, 4, 18, _barColor);
      bar.setAlpha(0.3);
      waveGroup.add(bar);
      waveBars.push(bar);
    }

    // Hover / click — only in standalone mode (classroom = teacher-driven)
    if (!GAME_CONFIG.classroomMode) {
      btn.on('pointerover', () => {
        this.tweens.add({ targets: btn, scale: 1.08, duration: 150, ease: 'Cubic.out' });
      });
      btn.on('pointerout', () => {
        this.tweens.add({ targets: btn, scale: 1, duration: 150, ease: 'Cubic.out' });
      });
      btn.on('pointerdown', () => onClick && onClick());
    } else {
      btn.setAlpha(0.85);
    }

    this[key + 'Glow']        = glow;
    this[key + 'Button']      = btn;
    this[key + 'Ring']        = ring;
    this[key + 'AmbientTween'] = ambientTween;
    this[key + 'WaveBars']    = waveBars;
    this[key + 'RingTween']   = null;
    this[key + 'PlayingTween'] = null;
  }

  /**
   * Toggle "now playing" visual state on the audio button identified by key.
   * - Sonar ring ping out
   * - Glow becomes brighter + faster pulse
   * - Sound-wave bars dance
   */
  setButtonPlaying(key, isPlaying) {
    const ring     = this[key + 'Ring'];
    const glow     = this[key + 'Glow'];
    const bars     = this[key + 'WaveBars'];
    if (!ring || !glow || !bars) return;

    if (isPlaying) {
      // Sonar ring: scale out + fade
      ring.setAlpha(0);
      ring.setScale(1);
      if (this[key + 'RingTween']) this[key + 'RingTween'].stop();
      this[key + 'RingTween'] = this.tweens.add({
        targets: ring,
        scale: { from: 1, to: 1.45 },
        alpha: { from: 0.85, to: 0 },
        duration: 900,
        repeat: -1,
        ease: 'Sine.out'
      });

      // Brighter, faster glow
      if (this[key + 'AmbientTween']) this[key + 'AmbientTween'].stop();
      this.tweens.killTweensOf(glow);
      this[key + 'PlayingTween'] = this.tweens.add({
        targets: glow,
        scale: { from: 1.05, to: 1.25 },
        alpha: { from: 0.85, to: 0.5 },
        duration: 600,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.inOut'
      });

      this._startBars(bars);
    } else {
      // Stop sonar
      if (this[key + 'RingTween']) {
        this[key + 'RingTween'].stop();
        this[key + 'RingTween'] = null;
      }
      ring.setAlpha(0);
      ring.setScale(1);

      // Restore ambient glow
      if (this[key + 'PlayingTween']) {
        this[key + 'PlayingTween'].stop();
        this[key + 'PlayingTween'] = null;
      }
      this.tweens.killTweensOf(glow);
      glow.setScale(1);
      glow.setAlpha(0.45);
      this[key + 'AmbientTween'] = this.tweens.add({
        targets: glow,
        scale: { from: 1, to: 1.15 },
        alpha: { from: 0.45, to: 0.25 },
        duration: GAME_CONFIG.anim.playButtonPulse,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.inOut'
      });

      this._stopBars(bars);
    }
  }

  _startBars(bars) {
    bars.forEach((bar, i) => {
      bar.setAlpha(1);
      this.tweens.add({
        targets: bar,
        scaleY: { from: 0.4, to: 2.5 },
        duration: 300 + Math.random() * 200,
        yoyo: true,
        repeat: -1,
        delay: i * 60,
        ease: 'Sine.inOut'
      });
    });
  }

  _stopBars(bars) {
    bars.forEach(bar => {
      this.tweens.killTweensOf(bar);
      bar.scaleY = 1;
      bar.setAlpha(0.3);
    });
  }

  // ========== CHOICE BUTTONS ==========
  createChoiceButtons() {
    const W = GAME_CONFIG.width;
    const baseY = 555;
    const colWidth = 590;
    const rowHeight = 130;

    this.choiceButtons = [];
    for (let i = 0; i < 4; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = W / 2 + (col === 0 ? -1 : 1) * colWidth / 2;
      const y = baseY + row * rowHeight;

      const container = this.add.container(x, y);

      // Shadow
      const shadow = this.add.graphics();
      shadow.fillStyle(0x2D3748, 0.08);
      shadow.fillRoundedRect(-280, -60 + 5, 560, 120, 18);
      container.add(shadow);

      const bg = this.add.image(0, 0, 'choiceNormal').setInteractive({ useHandCursor: true });
      const text = this.add.text(0, 0, '', {
        fontFamily: 'Inter, Arial',
        fontSize: '30px',
        fontStyle: '700',
        color: '#2D3748'
      }).setOrigin(0.5);

      container.add([bg, text]);
      container.bg = bg;
      container.textObj = text;
      container.shadow = shadow;
      container.disabled = false;
      container.choiceIdx = i;
      container.baseY = y;

      bg.on('pointerover', () => {
        if (container.disabled || !this.isQuestionActive) return;
        bg.setTexture('choiceHover');
        text.setColor('#FF6B8A');
        this.tweens.add({
          targets: container,
          y: container.baseY - 4,
          duration: 150,
          ease: 'Cubic.out'
        });
      });
      bg.on('pointerout', () => {
        if (container.disabled || !this.isQuestionActive) return;
        bg.setTexture('choiceNormal');
        text.setColor('#2D3748');
        this.tweens.add({
          targets: container,
          y: container.baseY,
          duration: 150,
          ease: 'Cubic.out'
        });
      });
      bg.on('pointerdown', () => this.onChoiceClicked(container));

      this.choiceButtons.push(container);
    }
  }

  // ========== QUESTION FLOW ==========
  nextQuestion() {
    this.clearWaitingLabel();
    this.currentReplays = 0;
    this.currentAttempts = 0;
    this.currentExamplePlays = 0;
    this.currentHadWrong = false;
    this.isQuestionActive = true;

    // Xác định câu kế tiếp từ main queue hoặc retry queue
    let nextQ = null;

    if (this.questionIndex < this.mainQueue.length) {
      // Vẫn trong main queue
      nextQ = this.mainQueue[this.questionIndex];
      this.isInRetryMode = false;
    } else if (this.retryQueue.length > 0 && this.retryPassCount < this.maxRetryPasses) {
      // Hết main queue → bắt đầu retry mode
      nextQ = this.retryQueue.shift();
      if (!this.isInRetryMode) {
        // Vừa mới chuyển vào retry mode
        this.isInRetryMode = true;
        this.retryPassCount++;
        this.showRetryBanner();
      }
    } else {
      // Hết tất cả
      this.endGame();
      return;
    }

    this.questionIndex++;
    this.currentQuestion = nextQ;

    this.updateProgressChip();
    this.updateReplayUI();
    this.updateProgressBar(this.getProgressPercent());

    this.resetChoiceButtons();

    // Clear old annotations when new question comes
    if (GAME_CONFIG.classroomMode) {
      this.clearAnnotations();
    }

    // Notify teacher ready
    if (GAME_CONFIG.classroomMode && typeof SYNC !== 'undefined') {
      SYNC.send(SYNC.MSG.STUDENT_READY, {
        questionIndex: this.questionIndex,
        totalQuestions: this.mainQueue.length,
        isInRetryMode: this.isInRetryMode,
        correctWord: this.currentQuestion.correct.word,
        correctDefinition: this.currentQuestion.correct.definition,
        correctExample: this.currentQuestion.correct.example,
        choices: this.currentQuestion.choices.map(c => c.word)
      });
    }

    // Auto-play only if NOT classroom mode
    if (!GAME_CONFIG.classroomMode) {
      this.time.delayedCall(500, () => {
        this.playCurrentAudio();
      });
    }
  }

  getProgressPercent() {
    // Tổng = main queue size + các retry đã hoặc sắp được làm
    const total = this.mainQueue.length + this.retryQueue.length + this.questionIndex;
    return Math.min(1, this.questionIndex / Math.max(total, this.mainQueue.length));
  }

  showRetryBanner() {
    const W = GAME_CONFIG.width;
    const H = GAME_CONFIG.height;

    const banner = this.add.container(W / 2, H / 2);
    banner.setDepth(200);

    // Shadow
    const shadow = this.add.graphics();
    shadow.fillStyle(0x2D3748, 0.15);
    shadow.fillRoundedRect(-220, -50 + 6, 440, 100, 20);
    banner.add(shadow);

    // Card
    const bg = this.add.graphics();
    bg.fillStyle(0xFFFFFF, 1);
    bg.fillRoundedRect(-220, -50, 440, 100, 20);
    bg.lineStyle(2, 0xFFD93D, 1);
    bg.strokeRoundedRect(-220, -50, 440, 100, 20);
    banner.add(bg);

    // Icon
    banner.add(this.add.text(-170, 0, '📚', { fontSize: '44px' }).setOrigin(0.5));

    // Label
    banner.add(this.add.text(-120, -14, 'REVIEW TIME', {
      fontFamily: 'Inter, Arial', fontSize: '11px', fontStyle: '700',
      color: '#FFD93D', letterSpacing: 4
    }).setOrigin(0, 0.5));

    banner.add(this.add.text(-120, 10, 'Let\'s try the words again', {
      fontFamily: 'Inter, Arial', fontSize: '16px', fontStyle: '600',
      color: '#2D3748'
    }).setOrigin(0, 0.5));

    banner.setScale(0);
    this.tweens.add({
      targets: banner,
      scale: 1,
      duration: 500,
      ease: 'Back.out',
      onComplete: () => {
        this.time.delayedCall(1500, () => {
          this.tweens.add({
            targets: banner,
            scale: 0,
            alpha: 0,
            duration: 400,
            ease: 'Back.in',
            onComplete: () => banner.destroy()
          });
        });
      }
    });
  }

  playCurrentAudio() {
    if (!this.currentQuestion) return;
    // Stop the other button's playing visual (audio caches are stopped in playWordAudio)
    this.setButtonPlaying('ex', false);
    this.setButtonPlaying('def', true);
    playWordAudio(this.currentQuestion.correct.word, () => {
      this.setButtonPlaying('def', false);
    });
  }

  playCurrentExampleAudio() {
    if (!this.currentQuestion) return;
    this.setButtonPlaying('def', false);
    this.setButtonPlaying('ex', true);
    playExampleAudio(this.currentQuestion.correct.word, () => {
      this.setButtonPlaying('ex', false);
    });
  }

  resetChoiceButtons() {
    this.choiceButtons.forEach((btn, i) => {
      const choice = this.currentQuestion.choices[i];
      btn.textObj.setText(choice.word);
      btn.textObj.setColor('#2D3748');
      btn.word = choice.word;
      btn.bg.setTexture('choiceNormal');
      btn.disabled = false;
      btn.setAlpha(0);
      btn.y = btn.baseY + 20;

      this.tweens.add({
        targets: btn,
        alpha: 1,
        y: btn.baseY,
        duration: 400,
        delay: i * 80,
        ease: 'Cubic.out'
      });
    });
  }

  // ========== BUTTON HANDLERS ==========
  onReplayClicked() {
    if (!this.isQuestionActive) return;
    this.currentReplays++;
    this.updateReplayUI();
    this.playCurrentAudio();
  }

  onExampleClicked() {
    if (!this.isQuestionActive) return;
    this.currentExamplePlays++;
    this.updateReplayUI();
    this.playCurrentExampleAudio();
  }

  updateReplayUI() {
    if (!this.replayChip) return;
    this.replayChip.value.setText(
      this.currentReplays + ' · ' + this.currentAttempts + ' · 💡' + this.currentExamplePlays
    );
  }

  updateProgressChip() {
    if (!this.questionChip) return;
    this.questionChip.value.setText(this.getProgressText());
  }

  // ========== CHOICE HANDLER ==========
  onChoiceClicked(container) {
    if (!this.isQuestionActive || container.disabled) return;

    const isCorrect = container.word === this.currentQuestion.correct.word;
    if (isCorrect) this.handleCorrect(container);
    else this.handleWrong(container);
  }

  handleCorrect(container) {
    this.isQuestionActive = false;
    container.bg.setTexture('choiceCorrect');
    container.textObj.setColor('#6BCB77');

    this.choiceButtons.forEach(btn => {
      if (btn !== container) btn.disabled = true;
    });

    const S = GAME_CONFIG.scoring;
    let points = S.basePerQuestion;
    points -= this.currentReplays * S.replayPenalty;
    points -= this.currentAttempts * S.wrongPenalty;
    points -= this.currentExamplePlays * (S.examplePenalty || 10);
    points = Math.max(S.minScorePerQuestion, points);

    // Retry mode: điểm x0.5 (câu lặp lại giá trị thấp hơn, tránh farm)
    if (this.isInRetryMode) {
      points = Math.floor(points * 0.5);
    }

    this.totalScore += points;
    if (this.currentAttempts === 0 && this.currentReplays <= 1 && !this.isInRetryMode) {
      this.totalFirstTry++;
    }

    // Nếu câu này có sai → thêm vào retry queue để lặp lại sau
    if (this.currentHadWrong && this.retryPassCount < this.maxRetryPasses) {
      // Clone câu hỏi, shuffle lại choices để không nhớ vị trí
      const retryQ = {
        correct: this.currentQuestion.correct,
        choices: shuffleArray(this.currentQuestion.choices.slice())
      };
      this.retryQueue.push(retryQ);
    }

    this.updateScoreUI();
    this.showFloatingText(container.x, container.y - 55,
      '+' + points, '#6BCB77', 32);

    this.softBurst(container.x, container.y, 0x6BCB77);

    this.questionResults.push({
      word: this.currentQuestion.correct.word,
      points,
      replays: this.currentReplays,
      wrongs: this.currentAttempts,
      isRetry: this.isInRetryMode
    });

    // Notify teacher — wait for NEXT signal
    if (GAME_CONFIG.classroomMode && typeof SYNC !== 'undefined') {
      SYNC.send(SYNC.MSG.STUDENT_ANSWERED, {
        word: container.word,
        isCorrect: true,
        replays: this.currentReplays,
        wrongs: this.currentAttempts,
        points
      });
      SYNC.send(SYNC.MSG.STUDENT_WAIT_NEXT, {});

      // Show "waiting for teacher" on student screen
      this.showWaitingForTeacher();
      return;  // don't auto-advance — wait for TEACHER_NEXT
    }

    this.time.delayedCall(1800, () => this.nextQuestion());
  }

  showWaitingForTeacher() {
    const W = GAME_CONFIG.width;
    if (this.waitingLabel) this.waitingLabel.destroy();
    if (this.waitingLabelBg) this.waitingLabelBg.destroy();

    // Vẽ 1 banner rộng ngang trên cùng vùng choices để không chồng "LISTEN CAREFULLY"
    // Y=475 ở giữa, phía trên choice buttons (baseY=540)
    const bannerY = 475;

    // Background pill màu xanh nhẹ
    this.waitingLabelBg = this.add.graphics().setDepth(99);
    this.waitingLabelBg.fillStyle(0xD1FAE5, 0.95);  // soft green
    this.waitingLabelBg.fillRoundedRect(W / 2 - 320, bannerY - 22, 640, 44, 22);
    this.waitingLabelBg.lineStyle(2, 0x6BCB77, 1);
    this.waitingLabelBg.strokeRoundedRect(W / 2 - 320, bannerY - 22, 640, 44, 22);

    this.waitingLabel = this.add.text(W / 2, bannerY, '✅  Correct! Waiting for teacher to continue…', {
      fontFamily: 'Inter, Arial',
      fontSize: '20px',
      fontStyle: '600',
      color: '#065F46'   // dark green text
    }).setOrigin(0.5).setDepth(100);

    this.tweens.add({
      targets: [this.waitingLabel, this.waitingLabelBg],
      alpha: { from: 0.7, to: 1 },
      duration: 1200,
      yoyo: true,
      repeat: -1
    });
  }

  clearWaitingLabel() {
    if (this.waitingLabel) {
      this.waitingLabel.destroy();
      this.waitingLabel = null;
    }
    if (this.waitingLabelBg) {
      this.waitingLabelBg.destroy();
      this.waitingLabelBg = null;
    }
  }

  handleWrong(container) {
    container.bg.setTexture('choiceWrong');
    container.textObj.setColor('#F87171');
    this.currentAttempts++;
    this.currentHadWrong = true;
    this.updateReplayUI();

    // Notify teacher of wrong pick
    if (GAME_CONFIG.classroomMode && typeof SYNC !== 'undefined') {
      SYNC.send(SYNC.MSG.STUDENT_ANSWERED, {
        word: container.word,
        isCorrect: false,
        replays: this.currentReplays,
        wrongs: this.currentAttempts
      });
    }

    this.tweens.add({
      targets: container,
      x: { from: container.x - 10, to: container.x },
      duration: 60,
      yoyo: true,
      repeat: 3
    });
    this.cameras.main.shake(150, 0.003);

    this.time.delayedCall(700, () => {
      container.bg.setTexture('choiceDisabled');
      container.textObj.setColor('#A0AEC0');
      container.disabled = true;
      container.setAlpha(0.6);
    });

    this.showFloatingText(container.x, container.y - 45,
      '−25', '#F87171', 22);
  }

  updateScoreUI() {
    this.scoreChip.value.setText(this.totalScore.toString());
    this.tweens.add({
      targets: this.scoreChip.value,
      scale: { from: 1.3, to: 1 },
      duration: 300,
      ease: 'Back.out'
    });
  }

  softBurst(x, y, color) {
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      const dist = 30 + Math.random() * 50;
      const p = this.add.image(x, y, 'particle').setTint(color).setScale(0.6);
      this.tweens.add({
        targets: p,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        scale: 0, alpha: 0,
        duration: 600,
        ease: 'Cubic.out',
        onComplete: () => p.destroy()
      });
    }
  }

  showFloatingText(x, y, text, color, size) {
    const t = this.add.text(x, y, text, {
      fontFamily: 'Inter, Arial',
      fontSize: (size || 22) + 'px',
      fontStyle: '700',
      color: color
    }).setOrigin(0.5).setDepth(100);

    this.tweens.add({
      targets: t,
      y: y - 60, alpha: 0,
      duration: 900, ease: 'Cubic.out',
      onComplete: () => t.destroy()
    });
  }

  endGame() {
    stopAllAudio();
    this.cameras.main.fadeOut(500, 254, 249, 243);
    this.time.delayedCall(500, () => {
      this.scene.start('ResultScene', {
        score: this.totalScore,
        firstTry: this.totalFirstTry,
        results: this.questionResults
      });
    });
  }
}
