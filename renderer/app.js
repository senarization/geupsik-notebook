(function () {
  const $ = (id) => document.getElementById(id);
  const DAY = ['일', '월', '화', '수', '목', '금', '토'];
  const api = window.api;

  let settings = null;
  let current = null;           // 화면에 보여주는 날짜 (Date, 자정 기준)
  let todayKey = '';
  const cache = {};             // 'YYYYMMDD(월요일)' -> { 'YYYYMMDD': meal }

  const ymd = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const monday = (d) => addDays(d, -((d.getDay() + 6) % 7));
  const isWeekend = (d) => d.getDay() === 0 || d.getDay() === 6;

  function nextSchoolDay(d, step) {
    let x = d;
    do { x = addDays(x, step); } while (isWeekend(x));
    return x;
  }

  function startDate() {
    const t = midnight(new Date());
    return isWeekend(t) ? nextSchoolDay(t, 1) : t;
  }

  // 나이스 메뉴명 정리: 알레르기 번호, 특수 표시 제거
  function cleanDish(s) {
    return s
      .replace(/\(\s*[\d.,\s]+\s*\)/g, '')
      .replace(/\s*\d+(\.\d+)*\.?\s*$/, '')
      .replace(/^[!*#@&+~^\s]+/, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  function parseMeal(m) {
    const dishes = String(m.dishes || '').split(/<br\s*\/?>/i).map(cleanDish).filter(Boolean);
    const kcalNum = parseFloat(String(m.kcal || '').replace(/[^\d.]/g, ''));
    return { dishes, kcal: isNaN(kcalNum) ? null : Math.round(kcalNum) };
  }

  async function loadWeek(d) {
    const mon = monday(d);
    const key = ymd(mon);
    if (cache[key]) return cache[key];
    const rows = await api.getMeals(key, ymd(addDays(mon, 4)));
    const map = {};
    rows.forEach((r) => { map[r.date] = parseMeal(r); });
    cache[key] = map;
    return map;
  }

  function konglishFor(d) {
    const base = new Date(2026, 0, 1);
    const n = Math.round((midnight(d) - base) / 86400000);
    const list = window.KONGLISH;
    return list[((n % list.length) + list.length) % list.length];
  }

  function dateLabel(d) {
    const t = midnight(new Date());
    const diff = Math.round((d - t) / 86400000);
    const tag = diff === 0 ? '오늘' : diff === 1 ? '내일' : diff === -1 ? '어제' : '';
    return `${d.getMonth() + 1}월 ${d.getDate()}일 ${DAY[d.getDay()]}요일${tag ? ' · ' + tag : ''}`;
  }

  function setStatus(text, withRetry) {
    const el = $('status');
    el.hidden = !text;
    el.textContent = text || '';
    if (withRetry) {
      const b = document.createElement('button');
      b.textContent = text.includes('학교') ? '설정 열기' : '다시 시도';
      b.onclick = () => (text.includes('학교') ? api.openSettings() : render(true));
      el.appendChild(document.createElement('br'));
      el.appendChild(b);
    }
  }

  const favs = () => (settings.favorites || []).filter(Boolean);
  const isFav = (name) => favs().some((k) => name.includes(k));

  async function toggleFav(name) {
    const list = favs();
    const next = isFav(name) ? list.filter((k) => !name.includes(k)) : [...list, name];
    settings = await api.setSettings({ favorites: next });
  }

  function applyTheme() {
    document.body.classList.toggle('baseball', !!settings.baseball);
    document.documentElement.style.setProperty('--team', settings.teamColor || '#d6001c');
    $('title').textContent = settings.baseball ? '오늘의 급식 라인업' : '급식 알림장';
  }

  function fitWindow() {
    requestAnimationFrame(() => {
      const card = $('card');
      api.resize(card.offsetWidth + 20, card.offsetHeight + 20);
    });
  }

  async function render(force) {
    $('date').textContent = dateLabel(current);
    const k = konglishFor(current);
    $('kongKo').textContent = k.ko;
    $('kongEn').textContent = k.en;
    $('kongTip').textContent = k.tip || '';

    const menu = $('menu');
    menu.innerHTML = '';
    $('meta').textContent = '';
    $('eyebrow').textContent = "TODAY'S LINEUP";

    if (!settings.school) {
      setStatus('설정에서 우리 학교를 골라 주세요', true);
      fitWindow();
      return;
    }
    if (force) delete cache[ymd(monday(current))];

    setStatus('불러오는 중…');
    fitWindow();
    let meal;
    try {
      const week = await loadWeek(current);
      meal = week[ymd(current)];
    } catch (e) {
      setStatus('급식 정보를 불러오지 못했어요', true);
      fitWindow();
      return;
    }

    if (!meal || !meal.dishes.length) {
      setStatus('이날은 급식 정보가 없어요');
    } else {
      setStatus('');
      let anyFav = false;
      meal.dishes.forEach((name, i) => {
        const fav = isFav(name);
        anyFav = anyFav || fav;
        const li = document.createElement('li');
        li.className = fav ? 'fav' : '';
        li.title = fav ? '눌러서 좋아하는 메뉴 해제' : '눌러서 좋아하는 메뉴로 표시';
        const box = document.createElement('span'); box.className = 'box';
        const heart = document.createElement('span'); heart.className = 'heart'; heart.textContent = '♥';
        const num = document.createElement('span'); num.className = 'num'; num.textContent = String(i + 1);
        const txt = document.createElement('span'); txt.className = 'txt'; txt.textContent = name;
        const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = '홈런';
        li.append(box, heart, num, txt, tag);
        li.onclick = () => toggleFav(name);
        menu.appendChild(li);
      });
      $('eyebrow').textContent = anyFav ? 'HOME RUN DAY!' : "TODAY'S LINEUP";
      $('meta').textContent = `${meal.kcal ? meal.kcal + ' kcal · ' : ''}${settings.school.name}`;
    }
    fitWindow();
  }

  function drawStitches() {
    let s = '';
    for (let y = 8; y < 600; y += 18) s += `<path d="M21 ${y} l-7 4"/>`;
    $('stitchMarks').innerHTML = s;
  }

  function checkDayChange() {
    const k = ymd(new Date());
    if (k !== todayKey) {
      todayKey = k;
      current = startDate();
      render(true);
    }
  }

  async function init() {
    drawStitches();
    settings = await api.getSettings();
    applyTheme();
    todayKey = ymd(new Date());
    current = startDate();

    $('prev').onclick = () => { current = nextSchoolDay(current, -1); render(); };
    $('next').onclick = () => { current = nextSchoolDay(current, 1); render(); };
    $('gear').onclick = () => api.openSettings();

    api.onSettings((s) => {
      const schoolChanged = !settings.school || !s.school || settings.school.code !== s.school.code || settings.apiKey !== s.apiKey;
      settings = s;
      applyTheme();
      if (schoolChanged) Object.keys(cache).forEach((k) => delete cache[k]);
      render();
    });
    api.onRefresh(() => render(true));

    setInterval(checkDayChange, 60 * 1000);
    setInterval(() => render(true), 3 * 60 * 60 * 1000);
    render();
  }

  init();
})();
