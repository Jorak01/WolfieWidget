/* ═══════════════════════════════════════════════════════════════
   WolfieWidget — StreamElements Custom Widget
   JS: Timers, Alert Queue, Event Handling, API, Dynamic Updates
   ═══════════════════════════════════════════════════════════════ */

// ── CONFIGURATION (populated by StreamElements fields) ──
let config = {
  // Alert settings
  alertDuration: 5000,         // ms to show each alert
  alertSound: '',              // URL to alert sound
  alertsEnabled: true,

  // Timer settings
  timerEnabled: true,
  timerMode: 'countup',        // 'countup' | 'countdown'
  countdownMinutes: 60,        // countdown starting minutes
  timerWarningSeconds: 60,     // flash red when this many seconds remain

  // Event queue
  eventQueueEnabled: true,
  maxQueueItems: 8,

  // Goal bar
  goalEnabled: true,
  goalType: 'subscriber',      // 'subscriber' | 'tip' | 'follower'
  goalTarget: 100,
  goalLabel: 'Sub Goal',

  // Ticker
  tickerEnabled: true,
  tickerText: 'Welcome to the stream! 🐺 Enjoy your stay.',
  tickerScroll: true,

  // Session stats
  statsEnabled: true,

  // Particles
  particlesEnabled: true,
  particleCount: 15,

  // ASMR
  asmrEnabled: true,
  asmrTimerMinutes: 5,
  asmrMaxQueue: 5,
  asmrAllowAll: true,          // false = mods only can !queue

  // Section visibility
  showAlerts: true,
  showTimer: true,
  showEventQueue: true,
  showGoal: true,
  showTicker: true,
  showStats: true,
  showAsmrTimer: true,
  showAsmrQueue: true,

  // API Polling
  apiPollingEnabled: false,
  apiPollingUrl: '',
  apiPollingInterval: 30000,   // ms between polls
};

// ── STATE ──
let state = {
  // Timer
  timerInterval: null,
  timerSeconds: 0,
  timerStartTime: null,
  timerTargetTime: null,

  // Alert queue
  alertQueue: [],
  alertActive: false,

  // Session data
  sessionFollowers: 0,
  sessionSubscribers: 0,
  sessionTips: 0,
  sessionCheers: 0,

  // Goal
  goalCurrent: 0,

  // Events
  recentEvents: [],

  // API
  apiPollTimer: null,

  // ASMR
  asmrSoundQueue: [],          // array of { sound, user }
  asmrTimerInterval: null,
  asmrTimerSeconds: 0,
  asmrTimerTotalSeconds: 0,
  asmrCurrentSound: null,
  asmrActive: false,
};


/* ══════════════════════════════════════════════════
   STREAMELEMENTS LIFECYCLE HOOKS
   ══════════════════════════════════════════════════ */

/**
 * Called when the widget first loads.
 * Receives field data (from widget.json) and session data.
 */
window.addEventListener('onWidgetLoad', function (obj) {
  const data = obj.detail;
  const fieldData = data.fieldData;
  const session = data.session;

  // ── Apply field configuration ──
  applyFieldData(fieldData);

  // ── Initialize session counters ──
  if (session) {
    state.sessionFollowers = session['follower-latest']
      ? session['follower-latest']['count'] || 0
      : 0;
    state.sessionSubscribers = session['subscriber-latest']
      ? session['subscriber-latest']['count'] || 0
      : 0;
    state.sessionTips = session['tip-latest']
      ? session['tip-latest']['count'] || 0
      : 0;
    state.sessionCheers = session['cheer-latest']
      ? session['cheer-latest']['count'] || 0
      : 0;
  }

  // ── Initialize all modules ──
  initSectionVisibility();
  initTimer();
  initGoalBar();
  initTicker();
  initParticles();
  initAsmr();
  updateSessionStats();

  // ── Start API polling if configured ──
  if (config.apiPollingEnabled && config.apiPollingUrl) {
    startApiPolling();
  }

  console.log('[WolfieWidget] Loaded successfully');
});


/**
 * Called whenever a new event occurs on the stream.
 * Handles: follows, subs, tips, raids, cheers, gift subs, chat messages.
 */
window.addEventListener('onEventReceived', function (obj) {
  const listener = obj.detail.listener;
  const event = obj.detail.event;

  // Skip internal widget events
  if (listener === 'delete-message' || listener === 'delete-messages') return;
  if (listener === 'bot:counter') return;

  console.log('[WolfieWidget] Event:', listener, event);

  // ── Route event to handler ──
  switch (listener) {
    case 'follower-latest':
      handleFollower(event);
      break;

    case 'subscriber-latest':
      handleSubscriber(event);
      break;

    case 'tip-latest':
      handleTip(event);
      break;

    case 'raid-latest':
      handleRaid(event);
      break;

    case 'cheer-latest':
      handleCheer(event);
      break;

    case 'bulk-gift-sub-latest':
    case 'giftsub-latest':
      handleGiftSub(event);
      break;

    case 'message':
      handleChatMessage(event);
      break;

    default:
      console.log('[WolfieWidget] Unhandled event type:', listener);
  }
});


/**
 * Called when session data is updated (running totals change).
 */
window.addEventListener('onSessionUpdate', function (obj) {
  const session = obj.detail.session;

  if (session) {
    if (session['follower-latest']) {
      state.sessionFollowers = session['follower-latest']['count'] || 0;
    }
    if (session['subscriber-latest']) {
      state.sessionSubscribers = session['subscriber-latest']['count'] || 0;
    }
    if (session['tip-latest']) {
      state.sessionTips = session['tip-latest']['count'] || 0;
    }
    if (session['cheer-latest']) {
      state.sessionCheers = session['cheer-latest']['count'] || 0;
    }
  }

  updateSessionStats();
  updateGoalFromSession();
});


/* ══════════════════════════════════════════════════
   FIELD DATA CONFIGURATION
   ══════════════════════════════════════════════════ */

function applyFieldData(f) {
  if (!f) return;

  // Alert
  config.alertDuration = (f.alertDuration || 5) * 1000;
  config.alertSound = f.alertSound || '';
  config.alertsEnabled = f.alertsEnabled !== 'no';

  // Timer
  config.timerEnabled = f.timerEnabled !== 'no';
  config.timerMode = f.timerMode || 'countup';
  config.countdownMinutes = parseInt(f.countdownMinutes) || 60;
  config.timerWarningSeconds = parseInt(f.timerWarningSeconds) || 60;

  // Event queue
  config.eventQueueEnabled = f.eventQueueEnabled !== 'no';
  config.maxQueueItems = parseInt(f.maxQueueItems) || 8;

  // Goal
  config.goalEnabled = f.goalEnabled !== 'no';
  config.goalType = f.goalType || 'subscriber';
  config.goalTarget = parseInt(f.goalTarget) || 100;
  config.goalLabel = f.goalLabel || 'Sub Goal';

  // Ticker
  config.tickerEnabled = f.tickerEnabled !== 'no';
  config.tickerText = f.tickerText || config.tickerText;
  config.tickerScroll = f.tickerScroll !== 'no';

  // Stats
  config.statsEnabled = f.statsEnabled !== 'no';

  // Particles
  config.particlesEnabled = f.particlesEnabled !== 'no';
  config.particleCount = parseInt(f.particleCount) || 15;

  // ASMR
  config.asmrEnabled = f.asmrEnabled !== 'no';
  config.asmrTimerMinutes = parseInt(f.asmrTimerMinutes) || 5;
  config.asmrMaxQueue = parseInt(f.asmrMaxQueue) || 5;
  config.asmrAllowAll = f.asmrAllowAll !== 'no';
  config.showAsmrTimer = f.showAsmrTimer !== 'no';
  config.showAsmrQueue = f.showAsmrQueue !== 'no';

  // Section visibility
  config.showAlerts = f.showAlerts !== 'no';
  config.showTimer = f.showTimer !== 'no';
  config.showEventQueue = f.showEventQueue !== 'no';
  config.showGoal = f.showGoal !== 'no';
  config.showTicker = f.showTicker !== 'no';
  config.showStats = f.showStats !== 'no';

  // API Polling
  config.apiPollingEnabled = f.apiPollingEnabled === 'yes';
  config.apiPollingUrl = f.apiPollingUrl || '';
  config.apiPollingInterval = (parseInt(f.apiPollingInterval) || 30) * 1000;

  // Apply CSS variable overrides from fields
  const root = document.documentElement;
  if (f.primaryColor) root.style.setProperty('--primary-color', f.primaryColor);
  if (f.accentColor) root.style.setProperty('--accent-color', f.accentColor);
  if (f.accentColor) root.style.setProperty('--gold-accent', f.accentColor);
  if (f.textColor) root.style.setProperty('--text-primary', f.textColor);
  if (f.bgOpacity) {
    const opacity = parseFloat(f.bgOpacity);
    root.style.setProperty('--primary-bg', `rgba(18, 15, 15, ${opacity})`);
    root.style.setProperty('--secondary-bg', `rgba(28, 24, 24, ${opacity + 0.04})`);
  }
}


/* ══════════════════════════════════════════════════
   SECTION VISIBILITY
   ══════════════════════════════════════════════════ */

function initSectionVisibility() {
  toggleSection('timer-section', config.showTimer && config.timerEnabled);
  toggleSection('event-queue', config.showEventQueue && config.eventQueueEnabled);
  toggleSection('goal-section', config.showGoal && config.goalEnabled);
  toggleSection('ticker-section', config.showTicker && config.tickerEnabled);
  toggleSection('session-stats', config.showStats && config.statsEnabled);
}

function toggleSection(id, visible) {
  const el = document.getElementById(id);
  if (el) {
    el.classList.toggle('hidden', !visible);
  }
}


/* ══════════════════════════════════════════════════
   ALERT SYSTEM (Queue-based)
   ══════════════════════════════════════════════════ */

/**
 * Queue an alert and process it when ready.
 */
function queueAlert(alertData) {
  if (!config.alertsEnabled || !config.showAlerts) return;

  state.alertQueue.push(alertData);
  if (!state.alertActive) {
    processAlertQueue();
  }
}

/**
 * Process the next alert in the queue.
 */
function processAlertQueue() {
  if (state.alertQueue.length === 0) {
    state.alertActive = false;
    return;
  }

  state.alertActive = true;
  const alert = state.alertQueue.shift();
  showAlert(alert);
}

/**
 * Display an alert on screen.
 * @param {Object} data - { type, icon, title, name, message, amount }
 */
function showAlert(data) {
  const box = document.getElementById('alert-box');
  const icon = document.getElementById('alert-icon');
  const title = document.getElementById('alert-title');
  const name = document.getElementById('alert-name');
  const message = document.getElementById('alert-message');
  const amount = document.getElementById('alert-amount');

  // Set data
  box.setAttribute('data-type', data.type || '');
  icon.textContent = data.icon || '🐺';
  title.textContent = data.title || 'Alert!';
  name.textContent = data.name || '';
  message.textContent = data.message || '';
  message.classList.toggle('hidden', !data.message);
  amount.textContent = data.amount || '';
  amount.classList.toggle('hidden', !data.amount);

  // Play sound
  if (config.alertSound) {
    playSound(config.alertSound);
  }

  // Show alert
  box.classList.remove('hidden', 'alert-hide');
  box.classList.add('alert-show');

  // Auto-hide after duration
  setTimeout(() => {
    hideAlert();
  }, config.alertDuration);
}

/**
 * Hide the current alert and process next in queue.
 */
function hideAlert() {
  const box = document.getElementById('alert-box');
  box.classList.remove('alert-show');
  box.classList.add('alert-hide');

  setTimeout(() => {
    box.classList.add('hidden');
    box.classList.remove('alert-hide');
    // Process next alert after a brief pause
    setTimeout(() => processAlertQueue(), 500);
  }, 500);
}

/**
 * Play an audio file.
 */
function playSound(url) {
  try {
    const audio = new Audio(url);
    audio.volume = 0.5;
    audio.play().catch(e => console.log('[WolfieWidget] Audio blocked:', e));
  } catch (e) {
    console.log('[WolfieWidget] Sound error:', e);
  }
}


/* ══════════════════════════════════════════════════
   EVENT HANDLERS (Twitch / YouTube / StreamElements)
   ══════════════════════════════════════════════════ */

function handleFollower(event) {
  const name = event.name || 'Someone';

  // Update session
  state.sessionFollowers++;
  updateSessionStats();
  updateGoalFromSession();

  // Queue alert
  queueAlert({
    type: 'follower',
    icon: '🐺',
    title: 'New Pack Member!',
    name: name,
    message: '',
    amount: ''
  });

  // Add to event queue
  addEventToQueue({
    icon: '👤',
    name: name,
    type: 'Followed'
  });
}

function handleSubscriber(event) {
  const name = event.name || 'Someone';
  const tier = event.tier || '1000';
  const msg = event.message || '';
  const months = event.amount || 1;
  const tierLabel = tier === '2000' ? 'Tier 2' : tier === '3000' ? 'Tier 3' : 'Tier 1';

  // Update session
  state.sessionSubscribers++;
  updateSessionStats();
  updateGoalFromSession();

  // Queue alert
  queueAlert({
    type: 'subscriber',
    icon: '⭐',
    title: months > 1 ? `${months} Month Resub!` : 'New Subscriber!',
    name: name,
    message: msg,
    amount: tierLabel
  });

  // Add to event queue
  addEventToQueue({
    icon: '⭐',
    name: name,
    type: `Subscribed (${tierLabel})`
  });
}

function handleTip(event) {
  const name = event.name || 'Someone';
  const amount = parseFloat(event.amount) || 0;
  const msg = event.message || '';
  const currency = event.currency || 'USD';

  // Update session
  state.sessionTips += amount;
  updateSessionStats();
  updateGoalFromSession();

  // Queue alert
  queueAlert({
    type: 'tip',
    icon: '💰',
    title: 'Donation Received!',
    name: name,
    message: msg,
    amount: `${formatCurrency(amount, currency)}`
  });

  // Add to event queue
  addEventToQueue({
    icon: '💰',
    name: name,
    type: `Tipped ${formatCurrency(amount, currency)}`
  });
}

function handleRaid(event) {
  const name = event.name || 'Someone';
  const viewers = event.amount || 0;

  // Queue alert
  queueAlert({
    type: 'raid',
    icon: '⚔️',
    title: 'Incoming Raid!',
    name: name,
    message: '',
    amount: `${viewers} viewers`
  });

  // Add to event queue
  addEventToQueue({
    icon: '⚔️',
    name: name,
    type: `Raided with ${viewers}`
  });
}

function handleCheer(event) {
  const name = event.name || 'Someone';
  const amount = parseInt(event.amount) || 0;
  const msg = event.message || '';

  // Update session
  state.sessionCheers += amount;
  updateSessionStats();

  // Queue alert
  queueAlert({
    type: 'cheer',
    icon: '💎',
    title: 'Bits Cheered!',
    name: name,
    message: msg,
    amount: `${amount} bits`
  });

  // Add to event queue
  addEventToQueue({
    icon: '💎',
    name: name,
    type: `Cheered ${amount} bits`
  });
}

function handleGiftSub(event) {
  const name = event.name || event.sender || 'Someone';
  const amount = event.amount || event.bulkGifted || 1;
  const tier = event.tier || '1000';
  const tierLabel = tier === '2000' ? 'Tier 2' : tier === '3000' ? 'Tier 3' : 'Tier 1';

  // Update session
  state.sessionSubscribers += parseInt(amount);
  updateSessionStats();
  updateGoalFromSession();

  // Queue alert
  queueAlert({
    type: 'giftsub',
    icon: '🎁',
    title: 'Gift Subs!',
    name: name,
    message: '',
    amount: `${amount}x ${tierLabel} Gift Sub${amount > 1 ? 's' : ''}`
  });

  // Add to event queue
  addEventToQueue({
    icon: '🎁',
    name: name,
    type: `Gifted ${amount} sub${amount > 1 ? 's' : ''}`
  });
}

/**
 * Handle chat messages — can be used for chat commands or triggers.
 */
function handleChatMessage(event) {
  const text = event.text || '';
  const user = event.nick || event.displayName || '';
  const isMod = event.tags && (event.tags.mod === '1' || event.tags.badges && event.tags.badges.includes('broadcaster'));

  // ── Chat command examples ──
  // Mod/Broadcaster commands
  if (isMod) {
    // !timer start/stop/reset/set
    if (text.startsWith('!timer')) {
      handleTimerCommand(text, user);
      return;
    }

    // !goal set <number>
    if (text.startsWith('!goal')) {
      handleGoalCommand(text, user);
      return;
    }

    // !ticker <message>
    if (text.startsWith('!ticker')) {
      const newText = text.replace('!ticker', '').trim();
      if (newText) updateTicker(newText);
      return;
    }

    // ASMR mod commands: !asmr skip, !asmr clear, !asmr time <min>
    if (text.startsWith('!asmr')) {
      handleAsmrModCommand(text, user);
      return;
    }
  }

  // ── !queue command — available to everyone (or mods only based on config) ──
  if (text.startsWith('!queue ')) {
    if (config.asmrAllowAll || isMod) {
      const soundName = text.replace('!queue ', '').trim();
      if (soundName) {
        asmrAddToQueue(soundName, user);
      }
    }
    return;
  }
}


/* ══════════════════════════════════════════════════
   TIMER MODULE
   ══════════════════════════════════════════════════ */

function initTimer() {
  if (!config.timerEnabled) return;

  const display = document.getElementById('timer-display');
  const label = document.getElementById('timer-label');
  const subLabel = document.getElementById('timer-sub-label');

  if (config.timerMode === 'countdown') {
    state.timerSeconds = config.countdownMinutes * 60;
    label.textContent = 'COUNTDOWN';
    subLabel.textContent = '';
    startCountdown();
  } else {
    state.timerSeconds = 0;
    state.timerStartTime = Date.now();
    label.textContent = 'STREAM TIMER';
    subLabel.textContent = '';
    startCountUp();
  }
}

function startCountUp() {
  clearInterval(state.timerInterval);
  state.timerStartTime = Date.now();

  state.timerInterval = setInterval(() => {
    state.timerSeconds = Math.floor((Date.now() - state.timerStartTime) / 1000);
    updateTimerDisplay();
  }, 1000);
}

function startCountdown() {
  clearInterval(state.timerInterval);
  const targetSeconds = state.timerSeconds;
  state.timerTargetTime = Date.now() + (targetSeconds * 1000);

  state.timerInterval = setInterval(() => {
    const remaining = Math.max(0, Math.floor((state.timerTargetTime - Date.now()) / 1000));
    state.timerSeconds = remaining;
    updateTimerDisplay();

    // Warning state
    const display = document.getElementById('timer-display');
    if (remaining <= config.timerWarningSeconds && remaining > 0) {
      display.classList.add('timer-warning');
    } else {
      display.classList.remove('timer-warning');
    }

    // Timer ended
    if (remaining <= 0) {
      clearInterval(state.timerInterval);
      display.textContent = '00:00:00';
      display.classList.add('timer-warning');
    }
  }, 1000);
}

function updateTimerDisplay() {
  const display = document.getElementById('timer-display');
  display.textContent = formatTime(state.timerSeconds);
}

function formatTime(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Handle !timer chat commands.
 */
function handleTimerCommand(text, user) {
  const parts = text.split(' ');
  const action = parts[1] || '';

  switch (action.toLowerCase()) {
    case 'start':
      if (config.timerMode === 'countdown') {
        startCountdown();
      } else {
        startCountUp();
      }
      break;

    case 'stop':
    case 'pause':
      clearInterval(state.timerInterval);
      break;

    case 'reset':
      clearInterval(state.timerInterval);
      if (config.timerMode === 'countdown') {
        state.timerSeconds = config.countdownMinutes * 60;
      } else {
        state.timerSeconds = 0;
      }
      updateTimerDisplay();
      break;

    case 'set':
      const minutes = parseInt(parts[2]) || 0;
      clearInterval(state.timerInterval);
      state.timerSeconds = minutes * 60;
      config.timerMode = 'countdown';
      document.getElementById('timer-label').textContent = 'COUNTDOWN';
      updateTimerDisplay();
      startCountdown();
      break;

    case 'add':
      const addMin = parseInt(parts[2]) || 0;
      if (config.timerMode === 'countdown') {
        state.timerTargetTime += addMin * 60 * 1000;
      }
      break;

    default:
      console.log('[WolfieWidget] Unknown timer command:', action);
  }
}


/* ══════════════════════════════════════════════════
   EVENT QUEUE MODULE
   ══════════════════════════════════════════════════ */

/**
 * Add an event to the recent events display.
 */
function addEventToQueue(eventData) {
  if (!config.eventQueueEnabled) return;

  const list = document.getElementById('event-list');
  if (!list) return;

  // Create event item
  const item = document.createElement('div');
  item.className = 'event-item';

  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  item.innerHTML = `
    <span class="event-item-icon">${eventData.icon || '📌'}</span>
    <div class="event-item-info">
      <div class="event-item-name">${escapeHtml(eventData.name)}</div>
      <div class="event-item-type">${escapeHtml(eventData.type)}</div>
    </div>
    <span class="event-item-time">${timeStr}</span>
  `;

  // Insert at top
  list.insertBefore(item, list.firstChild);

  // Track in state
  state.recentEvents.unshift({
    ...eventData,
    time: now
  });

  // Trim excess events
  while (list.children.length > config.maxQueueItems) {
    list.removeChild(list.lastChild);
    state.recentEvents.pop();
  }
}


/* ══════════════════════════════════════════════════
   GOAL BAR MODULE
   ══════════════════════════════════════════════════ */

function initGoalBar() {
  if (!config.goalEnabled) return;

  const label = document.getElementById('goal-label');
  if (label) label.textContent = config.goalLabel;

  updateGoalFromSession();
}

function updateGoalFromSession() {
  if (!config.goalEnabled) return;

  let current = 0;

  switch (config.goalType) {
    case 'subscriber':
      current = state.sessionSubscribers;
      break;
    case 'follower':
      current = state.sessionFollowers;
      break;
    case 'tip':
      current = state.sessionTips;
      break;
    default:
      current = state.goalCurrent;
  }

  state.goalCurrent = current;
  updateGoalBar(current, config.goalTarget);
}

function updateGoalBar(current, target) {
  const fill = document.getElementById('goal-bar-fill');
  const text = document.getElementById('goal-bar-text');

  if (!fill || !text) return;

  const percent = Math.min((current / target) * 100, 100);
  fill.style.width = `${percent}%`;

  if (config.goalType === 'tip') {
    text.textContent = `$${current.toFixed(2)} / $${target}`;
  } else {
    text.textContent = `${Math.floor(current)} / ${target}`;
  }
}

/**
 * Handle !goal chat commands.
 */
function handleGoalCommand(text, user) {
  const parts = text.split(' ');
  const action = parts[1] || '';

  if (action.toLowerCase() === 'set' && parts[2]) {
    config.goalTarget = parseInt(parts[2]) || config.goalTarget;
    updateGoalFromSession();
  } else if (action.toLowerCase() === 'label' && parts.slice(2).length) {
    config.goalLabel = parts.slice(2).join(' ');
    const label = document.getElementById('goal-label');
    if (label) label.textContent = config.goalLabel;
  }
}


/* ══════════════════════════════════════════════════
   TICKER MODULE
   ══════════════════════════════════════════════════ */

function initTicker() {
  if (!config.tickerEnabled) return;

  updateTicker(config.tickerText);

  const content = document.getElementById('ticker-content');
  if (content && !config.tickerScroll) {
    content.classList.add('no-scroll');
  }
}

function updateTicker(text) {
  const ticker = document.getElementById('ticker-text');
  if (ticker) {
    ticker.textContent = text;
  }
}


/* ══════════════════════════════════════════════════
   SESSION STATS MODULE
   ══════════════════════════════════════════════════ */

function updateSessionStats() {
  if (!config.statsEnabled) return;

  animateStatUpdate('stat-followers', state.sessionFollowers);
  animateStatUpdate('stat-subscribers', state.sessionSubscribers);
  animateStatUpdate('stat-tips', `$${state.sessionTips.toFixed(0)}`);
  animateStatUpdate('stat-cheers', state.sessionCheers);
}

function animateStatUpdate(id, value) {
  const el = document.getElementById(id);
  if (!el) return;

  const oldValue = el.textContent;
  const newValue = String(value);

  if (oldValue !== newValue) {
    el.textContent = newValue;
    el.classList.remove('stat-bump');
    // Force reflow to restart animation
    void el.offsetWidth;
    el.classList.add('stat-bump');
  }
}


/* ══════════════════════════════════════════════════
   PARTICLES MODULE (Ambient atmosphere)
   ══════════════════════════════════════════════════ */

function initParticles() {
  if (!config.particlesEnabled) return;

  const container = document.getElementById('particles');
  if (!container) return;

  for (let i = 0; i < config.particleCount; i++) {
    createParticle(container, i);
  }
}

function createParticle(container, index) {
  const particle = document.createElement('div');
  particle.className = 'particle';

  const size = Math.random() * 4 + 2;
  const left = Math.random() * 100;
  const duration = Math.random() * 15 + 10;
  const delay = Math.random() * duration;

  particle.style.width = `${size}px`;
  particle.style.height = `${size}px`;
  particle.style.left = `${left}%`;
  particle.style.animationDuration = `${duration}s`;
  particle.style.animationDelay = `-${delay}s`;

  container.appendChild(particle);
}


/* ══════════════════════════════════════════════════
   API POLLING MODULE
   ══════════════════════════════════════════════════ */

/**
 * Start polling an external API at a set interval.
 * Useful for pulling external data (game stats, weather, etc.)
 */
function startApiPolling() {
  if (state.apiPollTimer) clearInterval(state.apiPollTimer);

  // Initial fetch
  fetchApiData();

  // Set interval
  state.apiPollTimer = setInterval(fetchApiData, config.apiPollingInterval);
}

async function fetchApiData() {
  if (!config.apiPollingUrl) return;

  try {
    const response = await fetch(config.apiPollingUrl);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const data = await response.json();
    handleApiResponse(data);
  } catch (error) {
    console.log('[WolfieWidget] API poll error:', error);
  }
}

/**
 * Process API response data.
 * Override or extend this function for custom integrations.
 */
function handleApiResponse(data) {
  // ── Example: Update ticker with API data ──
  // if (data.message) updateTicker(data.message);

  // ── Example: Update goal from API ──
  // if (data.goalCurrent != null) {
  //   state.goalCurrent = data.goalCurrent;
  //   updateGoalBar(state.goalCurrent, config.goalTarget);
  // }

  console.log('[WolfieWidget] API data received:', data);

  // Emit a custom event so external code can hook in
  window.dispatchEvent(new CustomEvent('wolfieApiData', { detail: data }));
}


/* ══════════════════════════════════════════════════
   ASMR SOUND QUEUE & TIMER MODULE
   Text-only queue — no audio connection.
   Viewers use !queue <sound> to request.
   ══════════════════════════════════════════════════ */

/**
 * Initialize ASMR sections.
 */
function initAsmr() {
  if (!config.asmrEnabled) {
    toggleSection('asmr-timer-section', false);
    toggleSection('asmr-queue-section', false);
    return;
  }

  toggleSection('asmr-timer-section', config.showAsmrTimer);
  toggleSection('asmr-queue-section', config.showAsmrQueue);

  // Set initial timer display to configured default
  const totalSec = config.asmrTimerMinutes * 60;
  state.asmrTimerSeconds = totalSec;
  state.asmrTimerTotalSeconds = totalSec;
  asmrUpdateTimerDisplay();
  asmrRenderQueue();
}

/**
 * Add a sound to the ASMR queue (via !queue command).
 */
function asmrAddToQueue(soundName, user) {
  if (!config.asmrEnabled) return;

  // Check queue limit
  if (state.asmrSoundQueue.length >= config.asmrMaxQueue) {
    console.log('[WolfieWidget] ASMR queue full — ignoring:', soundName);
    return;
  }

  state.asmrSoundQueue.push({ sound: soundName, user: user || 'Anonymous' });
  console.log('[WolfieWidget] ASMR queued:', soundName, 'by', user);

  asmrRenderQueue();

  // If nothing is currently active, auto-start the first item
  if (!state.asmrActive) {
    asmrPlayNext();
  }
}

/**
 * Start playing the next sound in the queue (text display + timer).
 */
function asmrPlayNext() {
  if (state.asmrSoundQueue.length === 0) {
    // Queue empty — reset to idle
    state.asmrActive = false;
    state.asmrCurrentSound = null;
    clearInterval(state.asmrTimerInterval);

    const nowPlaying = document.getElementById('asmr-now-playing');
    if (nowPlaying) {
      nowPlaying.textContent = 'No sound active';
      nowPlaying.classList.add('inactive');
    }

    state.asmrTimerSeconds = config.asmrTimerMinutes * 60;
    state.asmrTimerTotalSeconds = state.asmrTimerSeconds;
    asmrUpdateTimerDisplay();
    asmrRenderQueue();
    return;
  }

  // Pop the first item
  const next = state.asmrSoundQueue.shift();
  state.asmrCurrentSound = next;
  state.asmrActive = true;

  // Update "Now Playing" display
  const nowPlaying = document.getElementById('asmr-now-playing');
  if (nowPlaying) {
    nowPlaying.textContent = next.sound;
    nowPlaying.classList.remove('inactive');
  }

  // Start the countdown timer
  const totalSec = config.asmrTimerMinutes * 60;
  state.asmrTimerSeconds = totalSec;
  state.asmrTimerTotalSeconds = totalSec;
  asmrStartTimer();
  asmrRenderQueue();
}

/**
 * Start the ASMR countdown timer.
 */
function asmrStartTimer() {
  clearInterval(state.asmrTimerInterval);

  const targetTime = Date.now() + (state.asmrTimerSeconds * 1000);

  state.asmrTimerInterval = setInterval(() => {
    const remaining = Math.max(0, Math.floor((targetTime - Date.now()) / 1000));
    state.asmrTimerSeconds = remaining;
    asmrUpdateTimerDisplay();

    // Ending warning (last 30 seconds)
    const display = document.getElementById('asmr-timer-display');
    if (remaining <= 30 && remaining > 0) {
      display.classList.add('asmr-ending');
    } else {
      display.classList.remove('asmr-ending');
    }

    // Timer finished — move to next sound
    if (remaining <= 0) {
      clearInterval(state.asmrTimerInterval);
      display.classList.remove('asmr-ending');
      // Brief pause then play next
      setTimeout(() => asmrPlayNext(), 1000);
    }
  }, 1000);
}

/**
 * Update the ASMR timer display and progress bar.
 */
function asmrUpdateTimerDisplay() {
  const display = document.getElementById('asmr-timer-display');
  const bar = document.getElementById('asmr-timer-bar-fill');

  if (display) {
    const m = Math.floor(state.asmrTimerSeconds / 60);
    const s = state.asmrTimerSeconds % 60;
    display.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  if (bar && state.asmrTimerTotalSeconds > 0) {
    const pct = (state.asmrTimerSeconds / state.asmrTimerTotalSeconds) * 100;
    bar.style.width = `${pct}%`;
  }
}

/**
 * Render the ASMR queue list in the DOM.
 */
function asmrRenderQueue() {
  const list = document.getElementById('asmr-queue-list');
  const empty = document.getElementById('asmr-queue-empty');
  const countEl = document.getElementById('asmr-queue-count');

  if (!list) return;

  // Clear existing items (keep the empty message element)
  const items = list.querySelectorAll('.asmr-queue-item');
  items.forEach(item => item.remove());

  if (state.asmrSoundQueue.length === 0) {
    if (empty) empty.classList.remove('hidden');
  } else {
    if (empty) empty.classList.add('hidden');

    state.asmrSoundQueue.forEach((entry, index) => {
      const item = document.createElement('div');
      item.className = 'asmr-queue-item';
      item.innerHTML = `
        <span class="asmr-queue-item-number">${index + 1}</span>
        <div class="asmr-queue-item-info">
          <div class="asmr-queue-item-sound">${escapeHtml(entry.sound)}</div>
          <div class="asmr-queue-item-user">by ${escapeHtml(entry.user)}</div>
        </div>
      `;
      list.appendChild(item);
    });
  }

  // Update count
  if (countEl) {
    countEl.textContent = `${state.asmrSoundQueue.length} / ${config.asmrMaxQueue} in queue`;
  }
}

/**
 * Handle mod-only ASMR commands: !asmr skip | clear | time <min>
 */
function handleAsmrModCommand(text, user) {
  const parts = text.split(' ');
  const action = parts[1] || '';

  switch (action.toLowerCase()) {
    case 'skip':
      // Skip current sound, play next
      clearInterval(state.asmrTimerInterval);
      asmrPlayNext();
      break;

    case 'clear':
      // Clear entire queue
      state.asmrSoundQueue = [];
      clearInterval(state.asmrTimerInterval);
      state.asmrActive = false;
      state.asmrCurrentSound = null;
      state.asmrTimerSeconds = config.asmrTimerMinutes * 60;
      state.asmrTimerTotalSeconds = state.asmrTimerSeconds;
      asmrUpdateTimerDisplay();
      asmrRenderQueue();
      const nowPlaying = document.getElementById('asmr-now-playing');
      if (nowPlaying) {
        nowPlaying.textContent = 'No sound active';
        nowPlaying.classList.add('inactive');
      }
      break;

    case 'time':
      // Change default timer duration: !asmr time 3
      const mins = parseInt(parts[2]) || config.asmrTimerMinutes;
      config.asmrTimerMinutes = mins;
      console.log('[WolfieWidget] ASMR timer set to', mins, 'minutes');
      break;

    default:
      console.log('[WolfieWidget] Unknown ASMR command:', action);
  }
}


/* ══════════════════════════════════════════════════
   UTILITY FUNCTIONS
   ══════════════════════════════════════════════════ */

/**
 * Format currency amount.
 */
function formatCurrency(amount, currency) {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      minimumFractionDigits: 2
    }).format(amount);
  } catch (e) {
    return `$${amount.toFixed(2)}`;
  }
}

/**
 * Escape HTML to prevent XSS in dynamic content.
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/**
 * Debounce utility for rate-limiting rapid updates.
 */
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

/**
 * Deep merge objects utility.
 */
function deepMerge(target, source) {
  for (const key of Object.keys(source)) {
    if (source[key] instanceof Object && key in target) {
      Object.assign(source[key], deepMerge(target[key], source[key]));
    }
  }
  return Object.assign(target || {}, source);
}


/* ══════════════════════════════════════════════════
   PUBLIC API — For external integrations
   ══════════════════════════════════════════════════ */

/**
 * Expose widget functions globally so they can be called
 * from StreamElements custom code or external scripts.
 */
window.WolfieWidget = {
  // Alert controls
  queueAlert: queueAlert,
  hideAlert: hideAlert,

  // Timer controls
  startTimer: () => config.timerMode === 'countdown' ? startCountdown() : startCountUp(),
  stopTimer: () => clearInterval(state.timerInterval),
  resetTimer: () => {
    clearInterval(state.timerInterval);
    state.timerSeconds = config.timerMode === 'countdown' ? config.countdownMinutes * 60 : 0;
    updateTimerDisplay();
  },
  setCountdown: (minutes) => {
    clearInterval(state.timerInterval);
    state.timerSeconds = minutes * 60;
    config.timerMode = 'countdown';
    updateTimerDisplay();
    startCountdown();
  },
  addTime: (minutes) => {
    if (config.timerMode === 'countdown' && state.timerTargetTime) {
      state.timerTargetTime += minutes * 60 * 1000;
    }
  },

  // Goal controls
  setGoal: (current, target) => {
    if (target) config.goalTarget = target;
    if (current != null) state.goalCurrent = current;
    updateGoalBar(state.goalCurrent, config.goalTarget);
  },

  // Ticker controls
  setTicker: updateTicker,

  // Event queue
  addEvent: addEventToQueue,

  // Section visibility
  showSection: (id) => toggleSection(id, true),
  hideSection: (id) => toggleSection(id, false),

  // ASMR controls
  asmrQueue: asmrAddToQueue,
  asmrSkip: () => { clearInterval(state.asmrTimerInterval); asmrPlayNext(); },
  asmrClear: () => handleAsmrModCommand('!asmr clear', 'API'),
  asmrSetTime: (min) => { config.asmrTimerMinutes = min; },
  getAsmrQueue: () => [...state.asmrSoundQueue],

  // State access
  getState: () => ({ ...state }),
  getConfig: () => ({ ...config }),
};

console.log('[WolfieWidget] Script initialized — awaiting onWidgetLoad');
