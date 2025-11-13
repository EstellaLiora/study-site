const storage = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      console.warn(`Failed to read ${key}`, error);
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.warn(`Failed to store ${key}`, error);
    }
  }
};

const selectors = {
  navButtons: document.querySelectorAll('.nav-item'),
  sections: document.querySelectorAll('.section'),
  sectionTitle: document.getElementById('sectionTitle'),
  sectionSubtitle: document.getElementById('sectionSubtitle'),
  currentDate: document.getElementById('currentDate'),
  currentTime: document.getElementById('currentTime'),
  streakBadge: document.getElementById('streakBadge'),
  notesCount: document.getElementById('notesCount'),
  tasksDue: document.getElementById('tasksDue'),
  timerStatus: document.getElementById('timerStatus'),
  weeklyPlan: document.getElementById('weeklyPlan'),
  quickNote: document.getElementById('quickNote'),
  saveQuickNote: document.getElementById('saveQuickNote'),
  clearQuickNote: document.getElementById('clearQuickNote'),
  logStudySession: document.getElementById('logStudySession'),
  noteSearch: document.getElementById('noteSearch'),
  tagFilter: document.getElementById('tagFilter'),
  createNote: document.getElementById('createNote'),
  notesList: document.getElementById('notesList'),
  noteForm: document.getElementById('noteForm'),
  noteTitle: document.getElementById('noteTitle'),
  noteTags: document.getElementById('noteTags'),
  noteContent: document.getElementById('noteContent'),
  duplicateNote: document.getElementById('duplicateNote'),
  deleteNote: document.getElementById('deleteNote'),
  shareNote: document.getElementById('shareNote'),
  noteEmptyState: document.getElementById('noteEmptyState'),
  taskForm: document.getElementById('taskForm'),
  taskList: document.getElementById('taskList'),
  timerDisplay: document.getElementById('timerDisplay'),
  startTimer: document.getElementById('startTimer'),
  pauseTimer: document.getElementById('pauseTimer'),
  resetTimer: document.getElementById('resetTimer'),
  modeButtons: document.querySelectorAll('.mode-button'),
  timerHistory: document.getElementById('timerHistory'),
  flashcardForm: document.getElementById('flashcardForm'),
  flashcardSetTitle: document.getElementById('flashcardSetTitle'),
  flashcardFront: document.getElementById('flashcardFront'),
  flashcardBack: document.getElementById('flashcardBack'),
  addCard: document.getElementById('addCard'),
  flashcardDrafts: document.getElementById('flashcardDrafts'),
  flashcardSetSelect: document.getElementById('flashcardSetSelect'),
  flashcardStudy: document.getElementById('flashcardStudy'),
  flashcardInner: document.getElementById('flashcardInner'),
  flashcardQuestion: document.getElementById('flashcardQuestion'),
  flashcardAnswer: document.getElementById('flashcardAnswer'),
  prevCard: document.getElementById('prevCard'),
  nextCard: document.getElementById('nextCard'),
  flipCard: document.getElementById('flipCard'),
  sharedRoomForm: document.getElementById('sharedRoomForm'),
  roomId: document.getElementById('roomId'),
  generateRoomId: document.getElementById('generateRoomId'),
  sharedStatus: document.getElementById('sharedStatus'),
  sharedNoteArea: document.getElementById('sharedNoteArea'),
  pushActiveNote: document.getElementById('pushActiveNote'),
  pullSharedNote: document.getElementById('pullSharedNote'),
  activityFeed: document.getElementById('activityFeed'),
  themeToggle: document.getElementById('themeToggle')
};

const copyForSections = {
  dashboard: 'Get a quick overview of your study space.',
  notes: 'Organise, tag, and collaborate on notes.',
  planner: 'Schedule tasks and stay on top of deadlines.',
  flashcards: 'Break topics into simple Q&A for spaced repetition.',
  shared: 'Work together in real time by joining a room.'
};

const initialState = {
  notes: storage.get('studyhub:notes', []),
  tasks: storage.get('studyhub:tasks', []),
  flashcardSets: storage.get('studyhub:flashcards', []),
  streak: storage.get('studyhub:streak', { days: 0, lastLogged: null }),
  timerHistory: storage.get('studyhub:timerHistory', []),
  preferences: {
    theme: storage.get('studyhub:theme', 'light')
  },
  quickNote: storage.get('studyhub:quickNote', ''),
  filters: {
    search: '',
    tag: 'all'
  },
  activeNoteId: null,
  activeFlashcardSetId: null,
  flashcardIndex: 0,
  flashcardDrafts: []
};

const state = structuredClone(initialState);

const timerState = {
  duration: 1500,
  remaining: 1500,
  modeLabel: 'Focus',
  running: false,
  intervalId: null
};

let peer = null;
let isHosting = false;
let connections = [];

function formattedDate(date = new Date()) {
  return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

function formattedTime(date = new Date()) {
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function formatDateISO(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function formatRelativeDate(dateString) {
  if (!dateString) return 'No due date';
  const today = new Date();
  const target = new Date(dateString);
  const diff = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
  if (diff < 0) return `Overdue by ${Math.abs(diff)} day${Math.abs(diff) === 1 ? '' : 's'}`;
  if (diff === 0) return 'Due today';
  if (diff === 1) return 'Due tomorrow';
  return `Due in ${diff} days`;
}

function formatTags(tags) {
  return tags.map(tag => `#${tag.trim()}`).join(' ');
}

function debounce(fn, delay = 250) {
  let id;
  return (...args) => {
    clearTimeout(id);
    id = setTimeout(() => fn(...args), delay);
  };
}

function updateDateTime() {
  selectors.currentDate.textContent = formattedDate();
  selectors.currentTime.textContent = formattedTime();
}

function configureTheme() {
  const theme = state.preferences.theme;
  document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
  selectors.themeToggle.checked = theme === 'dark';
}

function toggleTheme(checked) {
  state.preferences.theme = checked ? 'dark' : 'light';
  storage.set('studyhub:theme', state.preferences.theme);
  configureTheme();
}

function setActiveSection(sectionId) {
  selectors.sections.forEach(section => {
    section.classList.toggle('active', section.id === sectionId);
  });
  selectors.navButtons.forEach(btn => {
    const isActive = btn.dataset.section === sectionId;
    btn.classList.toggle('active', isActive);
    if (isActive) {
      btn.setAttribute('aria-pressed', 'true');
    } else {
      btn.setAttribute('aria-pressed', 'false');
    }
  });

  selectors.sectionTitle.textContent = sectionId.charAt(0).toUpperCase() + sectionId.slice(1);
  selectors.sectionSubtitle.textContent = copyForSections[sectionId] ?? '';
}

function updateDashboard() {
  selectors.notesCount.textContent = state.notes.length;
  const upcoming = state.tasks.filter(task => {
    if (!task.dueDate) return false;
    const diff = Math.ceil((new Date(task.dueDate) - new Date()) / (1000 * 60 * 60 * 24));
    return diff >= 0 && diff <= 3;
  });
  selectors.tasksDue.textContent = upcoming.length;

  if (timerState.running) {
    selectors.timerStatus.textContent = `${timerState.modeLabel} • ${formatTime(timerState.remaining)}`;
  } else {
    const lastEntry = state.timerHistory.at(0);
    selectors.timerStatus.textContent = lastEntry
      ? `${lastEntry.mode} finished ${formattedTime(new Date(lastEntry.completedAt))}`
      : 'Idle';
  }

  selectors.streakBadge.textContent = `${state.streak.days} day${state.streak.days === 1 ? '' : 's'}`;
  renderWeeklyPlan();
}

function renderWeeklyPlan() {
  const today = new Date();
  selectors.weeklyPlan.innerHTML = '';

  for (let i = 0; i < 7; i += 1) {
    const day = new Date(today);
    day.setDate(day.getDate() + i);
    const dayISO = formatDateISO(day);
    const tasksForDay = state.tasks.filter(task => task.dueDate === dayISO);
    const li = document.createElement('li');
    li.innerHTML = `
      <span><strong>${day.toLocaleDateString(undefined, { weekday: 'short' })}</strong> · ${day.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
      <span>${tasksForDay.length ? `${tasksForDay.length} task${tasksForDay.length === 1 ? '' : 's'}` : 'Free'}</span>
    `;
    selectors.weeklyPlan.append(li);
  }
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
  const secs = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

function renderTimer() {
  selectors.timerDisplay.textContent = formatTime(timerState.remaining);
  selectors.modeButtons.forEach(btn => {
    btn.classList.toggle('active', Number(btn.dataset.duration) === timerState.duration);
  });
}

function updateTimerHistory() {
  selectors.timerHistory.innerHTML = '';
  state.timerHistory.slice(0, 5).forEach(entry => {
    const li = document.createElement('li');
    li.textContent = `${entry.mode} • ${entry.duration / 60} min · ${new Date(entry.completedAt).toLocaleTimeString()}`;
    selectors.timerHistory.append(li);
  });
  storage.set('studyhub:timerHistory', state.timerHistory);
}

function startTimer() {
  if (timerState.running) return;
  timerState.running = true;
  timerState.intervalId = setInterval(() => {
    timerState.remaining -= 1;
    renderTimer();
    updateDashboard();
    if (timerState.remaining <= 0) {
      clearInterval(timerState.intervalId);
      timerState.running = false;
      state.timerHistory.unshift({
        mode: timerState.modeLabel,
        duration: timerState.duration,
        completedAt: new Date().toISOString()
      });
      updateTimerHistory();
      updateDashboard();
      broadcastShared({ type: 'timer-complete', mode: timerState.modeLabel });
    }
  }, 1000);
}

function pauseTimer() {
  if (!timerState.running) return;
  clearInterval(timerState.intervalId);
  timerState.running = false;
}

function resetTimer() {
  pauseTimer();
  timerState.remaining = timerState.duration;
  renderTimer();
  updateDashboard();
}

function changeTimerMode(duration, label) {
  timerState.duration = duration;
  timerState.remaining = duration;
  timerState.modeLabel = label;
  renderTimer();
  updateDashboard();
}

function renderNotesList() {
  const { search, tag } = state.filters;
  const lowerSearch = search.trim().toLowerCase();
  const filtered = state.notes
    .filter(note => {
      const matchesSearch = !lowerSearch
        || note.title.toLowerCase().includes(lowerSearch)
        || note.content.toLowerCase().includes(lowerSearch);
      const matchesTag = tag === 'all' || note.tags.includes(tag);
      return matchesSearch && matchesTag;
    })
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

  selectors.notesList.innerHTML = '';
  if (!filtered.length) {
    const empty = document.createElement('li');
    empty.textContent = 'No notes found. Try creating one!';
    empty.classList.add('empty');
    selectors.notesList.append(empty);
    return;
  }

  filtered.forEach(note => {
    const li = document.createElement('li');
    li.dataset.id = note.id;
    li.classList.toggle('active', note.id === state.activeNoteId);
    li.innerHTML = `
      <strong>${note.title || 'Untitled note'}</strong>
      <div class="note-meta">
        <span>${note.tags.slice(0, 3).map(tagName => `#${tagName}`).join(' ') || 'No tags'}</span>
        <span>${new Date(note.updatedAt).toLocaleDateString()}</span>
      </div>
    `;
    li.addEventListener('click', () => openNote(note.id));
    selectors.notesList.append(li);
  });
}

function updateTagFilter() {
  const uniqueTags = new Set(state.notes.flatMap(note => note.tags));
  const currentValue = state.filters.tag;
  selectors.tagFilter.innerHTML = '<option value="all">All tags</option>';
  [...uniqueTags].sort().forEach(tag => {
    if (!tag) return;
    const option = document.createElement('option');
    option.value = tag;
    option.textContent = `#${tag}`;
    selectors.tagFilter.append(option);
  });
  if ([...uniqueTags].includes(currentValue)) {
    selectors.tagFilter.value = currentValue;
  } else {
    selectors.tagFilter.value = 'all';
    state.filters.tag = 'all';
  }
}

function openNote(id) {
  const note = state.notes.find(item => item.id === id);
  if (!note) return;
  state.activeNoteId = id;
  selectors.noteEmptyState.classList.add('hidden');
  selectors.noteForm.classList.remove('hidden');
  selectors.noteTitle.value = note.title;
  selectors.noteTags.value = note.tags.join(', ');
  selectors.noteContent.value = note.content;
  renderNotesList();
}

function resetNoteForm() {
  selectors.noteForm.reset();
  selectors.noteForm.classList.add('hidden');
  selectors.noteEmptyState.classList.remove('hidden');
  state.activeNoteId = null;
}

function saveNote(event) {
  event.preventDefault();
  if (!state.activeNoteId) return;
  const note = state.notes.find(item => item.id === state.activeNoteId);
  if (!note) return;
  note.title = selectors.noteTitle.value.trim() || 'Untitled note';
  note.tags = selectors.noteTags.value
    .split(',')
    .map(tag => tag.trim())
    .filter(Boolean);
  note.content = selectors.noteContent.value;
  note.updatedAt = new Date().toISOString();
  storage.set('studyhub:notes', state.notes);
  updateTagFilter();
  renderNotesList();
  updateDashboard();
  logActivity(`Updated note "${note.title}"`);
}

function createNewNote() {
  const id = crypto.randomUUID();
  const newNote = {
    id,
    title: 'New note',
    content: '',
    tags: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  state.notes.push(newNote);
  storage.set('studyhub:notes', state.notes);
  updateTagFilter();
  renderNotesList();
  openNote(id);
  logActivity('Created a new note');
}

function deleteActiveNote() {
  if (!state.activeNoteId) return;
  const note = state.notes.find(item => item.id === state.activeNoteId);
  if (!note) return;
  if (!confirm(`Delete note "${note.title}"? This cannot be undone.`)) return;
  state.notes.splice(state.notes.indexOf(note), 1);
  storage.set('studyhub:notes', state.notes);
  resetNoteForm();
  updateTagFilter();
  renderNotesList();
  updateDashboard();
  logActivity(`Deleted note "${note.title}"`);
}

function duplicateActiveNote() {
  if (!state.activeNoteId) return;
  const note = state.notes.find(item => item.id === state.activeNoteId);
  if (!note) return;
  const clone = structuredClone(note);
  clone.id = crypto.randomUUID();
  clone.title = `${clone.title} (copy)`;
  clone.updatedAt = new Date().toISOString();
  clone.createdAt = new Date().toISOString();
  state.notes.push(clone);
  storage.set('studyhub:notes', state.notes);
  updateTagFilter();
  renderNotesList();
  openNote(clone.id);
  logActivity(`Duplicated note "${note.title}"`);
}

async function shareActiveNote() {
  if (!state.activeNoteId) return;
  const note = state.notes.find(item => item.id === state.activeNoteId);
  if (!note) return;
  const shareText = `${note.title}\n${formatTags(note.tags)}\n\n${note.content}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: note.title, text: shareText });
      logActivity(`Shared note "${note.title}" via system share`);
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(shareText);
      alert('Note copied to clipboard! Share it with your classmates.');
      logActivity(`Copied note "${note.title}" to clipboard`);
    } else {
      prompt('Copy this note and share it:', shareText);
    }
  } catch (error) {
    console.warn('Share failed', error);
    alert('Unable to share automatically. Copy the note manually.');
  }
}

function renderTasks() {
  selectors.taskList.innerHTML = '';
  if (!state.tasks.length) {
    const empty = document.createElement('li');
    empty.textContent = 'No tasks yet. Add one above!';
    selectors.taskList.append(empty);
  }

  const sorted = [...state.tasks].sort((a, b) => {
    if (!a.dueDate && !b.dueDate) return 0;
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return new Date(a.dueDate) - new Date(b.dueDate);
  });

  sorted.forEach(task => {
    const li = document.createElement('li');
    li.classList.add('task-item');
    if (task.completed) li.classList.add('completed');
    li.dataset.id = task.id;
    li.innerHTML = `
      <div class="task-info">
        <strong>${task.title}</strong>
        <div>
          <span class="task-badge">${task.category || 'General'}</span>
          <span>${formatRelativeDate(task.dueDate)}</span>
        </div>
      </div>
      <div class="task-actions">
        <button class="secondary" data-action="toggle">${task.completed ? 'Undo' : 'Done'}</button>
        <button class="secondary" data-action="delete">Delete</button>
      </div>
    `;
    selectors.taskList.append(li);
  });

  updateDashboard();
  storage.set('studyhub:tasks', state.tasks);
}

function addTask(event) {
  event.preventDefault();
  const formData = new FormData(selectors.taskForm);
  const title = formData.get('taskTitle')?.toString().trim();
  if (!title) return;
  const task = {
    id: crypto.randomUUID(),
    title,
    dueDate: formData.get('taskDue') || null,
    category: formData.get('taskCategory') || 'General',
    completed: false,
    createdAt: new Date().toISOString()
  };
  state.tasks.push(task);
  selectors.taskForm.reset();
  renderTasks();
  logActivity(`Added task "${task.title}"`);
}

function handleTaskAction(event) {
  const button = event.target.closest('button');
  if (!button) return;
  const action = button.dataset.action;
  if (!action) return;
  const item = button.closest('.task-item');
  const task = state.tasks.find(entry => entry.id === item.dataset.id);
  if (!task) return;
  if (action === 'toggle') {
    task.completed = !task.completed;
    logActivity(`${task.completed ? 'Completed' : 'Reopened'} task "${task.title}"`);
  }
  if (action === 'delete') {
    state.tasks.splice(state.tasks.indexOf(task), 1);
    logActivity(`Deleted task "${task.title}"`);
  }
  renderTasks();
}

function renderDraftCards() {
  selectors.flashcardDrafts.innerHTML = '';
  if (!state.flashcardDrafts.length) return;
  state.flashcardDrafts.forEach((card, index) => {
    const li = document.createElement('li');
    li.innerHTML = `
      <div class="draft-meta">
        <span>Card ${index + 1}</span>
        <button type="button" class="secondary" data-index="${index}">Remove</button>
      </div>
      <div><strong>Q:</strong> ${card.front}</div>
      <div><strong>A:</strong> ${card.back}</div>
    `;
    selectors.flashcardDrafts.append(li);
  });
}

function addDraftCard() {
  const front = selectors.flashcardFront.value.trim();
  const back = selectors.flashcardBack.value.trim();
  if (!front || !back) {
    alert('Please fill both the question and answer.');
    return;
  }
  state.flashcardDrafts.push({ front, back });
  selectors.flashcardFront.value = '';
  selectors.flashcardBack.value = '';
  renderDraftCards();
}

function removeDraftCard(event) {
  const button = event.target.closest('button[data-index]');
  if (!button) return;
  const index = Number(button.dataset.index);
  state.flashcardDrafts.splice(index, 1);
  renderDraftCards();
}

function renderFlashcardSets() {
  selectors.flashcardSetSelect.innerHTML = '';
  if (!state.flashcardSets.length) {
    const option = document.createElement('option');
    option.textContent = 'No sets yet';
    option.disabled = true;
    option.selected = true;
    selectors.flashcardSetSelect.append(option);
    selectors.flashcardQuestion.textContent = 'Create or select a set';
    selectors.flashcardAnswer.textContent = 'The answer will appear here.';
    selectors.flashcardStudy.classList.remove('flipped');
    return;
  }

  state.flashcardSets.forEach(set => {
    const option = document.createElement('option');
    option.value = set.id;
    option.textContent = `${set.title} (${set.cards.length})`;
    selectors.flashcardSetSelect.append(option);
  });

  const active = state.flashcardSets.find(set => set.id === state.activeFlashcardSetId);
  if (active) {
    selectors.flashcardSetSelect.value = active.id;
    renderActiveFlashcard();
  } else {
    state.activeFlashcardSetId = state.flashcardSets[0].id;
    selectors.flashcardSetSelect.value = state.activeFlashcardSetId;
    state.flashcardIndex = 0;
    renderActiveFlashcard();
  }
  storage.set('studyhub:flashcards', state.flashcardSets);
}

function saveFlashcardSet(event) {
  event.preventDefault();
  const title = selectors.flashcardSetTitle.value.trim();
  const front = selectors.flashcardFront.value.trim();
  const back = selectors.flashcardBack.value.trim();
  if (!title) {
    alert('Give your set a name.');
    return;
  }
  if (!state.flashcardDrafts.length && (!front || !back)) {
    alert('Add at least one card.');
    return;
  }
  const cards = [...state.flashcardDrafts];
  if (front && back) {
    cards.push({ front, back });
  }
  const set = {
    id: crypto.randomUUID(),
    title,
    cards,
    createdAt: new Date().toISOString()
  };
  state.flashcardSets.push(set);
  selectors.flashcardForm.reset();
  state.flashcardDrafts = [];
  renderDraftCards();
  renderFlashcardSets();
  state.activeFlashcardSetId = set.id;
  state.flashcardIndex = 0;
  renderActiveFlashcard();
  logActivity(`Created flashcard set "${set.title}"`);
}

function renderActiveFlashcard() {
  const set = state.flashcardSets.find(item => item.id === state.activeFlashcardSetId);
  if (!set) return;
  if (!set.cards.length) {
    selectors.flashcardQuestion.textContent = 'This set has no cards yet.';
    selectors.flashcardAnswer.textContent = 'Edit and add more.';
    return;
  }
  const card = set.cards[state.flashcardIndex];
  selectors.flashcardQuestion.textContent = card.front;
  selectors.flashcardAnswer.textContent = card.back;
  selectors.flashcardStudy.classList.remove('flipped');
}

function changeFlashcardSet(event) {
  state.activeFlashcardSetId = event.target.value;
  state.flashcardIndex = 0;
  renderActiveFlashcard();
}

function flipFlashcard() {
  selectors.flashcardStudy.classList.toggle('flipped');
}

function nextFlashcard() {
  const set = state.flashcardSets.find(item => item.id === state.activeFlashcardSetId);
  if (!set || !set.cards.length) return;
  state.flashcardIndex = (state.flashcardIndex + 1) % set.cards.length;
  renderActiveFlashcard();
}

function prevFlashcard() {
  const set = state.flashcardSets.find(item => item.id === state.activeFlashcardSetId);
  if (!set || !set.cards.length) return;
  state.flashcardIndex = (state.flashcardIndex - 1 + set.cards.length) % set.cards.length;
  renderActiveFlashcard();
}

function handleFlashcardKeyboard(event) {
  if (event.key === ' ') {
    event.preventDefault();
    flipFlashcard();
  }
  if (event.key === 'ArrowRight') {
    nextFlashcard();
  }
  if (event.key === 'ArrowLeft') {
    prevFlashcard();
  }
}

function logActivity(message) {
  const item = document.createElement('li');
  item.textContent = `${formattedTime()} · ${message}`;
  selectors.activityFeed.prepend(item);
  while (selectors.activityFeed.children.length > 25) {
    selectors.activityFeed.removeChild(selectors.activityFeed.lastChild);
  }
}

function updateQuickNoteArea() {
  selectors.quickNote.value = state.quickNote;
}

function handleQuickNoteInput(event) {
  state.quickNote = event.target.value;
  storage.set('studyhub:quickNote', state.quickNote);
}

function clearQuickNote() {
  state.quickNote = '';
  storage.set('studyhub:quickNote', state.quickNote);
  updateQuickNoteArea();
}

function saveQuickNoteToNotes() {
  const content = state.quickNote.trim();
  if (!content) {
    alert('Write something first.');
    return;
  }
  const id = crypto.randomUUID();
  const newNote = {
    id,
    title: content.split('\n')[0]?.slice(0, 60) || 'Quick note',
    content,
    tags: ['quick'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  state.notes.push(newNote);
  storage.set('studyhub:notes', state.notes);
  state.quickNote = '';
  storage.set('studyhub:quickNote', state.quickNote);
  updateQuickNoteArea();
  updateTagFilter();
  renderNotesList();
  openNote(id);
  updateDashboard();
  logActivity('Saved quick note to notes');
}

function updateStreak() {
  const today = formatDateISO();
  if (state.streak.lastLogged === today) {
    alert('Already logged today. Keep it up!');
    return;
  }

  if (!state.streak.lastLogged) {
    state.streak.days = 1;
  } else {
    const last = new Date(state.streak.lastLogged);
    const todayDate = new Date(today);
    const diff = Math.ceil((todayDate - last) / (1000 * 60 * 60 * 24));
    if (diff === 1) {
      state.streak.days += 1;
    } else if (diff > 1) {
      state.streak.days = 1;
    }
  }
  state.streak.lastLogged = today;
  storage.set('studyhub:streak', state.streak);
  updateDashboard();
  logActivity('Logged a study session');
}

function filteredNotes() {
  const { search, tag } = state.filters;
  const lowerSearch = search.trim().toLowerCase();
  return state.notes.filter(note => {
    const matchesSearch = !lowerSearch
      || note.title.toLowerCase().includes(lowerSearch)
      || note.content.toLowerCase().includes(lowerSearch);
    const matchesTag = tag === 'all' || note.tags.includes(tag);
    return matchesSearch && matchesTag;
  });
}

function broadcastShared(payload) {
  connections.forEach(conn => {
    if (conn.open) {
      conn.send(payload);
    }
  });
}

function setSharedStatus(text, tone = 'info') {
  selectors.sharedStatus.textContent = text;
  selectors.sharedStatus.dataset.tone = tone;
}

function destroyPeer() {
  connections.forEach(conn => conn.close());
  connections = [];
  if (peer) {
    try {
      peer.destroy();
    } catch (error) {
      console.warn('Failed to destroy peer', error);
    }
  }
  peer = null;
}

function bindConnection(conn) {
  connections.push(conn);
  setSharedStatus(`Connected peers: ${connections.length}`, 'success');
  selectors.sharedNoteArea.disabled = false;
  logActivity('Peer connected to shared room');
  conn.on('data', handleSharedData);
  conn.on('close', () => {
    connections = connections.filter(item => item !== conn);
    setSharedStatus(connections.length ? `Connected peers: ${connections.length}` : 'Waiting for peers...');
    logActivity('A peer disconnected');
    if (!connections.length && !isHosting) {
      selectors.sharedNoteArea.disabled = true;
    }
  });
}

function handleSharedData(data) {
  if (data.type === 'shared-note') {
    selectors.sharedNoteArea.value = data.payload.content;
    logActivity(`Received shared note "${data.payload.title}"`);
  }
  if (data.type === 'shared-area') {
    selectors.sharedNoteArea.value = data.payload;
  }
  if (data.type === 'timer-complete') {
    logActivity(`Peer finished a ${data.mode} session`);
  }
}

function connectToRoom(event) {
  event.preventDefault();
  const room = selectors.roomId.value.trim();
  if (!room) {
    alert('Provide a room ID or generate one.');
    return;
  }
  destroyPeer();
  isHosting = false;
  peer = new Peer(undefined, { debug: 1 });
  setSharedStatus('Connecting...');
  peer.on('open', () => {
    const conn = peer.connect(room);
    conn.on('open', () => {
      bindConnection(conn);
      setSharedStatus(`Connected to room ${room}`, 'success');
      logActivity(`Joined shared room ${room}`);
    });
    conn.on('error', error => {
      console.warn('Connection error', error);
      setSharedStatus('Connection error. Check the room ID and try again.', 'error');
    });
  });
  peer.on('connection', bindConnection);
  peer.on('error', error => {
    console.warn('Peer error', error);
    setSharedStatus('Unable to connect. Try a different room ID.', 'error');
  });
}

function hostRoom(room) {
  destroyPeer();
  isHosting = true;
  peer = new Peer(room, { debug: 1 });
  setSharedStatus('Initialising room...');
  peer.on('open', id => {
    setSharedStatus(`Hosting room ${id}. Share this ID!`, 'success');
    logActivity(`Hosting room ${id}`);
  });
  peer.on('connection', bindConnection);
  peer.on('error', error => {
    console.warn('Peer error', error);
    setSharedStatus('Room error. Try a different ID.', 'error');
  });
}

function generateRoomId() {
  const id = crypto.randomUUID().split('-')[0];
  selectors.roomId.value = id;
  hostRoom(id);
}

function pushActiveNoteToShared() {
  if (!connections.length) {
    alert('Connect to a room first.');
    return;
  }
  if (!state.activeNoteId) {
    alert('Open a note to share.');
    return;
  }
  const note = state.notes.find(item => item.id === state.activeNoteId);
  if (!note) return;
  const payload = {
    type: 'shared-note',
    payload: {
      title: note.title,
      content: note.content
    }
  };
  broadcastShared(payload);
  selectors.sharedNoteArea.value = note.content;
  logActivity(`Shared note "${note.title}" with peers`);
}

function pullSharedNoteToLocal() {
  const content = selectors.sharedNoteArea.value.trim();
  if (!content) {
    alert('Shared area is empty.');
    return;
  }
  const id = crypto.randomUUID();
  const title = content.split('\n')[0]?.slice(0, 60) || 'Shared note';
  const newNote = {
    id,
    title,
    content,
    tags: ['shared'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  state.notes.push(newNote);
  storage.set('studyhub:notes', state.notes);
  updateTagFilter();
  renderNotesList();
  openNote(id);
  updateDashboard();
  logActivity(`Imported shared note "${title}"`);
}

function handleSharedAreaInput(event) {
  if (!connections.length) return;
  broadcastShared({ type: 'shared-area', payload: event.target.value });
}

function initEventListeners() {
  selectors.navButtons.forEach(btn => {
    btn.addEventListener('click', () => setActiveSection(btn.dataset.section));
  });

  selectors.noteSearch.addEventListener('input', debounce(event => {
    state.filters.search = event.target.value;
    renderNotesList();
  }, 200));

  selectors.tagFilter.addEventListener('change', event => {
    state.filters.tag = event.target.value;
    renderNotesList();
  });

  selectors.noteForm.addEventListener('submit', saveNote);
  selectors.createNote.addEventListener('click', createNewNote);
  selectors.deleteNote.addEventListener('click', deleteActiveNote);
  selectors.duplicateNote.addEventListener('click', duplicateActiveNote);
  selectors.shareNote.addEventListener('click', shareActiveNote);

  selectors.taskForm.addEventListener('submit', addTask);
  selectors.taskList.addEventListener('click', handleTaskAction);

  selectors.startTimer.addEventListener('click', startTimer);
  selectors.pauseTimer.addEventListener('click', pauseTimer);
  selectors.resetTimer.addEventListener('click', resetTimer);
  selectors.modeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      selectors.modeButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      changeTimerMode(Number(btn.dataset.duration), btn.textContent);
    });
  });

  selectors.addCard.addEventListener('click', addDraftCard);
  selectors.flashcardDrafts.addEventListener('click', removeDraftCard);
  selectors.flashcardForm.addEventListener('submit', saveFlashcardSet);
  selectors.flashcardSetSelect.addEventListener('change', changeFlashcardSet);
  selectors.flipCard.addEventListener('click', flipFlashcard);
  selectors.nextCard.addEventListener('click', nextFlashcard);
  selectors.prevCard.addEventListener('click', prevFlashcard);
  document.addEventListener('keydown', handleFlashcardKeyboard);

  selectors.sharedRoomForm.addEventListener('submit', connectToRoom);
  selectors.generateRoomId.addEventListener('click', () => {
    const id = selectors.roomId.value.trim() || crypto.randomUUID().split('-')[0];
    selectors.roomId.value = id;
    hostRoom(id);
  });
  selectors.sharedNoteArea.addEventListener('input', debounce(handleSharedAreaInput, 200));
  selectors.pushActiveNote.addEventListener('click', pushActiveNoteToShared);
  selectors.pullSharedNote.addEventListener('click', pullSharedNoteToLocal);

  selectors.saveQuickNote.addEventListener('click', saveQuickNoteToNotes);
  selectors.clearQuickNote.addEventListener('click', clearQuickNote);
  selectors.quickNote.addEventListener('input', debounce(handleQuickNoteInput, 200));
  selectors.logStudySession.addEventListener('click', updateStreak);

  selectors.themeToggle.addEventListener('change', event => toggleTheme(event.target.checked));
}

function bootstrap() {
  configureTheme();
  updateDateTime();
  setInterval(updateDateTime, 1000 * 30);
  updateQuickNoteArea();
  updateTagFilter();
  renderNotesList();
  renderTasks();
  renderTimer();
  renderFlashcardSets();
  updateTimerHistory();
  updateDashboard();
  initEventListeners();
}

bootstrap();
