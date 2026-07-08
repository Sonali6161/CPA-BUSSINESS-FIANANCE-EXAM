// =========================================================================
// Advanced App Engine - One Question At A Time Slideshow Mode
// =========================================================================

let selectedModuleKey = '';
let runningQuestionsList = [];
let currentQuestionIndex = 0; // Tracks the single active question on screen

document.addEventListener('DOMContentLoaded', () => {
    initThemeControl();
    renderSidebarMenu();
    refreshScoreboardPanel();

    // Attach Event Handlers
    document.getElementById('submit-exam-action').addEventListener('click', processExamSubmission);
    document.getElementById('abort-exam-action').addEventListener('click', exitExamEnvironment);
    
    // Instant return hook for the inline exit button
    document.getElementById('quick-exit-quiz-btn').addEventListener('click', () => {
        if (confirm("Are you sure you want to exit? Your current progress on this run will be lost.")) {
            exitExamEnvironment();
        }
    });

    document.getElementById('close-results-action').addEventListener('click', () => {
        refreshScoreboardPanel();
        navigateToView('dashboard-view');
    });
    document.getElementById('reset-history-action').addEventListener('click', clearEntireHistory);
});

// Theme Management Engine
function initThemeControl() {
    const themeToggleBtn = document.getElementById('theme-toggle-btn');
    const savedTheme = localStorage.getItem('cpa_portal_theme') || 'light-theme';
    
    document.body.className = savedTheme;
    themeToggleBtn.textContent = savedTheme === 'dark-theme' ? '☀️ Light Mode' : '🌙 Dark Mode';

    themeToggleBtn.addEventListener('click', () => {
        if (document.body.classList.contains('light-theme')) {
            document.body.className = 'dark-theme';
            themeToggleBtn.textContent = '☀️ Light Mode';
            localStorage.setItem('cpa_portal_theme', 'dark-theme');
        } else {
            document.body.className = 'light-theme';
            themeToggleBtn.textContent = '🌙 Dark Mode';
            localStorage.setItem('cpa_portal_theme', 'light-theme');
        }
    });
}

function renderSidebarMenu() {
    const listContainer = document.getElementById('module-menu-list');
    listContainer.innerHTML = '';
    Object.keys(examData).forEach(key => {
        const item = document.createElement('li');
        item.id = `sidebar-link-${key}`;
        item.textContent = examData[key].title;
        item.addEventListener('click', () => initQuizEnvironment(key));
        listContainer.appendChild(item);
    });
}

function navigateToView(viewElementId) {
    document.querySelectorAll('.view').forEach(panel => panel.classList.remove('active'));
    document.getElementById(viewElementId).classList.add('active');
    window.scrollTo(0, 0);
}

function exitExamEnvironment() {
    document.querySelectorAll('#module-menu-list li').forEach(el => el.classList.remove('active-module'));
    navigateToView('dashboard-view');
}

function shuffleArray(array) {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

// Sets up a freshly shuffled exam run and zeroes out the item tracker index
function initQuizEnvironment(moduleKey) {
    selectedModuleKey = moduleKey;
    const originalQuestions = examData[moduleKey].questions;

    if (!originalQuestions || originalQuestions.length === 0) {
        alert("This module section currently does not have questions uploaded.");
        return;
    }

    currentQuestionIndex = 0; // Start at first question

    const shuffledQuestionsDeck = shuffleArray(originalQuestions);
    runningQuestionsList = shuffledQuestionsDeck.map(item => {
        const optionsWithTracking = item.o.map((optionString, index) => ({
            text: optionString,
            isCorrect: index === item.a
        }));
        const randomizedOptions = shuffleArray(optionsWithTracking);
        const newCorrectIdx = randomizedOptions.findIndex(opt => opt.isCorrect);

        return {
            q: item.q,
            o: randomizedOptions.map(opt => opt.text),
            a: newCorrectIdx,
            e: item.e,
            userSelection: null // Cache answer choices inline safely
        };
    });

    document.querySelectorAll('#module-menu-list li').forEach(el => el.classList.remove('active-module'));
    const targetedLink = document.getElementById(`sidebar-link-${moduleKey}`);
    if (targetedLink) targetedLink.classList.add('active-module');

    document.getElementById('quiz-module-headline').textContent = examData[moduleKey].title;

    // Show or hide the bottom submit block dynamically based on length
    adjustActionDockVisibility();

    // Render the very first isolated question view
    displaySingleActiveQuestionCard();
    navigateToView('quiz-view');
}

// Injects exactly ONE card at a time into the DOM workspace interface
function displaySingleActiveQuestionCard() {
    const container = document.getElementById('questions-injection-container');
    container.innerHTML = '';

    const totalQuestions = runningQuestionsList.length;
    document.getElementById('live-running-counter').textContent = `Question ${currentQuestionIndex + 1} of ${totalQuestions}`;

    const questionItem = runningQuestionsList[currentQuestionIndex];

    const card = document.createElement('div');
    card.className = 'question-card';

    // Inline Hint Peek trigger
    const peekBtn = document.createElement('button');
    peekBtn.className = 'reveal-inline-btn';
    peekBtn.textContent = 'Hint';
    peekBtn.type = 'button';
    peekBtn.addEventListener('click', () => {
        let inlinePanel = card.querySelector('.explanation-panel');
        if (inlinePanel) { inlinePanel.remove(); } else {
            inlinePanel = document.createElement('div');
            inlinePanel.className = 'explanation-panel';
            inlinePanel.innerHTML = `<strong>Correct Answer Hints: ${String.fromCharCode(65 + questionItem.a)}</strong><br>${questionItem.e}`;
            card.appendChild(inlinePanel);
        }
    });
    card.appendChild(peekBtn);

    const txtBlock = document.createElement('div');
    txtBlock.className = 'question-text';
    txtBlock.textContent = `Q: ${questionItem.q}`;
    card.appendChild(txtBlock);

    // Build Choice Options
    questionItem.o.forEach((optionString, oIdx) => {
        const wrapperLabel = document.createElement('label');
        wrapperLabel.className = 'option-wrapper';
        
        // If question was already answered on a revisit, block edits but show status
        if (questionItem.userSelection !== null) {
            if (oIdx === questionItem.a) wrapperLabel.classList.add('correct-card');
            if (questionItem.userSelection === oIdx && oIdx !== questionItem.a) wrapperLabel.classList.add('incorrect-card');
        }

        const radioInput = document.createElement('input');
        radioInput.type = 'radio';
        radioInput.name = `exam-q-active`;
        radioInput.value = oIdx;
        if (questionItem.userSelection === oIdx) radioInput.checked = true;
        if (questionItem.userSelection !== null) radioInput.disabled = true;

        // Auto-advance loop tracking context
        radioInput.addEventListener('change', (e) => {
            const selectedVal = parseInt(e.target.value);
            runningQuestionsList[currentQuestionIndex].userSelection = selectedVal;
            
            // Re-render card instantly to lock choice fields and overlay immediate red/green color feedback
            displaySingleActiveQuestionCard();
        });

        wrapperLabel.appendChild(radioInput);
        wrapperLabel.append(` ${String.fromCharCode(65 + oIdx)}) ${optionString}`);
        card.appendChild(wrapperLabel);
    });

    // Append Explanations Panel + Bottom Controls inline once an item is tapped
    if (questionItem.userSelection !== null) {
        const bottomExpBlock = document.createElement('div');
        bottomExpBlock.className = 'explanation-panel';
        bottomExpBlock.style.marginTop = '1.5rem';
        bottomExpBlock.innerHTML = `<strong>Answer Key: ${String.fromCharCode(65 + questionItem.a)}</strong><br>${questionItem.e}`;
        card.appendChild(bottomExpBlock);

        // Append explicit Next or Back routing links beneath explanations panel cards
        const navContainer = document.createElement('div');
        navContainer.style.display = 'flex';
        navContainer.style.gap = '10px';
        navContainer.style.marginTop = '1rem';

        if (currentQuestionIndex > 0) {
            const backBtn = document.createElement('button');
            backBtn.className = 'action-btn btn-secondary btn-sm';
            backBtn.textContent = '⬅️ Previous';
            backBtn.onclick = () => { currentQuestionIndex--; displaySingleActiveQuestionCard(); adjustActionDockVisibility(); };
            navContainer.appendChild(backBtn);
        }

        if (currentQuestionIndex < totalQuestions - 1) {
            const nextBtn = document.createElement('button');
            nextBtn.className = 'action-btn btn-primary btn-sm';
            nextBtn.textContent = 'Next Question ➡️';
            nextBtn.onclick = () => { currentQuestionIndex++; displaySingleActiveQuestionCard(); adjustActionDockVisibility(); };
            navContainer.appendChild(nextBtn);
        }

        card.appendChild(navContainer);
    }

    container.appendChild(card);
}

// Evaluates whether to show the "Submit Paper" button dock based on progress state
function adjustActionDockVisibility() {
    const submitBtn = document.getElementById('submit-exam-action');
    const isLastItem = currentQuestionIndex === (runningQuestionsList.length - 1);
    
    // Always keep it accessible so users can submit half-finished runs if desired,
    // but change color styling to catch attention on the final card slide
    if (isLastItem) {
        submitBtn.textContent = "Finish & Submit Exam Paper 🎯";
        submitBtn.style.animation = "pulse 2s infinite";
    } else {
        submitBtn.textContent = "Submit Exam Paper";
        submitBtn.style.animation = "none";
    }
}

function processExamSubmission() {
    let aggregateScore = 0;
    const totalQuestionsCount = runningQuestionsList.length;
    const reviewAuditTrackContainer = document.getElementById('detailed-audit-review-cards');
    reviewAuditTrackContainer.innerHTML = '<h3 style="margin: 1.5rem 0 1rem 0;">Post-Audit Sheet Review:</h3>';

    runningQuestionsList.forEach((qItem, qIdx) => {
        const parsedUserSelection = qItem.userSelection;
        const summaryCard = document.createElement('div');
        summaryCard.className = 'question-card ';

        if (parsedUserSelection === qItem.a) {
            aggregateScore++;
            summaryCard.className += 'correct-card';
        } else {
            summaryCard.className += 'incorrect-card';
        }

        summaryCard.innerHTML += `<div class="question-text">Question ${qIdx + 1}: ${qItem.q}</div>`;
        summaryCard.innerHTML += `<p><strong>Selected:</strong> ${parsedUserSelection !== null ? String.fromCharCode(65 + parsedUserSelection) + ') ' + qItem.o[parsedUserSelection] : '<span style="color:var(--danger-color); font-weight:bold;">Skipped/Unanswered</span>'}</p>`;
        summaryCard.innerHTML += `<p><strong>Correct Answer:</strong> ${String.fromCharCode(65 + qItem.a)}) ${qItem.o[qItem.a]}</p>`;
        summaryCard.innerHTML += `<div class="explanation-panel"><strong>Explanation:</strong> ${qItem.e}</div>`;
        reviewAuditTrackContainer.appendChild(summaryCard);
    });

    // Save logs to LocalStorage
    commitScoreToHistoryLogs(examData[selectedModuleKey].title, aggregateScore, totalQuestionsCount);

    const calculatedPercentage = Math.round((aggregateScore / totalQuestionsCount) * 100);
    document.getElementById('analytics-summary-box').innerHTML = `
        🎯 Run Complete: You scored <strong>${aggregateScore} / ${totalQuestionsCount}</strong>
        <br><span style="font-size:1.5rem; font-weight:bold; color:${calculatedPercentage >= 50 ? '#28a745' : '#dc3545'}">${calculatedPercentage}%</span>
    `;
    document.querySelectorAll('#module-menu-list li').forEach(el => el.classList.remove('active-module'));
    navigateToView('results-view');
}

function commitScoreToHistoryLogs(moduleTitle, score, total) {
    let rawLogs = JSON.parse(localStorage.getItem('cpa_history_logs_array')) || [];
    const computedPercentage = Math.round((score / total) * 100);
    
    const targetEntry = {
        id: Date.now() + Math.random().toString(36).substr(2, 5),
        title: moduleTitle,
        scoreString: `${score} / ${total}`,
        percentage: computedPercentage,
        dateTimeString: new Date().toLocaleString([], {hour: '2-digit', minute:'2-digit', day: '2-digit', month: '2-digit'})
    };

    rawLogs.unshift(targetEntry);
    localStorage.setItem('cpa_history_logs_array', JSON.stringify(rawLogs));
}

function refreshScoreboardPanel() {
    const historicalLogs = JSON.parse(localStorage.getItem('cpa_history_logs_array')) || [];
    const tableBody = document.getElementById('tracker-tbody-rows');
    tableBody.innerHTML = '';

    let totalPercentageSum = 0;

    if (historicalLogs.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:#777; padding:20px;">No historical practice runs recorded yet.</td></tr>`;
    } else {
        historicalLogs.forEach(entry => {
            totalPercentageSum += entry.percentage;
            const row = document.createElement('tr');

            row.innerHTML = `
                <td><strong>${entry.title}</strong></td>
                <td style="text-align:center; font-weight:bold;">${entry.scoreString}</td>
                <td style="text-align:center; font-weight:bold; color:${entry.percentage >= 50 ? '#28a745' : '#dc3545'}">${entry.percentage}%</td>
                <td style="text-align:center; font-size:0.85rem; color:var(--text-muted);">${entry.dateTimeString}</td>
                <td style="text-align:center;"><button class="delete-entry-btn" data-id="${entry.id}">🗑️</button></td>
            `;
            tableBody.appendChild(row);
        });

        document.querySelectorAll('.delete-entry-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const targetId = e.target.getAttribute('data-id');
                removeSingleLogEntry(targetId);
            });
        });
    }

    document.getElementById('global-modules-completed').textContent = historicalLogs.length;
    const dynamicAverage = historicalLogs.length > 0 ? Math.round(totalPercentageSum / historicalLogs.length) : 0;
    const avgDisplayEl = document.getElementById('global-average-percent');
    avgDisplayEl.textContent = `${dynamicAverage}%`;
    avgDisplayEl.style.color = dynamicAverage >= 50 ? '#28a745' : '#dc3545';
}

function removeSingleLogEntry(entryId) {
    let rawLogs = JSON.parse(localStorage.getItem('cpa_history_logs_array')) || [];
    const filteredLogs = rawLogs.filter(item => item.id !== entryId);
    localStorage.setItem('cpa_history_logs_array', JSON.stringify(filteredLogs));
    refreshScoreboardPanel();
}

function clearEntireHistory() {
    if (confirm("Are you sure you want to clear out your entire practice history history logs?")) {
        localStorage.removeItem('cpa_history_logs_array');
        refreshScoreboardPanel();
    }
}