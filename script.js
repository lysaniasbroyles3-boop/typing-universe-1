"use strict";

const API_URL = "https://typing-universe-1.onrender.com";
const STORAGE_KEY = "typevers_ai_data_v3";
const $ = id => document.getElementById(id);

const defaultData = {
  username: "Player",
  avatar: "🚀",
  xp: 0,
  bestWpm: 0,
  accuracyTotal: 0,
  tests: 0,
  achievements: [],
  completedLessons: [],
  activity: []
};

let data = loadData();
let passageText = "";
let timer = null;
let secondsLeft = 60;
let startedAt = 0;
let sessionStarted = false;
let sessionFinished = false;
let selectedAvatar = data.avatar;
let lessonPage = 1;
let achievementSearch = "";
let lessonSearch = "";
let pyodide = null;

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return { ...defaultData, ...(saved || {}) };
  } catch {
    return { ...defaultData };
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function levelFromXP(xp) {
  return Math.floor(Math.max(0, xp) / 100) + 1;
}

function xpIntoLevel(xp) {
  return Math.max(0, xp) % 100;
}

function setMessage(message) {
  if ($("practice-message")) $("practice-message").textContent = message;
}

function showPage(page) {
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));

  const target = $(`page-${page}`);
  if (!target) return;

  target.classList.add("active");
  document.querySelector(`.nav-btn[data-page="${page}"]`)?.classList.add("active");

  const names = {
    dashboard: "Dashboard",
    typing: "Typing Arena",
    python: "Python Lab",
    academy: "Academy",
    achievements: "Achievements",
    profile: "Player Profile"
  };

  $("page-title").textContent = names[page] || "TypeVers AI";

  if (page === "dashboard") renderDashboard();
  if (page === "achievements") renderAchievements();
  if (page === "profile") renderProfile();
  if (page === "academy") renderAcademy();
}

document.querySelectorAll(".nav-btn").forEach(button => {
  button.addEventListener("click", () => showPage(button.dataset.page));
});

document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => showPage(button.dataset.go));
});

// -------------------- DASHBOARD AND PROFILE --------------------

function renderDashboard() {
  const level = levelFromXP(data.xp);
  const progress = xpIntoLevel(data.xp);
  const average = data.tests
    ? Math.round(data.accuracyTotal / data.tests)
    : 100;

  $("dash-wpm").textContent = data.bestWpm;
  $("dash-accuracy").textContent = `${average}%`;
  $("dash-achievements").textContent = data.achievements.length;
  $("dash-xp").textContent = data.xp;
  $("dash-level").textContent = `Level ${level}`;
  $("dash-level-badge").textContent = level;
  $("dash-xp-label").textContent = `${data.xp} XP earned`;
  $("level-progress").style.width = `${progress}%`;
  $("next-level-text").textContent = `${100 - progress} XP to next level`;

  const activity = $("recent-activity");
  if (!data.activity.length) {
    activity.innerHTML = '<p class="muted">No typing sessions yet. Start your first test!</p>';
  } else {
    activity.innerHTML = data.activity.slice(0, 6).map(item => `
      <div class="activity-item">
        <strong>${item.wpm} WPM · ${item.accuracy}% accuracy</strong>
        <small>+${item.xp} XP</small>
      </div>
    `).join("");
  }

  $("top-username").textContent = data.username;
  $("top-level").textContent = `Level ${level}`;
  $("top-avatar").textContent = data.avatar;
}

function renderProfile() {
  const level = levelFromXP(data.xp);
  $("profile-avatar").textContent = data.avatar;
  $("profile-heading").textContent = data.username;
  $("profile-level").textContent = `Level ${level} Explorer`;
  $("username").value = data.username;
  selectedAvatar = data.avatar;

  document.querySelectorAll("[data-avatar]").forEach(button => {
    button.classList.toggle("selected", button.dataset.avatar === selectedAvatar);
  });
}

$("avatar-options").addEventListener("click", event => {
  const button = event.target.closest("[data-avatar]");
  if (!button) return;
  selectedAvatar = button.dataset.avatar;
  document.querySelectorAll("[data-avatar]").forEach(item => {
    item.classList.toggle("selected", item === button);
  });
  $("profile-avatar").textContent = selectedAvatar;
});

$("save-profile").addEventListener("click", () => {
  data.username = $("username").value.trim().slice(0, 20) || "Player";
  data.avatar = selectedAvatar;
  saveData();
  renderProfile();
  renderDashboard();
  $("profile-message").textContent = "Profile saved successfully!";
});

// -------------------- TYPING PARAGRAPH GENERATOR --------------------

const localParagraphs = {
  easy: [
    "The sun rises over the quiet town. Birds sing in the trees. A new day brings fresh ideas and exciting opportunities.",
    "Learning something new can be fun. Practice helps us grow. Every small step can lead to a bigger achievement.",
    "The curious explorer opened a book. Inside were stories about space, science, and amazing discoveries."
  ],
  medium: [
    "Technology gives people creative ways to solve problems. Computers help us organize information, build projects, and communicate with others around the world.",
    "A successful learner understands that improvement takes patience. Consistent practice builds confidence and makes difficult tasks easier over time.",
    "The universe contains billions of stars and countless galaxies. Scientists continue to explore its mysteries and discover new information."
  ],
  hard: [
    "Innovation often begins with a simple question: what if there were a better way? Curiosity encourages experimentation, while persistence turns promising ideas into useful solutions.",
    "Programming combines logical thinking with creativity. A developer studies a problem, divides it into manageable steps, and tests each solution carefully.",
    "Scientific discoveries demonstrate how observation, experimentation, and collaboration can expand human understanding of the natural world."
  ]
};

function localGenerateParagraph() {
  const difficulty = $("difficulty").value;
  const topic = $("topic").value;
  const length = Number($("paragraph-length").value);
  const pool = localParagraphs[difficulty] || localParagraphs.easy;

  let result = [];
  let count = length === 60 ? 1 : length === 100 ? 2 : 3;

  for (let i = 0; i < count; i++) {
    result.push(pool[Math.floor(Math.random() * pool.length)]);
  }

  return `${topic[0].toUpperCase()}${topic.slice(1)}: ${result.join(" ")}`;
}

async function generateParagraph(useAI = false) {
  if (!useAI) return localGenerateParagraph();

  try {
    const response = await fetch(`${API_URL}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topic: $("topic").value,
        difficulty: $("difficulty").value,
        length: Number($("paragraph-length").value)
      })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "AI generation failed.");
    }

    if (!result.paragraph || typeof result.paragraph !== "string") {
      throw new Error("The AI returned an empty paragraph.");
    }

    return result.paragraph.trim();
  } catch (error) {
    console.error("TypeVers AI:", error);
    setMessage("AI is unavailable right now. Using the built-in generator instead.");
    return localGenerateParagraph();
  }
}

// -------------------- TYPING TEST --------------------

function renderPassage() {
  const passage = $("passage");
  passage.innerHTML = "";

  [...passageText].forEach((character, index) => {
    const span = document.createElement("span");
    span.textContent = character;
    if (index === 0) span.classList.add("current");
    passage.appendChild(span);
  });
}

function stopTimer() {
  if (timer) clearInterval(timer);
  timer = null;
}

function resetTypingStats() {
  $("live-wpm").textContent = "0";
  $("live-accuracy").textContent = "100%";
  $("live-time").textContent = secondsLeft;
  $("live-characters").textContent = "0";
}

async function preparePractice(useAI = false) {
  const button = $("generate-btn");
  button.disabled = true;
  button.textContent = useAI ? "GENERATING..." : "PREPARING...";

  stopTimer();
  sessionStarted = false;
  sessionFinished = false;
  startedAt = 0;

  try {
    passageText = await generateParagraph(useAI);
    secondsLeft = Number($("time-limit").value);

    $("typing-input").value = "";
    $("typing-input").disabled = false;
    $("result-panel").classList.add("hidden");
    $("typing-status").textContent = "READY";

    resetTypingStats();
    renderPassage();

    if (useAI) {
      setMessage("Your new paragraph is ready! Start typing.");
    } else {
      setMessage("Your practice paragraph is ready!");
    }
  } finally {
    button.disabled = false;
    button.textContent = "✦ GENERATE WITH AI";
  }
}

function startTypingTimer() {
  sessionStarted = true;
  startedAt = Date.now();
  $("typing-status").textContent = "IN PROGRESS";

  timer = setInterval(() => {
    const elapsed = Math.floor((Date.now() - startedAt) / 1000);
    secondsLeft = Math.max(0, Number($("time-limit").value) - elapsed);
    $("live-time").textContent = secondsLeft;

    if (secondsLeft <= 0) finishTypingTest();
  }, 250);
}

function updateTypingDisplay() {
  const input = $("typing-input").value;
  const spans = $("passage").querySelectorAll("span");
  let correct = 0;

  spans.forEach((span, index) => {
    span.classList.remove("correct", "incorrect", "current");

    if (index < input.length) {
      if (input[index] === passageText[index]) {
        span.classList.add("correct");
        correct++;
      } else {
        span.classList.add("incorrect");
      }
    } else if (index === input.length) {
      span.classList.add("current");
    }
  });

  const accuracy = input.length
    ? Math.round((correct / input.length) * 100)
    : 100;

  const elapsedMinutes = Math.max((Date.now() - startedAt) / 60000, 1 / 60);
  const wpm = sessionStarted
    ? Math.round((correct / 5) / elapsedMinutes)
    : 0;

  $("live-wpm").textContent = wpm;
  $("live-accuracy").textContent = `${accuracy}%`;
  $("live-characters").textContent = input.length;

  if (input.length >= passageText.length) {
    finishTypingTest();
  }
}

$("typing-input").addEventListener("input", () => {
  if (sessionFinished) return;

  if (!sessionStarted && $("typing-input").value.length > 0) {
    startTypingTimer();
  }

  if (sessionStarted) updateTypingDisplay();
});

function finishTypingTest() {
  if (sessionFinished) return;
  sessionFinished = true;
  stopTimer();

  const input = $("typing-input").value;
  let correct = 0;

  for (let i = 0; i < input.length; i++) {
    if (input[i] === passageText[i]) correct++;
  }

  const accuracy = input.length
    ? Math.round((correct / input.length) * 100)
    : 0;

  const elapsedMinutes = Math.max((Date.now() - startedAt) / 60000, 1 / 60);
  const wpm = Math.round((correct / 5) / elapsedMinutes);
  const xpEarned = Math.max(5, Math.round(wpm * accuracy / 100));

  $("typing-input").disabled = true;
  $("typing-status").textContent = "COMPLETE";

  data.tests++;
  data.accuracyTotal += accuracy;
  data.bestWpm = Math.max(data.bestWpm, wpm);
  data.xp += xpEarned;

  data.activity.unshift({ wpm, accuracy, xp: xpEarned });
  data.activity = data.activity.slice(0, 10);

  checkAchievements();
  saveData();

  $("result-wpm").textContent = wpm;
  $("result-accuracy").textContent = `${accuracy}%`;
  $("result-xp").textContent = xpEarned;
  $("result-panel").classList.remove("hidden");

  setMessage("Challenge complete! Your progress has been saved.");
  renderDashboard();
}

$("generate-btn").addEventListener("click", () => preparePractice(true));
$("reset-btn").addEventListener("click", () => preparePractice(false));
$("try-again-btn").addEventListener("click", () => preparePractice(false));

// -------------------- ACHIEVEMENTS --------------------

const achievementDefinitions = [
  { name: "First Steps", description: "Complete your first typing test.", icon: "🌱", test: () => data.tests >= 1 },
  { name: "Getting Started", description: "Complete 5 typing tests.", icon: "🚀", test: () => data.tests >= 5 },
  { name: "Practice Pro", description: "Complete 10 typing tests.", icon: "⌨️", test: () => data.tests >= 10 },
  { name: "Speed Starter", description: "Reach 20 WPM.", icon: "⚡", test: () => data.bestWpm >= 20 },
  { name: "Speed Builder", description: "Reach 40 WPM.", icon: "💨", test: () => data.bestWpm >= 40 },
  { name: "Speed Champion", description: "Reach 60 WPM.", icon: "🏎️", test: () => data.bestWpm >= 60 },
  { name: "Accuracy Ace", description: "Complete a test with at least 95% accuracy.", icon: "🎯", test: () => data.activity.some(a => a.accuracy >= 95) },
  { name: "XP Collector", description: "Earn 100 XP.", icon: "✨", test: () => data.xp >= 100 },
  { name: "XP Explorer", description: "Earn 500 XP.", icon: "💎", test: () => data.xp >= 500 },
  { name: "Academy Student", description: "Complete an Academy lesson.", icon: "📚", test: () => data.completedLessons.length >= 1 }
];

function achievementList() {
  const list = [...achievementDefinitions];

  for (let i = list.length; i < 1000; i++) {
    const number = i + 1;
    const requiredTests = number * 2;
    list.push({
      name: `Typing Milestone ${number}`,
      description: `Complete ${requiredTests} typing tests to unlock this milestone.`,
      icon: ["🏆", "⭐", "🔥", "🌟", "💠"][i % 5],
      test: () => data.tests >= requiredTests
    });
  }

  return list;
}

function checkAchievements() {
  achievementList().forEach((achievement, index) => {
    if (achievement.test() && !data.achievements.includes(index)) {
      data.achievements.push(index);
      data.xp += 10;
      setMessage(`Achievement unlocked: ${achievement.name}! +10 XP`);
    }
  });
}

function renderAchievements() {
  const all = achievementList();
  const filtered = all.filter(item =>
    item.name.toLowerCase().includes(achievementSearch) ||
    item.description.toLowerCase().includes(achievementSearch)
  );

  $("achievement-total").textContent = data.achievements.length;
  $("achievement-xp").textContent = data.xp;
  $("achievement-count").textContent = `${data.achievements.length} unlocked`;

  $("achievement-list").innerHTML = filtered.map(item => {
    const index = all.indexOf(item);
    const unlocked = data.achievements.includes(index);

    return `
      <article class="achievement-item ${unlocked ? "unlocked" : ""}">
        <div class="achievement-icon">${unlocked ? item.icon : "🔒"}</div>
        <strong>${item.name}</strong>
        <small>${item.description}</small>
        <small>${unlocked ? "UNLOCKED" : "NOT YET UNLOCKED"}</small>
      </article>
    `;
  }).join("");
}

$("achievement-search").addEventListener("input", event => {
  achievementSearch = event.target.value.toLowerCase();
  renderAchievements();
});

// -------------------- ACADEMY: 1,000 LESSONS --------------------

const lessonTopics = [
  "Home Row Basics", "Top Row Practice", "Bottom Row Practice",
  "Capital Letters", "Number Row", "Punctuation Practice",
  "Common Words", "Short Sentences", "Long Sentences",
  "Speed Training", "Accuracy Training", "Advanced Typing"
];

function getAcademyLessons() {
  return Array.from({ length: 1000 }, (_, index) => {
    const topic = lessonTopics[index % lessonTopics.length];
    const level = Math.floor(index / 100) + 1;

    return {
      id: index + 1,
      title: `${topic} ${Math.floor(index / lessonTopics.length) + 1}`,
      level,
      description: `Lesson ${index + 1} · Level ${level}`
    };
  });
}

function renderAcademy() {
  const lessons = getAcademyLessons().filter(lesson =>
    lesson.title.toLowerCase().includes(lessonSearch) ||
    lesson.description.toLowerCase().includes(lessonSearch)
  );

  const perPage = 20;
  const pages = Math.max(1, Math.ceil(lessons.length / perPage));
  lessonPage = Math.min(lessonPage, pages);

  const shown = lessons.slice((lessonPage - 1) * perPage, lessonPage * perPage);

  $("lesson-count").textContent = `${lessons.length} lessons`;
  $("lesson-page").textContent = `Page ${lessonPage} of ${pages}`;

  $("academy-list").innerHTML = shown.map(lesson => {
    const completed = data.completedLessons.includes(lesson.id);

    return `
      <button class="academy-item" data-lesson="${lesson.id}">
        <span class="lesson-number">${completed ? "✓" : lesson.id}</span>
        <span><strong>${lesson.title}</strong><small>${lesson.description} · ${completed ? "Completed" : "Not completed"}</small></span>
      </button>
    `;
  }).join("");

  $("lesson-prev").disabled = lessonPage <= 1;
  $("lesson-next").disabled = lessonPage >= pages;
}

$("academy-list").addEventListener("click", event => {
  const button = event.target.closest("[data-lesson]");
  if (!button) return;

  const id = Number(button.dataset.lesson);
  if (!data.completedLessons.includes(id)) {
    data.completedLessons.push(id);
    data.xp += 5;
    checkAchievements();
    saveData();
  }

  const lesson = getAcademyLessons()[id - 1];
  $("practice-message").textContent = `Academy lesson selected: ${lesson.title}. Try a typing practice to keep improving!`;
  showPage("typing");
  preparePractice(false);
});

$("lesson-search").addEventListener("input", event => {
  lessonSearch = event.target.value.toLowerCase();
  lessonPage = 1;
  renderAcademy();
});

$("lesson-prev").addEventListener("click", () => {
  lessonPage = Math.max(1, lessonPage - 1);
  renderAcademy();
});

$("lesson-next").addEventListener("click", () => {
  lessonPage++;
  renderAcademy();
});

// -------------------- PYTHON LAB --------------------

async function initializePython() {
  if (pyodide) return pyodide;

  $("python-status").textContent = "LOADING PYTHON...";
  $("python-output").textContent = "Starting Python runtime. This may take a moment...";

  try {
    pyodide = await loadPyodide();
    $("python-status").textContent = "PYTHON READY";
    $("python-output").textContent = "Python is ready! Write code and press RUN CODE.";
    return pyodide;
  } catch (error) {
    console.error(error);
    $("python-status").textContent = "PYTHON UNAVAILABLE";
    $("python-output").textContent = "Could not load Python. Check your internet connection and refresh.";
    return null;
  }
}

$("run-python").addEventListener("click", async () => {
  const runtime = await initializePython();
  if (!runtime) return;

  const button = $("run-python");
  button.disabled = true;
  button.textContent = "RUNNING...";

  try {
    const code = $("python-code").value;
    let output = "";

    runtime.setStdout({ batched: text => { output += text; } });
    runtime.setStderr({ batched: text => { output += text; } });

    await runtime.runPythonAsync(code);
    $("python-output").textContent = output || "Program finished with no output.";
  } catch (error) {
    $("python-output").textContent = String(error);
  } finally {
    button.disabled = false;
    button.textContent = "▶ RUN CODE";
  }
});

const pythonLessonData = [
  {
    title: "1. Printing Text",
    description: "Use print() to display a message.",
    code: 'print("Hello, world!")'
  },
  {
    title: "2. Variables",
    description: "Store information in a variable.",
    code: 'player = "Explorer"\nlevel = 1\nprint(player)\nprint(level)'
  },
  {
    title: "3. Numbers",
    description: "Perform simple calculations.",
    code: "first_number = 10\nsecond_number = 5\nprint(first_number + second_number)"
  },
  {
    title: "4. If Statements",
    description: "Make decisions in your program.",
    code: 'score = 85\nif score >= 70:\n    print("You passed!")\nelse:\n    print("Try again!")'
  },
  {
    title: "5. Loops",
    description: "Repeat an action with a loop.",
    code: 'for number in range(1, 6):\n    print("Number", number)'
  },
  {
    title: "6. Functions",
    description: "Create reusable blocks of code.",
    code: 'def greet(name):\n    print("Hello,", name)\n\ngreet("Explorer")'
  }
];

function renderPythonLessons() {
  $("python-lessons").innerHTML = pythonLessonData.map((lesson, index) => `
    <button class="lesson-item" data-python-lesson="${index}">
      <strong>${lesson.title}</strong>
      <small>${lesson.description}</small>
    </button>
  `).join("");
}

$("python-lessons").addEventListener("click", event => {
  const button = event.target.closest("[data-python-lesson]");
  if (!button) return;

  const lesson = pythonLessonData[Number(button.dataset.pythonLesson)];
  $("python-code").value = lesson.code;
  $("python-output").textContent = `Loaded: ${lesson.title}\nPress RUN CODE to try it.`;
});

// -------------------- BACKEND STATUS --------------------

async function checkBackend() {
  try {
    const response = await fetch(`${API_URL}/api/health`);
    if (!response.ok) throw new Error("Backend unavailable");
    const result = await response.json();
    console.log("TypeVers backend:", result.status);
  } catch (error) {
    console.warn("TypeVers backend is not responding yet.", error);
  }
}

// -------------------- STARTUP --------------------

function initializeApp() {
  renderDashboard();
  renderProfile();
  renderPythonLessons();
  renderAcademy();
  checkBackend();

  setTimeout(() => {
    $("loader").classList.add("hidden");
    $("app").classList.remove("hidden");
  }, 1250);

  preparePractice(false);
}

initializeApp();
