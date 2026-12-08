(function () {
  var MQ = window.matchMedia('(max-width: 900px), (pointer: coarse)');
  var nav = null;
  var current = 'game';
  var lastGameTab = 1;
  var decorated = false;
  var tabAdjustLock = false;
  var tabObsTimer = null;
  var initialized = false;

  function isCapacitor() {
    return !!(window.Capacitor && (window.Capacitor.isNativePlatform
      ? window.Capacitor.isNativePlatform()
      : true));
  }

  function shouldEnable() {
    if (document.documentElement.classList.contains('mobile-app')) return true;
    return isCapacitor() || MQ.matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  }

  function getMainVue() {
    var el = document.querySelector('#mainColumn > div');
    return el && el.__vue__ ? el.__vue__ : null;
  }

  function tabItems() {
    return Array.prototype.slice.call(
      document.querySelectorAll('#mainTabs > .tab-content > .tab-item')
    );
  }

  function tabHeaders() {
    return Array.prototype.slice.call(
      document.querySelectorAll('#mainTabs > .tabs li')
    );
  }

  function findTabIndex(test) {
    var items = tabItems();
    for (var i = 0; i < items.length; i++) {
      if (test(items[i])) return i;
    }
    return -1;
  }

  function settingsTabIndex() {
    return findTabIndex(function (item) {
      return item.id === 'settings' || item.classList.contains('settings');
    });
  }

  function resourcesTabIndex() {
    return findTabIndex(function (item) {
      return !!item.querySelector('#mTabResource');
    });
  }

  function markTabHeader(panelId, className) {
    if (!panelId) return;
    document.querySelectorAll('#mainTabs .tabs ul li').forEach(function (li) {
      li.classList.remove(className);
    });
    document.querySelectorAll('#mainTabs .tabs ul li a').forEach(function (a) {
      var controls = a.getAttribute('aria-controls') || '';
      var href = (a.getAttribute('href') || '').replace(/^#/, '');
      if (controls === panelId || href === panelId) {
        var li = a.closest('li');
        if (li) li.classList.add(className);
      }
    });
  }

  function decorateTabs() {
    var items = tabItems();
    if (!items.length) return false;

    document.querySelectorAll('#mainTabs .tabs ul li').forEach(function (li) {
      li.classList.remove('m-tab-settings', 'm-tab-resources');
    });

    items.forEach(function (item) {
      var isSettings = item.id === 'settings' || item.classList.contains('settings');
      var isResources = !!item.querySelector('#mTabResource');
      item.classList.toggle('m-tab-settings', isSettings);
      item.classList.toggle('m-tab-resources', isResources);
    });

    var settingsPanel = document.querySelector('#mainTabs #settings');
    if (settingsPanel) {
      var settingsRoot = settingsPanel.closest('.tab-item') || settingsPanel;
      settingsRoot.classList.add('m-tab-settings');
      markTabHeader(settingsPanel.id || 'settings', 'm-tab-settings');
    }

    var resourcePanel = document.querySelector('#mainTabs #mTabResource');
    if (resourcePanel) {
      var resourceRoot = resourcePanel.closest('.tab-item');
      if (resourceRoot) {
        resourceRoot.classList.add('m-tab-resources');
        markTabHeader(resourceRoot.id, 'm-tab-resources');
      }
    }

    // Fallback when aria-controls is missing (label match)
    document.querySelectorAll('#mainTabs .tabs ul li a').forEach(function (a) {
      var text = (a.textContent || '').trim();
      var li = a.closest('li');
      if (!li) return;
      if (/settings|设置/i.test(text)) li.classList.add('m-tab-settings');
      if (/^resources$|^资源$/i.test(text)) li.classList.add('m-tab-resources');
    });

    decorated = true;
    return true;
  }

  function firstPlayTabIndex() {
    var items = tabItems();
    var setIdx = settingsTabIndex();
    var resIdx = resourcesTabIndex();
    for (var i = 0; i < items.length; i++) {
      if (i === setIdx || i === resIdx) continue;
      return i;
    }
    return 0;
  }

  function activeTabItem() {
    return document.querySelector('#mainTabs > .tab-content > .tab-item.is-active');
  }

  function isBlockedGameTab(item) {
    if (!item) return false;
    if (item.id === 'settings' || item.classList.contains('settings') || item.classList.contains('m-tab-settings')) {
      return true;
    }
    return !!item.querySelector('#mTabResource');
  }

  function firstVisiblePlayHeader() {
    var lis = document.querySelectorAll('#mainTabs nav.tabs ul li');
    for (var i = 0; i < lis.length; i++) {
      var li = lis[i];
      if (li.classList.contains('m-tab-settings') || li.classList.contains('m-tab-resources')) continue;
      var text = ((li.textContent || '') + '').trim();
      if (/settings|设置|^resources$|^资源$/i.test(text)) continue;
      var link = li.querySelector('a');
      if (link) return link;
    }
    return null;
  }

  function ensureGameTab() {
    if (tabAdjustLock) return;
    if (!document.body.classList.contains('m-panel-game')) return;
    var vm = getMainVue();
    if (!vm || !vm.s) return;
    var setIdx = settingsTabIndex();
    var resIdx = resourcesTabIndex();
    var onBlocked =
      isBlockedGameTab(activeTabItem()) ||
      vm.s.civTabs === setIdx ||
      vm.s.civTabs === resIdx;
    if (!onBlocked) return;

    var target = lastGameTab;
    if (target < 0 || target === setIdx || target === resIdx) {
      target = firstPlayTabIndex();
    }
    tabAdjustLock = true;
    try {
      vm.s.civTabs = target;
      if (typeof vm.swapTab === 'function') vm.swapTab(target);
      var link = firstVisiblePlayHeader();
      if (link && typeof link.click === 'function') link.click();
    } finally {
      setTimeout(function () {
        tabAdjustLock = false;
      }, 150);
    }
  }

  function guardGameTab(attempts) {
    if (!document.body.classList.contains('m-panel-game')) return;
    ensureGameTab();
    decorateTabs();
    if (attempts > 0) {
      setTimeout(function () {
        guardGameTab(attempts - 1);
      }, 400);
    }
  }

  function scheduleTabSync() {
    if (tabObsTimer) clearTimeout(tabObsTimer);
    tabObsTimer = setTimeout(function () {
      tabObsTimer = null;
      decorateTabs();
      ensureGameTab();
    }, 100);
  }

  function activateTabByIndex(index) {
    if (index < 0) return;
    var vm = getMainVue();

    if (vm && vm.s) {
      vm.s.civTabs = index;
      if (typeof vm.swapTab === 'function') vm.swapTab(index);
    }

    var items = tabItems();
    var item = items[index];
    if (item && !isBlockedGameTab(item)) {
      var tabId = item.id || (item.querySelector('[id]') && item.querySelector('[id]').id);
      if (tabId) {
        var link = document.querySelector(
          '#mainTabs nav.tabs a[aria-controls="' + tabId + '"], #mainTabs nav.tabs a[href="#' + tabId + '"]'
        );
        if (link && typeof link.click === 'function') link.click();
        return;
      }
    }

    var headers = tabHeaders();
    var header = headers[index];
    if (header) {
      var fallback = header.querySelector('a') || header;
      if (typeof fallback.click === 'function') fallback.click();
    }
  }

  function rememberGameTab() {
    var vm = getMainVue();
    if (!vm || !vm.s) return;
    var idx = vm.s.civTabs;
    var setIdx = settingsTabIndex();
    var resIdx = resourcesTabIndex();
    if (idx !== setIdx && idx !== resIdx) {
      lastGameTab = idx;
    }
  }

  function setPanel(name) {
    current = name;
    document.body.classList.remove('m-panel-game', 'm-panel-log', 'm-panel-settings');
    document.body.classList.add('m-panel-' + name);

    if (!decorated) decorateTabs();

    if (name === 'settings') {
      rememberGameTab();
      activateTabByIndex(settingsTabIndex());
    } else if (name === 'game') {
      guardGameTab(2);
    }

    decorateTabs();
    if (name === 'game') ensureGameTab();
    ensureNav();
    if (!nav || !nav.parentNode) return;
    Array.prototype.forEach.call(nav.querySelectorAll('button'), function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-panel') === name);
    });
  }

  function ensureNav() {
    if (nav && nav.parentNode) return nav;
    if (nav && !nav.parentNode) nav = null;
    nav = document.createElement('nav');
    nav.id = 'mobileNav';
    nav.setAttribute('aria-label', 'Mobile navigation');
    nav.innerHTML = [
      '<button type="button" data-panel="game" aria-label="Game">',
      '  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zm2 3v2h2V9H6zm0 4v2h2v-2H6zm4-4v2h8V9h-8zm0 4v2h5v-2h-5z"/></svg>',
      '  <span>游戏</span>',
      '</button>',
      '<button type="button" data-panel="log" aria-label="Log">',
      '  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm8 1.5V8h4.5L14 3.5zM8 12h8v1.5H8V12zm0 3h8v1.5H8V15zm0 3h5v1.5H8V18z"/></svg>',
      '  <span>日志</span>',
      '</button>',
      '<button type="button" data-panel="settings" aria-label="Settings">',
      '  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.03 7.03 0 0 0-1.63-.94l-.36-2.54A.5.5 0 0 0 13.9 2h-3.8a.5.5 0 0 0-.49.42l-.36 2.54c-.59.24-1.13.55-1.63.94l-2.39-.96a.5.5 0 0 0-.6.22L2.71 8.48a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.14.24.42.34.68.22l2.39-.96c.5.39 1.04.7 1.63.94l.36 2.54c.05.24.25.42.49.42h3.8c.24 0 .44-.18.49-.42l.36-2.54c.59-.24 1.13-.55 1.63-.94l2.39.96c.26.1.54 0 .68-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58zM12 15.5A3.5 3.5 0 1 1 12 8a3.5 3.5 0 0 1 0 7.5z"/></svg>',
      '  <span>设置</span>',
      '</button>'
    ].join('');
    nav.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-panel]');
      if (!btn) return;
      setPanel(btn.getAttribute('data-panel'));
    });
    document.body.appendChild(nav);
    return nav;
  }

  function waitForGame(cb) {
    var tries = 0;
    (function tick() {
      tries += 1;
      if (document.querySelector('#mainTabs') && getMainVue()) {
        cb();
        return;
      }
      if (tries < 80) setTimeout(tick, 100);
      else cb();
    })();
  }

  function applyDefaultPanel() {
    if (
      !document.body.classList.contains('m-panel-game') &&
      !document.body.classList.contains('m-panel-log') &&
      !document.body.classList.contains('m-panel-settings')
    ) {
      document.body.classList.add('m-panel-game');
    }
  }

  function finishMobileInit() {
    applyDefaultPanel();
    ensureNav();
    decorateTabs();
    rememberGameTab();
    setPanel(current || 'game');
    watchTabs();
    initialized = true;
  }

  function enable() {
    document.documentElement.classList.add('mobile-app');
    if (!document.getElementById('main')) return;

    if (initialized && document.querySelector('#mainTabs') && getMainVue()) {
      ensureNav();
      setPanel(current || 'game');
      return;
    }

    waitForGame(function () {
      if (!document.getElementById('main')) return;
      finishMobileInit();
    });
  }

  function blockGamePanelTabClicks() {
    var root = document.querySelector('#mainTabs');
    if (!root || root.__mobileBlockTabs) return;
    root.__mobileBlockTabs = true;
    root.addEventListener(
      'click',
      function (e) {
        if (!document.body.classList.contains('m-panel-game')) return;
        var li = e.target.closest && e.target.closest('nav.tabs li');
        if (!li) return;
        if (li.classList.contains('m-tab-settings') || li.classList.contains('m-tab-resources')) {
          e.preventDefault();
          e.stopPropagation();
          ensureGameTab();
        }
      },
      true
    );
  }

  function watchTabs() {
    var root = document.querySelector('#mainTabs');
    if (!root || root.__mobileWatch) return;
    root.__mobileWatch = true;
    blockGamePanelTabClicks();
    var obs = new MutationObserver(function () {
      scheduleTabSync();
    });
    obs.observe(root, { childList: true, subtree: true });
  }

  function disable() {
    document.documentElement.classList.remove('mobile-app');
    document.body.classList.remove('m-panel-game', 'm-panel-log', 'm-panel-settings');
    if (nav && nav.parentNode) {
      nav.parentNode.removeChild(nav);
      nav = null;
    }
    decorated = false;
    initialized = false;
  }

  function refresh() {
    if (shouldEnable()) enable();
    else disable();
  }

  function bindViewportListeners() {
    if (typeof MQ.addEventListener === 'function') {
      MQ.addEventListener('change', refresh);
    } else if (typeof MQ.addListener === 'function') {
      MQ.addListener(refresh);
    }
    window.addEventListener('orientationchange', function () {
      setTimeout(refresh, 150);
    });
  }

  function boot() {
    bindViewportListeners();
    var tries = 0;
    (function waitMain() {
      tries += 1;
      if (shouldEnable() && document.getElementById('main')) {
        refresh();
        return;
      }
      if (tries < 240) setTimeout(waitMain, 100);
      else if (shouldEnable()) refresh();
    })();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
