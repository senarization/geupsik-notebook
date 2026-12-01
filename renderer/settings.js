(function () {
  const $ = (id) => document.getElementById(id);
  const api = window.api;
  // 색 이름만 사용 (구단명·로고 미사용)
  const TEAMS = [
    ['빨강', '#d6001c'], ['남색', '#1d3a6e'], ['주황', '#d9480f'], ['초록', '#1f7a4d'], ['하늘', '#1f6fae'],
    ['파랑', '#0b4ea2'], ['자주', '#8b1d3b'], ['보라', '#5b3a8e'], ['금색', '#8a6d00'], ['검정', '#222222']
  ];
  let s = null;

  function showSchool() {
    $('current').textContent = s.school ? `${s.school.name} (${s.school.address || '주소 없음'})` : '아직 고른 학교가 없어요';
  }

  function showTeams() {
    $('teams').innerHTML = '';
    TEAMS.forEach(([name, color]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(s.teamColor === color));
      const dot = document.createElement('span'); dot.className = 'dot'; dot.style.background = color;
      b.append(dot, document.createTextNode(name));
      b.onclick = async () => { s = await api.setSettings({ teamColor: color }); showTeams(); };
      $('teams').appendChild(b);
    });
    $('teamWrap').classList.toggle('off', !s.baseball);
  }

  function showFavs() {
    const ul = $('favList');
    ul.innerHTML = '';
    (s.favorites || []).forEach((k) => {
      const li = document.createElement('li');
      li.appendChild(document.createTextNode(k));
      const x = document.createElement('button');
      x.type = 'button'; x.textContent = '✕'; x.setAttribute('aria-label', k + ' 삭제');
      x.onclick = async () => { s = await api.setSettings({ favorites: s.favorites.filter((v) => v !== k) }); showFavs(); };
      li.appendChild(x);
      ul.appendChild(li);
    });
  }

  async function init() {
    s = await api.getSettings();
    showSchool();
    showTeams();
    showFavs();
    $('favForm').onsubmit = async (e) => {
      e.preventDefault();
      const v = $('favInput').value.trim();
      if (!v) return;
      const list = s.favorites || [];
      if (!list.includes(v)) s = await api.setSettings({ favorites: [...list, v] });
      $('favInput').value = '';
      showFavs();
    };
    window.addEventListener('focus', async () => { s = await api.getSettings(); showFavs(); });
    $('baseball').checked = !!s.baseball;
    $('alwaysOnTop').checked = !!s.alwaysOnTop;
    $('autoStart').checked = !!s.autoStart;
    $('zoom').value = s.zoom;
    $('zoomVal').textContent = Math.round(s.zoom * 100) + '%';
    $('apiKey').value = s.apiKey || '';
    if (!s.school) $('q').focus();

    $('searchForm').onsubmit = async (e) => {
      e.preventDefault();
      const q = $('q').value.trim();
      $('results').innerHTML = '';
      if (q.length < 2) { $('searchMsg').textContent = '학교 이름을 두 글자 이상 입력해 주세요'; return; }
      $('searchMsg').textContent = '찾는 중…';
      try {
        const list = await api.searchSchool(q);
        $('searchMsg').textContent = list.length ? `${list.length}곳을 찾았어요. 우리 학교를 눌러 주세요.` : '검색 결과가 없어요. 정식 이름으로 다시 찾아 주세요.';
        list.slice(0, 30).forEach((sc) => {
          const li = document.createElement('li');
          const b = document.createElement('button');
          b.type = 'button';
          const name = document.createElement('span'); name.textContent = `${sc.name} ${sc.kind ? '· ' + sc.kind : ''}`;
          const addr = document.createElement('small'); addr.textContent = sc.address;
          b.append(name, addr);
          b.onclick = async () => {
            s = await api.setSettings({ school: sc });
            showSchool();
            $('results').innerHTML = '';
            $('searchMsg').textContent = '저장했어요. 위젯에 급식이 표시돼요.';
          };
          li.appendChild(b);
          $('results').appendChild(li);
        });
      } catch (err) {
        $('searchMsg').textContent = '검색하지 못했어요. 인터넷 연결을 확인해 주세요.';
      }
    };

    $('baseball').onchange = async (e) => { s = await api.setSettings({ baseball: e.target.checked }); showTeams(); };
    $('alwaysOnTop').onchange = async (e) => { s = await api.setSettings({ alwaysOnTop: e.target.checked }); };
    $('autoStart').onchange = async (e) => { s = await api.setSettings({ autoStart: e.target.checked }); };
    $('zoom').oninput = (e) => { $('zoomVal').textContent = Math.round(e.target.value * 100) + '%'; };
    $('zoom').onchange = async (e) => { s = await api.setSettings({ zoom: parseFloat(e.target.value) }); };
    $('saveKey').onclick = async () => { s = await api.setSettings({ apiKey: $('apiKey').value.trim() }); $('saveKey').textContent = '저장됨'; setTimeout(() => { $('saveKey').textContent = '저장'; }, 1500); };
  }

  init();
})();
