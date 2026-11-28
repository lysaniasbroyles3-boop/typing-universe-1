
"use strict";

/* ==========================================
   TYPEVERS AI — COMPLETE APPLICATION
   ========================================== */

const $ = id => document.getElementById(id);

const STORAGE_KEY = "typeverse_ai_data_v2";
const LESSONS_PER_PAGE = 100;
const ACHIEVEMENTS_PER_PAGE = 50;

/* ==========================================
   1. DATA AND STORAGE
   ========================================== */

function freshData() {
  return {
    sessions: [],
    lessons: [],
    lessonModes: {},
    totalSeconds: 0,
    totalCharacters: 0,
    pythonLessons: [],
    pythonRuns: 0,
    lastWpm: 0,
    unlockedAchievements: [],
    profile: {
      username: "",
      outfit: "purple",
      hair: "dark",
      accessory: "none"
    }
  };
}

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

    if (!saved || typeof saved !== "object") {
      return freshData();
    }

    return {
      ...freshData(),
      ...saved,

      sessions: Array.isArray(saved.sessions) ? saved.sessions : [],
      lessons: Array.isArray(saved.lessons) ? saved.lessons : [],
      pythonLessons: Array.isArray(saved.pythonLessons)
        ? saved.pythonLessons : [],
      lessonModes: saved.lessonModes &&
        typeof saved.lessonModes === "object"
          ? saved.lessonModes : {},
      unlockedAchievements: Array.isArray(saved.unlockedAchievements)
        ? saved.unlockedAchievements : [],

      pythonRuns: Number(saved.pythonRuns) || 0,
      totalSeconds: Number(saved.totalSeconds) || 0,
      totalCharacters: Number(saved.totalCharacters) || 0,

      profile: {
        ...freshData().profile,
        ...(saved.profile || {})
      }
    };
  } catch (error) {
    console.warn("TypeVers storage could not be loaded:", error);
    return freshData();
  }
}

let data = loadData();

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.warn("Could not save TypeVers data:", error);
    setMessage("Your browser could not save your latest progress.");
  }
}

function setMessage(message) {
  const element = $("practice-message");
  if (element) element.textContent = message;
}

function safeText(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function bind(id, event, callback) {
  const element = $(id);
  if (element) element.addEventListener(event, callback);
}

/* ==========================================
   2. NAVIGATION
   ========================================== */

function showPage(page) {
  const target = $(page);
  if (!target) return;

  document.querySelectorAll(".page").forEach(item => {
    item.classList.remove("active");
  });

  document.querySelectorAll(".nav-btn").forEach(item => {
    item.classList.toggle("active", item.dataset.page === page);
  });

  target.classList.add("active");

  if (page === "dashboard") updateDashboard();
  if (page === "diagnostics") updateDiagnostics();
  if (page === "academy") renderLessons();
  if (page === "achievements") updateAchievements();
  if (page === "python") renderPythonLessons();
}

document.querySelectorAll(".nav-btn").forEach(button => {
  button.addEventListener("click", () => {
    if (button.dataset.page) showPage(button.dataset.page);
  });
});

document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.go);
  });
});

/* ==========================================
   3. STATISTICS
   ========================================== */

function average(items, key) {
  if (!items.length) return 0;

  return items.reduce(
    (sum, item) => sum + (Number(item[key]) || 0),
    0
  ) / items.length;
}

function bestWpm() {
  return data.sessions.reduce(
    (best, item) => Math.max(best, Number(item.wpm) || 0),
    0
  );
}

function completedCount() {
  return new Set(data.lessons).size;
}

function totalMinutes() {
  return Math.floor(data.totalSeconds / 60);
}

function getXP() {
  return getAchievements()
    .filter(item => item.unlocked)
    .reduce((sum, item) => sum + item.xp, 0);
}

function getPlayerLevel() {
  return Math.floor(getXP() / 500) + 1;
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
    "sidebar-level": "LEVEL " + getPlayerLevel(),
    "sidebar-lessons": count + " / 1000 lessons",
    "player-xp": getXP() + " XP",
    "player-level": "LEVEL " + getPlayerLevel()
  };

  Object.entries(values).forEach(([id, value]) => {
    if ($(id)) $(id).textContent = value;
  });

  if ($("sidebar-progress")) {
    $("sidebar-progress").style.width =
      Math.min(100, count / 10) + "%";
  }

  if ($("profile-display-name")) {
    $("profile-display-name").textContent =
      data.profile.username || "New Player";
  }
}

function updateDiagnostics() {
  const avg = Math.round(average(data.sessions, "wpm"));
  const accuracy = Math.round(average(data.sessions, "accuracy"));
  const best = Math.round(bestWpm());
  const count = completedCount();

  const experience =
    best >= 70 ? "Advanced" :
    best >= 40 ? "Intermediate" :
    best > 0 ? "Developing" : "Beginner";

  const values = {
    "diag-average": avg + " WPM",
    "diag-best": best + " WPM",
    "diag-accuracy": accuracy + "%",
    "diag-time": totalMinutes() + " min",
    "diag-sessions": data.sessions.length,
    "diag-characters": data.totalCharacters,
    "diag-lessons": count,
    "diag-level": getPlayerLevel(),
    "diag-experience": experience
  };

  Object.entries(values).forEach(([id, value]) => {
    if ($(id)) $(id).textContent = value;
  });
}

/* ==========================================
   4. TYPING PARAGRAPH GENERATOR
   ========================================== */

const topicWords = {
  easy: [
    "The bright sun shines over the quiet town.",
    "A small bird sings in a tree near the house.",
    "Learning to type takes time and steady practice.",
    "Every new day is a chance to learn something.",
    "The blue sky looks beautiful after the rain.",
    "A friendly dog plays outside with its favorite ball.",
    "Books can take readers on wonderful adventures.",
    "The little cat sleeps beside the warm window.",
    "A new idea can become an exciting project.",
    "Practice helps people develop useful skills."
  ],

  medium: [
    "Technology gives people new ways to communicate, create, and explore ideas.",
    "A strong typing habit develops through patience, focus, and consistent practice.",
    "Every challenge is an opportunity to discover a skill you did not know you had.",
    "Creative thinkers use curiosity and imagination to turn simple ideas into useful projects.",
    "Learning a programming language can help students understand how digital tools work.",
    "Good communication requires careful thinking and clear explanations.",
    "Small improvements eventually create meaningful progress.",
    "Computer science combines mathematics, creativity, and logical reasoning."
  ],

  hard: [
    "Modern technology continues to transform communication, education, creativity, and the way people solve complex problems.",
    "Developing exceptional keyboard accuracy requires concentration, consistent technique, and the willingness to learn from mistakes.",
    "Innovation often begins with a question, followed by experimentation, careful observation, and a determination to improve.",
    "Programming combines logical reasoning with creative problem-solving, allowing people to design tools that accomplish meaningful tasks.",
    "Understanding complicated systems requires patience, intellectual curiosity, and careful evaluation of available information.",
    "Scientific discoveries frequently emerge from persistent experimentation and thoughtful interpretation of evidence."
  ]
};

const paragraphExtras = [
  "Progress is built through small improvements that become stronger over time.",
  "The most important part of learning is continuing to move forward.",
  "Careful practice helps turn unfamiliar skills into comfortable habits.",
  "A focused mind can accomplish more than it first expects.",
  "New experiences create opportunities to discover useful abilities.",
  "Every completed challenge helps build confidence and understanding."
];

function generateParagraph() {
  const difficulty = $("difficulty")?.value || "easy";
  const pool = topicWords[difficulty] || topicWords.easy;

  const shuffled = [...pool].sort(() => Math.random() - 0.5);

  const targetLength =
    difficulty === "easy" ? 3 :
    difficulty === "medium" ? 4 : 5;

  return Array.from({ length: targetLength }, (_, index) => {
    const sentence = shuffled[index % shuffled.length];
    const extra = paragraphExtras[
      Math.floor(Math.random() * paragraphExtras.length)
    ];

    return sentence + " " + extra;
  }).join(" ");
}

/* ==========================================
   5. TYPING TEST ENGINE
   ========================================== */

let passageText = "";
let sessionStarted = false;
let sessionFinished = false;
let sessionStartTime = 0;
let timerHandle = null;
let secondsLeft = 60;
let elapsedSeconds = 0;

function renderPassage() {
  const passage = $("passage");
  const inputElement = $("typing-input");

  if (!passage || !inputElement) return;

  const input = inputElement.value;
  let html = "";

  for (let i = 0; i < passageText.length; i++) {
    const typed = input[i];
    let className = "";

    if (typed !== undefined) {
      className =
        typed === passageText[i] ? "correct" : "incorrect";
    } else if (i === input.length) {
      className = "current";
    }

    html += `<span class="${className}">${safeText(passageText[i])}</span>`;
  }

  passage.innerHTML = html;
}

function getLiveStats() {
  const typed = $("typing-input")?.value || "";
  let correct = 0;

  for (let i = 0; i < typed.length; i++) {
    if (typed[i] === passageText[i]) correct++;
  }

  const minutes = Math.max(elapsedSeconds / 60, 1 / 60);
  const wpm = Math.round((correct / 5) / minutes);

  const accuracy = typed.length
    ? Math.round(correct / typed.length * 100)
    : 100;

  return { typed, correct, wpm, accuracy };
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;

  return minutes
    ? `${minutes}m ${remainder}s`
    : `${remainder}s`;
}

function updateLiveStats() {
  const stats = getLiveStats();

  if ($("live-wpm")) $("live-wpm").textContent = stats.wpm;
  if ($("live-accuracy")) {
    $("live-accuracy").textContent = stats.accuracy + "%";
  }

  if ($("live-time")) {
    $("live-time").textContent =
      $("time-limit")?.value === "0"
        ? formatTime(elapsedSeconds)
        : secondsLeft;
  }

  renderPassage();
}

function stopTimer() {
  if (timerHandle) clearInterval(timerHandle);
  timerHandle = null;
}

function beginSession() {
  if (sessionStarted || sessionFinished) return;

  sessionStarted = true;
  sessionStartTime = Date.now();

  const limit = Number($("time-limit")?.value || 60);

  secondsLeft = limit;
  elapsedSeconds = 0;

  timerHandle = setInterval(() => {
    elapsedSeconds = Math.floor(
      (Date.now() - sessionStartTime) / 1000
    );

    if (limit > 0) {
      secondsLeft = Math.max(0, limit - elapsedSeconds);
    }

    updateLiveStats();

    if (limit > 0 && secondsLeft <= 0) {
      finishSession();
    }
  }, 250);
}

function preparePractice() {
  stopTimer();

  passageText = generateParagraph();

  sessionStarted = false;
  sessionFinished = false;
  elapsedSeconds = 0;

  secondsLeft = Number($("time-limit")?.value || 60);

  if ($("typing-input")) {
    $("typing-input").value = "";
    $("typing-input").disabled = false;
  }

  if ($("result-panel")) {
    $("result-panel").classList.add("hidden");
  }

  if ($("live-wpm")) $("live-wpm").textContent = "0";
  if ($("live-accuracy")) $("live-accuracy").textContent = "100%";
  if ($("live-time")) $("live-time").textContent = secondsLeft || "0";

  renderPassage();

  setMessage("Your new paragraph is ready. Start typing when you're ready.");
}

function finishSession() {
  if (!passageText || sessionFinished) return;

  if (sessionStarted) {
    elapsedSeconds = Math.max(
      1,
      Math.floor((Date.now() - sessionStartTime) / 1000)
    );
  }

  stopTimer();

  const stats = getLiveStats();

  sessionFinished = true;
  sessionStarted = false;

  const finalMinutes = Math.max(elapsedSeconds / 60, 1 / 60);

  const wpm = Math.round(
    (stats.correct / 5) / finalMinutes
  );

  const session = {
    wpm,
    accuracy: stats.accuracy,
    characters: stats.typed.length,
    seconds: elapsedSeconds,
    date: Date.now()
  };

  data.sessions.push(session);
  data.totalSeconds += elapsedSeconds;
  data.totalCharacters += stats.typed.length;
  data.lastWpm = wpm;

  saveData();

  if ($("typing-input")) $("typing-input").disabled = true;

  if ($("result-wpm")) $("result-wpm").textContent = wpm;
  if ($("result-accuracy")) {
    $("result-accuracy").textContent = stats.accuracy + "%";
  }
  if ($("result-characters")) {
    $("result-characters").textContent = stats.typed.length;
  }

  if ($("result-panel")) {
    $("result-panel").classList.remove("hidden");
  }

  setMessage("Session saved! Your progress has been updated.");

  checkAchievementUnlocks();
  updateDashboard();
  updateDiagnostics();
  updateAchievements();
}

bind("generate-btn", "click", preparePractice);
bind("reset-btn", "click", preparePractice);
bind("finish-btn", "click", finishSession);

bind("typing-input", "input", () => {
  if (!passageText || sessionFinished) return;

  if ($("typing-input").value.length > 0) {
    beginSession();
  }

  updateLiveStats();

  if ($("typing-input").value === passageText) {
    finishSession();
  }
});

bind("time-limit", "change", () => {
  if (!sessionStarted) {
    secondsLeft = Number($("time-limit").value);

    if ($("live-time")) {
      $("live-time").textContent = secondsLeft || "0";
    }
  }
});

/* ==========================================
   6. ACADEMY — 1,000 LESSONS
   ========================================== */

let lessonPage = 1;
let activeLesson = 0;

const lessonDifficulty = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  hard: "Hard"
};

const lessonWords = {
  beginner: [
    "The little bird sings in the morning.",
    "Learning something new can be fun.",
    "The sun shines over the green trees.",
    "Practice helps us become better.",
    "Every day brings a new adventure.",
    "The friendly dog runs across the yard.",
    "Reading books can teach us new things.",
    "A quiet room can help us focus.",
    "The stars shine brightly at night.",
    "Small steps can lead to great things.",
    "The blue ocean looks beautiful today.",
    "A good idea can grow into something amazing."
  ],

  intermediate: [
    "Technology continues to create exciting opportunities for students around the world.",
    "Developing excellent typing skills requires patience, concentration, and regular practice.",
    "Creative thinkers transform interesting questions into useful ideas and innovative projects.",
    "Education provides valuable knowledge that helps people understand their changing environment.",
    "Successful programmers combine logical reasoning with imagination and problem-solving abilities.",
    "Communication becomes more effective when people organize their thoughts carefully.",
    "Consistent improvement happens when challenging experiences become learning opportunities.",
    "Exploring unfamiliar subjects encourages curiosity and develops independent thinking.",
    "Computer systems process information through carefully organized instructions.",
    "Learning new techniques can make difficult tasks easier and more efficient."
  ],

  hard: [
    "Technological advancement continually reshapes communication, education, scientific discovery, and professional collaboration.",
    "Exceptional keyboard proficiency requires deliberate practice, consistent concentration, and precise coordination.",
    "Innovative problem-solving combines analytical reasoning, experimentation, observation, and creative interpretation.",
    "Understanding complicated systems requires patience, intellectual curiosity, and a willingness to reconsider assumptions.",
    "Programming transforms abstract mathematical concepts into practical applications through structured computational instructions.",
    "Scientific investigation depends upon carefully evaluating evidence before developing reliable conclusions.",
    "Effective problem-solving requires recognizing patterns, examining alternatives, and evaluating potential consequences.",
    "Digital innovation introduces opportunities that require thoughtful planning and responsible implementation.",
    "Complex challenges become manageable when they are separated into smaller, understandable components.",
    "Continuous learning encourages adaptability in an increasingly interconnected technological environment."
  ]
};

function getLessonText(level, difficulty = "beginner") {
  const pool = lessonWords[difficulty] || lessonWords.beginner;

  const first = pool[(level - 1) % pool.length];
  const second = pool[(level * 3 + 2) % pool.length];
  const third = pool[(level * 7 + 4) % pool.length];
  const fourth = pool[(level * 11 + 6) % pool.length];

  if (difficulty === "beginner") {
    return first + " " + second;
  }

  if (difficulty === "intermediate") {
    return first + " " + second + " " + third;
  }

  return first + " " + second + " " + third + " " + fourth;
}

function renderLessons() {
  const grid = $("lesson-grid");
  if (!grid) return;

  const search = $("lesson-search")?.value.trim().toLowerCase() || "";
  const filter = $("lesson-filter")?.value || "all";

  const start = (lessonPage - 1) * LESSONS_PER_PAGE + 1;
  const end = Math.min(lessonPage * LESSONS_PER_PAGE, 1000);

  let html = "";

  for (let level = start; level <= end; level++) {
    const completed = data.lessons.includes(level);

    if (search && !(`lesson ${level}`).includes(search)) continue;
    if (filter === "completed" && !completed) continue;
    if (filter === "available" && completed) continue;

    html += `
      <button class="lesson-card ${completed ? "completed" : ""}"
        data-lesson="${level}">
        <strong>Lesson ${level}</strong>
        <small>${completed ? "✓ Completed" : "Start lesson →"}</small>
      </button>
    `;
  }

  grid.innerHTML = html ||
    '<p class="muted">No lessons match your search.</p>';

  if ($("lesson-page")) {
    $("lesson-page").textContent = `Page ${lessonPage} of 10`;
  }

  if ($("lesson-prev")) $("lesson-prev").disabled = lessonPage === 1;
  if ($("lesson-next")) $("lesson-next").disabled = lessonPage === 10;

  updateAcademyProgress();

  grid.querySelectorAll("[data-lesson]").forEach(button => {
    button.addEventListener("click", () => {
      openLesson(Number(button.dataset.lesson));
    });
  });
}

function updateAcademyProgress() {
  const count = completedCount();
  const percent = Math.round(count / 1000 * 100);

  if ($("academy-progress")) {
    $("academy-progress").textContent = `${count} / 1000 completed`;
  }

  if ($("academy-percent")) {
    $("academy-percent").textContent = percent + "%";
  }

  if ($("academy-bar")) {
    $("academy-bar").style.width = percent + "%";
  }
}

function ensureLessonDifficultyControl() {
  if ($("lesson-difficulty")) return;

  const passage = $("lesson-passage");
  if (!passage || !passage.parentNode) return;

  const wrapper = document.createElement("div");
  wrapper.className = "lesson-difficulty-control";

  const label = document.createElement("label");
  label.textContent = "Lesson Difficulty";
  label.htmlFor = "lesson-difficulty";

  const select = document.createElement("select");
  select.id = "lesson-difficulty";

  Object.entries(lessonDifficulty).forEach(([value, name]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = name;
    select.appendChild(option);
  });

  wrapper.append(label, select);
  passage.parentNode.insertBefore(wrapper, passage);

  select.addEventListener("change", () => {
    passage.textContent = getLessonText(activeLesson, select.value);

    if ($("lesson-input")) $("lesson-input").value = "";

    if ($("lesson-feedback")) {
      $("lesson-feedback").textContent =
        "Difficulty changed. Try the new passage!";
    }
  });
}

function openLesson(level) {
  activeLesson = level;

  ensureLessonDifficultyControl();

  if ($("lesson-work")) {
    $("lesson-work").classList.remove("hidden");
  }

  if ($("lesson-title")) {
    $("lesson-title").textContent = "Lesson " + level;
  }

  if ($("lesson-instructions")) {
    $("lesson-instructions").textContent =
      "Choose your difficulty and type the passage accurately.";
  }

  if ($("lesson-difficulty")) {
    $("lesson-difficulty").value = "beginner";
  }

  if ($("lesson-passage")) {
    $("lesson-passage").textContent =
      getLessonText(level, "beginner");
  }

  if ($("lesson-input")) $("lesson-input").value = "";
  if ($("lesson-feedback")) $("lesson-feedback").textContent = "";

  $("lesson-work")?.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });

  if ($("lesson-input")) $("lesson-input").focus();
}

bind("lesson-prev", "click", () => {
  lessonPage = Math.max(1, lessonPage - 1);
  renderLessons();
});

bind("lesson-next", "click", () => {
  lessonPage = Math.min(10, lessonPage + 1);
  renderLessons();
});

bind("lesson-search", "input", () => {
  lessonPage = 1;
  renderLessons();
});

bind("lesson-filter", "change", () => {
  lessonPage = 1;
  renderLessons();
});

bind("close-lesson", "click", () => {
  $("lesson-work")?.classList.add("hidden");
});

bind("lesson-check", "click", () => {
  if (!$("lesson-passage") || !$("lesson-input")) return;

  const expected = $("lesson-passage").textContent;
  const actual = $("lesson-input").value;

  if (actual !== expected) {
    let correct = 0;

    for (let i = 0; i < Math.min(actual.length, expected.length); i++) {
      if (actual[i] === expected[i]) correct++;
    }

    const accuracy = actual.length
      ? Math.round(correct / actual.length * 100)
      : 0;

    if ($("lesson-feedback")) {
      $("lesson-feedback").textContent =
        `Not quite yet. Your accuracy is ${accuracy}%. Keep practicing!`;
    }

    return;
  }

  const mode = $("lesson-difficulty")?.value || "beginner";
  const completionKey = `${activeLesson}:${mode}`;

  data.lessonModes[completionKey] = true;

  if (!data.lessons.includes(activeLesson)) {
    data.lessons.push(activeLesson);
  }

  saveData();

  if ($("lesson-feedback")) {
    $("lesson-feedback").textContent =
      `Lesson completed in ${lessonDifficulty[mode]} mode! Great work!`;
  }

  checkAchievementUnlocks();
  renderLessons();
  updateDashboard();
  updateDiagnostics();
});

/* ==========================================
   7. ACHIEVEMENTS — 1,000 TOTAL
   ========================================== */

const achievementCategories = [
  {
    id: "speed",
    name: "Speed Champion",
    description: "Reach higher typing speeds.",
    icon: "🚀",
    test: tier => bestWpm() >= tier * 5
  },
  {
    id: "accuracy",
    name: "Accuracy Master",
    description: "Improve your typing accuracy.",
    icon: "🎯",
    test: tier =>
      data.sessions.some(session =>
        session.accuracy >= 80 + tier * 0.16
      )
  },
  {
    id: "sessions",
    name: "Practice Legend",
    description: "Complete typing sessions.",
    icon: "⌨️",
    test: tier => data.sessions.length >= tier
  },
  {
    id: "lessons",
    name: "Academy Explorer",
    description: "Complete academy difficulty challenges.",
    icon: "📚",
    test: tier => Object.keys(data.lessonModes).length >= tier
  },
  {
    id: "time",
    name: "Time Master",
    description: "Spend time practicing.",
    icon: "⏱️",
    test: tier => data.totalSeconds >= tier * 300
  },
  {
    id: "characters",
    name: "Keyboard Warrior",
    description: "Type more characters.",
    icon: "⚡",
    test: tier => data.totalCharacters >= tier * 250
  },
  {
    id: "python",
    name: "Python Developer",
    description: "Practice Python coding.",
    icon: "🐍",
    test: tier =>
      data.pythonLessons.length * 10 + data.pythonRuns >= tier
  },
  {
    id: "days",
    name: "Consistency Master",
    description: "Practice on different days.",
    icon: "🌟",
    test: tier => {
      const days = new Set(
        data.sessions.map(session =>
          new Date(session.date).toDateString()
        )
      );

      return days.size >= tier;
    }
  }
];

function buildAchievements() {
  const result = [];

  achievementCategories.forEach(category => {
    for (let tier = 1; tier <= 125; tier++) {
      result.push({
        id: `${category.id}-${tier}`,
        name: `${category.name} ${tier}`,
        description: `${category.description} Milestone ${tier}.`,
        icon: category.icon,
        xp: tier * 10,
        test: () => category.test(tier)
      });
    }
  });

  return result;
}

const achievements = buildAchievements();
let achievementPage = 1;

function getAchievements() {
  return achievements.map(item => ({
    ...item,
    unlocked: item.test()
  }));
}

function achievementCount() {
  return getAchievements().filter(item => item.unlocked).length;
}

function checkAchievementUnlocks() {
  const unlocked = getAchievements().filter(item => item.unlocked);
  const previous = new Set(data.unlockedAchievements);

  const newlyUnlocked = unlocked.filter(
    item => !previous.has(item.id)
  );

  data.unlockedAchievements = unlocked.map(item => item.id);

  saveData();

  if (newlyUnlocked.length > 0) {
    showAchievementNotification(newlyUnlocked[0]);
  }
}

function showAchievementNotification(item) {
  let notification = $("achievement-notification");

  if (!notification) {
    notification = document.createElement("div");
    notification.id = "achievement-notification";
    notification.className = "achievement-notification";
    document.body.appendChild(notification);
  }

  notification.textContent =
    `🏆 Achievement unlocked: ${item.name} (+${item.xp} XP)`;

  notification.classList.add("visible");

  setTimeout(() => {
    notification.classList.remove("visible");
  }, 3500);
}

function updateAchievements() {
  const items = getAchievements();
  const unlocked = items.filter(item => item.unlocked);

  if ($("achievement-count")) {
    $("achievement-count").textContent = unlocked.length;
  }

  if ($("achievement-lessons")) {
    $("achievement-lessons").textContent = completedCount();
  }

  if ($("achievement-speed")) {
    $("achievement-speed").textContent = Math.round(bestWpm());
  }

  if ($("achievement-sessions")) {
    $("achievement-sessions").textContent = data.sessions.length;
  }

  const grid = $("achievement-grid");
  if (!grid) return;

  const totalPages = Math.ceil(items.length / ACHIEVEMENTS_PER_PAGE);

  achievementPage = Math.min(achievementPage, totalPages);

  const start = (achievementPage - 1) * ACHIEVEMENTS_PER_PAGE;
  const visible = items.slice(
    start,
    start + ACHIEVEMENTS_PER_PAGE
  );

  grid.innerHTML = visible.map(item => `
    <div class="achievement-card ${item.unlocked ? "unlocked" : ""}">
      <div class="achievement-icon">${item.icon}</div>
      <h3>${safeText(item.name)}</h3>
      <p>${safeText(item.description)}</p>
      <small>${item.unlocked ? "✓ UNLOCKED" : "🔒 LOCKED"}</small>
      <small>${item.xp} XP</small>
    </div>
  `).join("");

  let controls = $("achievement-pagination");

  if (!controls) {
    controls = document.createElement("div");
    controls.id = "achievement-pagination";
    grid.insertAdjacentElement("afterend", controls);
  }

  controls.innerHTML = `
    <button id="achievement-prev"
      ${achievementPage === 1 ? "disabled" : ""}>
      Previous
    </button>

    <span>Page ${achievementPage} of ${totalPages}</span>

    <button id="achievement-next"
      ${achievementPage === totalPages ? "disabled" : ""}>
      Next
    </button>
  `;

  bind("achievement-prev", "click", () => {
    achievementPage--;
    updateAchievements();
  });

  bind("achievement-next", "click", () => {
    achievementPage++;
    updateAchievements();
  });
}

/* ==========================================
   8. PLAYER PROFILE AND AVATAR
   ========================================== */

const outfitColors = {
  purple: "#7955db",
  blue: "#287bd5",
  green: "#279c70",
  red: "#d64c58",
  black: "#292936",
  gold: "#d5a32e"
};

const hairColors = {
  dark: "#29212b",
  brown: "#75452e",
  blonde: "#e5bd52",
  red: "#c94b39",
  none: "transparent"
};

function renderProfile() {
  const profile = data.profile;

  if ($("profile-username")) {
    $("profile-username").value = profile.username || "";
  }

  if ($("profile-outfit")) {
    $("profile-outfit").value = profile.outfit;
  }

  if ($("profile-hair")) {
    $("profile-hair").value = profile.hair;
  }

  if ($("profile-accessory")) {
    $("profile-accessory").value = profile.accessory;
  }

  updateAvatarPreview();

  if ($("profile-display-name")) {
    $("profile-display-name").textContent =
      profile.username || "New Player";
  }
}

function updateAvatarPreview() {
  const character = $("avatar-character");
  if (!character) return;

  const outfit = $("profile-outfit")?.value || "purple";
  const hair = $("profile-hair")?.value || "dark";
  const accessory = $("profile-accessory")?.value || "none";

  const hairElement = $("avatar-hair");
  const accessoryElement = $("avatar-accessory");
  const body = $("avatar-body");

  character.style.setProperty(
    "--outfit-color",
    outfitColors[outfit] || outfitColors.purple
  );

  if (hairElement) {
    hairElement.style.color = hairColors[hair] || hairColors.dark;
    hairElement.textContent = hair === "none" ? "" : "●";
  }

  const accessories = {
    none: "",
    glasses: "👓",
    crown: "👑",
    cap: "🧢",
    star: "⭐"
  };

  if (accessoryElement) {
    accessoryElement.textContent = accessories[accessory] || "";
  }

  if (body) {
    body.style.background =
      outfitColors[outfit] || outfitColors.purple;
  }

  character.className = "avatar-character outfit-" + outfit;

  if ($("profile-display-name")) {
    $("profile-display-name").textContent =
      $("profile-username")?.value.trim() || "New Player";
  }
}

["profile-outfit", "profile-hair", "profile-accessory",
 "profile-username"].forEach(id => {
  bind(id, "input", updateAvatarPreview);
  bind(id, "change", updateAvatarPreview);
});

bind("save-profile", "click", () => {
  const username = $("profile-username")?.value.trim() || "";

  if (!username) {
    if ($("profile-message")) {
      $("profile-message").textContent =
        "Please enter a username first.";
    }
    return;
  }

  data.profile = {
    username: username.slice(0, 20),
    outfit: $("profile-outfit")?.value || "purple",
    hair: $("profile-hair")?.value || "dark",
    accessory: $("profile-accessory")?.value || "none"
  };

  saveData();
  renderProfile();
  updateDashboard();

  if ($("profile-message")) {
    $("profile-message").textContent =
      "✓ Your profile has been saved!";
  }
});

function initializeProfile() {
  renderProfile();

  if (!data.profile.username && $("profile-message")) {
    $("profile-message").textContent =
      "Welcome! Choose a username to get started.";
  }
}

/* ==========================================
   9. PYTHON ACADEMY
   ========================================== */

const pythonLessons = [
  {
    title: "1. Printing Text",
    description: "Use print() to display a message.",
    code: 'print("Hello, world!")'
  },
  {
    title: "2. Variables",
    description: "Store information in named variables.",
    code: 'name = "Student"\nprint(name)'
  },
  {
    title: "3. Numbers",
    description: "Use Python to calculate values.",
    code: 'a = 12\nb = 8\nprint(a + b)'
  },
  {
    title: "4. Strings",
    description: "Join text together.",
    code: 'first = "Type"\nsecond = "Verse"\nprint(first + second)'
  },
  {
    title: "5. If Statements",
    description: "Make a decision with if.",
    code: 'score = 85\nif score >= 70:\n    print("Great work!")\nelse:\n    print("Keep practicing!")'
  },
  {
    title: "6. Loops",
    description: "Repeat an action with for.",
    code: 'for number in range(1, 6):\n    print(number)'
  },
  {
    title: "7. Lists",
    description: "Store multiple values in a list.",
    code: 'colors = ["blue", "purple", "green"]\nfor color in colors:\n    print(color)'
  },
  {
    title: "8. Functions",
    description: "Create reusable code.",
    code: 'def greet(name):\n    print("Hello,", name)\n\ngreet("Student")'
  },
  {
    title: "9. User Input",
    description: "Learn how input works.",
    code: 'answer = "Python"\nprint("You chose:", answer)'
  },
  {
    title: "10. Mini Project",
    description: "Combine variables and calculations.",
    code: 'name = "Coder"\npoints = 10\nprint(name, "has", points, "points!")'
  }
];

let selectedPythonLesson = -1;
let pyodideInstance = null;
let pyodideLoading = false;

function renderPythonLessons() {
  const list = $("python-lesson-list");
  if (!list) return;

  list.innerHTML = pythonLessons.map((lesson, index) => {
    const done = data.pythonLessons.includes(index);

    return `
      <button class="python-lesson" data-python-lesson="${index}">
        <strong>${safeText(lesson.title)}</strong>
        <small>${done ? "✓ Completed" : safeText(lesson.description)}</small>
      </button>
    `;
  }).join("");

  list.querySelectorAll("[data-python-lesson]").forEach(button => {
    button.addEventListener("click", () => {
      selectPythonLesson(Number(button.dataset.pythonLesson));
    });
  });
}

function selectPythonLesson(index) {
  if (!pythonLessons[index]) return;

  selectedPythonLesson = index;
  const lesson = pythonLessons[index];

  $("python-current")?.classList.remove("hidden");

  if ($("python-lesson-title")) {
    $("python-lesson-title").textContent = lesson.title;
  }

  if ($("python-lesson-description")) {
    $("python-lesson-description").textContent = lesson.description;
  }

  if ($("python-lesson-example")) {
    $("python-lesson-example").textContent = lesson.code;
  }
}

bind("load-python-lesson", "click", () => {
  if (selectedPythonLesson < 0) return;

  if ($("python-code")) {
    $("python-code").value =
      pythonLessons[selectedPythonLesson].code;
  }
});

bind("complete-python-lesson", "click", () => {
  if (selectedPythonLesson < 0) return;

  if (!data.pythonLessons.includes(selectedPythonLesson)) {
    data.pythonLessons.push(selectedPythonLesson);
  }

  saveData();
  checkAchievementUnlocks();
  renderPythonLessons();
  updateDashboard();

  if ($("python-output")) {
    $("python-output").textContent =
      "Lesson marked complete. Keep experimenting!";
  }
});

/* ==========================================
   10. PYTHON SANDBOX
   ========================================== */

function loadPyodideScript() {
  return new Promise((resolve, reject) => {
    if (window.loadPyodide) {
      resolve();
      return;
    }

    const existing = document.querySelector(
      'script[data-pyodide="true"]'
    );

    if (existing) {
      existing.addEventListener("load", resolve, { once: true });
      existing.addEventListener("error", reject, { once: true });
      return;
    }

    const script = document.createElement("script");

    script.src =
      "https://cdn.jsdelivr.net/pyodide/v0.29.3/full/pyodide.js";

    script.dataset.pyodide = "true";

    script.onload = resolve;

    script.onerror = () => {
      reject(new Error(
        "Could not load Python. Check your internet connection."
      ));
    };

    document.head.appendChild(script);
  });
}

async function ensurePython() {
  if (pyodideInstance) return pyodideInstance;

  if (pyodideLoading) {
    while (pyodideLoading) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    if (pyodideInstance) return pyodideInstance;
  }

  pyodideLoading = true;

  if ($("python-status")) {
    $("python-status").textContent = "LOADING...";
  }

  try {
    await loadPyodideScript();

    pyodideInstance = await window.loadPyodide();

    if ($("python-status")) {
      $("python-status").textContent = "PYTHON READY";
    }

    return pyodideInstance;

  } catch (error) {
    if ($("python-status")) {
      $("python-status").textContent = "LOAD FAILED";
    }

    throw error;

  } finally {
    pyodideLoading = false;
  }
}

bind("run-python", "click", async () => {
  const button = $("run-python");
  if (!button || !$("python-code")) return;

  button.disabled = true;

  if ($("python-output")) {
    $("python-output").textContent = "Starting Python...";
  }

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

    data.pythonRuns = (data.pythonRuns || 0) + 1;
    saveData();
    checkAchievementUnlocks();
    updateDashboard();

    if ($("python-output")) {
      $("python-output").textContent =
        output || "Program finished without printed output.";
    }

  } catch (error) {
    if ($("python-output")) {
      $("python-output").textContent =
        "Python error: " + error.message;
    }

  } finally {
    button.disabled = false;
  }
});

bind("clear-python", "click", () => {
  if ($("python-code")) $("python-code").value = "";

  if ($("python-output")) {
    $("python-output").textContent = "Output cleared.";
  }
});

/* ==========================================
   11. STARTUP ANIMATION
   ========================================== */

function startApp() {
  const bar = $("loading-bar");
  const status = $("startup-status");

  if (!bar || !status) {
    $("app")?.classList.add("ready");
    return;
  }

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
        $("startup")?.classList.add("finished");
        $("app")?.classList.add("ready");
      }, 350);
    }
  }, 350);
}

/* ==========================================
   12. APPLICATION INITIALIZATION
   ========================================== */

function initializeApp() {
  updateDashboard();
  updateDiagnostics();
  updateAchievements();

  renderLessons();
  renderPythonLessons();

  initializeProfile();
  preparePractice();

  checkAchievementUnlocks();

  startApp();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeApp, {
    once: true
  });
} else {
  initializeApp();
}

