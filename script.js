
"use strict";

const $ = id => document.getElementById(id);
const STORAGE_KEY = "typeverse_ai_data_v2";
const LESSON_KEY = "typeverse_python_lessons_v1";

function freshData() {
  return {
    sessions: [],
    lessons: [],
    totalSeconds: 0,
    totalCharacters: 0,
    pythonLessons: [],
    lastWpm: 0
  };
}

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || typeof saved !== "object") return freshData();
    return {
      ...freshData(),
      ...saved,
      sessions: Array.isArray(saved.sessions) ? saved.sessions : [],
      lessons: Array.isArray(saved.lessons) ? saved.lessons : [],
      pythonLessons: Array.isArray(saved.pythonLessons) ? saved.pythonLessons : []
    };
  } catch {
    return freshData();
  }
}

let data = loadData();
function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.warn("Could not save TypeVerse data:", error);
    setMessage("Browser storage is unavailable. Your latest progress may not be saved.");
  }
}

function setMessage(message) {
  if ($("practice-message")) $("practice-message").textContent = message;
}

function safeText(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function showPage(page) {
  const target = $(page);
  if (!target) return;
  document.querySelectorAll(".page").forEach(item => item.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach(item => {
    item.classList.toggle("active", item.dataset.page === page);
  });
  target.classList.add("active");
  if (page === "dashboard") updateDashboard();
  if (page === "diagnostics") updateDiagnostics();
  if (page === "academy") renderLessons();
  if (page === "achievements") updateAchievements();
}

document.querySelectorAll(".nav-btn").forEach(button => {
  button.addEventListener("click", () => showPage(button.dataset.page));
});
document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => showPage(button.dataset.go));
});

function average(items, key) {
  if (!items.length) return 0;
  return items.reduce((sum, item) => sum + (Number(item[key]) || 0), 0) / items.length;
}
function bestWpm() {
  return data.sessions.reduce((best, item) => Math.max(best, Number(item.wpm) || 0), 0);
}
function completedCount() {
  return new Set(data.lessons).size;
}
function totalMinutes() {
  return Math.floor((Number(data.totalSeconds) || 0) / 60);
}
function achievementCount() {
  return getAchievements().filter(item => item.unlocked).length;
}

function updateDashboard() {
  const avg = Math.round(average(data.sessions, "wpm"));
  const accuracy = Math.round(average(data.sessions, "accuracy"));
  const count = completedCount();
  const values = {
    "dash-wpm": avg,
    "dash-best": Math.round(bestWpm()),
    "dash-accuracy": accuracy + "%",
    "dash-lessons": count,
    "dash-time": totalMinutes() + " min",
    "dash-sessions": data.sessions.length,
    "dash-characters": data.totalCharacters,
    "dash-achievements": achievementCount(),
    "sidebar-level": "LEVEL " + (Math.floor(count / 10) + 1),
    "sidebar-lessons": count + " / 1000 lessons"
  };
  Object.entries(values).forEach(([id, value]) => { if ($(id)) $(id).textContent = value; });
  if ($("sidebar-progress")) $("sidebar-progress").style.width = Math.min(100, count / 10) + "%";
}

function updateDiagnostics() {
  const avg = Math.round(average(data.sessions, "wpm"));
  const accuracy = Math.round(average(data.sessions, "accuracy"));
  const best = Math.round(bestWpm());
  const count = completedCount();
  const level = Math.floor(count / 10) + 1;
  const experience = best >= 70 ? "Advanced" : best >= 40 ? "Intermediate" : best > 0 ? "Developing" : "Beginner";
  const values = {
    "diag-average": avg + " WPM",
    "diag-best": best + " WPM",
    "diag-accuracy": accuracy + "%",
    "diag-time": totalMinutes() + " min",
    "diag-sessions": data.sessions.length,
    "diag-characters": data.totalCharacters,
    "diag-lessons": count,
    "diag-level": level,
    "diag-experience": experience
  };
  Object.entries(values).forEach(([id, value]) => { if ($(id)) $(id).textContent = value; });
}

const topicWords = {
  easy: [
    "The bright sun shines over the quiet town.",
    "A small bird sings in a tree near the house.",
    "Learning to type takes time and steady practice.",
    "Every new day is a chance to learn something.",
    "The blue sky looks beautiful after the rain."
  ],
  medium: [
    "Technology gives people new ways to communicate, create, and explore ideas.",
    "A strong typing habit develops through patience, focus, and consistent practice.",
    "Every challenge is an opportunity to discover a skill you did not know you had.",
    "Creative thinkers use curiosity and imagination to turn simple ideas into useful projects."
  ],
  hard: [
    "Modern technology continues to transform communication, education, creativity, and the way people solve complex problems.",
    "Developing exceptional keyboard accuracy requires concentration, consistent technique, and the willingness to learn from mistakes.",
    "Innovation often begins with a question, followed by experimentation, careful observation, and a determination to improve.",
    "Programming combines logical reasoning with creative problem-solving, allowing people to design tools that accomplish meaningful tasks."
  ]
};
const paragraphExtras = [
  "Progress is built through small improvements that become stronger over time.",
  "The most important part of learning is continuing to move forward.",
  "Careful practice helps turn unfamiliar skills into comfortable habits.",
  "A focused mind can accomplish more than it first expects."
];

function generateParagraph() {
  const difficulty = $("difficulty").value;
  const pool = topicWords[difficulty];
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const targetLength = difficulty === "easy" ? 3 : difficulty === "medium" ? 4 : 5;
  return Array.from({ length: targetLength }, (_, index) =>
    shuffled[index % shuffled.length] + " " + paragraphExtras[Math.floor(Math.random() * paragraphExtras.length)]
  ).join(" ");
}

let passageText = "";
let sessionStarted = false;
let sessionFinished = false;
let sessionStartTime = 0;
let timerHandle = null;
let secondsLeft = 60;
let elapsedSeconds = 0;

function renderPassage() {
  const input = $("typing-input").value;
  let html = "";
  for (let i = 0; i < passageText.length; i++) {
    const typed = input[i];
    let className = "";
    if (typed !== undefined) className = typed === passageText[i] ? "correct" : "incorrect";
    else if (i === input.length) className = "current";
    html += `<span class="${className}">${safeText(passageText[i])}</span>`;
  }
  $("passage").innerHTML = html;
}

function getLiveStats() {
  const typed = $("typing-input").value;
  let correct = 0;
  for (let i = 0; i < typed.length; i++) {
    if (typed[i] === passageText[i]) correct++;
  }
  const minutes = Math.max(elapsedSeconds / 60, 1 / 60);
  const wpm = Math.round((correct / 5) / minutes);
  const accuracy = typed.length ? Math.round(correct / typed.length * 100) : 100;
  return { typed, correct, wpm, accuracy };
}

function updateLiveStats() {
  const stats = getLiveStats();
  $("live-wpm").textContent = stats.wpm;
  $("live-accuracy").textContent = stats.accuracy + "%";
  $("live-time").textContent = $("time-limit").value === "0" ? formatTime(elapsedSeconds) : secondsLeft;
  renderPassage();
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return minutes ? `${minutes}m ${remainder}s` : `${remainder}s`;
}

function stopTimer() {
  if (timerHandle) clearInterval(timerHandle);
  timerHandle = null;
}

function beginSession() {
  if (sessionStarted || sessionFinished) return;
  sessionStarted = true;
  sessionStartTime = Date.now();
  const limit = Number($("time-limit").value);
  secondsLeft = limit;
  elapsedSeconds = 0;
  if (limit > 0) {
    timerHandle = setInterval(() => {
      elapsedSeconds = Math.floor((Date.now() - sessionStartTime) / 1000);
      secondsLeft = Math.max(0, limit - elapsedSeconds);
      updateLiveStats();
      if (secondsLeft <= 0) finishSession();
    }, 250);
  } else {
    timerHandle = setInterval(() => {
      elapsedSeconds = Math.floor((Date.now() - sessionStartTime) / 1000);
      updateLiveStats();
    }, 250);
  }
}

function preparePractice() {
  stopTimer();
  passageText = generateParagraph();
  sessionStarted = false;
  sessionFinished = false;
  elapsedSeconds = 0;
  secondsLeft = Number($("time-limit").value) || 0;
  $("typing-input").value = "";
  $("typing-input").disabled = false;
  $("result-panel").classList.add("hidden");
  $("live-wpm").textContent = "0";
  $("live-accuracy").textContent = "100%";
  $("live-time").textContent = secondsLeft || "0";
  renderPassage();
  setMessage("Your new paragraph is ready. Start typing when you're ready.");
}

function finishSession() {
  if (!passageText || sessionFinished) return;
  const stats = getLiveStats();
  if (!sessionStarted) {
    elapsedSeconds = 0;
  } else {
    elapsedSeconds = Math.max(1, Math.floor((Date.now() - sessionStartTime) / 1000));
  }
  stopTimer();
  sessionFinished = true;
  sessionStarted = false;
  const finalMinutes = Math.max(elapsedSeconds / 60, 1 / 60);
  const wpm = Math.round((stats.correct / 5) / finalMinutes);
  const accuracy = stats.accuracy;
  const session = {
    wpm,
    accuracy,
    characters: stats.typed.length,
    seconds: elapsedSeconds,
    date: Date.now()
  };
  data.sessions.push(session);
  data.totalSeconds += elapsedSeconds;
  data.totalCharacters += stats.typed.length;
  data.lastWpm = wpm;
  saveData();
  $("typing-input").disabled = true;
  $("result-wpm").textContent = wpm;
  $("result-accuracy").textContent = accuracy + "%";
  $("result-characters").textContent = stats.typed.length;
  $("result-panel").classList.remove("hidden");
  setMessage("Session saved! Your diagnostics have been updated.");
  updateDashboard();
  updateAchievements();
}

$("generate-btn").addEventListener("click", preparePractice);
$("reset-btn").addEventListener("click", preparePractice);
$("finish-btn").addEventListener("click", finishSession);
$("typing-input").addEventListener("input", () => {
  if (!passageText || sessionFinished) return;
  if ($("typing-input").value.length > 0) beginSession();
  updateLiveStats();
  if ($("typing-input").value === passageText) finishSession();
});
$("time-limit").addEventListener("change", () => {
  if (!sessionStarted) {
    secondsLeft = Number($("time-limit").value);
    $("live-time").textContent = secondsLeft || "0";
  }
});

const LESSONS_PER_PAGE = 100;
let lessonPage = 1;
let activeLesson = 0;
function getLessonText(level) {
  const bases = [
    "The quick brown fox jumps over the lazy dog.",
    "Practice makes progress when you stay focused.",
    "Learning new skills can open exciting opportunities.",
    "Accuracy is just as important as typing speed.",
    "Every keyboard lesson helps build confidence."
  ];
  const base = bases[(level - 1) % bases.length];
  if (level <= 100) return base;
  return (base + " ").repeat(Math.min(1 + Math.floor(level / 100), 5)).trim();
}
function renderLessons() {
  const grid = $("lesson-grid");
  if (!grid) return;
  const search = $("lesson-search").value.trim().toLowerCase();
  const filter = $("lesson-filter").value;
  const start = (lessonPage - 1) * LESSONS_PER_PAGE + 1;
  const end = Math.min(lessonPage * LESSONS_PER_PAGE, 1000);
  let html = "";
  for (let level = start; level <= end; level++) {
    const completed = data.lessons.includes(level);
    if (search && !(`lesson ${level}`).includes(search)) continue;
    if (filter === "completed" && !completed) continue;
    if (filter === "available" && completed) continue;
    html += `<button class="lesson-card ${completed ? "completed" : ""}" data-lesson="${level}">
      <strong>Lesson ${level}</strong><small>${completed ? "✓ Completed" : "Start lesson →"}</small>
    </button>`;
  }
  grid.innerHTML = html || '<p class="muted">No lessons match your search.</p>';
  $("lesson-page").textContent = `Page ${lessonPage} of 10`;
  $("lesson-prev").disabled = lessonPage === 1;
  $("lesson-next").disabled = lessonPage === 10;
  updateAcademyProgress();
  grid.querySelectorAll("[data-lesson]").forEach(button => {
    button.addEventListener("click", () => openLesson(Number(button.dataset.lesson)));
  });
}
function updateAcademyProgress() {
  const count = completedCount();
  const percent = Math.round(count / 1000 * 100);
  $("academy-progress").textContent = `${count} / 1000 completed`;
  $("academy-percent").textContent = percent + "%";
  $("academy-bar").style.width = percent + "%";
}
function openLesson(level) {
  activeLesson = level;
  $("lesson-work").classList.remove("hidden");
  $("lesson-title").textContent = "Lesson " + level;
  $("lesson-instructions").textContent = "Type the passage below as accurately as possible. Then check your work.";
  $("lesson-passage").textContent = getLessonText(level);
  $("lesson-input").value = "";
  $("lesson-feedback").textContent = "";
  $("lesson-work").scrollIntoView({ behavior: "smooth", block: "start" });
  $("lesson-input").focus();
}
$("lesson-prev").addEventListener("click", () => { lessonPage = Math.max(1, lessonPage - 1); renderLessons(); });
$("lesson-next").addEventListener("click", () => { lessonPage = Math.min(10, lessonPage + 1); renderLessons(); });
$("lesson-search").addEventListener("input", () => { lessonPage = 1; renderLessons(); });
$("lesson-filter").addEventListener("change", () => { lessonPage = 1; renderLessons(); });
$("close-lesson").addEventListener("click", () => $("lesson-work").classList.add("hidden"));
$("lesson-check").addEventListener("click", () => {
  const expected = $("lesson-passage").textContent;
  const actual = $("lesson-input").value;
  if (actual !== expected) {
    let correct = 0;
    for (let i = 0; i < Math.min(actual.length, expected.length); i++) if (actual[i] === expected[i]) correct++;
    const accuracy = actual.length ? Math.round(correct / actual.length * 100) : 0;
    $("lesson-feedback").textContent = `Not quite yet. Your current accuracy is ${accuracy}%. Keep practicing!`;
    return;
  }
  if (!data.lessons.includes(activeLesson)) data.lessons.push(activeLesson);
  saveData();
  $("lesson-feedback").textContent = "Lesson completed! Great work.";
  renderLessons();
  updateDashboard();
});

const achievements = [
  { id: "first-session", icon: "⌨", name: "First Steps", description: "Complete your first typing session.", test: () => data.sessions.length >= 1 },
  { id: "five-sessions", icon: "⚡", name: "Getting Consistent", description: "Complete five typing sessions.", test: () => data.sessions.length >= 5 },
  { id: "ten-lessons", icon: "◈", name: "Quick Learner", description: "Complete ten academy lessons.", test: () => completedCount() >= 10 },
  { id: "fifty-lessons", icon: "✦", name: "Dedicated Student", description: "Complete fifty academy lessons.", test: () => completedCount() >= 50 },
  { id: "hundred-lessons", icon: "🏆", name: "Century Club", description: "Complete one hundred academy lessons.", test: () => completedCount() >= 100 },
  { id: "speed-30", icon: "🚀", name: "Speed Builder", description: "Reach 30 WPM in a session.", test: () => bestWpm() >= 30 },
  { id: "speed-50", icon: "🌟", name: "Fast Fingers", description: "Reach 50 WPM in a session.", test: () => bestWpm() >= 50 },
  { id: "speed-70", icon: "💎", name: "Typing Expert", description: "Reach 70 WPM in a session.", test: () => bestWpm() >= 70 },
  { id: "accuracy-95", icon: "🎯", name: "Precision", description: "Reach 95% accuracy in a session.", test: () => data.sessions.some(item => item.accuracy >= 95) },
  { id: "hour", icon: "⏱", name: "Time Traveler", description: "Spend one hour practicing.", test: () => data.totalSeconds >= 3600 }
];
function getAchievements() {
  return achievements.map(item => ({ ...item, unlocked: item.test() }));
}
function updateAchievements() {
  const items = getAchievements();
  $("achievement-count").textContent = items.filter(item => item.unlocked).length;
  $("achievement-lessons").textContent = completedCount();
  $("achievement-speed").textContent = Math.round(bestWpm());
  $("achievement-sessions").textContent = data.sessions.length;
  $("achievement-grid").innerHTML = items.map(item => `
    <div class="achievement-card ${item.unlocked ? "unlocked" : ""}">
      <div class="achievement-icon">${item.icon}</div>
      <h3>${item.name}</h3><p>${item.description}</p>
      <small>${item.unlocked ? "✓ UNLOCKED" : "LOCKED"}</small>
    </div>`).join("");
}

const pythonLessons = [
  { title: "1. Printing Text", description: "Use print() to display a message.", code: 'print("Hello, world!")' },
  { title: "2. Variables", description: "Store information in named variables.", code: 'name = "Student"\nprint(name)' },
  { title: "3. Numbers", description: "Use Python to calculate values.", code: 'a = 12\nb = 8\nprint(a + b)' },
  { title: "4. Strings", description: "Join text together.", code: 'first = "Type"\nsecond = "Verse"\nprint(first + second)' },
  { title: "5. If Statements", description: "Make a decision with if.", code: 'score = 85\nif score >= 70:\n    print("Great work!")\nelse:\n    print("Keep practicing!")' },
  { title: "6. Loops", description: "Repeat an action with for.", code: 'for number in range(1, 6):\n    print(number)' },
  { title: "7. Lists", description: "Store multiple values in a list.", code: 'colors = ["blue", "purple", "green"]\nfor color in colors:\n    print(color)' },
  { title: "8. Functions", description: "Create reusable code.", code: 'def greet(name):\n    print("Hello,", name)\n\ngreet("Student")' },
  { title: "9. User Input", description: "Learn how input works. This example uses a preset value.", code: 'answer = "Python"\nprint("You chose:", answer)' },
  { title: "10. Mini Project", description: "Combine variables and calculations.", code: 'name = "Coder"\npoints = 10\nprint(name, "has", points, "points!")' }
];
let selectedPythonLesson = -1;
let pyodideInstance = null;
let pyodideLoading = false;

function renderPythonLessons() {
  $("python-lesson-list").innerHTML = pythonLessons.map((lesson, index) => {
    const done = data.pythonLessons.includes(index);
    return `<button class="python-lesson" data-python-lesson="${index}">
      <strong>${safeText(lesson.title)}</strong>
      <small>${done ? "✓ Completed" : safeText(lesson.description)}</small>
    </button>`;
  }).join("");
  document.querySelectorAll("[data-python-lesson]").forEach(button => {
    button.addEventListener("click", () => selectPythonLesson(Number(button.dataset.pythonLesson)));
  });
}
function selectPythonLesson(index) {
  selectedPythonLesson = index;
  const lesson = pythonLessons[index];
  $("python-current").classList.remove("hidden");
  $("python-lesson-title").textContent = lesson.title;
  $("python-lesson-description").textContent = lesson.description;
  $("python-lesson-example").textContent = lesson.code;
}
$("load-python-lesson").addEventListener("click", () => {
  if (selectedPythonLesson < 0) return;
  $("python-code").value = pythonLessons[selectedPythonLesson].code;
});
$("complete-python-lesson").addEventListener("click", () => {
  if (selectedPythonLesson < 0) return;
  if (!data.pythonLessons.includes(selectedPythonLesson)) data.pythonLessons.push(selectedPythonLesson);
  saveData();
  renderPythonLessons();
  $("python-output").textContent = "Lesson marked complete. Keep experimenting!";
});

function loadPyodideScript() {
  return new Promise((resolve, reject) => {
    if (window.loadPyodide) return resolve();
    const existing = document.querySelector('script[data-pyodide="true"]');
    if (existing) {
      existing.addEventListener("load", resolve, { once: true });
      existing.addEventListener("error", reject, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/pyodide/v0.29.3/full/pyodide.js";
    script.dataset.pyodide = "true";
    script.onload = resolve;
    script.onerror = () => reject(new Error("Could not load Python. Check your internet connection."));
    document.head.appendChild(script);
  });
}

async function ensurePython() {
  if (pyodideInstance) return pyodideInstance;
  if (pyodideLoading) {
    while (pyodideLoading) await new Promise(resolve => setTimeout(resolve, 100));
    if (pyodideInstance) return pyodideInstance;
  }
  pyodideLoading = true;
  $("python-status").textContent = "LOADING...";
  try {
    await loadPyodideScript();
    pyodideInstance = await window.loadPyodide();
    $("python-status").textContent = "PYTHON READY";
    return pyodideInstance;
  } catch (error) {
    $("python-status").textContent = "LOAD FAILED";
    throw error;
  } finally {
    pyodideLoading = false;
  }
}

$("run-python").addEventListener("click", async () => {
  const button = $("run-python");
  button.disabled = true;
  $("python-output").textContent = "Starting Python...";
  try {
    const pyodide = await ensurePython();
    const code = $("python-code").value;
    const wrapped = `
import sys, io, traceback
_capture = io.StringIO()
_old_stdout, _old_stderr = sys.stdout, sys.stderr
sys.stdout = _capture
sys.stderr = _capture
try:
    exec(compile(${JSON.stringify(code)}, "<typeverse>", "exec"), {})
except Exception:
    traceback.print_exc()
finally:
    sys.stdout, sys.stderr = _old_stdout, _old_stderr
_capture.getvalue()
`;
    const output = await pyodide.runPythonAsync(wrapped);
    $("python-output").textContent = output || "Program finished without printed output.";
  } catch (error) {
    $("python-output").textContent = "Python error: " + error.message;
  } finally {
    button.disabled = false;
  }
});
$("clear-python").addEventListener("click", () => {
  $("python-output").textContent = "Output cleared.";
});

function startApp() {
  const bar = $("loading-bar");
  const status = $("startup-status");
  const stages = [
    [20, "INITIALIZING SYSTEM..."],
    [45, "PREPARING YOUR WORKSPACE..."],
    [70, "LOADING TYPING ACADEMY..."],
    [90, "RESTORING YOUR PROGRESS..."],
    [100, "SYSTEM READY."]
  ];
  let index = 0;
  const stageTimer = setInterval(() => {
    const [progress, message] = stages[index++];
    bar.style.width = progress + "%";
    status.textContent = message;
    if (index >= stages.length) {
      clearInterval(stageTimer);
      setTimeout(() => {
        $("startup").classList.add("finished");
        $("app").classList.add("ready");
      }, 350);
    }
  }, 350);
}

updateDashboard();
updateDiagnostics();
updateAchievements();
renderLessons();
renderPythonLessons();
preparePractice();
startApp();
