/* ════════════════════════════════════════
   StudyOS — App Logic
   ════════════════════════════════════════ */

// ── State ──────────────────────────────────────────────────────────────────
const STATE = {
  subjects: [],
  tasks: [],
  routineBlocks: [],
  notes: [],
  pomodoroSessions: [],
  weeklyHours: [0,0,0,0,0,0,0],   // Mon–Sun
  streak: 0,
  lastActiveDate: null,
  currentSubjectId: null,
  activeNoteId: null,
  editingNoteId: null,
};

// ── Persistence ────────────────────────────────────────────────────────────
function save() { localStorage.setItem('studyos_v2', JSON.stringify(STATE)); }

function load() {
  const raw = localStorage.getItem('studyos_v2');
  if (!raw) return;
  try {
    const data = JSON.parse(raw);
    Object.assign(STATE, data);
  } catch(e) { console.warn('Load failed', e); }
}

// ── Init ───────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  load();
  checkStreak();
  setGreeting();
  newQuote();
  renderAll();
  initWeeklyChart();
  renderPomoSessions();
  updatePomoSubjectSelect();
});

function renderAll() {
  renderDashboard();
  renderSubjectsGrid();
  renderTasksList();
  renderRoutineGrid();
  updateBadge();
  updateGlobalExerciseSelectors();
  renderNotesPage();
}

// ── Navigation ──────────────────────────────────────────────────────────────
function navigate(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('page-' + page)?.classList.add('active');
  document.querySelector(`[data-page="${page}"]`)?.classList.add('active');
  if (page === 'subjects') closeSubjectDetail();
  if (page === 'notes') renderNotesPage();
}

// ── Greeting ───────────────────────────────────────────────────────────────
function setGreeting() {
  const h = new Date().getHours();
  const g = h < 12 ? 'Bom dia! 🌤' : h < 18 ? 'Boa tarde! ☀️' : 'Boa noite! 🌙';
  document.getElementById('greeting').textContent = g;
}

// ── Streak ─────────────────────────────────────────────────────────────────
function checkStreak() {
  const today = new Date().toDateString();
  const last = STATE.lastActiveDate;
  if (last !== today) {
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    if (last === yesterday) { STATE.streak = (STATE.streak || 0) + 1; }
    else if (last !== today) { STATE.streak = 1; }
    STATE.lastActiveDate = today;
    save();
  }
  document.getElementById('streak-count').textContent = STATE.streak || 1;
}

// ── Motivation Quotes ──────────────────────────────────────────────────────
const QUOTES = [
  '"O sucesso é a soma de pequenos esforços repetidos dia após dia."',
  '"Educação é a arma mais poderosa que você pode usar para mudar o mundo."',
  '"O único lugar onde o sucesso vem antes do trabalho é no dicionário."',
  '"Não é sobre ter tempo, é sobre fazer tempo."',
  '"Cada especialista já foi um iniciante."',
  '"Disciplina é a ponte entre metas e conquistas."',
  '"O aprendizado é um tesouro que acompanha seu dono em todo lugar."',
  '"Comece onde você está. Use o que você tem. Faça o que você pode."',
];

function newQuote() {
  const el = document.getElementById('motivation-quote');
  if (el) el.textContent = QUOTES[Math.floor(Math.random() * QUOTES.length)];
}

// ── Toast ──────────────────────────────────────────────────────────────────
function toast(msg, type = 'info') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast show ${type}`;
  clearTimeout(t._t);
  t._t = setTimeout(() => { t.className = 'toast'; }, 2800);
}

// ── Modal ──────────────────────────────────────────────────────────────────
function openModal(id) {
  populateModalSelects();
  document.getElementById(id)?.classList.add('open');
}
function closeModal(id) { document.getElementById(id)?.classList.remove('open'); }

document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.remove('open');
  }
});

function populateModalSelects() {
  const selects = ['task-subject','block-subject','note-subject-sel'];
  selects.forEach(selId => {
    const sel = document.getElementById(selId);
    if (!sel) return;
    const cur = sel.value;
    sel.innerHTML = '<option value="">— Sem matéria —</option>';
    STATE.subjects.forEach(s => {
      sel.innerHTML += `<option value="${s.id}">${s.icon} ${s.name}</option>`;
    });
    sel.value = cur;
  });
  const notesFilter = document.getElementById('notes-filter-subject');
  if (notesFilter) {
    notesFilter.innerHTML = '<option value="">Todas as matérias</option>';
    STATE.subjects.forEach(s => {
      notesFilter.innerHTML += `<option value="${s.id}">${s.icon} ${s.name}</option>`;
    });
  }
}

// ════════════════════════════════════════
//  SUBJECTS
// ════════════════════════════════════════

function addSubject() {
  const name = document.getElementById('new-subject-name').value.trim();
  if (!name) { toast('Digite o nome da matéria.', 'error'); return; }
  const subject = {
    id: uid(),
    name,
    icon: document.getElementById('new-subject-icon').value.trim() || '📘',
    color: document.getElementById('new-subject-color').value,
    desc: document.getElementById('new-subject-desc').value.trim(),
    progress: 0,
    lessons: [],
    createdAt: Date.now(),
  };
  STATE.subjects.push(subject);
  save();
  closeModal('modal-add-subject');
  clearInputs(['new-subject-name','new-subject-icon','new-subject-desc']);
  document.getElementById('new-subject-color').value = '#6366f1';
  renderAll();
  toast(`Matéria "${name}" criada! 🎉`, 'success');
}

function deleteSubject(id, e) {
  e.stopPropagation();
  if (!confirm('Excluir esta matéria? Todas as lições e dados serão perdidos.')) return;
  STATE.subjects = STATE.subjects.filter(s => s.id !== id);
  STATE.tasks = STATE.tasks.filter(t => t.subjectId !== id);
  STATE.routineBlocks = STATE.routineBlocks.filter(b => b.subjectId !== id);
  STATE.notes = STATE.notes.filter(n => n.subjectId !== id);
  save();
  renderAll();
  closeSubjectDetail();
  toast('Matéria removida.', 'error');
}

function renderSubjectsGrid() {
  const grid = document.getElementById('subjects-grid');
  if (!grid) return;
  if (STATE.subjects.length === 0) {
    grid.innerHTML = '<p class="empty-msg">Nenhuma matéria. Clique em "+ Nova Matéria" para começar.</p>';
    return;
  }
  grid.innerHTML = STATE.subjects.map(s => {
    const lessons = s.lessons || [];
    const tasks = STATE.tasks.filter(t => t.subjectId === s.id);
    return `
    <div class="subject-card" onclick="openSubjectDetail('${s.id}')" style="--card-color:${s.color}">
      <div class="subject-card-icon">${s.icon}</div>
      <div class="subject-card-name">${esc(s.name)}</div>
      <div class="subject-card-desc">${esc(s.desc || '')}</div>
      <div class="progress-bar-wrap">
        <div class="progress-bar-track">
          <div class="progress-bar-fill" style="width:${s.progress}%;background:${s.color}"></div>
        </div>
        <span style="font-size:0.8rem;color:var(--text-2)">${s.progress}%</span>
      </div>
      <div class="subject-card-meta">
        <span>📖 ${lessons.length} lições</span>
        <span>📋 ${tasks.length} tarefas</span>
      </div>
      <div class="subject-card-actions" onclick="event.stopPropagation()">
        <button class="btn-danger btn-sm" onclick="deleteSubject('${s.id}', event)">✕ Excluir</button>
      </div>
    </div>`;
  }).join('');
}

// ── Subject Detail ──────────────────────────────────────────────────────────
function openSubjectDetail(id) {
  const subject = STATE.subjects.find(s => s.id === id);
  if (!subject) return;
  STATE.currentSubjectId = id;
  document.getElementById('subjects-grid').style.display = 'none';
  document.querySelector('#page-subjects .page-header').style.display = 'none';
  document.getElementById('subject-detail').style.display = 'block';
  document.getElementById('sd-icon').textContent = subject.icon;
  document.getElementById('sd-title').textContent = subject.name;
  document.getElementById('sd-progress-bar').style.width = subject.progress + '%';
  document.getElementById('sd-progress-pct').textContent = subject.progress + '%';
  renderSubjectLessons(id);
  renderSubjectTasks(id);
  renderSubjectNotes(id);
  renderSubjectExerciseSelect(id);
  switchSubjectTab('lessons', document.querySelector('#subject-tabs .tab'));
}

function closeSubjectDetail() {
  document.getElementById('subject-detail').style.display = 'none';
  const grid = document.getElementById('subjects-grid');
  if (grid) grid.style.display = '';
  const header = document.querySelector('#page-subjects .page-header');
  if (header) header.style.display = '';
  STATE.currentSubjectId = null;
}

function switchSubjectTab(tabName, btn) {
  document.querySelectorAll('.subject-tab-content').forEach(t => t.style.display = 'none');
  document.querySelectorAll('#subject-tabs .tab').forEach(t => t.classList.remove('active'));
  document.getElementById('subject-tab-' + tabName).style.display = 'block';
  if (btn) btn.classList.add('active');
}

// ── Lessons ─────────────────────────────────────────────────────────────────
function openAddLesson() {
  clearInputs(['lesson-title','lesson-content']);
  openModal('modal-add-lesson');
}

function addLesson() {
  const title = document.getElementById('lesson-title').value.trim();
  const content = document.getElementById('lesson-content').value.trim();
  if (!title) { toast('Digite o título da lição.', 'error'); return; }
  const subject = STATE.subjects.find(s => s.id === STATE.currentSubjectId);
  if (!subject) return;
  const lesson = {
    id: uid(),
    title,
    content,
    done: false,
    createdAt: Date.now(),
  };
  subject.lessons = subject.lessons || [];
  subject.lessons.push(lesson);
  updateSubjectProgress(subject.id);
  save();
  closeModal('modal-add-lesson');
  renderSubjectLessons(subject.id);
  renderSubjectExerciseSelect(subject.id);
  toast(`Lição "${title}" adicionada!`, 'success');
}

function toggleLesson(subjectId, lessonId) {
  const subject = STATE.subjects.find(s => s.id === subjectId);
  if (!subject) return;
  const lesson = subject.lessons.find(l => l.id === lessonId);
  if (!lesson) return;
  lesson.done = !lesson.done;
  updateSubjectProgress(subjectId);
  save();
  renderSubjectLessons(subjectId);
  renderDashboard();
}

function deleteLesson(subjectId, lessonId) {
  const subject = STATE.subjects.find(s => s.id === subjectId);
  if (!subject) return;
  subject.lessons = subject.lessons.filter(l => l.id !== lessonId);
  updateSubjectProgress(subjectId);
  save();
  renderSubjectLessons(subjectId);
  renderSubjectExerciseSelect(subjectId);
  toast('Lição removida.');
}

function renderSubjectLessons(subjectId) {
  const subject = STATE.subjects.find(s => s.id === subjectId);
  const container = document.getElementById('lessons-list');
  if (!container || !subject) return;
  const lessons = subject.lessons || [];
  if (lessons.length === 0) {
    container.innerHTML = '<p class="empty-msg">Nenhuma lição ainda. Adicione a primeira!</p>';
    return;
  }
  container.innerHTML = lessons.map(l => `
    <div class="lesson-item">
      <div class="lesson-check ${l.done ? 'done' : ''}" onclick="toggleLesson('${subjectId}','${l.id}')"></div>
      <div class="lesson-info">
        <div class="lesson-title" style="${l.done ? 'text-decoration:line-through;opacity:0.5' : ''}">${esc(l.title)}</div>
        <div class="lesson-content-preview">${esc(l.content || '').substring(0,120)}${l.content && l.content.length > 120 ? '...' : ''}</div>
      </div>
      <div class="lesson-actions">
        <button class="btn-danger btn-sm" onclick="deleteLesson('${subjectId}','${l.id}')">✕</button>
      </div>
    </div>`).join('');
}

function updateSubjectProgress(subjectId) {
  const subject = STATE.subjects.find(s => s.id === subjectId);
  if (!subject) return;
  const lessons = subject.lessons || [];
  const tasks = STATE.tasks.filter(t => t.subjectId === subjectId);
  let points = 0, total = 0;
  if (lessons.length) { total += lessons.length; points += lessons.filter(l => l.done).length; }
  if (tasks.length) { total += tasks.length; points += tasks.filter(t => t.done).length; }
  subject.progress = total > 0 ? Math.round((points / total) * 100) : 0;
  // Update detail view if open
  const bar = document.getElementById('sd-progress-bar');
  const pct = document.getElementById('sd-progress-pct');
  if (bar) { bar.style.width = subject.progress + '%'; pct.textContent = subject.progress + '%'; }
}

// ── Subject Tasks ──────────────────────────────────────────────────────────
function openAddTaskForSubject() {
  populateModalSelects();
  const sel = document.getElementById('task-subject');
  if (sel && STATE.currentSubjectId) sel.value = STATE.currentSubjectId;
  openModal('modal-add-task');
}

function renderSubjectTasks(subjectId) {
  const container = document.getElementById('subject-tasks-list');
  if (!container) return;
  const tasks = STATE.tasks.filter(t => t.subjectId === subjectId);
  if (tasks.length === 0) {
    container.innerHTML = '<p class="empty-msg">Sem tarefas para esta matéria.</p>';
    return;
  }
  container.innerHTML = tasks.map(t => renderTaskItem(t)).join('');
}

// ════════════════════════════════════════
//  TASKS
// ════════════════════════════════════════

function addTask() {
  const title = document.getElementById('task-title').value.trim();
  if (!title) { toast('Digite o título da tarefa.', 'error'); return; }
  const task = {
    id: uid(),
    title,
    desc: document.getElementById('task-desc').value.trim(),
    subjectId: document.getElementById('task-subject').value,
    priority: document.getElementById('task-priority').value,
    deadline: document.getElementById('task-deadline').value,
    done: false,
    doneAt: null,
    createdAt: Date.now(),
  };
  STATE.tasks.push(task);
  save();
  closeModal('modal-add-task');
  clearInputs(['task-title','task-desc','task-deadline']);
  document.getElementById('task-subject').value = '';
  document.getElementById('task-priority').value = 'medium';
  if (STATE.currentSubjectId) {
    updateSubjectProgress(STATE.currentSubjectId);
    renderSubjectTasks(STATE.currentSubjectId);
  }
  renderTasksList();
  renderDashboard();
  updateBadge();
  toast(`Tarefa "${title}" criada!`, 'success');
}

function toggleTask(id) {
  const task = STATE.tasks.find(t => t.id === id);
  if (!task) return;
  task.done = !task.done;
  task.doneAt = task.done ? Date.now() : null;
  if (task.subjectId) updateSubjectProgress(task.subjectId);
  save();
  renderTasksList();
  renderDashboard();
  updateBadge();
  if (STATE.currentSubjectId) renderSubjectTasks(STATE.currentSubjectId);
  if (task.done) toast('Tarefa concluída! ✅', 'success');
}

function deleteTask(id) {
  const task = STATE.tasks.find(t => t.id === id);
  STATE.tasks = STATE.tasks.filter(t => t.id !== id);
  if (task?.subjectId) updateSubjectProgress(task.subjectId);
  save();
  renderTasksList();
  renderDashboard();
  updateBadge();
  if (STATE.currentSubjectId) renderSubjectTasks(STATE.currentSubjectId);
  toast('Tarefa removida.');
}

let currentFilter = 'all';
function filterTasks(filter, btn) {
  currentFilter = filter;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderTasksList();
}

function renderTasksList() {
  const container = document.getElementById('tasks-list');
  if (!container) return;
  const today = todayStr();
  let tasks = [...STATE.tasks];
  if (currentFilter === 'today') tasks = tasks.filter(t => t.deadline === today);
  else if (currentFilter === 'overdue') tasks = tasks.filter(t => !t.done && t.deadline && t.deadline < today);
  else if (currentFilter === 'done') tasks = tasks.filter(t => t.done);
  tasks.sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    const pri = { high: 0, medium: 1, low: 2 };
    return (pri[a.priority] || 1) - (pri[b.priority] || 1);
  });
  if (tasks.length === 0) {
    container.innerHTML = '<p class="empty-msg">Nenhuma tarefa aqui.</p>';
    return;
  }
  container.innerHTML = tasks.map(t => renderTaskItem(t)).join('');
}

function renderTaskItem(t) {
  const subj = STATE.subjects.find(s => s.id === t.subjectId);
  const today = todayStr();
  const overdue = !t.done && t.deadline && t.deadline < today;
  return `
  <div class="task-item ${t.done ? 'done' : ''}" id="task-${t.id}">
    <div class="task-check ${t.done ? 'done' : ''}" onclick="toggleTask('${t.id}')"></div>
    <div class="task-info">
      <div class="task-title">${esc(t.title)}</div>
      <div class="task-meta">
        ${subj ? `<span class="task-tag" style="background:${subj.color}22;color:${subj.color}">${subj.icon} ${esc(subj.name)}</span>` : ''}
        <span class="task-tag tag-${t.priority}">${t.priority === 'high' ? '🔴 Alta' : t.priority === 'medium' ? '🟡 Média' : '🟢 Baixa'}</span>
        ${t.deadline ? `<span class="task-tag ${overdue ? 'tag-overdue' : ''}">${overdue ? '⚠️ Atrasada' : '📅'} ${formatDate(t.deadline)}</span>` : ''}
        ${t.desc ? `<span class="task-tag">${esc(t.desc).substring(0,40)}</span>` : ''}
      </div>
    </div>
    <div class="task-actions">
      <button class="btn-danger btn-sm" onclick="deleteTask('${t.id}')">✕</button>
    </div>
  </div>`;
}

function updateBadge() {
  const pending = STATE.tasks.filter(t => !t.done).length;
  const badge = document.getElementById('tasks-badge');
  if (!badge) return;
  badge.textContent = pending;
  badge.classList.toggle('hidden', pending === 0);
}

// ════════════════════════════════════════
//  ROUTINE
// ════════════════════════════════════════

function addRoutineBlock() {
  const subjectId = document.getElementById('block-subject').value;
  const day = parseInt(document.getElementById('block-day').value);
  const start = document.getElementById('block-start').value;
  const end = document.getElementById('block-end').value;
  const type = document.getElementById('block-type').value;
  if (!subjectId) { toast('Selecione uma matéria.', 'error'); return; }
  if (!start || !end) { toast('Defina horário de início e fim.', 'error'); return; }
  const block = { id: uid(), subjectId, day, start, end, type };
  STATE.routineBlocks.push(block);
  save();
  closeModal('modal-add-block');
  renderRoutineGrid();
  toast('Bloco adicionado à rotina!', 'success');
}

function deleteRoutineBlock(id) {
  STATE.routineBlocks = STATE.routineBlocks.filter(b => b.id !== id);
  save();
  renderRoutineGrid();
}

function renderRoutineGrid() {
  const grid = document.getElementById('routine-grid');
  if (!grid) return;
  const days = ['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'];
  const todayIdx = (new Date().getDay() + 6) % 7; // Mon=0
  grid.innerHTML = days.map((day, idx) => {
    const blocks = STATE.routineBlocks.filter(b => b.day === idx).sort((a,b) => a.start.localeCompare(b.start));
    return `
    <div class="routine-day ${idx === todayIdx ? 'today' : ''}">
      <div class="routine-day-label">${day}</div>
      ${blocks.map(b => {
        const subj = STATE.subjects.find(s => s.id === b.subjectId);
        const color = subj?.color || '#6366f1';
        const typeLabel = {study:'Estudo',review:'Revisão',practice:'Prática',exercise:'Exercícios'}[b.type] || b.type;
        return `
        <div class="routine-block" style="background:${color}22;border-left:3px solid ${color}">
          <div class="routine-block-time">${b.start} – ${b.end}</div>
          <div class="routine-block-title">${subj ? subj.icon + ' ' + esc(subj.name) : 'Sem matéria'}</div>
          <div class="routine-block-type">${typeLabel}</div>
          <button class="block-delete" onclick="deleteRoutineBlock('${b.id}')">✕</button>
        </div>`;
      }).join('')}
    </div>`;
  }).join('');
}

// ════════════════════════════════════════
//  POMODORO
// ════════════════════════════════════════

let pomoInterval = null;
let pomoRunning = false;
let pomoPhase = 'focus';  // 'focus' | 'break'
let pomoSecondsLeft = 25 * 60;
let pomoTotalSeconds = 25 * 60;
let pomoSessionStart = null;

function updatePomoSubjectSelect() {
  const sel = document.getElementById('pomo-subject-sel');
  if (!sel) return;
  sel.innerHTML = '<option value="">— Geral —</option>';
  STATE.subjects.forEach(s => {
    sel.innerHTML += `<option value="${s.id}">${s.icon} ${s.name}</option>`;
  });
}

function startPomodoro() {
  if (pomoRunning) {
    clearInterval(pomoInterval);
    pomoRunning = false;
    document.getElementById('pomo-start-btn').textContent = '▶ Continuar';
    return;
  }
  if (!pomoSessionStart) {
    const fm = parseInt(document.getElementById('pomo-focus-min').value) || 25;
    pomoTotalSeconds = fm * 60;
    pomoSecondsLeft = pomoTotalSeconds;
    pomoPhase = 'focus';
    pomoSessionStart = Date.now();
    document.getElementById('pomo-label').textContent = 'Foco';
  }
  pomoRunning = true;
  document.getElementById('pomo-start-btn').textContent = '⏸ Pausar';
  pomoInterval = setInterval(tickPomodoro, 1000);
}

function tickPomodoro() {
  pomoSecondsLeft--;
  if (pomoSecondsLeft <= 0) {
    clearInterval(pomoInterval);
    pomoRunning = false;
    if (pomoPhase === 'focus') {
      // Save session
      const fm = parseInt(document.getElementById('pomo-focus-min').value) || 25;
      const subjectId = document.getElementById('pomo-subject-sel').value;
      const session = {
        id: uid(),
        subjectId,
        date: todayStr(),
        minutes: fm,
        startedAt: pomoSessionStart,
        completedAt: Date.now(),
      };
      STATE.pomodoroSessions.push(session);
      // Update weekly hours
      const dayIdx = (new Date().getDay() + 6) % 7;
      STATE.weeklyHours[dayIdx] = (STATE.weeklyHours[dayIdx] || 0) + fm / 60;
      save();
      renderPomoSessions();
      updateWeeklyChart();
      renderDashboard();
      toast('Sessão de foco concluída! 🎉 Hora de uma pausa.', 'success');
      // Start break
      const bm = parseInt(document.getElementById('pomo-break-min').value) || 5;
      pomoPhase = 'break';
      pomoTotalSeconds = bm * 60;
      pomoSecondsLeft = bm * 60;
      pomoSessionStart = null;
      document.getElementById('pomo-label').textContent = 'Pausa';
      document.getElementById('pomo-start-btn').textContent = '▶ Iniciar Pausa';
    } else {
      toast('Pausa concluída! Pronto para focar? 💪', 'success');
      const fm = parseInt(document.getElementById('pomo-focus-min').value) || 25;
      pomoPhase = 'focus';
      pomoTotalSeconds = fm * 60;
      pomoSecondsLeft = fm * 60;
      document.getElementById('pomo-label').textContent = 'Foco';
      document.getElementById('pomo-start-btn').textContent = '▶ Iniciar';
    }
  }
  renderPomoTimer();
}

function resetPomodoro() {
  clearInterval(pomoInterval);
  pomoRunning = false;
  pomoSessionStart = null;
  pomoPhase = 'focus';
  const fm = parseInt(document.getElementById('pomo-focus-min').value) || 25;
  pomoTotalSeconds = fm * 60;
  pomoSecondsLeft = fm * 60;
  document.getElementById('pomo-label').textContent = 'Foco';
  document.getElementById('pomo-start-btn').textContent = '▶ Iniciar';
  renderPomoTimer();
}

function renderPomoTimer() {
  const m = Math.floor(pomoSecondsLeft / 60).toString().padStart(2,'0');
  const s = (pomoSecondsLeft % 60).toString().padStart(2,'0');
  document.getElementById('pomo-timer').textContent = `${m}:${s}`;
  const pct = 1 - (pomoSecondsLeft / pomoTotalSeconds);
  const circumference = 2 * Math.PI * 90;
  const offset = circumference * (1 - pct);
  const ring = document.getElementById('ring-fill');
  if (ring) ring.style.strokeDashoffset = offset;
}

function renderPomoSessions() {
  const container = document.getElementById('pomo-sessions-list');
  const today = todayStr();
  const todaySessions = STATE.pomodoroSessions.filter(s => s.date === today);
  if (!container) return;
  if (todaySessions.length === 0) {
    container.innerHTML = '<p class="empty-msg">Nenhuma sessão ainda.</p>';
  } else {
    container.innerHTML = todaySessions.map(s => {
      const subj = STATE.subjects.find(sub => sub.id === s.subjectId);
      return `<div class="pomo-session-item">
        <div class="pomo-session-dot"></div>
        <div>
          <div style="font-weight:600">${s.minutes} min de foco</div>
          <div style="color:var(--text-2);font-size:0.78rem">${subj ? subj.icon + ' ' + subj.name : 'Geral'} · ${formatTime(s.startedAt)}</div>
        </div>
      </div>`;
    }).join('');
  }
  const totalMin = todaySessions.reduce((acc, s) => acc + s.minutes, 0);
  const h = Math.floor(totalMin / 60), m = totalMin % 60;
  document.getElementById('total-focus-today').textContent = `${h}h ${m}m`;
  document.getElementById('total-sessions-today').textContent = todaySessions.length;
}

// ════════════════════════════════════════
//  NOTES
// ════════════════════════════════════════

function openAddNote(subjectId) {
  STATE.editingNoteId = null;
  clearInputs(['note-title-input','note-content-input']);
  document.getElementById('note-modal-title').textContent = 'Nova Anotação';
  populateModalSelects();
  if (subjectId || STATE.currentSubjectId) {
    setTimeout(() => {
      const sel = document.getElementById('note-subject-sel');
      if (sel) sel.value = subjectId || STATE.currentSubjectId;
    }, 50);
  }
  openModal('modal-add-note');
}

function editNote(id) {
  const note = STATE.notes.find(n => n.id === id);
  if (!note) return;
  STATE.editingNoteId = id;
  document.getElementById('note-modal-title').textContent = 'Editar Anotação';
  populateModalSelects();
  setTimeout(() => {
    document.getElementById('note-title-input').value = note.title;
    document.getElementById('note-content-input').value = note.content;
    document.getElementById('note-subject-sel').value = note.subjectId || '';
  }, 50);
  openModal('modal-add-note');
}

function saveNote() {
  const title = document.getElementById('note-title-input').value.trim();
  const content = document.getElementById('note-content-input').value.trim();
  if (!title) { toast('Digite o título da anotação.', 'error'); return; }
  if (STATE.editingNoteId) {
    const note = STATE.notes.find(n => n.id === STATE.editingNoteId);
    if (note) { note.title = title; note.content = content; note.subjectId = document.getElementById('note-subject-sel').value; note.updatedAt = Date.now(); }
  } else {
    const note = {
      id: uid(),
      title,
      content,
      subjectId: document.getElementById('note-subject-sel').value,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    STATE.notes.push(note);
  }
  save();
  closeModal('modal-add-note');
  STATE.editingNoteId = null;
  renderNotesPage();
  if (STATE.currentSubjectId) renderSubjectNotes(STATE.currentSubjectId);
  toast('Anotação salva! 📄', 'success');
}

function deleteNote(id) {
  if (!confirm('Excluir esta anotação?')) return;
  STATE.notes = STATE.notes.filter(n => n.id !== id);
  if (STATE.activeNoteId === id) STATE.activeNoteId = null;
  save();
  renderNotesPage();
  if (STATE.currentSubjectId) renderSubjectNotes(STATE.currentSubjectId);
  toast('Anotação excluída.');
}

function searchNotes() {
  renderNotesPage();
}

function renderNotesPage() {
  populateModalSelects();
  const query = (document.getElementById('notes-search')?.value || '').toLowerCase();
  const filterSubj = document.getElementById('notes-filter-subject')?.value || '';
  let notes = [...STATE.notes];
  if (query) notes = notes.filter(n => n.title.toLowerCase().includes(query) || n.content.toLowerCase().includes(query));
  if (filterSubj) notes = notes.filter(n => n.subjectId === filterSubj);
  notes.sort((a, b) => b.updatedAt - a.updatedAt);
  const sidebar = document.getElementById('notes-sidebar-list');
  if (!sidebar) return;
  if (notes.length === 0) {
    sidebar.innerHTML = '<p class="empty-msg">Sem anotações encontradas.</p>';
  } else {
    sidebar.innerHTML = notes.map(n => {
      const subj = STATE.subjects.find(s => s.id === n.subjectId);
      return `
      <div class="note-sidebar-item ${n.id === STATE.activeNoteId ? 'active' : ''}" onclick="viewNote('${n.id}')">
        <div class="note-sidebar-title">${esc(n.title)}</div>
        <div class="note-sidebar-meta">
          <span>${subj ? subj.icon + ' ' + esc(subj.name) : 'Geral'}</span>
          <span>${formatDate2(n.updatedAt)}</span>
        </div>
      </div>`;
    }).join('');
  }
  if (STATE.activeNoteId) {
    const note = STATE.notes.find(n => n.id === STATE.activeNoteId);
    if (note) renderNoteView(note);
  }
}

function viewNote(id) {
  STATE.activeNoteId = id;
  const note = STATE.notes.find(n => n.id === id);
  if (!note) return;
  renderNoteView(note);
  // Update active state
  document.querySelectorAll('.note-sidebar-item').forEach(el => el.classList.remove('active'));
  document.querySelector(`[onclick="viewNote('${id}')"]`)?.classList.add('active');
}

function renderNoteView(note) {
  const area = document.getElementById('notes-editor-area');
  if (!area) return;
  const subj = STATE.subjects.find(s => s.id === note.subjectId);
  const rendered = parseNoteMarkdown(note.content);
  area.innerHTML = `
    <div class="note-view-header">
      <div>
        <div class="note-view-title">${esc(note.title)}</div>
        <div style="font-size:0.78rem;color:var(--text-3);margin-top:2px">
          ${subj ? subj.icon + ' ' + esc(subj.name) + ' · ' : ''}Atualizado ${formatDate2(note.updatedAt)}
        </div>
      </div>
      <div class="note-view-actions">
        <button class="btn-ghost btn-sm" onclick="editNote('${note.id}')">✎ Editar</button>
        <button class="btn-danger btn-sm" onclick="deleteNote('${note.id}')">✕</button>
      </div>
    </div>
    <div class="note-view-content">${rendered}</div>`;
}

function parseNoteMarkdown(text) {
  if (!text) return '';
  return text
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/^# (.+)$/gm, '<h2 style="font-family:var(--font-head);font-size:1.4rem;margin:12px 0 6px">$1</h2>')
    .replace(/^## (.+)$/gm,'<h3 style="font-family:var(--font-head);font-size:1.1rem;margin:10px 0 4px">$1</h3>')
    .replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')
    .replace(/\*(.+?)\*/g,'<em>$1</em>')
    .replace(/^- (.+)$/gm,'<li style="margin-left:20px">$1</li>')
    .replace(/\n/g,'<br>');
}

function renderSubjectNotes(subjectId) {
  const container = document.getElementById('subject-notes-list');
  if (!container) return;
  const notes = STATE.notes.filter(n => n.subjectId === subjectId);
  if (notes.length === 0) {
    container.innerHTML = '<p class="empty-msg">Nenhuma anotação para esta matéria.</p>';
    return;
  }
  container.innerHTML = notes.sort((a,b) => b.updatedAt - a.updatedAt).map(n => `
    <div class="note-sidebar-item" style="border:1px solid var(--border);margin-bottom:8px">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div class="note-sidebar-title">${esc(n.title)}</div>
        <div style="display:flex;gap:6px">
          <button class="btn-ghost btn-sm" onclick="editNote('${n.id}');navigate('notes')">✎</button>
          <button class="btn-danger btn-sm" onclick="deleteNote('${n.id}')">✕</button>
        </div>
      </div>
      <div style="font-size:0.82rem;color:var(--text-2);margin-top:6px;line-height:1.5">${esc(n.content || '').substring(0,150)}${n.content?.length > 150 ? '...' : ''}</div>
      <div class="note-sidebar-meta" style="margin-top:6px"><span>${formatDate2(n.updatedAt)}</span></div>
    </div>`).join('');
}

function formatNote(cmd) {
  const ta = document.getElementById('note-content-input');
  if (!ta) return;
  const start = ta.selectionStart, end = ta.selectionEnd;
  const sel = ta.value.substring(start, end);
  const wrap = cmd === 'bold' ? `**${sel || 'texto'}**` : `*${sel || 'texto'}*`;
  ta.value = ta.value.substring(0, start) + wrap + ta.value.substring(end);
}
function insertList() {
  const ta = document.getElementById('note-content-input');
  if (!ta) return;
  const pos = ta.selectionStart;
  const ins = '\n- Item 1\n- Item 2\n- Item 3\n';
  ta.value = ta.value.substring(0, pos) + ins + ta.value.substring(pos);
}
function insertHeading() {
  const ta = document.getElementById('note-content-input');
  if (!ta) return;
  const pos = ta.selectionStart;
  ta.value = ta.value.substring(0, pos) + '# Título\n' + ta.value.substring(pos);
}

// ════════════════════════════════════════
//  EXERCISES ENGINE
// ════════════════════════════════════════

function renderSubjectExerciseSelect(subjectId) {
  const sel = document.getElementById('exercise-lesson-select');
  if (!sel) return;
  const subject = STATE.subjects.find(s => s.id === subjectId);
  sel.innerHTML = '<option value="">Todas as lições</option>';
  (subject?.lessons || []).forEach(l => {
    sel.innerHTML += `<option value="${l.id}">${esc(l.title)}</option>`;
  });
}

function generateExercises() {
  const subjectId = STATE.currentSubjectId;
  const subject = STATE.subjects.find(s => s.id === subjectId);
  if (!subject) return;
  const lessonId = document.getElementById('exercise-lesson-select')?.value;
  const lessons = lessonId ? (subject.lessons || []).filter(l => l.id === lessonId) : (subject.lessons || []);
  if (lessons.length === 0) {
    document.getElementById('exercises-container').innerHTML = '<p class="empty-msg">Adicione lições antes de gerar exercícios.</p>';
    toast('Adicione lições antes de gerar exercícios.', 'error');
    return;
  }
  const exercises = buildExercises(subject.name, lessons);
  renderExercisesDOM(exercises, 'exercises-container');
}

function generateGlobalExercises() {
  const subjectId = document.getElementById('ex-subject-sel').value;
  const lessonId = document.getElementById('ex-lesson-sel').value;
  if (!subjectId) { toast('Selecione uma matéria.', 'error'); return; }
  const subject = STATE.subjects.find(s => s.id === subjectId);
  if (!subject) return;
  const lessons = lessonId ? (subject.lessons || []).filter(l => l.id === lessonId) : (subject.lessons || []);
  if (lessons.length === 0) {
    toast('Esta matéria não tem lições. Adicione em Matérias.', 'error');
    return;
  }
  const exercises = buildExercises(subject.name, lessons);
  renderExercisesDOM(exercises, 'global-exercises-container');
}

function updateLessonSelector() {
  const subjectId = document.getElementById('ex-subject-sel').value;
  const subject = STATE.subjects.find(s => s.id === subjectId);
  const sel = document.getElementById('ex-lesson-sel');
  sel.innerHTML = '<option value="">Todas as lições</option>';
  (subject?.lessons || []).forEach(l => {
    sel.innerHTML += `<option value="${l.id}">${esc(l.title)}</option>`;
  });
}

function updateGlobalExerciseSelectors() {
  const sel = document.getElementById('ex-subject-sel');
  if (!sel) return;
  sel.innerHTML = '<option value="">Selecionar matéria...</option>';
  STATE.subjects.forEach(s => {
    sel.innerHTML += `<option value="${s.id}">${s.icon} ${s.name}</option>`;
  });
}

// ── Exercise Builder ────────────────────────────────────────────────────────
function buildExercises(subjectName, lessons) {
  const exercises = [];
  // Extract topics from lesson content
  const allTopics = [];
  lessons.forEach(l => {
    const lines = (l.content || '').split('\n').map(x => x.replace(/^[-*•]\s*/,'').trim()).filter(x => x.length > 3);
    allTopics.push({ lesson: l.title, topics: lines.length > 0 ? lines : [l.title] });
  });

  allTopics.forEach(({ lesson, topics }) => {
    topics.forEach(topic => {
      // Multiple choice
      exercises.push(buildMCQ(subjectName, lesson, topic));
      // True/false
      exercises.push(buildTF(subjectName, lesson, topic));
    });
    // Open question per lesson
    exercises.push(buildOpenQ(subjectName, lesson, topics[0] || lesson));
  });

  // Shuffle and limit to 8
  return shuffle(exercises).slice(0, 8);
}

function buildMCQ(subject, lesson, topic) {
  const templates = [
    { q: `Qual das alternativas descreve corretamente "${topic}" em ${subject}?`,
      correct: `${topic} é um conceito/elemento fundamental estudado na lição "${lesson}".`,
      wrongs: [`${topic} não tem relação com ${subject}.`, `${topic} é exclusivamente teórico e não possui aplicação prática.`, `${topic} foi desenvolvido recentemente e ainda não é aceito na área.`] },
    { q: `Sobre o tópico "${topic}" (lição: ${lesson}), o que está correto?`,
      correct: `${topic} faz parte do conteúdo principal abordado em ${subject}.`,
      wrongs: [`${topic} é irrelevante para o estudo de ${subject}.`, `${topic} contradiz os fundamentos básicos de ${subject}.`, `${topic} é apenas um termo alternativo sem significado próprio.`] },
    { q: `Ao estudar "${topic}" no contexto de ${subject}, podemos afirmar que:`,
      correct: `Compreender "${topic}" é essencial para dominar os fundamentos de ${subject}.`,
      wrongs: [`"${topic}" é um erro conceitual que deve ser evitado em ${subject}.`, `"${topic}" não influencia os resultados ao estudar ${subject}.`, `"${topic}" pertence exclusivamente a outro campo de conhecimento.`] },
  ];
  const tpl = templates[Math.floor(Math.random() * templates.length)];
  const options = shuffle([tpl.correct, ...tpl.wrongs]);
  return {
    type: 'mc',
    question: tpl.q,
    options,
    correctIndex: options.indexOf(tpl.correct),
    lesson,
  };
}

function buildTF(subject, lesson, topic) {
  const isTrue = Math.random() > 0.5;
  const trueStatements = [
    `"${topic}" é um dos tópicos abordados na lição "${lesson}" de ${subject}.`,
    `Estudar "${topic}" contribui para o domínio de ${subject}.`,
    `"${topic}" tem importância prática dentro do estudo de ${subject}.`,
  ];
  const falseStatements = [
    `"${topic}" é um conceito que deve ser ignorado ao estudar ${subject}.`,
    `"${topic}" não possui nenhuma relação com a lição "${lesson}" em ${subject}.`,
    `"${topic}" é considerado obsoleto e não é mais estudado em ${subject}.`,
  ];
  const statement = isTrue
    ? trueStatements[Math.floor(Math.random() * trueStatements.length)]
    : falseStatements[Math.floor(Math.random() * falseStatements.length)];
  return {
    type: 'tf',
    question: `Verdadeiro ou Falso: ${statement}`,
    options: ['Verdadeiro', 'Falso'],
    correctIndex: isTrue ? 0 : 1,
    lesson,
  };
}

function buildOpenQ(subject, lesson, topic) {
  const prompts = [
    `Com suas próprias palavras, explique o que você entendeu sobre "${topic}" em ${subject}.`,
    `Descreva como o conceito de "${topic}" se aplica na prática dentro de ${subject}.`,
    `Faça um resumo do que foi abordado na lição "${lesson}" de ${subject}, destacando "${topic}".`,
    `Dê um exemplo real ou hipotético de como "${topic}" é utilizado em ${subject}.`,
  ];
  return {
    type: 'open',
    question: prompts[Math.floor(Math.random() * prompts.length)],
    lesson,
    hint: `Dica: Revise seus conteúdos sobre "${topic}" na lição "${lesson}".`,
  };
}

function renderExercisesDOM(exercises, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;
  if (exercises.length === 0) {
    container.innerHTML = '<p class="empty-msg">Nenhum exercício gerado.</p>';
    return;
  }
  const exId = 'ex_' + uid();
  container.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
      <p style="color:var(--text-2);font-size:0.9rem">${exercises.length} exercícios gerados</p>
      <div id="${exId}-score" style="display:none" class="exercises-score-card" style="margin:0;padding:8px 16px;display:inline-flex;gap:8px;align-items:center"></div>
    </div>
    ${exercises.map((ex, i) => renderSingleExercise(ex, i, exId)).join('')}
    <button class="btn-primary btn-lg" onclick="checkAllExercises('${exId}', ${exercises.length})" style="margin-top:8px">
      ✓ Verificar Todas as Respostas
    </button>`;
  // Store exercises for checking
  window[exId] = exercises;
}

function renderSingleExercise(ex, i, exId) {
  const typeBadge = { mc: 'Múltipla Escolha', tf: 'Verdadeiro/Falso', open: 'Dissertativa' }[ex.type];
  const typeClass = { mc: 'type-mc', tf: 'type-tf', open: 'type-open' }[ex.type];
  const optionsHTML = (ex.type === 'mc' || ex.type === 'tf')
    ? `<div class="exercise-options">${ex.options.map((opt, oi) =>
        `<button class="exercise-option" id="${exId}-opt-${i}-${oi}" onclick="selectOption('${exId}', ${i}, ${oi})">${opt}</button>`
      ).join('')}</div>`
    : `<textarea class="exercise-open-input" id="${exId}-open-${i}" placeholder="Escreva sua resposta aqui..."></textarea>
       <div id="${exId}-hint-${i}" style="display:none;margin-top:8px;color:var(--text-2);font-size:0.82rem">💡 ${esc(ex.hint || '')}</div>`;
  return `
    <div class="exercise-card" id="${exId}-card-${i}">
      <div class="exercise-num">Exercício ${i+1} · Lição: ${esc(ex.lesson)}</div>
      <span class="exercise-type-badge ${typeClass}">${typeBadge}</span>
      <div class="exercise-question">${esc(ex.question)}</div>
      ${optionsHTML}
      <div class="exercise-feedback" id="${exId}-feedback-${i}" style="display:none"></div>
    </div>`;
}

function selectOption(exId, exIndex, optIndex) {
  const exercises = window[exId];
  if (!exercises) return;
  // Remove previous selection
  exercises[exIndex].options.forEach((_, oi) => {
    const btn = document.getElementById(`${exId}-opt-${exIndex}-${oi}`);
    if (btn) btn.style.borderColor = '';
  });
  const btn = document.getElementById(`${exId}-opt-${exIndex}-${optIndex}`);
  if (btn) { btn.style.borderColor = 'var(--accent)'; btn.style.background = 'var(--accent-glow)'; }
  // Track selection
  exercises[exIndex]._selected = optIndex;
}

function checkAllExercises(exId, total) {
  const exercises = window[exId];
  if (!exercises) return;
  let correct = 0, answered = 0;
  exercises.forEach((ex, i) => {
    const feedback = document.getElementById(`${exId}-feedback-${i}`);
    if (!feedback) return;
    if (ex.type === 'open') {
      const val = document.getElementById(`${exId}-open-${i}`)?.value.trim();
      if (val && val.length > 10) {
        answered++;
        correct++;
        feedback.style.display = 'block';
        feedback.className = 'exercise-feedback correct';
        feedback.textContent = '✅ Resposta registrada! Continue revisando para aprofundar.';
        const hint = document.getElementById(`${exId}-hint-${i}`);
        if (hint) hint.style.display = 'block';
      } else {
        feedback.style.display = 'block';
        feedback.className = 'exercise-feedback wrong';
        feedback.textContent = '⚠️ Escreva pelo menos uma frase para registrar sua resposta.';
      }
    } else {
      const sel = ex._selected;
      if (sel === undefined || sel === null) {
        feedback.style.display = 'block';
        feedback.className = 'exercise-feedback wrong';
        feedback.textContent = '⚠️ Questão não respondida.';
        return;
      }
      answered++;
      const isCorrect = sel === ex.correctIndex;
      if (isCorrect) correct++;
      // Highlight options
      ex.options.forEach((_, oi) => {
        const btn = document.getElementById(`${exId}-opt-${i}-${oi}`);
        if (!btn) return;
        btn.disabled = true;
        if (oi === ex.correctIndex) btn.classList.add('correct');
        else if (oi === sel && !isCorrect) btn.classList.add('wrong');
      });
      feedback.style.display = 'block';
      feedback.className = `exercise-feedback ${isCorrect ? 'correct' : 'wrong'}`;
      feedback.textContent = isCorrect
        ? '✅ Correto! Ótimo trabalho.'
        : `❌ Incorreto. A resposta correta é: "${ex.options[ex.correctIndex]}"`;
    }
  });
  const scoreEl = document.getElementById(`${exId}-score`);
  if (scoreEl) {
    const pct = Math.round((correct / total) * 100);
    const emoji = pct >= 80 ? '🏆' : pct >= 60 ? '👍' : '📚';
    scoreEl.style.display = 'block';
    scoreEl.innerHTML = `<div>${emoji}</div><div><div class="score-val">${pct}%</div><div style="font-size:0.82rem;color:var(--text-2)">${correct}/${total} corretas</div></div>`;
    toast(`Resultado: ${pct}% (${correct}/${total}) ${emoji}`, pct >= 60 ? 'success' : 'info');
  }
}

// ════════════════════════════════════════
//  AI PLAN GENERATOR
// ════════════════════════════════════════

function generateAIPlan() {
  const subjectName = document.getElementById('ai-subject-input').value.trim();
  const goal = document.getElementById('ai-goal-input').value.trim();
  const hoursDay = parseInt(document.getElementById('ai-hours-day').value) || 2;
  const weeks = parseInt(document.getElementById('ai-weeks').value) || 4;
  const level = document.getElementById('ai-level').value;

  if (!subjectName) { toast('Digite a matéria/área.', 'error'); return; }
  if (!goal) { toast('Descreva seu objetivo.', 'error'); return; }

  const result = buildStudyPlan(subjectName, goal, hoursDay, weeks, level);
  renderAIPlan(result, subjectName, goal, hoursDay, weeks, level);
}

function buildStudyPlan(subject, goal, hoursDay, weeks, level) {
  const dayNames = ['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'];
  const phases = {
    iniciante: ['Fundamentos básicos','Conceitos essenciais','Prática guiada','Aplicação e revisão'],
    intermediario: ['Revisão e consolidação','Técnicas avançadas','Projetos práticos','Aperfeiçoamento'],
    avancado: ['Especialização','Projetos complexos','Estudo de casos','Masterização'],
  };
  const phaseList = phases[level] || phases.iniciante;
  const weeksPerPhase = Math.max(1, Math.floor(weeks / phaseList.length));

  const weeklyPlan = [];
  let weekNum = 1;
  phaseList.forEach((phase, phIdx) => {
    const numWeeks = (phIdx === phaseList.length - 1) ? weeks - weekNum + 1 : weeksPerPhase;
    for (let w = 0; w < numWeeks; w++) {
      const days = [];
      dayNames.forEach((day, di) => {
        if (di >= 5 && hoursDay < 3) {
          days.push({ day, tasks: ['Descanso / revisão leve'] });
          return;
        }
        const sessionTopics = generateDayTopics(subject, phase, hoursDay, di);
        days.push({ day, tasks: sessionTopics });
      });
      weeklyPlan.push({ week: weekNum++, phase, days });
    }
  });
  return weeklyPlan;
}

function generateDayTopics(subject, phase, hoursDay, dayIdx) {
  const topicBank = {
    'Fundamentos básicos': ['Introdução ao tema','Conceitos e definições','Primeiros exemplos práticos','Exercícios básicos'],
    'Conceitos essenciais': ['Aprofundamento teórico','Resolução de problemas','Estudo de exemplos','Revisão dos fundamentos'],
    'Prática guiada': ['Exercícios intermediários','Projeto guiado','Análise de exemplos reais','Simulação prática'],
    'Aplicação e revisão': ['Revisão geral','Projeto autônomo','Simulado/teste','Correção e feedback'],
    'Revisão e consolidação': ['Revisão do nível anterior','Identificação de lacunas','Exercícios de fixação','Resumo conceitual'],
    'Técnicas avançadas': ['Técnicas especializadas','Problemas complexos','Estudos de caso','Debate e análise crítica'],
    'Projetos práticos': ['Projeto prático 1','Refinamento do projeto','Testes e validação','Documentação'],
    'Aperfeiçoamento': ['Revisão avançada','Otimização','Simulado completo','Preparação final'],
    'Especialização': ['Tópicos especializados','Literatura avançada','Análise crítica','Pesquisa aplicada'],
    'Projetos complexos': ['Projeto complexo','Integração de conceitos','Revisão por pares','Iteração e melhoria'],
    'Estudo de casos': ['Caso 1: Análise','Caso 2: Solução','Apresentação de resultados','Discussão crítica'],
    'Masterização': ['Revisão mestre','Projeto final','Avaliação global','Próximos passos'],
  };
  const pool = topicBank[phase] || ['Estudo', 'Revisão', 'Prática', 'Exercícios'];
  const tasks = [];
  const sessionCount = Math.min(hoursDay, 4);
  for (let i = 0; i < sessionCount; i++) {
    const topic = pool[(dayIdx + i) % pool.length];
    tasks.push(`${topic} — ${subject} (1h)`);
  }
  return tasks;
}

function renderAIPlan(plan, subject, goal, hoursDay, weeks, level) {
  const card = document.getElementById('ai-result-card');
  if (!card) return;
  const totalHours = hoursDay * 7 * weeks;
  card.innerHTML = `
    <div style="margin-bottom:20px">
      <h3 style="font-family:var(--font-head);font-size:1.2rem;font-weight:800;margin-bottom:8px">📋 Plano: ${esc(subject)}</h3>
      <p style="color:var(--text-2);font-size:0.88rem">Objetivo: ${esc(goal)} · Nível: ${level} · ${weeks} semanas · ~${totalHours}h no total</p>
    </div>
    <div style="max-height:500px;overflow-y:auto;padding-right:4px">
      ${plan.map(w => `
        <div class="plan-week">
          <div class="plan-week-title">Semana ${w.week} — ${esc(w.phase)}</div>
          ${w.days.map(d => `
            <div class="plan-day">
              <div class="plan-day-label">${d.day}</div>
              <div class="plan-day-tasks">${d.tasks.map(t => `• ${esc(t)}`).join('<br>')}</div>
            </div>`).join('')}
        </div>`).join('')}
    </div>
    <button class="btn-primary apply-plan-btn btn-full" onclick="applyPlanToSystem('${esc(subject)}', '${level}', ${weeks}, ${hoursDay})">
      ✅ Aplicar Plano ao Sistema
    </button>`;
  toast('Plano gerado com sucesso! 🧠', 'success');
}

function applyPlanToSystem(subjectName, level, weeks, hoursDay) {
  // Create subject if not exists
  let subject = STATE.subjects.find(s => s.name.toLowerCase() === subjectName.toLowerCase());
  if (!subject) {
    subject = {
      id: uid(),
      name: subjectName,
      icon: '🎯',
      color: '#6366f1',
      desc: `Plano gerado pela IA — ${level}`,
      progress: 0,
      lessons: [],
      createdAt: Date.now(),
    };
    STATE.subjects.push(subject);
  }

  // Create lessons from phases
  const phases = {
    iniciante: ['Fundamentos básicos','Conceitos essenciais','Prática guiada','Revisão e aplicação'],
    intermediario: ['Revisão','Técnicas avançadas','Projetos práticos','Aperfeiçoamento'],
    avancado: ['Especialização','Projetos complexos','Estudo de casos','Masterização'],
  };
  const phaseList = phases[level] || phases.iniciante;
  const existingTitles = (subject.lessons || []).map(l => l.title);
  phaseList.forEach(phase => {
    if (!existingTitles.includes(phase)) {
      subject.lessons.push({
        id: uid(),
        title: phase,
        content: `Conteúdo da fase: ${phase}\n- Tópico 1\n- Tópico 2\n- Tópico 3`,
        done: false,
        createdAt: Date.now(),
      });
    }
  });

  // Create tasks
  const today = new Date();
  phaseList.forEach((phase, i) => {
    const deadline = new Date(today);
    deadline.setDate(today.getDate() + (i + 1) * Math.ceil(weeks / phaseList.length) * 7);
    STATE.tasks.push({
      id: uid(),
      title: `${subjectName}: Concluir ${phase}`,
      desc: `Fase do plano de estudos`,
      subjectId: subject.id,
      priority: i === 0 ? 'high' : 'medium',
      deadline: deadline.toISOString().split('T')[0],
      done: false,
      createdAt: Date.now(),
    });
  });

  // Create routine blocks
  const dayMap = { 0: 1, 1: 2, 2: 3, 3: 4, 4: 5 }; // Mon–Fri
  const sessionsPerDay = Math.min(hoursDay, 2);
  for (let d = 0; d < 5; d++) {
    for (let s = 0; s < sessionsPerDay; s++) {
      STATE.routineBlocks.push({
        id: uid(),
        subjectId: subject.id,
        day: d,
        start: `0${8 + s * 2}:00`.slice(-5),
        end: `${10 + s * 2}:00`,
        type: s === 0 ? 'study' : 'review',
      });
    }
  }

  updateSubjectProgress(subject.id);
  save();
  renderAll();
  toast(`Plano de "${subjectName}" aplicado! Matéria, lições, tarefas e rotina criadas. 🎉`, 'success');
  navigate('subjects');
}

// ════════════════════════════════════════
//  DASHBOARD
// ════════════════════════════════════════

function renderDashboard() {
  // Stats
  const today = todayStr();
  const todaySessions = STATE.pomodoroSessions.filter(s => s.date === today);
  const totalMin = todaySessions.reduce((acc, s) => acc + s.minutes, 0);
  const h = Math.floor(totalMin / 60), m = totalMin % 60;
  document.getElementById('stat-hours').textContent = `${h}h ${m}m`;
  const doneTasks = STATE.tasks.filter(t => t.done && t.doneAt && new Date(t.doneAt).toDateString() === new Date().toDateString()).length;
  document.getElementById('stat-tasks-done').textContent = doneTasks;
  const avgProg = STATE.subjects.length > 0 ? Math.round(STATE.subjects.reduce((a, s) => a + s.progress, 0) / STATE.subjects.length) : 0;
  document.getElementById('stat-progress').textContent = avgProg + '%';
  document.getElementById('stat-subjects').textContent = STATE.subjects.length;

  // Progress list
  const progList = document.getElementById('progress-list');
  if (progList) {
    if (STATE.subjects.length === 0) {
      progList.innerHTML = '<p class="empty-msg">Nenhuma matéria ainda. <a onclick="navigate(\'subjects\')" style="cursor:pointer;color:var(--accent)">Adicione uma!</a></p>';
    } else {
      progList.innerHTML = STATE.subjects.map(s => `
        <div class="subject-progress-item">
          <div class="subject-progress-top">
            <span class="subject-progress-name">${s.icon} ${esc(s.name)}</span>
            <span class="subject-progress-pct">${s.progress}%</span>
          </div>
          <div class="progress-bar-track"><div class="progress-bar-fill" style="width:${s.progress}%;background:${s.color}"></div></div>
        </div>`).join('');
    }
  }

  // Today tasks
  const todayTasks = STATE.tasks.filter(t => t.deadline === today && !t.done).slice(0, 5);
  const todayTasksEl = document.getElementById('today-tasks-list');
  if (todayTasksEl) {
    if (todayTasks.length === 0) {
      todayTasksEl.innerHTML = '<p class="empty-msg">Nenhuma tarefa para hoje. 🎉</p>';
    } else {
      todayTasksEl.innerHTML = todayTasks.map(t => `
        <div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--border)">
          <div class="task-check" onclick="toggleTask('${t.id}')"></div>
          <span style="font-size:0.9rem">${esc(t.title)}</span>
          <span class="task-tag tag-${t.priority}" style="margin-left:auto">${t.priority === 'high' ? '🔴' : t.priority === 'medium' ? '🟡' : '🟢'}</span>
        </div>`).join('');
    }
  }
}

// ════════════════════════════════════════
//  WEEKLY CHART
// ════════════════════════════════════════

let weeklyChart = null;

function initWeeklyChart() {
  const ctx = document.getElementById('weeklyChart');
  if (!ctx) return;
  const labels = ['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
  weeklyChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Horas estudadas',
        data: STATE.weeklyHours.map(h => Math.round(h * 10) / 10),
        backgroundColor: 'rgba(124,106,247,0.5)',
        borderColor: '#7c6af7',
        borderWidth: 2,
        borderRadius: 6,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => ctx.parsed.y + 'h' } } },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#9ba3c8', font: { size: 11 } } },
        y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#9ba3c8', font: { size: 11 } }, min: 0 },
      }
    }
  });
}

function updateWeeklyChart() {
  if (!weeklyChart) return;
  weeklyChart.data.datasets[0].data = STATE.weeklyHours.map(h => Math.round(h * 10) / 10);
  weeklyChart.update();
}

// ════════════════════════════════════════
//  UTILITIES
// ════════════════════════════════════════

function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
function esc(str) { if (!str) return ''; return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function todayStr() { return new Date().toISOString().split('T')[0]; }
function formatDate(str) {
  if (!str) return '';
  const [y, m, d] = str.split('-');
  return `${d}/${m}/${y}`;
}
function formatDate2(ts) {
  if (!ts) return '';
  return new Date(ts).toLocaleDateString('pt-BR', { day:'2-digit', month:'short', year:'2-digit' });
}
function formatTime(ts) {
  if (!ts) return '';
  return new Date(ts).toLocaleTimeString('pt-BR', { hour:'2-digit', minute:'2-digit' });
}
function clearInputs(ids) {
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.tagName === 'TEXTAREA' ? el.value = '' : el.value = ''; }
  });
}
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
