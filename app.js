// Daily Philosophy (데일리 필로소피) - App Logic
// 「동적 확장형 큐레이션 엔진(Dynamic Catalog Engine)」 완벽 탑재 버전

// -------------------------------------------------------------
// [1] 전역 카탈로그 및 상태 관리
// -------------------------------------------------------------

// 활성 명언 카탈로그 (기본 150선 + 동적 자동 발굴/유입 + 사용자 등록 명언)
let ACTIVE_CATALOG = [...PHILOSOPHY_QUOTES];

const state = {
  currentFilter: 'daily25', // 'daily25', 'all', 또는 개별 철학자명
  daily25Quotes: [],        // 오늘 날짜 전용 25개 명언
  filteredQuotes: [],       // 현재 화면에 표시할 명언 배열
  currentIndex: 0,
  bookmarks: JSON.parse(localStorage.getItem('stoic_bookmarks') || '[]'),
  currentTheme: localStorage.getItem('stoic_theme') || 'parchment',
  fontSizeLevel: parseInt(localStorage.getItem('stoic_fontsize') || '1'), // 0: 작게, 1: 보통, 2: 크게
  soundEnabled: localStorage.getItem('stoic_sound') === 'true',
  currentDateKey: '',
  touchStartX: 0,
  touchEndX: 0,
  touchStartY: 0,
  touchEndY: 0,
  bookmarkViewMode: 'closed', // 'closed' | 'deck' | 'reader'
  bookmarkedList: [],
  favCurrentIndex: 0,
  favTouchStartX: 0,
  favTouchEndX: 0,
  favTouchStartY: 0,
  favTouchEndY: 0
};

// 철학자 프로필 사진/상징 및 설명 맵
const PHILOSOPHER_INFO = {
  "마르쿠스 아우렐리우스": { badge: "로마의 철인 황제", icon: "🏛️", accentColor: "from-amber-600 to-amber-800" },
  "세네카": { badge: "로마의 사상가 & 정치가", icon: "📜", accentColor: "from-rose-600 to-rose-800" },
  "에픽테토스": { badge: "노예 출신의 스토아 스승", icon: "🕊️", accentColor: "from-blue-600 to-blue-800" },
  "프리드리히 니체": { badge: "위버멘쉬 & 실존의 선구자", icon: "⚡", accentColor: "from-purple-600 to-purple-800" },
  "아르투어 쇼펜하우어": { badge: "의지와 통찰의 염세주의자", icon: "🕯️", accentColor: "from-emerald-600 to-emerald-800" },
  "무소니우스 루푸스": { badge: "로마의 소크라테스", icon: "⚖️", accentColor: "from-teal-600 to-teal-800" },
  "제논": { badge: "스토아 학파 창시자", icon: "🌿", accentColor: "from-green-600 to-green-800" },
  "클레안테스": { badge: "스토아 학파 2대 수장", icon: "☀️", accentColor: "from-yellow-600 to-yellow-800" },
  "소크라테스": { badge: "고대 그리스 철학의 아버지", icon: "🦉", accentColor: "from-sky-600 to-sky-800" },
  "플라톤": { badge: "아카데메이아 창시자", icon: "🏺", accentColor: "from-indigo-600 to-indigo-800" },
  "아리스토텔레스": { badge: "만학의 스승", icon: "⚖️", accentColor: "from-cyan-600 to-cyan-800" },
  "이마누엘 칸트": { badge: "근대 비판철학의 거장", icon: "🧭", accentColor: "from-slate-600 to-slate-800" },
  "미셸 드 몽테뉴": { badge: "르네상스 회의주의 에세이스트", icon: "✒️", accentColor: "from-amber-700 to-stone-800" },
  "바뤼흐 스피노자": { badge: "이성과 자유의 철학자", icon: "💎", accentColor: "from-teal-600 to-emerald-800" },
  "노자": { badge: "도가 사상의 창시자", icon: "☯️", accentColor: "from-stone-600 to-stone-800" },
  "알베르 카뮈": { badge: "부조리와 반항의 실존 작가", icon: "🌊", accentColor: "from-blue-700 to-slate-800" }
};

// -------------------------------------------------------------
// [2] 동적 확장형 큐레이션 엔진 (Dynamic Catalog Engine)
// -------------------------------------------------------------

// 로컬 저장소에서 동적으로 유입/등록된 명언 로드
function loadCustomCatalog() {
  try {
    const saved = localStorage.getItem('stoic_custom_quotes');
    if (saved) {
      const customQuotes = JSON.parse(saved);
      const existingIds = new Set(ACTIVE_CATALOG.map(q => q.id));
      customQuotes.forEach(q => {
        if (!existingIds.has(q.id)) {
          ACTIVE_CATALOG.push(q);
          existingIds.add(q.id);
        }
      });
    }
  } catch (e) {
    console.error("Custom catalog load error:", e);
  }
}

// 동적 카탈로그 저장
function saveCustomCatalog(skipCloud = false) {
  const customQuotes = ACTIVE_CATALOG.filter(q => q.isCustom || q.id > 150);
  localStorage.setItem('stoic_custom_quotes', JSON.stringify(customQuotes));
  updateDynamicTabCounts();
  if (!skipCloud && typeof scheduleFirebaseSync === 'function') {
    scheduleFirebaseSync();
  }
}

// 자동 발굴 엔진: 앱 방문/새로고침 시 대기 풀에서 새로운 지혜 자동 유입
function checkAutoDiscovery() {
  const existingIds = new Set(ACTIVE_CATALOG.map(q => q.id));
  const availablePool = (typeof EXTENDED_QUOTE_POOL !== 'undefined') 
    ? EXTENDED_QUOTE_POOL.filter(q => !existingIds.has(q.id))
    : [];

  const lastDiscoveryDate = localStorage.getItem('stoic_last_discovery_date');
  const todayKey = getTodayDateKey();

  // 오늘 아직 자동 발굴이 없었거나, 45% 확률로 새로운 명언이 유입됨
  if (availablePool.length > 0 && (lastDiscoveryDate !== todayKey || Math.random() > 0.55)) {
    const picked = availablePool[Math.floor(Math.random() * availablePool.length)];
    ACTIVE_CATALOG.push(picked);
    saveCustomCatalog();
    localStorage.setItem('stoic_last_discovery_date', todayKey);

    setTimeout(() => {
      showToast(`✨ 새로운 지혜 《${picked.title}》 자동 발굴 및 추가! (총 ${ACTIVE_CATALOG.length}선)`);
    }, 1200);
  }
}

// 수동 지혜 발굴: 5개씩 대기 풀에서 즉시 발굴 및 유입
function discoverMoreQuotes(count = 5) {
  const existingIds = new Set(ACTIVE_CATALOG.map(q => q.id));
  let pool = (typeof EXTENDED_QUOTE_POOL !== 'undefined') 
    ? EXTENDED_QUOTE_POOL.filter(q => !existingIds.has(q.id))
    : [];

  let addedCount = 0;
  let sampleTitle = "";

  if (pool.length > 0) {
    const toAdd = pool.slice(0, Math.min(count, pool.length));
    toAdd.forEach(q => {
      ACTIVE_CATALOG.push(q);
      sampleTitle = q.title;
    });
    addedCount = toAdd.length;
  }

  // 만약 대기 풀이 부족하거나 소진된 경우, 무한 합성 엔진으로 생성하여 충당
  while (addedCount < count) {
    const generated = generateInfiniteCuratedQuote();
    ACTIVE_CATALOG.push(generated);
    sampleTitle = generated.title;
    addedCount++;
  }

  saveCustomCatalog();
  renderCurrentView();
  showToast(`🎉 ${addedCount}개의 새로운 명언이 라이브러리에 영구 유입되었습니다! (총 ${ACTIVE_CATALOG.length}선)`);
  closeEngineModal();
}

// 대기 풀의 모든 명언을 일괄 활성화
function discoverAllPoolQuotes() {
  const existingIds = new Set(ACTIVE_CATALOG.map(q => q.id));
  const pool = (typeof EXTENDED_QUOTE_POOL !== 'undefined') 
    ? EXTENDED_QUOTE_POOL.filter(q => !existingIds.has(q.id))
    : [];

  if (pool.length === 0) {
    showToast("💡 이미 준비된 모든 대기 풀의 지혜가 활성화되어 있습니다!");
    return;
  }

  pool.forEach(q => ACTIVE_CATALOG.push(q));
  saveCustomCatalog();
  renderCurrentView();
  showToast(`🚀 준비된 예비 지혜 ${pool.length}개가 모두 활성화되었습니다! (총 ${ACTIVE_CATALOG.length}선)`);
  closeEngineModal();
}

// 무한 동적 합성 엔진: 템플릿 기반으로 새로운 철학 잠언을 끝없이 창출
function generateInfiniteCuratedQuote(preferredAuthor = null) {
  if (typeof INFINITE_STOIC_TEMPLATES === 'undefined' || INFINITE_STOIC_TEMPLATES.length === 0) {
    return {
      id: Date.now(),
      author: "마르쿠스 아우렐리우스",
      authorEn: "Marcus Aurelius",
      title: "영원한 평정심",
      work: "《명상록》 미공개 사유",
      theme: "부동심",
      era: "로마 제국 황제이자 스토아 철학자",
      quote: "바깥의 풍파가 어떠하든 그대 안의 맑은 거울은 흐려지지 않는다.",
      commentary: "어떤 상황에서도 당신의 본성을 지키십시오. 세상이 혼란할수록 당신의 고요한 성채는 더욱 빛납니다.",
      dailyAction: "주변의 혼란 속에서도 중심을 잃지 말고 내면의 평화를 선언해보세요.",
      isCustom: true
    };
  }

  let template;
  if (preferredAuthor) {
    template = INFINITE_STOIC_TEMPLATES.find(t => t.author.includes(preferredAuthor)) || INFINITE_STOIC_TEMPLATES[0];
  } else {
    template = INFINITE_STOIC_TEMPLATES[Math.floor(Math.random() * INFINITE_STOIC_TEMPLATES.length)];
  }

  const qIdx = Math.floor(Math.random() * template.quotes.length);
  const theme = template.themes[Math.floor(Math.random() * template.themes.length)];
  const commentary = template.commentaries[qIdx] || template.commentaries[0];
  const action = template.actions[Math.floor(Math.random() * template.actions.length)];
  const newId = Date.now() + Math.floor(Math.random() * 1000);

  return {
    id: newId,
    author: template.author,
    authorEn: template.authorEn,
    title: `${theme}의 통찰 #${Math.floor(Math.random() * 899 + 100)}`,
    work: `${template.workPrefix}`,
    theme: theme,
    era: (PHILOSOPHER_INFO[template.author] && PHILOSOPHER_INFO[template.author].badge) || "고전 철학자",
    quote: template.quotes[qIdx],
    commentary: commentary,
    dailyAction: action,
    isCustom: true
  };
}

// 사용자 정의 명언 직접 등록 기능
function addNewUserCustomQuote(quoteData) {
  const newId = Date.now();
  const authorInfo = PHILOSOPHER_INFO[quoteData.author] || { badge: "스토아 현자", icon: "✍️" };

  const newQuote = {
    id: newId,
    author: quoteData.author || "나만의 철학자",
    authorEn: quoteData.authorEn || "Custom Sage",
    title: quoteData.title || "내 영혼의 명언",
    work: quoteData.work || "독자 큐레이션 서재",
    theme: quoteData.theme || "인생의 지혜",
    era: authorInfo.badge,
    quote: quoteData.quote,
    commentary: quoteData.commentary || "내가 마음에 깊이 새긴 소중한 인생의 나침반입니다.",
    dailyAction: quoteData.dailyAction || "오늘 하루 이 구절을 가슴에 품고 실천해봅니다.",
    isCustom: true
  };

  ACTIVE_CATALOG.unshift(newQuote);
  saveCustomCatalog();

  // 전체 아카이브 모드로 전환 후 첫 번째로 이동하여 바로 확인
  setFilter('all');
  state.currentIndex = 0;
  renderCard('fade');

  showToast(`✨ 《${newQuote.title}》 명언이 라이브러리에 성공적으로 등록되었습니다!`);
  closeAddQuoteModal();
}

// -------------------------------------------------------------
// [3] 날짜 기반 25선 일일 갱신 시스템
// -------------------------------------------------------------

function seededRandom(seed) {
  let t = seed += 0x6D2B79F5;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function getTodayDateSeed(d = new Date()) {
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return y * 10000 + m * 100 + day;
}

function getTodayDateKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// 5대 핵심 철학자에서 각각 5개씩 균등 선정하여 오늘의 25선 편성 (동적 풀 전체 반영)
function generateDaily25Quotes() {
  const dateSeed = getTodayDateSeed();
  state.currentDateKey = getTodayDateKey();
  
  const authors = [
    "마르쿠스 아우렐리우스",
    "세네카",
    "에픽테토스",
    "프리드리히 니체",
    "아르투어 쇼펜하우어"
  ];

  let dailySet = [];
  let currentSeed = dateSeed;

  authors.forEach((author, aIdx) => {
    // ACTIVE_CATALOG에서 해당 저자의 모든 명언 검색 (동적 유입분 포함)
    let authorQuotes = ACTIVE_CATALOG.filter(q => q.author.includes(author));
    if (authorQuotes.length === 0) {
      authorQuotes = PHILOSOPHY_QUOTES.filter(q => q.author.includes(author));
    }

    const indices = authorQuotes.map((_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      currentSeed += (aIdx + 1) * 31;
      const r = Math.floor(seededRandom(currentSeed) * (i + 1));
      [indices[i], indices[r]] = [indices[r], indices[i]];
    }

    for (let k = 0; k < Math.min(5, authorQuotes.length); k++) {
      dailySet.push(authorQuotes[indices[k]]);
    }
  });

  // 25개 무작위 배치 셔플
  for (let i = dailySet.length - 1; i > 0; i--) {
    currentSeed += 17;
    const r = Math.floor(seededRandom(currentSeed) * (i + 1));
    [dailySet[i], dailySet[r]] = [dailySet[r], dailySet[i]];
  }

  return dailySet;
}

// -------------------------------------------------------------
// [4] 앱 생명주기 및 렌더링
// -------------------------------------------------------------

function initApp() {
  // 테마 적용
  applyTheme(state.currentTheme);
  
  // 날짜 표시
  const dateEl = document.getElementById('currentDateDisplay');
  if (dateEl) {
    dateEl.textContent = getFormattedToday();
  }

  // 1. 커스텀 및 동적 카탈로그 로드
  loadCustomCatalog();

  // 2. 백그라운드 자동 지혜 발굴 체크
  checkAutoDiscovery();

  // 3. 오늘 날짜 전용 25선 생성
  state.daily25Quotes = generateDaily25Quotes();

  // 4. 탭별 실시간 수치 업데이트
  updateDynamicTabCounts();

  // 5. 기본 모드는 '오늘의 25선'
  setFilter('daily25');

  // 이벤트 리스너 세팅
  setupEventListeners();

  // 렌더링
  renderCard();
  updateBookmarkCount();

  // 서비스 워커 등록
  registerServiceWorker();

  // 자정 갱신 타이머
  startMidnightCheckTimer();

  // Firebase 클라우드 자동동기화 초기화 (HaruTodo / WalkLog 동일 계정)
  initFirebase();

  // 외부 철학자 일일 자동 수집 (하루 1회, 지정 철학자 위키인용집 연동)
  scheduleDailyExternalAutoFetch();
}

// 상단 필터 탭들의 실시간 명언 수량 동적 표기 갱신
function updateDynamicTabCounts() {
  const totalCount = ACTIVE_CATALOG.length;
  
  const totalBadge = document.getElementById('totalLibraryCountText');
  if (totalBadge) totalBadge.textContent = `총 ${totalCount}선 보관`;

  const allTabBtn = document.querySelector('button[data-filter="all"]');
  if (allTabBtn) allTabBtn.textContent = `📚 전체 아카이브 (${totalCount})`;

  const philosopherCounts = {
    "마르쿠스": ACTIVE_CATALOG.filter(q => q.author.includes("마르쿠스")).length,
    "세네카": ACTIVE_CATALOG.filter(q => q.author.includes("세네카")).length,
    "에픽테토스": ACTIVE_CATALOG.filter(q => q.author.includes("에픽테토스")).length,
    "니체": ACTIVE_CATALOG.filter(q => q.author.includes("니체")).length,
    "쇼펜하우어": ACTIVE_CATALOG.filter(q => q.author.includes("쇼펜하우어")).length
  };

  Object.entries(philosopherCounts).forEach(([name, count]) => {
    const btn = document.querySelector(`button[data-filter="${name}"]`);
    if (btn) {
      const icons = { "마르쿠스": "🏛️", "세네카": "📜", "에픽테토스": "🕊️", "니체": "⚡", "쇼펜하우어": "🕯️" };
      btn.textContent = `${icons[name] || ''} ${name} (${count})`;
    }
  });

  // 기본 5대 철학자 외에 외부 수집/직접 등록된 추가 철학자 필터 칩 동적 표시
  const navEl = document.getElementById('filterChipNav');
  if (navEl) {
    navEl.querySelectorAll('.dynamic-philosopher-filter').forEach(el => el.remove());
    const baseKeywords = ["마르쿠스", "세네카", "에픽테토스", "니체", "쇼펜하우어"];
    const extraCounts = new Map();
    ACTIVE_CATALOG.forEach(q => {
      if (!q || !q.author) return;
      const isBase = baseKeywords.some(k => q.author.includes(k));
      if (!isBase) {
        extraCounts.set(q.author, (extraCounts.get(q.author) || 0) + 1);
      }
    });

    extraCounts.forEach((count, authorName) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.filter = authorName;
      btn.className = 'filter-btn dynamic-philosopher-filter px-2.5 py-1 rounded-full border transition whitespace-nowrap text-[11px]' + (state.currentFilter === authorName ? ' active-filter' : '');
      const icon = (PHILOSOPHER_INFO[authorName] && PHILOSOPHER_INFO[authorName].icon) || '🌐';
      btn.textContent = `${icon} ${authorName} (${count})`;
      btn.onclick = () => setFilter(authorName);
      navEl.appendChild(btn);
    });
  }

  updateModeBadge();
}

function startMidnightCheckTimer() {
  setInterval(() => {
    const todayKey = getTodayDateKey();
    if (state.currentDateKey && state.currentDateKey !== todayKey) {
      state.daily25Quotes = generateDaily25Quotes();
      const dateEl = document.getElementById('currentDateDisplay');
      if (dateEl) dateEl.textContent = getFormattedToday();
      
      if (state.currentFilter === 'daily25') {
        state.filteredQuotes = [...state.daily25Quotes];
        state.currentIndex = 0;
        renderCard('fade');
        showToast("자정이 지나 오늘 날짜의 새로운 25개 지혜로 갱신되었습니다! ✨");
      }

      // 자정 경과 시 외부 지정 철학자 명언도 자동 수집
      scheduleDailyExternalAutoFetch();
    }
  }, 30000);
}

function setFilter(filterType) {
  state.currentFilter = filterType;

  if (filterType === 'daily25') {
    state.filteredQuotes = [...state.daily25Quotes];
  } else if (filterType === 'all') {
    state.filteredQuotes = [...ACTIVE_CATALOG];
  } else {
    state.filteredQuotes = ACTIVE_CATALOG.filter(q => q.author.includes(filterType));
  }

  state.currentIndex = 0;
  
  document.querySelectorAll('.filter-btn').forEach(btn => {
    if (btn.dataset.filter === filterType) {
      btn.classList.add('active-filter');
    } else {
      btn.classList.remove('active-filter');
    }
  });

  updateModeBadge();
  renderCard('fade');
}

function updateModeBadge() {
  const badgeEl = document.getElementById('modeIndicatorBadge');
  if (!badgeEl) return;

  if (state.currentFilter === 'daily25') {
    badgeEl.textContent = "📅 오늘의 25선 (매일 자정 자동 갱신)";
    badgeEl.classList.add('bg-amber-500/10', 'text-amber-700', 'dark:text-amber-300');
  } else if (state.currentFilter === 'all') {
    badgeEl.textContent = `📚 전체 지혜 아카이브 (총 ${ACTIVE_CATALOG.length}선)`;
    badgeEl.classList.remove('bg-amber-500/10', 'text-amber-700', 'dark:text-amber-300');
  } else {
    const currentCount = state.filteredQuotes.length;
    badgeEl.textContent = `🏛️ ${state.currentFilter}의 지혜 (총 ${currentCount}선)`;
    badgeEl.classList.remove('bg-amber-500/10', 'text-amber-700', 'dark:text-amber-300');
  }
}

function renderCurrentView() {
  if (state.currentFilter === 'daily25') {
    state.daily25Quotes = generateDaily25Quotes();
    state.filteredQuotes = [...state.daily25Quotes];
  } else if (state.currentFilter === 'all') {
    state.filteredQuotes = [...ACTIVE_CATALOG];
  } else {
    state.filteredQuotes = ACTIVE_CATALOG.filter(q => q.author.includes(state.currentFilter));
  }
  updateDynamicTabCounts();
  renderCard();
}

function renderCard(direction = null) {
  const quote = state.filteredQuotes[state.currentIndex];
  if (!quote) return;

  const cardContainer = document.getElementById('quoteCard');
  if (!cardContainer) return;

  cardContainer.classList.remove('slide-in-right', 'slide-in-left', 'fade-in');
  void cardContainer.offsetWidth;
  if (direction === 'next') cardContainer.classList.add('slide-in-right');
  else if (direction === 'prev') cardContainer.classList.add('slide-in-left');
  else cardContainer.classList.add('fade-in');

  const pInfo = PHILOSOPHER_INFO[quote.author] || {
    badge: quote.era || "스토아 철학자",
    icon: "📖",
    accentColor: "from-stone-600 to-stone-800"
  };

  const fontCls = FONT_SIZES[state.fontSizeLevel];

  document.getElementById('cardThemeBadge').textContent = quote.theme || "지혜";
  document.getElementById('cardAuthorIcon').textContent = pInfo.icon;
  document.getElementById('cardAuthorName').textContent = quote.author;
  document.getElementById('cardAuthorEn').textContent = quote.authorEn || "";
  document.getElementById('cardWorkName').textContent = quote.work || "";
  
  const quoteTextEl = document.getElementById('cardQuoteText');
  quoteTextEl.textContent = `"${quote.quote}"`;
  quoteTextEl.className = `font-serif font-semibold leading-relaxed tracking-tight quote-text ${fontCls.quote}`;

  document.getElementById('cardTitleText').textContent = quote.title;

  const commentaryEl = document.getElementById('cardCommentaryText');
  commentaryEl.textContent = quote.commentary;
  commentaryEl.className = `leading-relaxed commentary-text ${fontCls.commentary}`;

  const actionEl = document.getElementById('cardActionText');
  actionEl.textContent = quote.dailyAction;
  actionEl.className = `italic leading-relaxed ${fontCls.action}`;

  document.getElementById('pageIndicator').textContent = `${state.currentIndex + 1} / ${state.filteredQuotes.length}`;
  
  const isBookmarked = state.bookmarks.includes(quote.id);
  const bookmarkIcon = document.getElementById('bookmarkIcon');
  if (bookmarkIcon) {
    if (isBookmarked) {
      bookmarkIcon.classList.add('fill-current', 'text-amber-500');
    } else {
      bookmarkIcon.classList.remove('fill-current', 'text-amber-500');
    }
  }

  const scrollableBody = document.getElementById('cardScrollBody');
  if (scrollableBody) scrollableBody.scrollTop = 0;
}

// -------------------------------------------------------------
// [5] 모달 및 대화상자 인터랙션
// -------------------------------------------------------------

// 동적 큐레이션 엔진 관리 모달 열기
function openEngineModal() {
  const modal = document.getElementById('engineModal');
  if (!modal) return;

  const totalEl = document.getElementById('engineTotalCount');
  if (totalEl) totalEl.textContent = ACTIVE_CATALOG.length;

  const existingIds = new Set(ACTIVE_CATALOG.map(q => q.id));
  const poolCount = (typeof EXTENDED_QUOTE_POOL !== 'undefined') 
    ? EXTENDED_QUOTE_POOL.filter(q => !existingIds.has(q.id)).length
    : 0;

  const poolEl = document.getElementById('enginePoolCount');
  if (poolEl) poolEl.textContent = poolCount;

  renderExternalConfigUI();
  modal.classList.remove('hidden');
}

function closeEngineModal() {
  const modal = document.getElementById('engineModal');
  if (modal) modal.classList.add('hidden');
}

// 나만의 명언 추가 모달 열기
function openAddQuoteModal() {
  const modal = document.getElementById('addQuoteModal');
  if (modal) modal.classList.remove('hidden');
}

function closeAddQuoteModal() {
  const modal = document.getElementById('addQuoteModal');
  if (modal) modal.classList.add('hidden');
}

function handleAddQuoteSubmit(event) {
  event.preventDefault();
  const author = document.getElementById('newQuoteAuthor').value;
  const quote = document.getElementById('newQuoteText').value;
  const title = document.getElementById('newQuoteTitle').value;
  const commentary = document.getElementById('newQuoteCommentary').value;
  const work = document.getElementById('newQuoteWork').value;

  if (!quote.trim()) {
    alert("명언 내용을 입력해주세요.");
    return;
  }

  addNewUserCustomQuote({
    author: author || "마르쿠스 아우렐리우스",
    title: title || "가슴에 새긴 지혜",
    quote: quote,
    commentary: commentary || "일상 속에서 마음의 중심을 잡아주는 소중한 성찰입니다.",
    work: work || "나만의 명언록"
  });

  // 폼 초기화
  document.getElementById('addQuoteForm').reset();
}

// -------------------------------------------------------------
// [6] 네비게이션 & 제스처 & 유틸리티
// -------------------------------------------------------------

function nextQuote() {
  if (state.currentIndex < state.filteredQuotes.length - 1) {
    state.currentIndex++;
  } else {
    state.currentIndex = 0;
  }
  playGentleChime();
  renderCard('next');
}

function prevQuote() {
  if (state.currentIndex > 0) {
    state.currentIndex--;
  } else {
    state.currentIndex = state.filteredQuotes.length - 1;
  }
  playGentleChime();
  renderCard('prev');
}

function randomQuote() {
  if (state.filteredQuotes.length <= 1) return;
  let newIdx;
  do {
    newIdx = Math.floor(Math.random() * state.filteredQuotes.length);
  } while (newIdx === state.currentIndex);
  state.currentIndex = newIdx;
  playGentleChime();
  renderCard('fade');
  showToast("랜덤 철학 명언으로 이동했습니다.");
}

function goToTodayQuote() {
  setFilter('daily25');
  state.currentIndex = 0;
  playGentleChime();
  renderCard('fade');
  showToast("오늘 날짜의 25개 지혜 1번으로 이동했습니다.");
}

function toggleBookmark() {
  const currentQuote = state.filteredQuotes[state.currentIndex];
  if (!currentQuote) return;

  const idx = state.bookmarks.indexOf(currentQuote.id);
  if (idx > -1) {
    state.bookmarks.splice(idx, 1);
    showToast("보관함에서 제거되었습니다.");
  } else {
    state.bookmarks.push(currentQuote.id);
    showToast("명언을 보관함에 담았습니다.");
  }

  localStorage.setItem('stoic_bookmarks', JSON.stringify(state.bookmarks));
  updateBookmarkCount();
  renderCard();
  scheduleFirebaseSync();
}

function updateBookmarkCount() {
  const countEl = document.getElementById('bookmarkCountBadge');
  if (countEl) {
    countEl.textContent = state.bookmarks.length;
    countEl.style.display = state.bookmarks.length > 0 ? 'inline-flex' : 'none';
  }
}

function getBookmarkedQuotes() {
  const catalogById = new Map(ACTIVE_CATALOG.map(q => [q.id, q]));
  return state.bookmarks
    .map(id => catalogById.get(id))
    .filter(Boolean);
}

function openBookmarksModal() {
  const modal = document.getElementById('bookmarkModal');
  const deckView = document.getElementById('bookmarkDeckView');
  const readerView = document.getElementById('bookmarkReaderView');
  if (!modal || !deckView || !readerView) return;

  state.bookmarkedList = getBookmarkedQuotes();
  state.bookmarkViewMode = 'deck';

  readerView.classList.add('hidden');
  deckView.classList.remove('hidden');
  renderBookmarkDeck();
  modal.classList.remove('hidden');
}

function renderBookmarkDeck(scrollToIdx = 0) {
  const listEl = document.getElementById('bookmarkListContainer');
  const dotsEl = document.getElementById('bookmarkDotsContainer');
  const countBadge = document.getElementById('bookmarkDeckCount');
  if (!listEl) return;

  state.bookmarkedList = getBookmarkedQuotes();
  const bookmarkedQuotes = state.bookmarkedList;

  if (countBadge) {
    countBadge.textContent = `${bookmarkedQuotes.length}선`;
  }

  listEl.innerHTML = '';
  if (dotsEl) dotsEl.innerHTML = '';

  if (bookmarkedQuotes.length === 0) {
    listEl.innerHTML = `
      <div class="text-center py-14 px-6">
        <span class="text-4xl block mb-2.5">⭐</span>
        <p class="font-serif font-semibold text-sm" style="color: var(--text-primary)">아직 보관된 명언이 없습니다.</p>
        <p class="text-xs mt-1.5 leading-relaxed" style="color: var(--text-muted)">마음에 드는 명언 카드 우측 상단의 별표를 눌러<br>나만의 철학 서재에 간직해보세요.</p>
      </div>
    `;
    return;
  }

  const carousel = document.createElement('div');
  carousel.id = 'bookmarkCarousel';
  carousel.className = 'bookmark-carousel no-scrollbar';

  bookmarkedQuotes.forEach((q, idx) => {
    const pInfo = PHILOSOPHER_INFO[q.author] || { icon: '📖' };
    const card = document.createElement('div');
    card.className = 'bookmark-preview-card' + (idx === scrollToIdx ? ' is-centered' : '');
    card.dataset.index = idx;

    card.innerHTML = `
      <div>
        <div class="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b" style="border-color: var(--border-color)">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="text-base flex-shrink-0">${pInfo.icon}</span>
            <span class="text-xs font-bold truncate" style="color: var(--text-primary)">${q.author}</span>
          </div>
          <div class="flex items-center gap-1 flex-shrink-0">
            <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full" style="background-color: var(--accent-bg); color: var(--accent-color)">${q.theme || '지혜'}</span>
            <button type="button" data-remove-id="${q.id}" title="즐겨찾기 해제" class="p-1 rounded-full text-amber-500 hover:opacity-75 transition">
              <svg class="w-3.5 h-3.5 fill-current" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"></path>
              </svg>
            </button>
          </div>
        </div>
        <p class="font-serif font-semibold text-[15px] leading-relaxed line-clamp-5" style="color: var(--text-primary)">"${q.quote}"</p>
      </div>

      <div class="pt-3 mt-3 border-t" style="border-color: var(--border-color)">
        <div class="flex items-center justify-between gap-2 mb-1">
          <span class="text-[11px] font-bold truncate" style="color: var(--accent-color)">${q.title}</span>
          <span class="text-[10px] font-mono flex-shrink-0" style="color: var(--text-muted)">${idx + 1} / ${bookmarkedQuotes.length}</span>
        </div>
        <div class="flex items-center justify-between gap-2">
          <span class="text-[10px] truncate" style="color: var(--text-muted)">${q.work || ''}</span>
          <span class="text-[10px] font-semibold flex-shrink-0" style="color: var(--accent-color)">터치하여 확대 ↗</span>
        </div>
      </div>
    `;

    // 즐겨찾기 해제 버튼 클릭 시 확대 방지
    const removeBtn = card.querySelector('[data-remove-id]');
    if (removeBtn) {
      removeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        removeBookmarkById(q.id, Math.max(0, Math.min(idx, bookmarkedQuotes.length - 2)));
      });
    }

    // 카드 터치 시 확대하며 즐겨찾기 전용 스와이프 리더 열기
    card.addEventListener('click', () => {
      openBookmarkReader(idx);
    });

    carousel.appendChild(card);

    if (dotsEl) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'bookmark-dot' + (idx === scrollToIdx ? ' active' : '');
      dot.setAttribute('aria-label', `${idx + 1}번 즐겨찾기 카드로 이동`);
      dot.addEventListener('click', () => {
        card.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      });
      dotsEl.appendChild(dot);
    }
  });

  // 가로 스크롤 시 중앙 카드 및 페이지네이션 도트 동기화
  let scrollTimer = null;
  carousel.addEventListener('scroll', () => {
    if (scrollTimer) cancelAnimationFrame(scrollTimer);
    scrollTimer = requestAnimationFrame(() => {
      const cards = carousel.querySelectorAll('.bookmark-preview-card');
      const dots = dotsEl ? dotsEl.querySelectorAll('.bookmark-dot') : [];
      const carouselRect = carousel.getBoundingClientRect();
      const centerX = carouselRect.left + carouselRect.width / 2;

      let closestIdx = 0;
      let minDist = Infinity;
      cards.forEach((c, i) => {
        const r = c.getBoundingClientRect();
        const dist = Math.abs((r.left + r.width / 2) - centerX);
        if (dist < minDist) {
          minDist = dist;
          closestIdx = i;
        }
      });

      cards.forEach((c, i) => c.classList.toggle('is-centered', i === closestIdx));
      dots.forEach((d, i) => d.classList.toggle('active', i === closestIdx));
    });
  }, { passive: true });

  listEl.appendChild(carousel);

  // 지정된 인덱스로 부드럽게 위치 맞추기
  if (scrollToIdx > 0 && scrollToIdx < bookmarkedQuotes.length) {
    requestAnimationFrame(() => {
      const targetCard = carousel.children[scrollToIdx];
      if (targetCard) {
        targetCard.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
      }
    });
  }
}

function removeBookmarkById(quoteId, nextDeckIdx = 0) {
  const idx = state.bookmarks.indexOf(quoteId);
  if (idx > -1) {
    state.bookmarks.splice(idx, 1);
    localStorage.setItem('stoic_bookmarks', JSON.stringify(state.bookmarks));
    updateBookmarkCount();
    renderCard();
    scheduleFirebaseSync();
    showToast("보관함에서 제거되었습니다.");
  }
  renderBookmarkDeck(nextDeckIdx);
}

function openBookmarkReader(index) {
  state.bookmarkedList = getBookmarkedQuotes();
  if (state.bookmarkedList.length === 0) return;

  state.favCurrentIndex = Math.max(0, Math.min(index, state.bookmarkedList.length - 1));
  state.bookmarkViewMode = 'reader';

  const deckView = document.getElementById('bookmarkDeckView');
  const readerView = document.getElementById('bookmarkReaderView');
  if (deckView) deckView.classList.add('hidden');
  if (readerView) readerView.classList.remove('hidden');

  playGentleChime();
  renderFavCard('expand');
}

function renderFavCard(direction = null) {
  const quote = state.bookmarkedList[state.favCurrentIndex];
  if (!quote) return;

  const cardContainer = document.getElementById('favQuoteCard');
  if (!cardContainer) return;

  cardContainer.classList.remove('slide-in-right', 'slide-in-left', 'fade-in', 'fav-expand-in');
  void cardContainer.offsetWidth;
  if (direction === 'next') cardContainer.classList.add('slide-in-right');
  else if (direction === 'prev') cardContainer.classList.add('slide-in-left');
  else if (direction === 'expand') cardContainer.classList.add('fav-expand-in');
  else cardContainer.classList.add('fade-in');

  const pInfo = PHILOSOPHER_INFO[quote.author] || {
    badge: quote.era || "스토아 철학자",
    icon: "📖"
  };
  const fontCls = FONT_SIZES[state.fontSizeLevel];

  document.getElementById('favCardThemeBadge').textContent = quote.theme || "지혜";
  document.getElementById('favCardAuthorIcon').textContent = pInfo.icon;
  document.getElementById('favCardAuthorName').textContent = quote.author;
  document.getElementById('favCardAuthorEn').textContent = quote.authorEn || "";
  document.getElementById('favCardWorkName').textContent = quote.work || "";

  const quoteTextEl = document.getElementById('favCardQuoteText');
  quoteTextEl.textContent = `"${quote.quote}"`;
  quoteTextEl.className = `font-serif font-semibold leading-relaxed tracking-tight quote-text ${fontCls.quote}`;

  document.getElementById('favCardTitleText').textContent = quote.title;

  const commentaryEl = document.getElementById('favCardCommentaryText');
  commentaryEl.textContent = quote.commentary;
  commentaryEl.className = `leading-relaxed commentary-text ${fontCls.commentary}`;

  const actionEl = document.getElementById('favCardActionText');
  actionEl.textContent = quote.dailyAction;
  actionEl.className = `italic leading-relaxed ${fontCls.action}`;

  const total = state.bookmarkedList.length;
  const current = state.favCurrentIndex + 1;
  document.getElementById('favPageIndicator').textContent = `${current} / ${total}`;
  const badgeEl = document.getElementById('favReaderBadge');
  if (badgeEl) badgeEl.textContent = `⭐ 즐겨찾기 ${current} / ${total}`;

  const scrollableBody = document.getElementById('favCardScrollBody');
  if (scrollableBody) scrollableBody.scrollTop = 0;
}

function nextFavQuote() {
  if (state.bookmarkedList.length <= 1) return;
  state.favCurrentIndex = (state.favCurrentIndex + 1) % state.bookmarkedList.length;
  playGentleChime();
  renderFavCard('next');
}

function prevFavQuote() {
  if (state.bookmarkedList.length <= 1) return;
  state.favCurrentIndex = (state.favCurrentIndex - 1 + state.bookmarkedList.length) % state.bookmarkedList.length;
  playGentleChime();
  renderFavCard('prev');
}

function backToBookmarkDeck() {
  const deckView = document.getElementById('bookmarkDeckView');
  const readerView = document.getElementById('bookmarkReaderView');
  if (readerView) readerView.classList.add('hidden');
  if (deckView) deckView.classList.remove('hidden');

  state.bookmarkViewMode = 'deck';
  renderBookmarkDeck(state.favCurrentIndex);
}

function removeCurrentFavBookmark() {
  const currentQuote = state.bookmarkedList[state.favCurrentIndex];
  if (!currentQuote) return;

  const idx = state.bookmarks.indexOf(currentQuote.id);
  if (idx > -1) {
    state.bookmarks.splice(idx, 1);
    localStorage.setItem('stoic_bookmarks', JSON.stringify(state.bookmarks));
    updateBookmarkCount();
    renderCard();
    scheduleFirebaseSync();
    showToast("보관함에서 제거되었습니다.");
  }

  state.bookmarkedList = getBookmarkedQuotes();
  if (state.bookmarkedList.length === 0) {
    backToBookmarkDeck();
  } else {
    state.favCurrentIndex = Math.min(state.favCurrentIndex, state.bookmarkedList.length - 1);
    renderFavCard('fade');
  }
}

function copyCurrentFavQuote() {
  const q = state.bookmarkedList[state.favCurrentIndex];
  if (!q) return;

  const copyText = `[데일리 필로소피 - ${q.author}]\n\n"${q.quote}"\n\n📌 ${q.title}\n${q.commentary}\n\n💡 오늘의 실천: ${q.dailyAction}\n\n- 출처: ${q.work}`;

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(copyText).then(() => {
      showToast("명언과 해설이 클립보드에 복사되었습니다!");
    }).catch(() => fallbackCopy(copyText));
  } else {
    fallbackCopy(copyText);
  }
}

function handleBookmarkBackdropClick(event) {
  if (event.target && event.target.id === 'bookmarkModal') {
    closeBookmarksModal();
  }
}

function closeBookmarksModal() {
  const modal = document.getElementById('bookmarkModal');
  const deckView = document.getElementById('bookmarkDeckView');
  const readerView = document.getElementById('bookmarkReaderView');
  if (modal) modal.classList.add('hidden');
  if (readerView) readerView.classList.add('hidden');
  if (deckView) deckView.classList.remove('hidden');
  state.bookmarkViewMode = 'closed';
}

function copyCurrentQuote() {
  const q = state.filteredQuotes[state.currentIndex];
  if (!q) return;

  const copyText = `[데일리 필로소피 - ${q.author}]\n\n"${q.quote}"\n\n📌 ${q.title}\n${q.commentary}\n\n💡 오늘의 실천: ${q.dailyAction}\n\n- 출처: ${q.work}`;

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(copyText).then(() => {
      showToast("명언과 해설이 클립보드에 복사되었습니다!");
    }).catch(() => fallbackCopy(copyText));
  } else {
    fallbackCopy(copyText);
  }
}

function fallbackCopy(text) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
  showToast("명언과 해설이 복사되었습니다!");
}

function showToast(message) {
  const toast = document.getElementById('toastNotification');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.remove('opacity-0', 'pointer-events-none');
  toast.classList.add('opacity-100');
  setTimeout(() => {
    toast.classList.remove('opacity-100');
    toast.classList.add('opacity-0', 'pointer-events-none');
  }, 2600);
}

function applyTheme(themeName, skipCloud = false) {
  state.currentTheme = themeName;
  localStorage.setItem('stoic_theme', themeName);
  
  const root = document.documentElement;
  root.classList.remove('theme-parchment', 'theme-dark', 'theme-slate');
  root.classList.add(`theme-${themeName}`);

  if (themeName === 'dark') {
    document.body.classList.add('dark');
  } else {
    document.body.classList.remove('dark');
  }

  if (!skipCloud && typeof scheduleFirebaseSync === 'function') {
    scheduleFirebaseSync();
  }
}

function cycleTheme() {
  const themes = ['parchment', 'dark', 'slate'];
  const nextIdx = (themes.indexOf(state.currentTheme) + 1) % themes.length;
  applyTheme(themes[nextIdx]);
  const themeNames = { parchment: "양장본 파피루스 테마", dark: "미드나잇 다크 테마", slate: "새벽 미니멀 테마" };
  showToast(`${themeNames[themes[nextIdx]]} 적용`);
}

function cycleFontSize() {
  state.fontSizeLevel = (state.fontSizeLevel + 1) % 3;
  localStorage.setItem('stoic_fontsize', state.fontSizeLevel);
  const labels = ["글자 크기: 작게", "글자 크기: 보통", "글자 크기: 크게"];
  showToast(labels[state.fontSizeLevel]);
  renderCard();
  scheduleFirebaseSync();
}

function toggleSound() {
  state.soundEnabled = !state.soundEnabled;
  localStorage.setItem('stoic_sound', state.soundEnabled);
  showToast(state.soundEnabled ? "명상 차임벨 소리 켜짐 🔔" : "효과음 꺼짐 🔕");
  if (state.soundEnabled) playGentleChime();
  scheduleFirebaseSync();
}

function playGentleChime() {
  if (!state.soundEnabled) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const freqs = [369.99, 739.99, 1109.98];
    const gainNode = ctx.createGain();
    gainNode.connect(ctx.destination);
    gainNode.gain.setValueAtTime(0.08, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.8);

    freqs.forEach(f => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, ctx.currentTime);
      osc.connect(gainNode);
      osc.start();
      osc.stop(ctx.currentTime + 1.8);
    });
  } catch (e) {}
}

const FONT_SIZES = [
  { quote: 'text-base sm:text-lg', commentary: 'text-xs', action: 'text-[11px]' },
  { quote: 'text-lg sm:text-xl', commentary: 'text-sm', action: 'text-xs' },
  { quote: 'text-xl sm:text-2xl', commentary: 'text-base', action: 'text-sm' }
];

function getFormattedToday() {
  const now = new Date();
  const options = { month: 'long', day: 'numeric', weekday: 'short' };
  return now.toLocaleDateString('ko-KR', options);
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js')
        .then((reg) => console.log('SW Registered:', reg.scope))
        .catch((err) => console.log('SW Error:', err));
    });
  }
}

function setupEventListeners() {
  const cardArea = document.getElementById('swipeArea');
  if (cardArea) {
    cardArea.addEventListener('touchstart', (e) => {
      state.touchStartX = e.changedTouches[0].screenX;
      state.touchStartY = e.changedTouches[0].screenY;
    }, { passive: true });

    cardArea.addEventListener('touchend', (e) => {
      state.touchEndX = e.changedTouches[0].screenX;
      state.touchEndY = e.changedTouches[0].screenY;
      handleSwipe();
    }, { passive: true });
  }

  const favArea = document.getElementById('favSwipeArea');
  if (favArea) {
    favArea.addEventListener('touchstart', (e) => {
      e.stopPropagation();
      state.favTouchStartX = e.changedTouches[0].screenX;
      state.favTouchStartY = e.changedTouches[0].screenY;
    }, { passive: true });

    favArea.addEventListener('touchend', (e) => {
      e.stopPropagation();
      state.favTouchEndX = e.changedTouches[0].screenX;
      state.favTouchEndY = e.changedTouches[0].screenY;
      handleFavSwipe();
    }, { passive: true });
  }

  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      if (e.key === 'Escape') {
        closeFirebaseModal();
        closeAddQuoteModal();
      }
      return;
    }

    const fbModal = document.getElementById('fbAccountModal');
    if (fbModal && !fbModal.classList.contains('hidden')) {
      if (e.key === 'Escape') closeFirebaseModal();
      return;
    }

    if (state.bookmarkViewMode === 'reader') {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        nextFavQuote();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevFavQuote();
      } else if (e.key === 'Escape') {
        backToBookmarkDeck();
      }
      return;
    }

    if (state.bookmarkViewMode === 'deck') {
      if (e.key === 'Escape') {
        closeBookmarksModal();
      }
      return;
    }

    if (e.key === 'ArrowRight' || e.key === 'Space') {
      nextQuote();
    } else if (e.key === 'ArrowLeft') {
      prevQuote();
    }
  });
}

function handleFavSwipe() {
  const diffX = state.favTouchEndX - state.favTouchStartX;
  const diffY = state.favTouchEndY - state.favTouchStartY;

  if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 45) {
    if (diffX < 0) {
      nextFavQuote();
    } else {
      prevFavQuote();
    }
  }
}

function handleSwipe() {
  const diffX = state.touchEndX - state.touchStartX;
  const diffY = state.touchEndY - state.touchStartY;

  if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 45) {
    if (diffX < 0) {
      nextQuote();
    } else {
      prevQuote();
    }
  }
}

// -------------------------------------------------------------
// [7] Firebase 클라우드 자동동기화 (HaruTodo / WalkLog 동일 프로젝트)
// -------------------------------------------------------------

const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyC2NldXqWXiAXWoekIJBFnNuxy6LJVm_xo',
  authDomain: 'harutodo-bf5c7.firebaseapp.com',
  projectId: 'harutodo-bf5c7',
  storageBucket: 'harutodo-bf5c7.firebasestorage.app',
  messagingSenderId: '638228683055',
  appId: '1:638228683055:web:67a7b6f007a54d86d7e9da'
};

const FB_PENDING_KEY = 'dailystoic-fb-pending-v1';
const FB_SYNCED_UID_KEY = 'dailystoic-fb-synced-uid-v1';

let fbApp = null;
let fbAuth = null;
let fbDb = null;
let fbUser = null;
let fbReady = false;
let fbInitialized = false;
let fbApplyingRemote = false;
let fbSaving = false;
let fbSaveQueued = false;
let fbSyncTimer = null;
let fbLastRefreshAt = 0;
let fbUnsubs = [];
let fbSyncedQuotes = new Map();
let fbSyncedMetaJson = '';
let fbLastCloudStatus = '';
let fbPendingSync = localStorage.getItem(FB_PENDING_KEY) === '1';

function setFbPendingSync(flag) {
  fbPendingSync = Boolean(flag);
  try {
    if (fbPendingSync) localStorage.setItem(FB_PENDING_KEY, '1');
    else localStorage.removeItem(FB_PENDING_KEY);
  } catch {}
}

function fbQuoteDocId(id) {
  return String(id || '').replace(/[\/.#$\[\]]/g, '_');
}

function fbUserRef() {
  if (!fbDb || !fbUser) return null;
  return fbDb.collection('haru_users').doc(fbUser.uid);
}

function fbClearUnsubs() {
  fbUnsubs.forEach((fn) => {
    try { fn(); } catch {}
  });
  fbUnsubs = [];
}

function firebaseErrorMsg(err) {
  const code = String((err && err.code) || '');
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) {
    return '이메일 또는 비밀번호가 올바르지 않아요.';
  }
  if (code.includes('email-already-in-use')) {
    return '이미 가입된 이메일입니다. [로그인]을 눌러 주세요.';
  }
  if (code.includes('weak-password')) {
    return '비밀번호는 6자 이상으로 설정해 주세요.';
  }
  if (code.includes('invalid-email')) {
    return '올바른 이메일 형식을 입력해 주세요.';
  }
  if (code.includes('network-request-failed')) {
    return 'Firebase 서버에 연결하지 못했어요. 네트워크를 확인해 주세요.';
  }
  return (err && err.message) || 'Firebase 로그인 중 오류가 발생했어요.';
}

function openFirebaseModal() {
  const modal = document.getElementById('fbAccountModal');
  const errEl = document.getElementById('fbAuthError');
  if (errEl) errEl.textContent = '';
  updateFirebaseUI();
  if (modal) modal.classList.remove('hidden');
}

function closeFirebaseModal() {
  const modal = document.getElementById('fbAccountModal');
  if (modal) modal.classList.add('hidden');
}

function updateFirebaseUI(statusNote) {
  if (statusNote) fbLastCloudStatus = statusNote;
  const headerBtn = document.getElementById('btnFirebaseAccount');
  const dotEl = document.getElementById('fbConnectedDot');
  const authForm = document.getElementById('fbAuthForm');
  const loggedInView = document.getElementById('fbLoggedInView');
  const emailEl = document.getElementById('fbUserEmailText');
  const detailEl = document.getElementById('fbSyncDetailText');
  const summaryEl = document.getElementById('fbSyncSummaryCount');

  const connected = Boolean(fbReady && fbUser);
  if (headerBtn) {
    headerBtn.style.color = connected ? 'var(--accent-color)' : 'var(--text-secondary)';
    headerBtn.title = connected
      ? `Firebase 연결됨 (${fbUser.email || ''})`
      : 'Firebase 클라우드 자동동기화 (로그인 필요)';
  }
  if (dotEl) {
    dotEl.classList.toggle('hidden', !connected);
  }
  if (authForm && loggedInView) {
    authForm.classList.toggle('hidden', connected);
    loggedInView.classList.toggle('hidden', !connected);
  }
  if (emailEl && connected) {
    emailEl.textContent = fbUser.email || fbUser.uid;
  }
  if (detailEl && connected) {
    detailEl.textContent = fbLastCloudStatus || '실시간 자동동기화 활성';
  }
  if (summaryEl && connected) {
    const customCount = ACTIVE_CATALOG.filter(q => q.isCustom || q.id > 150).length;
    summaryEl.textContent = `즐겨찾기 ${state.bookmarks.length} · 확장 명언 ${customCount}`;
  }
}

function fbBuildMetaObj() {
  return {
    bookmarks: [...state.bookmarks],
    theme: state.currentTheme,
    fontSizeLevel: state.fontSizeLevel,
    soundEnabled: state.soundEnabled,
    externalPhilosophers: [...extConfig.philosophers],
    externalCustomPhilosophers: [...extConfig.customPhilosophers],
    externalDailyCount: extConfig.dailyCount,
    externalAutoEnabled: extConfig.autoEnabled
  };
}

function fbApplyMetaObj(obj, mergeBookmarks = false) {
  if (!obj || typeof obj !== 'object') return false;
  let changed = false;

  if (Array.isArray(obj.bookmarks)) {
    const nextBookmarks = mergeBookmarks
      ? Array.from(new Set([...obj.bookmarks, ...state.bookmarks]))
      : [...obj.bookmarks];
    if (JSON.stringify(nextBookmarks) !== JSON.stringify(state.bookmarks)) {
      state.bookmarks = nextBookmarks;
      localStorage.setItem('stoic_bookmarks', JSON.stringify(state.bookmarks));
      updateBookmarkCount();
      changed = true;
    }
  }

  if (obj.theme && obj.theme !== state.currentTheme) {
    applyTheme(obj.theme, true);
    changed = true;
  }

  if (typeof obj.fontSizeLevel === 'number' && obj.fontSizeLevel !== state.fontSizeLevel) {
    state.fontSizeLevel = obj.fontSizeLevel;
    localStorage.setItem('stoic_fontsize', state.fontSizeLevel);
    changed = true;
  }

  if (typeof obj.soundEnabled === 'boolean' && obj.soundEnabled !== state.soundEnabled) {
    state.soundEnabled = obj.soundEnabled;
    localStorage.setItem('stoic_sound', state.soundEnabled);
    changed = true;
  }

  if (Array.isArray(obj.externalPhilosophers)) {
    const nextPhils = mergeBookmarks
      ? Array.from(new Set([...obj.externalPhilosophers, ...extConfig.philosophers]))
      : [...obj.externalPhilosophers];
    if (JSON.stringify(nextPhils) !== JSON.stringify(extConfig.philosophers)) {
      extConfig.philosophers = nextPhils;
      changed = true;
    }
  }

  if (Array.isArray(obj.externalCustomPhilosophers)) {
    const nextCustom = mergeBookmarks
      ? Array.from(new Set([...obj.externalCustomPhilosophers, ...extConfig.customPhilosophers]))
      : [...obj.externalCustomPhilosophers];
    if (JSON.stringify(nextCustom) !== JSON.stringify(extConfig.customPhilosophers)) {
      extConfig.customPhilosophers = nextCustom;
      changed = true;
    }
  }

  if (typeof obj.externalDailyCount === 'number' && obj.externalDailyCount !== extConfig.dailyCount) {
    extConfig.dailyCount = obj.externalDailyCount;
    changed = true;
  }

  if (typeof obj.externalAutoEnabled === 'boolean' && obj.externalAutoEnabled !== extConfig.autoEnabled) {
    extConfig.autoEnabled = obj.externalAutoEnabled;
    changed = true;
  }

  if (changed) {
    saveExternalConfig(true);
    renderExternalConfigUI();
  }

  return changed;
}

async function fbCommitOps(ops) {
  if (!fbDb || !ops.length) return;
  const CHUNK = 400;
  for (let i = 0; i < ops.length; i += CHUNK) {
    const batch = fbDb.batch();
    const slice = ops.slice(i, i + CHUNK);
    slice.forEach((op) => {
      if (op.type === 'delete') batch.delete(op.ref);
      else if (op.merge) batch.set(op.ref, op.data, { merge: true });
      else batch.set(op.ref, op.data);
    });
    await batch.commit();
  }
}

function scheduleFirebaseSync() {
  if (!fbReady || !fbUser || fbApplyingRemote) return;
  setFbPendingSync(true);
  clearTimeout(fbSyncTimer);
  fbSyncTimer = setTimeout(() => {
    fbSyncTimer = null;
    pushDiffToFirebase(false);
  }, 700);
}

async function pushDiffToFirebase(force = false) {
  if (!fbReady || !fbUser || (!fbInitialized && !force)) return false;
  if (!navigator.onLine) {
    setFbPendingSync(true);
    updateFirebaseUI('오프라인 (연결 시 자동 업로드)');
    return false;
  }
  if (fbSaving) {
    fbSaveQueued = true;
    return false;
  }

  fbSaving = true;
  updateFirebaseUI('클라우드 저장 중...');
  try {
    const uRef = fbUserRef();
    const quotesCol = uRef.collection('dailystoic_quotes');
    const metaRef = uRef.collection('dailystoic_meta').doc('state');
    const nowIso = new Date().toISOString();
    const ops = [];

    const nextQuotesMap = new Map();
    const customQuotes = ACTIVE_CATALOG.filter(q => q && (q.isCustom || q.id > 150));
    customQuotes.forEach((q) => {
      const docId = fbQuoteDocId(q.id);
      const payload = JSON.stringify(q);
      nextQuotesMap.set(docId, payload);
      if (fbSyncedQuotes.get(docId) !== payload) {
        ops.push({ type: 'set', ref: quotesCol.doc(docId), data: { payload, updatedAt: nowIso } });
      }
    });

    const metaJson = JSON.stringify(fbBuildMetaObj());
    if (metaJson !== fbSyncedMetaJson) {
      ops.push({ type: 'set', ref: metaRef, data: { payload: metaJson, updatedAt: nowIso } });
    }

    if (ops.length > 0) {
      await fbCommitOps(ops);
    }

    fbSyncedQuotes = nextQuotesMap;
    fbSyncedMetaJson = metaJson;
    setFbPendingSync(false);
    try { localStorage.setItem(FB_SYNCED_UID_KEY, fbUser.uid); } catch {}
    const tStr = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
    updateFirebaseUI(`자동동기화 완료 (${tStr})`);
    return true;
  } catch (err) {
    console.error('Firebase push error:', err);
    setFbPendingSync(true);
    updateFirebaseUI('동기화 대기 중 (재시도 예정)');
    return false;
  } finally {
    fbSaving = false;
    updateFirebaseUI();
    if (fbSaveQueued) {
      fbSaveQueued = false;
      setTimeout(() => pushDiffToFirebase(false), 300);
    }
  }
}

async function refreshFirebaseCloud(forceRender = false) {
  if (!fbDb || !fbUser) return false;
  const uRef = fbUserRef();
  try {
    updateFirebaseUI('클라우드 불러오는 중...');
    const [qSnap, mDoc] = await Promise.all([
      uRef.collection('dailystoic_quotes').get({ source: 'server' }).catch(() => uRef.collection('dailystoic_quotes').get()),
      uRef.collection('dailystoic_meta').doc('state').get({ source: 'server' }).catch(() => uRef.collection('dailystoic_meta').doc('state').get())
    ]);

    const srvQuotes = [];
    const nextQuotesMap = new Map();
    qSnap.forEach((doc) => {
      const pl = doc.data() && doc.data().payload;
      if (typeof pl === 'string') {
        try {
          const obj = JSON.parse(pl);
          if (obj && obj.id) {
            srvQuotes.push(obj);
            nextQuotesMap.set(doc.id, pl);
          }
        } catch {}
      }
    });

    const isFirstSyncForUid = localStorage.getItem(FB_SYNCED_UID_KEY) !== fbUser.uid;
    const shouldMergeLocal = isFirstSyncForUid || fbPendingSync;

    let catalogChanged = false;
    let metaChanged = false;

    fbApplyingRemote = true;
    try {
      // 클라우드 확장/커스텀 명언을 ACTIVE_CATALOG에 병합
      const existingIds = new Set(ACTIVE_CATALOG.map(q => q.id));
      srvQuotes.forEach((q) => {
        if (!existingIds.has(q.id)) {
          ACTIVE_CATALOG.push(q);
          existingIds.add(q.id);
          catalogChanged = true;
        }
      });

      if (catalogChanged) {
        saveCustomCatalog(true);
      }

      const mPayload = mDoc.exists ? (mDoc.data() && mDoc.data().payload) : '';
      if (typeof mPayload === 'string' && mPayload) {
        try {
          metaChanged = fbApplyMetaObj(JSON.parse(mPayload), shouldMergeLocal);
          fbSyncedMetaJson = mPayload;
        } catch {}
      }

      fbSyncedQuotes = nextQuotesMap;
    } finally {
      fbApplyingRemote = false;
    }

    fbInitialized = true;
    fbLastRefreshAt = Date.now();
    try { localStorage.setItem(FB_SYNCED_UID_KEY, fbUser.uid); } catch {}

    if (forceRender || catalogChanged || metaChanged) {
      renderCurrentView();
      if (state.bookmarkViewMode === 'deck') {
        renderBookmarkDeck(state.favCurrentIndex);
      } else if (state.bookmarkViewMode === 'reader') {
        state.bookmarkedList = getBookmarkedQuotes();
        if (state.bookmarkedList.length > 0) {
          state.favCurrentIndex = Math.min(state.favCurrentIndex, state.bookmarkedList.length - 1);
          renderFavCard();
        } else {
          backToBookmarkDeck();
        }
      }
    }

    if (shouldMergeLocal) {
      await pushDiffToFirebase(true);
    } else {
      const tStr = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
      updateFirebaseUI(`실시간 동기화 연결됨 (${tStr})`);
    }
    return true;
  } catch (err) {
    console.error('Firebase refresh error:', err);
    updateFirebaseUI('클라우드 불러오기 오류');
    return false;
  }
}

function subscribeFirebaseRealtime() {
  fbClearUnsubs();
  const uRef = fbUserRef();
  if (!uRef) return;
  const onErr = (err) => console.warn('Firebase realtime error:', err);

  fbUnsubs.push(
    uRef.collection('dailystoic_quotes').onSnapshot((snap) => {
      if (!fbInitialized || fbSaving || fbSyncTimer || (snap.metadata && snap.metadata.hasPendingWrites)) return;
      let changed = false;
      fbApplyingRemote = true;
      try {
        const existingIds = new Set(ACTIVE_CATALOG.map(q => q.id));
        snap.docChanges().forEach((chg) => {
          if (chg.type !== 'removed') {
            const docId = chg.doc.id;
            const pl = chg.doc.data() && chg.doc.data().payload;
            if (typeof pl === 'string' && pl !== fbSyncedQuotes.get(docId)) {
              try {
                const obj = JSON.parse(pl);
                if (obj && obj.id && !existingIds.has(obj.id)) {
                  ACTIVE_CATALOG.push(obj);
                  existingIds.add(obj.id);
                  changed = true;
                }
                fbSyncedQuotes.set(docId, pl);
              } catch {}
            }
          }
        });
        if (changed) saveCustomCatalog(true);
      } finally {
        fbApplyingRemote = false;
      }
      if (changed) {
        renderCurrentView();
        const tStr = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
        updateFirebaseUI(`실시간 동기화됨 (${tStr})`);
      }
    }, onErr)
  );

  fbUnsubs.push(
    uRef.collection('dailystoic_meta').doc('state').onSnapshot((doc) => {
      if (!fbInitialized || fbSaving || fbSyncTimer || !doc.exists || (doc.metadata && doc.metadata.hasPendingWrites)) return;
      const pl = doc.data() && doc.data().payload;
      if (typeof pl !== 'string' || pl === fbSyncedMetaJson) return;
      let changed = false;
      fbApplyingRemote = true;
      try {
        changed = fbApplyMetaObj(JSON.parse(pl), false);
        fbSyncedMetaJson = pl;
      } catch {} finally {
        fbApplyingRemote = false;
      }
      if (changed) {
        renderCard();
        if (state.bookmarkViewMode === 'deck') {
          renderBookmarkDeck(state.favCurrentIndex);
        }
        const tStr = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
        updateFirebaseUI(`실시간 동기화됨 (${tStr})`);
      }
    }, onErr)
  );
}

async function handleFirebaseLogin(event) {
  event.preventDefault();
  const email = (document.getElementById('fbEmailInput').value || '').trim();
  const pw = document.getElementById('fbPasswordInput').value || '';
  const errEl = document.getElementById('fbAuthError');
  if (errEl) errEl.textContent = '';

  if (!fbReady || !fbAuth) {
    showToast('Firebase 초기화 중입니다. 잠시 후 다시 시도해 주세요.');
    return;
  }

  try {
    await fbAuth.signInWithEmailAndPassword(email, pw);
    document.getElementById('fbPasswordInput').value = '';
    showToast('🔥 Firebase 로그인 완료! 클라우드 자동동기화를 시작합니다.');
  } catch (err) {
    if (errEl) errEl.textContent = firebaseErrorMsg(err);
  }
}

async function handleFirebaseSignup() {
  const email = (document.getElementById('fbEmailInput').value || '').trim();
  const pw = document.getElementById('fbPasswordInput').value || '';
  const errEl = document.getElementById('fbAuthError');
  if (errEl) errEl.textContent = '';

  if (!fbReady || !fbAuth) {
    showToast('Firebase 초기화 중입니다. 잠시 후 다시 시도해 주세요.');
    return;
  }
  if (!email || pw.length < 6) {
    if (errEl) errEl.textContent = '이메일과 6자 이상의 비밀번호를 입력해 주세요.';
    return;
  }

  try {
    await fbAuth.createUserWithEmailAndPassword(email, pw);
    document.getElementById('fbPasswordInput').value = '';
    showToast('🔥 계정을 만들고 클라우드 자동동기화를 시작했습니다!');
  } catch (err) {
    if (errEl) errEl.textContent = firebaseErrorMsg(err);
  }
}

async function manualFirebaseSync() {
  if (!fbUser) {
    showToast('먼저 Firebase에 로그인해 주세요.');
    return;
  }
  showToast('Firebase 클라우드와 동기화 중...');
  await refreshFirebaseCloud(true);
  await pushDiffToFirebase(true);
  showToast('🔥 Firebase 클라우드 동기화 완료!');
}

async function handleFirebaseLogout() {
  if (!fbAuth) return;
  try {
    fbClearUnsubs();
    await fbAuth.signOut();
    fbUser = null;
    fbInitialized = false;
    fbSyncedQuotes.clear();
    fbSyncedMetaJson = '';
    updateFirebaseUI('로그아웃됨');
    showToast('Firebase 로그아웃했습니다.');
  } catch (err) {
    showToast(firebaseErrorMsg(err));
  }
}

function initFirebase(attempt = 0) {
  if (!window.firebase || !window.firebase.auth || !window.firebase.firestore) {
    if (attempt < 15) {
      setTimeout(() => initFirebase(attempt + 1), 300);
    }
    return;
  }
  try {
    fbApp = window.firebase.apps.length ? window.firebase.app() : window.firebase.initializeApp(FIREBASE_CONFIG);
    fbAuth = window.firebase.auth();
    fbDb = window.firebase.firestore();
    fbReady = true;

    fbAuth.onAuthStateChanged(async (user) => {
      fbUser = user || null;
      fbInitialized = false;
      fbClearUnsubs();
      updateFirebaseUI();

      if (fbUser) {
        await refreshFirebaseCloud(true);
        subscribeFirebaseRealtime();
      }
    });

    window.addEventListener('online', () => {
      if (fbUser && fbPendingSync) {
        pushDiffToFirebase(true);
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && fbUser && Date.now() - fbLastRefreshAt > 20000) {
        refreshFirebaseCloud(false);
      }
    });

    updateFirebaseUI();
  } catch (err) {
    console.error('Firebase init error:', err);
  }
}

// -------------------------------------------------------------
// [8] 외부 철학자 일일 자동 수집 엔진 (한국어 위키인용집 연동)
// -------------------------------------------------------------

const EXTERNAL_PRESET_PHILOSOPHERS = [
  { name: "마르쿠스 아우렐리우스", en: "Marcus Aurelius", icon: "🏛️" },
  { name: "세네카", en: "Seneca", icon: "📜" },
  { name: "에픽테토스", en: "Epictetus", icon: "🕊️" },
  { name: "프리드리히 니체", en: "Friedrich Nietzsche", icon: "⚡" },
  { name: "아르투어 쇼펜하우어", en: "Arthur Schopenhauer", icon: "🕯️" },
  { name: "소크라테스", en: "Socrates", icon: "🦉" },
  { name: "플라톤", en: "Plato", icon: "🏺" },
  { name: "아리스토텔레스", en: "Aristotle", icon: "⚖️" },
  { name: "이마누엘 칸트", en: "Immanuel Kant", icon: "🧭" },
  { name: "미셸 드 몽테뉴", en: "Montaigne", icon: "✒️" },
  { name: "바뤼흐 스피노자", en: "Spinoza", icon: "💎" },
  { name: "노자", en: "Laozi", icon: "☯️" },
  { name: "알베르 카뮈", en: "Albert Camus", icon: "🌊" }
];

const EXT_CONFIG_KEY = 'stoic_external_config_v1';
const EXT_LAST_FETCH_KEY = 'stoic_external_last_fetch_date';

function loadExternalConfig() {
  const defaults = {
    philosophers: [
      "마르쿠스 아우렐리우스",
      "세네카",
      "에픽테토스",
      "프리드리히 니체",
      "아르투어 쇼펜하우어"
    ],
    customPhilosophers: [],
    dailyCount: 2,
    autoEnabled: true
  };
  try {
    const raw = localStorage.getItem(EXT_CONFIG_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      philosophers: Array.isArray(parsed.philosophers) && parsed.philosophers.length > 0 ? parsed.philosophers : defaults.philosophers,
      customPhilosophers: Array.isArray(parsed.customPhilosophers) ? parsed.customPhilosophers : [],
      dailyCount: Math.max(1, Math.min(5, parseInt(parsed.dailyCount || 2, 10))),
      autoEnabled: typeof parsed.autoEnabled === 'boolean' ? parsed.autoEnabled : true
    };
  } catch {
    return defaults;
  }
}

const extConfig = loadExternalConfig();
let isFetchingExternal = false;

function saveExternalConfig(skipCloud = false) {
  try {
    localStorage.setItem(EXT_CONFIG_KEY, JSON.stringify(extConfig));
  } catch {}
  if (!skipCloud && typeof scheduleFirebaseSync === 'function') {
    scheduleFirebaseSync();
  }
}

function renderExternalConfigUI(statusMessage = null) {
  const chipsEl = document.getElementById('externalPhilosopherChips');
  const toggleBtn = document.getElementById('btnToggleExternalAuto');
  const countSelect = document.getElementById('externalDailyCountSelect');
  const statusEl = document.getElementById('externalFetchStatusText');

  if (toggleBtn) {
    if (extConfig.autoEnabled) {
      toggleBtn.textContent = '매일 자동 ON';
      toggleBtn.style.backgroundColor = 'var(--accent-bg)';
      toggleBtn.style.color = 'var(--accent-color)';
      toggleBtn.style.borderColor = 'var(--accent-color)';
    } else {
      toggleBtn.textContent = '매일 자동 OFF';
      toggleBtn.style.backgroundColor = 'var(--bg-card)';
      toggleBtn.style.color = 'var(--text-muted)';
      toggleBtn.style.borderColor = 'var(--border-color)';
    }
  }

  if (countSelect) {
    countSelect.value = String(extConfig.dailyCount);
  }

  if (statusEl) {
    if (statusMessage) {
      statusEl.textContent = statusMessage;
    } else {
      const lastDate = localStorage.getItem(EXT_LAST_FETCH_KEY);
      statusEl.textContent = lastDate
        ? `마지막 외부 수집: ${lastDate} · 선택 철학자 ${extConfig.philosophers.length}명`
        : `한국어 위키인용집(ko.wikiquote.org) 연동 · 선택 철학자 ${extConfig.philosophers.length}명`;
    }
  }

  if (!chipsEl) return;
  chipsEl.innerHTML = '';

  const presetNames = new Set(EXTERNAL_PRESET_PHILOSOPHERS.map(p => p.name));
  const allCandidates = [
    ...EXTERNAL_PRESET_PHILOSOPHERS.map(p => ({ ...p, isCustom: false })),
    ...extConfig.customPhilosophers
      .filter(name => !presetNames.has(name))
      .map(name => ({ name, en: 'Philosopher', icon: '🌐', isCustom: true }))
  ];

  allCandidates.forEach((p) => {
    const active = extConfig.philosophers.includes(p.name);
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10.5px] font-medium border transition';
    if (active) {
      chip.style.backgroundColor = 'var(--accent-bg)';
      chip.style.color = 'var(--accent-color)';
      chip.style.borderColor = 'var(--accent-color)';
      chip.style.fontWeight = '700';
    } else {
      chip.style.backgroundColor = 'var(--bg-card)';
      chip.style.color = 'var(--text-secondary)';
      chip.style.borderColor = 'var(--border-color)';
    }

    chip.innerHTML = `<span>${p.icon}</span><span>${p.name}</span>${p.isCustom ? '<span data-remove-custom="1" class="ml-0.5 opacity-70 hover:opacity-100">×</span>' : ''}`;

    chip.addEventListener('click', (e) => {
      if (e.target && e.target.dataset && e.target.dataset.removeCustom) {
        e.stopPropagation();
        extConfig.customPhilosophers = extConfig.customPhilosophers.filter(n => n !== p.name);
        extConfig.philosophers = extConfig.philosophers.filter(n => n !== p.name);
        saveExternalConfig();
        renderExternalConfigUI();
        return;
      }
      toggleExternalPhilosopher(p.name);
    });

    chipsEl.appendChild(chip);
  });
}

function toggleExternalPhilosopher(name) {
  const idx = extConfig.philosophers.indexOf(name);
  if (idx > -1) {
    if (extConfig.philosophers.length <= 1) {
      showToast('최소 1명의 철학자는 선택되어 있어야 합니다.');
      return;
    }
    extConfig.philosophers.splice(idx, 1);
  } else {
    extConfig.philosophers.push(name);
  }
  saveExternalConfig();
  renderExternalConfigUI();
}

function addCustomExternalPhilosopher() {
  const input = document.getElementById('customPhilosopherInput');
  if (!input) return;
  const rawName = (input.value || '').trim();
  if (!rawName) return;

  if (!extConfig.customPhilosophers.includes(rawName) && !EXTERNAL_PRESET_PHILOSOPHERS.some(p => p.name === rawName)) {
    extConfig.customPhilosophers.push(rawName);
  }
  if (!extConfig.philosophers.includes(rawName)) {
    extConfig.philosophers.push(rawName);
  }
  input.value = '';
  saveExternalConfig();
  renderExternalConfigUI();
  showToast(`🌐 '${rawName}' 철학자가 외부 자동 수집 목록에 추가되었습니다.`);
}

function toggleExternalAutoFetch() {
  extConfig.autoEnabled = !extConfig.autoEnabled;
  saveExternalConfig();
  renderExternalConfigUI();
  showToast(extConfig.autoEnabled ? '🌐 매일 외부 철학 명언 자동 수집이 켜졌습니다.' : '외부 자동 수집이 꺼졌습니다.');
}

function setExternalDailyCount(val) {
  extConfig.dailyCount = Math.max(1, Math.min(5, parseInt(val || 2, 10)));
  saveExternalConfig();
  renderExternalConfigUI();
}

function normalizeQuoteForDedup(str) {
  return String(str || '').replace(/[\s"'“”‘’.,!?·\-—()\[\]]/g, '').toLowerCase();
}

async function fetchWikiquotePageHtml(pageTitle) {
  const url = `https://ko.wikiquote.org/w/api.php?action=parse&page=${encodeURIComponent(pageTitle)}&redirects=1&prop=text&format=json&origin=*`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  if (data && data.parse && data.parse.text && data.parse.text['*']) {
    return {
      resolvedTitle: data.parse.title || pageTitle,
      html: data.parse.text['*']
    };
  }
  return null;
}

async function fetchQuotesFromKoreanWikiquote(philosopherName) {
  let parsed = await fetchWikiquotePageHtml(philosopherName);

  // 정확한 문서명이 없으면 위키인용집 검색(opensearch)으로 문서명 찾기
  if (!parsed) {
    const searchUrl = `https://ko.wikiquote.org/w/api.php?action=opensearch&search=${encodeURIComponent(philosopherName)}&limit=3&format=json&origin=*`;
    const sRes = await fetch(searchUrl);
    if (sRes.ok) {
      const sData = await sRes.json();
      const candidates = Array.isArray(sData) && Array.isArray(sData[1]) ? sData[1] : [];
      for (const title of candidates) {
        parsed = await fetchWikiquotePageHtml(title);
        if (parsed) break;
      }
    }
  }

  if (!parsed || !parsed.html) return [];

  const doc = new DOMParser().parseFromString(parsed.html, 'text/html');
  const root = doc.querySelector('.mw-parser-output') || doc.body;
  if (!root) return [];

  root.querySelectorAll('.mw-references-wrap, .noprint, .toc, sup.reference, .mw-editsection, table, figure, style, script').forEach(el => el.remove());

  const stopHeadings = ['각주', '외부 링크', '바깥 고리', '같이 보기', '관련 문서', '주석', '참고', '에 관한 인용', '에 대한 평가', '관련 항목'];
  const badFragments = ['잘못 인용', '출처 없음', '위키백과', 'wikiquote', 'http://', 'https://', '원문:', '번역:'];
  const extracted = [];

  for (const child of Array.from(root.children)) {
    const heading = child.matches('h2, h3') ? child : child.querySelector('h2, h3');
    if (heading) {
      const hText = (heading.textContent || '').trim();
      if (stopHeadings.some(stop => hText.includes(stop))) {
        break;
      }
      continue;
    }

    if (child.tagName === 'UL') {
      const items = Array.from(child.children).filter(el => el.tagName === 'LI');
      items.forEach((li) => {
        const clone = li.cloneNode(true);
        let workHint = '';
        const nestedList = clone.querySelector('ul, dl');
        if (nestedList) {
          workHint = (nestedList.textContent || '').replace(/\s+/g, ' ').trim();
          nestedList.remove();
        }

        let text = (clone.textContent || '').replace(/\s+/g, ' ').trim();
        text = text.replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();

        if (text.length < 16 || text.length > 320) return;
        if (!/[가-힣]/.test(text)) return;
        const lower = text.toLowerCase();
        if (badFragments.some(b => lower.includes(b))) return;

        extracted.push({
          quote: text,
          work: workHint && workHint.length <= 80 ? workHint : `한국어 위키인용집 (${parsed.resolvedTitle})`
        });
      });
    }
  }

  return extracted;
}

function buildExternalQuoteEntry(authorName, rawItem, offset) {
  const preset = EXTERNAL_PRESET_PHILOSOPHERS.find(p => p.name === authorName);
  const info = PHILOSOPHER_INFO[authorName] || { badge: '고전 철학자', icon: '🌐' };
  const actions = [
    '오늘 하루 이 문장을 마음속에 한 번 더 되새기며 내 시선을 가다듬어 보세요.',
    '이 구절이 지금 내 상황에 어떤 울림을 주는지 한 문장으로 떠올려 보세요.',
    '마음이 흔들리는 순간, 이 철학자의 시선으로 상황을 한 걸음 떨어져 바라보세요.'
  ];

  return {
    id: Date.now() + offset,
    author: authorName,
    authorEn: (preset && preset.en) || 'Wikiquote',
    title: `${authorName}의 발굴 지혜`,
    work: rawItem.work || '한국어 위키인용집 (ko.wikiquote.org)',
    theme: '외부 발굴 지혜',
    era: info.badge,
    quote: rawItem.quote,
    commentary: `한국어 위키인용집에서 오늘 새롭게 수집된 ${authorName}의 사유입니다. 짧은 문장 속에 담긴 핵심 통찰을 천천히 곱씹으며 오늘의 선택과 태도에 비추어 보십시오.`,
    dailyAction: actions[Math.floor(Math.random() * actions.length)],
    isCustom: true,
    source: 'wikiquote'
  };
}

async function fetchDailyExternalQuotes(isManual = false) {
  if (isFetchingExternal) return;
  if (!navigator.onLine) {
    if (isManual) showToast('오프라인 상태입니다. 인터넷 연결 후 다시 시도해 주세요.');
    return;
  }
  if (!extConfig.philosophers || extConfig.philosophers.length === 0) {
    if (isManual) showToast('수집할 철학자를 1명 이상 선택해 주세요.');
    return;
  }

  isFetchingExternal = true;
  const fetchBtn = document.getElementById('btnFetchExternalNow');
  if (fetchBtn) fetchBtn.disabled = true;
  renderExternalConfigUI('🌐 한국어 위키인용집에서 새 명언을 찾는 중...');

  try {
    const existingSet = new Set(ACTIVE_CATALOG.map(q => normalizeQuoteForDedup(q.quote)));
    const targetCount = extConfig.dailyCount || 2;

    // 지정 철학자 순서를 무작위로 섞어 골고루 수집
    const shuffledAuthors = [...extConfig.philosophers].sort(() => Math.random() - 0.5);
    const addedQuotes = [];
    const addedAuthors = new Set();

    // 철학자별 후보 캐시
    const candidatePools = [];
    for (const author of shuffledAuthors) {
      if (candidatePools.length >= Math.max(targetCount + 2, 5)) break;
      try {
        const items = await fetchQuotesFromKoreanWikiquote(author);
        const fresh = items
          .filter(it => !existingSet.has(normalizeQuoteForDedup(it.quote)))
          .sort(() => Math.random() - 0.5);
        if (fresh.length > 0) {
          candidatePools.push({ author, fresh });
        }
      } catch (e) {
        console.warn('Wikiquote fetch failed for', author, e);
      }
    }

    // 라운드 로빈으로 철학자마다 골고루 1개씩 추출
    let round = 0;
    while (addedQuotes.length < targetCount && candidatePools.length > 0) {
      let pickedInRound = false;
      for (const pool of candidatePools) {
        if (addedQuotes.length >= targetCount) break;
        const nextItem = pool.fresh[round];
        if (!nextItem) continue;
        const norm = normalizeQuoteForDedup(nextItem.quote);
        if (existingSet.has(norm)) continue;

        existingSet.add(norm);
        const entry = buildExternalQuoteEntry(pool.author, nextItem, addedQuotes.length + 1);
        addedQuotes.push(entry);
        addedAuthors.add(pool.author);
        pickedInRound = true;
      }
      if (!pickedInRound) break;
      round++;
    }

    const todayKey = getTodayDateKey();
    if (addedQuotes.length > 0) {
      // 새로 수집된 명언을 카탈로그 앞쪽에 추가
      addedQuotes.reverse().forEach(q => ACTIVE_CATALOG.unshift(q));
      saveCustomCatalog();
      localStorage.setItem(EXT_LAST_FETCH_KEY, todayKey);

      renderCurrentView();
      const engineTotalEl = document.getElementById('engineTotalCount');
      if (engineTotalEl) engineTotalEl.textContent = ACTIVE_CATALOG.length;

      const authorListStr = Array.from(addedAuthors).join(', ');
      renderExternalConfigUI(`✅ ${todayKey} · ${addedQuotes.length}선 수집 완료 (${authorListStr})`);
      showToast(`🌐 외부에서 새 철학 명언 ${addedQuotes.length}선을 가져왔습니다! (${authorListStr})`);
    } else {
      if (!isManual) localStorage.setItem(EXT_LAST_FETCH_KEY, todayKey);
      renderExternalConfigUI('선택한 철학자의 새 명언을 모두 이미 소장 중이거나 문서를 찾지 못했습니다.');
      if (isManual) showToast('선택한 철학자에서 새로 추가할 명언을 찾지 못했습니다. 다른 철학자를 추가해보세요.');
    }
  } catch (err) {
    console.error('External daily fetch error:', err);
    renderExternalConfigUI('외부 수집 중 일시적인 오류가 발생했습니다.');
    if (isManual) showToast('외부 명언 수집 중 오류가 발생했습니다.');
  } finally {
    isFetchingExternal = false;
    if (fetchBtn) fetchBtn.disabled = false;
  }
}

function scheduleDailyExternalAutoFetch() {
  if (!extConfig.autoEnabled) return;
  const todayKey = getTodayDateKey();
  const lastFetch = localStorage.getItem(EXT_LAST_FETCH_KEY);
  if (lastFetch === todayKey) return;

  setTimeout(() => {
    fetchDailyExternalQuotes(false);
  }, 1800);
}

document.addEventListener('DOMContentLoaded', initApp);
