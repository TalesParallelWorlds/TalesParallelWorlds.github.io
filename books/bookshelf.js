(() => {
  const entry = document.getElementById('booksEntry');
  const dialog = document.getElementById('booksDialog');
  if (!entry || !dialog) return;

  const shelf = dialog.querySelector('#booksShelf');
  const inspection = dialog.querySelector('#booksInspect');
  const heading = dialog.querySelector('#booksHeading');
  const close = dialog.querySelector('#booksClose');
  const back = dialog.querySelector('#booksBack');
  const turntable = dialog.querySelector('#booksTurntable');
  const model = dialog.querySelector('#booksModel');
  const showCover = dialog.querySelector('#booksShowCover');
  const showBlurb = dialog.querySelector('#booksShowBlurb');
  const rearTitle = dialog.querySelector('#booksRearTitle');
  const rearText = dialog.querySelector('#booksRearText');
  const accessibleBlurb = dialog.querySelector('#booksAccessibleBlurb');
  const spine = dialog.querySelector('#booksSpineTitle');
  const front = dialog.querySelector('.books-front');

  // Use the story card as the source for localized titles and blurbs.
  const books = { 'aliy-rassvet': 'books/aliy-rassvet.webp', 'ten-nadezhdy': 'books/ten-nadezhdy.webp', 'tma-serdca': 'books/tma-serdca.webp' };
  const labels = {
    ru: { shelf: 'Книжная полка', back: '← На полку', close: 'Закрыть', hint: 'Потяните книгу, чтобы повернуть', cover: 'Обложка', blurb: 'Аннотация' },
    en: { shelf: 'Bookshelf', back: '← Back to shelf', close: 'Close', hint: 'Drag the book to rotate it', cover: 'Cover', blurb: 'Blurb' },
    es: { shelf: 'Estantería', back: '← Volver a la estantería', close: 'Cerrar', hint: 'Arrastra el libro para girarlo', cover: 'Portada', blurb: 'Sinopsis' },
    de: { shelf: 'Bücherregal', back: '← Zurück zum Regal', close: 'Schließen', hint: 'Ziehe das Buch, um es zu drehen', cover: 'Einband', blurb: 'Klappentext' },
    ko: { shelf: '책장', back: '← 책장으로', close: '닫기', hint: '책을 드래그하여 돌려 보세요', cover: '표지', blurb: '줄거리' }
  };
  new ResizeObserver(fitShelfTitles).observe(shelf);
  let activeChoice = null;
  let request = 0;
  const coverCache = new Map();
  const assetBase = new URL('../', document.currentScript.src);

  function loadCover(id) {
    if (!coverCache.has(id)) {
      const image = new Image(720, 1080);
      image.id = 'booksFront';
      image.alt = '';
      image.draggable = false;
      image.src = new URL(books[id], assetBase).href;
      coverCache.set(id, image.decode().then(() => image).catch(error => {
        coverCache.delete(id);
        throw error;
      }));
    }
    return coverCache.get(id);
  }
  let angle = -16;
  let tilt = -7;
  let drag = null;

  function dictionary() {
    return labels[document.documentElement.lang] || labels.ru;
  }

  function fitShelfTitles() {
    if (!dialog.open || shelf.hidden) return;
    for (const choice of shelf.querySelectorAll('.books-volume-choice')) {
      const title = choice.querySelector('span');
      const available = Math.floor(choice.clientHeight * 0.62);
      title.style.removeProperty('font-size');
      title.style.maxHeight = available + 'px';
      let size = parseFloat(getComputedStyle(title).fontSize);
      while (size > 9 && title.scrollHeight > available) {
        size -= 0.5;
        title.style.fontSize = size + 'px';
      }
    }
  }

  function localize() {
    const words = dictionary();
    document.querySelectorAll('[data-books-text]').forEach(node => {
      node.textContent = words[node.dataset.booksText];
    });
    document.querySelectorAll('[data-books-label]').forEach(node => {
      node.setAttribute('aria-label', words[node.dataset.booksLabel]);
    });
    fitShelfTitles();
    if (!activeChoice) return;

    const id = activeChoice.dataset.book;
    const story = document.querySelector('#stories [data-id="' + id + '"]');
    const title = story?.querySelector('h3 span, h3[data-i18n]')?.textContent || activeChoice.querySelector('span').textContent;
    heading.textContent = title;
    rearTitle.textContent = title;
    spine.textContent = title;
    rearText.textContent = story?.querySelector('p')?.textContent || '';
    updateFacing();
  }

  function updateFacing() {
    const normalized = ((angle % 360) + 360) % 360;
    const facingBack = normalized >= 90 && normalized < 270;
    showCover.setAttribute('aria-pressed', String(!facingBack));
    showBlurb.setAttribute('aria-pressed', String(facingBack));
    accessibleBlurb.textContent = facingBack ? rearText.textContent : '';
  }

  function paint() {
    model.style.setProperty('--books-turn', angle + 'deg');
    model.style.setProperty('--books-tilt', tilt + 'deg');
    updateFacing();
  }

  function face(target) {
    // Use the closest equivalent angle so touch and button controls work together.
    angle = target + Math.round((angle - target) / 360) * 360;
    tilt = target === 180 ? 0 : -5;
    paint();
  }

  function showShelf(restoreFocus) {
    request++;
    const previous = activeChoice;
    activeChoice = null;
    shelf.hidden = false;
    inspection.hidden = true;
    back.hidden = true;
    heading.classList.add('books-sr');
    heading.setAttribute('data-books-text', 'shelf');
    accessibleBlurb.textContent = '';
    localize();
    if (restoreFocus && previous) previous.focus();
  }

  entry.addEventListener('click', () => {
    showShelf(false);
    if (!dialog.open) dialog.showModal();
    document.body.classList.add('books-active');
    fitShelfTitles();
    Object.keys(books).forEach(id => loadCover(id).catch(() => {}));
  });

  shelf.addEventListener('click', async event => {
    const choice = event.target.closest('[data-book]');
    if (!choice || !books[choice.dataset.book]) return;
    const ticket = ++request;
    let image;
    try {
      image = await loadCover(choice.dataset.book);
    } catch {
      return;
    }
    if (!dialog.open || request !== ticket) return;
    activeChoice = choice;
    front.replaceChildren(image);
    model.dataset.book = choice.dataset.book;
    shelf.hidden = true;
    inspection.hidden = false;
    back.hidden = false;
    heading.classList.add('books-sr');
    heading.removeAttribute('data-books-text');
    model.classList.add('books-dragging');
    angle = -16;
    tilt = -7;
    localize();
    paint();
    turntable.focus({ preventScroll: true });
    requestAnimationFrame(() => model.classList.remove('books-dragging'));
  });

  close.addEventListener('click', () => dialog.close());
  back.addEventListener('click', () => showShelf(true));
  dialog.addEventListener('cancel', event => {
    fitShelfTitles();
    if (!activeChoice) return;
    event.preventDefault();
    showShelf(true);
  });
  dialog.addEventListener('close', () => {
    request++;
    document.body.classList.remove('books-active');
    if (entry.getClientRects().length) entry.focus();
  });
  showCover.addEventListener('click', () => face(0));
  showBlurb.addEventListener('click', () => face(180));

  turntable.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, angle, tilt };
    turntable.setPointerCapture(event.pointerId);
    model.classList.add('books-dragging');
  });
  turntable.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    angle = drag.angle + (event.clientX - drag.x) * 0.9;
    tilt = Math.max(-35, Math.min(35, drag.tilt - (event.clientY - drag.y) * 0.34));
    model.style.setProperty('--books-turn', angle + 'deg');
    model.style.setProperty('--books-tilt', tilt + 'deg');
  });

  function endDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    drag = null;
    model.classList.remove('books-dragging');
    updateFacing();
  }

  turntable.addEventListener('pointerup', endDrag);
  turntable.addEventListener('pointercancel', endDrag);
  turntable.addEventListener('lostpointercapture', endDrag);
  turntable.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') angle -= 15;
    else if (event.key === 'ArrowRight') angle += 15;
    else if (event.key === 'ArrowUp') tilt = Math.min(35, tilt + 8);
    else if (event.key === 'ArrowDown') tilt = Math.max(-35, tilt - 8);
    else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      face(event.key === 'Home' ? 0 : 180);
      return;
    }
    else return;
    event.preventDefault();
    paint();
  });

  document.addEventListener('langchange', localize);
  localize();
})();
