const ROUND_TIME = 30;

const wordBank = [
    { word: "GRAMMAR", category: "Pendidikan Bahasa Inggris", clue: "Aturan tata bahasa dalam menyusun kalimat bahasa Inggris." },
    { word: "SPEAKING", category: "Pendidikan Bahasa Inggris", clue: "Keterampilan berbicara dan berkomunikasi secara lisan." },
    { word: "SYNONYM", category: "Kosakata Inggris", clue: "Kata yang memiliki makna sama atau mirip dengan kata lain." },
    { word: "FLUENT", category: "Kosakata Inggris", clue: "Mampu berbicara atau menulis bahasa asing dengan lancar." },
    { word: "BROWSER", category: "Basic Coding", clue: "Aplikasi seperti Chrome atau Edge untuk membuka halaman web." },
    { word: "CODING", category: "Basic Coding", clue: "Proses menulis instruksi program menggunakan bahasa pemrograman." },
    { word: "SCRIPT", category: "Basic Coding", clue: "Kumpulan kode program yang membuat halaman web menjadi interaktif." },
    { word: "SYNTAX", category: "Basic Coding", clue: "Aturan penulisan kode agar bisa dibaca dengan benar oleh komputer." },
    { word: "SKRIPSI", category: "Dunia Kuliah", clue: "Karya tulis ilmiah wajib sebagai syarat kelulusan sarjana." },
    { word: "DISKUSI", category: "Tugas Kelompok", clue: "Bertukar pikiran bersama anggota tim untuk menyelesaikan masalah." },
    { word: "KREATIF", category: "Umum", clue: "Memiliki daya cipta dan ide-ide baru yang segar." },
    { word: "FOKUS", category: "Umum", clue: "Memusatkan perhatian penuh pada satu target yang dikerjakan." }
];

const startScreen = document.getElementById('startScreen');
const playScreen = document.getElementById('playScreen');
const gameOverScreen = document.getElementById('gameOverScreen');

const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');
const clearBtn = document.getElementById('clearBtn');
const hintBtn = document.getElementById('hintBtn');
const skipBtn = document.getElementById('skipBtn');
const soundToggle = document.getElementById('soundToggle');

const highScoreEl = document.getElementById('highScore');
const livesDisplay = document.getElementById('livesDisplay');
const streakDisplay = document.getElementById('streakDisplay');
const scoreDisplay = document.getElementById('scoreDisplay');
const timerText = document.getElementById('timerText');
const timerBar = document.getElementById('timerBar');
const categoryBadge = document.getElementById('categoryBadge');
const clueText = document.getElementById('clueText');
const answerSlots = document.getElementById('answerSlots');
const letterPool = document.getElementById('letterPool');
const feedbackMsg = document.getElementById('feedbackMsg');

const finalScoreEl = document.getElementById('finalScore');
const wordsSolvedEl = document.getElementById('wordsSolved');
const finalHighScoreEl = document.getElementById('finalHighScore');

let soundEnabled = true;
let audioCtx = null;

function playTone(freq, duration = 0.12, type = 'sine') {
    if (!soundEnabled) return;
    try {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
    } catch (e) {
        // Abaikan jika browser memblokir audio
    }
}

soundToggle.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundToggle.textContent = soundEnabled ? '🔊' : '🔇';
});

let highScore = Number(localStorage.getItem('wordRushHighScore')) || 0;
highScoreEl.textContent = highScore;

let score = 0;
let lives = 3;
let streak = 0;
let wordsSolved = 0;
let currentItem = null;
let selectedLetters = [];
let shuffledPool = [];
let timerInterval = null;
let timeLeft = ROUND_TIME;
let usedIndices = [];

function showScreen(screen) {
    [startScreen, playScreen, gameOverScreen].forEach(s => s.classList.remove('active'));
    screen.classList.add('active');
}

function updateHUD() {
    livesDisplay.textContent = '💗'.repeat(Math.max(0, lives)) + '🤍'.repeat(Math.max(0, 3 - lives));
    streakDisplay.textContent = `✨ ${streak}x`;
    scoreDisplay.textContent = score;
    highScoreEl.textContent = highScore;
}

function pickNextWord() {
    if (usedIndices.length === wordBank.length) {
        usedIndices = [];
    }
    let idx;
    do {
        idx = Math.floor(Math.random() * wordBank.length);
    } while (usedIndices.includes(idx));
    usedIndices.push(idx);

    currentItem = wordBank[idx];
    selectedLetters = Array(currentItem.word.length).fill(null);

    const letters = currentItem.word.split('').map((char, i) => ({ char, id: i, used: false }));
    for (let i = letters.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [letters[i], letters[j]] = [letters[j], letters[i]];
    }
    shuffledPool = letters;

    categoryBadge.textContent = currentItem.category;
    clueText.textContent = currentItem.clue;
    feedbackMsg.textContent = '';

    renderBoard();
    startTimer();
}

function renderBoard(status = '') {
    answerSlots.innerHTML = '';
    selectedLetters.forEach((slotObj, slotIndex) => {
        const tile = document.createElement('div');
        tile.className = 'slot-tile';
        if (slotObj) {
            tile.textContent = slotObj.char;
            tile.classList.add('filled');
        }
        if (status) {
            tile.classList.add(status);
        }
        tile.title = 'Klik untuk mengembalikan huruf';
        tile.addEventListener('click', () => {
            if (!slotObj || status) return;
            playTone(440, 0.08, 'triangle');
            const poolItem = shuffledPool.find(item => item.id === slotObj.id);
            if (poolItem) poolItem.used = false;
            selectedLetters[slotIndex] = null;
            renderBoard();
        });
        answerSlots.appendChild(tile);
    });

    letterPool.innerHTML = '';
    shuffledPool.forEach(item => {
        const btn = document.createElement('button');
        btn.className = 'letter-btn';
        btn.textContent = item.char;
        btn.disabled = item.used || status !== '';
        btn.addEventListener('click', () => {
            const emptyIndex = selectedLetters.indexOf(null);
            if (emptyIndex === -1) return;
            playTone(580, 0.08, 'sine');
            item.used = true;
            selectedLetters[emptyIndex] = { char: item.char, id: item.id };
            renderBoard();
            checkAnswer();
        });
        letterPool.appendChild(btn);
    });
}

function checkAnswer() {
    if (selectedLetters.includes(null)) return;

    const guess = selectedLetters.map(item => item.char).join('');
    if (guess === currentItem.word) {
        clearInterval(timerInterval);
        playTone(784, 0.18, 'triangle');
        streak++;
        wordsSolved++;
        const timeBonus = timeLeft * 3;
        const streakBonus = streak * 10;
        const gained = 50 + timeBonus + streakBonus;
        score += gained;

        if (score > highScore) {
            highScore = score;
            localStorage.setItem('wordRushHighScore', highScore);
        }

        updateHUD();
        renderBoard('correct');
        feedbackMsg.style.color = '#059669';
        feedbackMsg.textContent = `🎉 Benar! +${gained} poin (Bonus waktu & kombo!)`;

        setTimeout(() => {
            pickNextWord();
        }, 1000);
    } else {
        playTone(220, 0.22, 'sawtooth');
        streak = 0;
        lives--;
        updateHUD();
        renderBoard('wrong');
        feedbackMsg.style.color = '#e11d48';
        feedbackMsg.textContent = '❌ Kurang tepat! Nyawa berkurang 1.';

        setTimeout(() => {
            if (lives <= 0) {
                endGame();
            } else {
                resetCurrentLetters();
            }
        }, 750);
    }
}

function resetCurrentLetters() {
    selectedLetters = Array(currentItem.word.length).fill(null);
    shuffledPool.forEach(item => item.used = false);
    feedbackMsg.textContent = '';
    renderBoard();
}

function startTimer() {
    clearInterval(timerInterval);
    timeLeft = ROUND_TIME;
    updateTimerUI();

    timerInterval = setInterval(() => {
        timeLeft--;
        updateTimerUI();

        if (timeLeft <= 0) {
            clearInterval(timerInterval);
            playTone(200, 0.25, 'sawtooth');
            streak = 0;
            lives--;
            updateHUD();
            feedbackMsg.style.color = '#db2777';
            feedbackMsg.textContent = `⏰ Waktu habis! Jawabannya: ${currentItem.word}`;

            setTimeout(() => {
                if (lives <= 0) {
                    endGame();
                } else {
                    pickNextWord();
                }
            }, 1200);
        }
    }, 1000);
}

function updateTimerUI() {
    timerText.textContent = `${timeLeft} dtk`;
    const percent = (timeLeft / ROUND_TIME) * 100;
    timerBar.style.width = `${percent}%`;
    if (timeLeft <= 8) {
        timerBar.classList.add('danger');
    } else {
        timerBar.classList.remove('danger');
    }
}

function endGame() {
    clearInterval(timerInterval);
    finalScoreEl.textContent = score;
    wordsSolvedEl.textContent = wordsSolved;
    finalHighScoreEl.textContent = highScore;
    showScreen(gameOverScreen);
}

startBtn.addEventListener('click', () => {
    playTone(660, 0.14, 'triangle');
    score = 0;
    lives = 3;
    streak = 0;
    wordsSolved = 0;
    usedIndices = [];
    updateHUD();
    showScreen(playScreen);
    pickNextWord();
});

restartBtn.addEventListener('click', () => {
    playTone(660, 0.14, 'triangle');
    score = 0;
    lives = 3;
    streak = 0;
    wordsSolved = 0;
    usedIndices = [];
    updateHUD();
    showScreen(playScreen);
    pickNextWord();
});

clearBtn.addEventListener('click', resetCurrentLetters);

hintBtn.addEventListener('click', () => {
    if (score < 15) {
        feedbackMsg.style.color = '#b45309';
        feedbackMsg.textContent = '⚠️ Butuh minimal 15 poin untuk memakai bantuan!';
        return;
    }
    const emptyIdx = selectedLetters.indexOf(null);
    if (emptyIdx === -1) return;

    const neededChar = currentItem.word[emptyIdx];
    const poolItem = shuffledPool.find(item => !item.used && item.char === neededChar);
    if (!poolItem) return;

    playTone(700, 0.1, 'sine');
    score -= 15;
    updateHUD();
    poolItem.used = true;
    selectedLetters[emptyIdx] = { char: poolItem.char, id: poolItem.id };
    renderBoard();
    checkAnswer();
});

skipBtn.addEventListener('click', () => {
    clearInterval(timerInterval);
    streak = 0;
    lives--;
    updateHUD();
    if (lives <= 0) {
        endGame();
    } else {
        pickNextWord();
    }
});