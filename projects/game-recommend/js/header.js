const navigation = document.querySelector('#main-navigation');
const mobileToggle = document.querySelector('.header-toggle');
const searchToggle = document.querySelector('#search-toggle');
const searchForm = document.querySelector('#game-search');
const searchInput = document.querySelector('#game-search-input');
const mobileLayout = window.matchMedia('(max-width: 900px)');
const menus = [...navigation.querySelectorAll('.header-menu')].map((item) => ({
  item,
  trigger: item.querySelector('button'),
  panel: item.querySelector('.mega-panel'),
}));

let activeMenu = null;
let hoverOnly = false;
let closeTimer;

function setMenu(menu, fromHover = false) {
  window.clearTimeout(closeTimer);
  if (activeMenu && activeMenu !== menu) {
    activeMenu.trigger.setAttribute('aria-expanded', 'false');
    activeMenu.panel.hidden = true;
  }

  activeMenu = menu;
  hoverOnly = fromHover;
  if (menu) {
    closeSearch();
    menu.trigger.setAttribute('aria-expanded', 'true');
    menu.panel.hidden = false;
  }
}

function setMobileMenu(open) {
  if (open) closeSearch();
  navigation.toggleAttribute('data-open', open);
  mobileToggle.setAttribute('aria-expanded', String(open));
  mobileToggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
  if (!open) setMenu(null);
}

export function closeSearch() {
  searchForm.hidden = true;
  searchToggle.setAttribute('aria-expanded', 'false');
}

searchToggle.addEventListener('click', () => {
  if (!searchForm.hidden) {
    closeSearch();
    return;
  }

  setMobileMenu(false);
  searchForm.hidden = false;
  searchToggle.setAttribute('aria-expanded', 'true');
  searchInput.focus();
});

for (const menu of menus) {
  menu.trigger.addEventListener('click', () => {
    const close = activeMenu === menu && !hoverOnly;
    setMenu(close ? null : menu);
  });

  menu.trigger.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowDown') return;
    event.preventDefault();
    setMenu(menu);
    menu.panel.focus();
  });

  menu.item.addEventListener('pointerenter', (event) => {
    if (mobileLayout.matches || event.pointerType !== 'mouse' || !searchForm.hidden) return;
    window.clearTimeout(closeTimer);
    if (activeMenu === menu || activeMenu?.panel.contains(document.activeElement)) return;
    setMenu(menu, true);
  });

  menu.item.addEventListener('pointerleave', (event) => {
    if (mobileLayout.matches || event.pointerType !== 'mouse' || activeMenu !== menu || !hoverOnly) return;
    closeTimer = window.setTimeout(() => {
      if (!menu.item.contains(document.activeElement)) setMenu(null);
    }, 180);
  });
}

mobileToggle.addEventListener('click', () => {
  setMobileMenu(!navigation.hasAttribute('data-open'));
});

navigation.addEventListener('click', (event) => {
  const option = event.target.closest('.mega-option');
  if (!option) return;
  const type = option.dataset.store ? 'store' : 'device';
  setMobileMenu(false);
  navigation.dispatchEvent(new CustomEvent('browse-scope-change', {
    bubbles: true,
    detail: { type, value: option.dataset[type], label: option.querySelector('.mega-label').textContent },
  }));
});

navigation.addEventListener('focusout', (event) => {
  const next = event.relatedTarget;
  if (!next) return;
  if (mobileLayout.matches) {
    if (next !== mobileToggle && !navigation.contains(next)) setMobileMenu(false);
    return;
  }
  if (activeMenu && !activeMenu.item.contains(next)) setMenu(null);
});

document.addEventListener('pointerdown', (event) => {
  if (!navigation.contains(event.target) && !mobileToggle.contains(event.target)) setMobileMenu(false);
  if (!searchForm.contains(event.target) && !searchToggle.contains(event.target)) closeSearch();
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (!searchForm.hidden) {
    closeSearch();
    searchToggle.focus();
    event.preventDefault();
  } else if (activeMenu) {
    const { trigger } = activeMenu;
    const restoreFocus = activeMenu.item.contains(document.activeElement);
    setMenu(null);
    if (restoreFocus) trigger.focus();
    event.preventDefault();
  } else if (navigation.hasAttribute('data-open')) {
    setMobileMenu(false);
    mobileToggle.focus();
    event.preventDefault();
  }
});

mobileLayout.addEventListener('change', () => {
  const focusInNavigation = navigation.contains(document.activeElement);
  const focusOnToggle = document.activeElement === mobileToggle;
  const desktopTarget = activeMenu?.trigger ?? navigation.querySelector('[aria-current="page"]');
  setMobileMenu(false);
  if (mobileLayout.matches && focusInNavigation) mobileToggle.focus();
  if (!mobileLayout.matches && (focusOnToggle || focusInNavigation)) desktopTarget.focus();
});
