const slideIds = ["board", "free", "scoreboard", "quiz", "poster"];
const rotationMs = 24000;
let activeIndex = 0;
let rotate = true;
let timer;
let liveTimer;
let dataTimer;
let fullSchedule = [];
let freeMatches = [];
let quizAnswers = {};

const quizQuestions = [
  {
    question: "Who has scored the most goals in men's FIFA World Cup history?",
    options: ["Miroslav Klose", "Ronaldo Nazario", "Lionel Messi", "Gerd Muller"],
    answer: "Miroslav Klose",
    note: "Klose scored 16 World Cup goals for Germany."
  },
  {
    question: "Which country has won the men's World Cup the most times?",
    options: ["Brazil", "Germany", "Italy", "Argentina"],
    answer: "Brazil",
    note: "Brazil have five men's World Cup titles."
  },
  {
    question: "Who won the 2022 men's World Cup?",
    options: ["Argentina", "France", "Croatia", "Morocco"],
    answer: "Argentina",
    note: "Argentina beat France in the 2022 final."
  },
  {
    question: "Which country hosted the first men's World Cup in 1930?",
    options: ["Uruguay", "Brazil", "Italy", "France"],
    answer: "Uruguay",
    note: "Uruguay hosted and won the first tournament."
  },
  {
    question: "Who won the Golden Ball at the 2022 men's World Cup?",
    options: ["Lionel Messi", "Kylian Mbappe", "Luka Modric", "Antoine Griezmann"],
    answer: "Lionel Messi",
    note: "Messi was named the tournament's best player."
  },
  {
    question: "Which country won the men's World Cup in 2018?",
    options: ["France", "Croatia", "Belgium", "Germany"],
    answer: "France",
    note: "France defeated Croatia in the 2018 final."
  },
  {
    question: "What is the current men's World Cup trophy called?",
    options: ["FIFA World Cup Trophy", "Jules Rimet Trophy", "Golden Globe", "Champions Cup"],
    answer: "FIFA World Cup Trophy",
    note: "The Jules Rimet Trophy was used before the current trophy."
  },
  {
    question: "Which country has played in every men's World Cup through 2022?",
    options: ["Brazil", "Germany", "Argentina", "England"],
    answer: "Brazil",
    note: "Brazil are the only nation to appear in every men's World Cup through 2022."
  },
  {
    question: "Who scored a hat-trick in the 2022 men's World Cup final?",
    options: ["Kylian Mbappe", "Lionel Messi", "Julian Alvarez", "Olivier Giroud"],
    answer: "Kylian Mbappe",
    note: "Mbappe scored three goals for France in the final."
  },
  {
    question: "Which country won the men's World Cup in 2010?",
    options: ["Spain", "Netherlands", "Germany", "Italy"],
    answer: "Spain",
    note: "Spain beat the Netherlands 1-0 after extra time."
  }
];

const dateFormat = new Intl.DateTimeFormat("en-SG", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "Asia/Singapore",
});

const clockFormat = new Intl.DateTimeFormat("en-SG", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  timeZone: "Asia/Singapore",
});

function sgtDate(date, time) {
  return new Date(`${date}T${time}:00+08:00`);
}

function byStart(a, b) {
  return a.startsAt - b.startsAt;
}

function normalizeFixture(value) {
  return value
    .toLowerCase()
    .replaceAll("south korea", "korea")
    .replaceAll("korea republic", "korea")
    .replaceAll("czech republic", "czech")
    .replaceAll("czechia", "czech")
    .replaceAll("republic", "")
    .replaceAll("bosnia and herzegovina", "bosnia-herzegovina")
    .replaceAll("bosnia & herzegovina", "bosnia-herzegovina")
    .replaceAll("cote d'ivoire", "ivory coast")
    .replaceAll("dr congo", "congo dr")
    .replaceAll("cabo verde", "cape verde")
    .replace(/\bv\b/g, "vs")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function isFreeMatch(match) {
  const normalized = normalizeFixture(match.fixture ?? match.match);
  const startTime = match.startsAt?.getTime();
  return freeMatches.some((freeMatch) => (
    normalizeFixture(freeMatch.match) === normalized ||
    (startTime && freeMatch.startsAt.getTime() === startTime)
  ));
}

function getUpcoming(items, now = new Date()) {
  return items.filter((item) => item.startsAt > now).sort(byStart);
}

function formatDuration(ms) {
  if (ms <= 0) return "00:00:00";
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const time = [hours, minutes, seconds].map((value) => String(value).padStart(2, "0")).join(":");
  return days > 0 ? `${days}d ${time}` : time;
}

function getMatchState(now = new Date()) {
  const matchWindowMs = 2 * 60 * 60 * 1000;
  const live = fullSchedule.find((match) => now >= match.startsAt && now < new Date(match.startsAt.getTime() + matchWindowMs));
  const upcoming = getUpcoming(fullSchedule, now);
  const next = upcoming[0] ?? null;
  const last = fullSchedule.filter((match) => match.startsAt <= now).sort(byStart).at(-1) ?? null;
  return { live, next, last };
}

function showSlide(id) {
  activeIndex = slideIds.indexOf(id);
  if (activeIndex < 0) activeIndex = 0;

  document.querySelectorAll(".slide").forEach((slide) => {
    slide.classList.toggle("active", slide.dataset.slide === slideIds[activeIndex]);
  });

  document.querySelectorAll("[data-slide-link]").forEach((button) => {
    button.classList.toggle("active", button.dataset.slideLink === slideIds[activeIndex]);
  });
}

function startRotation() {
  clearInterval(timer);
  if (!rotate) return;
  timer = setInterval(() => {
    activeIndex = (activeIndex + 1) % slideIds.length;
    showSlide(slideIds[activeIndex]);
  }, rotationMs);
}

function renderClock() {
  document.getElementById("clock").textContent = `${clockFormat.format(new Date())} SGT`;
}

function renderNextMatch() {
  const upcoming = getUpcoming(fullSchedule);
  const next = upcoming[0] ?? fullSchedule.at(-1);
  const free = next ? isFreeMatch(next) : false;
  document.getElementById("nextMatch").innerHTML = next
    ? `<small>Next match${free ? " | free-to-air" : ""}</small>
       <strong>${next.fixture}</strong>
       <span>${dateFormat.format(next.startsAt)} at ${next.singaporeTime} SGT | ${next.stage} | ${next.city}</span>`
    : "<small>Schedule complete</small><strong>The tournament has wrapped.</strong>";
}

function renderLiveScoreboard() {
  const container = document.getElementById("liveScoreboard");
  if (!container) return;

  const now = new Date();
  const { live, next, last } = getMatchState(now);
  const focus = live ?? next ?? last;
  if (!focus) {
    container.innerHTML = "<small>Loading</small><strong>Schedule is loading...</strong>";
    return;
  }

  const free = isFreeMatch(focus);
  const status = live ? "Live window" : next ? "Next kickoff" : "Tournament complete";
  const countdown = live
    ? `Started ${formatDuration(now - live.startsAt)} ago`
    : next
      ? `Kickoff in ${formatDuration(next.startsAt - now)}`
      : "Final whistle";

  container.innerHTML = `
    <div class="scoreboard-status">
      <span>${status}</span>
      <strong>${clockFormat.format(now)} SGT</strong>
    </div>
    <div class="scoreline">
      <span>${focus.fixture.split(" v ")[0] ?? focus.fixture}</span>
      <b>${live ? "LIVE" : "--"}</b>
      <span>${focus.fixture.split(" v ")[1] ?? ""}</span>
    </div>
    <div class="countdown">${countdown}</div>
    <p>${dateFormat.format(focus.startsAt)} at ${focus.singaporeTime} SGT | ${focus.stage} | ${focus.city}</p>
    ${free ? '<em>Free on Channel 5 + mewatch</em>' : ""}
    <small class="score-note">Actual live scores need a match-data API. This board updates live clock, countdown, and fixture status from the schedule.</small>`;
}

function renderFreeHighlights() {
  const upcomingFree = getUpcoming(freeMatches).slice(0, 8);
  const list = upcomingFree.length ? upcomingFree : freeMatches.slice(-8);
  document.getElementById("freeHighlights").innerHTML = list
    .map((match) => `
      <div class="highlight-item">
        <span>${dateFormat.format(match.startsAt)} | ${match.displayTime} SGT | ${match.group}</span>
        <strong>${match.match}</strong>
      </div>`)
    .join("");
}

function renderUpcomingMini() {
  const upcoming = getUpcoming(fullSchedule).slice(0, 6);
  document.getElementById("upcomingMini").innerHTML = upcoming
    .map((match) => `
      <div class="mini-item">
        <span>${dateFormat.format(match.startsAt)} | ${match.singaporeTime} SGT${isFreeMatch(match) ? " | Free" : ""}</span>
        <strong>${match.fixture}</strong>
      </div>`)
    .join("");
}

function renderScoreboardList() {
  const list = document.getElementById("scoreboardList");
  if (!list) return;

  const upcoming = getUpcoming(fullSchedule).slice(0, 6);
  list.innerHTML = upcoming
    .map((match) => `
      <article class="scoreboard-row">
        <span>${dateFormat.format(match.startsAt)} | ${match.singaporeTime} SGT</span>
        <strong>${match.fixture}</strong>
        <small>${match.stage} | ${match.city}${isFreeMatch(match) ? " | Free-to-air" : ""}</small>
      </article>`)
    .join("");
}

function renderFreeTable() {
  const now = new Date();
  const nextFree = getUpcoming(freeMatches, now)[0];
  document.getElementById("freeTable").innerHTML = freeMatches
    .map((match) => {
      const isNext = nextFree && match.startsAt.getTime() === nextFree.startsAt.getTime();
      return `<tr class="${isNext ? "next-free" : ""}">
        <td>${dateFormat.format(match.startsAt)}</td>
        <td>${match.displayTime}</td>
        <td>${match.group}</td>
        <td>${match.match}</td>
      </tr>`;
    })
    .join("");
}

function renderQuiz() {
  const grid = document.getElementById("quizGrid");
  if (!grid) return;

  grid.innerHTML = quizQuestions
    .map((item, index) => {
      const selected = quizAnswers[index];
      return `
        <article class="quiz-card">
          <span class="quiz-number">Question ${index + 1}</span>
          <h3>${item.question}</h3>
          <div class="quiz-options">
            ${item.options.map((option) => {
              const state = selected
                ? option === item.answer
                  ? "correct"
                  : option === selected
                    ? "wrong"
                    : "locked"
                : "";
              return `<button class="quiz-option ${state}" type="button" data-question="${index}" data-answer="${option}">${option}</button>`;
            }).join("")}
          </div>
          ${selected ? `<p class="quiz-note">${item.note}</p>` : ""}
        </article>`;
    })
    .join("");

  document.querySelectorAll(".quiz-option").forEach((button) => {
    button.addEventListener("click", () => {
      const questionIndex = Number(button.dataset.question);
      if (quizAnswers[questionIndex]) return;
      quizAnswers[questionIndex] = button.dataset.answer;
      saveQuizAnswers();
      renderQuiz();
      renderQuizScore();
    });
  });
  renderQuizScore();
}

function renderQuizScore() {
  const answered = Object.keys(quizAnswers).length;
  const correct = Object.entries(quizAnswers).filter(([index, answer]) => quizQuestions[Number(index)].answer === answer).length;
  const score = document.getElementById("quizScore");
  const progress = document.getElementById("quizProgress");
  if (score) score.textContent = `${correct} / ${quizQuestions.length}`;
  if (progress) progress.textContent = `${answered} answered`;
}

function saveQuizAnswers() {
  try {
    localStorage.setItem("worldCupQuizAnswers", JSON.stringify(quizAnswers));
  } catch {
    // The quiz still works for the current page view if storage is unavailable.
  }
}

function loadQuizAnswers() {
  try {
    quizAnswers = JSON.parse(localStorage.getItem("worldCupQuizAnswers") ?? "{}") ?? {};
  } catch {
    quizAnswers = {};
  }
}

function hydrateData(scheduleData, freeData) {
  fullSchedule = scheduleData
    .map((match) => ({
      ...match,
      startsAt: sgtDate(match.singaporeDate, match.singaporeTime),
    }))
    .sort(byStart);

  freeMatches = freeData
    .map((match) => ({
      ...match,
      startsAt: sgtDate(match.date, match.time),
    }))
    .sort(byStart);
}

async function loadData() {
  if (window.WORLD_CUP_TV_DATA) {
    return window.WORLD_CUP_TV_DATA;
  }

  const [scheduleResponse, freeResponse] = await Promise.all([
    fetch("./world-cup-2026-sgt-schedule.json"),
    fetch("./data/free-matches.json"),
  ]);
  return {
    schedule: await scheduleResponse.json(),
    freeMatches: await freeResponse.json(),
  };
}

async function init() {
  const data = await loadData();
  hydrateData(data.schedule, data.freeMatches);

  renderClock();
  renderNextMatch();
  renderLiveScoreboard();
  renderFreeHighlights();
  renderUpcomingMini();
  renderScoreboardList();
  renderFreeTable();
  loadQuizAnswers();
  renderQuiz();

  liveTimer = setInterval(() => {
    renderClock();
    renderNextMatch();
    renderLiveScoreboard();
  }, 1000);

  dataTimer = setInterval(() => {
    renderFreeHighlights();
    renderUpcomingMini();
    renderScoreboardList();
    renderFreeTable();
  }, 60_000);

  document.querySelectorAll("[data-slide-link]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      showSlide(button.dataset.slideLink);
      startRotation();
    });
  });

  document.getElementById("rotateToggle").addEventListener("click", () => {
    rotate = !rotate;
    document.getElementById("rotateToggle").textContent = rotate ? "Pause" : "Resume";
    startRotation();
  });

  document.getElementById("fullscreenButton").addEventListener("click", async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  });

  document.getElementById("resetQuiz").addEventListener("click", () => {
    quizAnswers = {};
    saveQuizAnswers();
    renderQuiz();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight") showSlide(slideIds[(activeIndex + 1) % slideIds.length]);
    if (event.key === "ArrowLeft") showSlide(slideIds[(activeIndex + slideIds.length - 1) % slideIds.length]);
    if (event.key.toLowerCase() === "f") document.getElementById("fullscreenButton").click();
  });

  const params = new URLSearchParams(window.location.search);
  const requestedSlide = params.get("slide") === "upcoming" ? "scoreboard" : params.get("slide");
  if (requestedSlide && slideIds.includes(requestedSlide)) showSlide(requestedSlide);
  if (params.get("autorotate") === "0") {
    rotate = false;
    document.getElementById("rotateToggle").textContent = "Resume";
  }
  startRotation();
}

init().catch((error) => {
  document.body.innerHTML = `<pre style="padding:24px;color:white">${error.stack}</pre>`;
});
