/* ============================================================
   TEACHER — Control panel logic
   ============================================================ */

window.teacherState = {
  currentQuestion: null,     // { correctWord, correctDefinition, choices, questionIndex, isInRetryMode }
  studentAnswered: false,
  studentCorrect: false,
  studentOnline: false,
  audioHasPlayed: false,

  // Stats
  totalCorrect: 0,
  totalWrong: 0,
  totalReplays: 0,
  annotationHistory: [],     // [{ text, time }]
  studentMessages: [],       // [{ text, time, seen }]
  unseenMessages: 0
};

var teacherState = window.teacherState;

window.initTeacher = function () {
  setupTeacherSyncHandlers();
  setupTeacherButtons();
  updateTeacherUI();
};

// ============== SYNC HANDLERS ==============
function setupTeacherSyncHandlers() {
  SYNC.on(SYNC.MSG.STUDENT_HELLO, () => {
    teacherState.studentOnline = true;
    updateStudentStatus();
  });

  SYNC.on(SYNC.MSG.STUDENT_READY, (data) => {
    teacherState.currentQuestion = data;
    teacherState.studentAnswered = false;
    teacherState.studentCorrect = false;
    teacherState.audioHasPlayed = false;
    updateTeacherUI();
  });

  SYNC.on(SYNC.MSG.STUDENT_ANSWERED, (data) => {
    teacherState.studentAnswered = true;
    teacherState.studentCorrect = data.isCorrect;

    if (data.isCorrect) {
      teacherState.totalCorrect++;
    } else {
      teacherState.totalWrong++;
    }

    updateStudentAnswerDisplay(data);
    updateStats();
    updateNextButton();
  });

  SYNC.on(SYNC.MSG.STUDENT_WAIT_NEXT, () => {
    updateNextButton();  // enable next button
  });

  SYNC.on(SYNC.MSG.STUDENT_MESSAGE, (data) => {
    if (!data || !data.text) return;
    teacherState.studentMessages.unshift({
      text: data.text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      seen: false
    });
    if (teacherState.studentMessages.length > 50) {
      teacherState.studentMessages.length = 50;
    }
    teacherState.unseenMessages++;
    renderStudentMessages();
    flashStudentMessagePanel();
  });

  SYNC.onPeerOnline(() => {
    teacherState.studentOnline = true;
    updateStudentStatus();
  });
  SYNC.onPeerOffline(() => {
    teacherState.studentOnline = false;
    updateStudentStatus();
  });
}

// ============== BUTTON HANDLERS ==============
function setupTeacherButtons() {
  document.getElementById('t-play-btn').addEventListener('click', onPlayAudioClicked);
  document.getElementById('t-example-btn').addEventListener('click', onPlayExampleClicked);
  document.getElementById('t-next-btn').addEventListener('click', onNextClicked);
  document.getElementById('t-anno-send').addEventListener('click', onSendAnnotation);
  document.getElementById('t-anno-clear').addEventListener('click', onClearAnnotations);

  const msgClearBtn = document.getElementById('t-msg-clear');
  if (msgClearBtn) msgClearBtn.addEventListener('click', onClearStudentMessages);

  // Enter key in input
  document.getElementById('t-anno-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') onSendAnnotation();
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    // Don't trigger if typing in annotation input
    if (e.target.id === 't-anno-input') return;

    if (e.key === ' ') {  // Space = play
      e.preventDefault();
      onPlayAudioClicked();
    }
    if (e.key === 'e' || e.key === 'E') {  // E = play example (hint)
      onPlayExampleClicked();
    }
    if (e.key === 'Enter') {  // Enter = next (if enabled)
      const btn = document.getElementById('t-next-btn');
      if (!btn.disabled) onNextClicked();
    }
  });
}

function onPlayAudioClicked() {
  if (!teacherState.studentOnline) {
    alert('Student is not connected yet. Open Student tab first.');
    return;
  }
  SYNC.send(SYNC.MSG.TEACHER_PLAY_AUDIO, {});
  teacherState.audioHasPlayed = true;

  if (!teacherState.studentAnswered) {
    teacherState.totalReplays++;
  }
  updateStats();

  // Flash play button
  const btn = document.getElementById('t-play-btn');
  btn.style.transform = 'scale(0.96)';
  setTimeout(() => btn.style.transform = '', 100);
}

function onPlayExampleClicked() {
  if (!teacherState.studentOnline) {
    alert('Student is not connected yet. Open Student tab first.');
    return;
  }
  if (!teacherState.currentQuestion || !teacherState.currentQuestion.correctExample) {
    return;
  }
  SYNC.send(SYNC.MSG.TEACHER_PLAY_EXAMPLE, {});
  teacherState.totalExamples = (teacherState.totalExamples || 0) + 1;
  updateStats();

  // Local playback for teacher reference
  if (typeof exampleAudioCache !== 'undefined') {
    const word = teacherState.currentQuestion.correctWord;
    const audio = exampleAudioCache[word];
    if (audio) {
      try {
        audio.pause();
        audio.currentTime = 0;
        audio.play().catch(() => {});
      } catch (e) {}
    }
  }

  // Flash example button
  const btn = document.getElementById('t-example-btn');
  if (btn) {
    btn.style.transform = 'scale(0.96)';
    setTimeout(() => btn.style.transform = '', 100);
  }
}

function onNextClicked() {
  SYNC.send(SYNC.MSG.TEACHER_NEXT, {});
  // Reset local state for next question
  teacherState.studentAnswered = false;
  teacherState.audioHasPlayed = false;
  document.getElementById('t-next-btn').disabled = true;
  document.getElementById('t-next-sub').textContent = 'Waiting for correct answer...';
  document.getElementById('t-student-answer').textContent = 'Waiting to play audio...';
}

function onSendAnnotation() {
  const input = document.getElementById('t-anno-input');
  const text = input.value.trim();
  if (!text) return;

  SYNC.send(SYNC.MSG.TEACHER_ANNOTATION, { text });
  addAnnotationToHistory(text);
  input.value = '';
  input.focus();
}

function onClearAnnotations() {
  SYNC.send(SYNC.MSG.TEACHER_CLEAR_ANNO, {});
  teacherState.annotationHistory = [];
  renderAnnotationHistory();
}

function sendQuickWord(word) {
  SYNC.send(SYNC.MSG.TEACHER_ANNOTATION, { text: word });
  addAnnotationToHistory(word);
}

function addAnnotationToHistory(text) {
  teacherState.annotationHistory.unshift({
    text,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  });
  renderAnnotationHistory();
}

function onClearStudentMessages() {
  teacherState.studentMessages = [];
  teacherState.unseenMessages = 0;
  renderStudentMessages();
}

function renderStudentMessages() {
  const list = document.getElementById('t-msg-list');
  const badge = document.getElementById('t-msg-badge');
  if (!list) return;

  if (badge) {
    const n = teacherState.unseenMessages;
    badge.textContent = n + (n === 1 ? ' new' : ' new');
    badge.classList.toggle('has-new', n > 0);
  }

  list.innerHTML = '';
  if (teacherState.studentMessages.length === 0) {
    list.innerHTML = '<li class="empty">No messages from student yet</li>';
    return;
  }

  teacherState.studentMessages.forEach((entry, idx) => {
    const li = document.createElement('li');
    if (!entry.seen && idx < teacherState.unseenMessages) li.classList.add('unseen');
    const textSpan = document.createElement('span');
    textSpan.className = 't-msg-text';
    textSpan.textContent = entry.text;
    const timeSpan = document.createElement('span');
    timeSpan.className = 't-msg-time';
    timeSpan.textContent = entry.time;
    li.appendChild(textSpan);
    li.appendChild(timeSpan);
    list.appendChild(li);
  });

  // Mark all as seen after they render (user saw the panel update)
  // Keep counter for visual flash; reset on next tick so user notices
  setTimeout(() => {
    teacherState.studentMessages.forEach(m => m.seen = true);
    teacherState.unseenMessages = 0;
    if (badge) {
      badge.textContent = '0 new';
      badge.classList.remove('has-new');
    }
    document.querySelectorAll('#t-msg-list li.unseen').forEach(el => el.classList.remove('unseen'));
  }, 4000);
}

function flashStudentMessagePanel() {
  const card = document.querySelector('.t-msg-card');
  if (!card) return;
  card.classList.remove('flash');
  void card.offsetWidth;
  card.classList.add('flash');
}

function renderAnnotationHistory() {
  const list = document.getElementById('t-anno-history');
  list.innerHTML = '';

  if (teacherState.annotationHistory.length === 0) {
    list.innerHTML = '<li class="empty">No words sent yet</li>';
    return;
  }

  teacherState.annotationHistory.forEach(entry => {
    const li = document.createElement('li');
    li.innerHTML = '<span>' + entry.text + '</span><span class="anno-time">' + entry.time + '</span>';
    list.appendChild(li);
  });
}

// ============== UI UPDATES ==============
function updateTeacherUI() {
  const q = teacherState.currentQuestion;
  const exEl = document.getElementById('t-correct-example');
  if (!q) {
    document.getElementById('t-correct-word').textContent = '—';
    document.getElementById('t-correct-def').textContent = '—';
    if (exEl) exEl.textContent = '—';
    document.getElementById('t-progress').textContent = '—';
    document.getElementById('t-anno-quick-btns').innerHTML = '';
    return;
  }

  document.getElementById('t-correct-word').textContent = q.correctWord;
  document.getElementById('t-correct-def').textContent = '"' + (q.correctDefinition || '') + '"';
  if (exEl) exEl.textContent = q.correctExample ? '💡 ' + q.correctExample : '';

  const progressText = (q.isInRetryMode ? '📚 Review · ' : '') +
    (q.questionIndex) + ' / ' + q.totalQuestions;
  document.getElementById('t-progress').textContent = progressText;

  // Student status
  document.getElementById('t-student-answer').textContent =
    teacherState.audioHasPlayed
      ? (teacherState.studentAnswered
          ? (teacherState.studentCorrect ? '✅ Answered CORRECTLY' : '❌ Answered WRONG — will retry')
          : '👂 Listening...')
      : '⏸️ Audio not played yet';

  // Quick word buttons (for annotation)
  renderQuickButtons(q);

  // Next button state
  updateNextButton();
}

function renderQuickButtons(question) {
  const container = document.getElementById('t-anno-quick-btns');
  container.innerHTML = '';

  if (!question || !question.choices) return;

  // Extract key words from the correct definition (simple split)
  const defWords = (question.correctDefinition || '')
    .replace(/[(),]/g, '')
    .split(' ')
    .filter(w => w.length > 3);

  const allWords = [...new Set([
    question.correctWord,
    ...question.choices,
    ...defWords
  ])];

  allWords.slice(0, 10).forEach(word => {
    const btn = document.createElement('button');
    btn.className = 't-quick-btn';
    btn.textContent = word;
    btn.onclick = () => sendQuickWord(word);
    container.appendChild(btn);
  });
}

function updateStudentAnswerDisplay(data) {
  const el = document.getElementById('t-student-answer');
  if (data.isCorrect) {
    el.textContent = '✅ CORRECT: "' + data.word + '"';
    el.style.color = '#6BCB77';
  } else {
    el.textContent = '❌ WRONG: "' + data.word + '" (try ' + (data.wrongs) + ')';
    el.style.color = '#F87171';
  }
}

function updateNextButton() {
  const btn = document.getElementById('t-next-btn');
  const sub = document.getElementById('t-next-sub');

  if (teacherState.studentAnswered && teacherState.studentCorrect) {
    btn.disabled = false;
    sub.textContent = '✅ Student answered correctly — click to continue';
  } else if (teacherState.studentAnswered && !teacherState.studentCorrect) {
    btn.disabled = true;
    sub.textContent = 'Student needs to try again...';
  } else {
    btn.disabled = true;
    sub.textContent = teacherState.audioHasPlayed
      ? 'Waiting for student to answer...'
      : 'Waiting for correct answer...';
  }
}

function updateStudentStatus() {
  const el = document.getElementById('teacher-student-status');
  if (teacherState.studentOnline) {
    el.textContent = '🟢 Student online';
    el.className = 'status-online';
  } else {
    el.textContent = '⚪ Student offline';
    el.className = 'status-offline';
  }
}

function updateStats() {
  document.getElementById('t-stat-correct').textContent = teacherState.totalCorrect;
  document.getElementById('t-stat-wrong').textContent = teacherState.totalWrong;
  document.getElementById('t-stat-replays').textContent = teacherState.totalReplays;
  const exEl = document.getElementById('t-stat-examples');
  if (exEl) exEl.textContent = teacherState.totalExamples || 0;
}
