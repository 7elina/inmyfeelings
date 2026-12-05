(() => {
  'use strict';

  const root = document.getElementById('work');
  const { gsap, Draggable, InertiaPlugin, ScrollTrigger, zelinaWorkLayout: layouts } = window;
  if (!root || !gsap || !Draggable || !layouts) return;
  gsap.registerPlugin(Draggable, InertiaPlugin);

  const stage = root.querySelector('[data-work-stage]');
  const board = root.querySelector('[data-work-board]');
  const stack = root.querySelector('[data-work-stack]');
  const spread = root.querySelector('[data-work-spread]');
  const pickers = root.querySelector('[data-work-pickers]');
  const closeButton = root.querySelector('[data-work-close]');
  const readButton = root.querySelector('[data-work-read]');
  const hint = root.querySelector('[data-work-hint]');
  const reader = root.querySelector('[data-work-reader]');
  const compact = matchMedia('(max-width: 700px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const hover = matchMedia('(hover: hover) and (pointer: fine)');
  const folders = [
    { name: 'Internship Experience', color: '#be879c', tint: '#efd6dd', tab: [225, 119, 450, 68], covers: [3, 4, 5, 6, 14],
      shell: [3, 4, 5, 6, 7, 8, 16, 17], notes: [
        { name: 'Meituan', art: [15, 18, 19, 20, 21, 22, 23, 35], copy: [20, 21, 22] },
        { name: 'Budweiser (Sichuan)', art: [29, 30, 31, 33, 34, 36], copy: [33, 31, 30] },
      ] },
    { name: 'Portfolio', color: '#d9c481', tint: '#f5ebc8', tab: [580, 178, 272, 66], covers: [7, 8, 9, 10, 11, 12, 23],
      shell: [2, 3, 4, 5, 10], notes: [{ name: 'Portfolio notes', art: [21, 22, 23, 24], copy: [24] }] },
    { name: 'Social Media', color: '#96c0d7', tint: '#dcebf1', tab: [809, 222, 350, 72], covers: [13, 15, 16, 17, 18, 19, 20, 21],
      shell: [2, 3, 7, 8, 24], notes: [{ name: 'Social Media notes', art: [11, 20, 21, 22], copy: [22] }] },
  ];
  const artNames = {
    'binder-clip': 'Silver binder clip', 'printed-papers': 'Printed collage papers', 'zelina-id': 'Zelina badge',
    'heart-lace-card': 'Heart lace card', 'heart-safety-pin': 'Heart safety pin', 'oval-doily': 'Oval lace doily',
    'pond-memo': 'Swan pond memo', 'seaside-portrait': 'Seaside photo collage', 'blue-poster': 'Blue portrait poster',
    'swan-slide': 'Swan photo slide', 'violet-card': 'Violet collage card', 'signature-lace-card': 'Signed lace card',
    'cream-scroll': 'Cream paper ornament', 'dotted-scroll-left': 'Dotted paper flourish', 'dotted-scroll-right': 'Dotted paper ornament',
    'sheet-front': 'Loose sheet', 'sheet-middle': 'Loose middle sheet', 'sheet-back': 'Loose back sheet',
  };
  const readerTitle = reader.querySelector('h2');
  const readerContent = reader.querySelector('[data-work-reader-content]');
  const panel = [[], []];
  const drags = [];
  const desktopSize = [1366, 768];
  const mobileSpread = [645, 1448];
  const mobileStack = [1140, 715];
  let active = -1;
  let preview = -1;
  let settledPreview = -1;
  let topLayer = 120;
  let transition;
  let tracking;
  let hoverDelay;
  let blockClickUntil = 0;
  let wheelAt = 0;
  let readerOpener;

  function element(tag, className) {
    const node = document.createElement(tag);
    node.className = className;
    return node;
  }

  function boxStyle(node, [x, y, width, height]) {
    Object.assign(node.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
  }

  function place(box, index, side) {
    if (!compact.matches) return box;
    const [x, y, w, h] = box;
    if (index === -1) return [x - 112, y - 74, w, h];
    return side === 0 ? [x - 134, y - 40, w, h] : [x - 634, y + 622, w, h];
  }

  function fitBoard() {
    const [width, height] = compact.matches ? (active < 0 ? mobileStack : mobileSpread) : desktopSize;
    const heightLimit = compact.matches ? Infinity : Math.max(350, window.innerHeight - 72);
    const factor = Math.min(root.clientWidth / width, heightLimit / height);
    board.style.setProperty('--work-width', `${width}px`);
    board.style.setProperty('--work-height', `${height}px`);
    board.style.setProperty('--work-scale', factor);
    stage.style.height = `${Math.ceil(height * factor)}px`;
  }

  function copy(parent, runs, label = false, readerMode = false) {
    for (const run of runs) {
      if (run.bullets) {
        const list = document.createElement('ul');
        for (const line of run.value.trim().split('\n')) {
          const item = document.createElement('li');
          item.textContent = line;
          list.append(item);
        }
        parent.append(list);
        continue;
      }
      const part = document.createElement(readerMode ? (run.bold ? 'h3' : 'p') : 'span');
      if (!readerMode) Object.assign(part.style, { fontSize: `${run.size}px`, color: run.ink, fontWeight: run.bold ? '700' : '400', textAlign: run.center ? 'center' : '' });
      part.textContent = readerMode ? run.value.trim() : run.value;
      if (!readerMode || part.textContent) parent.append(part);
    }
    if (label) parent.classList.add('is-label');
  }

  function layer(item, box, label = false) {
    const node = element('div', 'work-layer');
    boxStyle(node, box);
    if (item.rotate) node.style.rotate = `${item.rotate}deg`;
    if (item.opacity !== undefined) node.style.opacity = item.opacity;
    if (item.art) {
      const aperture = element('div', 'work-image');
      const picture = new Image();
      picture.alt = '';
      picture.draggable = false;
      picture.decoding = 'async';
      picture.src = `work/assets/${item.art}.${item.format || 'webp'}`;
      const [x, y, w, h, angle] = item.crop || [0, 0, box[2], box[3], 0];
      boxStyle(picture, [x, y, w, h]);
      picture.style.transform = `rotate(${angle}deg) scale(${item.flipX ? -1 : 1}, ${item.flipY ? -1 : 1})`;
      aperture.append(picture);
      node.append(aperture);
    } else {
      node.classList.add('work-copy');
      const run = item.text[0];
      if (run) node.style.fontSize = `${run.size}px`;
      copy(node, item.text, label);
    }
    return node;
  }

  function makeButton(label, className) {
    const button = element('button', className);
    button.type = 'button';
    button.setAttribute('aria-label', label);
    return button;
  }

  const folderButtons = folders.map((folder, i) => {
    const picker = makeButton(`Open ${folder.name}`, 'work-picker');
    picker.textContent = folder.name;
    picker.style.setProperty('--folder-color', folder.color);
    picker.style.setProperty('--folder-tint', folder.tint);
    picker.setAttribute('aria-controls', spread.id);
    picker.addEventListener('click', () => showFolder(i, 'toolbar'));
    pickers.append(picker);
    return picker;
  });
  const covers = folders.map(() => element('div', 'work-folder'));
  const tabs = folders.map((folder, i) => {
    const tab = makeButton(`Open ${folder.name} folder`, 'work-tab');
    tab.setAttribute('aria-controls', spread.id);
    tab.addEventListener('click', event => {
      if (event.detail && performance.now() < blockClickUntil) return;
      showFolder(i, 'tab');
    });
    tab.addEventListener('pointerenter', event => {
      if (!hover.matches || event.pointerType === 'touch' || tracking) return;
      clearTimeout(hoverDelay);
      hoverDelay = setTimeout(() => moveStack(i), 140);
    });
    tab.addEventListener('pointerleave', () => clearTimeout(hoverDelay));
    tab.addEventListener('focus', () => {
      if (tab.matches(':focus-visible')) moveStack(i);
    });
    tab.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
      const direction = ['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1;
      tabs[gsap.utils.wrap(0, folders.length, i + direction)].focus();
      event.preventDefault();
    });
    return tab;
  });
  const frontButton = makeButton('Open the front folder', 'work-tab');
  frontButton.tabIndex = -1;
  frontButton.setAttribute('aria-controls', spread.id);
  frontButton.addEventListener('click', event => {
    if (event.detail && performance.now() < blockClickUntil) return;
    showFolder(folders.length - 1, 'tab');
  });

  function renderStack() {
    const address = layouts[0];
    const backdrop = address.filter(item => item.id <= 2)
      .map(item => layer(item, place(item.box, -1)));
    folders.forEach((folder, i) => {
      const selected = address.filter(item => folder.covers.includes(item.id));
      covers[i].replaceChildren(...selected.map(item => layer(item, place(item.box, -1), !!item.text)));
      boxStyle(tabs[i], place(folder.tab, -1));
    });
    boxStyle(frontButton, place([182, 292, 1034, 476], -1));
    stack.replaceChildren(...backdrop, ...covers, frontButton, ...tabs);
  }

  function moveStack(index, offset = 0, live = false) {
    preview = index;
    folderButtons.forEach((button, i) => button.toggleAttribute('data-preview', i === index && active < 0));
    covers.forEach((cover, i) => {
      const lowered = index >= 0 && i > index;
      const lift = lowered ? (compact.matches ? 90 : 72) + (i - index - 1) * 21 : (i === index ? -10 : 0);
      const surfaces = i === folders.length - 1 ? [cover, tabs[i], frontButton] : [cover, tabs[i]];
      gsap.to(surfaces, { y: reduced.matches ? 0 : lift, x: reduced.matches ? 0 : offset * (0.46 + i * 0.19),
        rotation: reduced.matches ? 0 : offset * 0.012, duration: reduced.matches ? 0 : (live ? 0.16 : 0.48), ease: 'power3.out', overwrite: 'auto' });
    });
  }

  function stepStack(direction) {
    const current = preview >= 0 ? preview : folders.length - 1;
    settledPreview = gsap.utils.wrap(0, folders.length, current + direction);
    moveStack(settledPreview);
  }

  stack.addEventListener('pointerleave', () => { if (!tracking) moveStack(settledPreview); });
  stack.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    clearTimeout(hoverDelay);
    tracking = { id: event.pointerId, x: event.clientX, y: event.clientY, offset: 0, moving: false };
  });
  window.addEventListener('pointermove', event => {
    if (tracking?.id !== event.pointerId) return;
    const dx = event.clientX - tracking.x;
    const dy = event.clientY - tracking.y;
    if (!tracking.moving && Math.abs(dy) > Math.abs(dx) + 8) { tracking = null; return; }
    if (!tracking.moving && Math.abs(dx) < 10) return;
    if (!tracking.moving) stack.setPointerCapture(event.pointerId);
    tracking.moving = true;
    tracking.offset = dx;
    stack.classList.add('is-sliding');
    moveStack(preview, gsap.utils.clamp(-110, 110, dx), true);
  }, { passive: true });
  function endSlide(event) {
    if (tracking?.id !== event.pointerId) return;
    const { moving, offset } = tracking;
    tracking = null;
    if (!moving) return;
    stack.classList.remove('is-sliding');
    blockClickUntil = performance.now() + 300;
    if (event.type === 'pointerup' && Math.abs(offset) >= 28) stepStack(offset < 0 ? -1 : 1);
    else moveStack(preview);
  }
  window.addEventListener('pointerup', endSlide);
  window.addEventListener('pointercancel', endSlide);
  stack.addEventListener('wheel', event => {
    if (Math.abs(event.deltaX) < Math.max(8, Math.abs(event.deltaY))) return;
    event.preventDefault();
    const now = performance.now();
    if (now - wheelAt < 240) return;
    wheelAt = now;
    stepStack(event.deltaX > 0 ? -1 : 1);
  }, { passive: false });

  function readNotes(index, note, opener) {
    const items = layouts[index + 1];
    readerTitle.textContent = note?.name || folders[index].name;
    readerContent.replaceChildren();
    for (const { copy: ids } of note ? [note] : folders[index].notes) {
      for (const id of ids) {
        const { text } = items.find(item => item.id === id);
        copy(readerContent, text, false, true);
      }
    }
    readerOpener = opener;
    reader.showModal();
  }

  reader.addEventListener('click', event => { if (event.target === reader) reader.close(); });
  reader.addEventListener('close', () => readerOpener?.isConnected && readerOpener.focus({ preventScroll: true }));
  readButton.addEventListener('click', () => readNotes(active, null, readButton));

  function clearDrags() {
    for (const drag of drags.splice(0)) {
      gsap.killTweensOf(drag.target);
      drag.kill();
    }
  }

  function addDrag(piece, index, note) {
    const margin = 6;
    const bounds = {
      minX: Math.min(0, margin - piece.offsetLeft),
      minY: Math.min(0, margin - piece.offsetTop),
      maxX: Math.max(0, board.clientWidth - margin - piece.offsetLeft - piece.offsetWidth),
      maxY: Math.max(0, board.clientHeight - margin - piece.offsetTop - piece.offsetHeight),
    };
    const move = Draggable.create(piece, {
      type: 'x,y', bounds, inertia: !reduced.matches, edgeResistance: 0.88,
      minimumMovement: 5, maxDuration: 0.58, dragClickables: true, zIndexBoost: false,
      cursor: 'grab', activeCursor: 'grabbing',
      onDragStart() { piece.style.zIndex = ++topLayer; piece.classList.add('is-held'); },
      onRelease() { piece.classList.remove('is-held'); },
      onClick() { if (note && !reader.open) readNotes(index, note, piece); },
    })[0];
    drags.push(move);
    piece.addEventListener('keydown', event => {
      if (note && ['Enter', ' '].includes(event.key)) {
        event.preventDefault();
        readNotes(index, note, piece);
        return;
      }
      const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const step = arrows[event.key];
      if (!step) return;
      event.preventDefault();
      gsap.killTweensOf(piece);
      piece.style.zIndex = ++topLayer;
      move.update(true);
      const distance = event.shiftKey ? 40 : 12;
      gsap.set(piece, { x: gsap.utils.clamp(move.minX, move.maxX, move.x + step[0] * distance),
        y: gsap.utils.clamp(move.minY, move.maxY, move.y + step[1] * distance) });
      move.update();
    });
  }

  function makePiece(items, index, side, note) {
    const boxes = items.map(item => {
      const box = place(item.box, index, side);
      if (index !== 0 || item.id !== 30) return box;
      // Canva positions the body lower within this text frame, below the job title.
      return [box[0], box[1] + 41, box[2], box[3] - 41];
    });
    const bounds = boxes.map(([x, y, width, height], i) => {
      const radians = (items[i].rotate || 0) * Math.PI / 180;
      const sin = Math.abs(Math.sin(radians));
      const cos = Math.abs(Math.cos(radians));
      const w = width * cos + height * sin;
      const h = height * cos + width * sin;
      return [x + (width - w) / 2, y + (height - h) / 2, w, h];
    });
    const x = Math.min(...bounds.map(box => box[0]));
    const y = Math.min(...bounds.map(box => box[1]));
    const w = Math.max(...bounds.map(box => box[0] + box[2])) - x;
    const h = Math.max(...bounds.map(box => box[1] + box[3])) - y;
    const piece = element('div', 'work-piece');
    piece.tabIndex = 0;
    piece.setAttribute('role', note ? 'button' : 'group');
    const name = note ? note.name : (artNames[items[0].art] || items[0].art.replaceAll('-', ' '));
    piece.setAttribute('aria-label', note ? `${name}. Move with arrow keys or read with Enter.` : `${name}. Move with arrow keys.`);
    boxStyle(piece, [x, y, w, h]);
    const front = note ? items.find(item => item.art)?.id : items[0].id;
    piece.style.zIndex = front + 5;
    items.forEach((item, i) => {
      const [left, top, width, height] = boxes[i];
      const label = !!item.text && item.text[0]?.bold;
      piece.append(layer(item, [left - x, top - y, width, height], label));
    });
    panel[side].push({ piece, note });
    return piece;
  }

  function renderSpread(index) {
    const folder = folders[index];
    const items = layouts[index + 1];
    const left = element('div', 'work-wing');
    const right = element('div', 'work-wing');
    const wings = [left, right];
    panel[0] = [];
    panel[1] = [];
    const backdrop = items.filter(item => item.id === 1 && !compact.matches);
    spread.replaceChildren(...backdrop.map(item => layer(item, item.box)), ...wings);
    spread.setAttribute('aria-label', `${folder.name} open folder`);
    const grouped = new Set(folder.notes.flatMap(note => note.art));
    for (const item of items) {
      if (item.id < 2 || grouped.has(item.id)) continue;
      const side = item.box[0] + item.box[2] / 2 >= 690 ? 1 : 0;
      if (folder.shell.includes(item.id)) {
        const fixed = layer(item, place(item.box, index, side), !!item.text);
        fixed.style.zIndex = item.id + 5;
        wings[side].append(fixed);
      } else {
        wings[side].append(makePiece([item], index, side));
      }
    }
    for (const note of folder.notes) {
      const noteItems = items.filter(item => note.art.includes(item.id));
      const side = noteItems.find(item => item.art).box[0] > 650 ? 1 : 0;
      wings[side].append(makePiece(noteItems, index, side, note));
    }
    return wings;
  }

  function updateControls() {
    folderButtons.forEach((button, i) => {
      button.setAttribute('aria-expanded', String(active === i));
      button.toggleAttribute('data-preview', active < 0 && preview === i);
    });
    tabs.forEach((tab, i) => tab.setAttribute('aria-expanded', String(active === i)));
    closeButton.hidden = readButton.hidden = active < 0;
    hint.textContent = active < 0 ? 'Slide the stack or select a tab' : 'Drag the pieces · Select a note to read';
  }

  function alignWork() {
    if (Math.abs(root.getBoundingClientRect().top) < 4) return;
    root.scrollIntoView({ block: 'start', behavior: reduced.matches ? 'instant' : 'smooth' });
  }

  function finishOpen(index, wings) {
    gsap.set(wings, { clearProps: 'transform,visibility,opacity' });
    gsap.set(spread, { clearProps: 'transform,visibility,opacity' });
    stack.hidden = true;
    spread.inert = false;
    for (const { piece, note } of panel.flat()) addDrag(piece, index, note);
    ScrollTrigger?.refresh();
  }

  function showFolder(index, source = '', immediate = false) {
    if (active === index && !immediate) return;
    const fromStack = active < 0;
    transition?.kill();
    clearDrags();
    active = index;
    spread.hidden = false;
    spread.inert = true;
    stack.inert = true;
    const wings = renderSpread(index);
    fitBoard();
    updateControls();
    if (source === 'tab') closeButton.focus({ preventScroll: true });
    if (source) alignWork();
    if (immediate || reduced.matches) {
      finishOpen(index, wings);
      return;
    }
    const pieces = panel.flat().map(({ piece }) => piece);
    transition = gsap.timeline({ onComplete: () => finishOpen(index, wings) });
    if (fromStack) {
      transition.to(stack, { autoAlpha: 0, y: 60, duration: 0.26, ease: 'power2.in', overwrite: 'auto' }, 0);
    }
    transition.fromTo(spread, { autoAlpha: 0, y: fromStack ? 150 : 30, rotation: fromStack ? -9 : -2, scale: fromStack ? 0.82 : 0.96 },
      { autoAlpha: 1, y: 0, rotation: 0, scale: 1, duration: 0.68, ease: 'power3.out' }, fromStack ? 0.09 : 0);
    if (!compact.matches) {
      transition.fromTo(wings[0], { x: 160, rotateY: -61, transformOrigin: '50% 50%', transformPerspective: 1200 },
        { x: 0, rotateY: 0, duration: 0.66, ease: 'power3.out' }, 0.16);
      transition.fromTo(wings[1], { x: -72, rotateY: 18, transformOrigin: '50% 50%', transformPerspective: 1200 },
        { x: 0, rotateY: 0, duration: 0.62, ease: 'power3.out' }, 0.16);
    }
    transition.fromTo(pieces, { y: 21, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.31, stagger: 0.014, ease: 'power2.out' }, 0.33);
  }

  function closeFolder() {
    if (active < 0 || reader.open) return;
    const last = active;
    const returnToTop = stage.getBoundingClientRect().top < 0;
    transition?.kill();
    clearDrags();
    spread.inert = true;
    active = -1;
    settledPreview = -1;
    updateControls();
    folderButtons[last].focus({ preventScroll: true });
    moveStack(-1);
    const complete = () => {
      spread.hidden = true;
      spread.replaceChildren();
      stack.hidden = false;
      stack.inert = false;
      fitBoard();
      if (returnToTop) alignWork();
      ScrollTrigger?.refresh();
    };
    if (reduced.matches) {
      gsap.set(stack, { clearProps: 'transform,visibility,opacity' });
      complete();
      return;
    }
    transition = gsap.timeline();
    transition.to(spread, { autoAlpha: 0, scale: 0.88, y: 76, rotation: -5, duration: 0.26, ease: 'power2.in' });
    transition.call(complete);
    transition.fromTo(stack, { autoAlpha: 0, y: 38 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power3.out', clearProps: 'transform,visibility,opacity' });
  }

  closeButton.addEventListener('click', closeFolder);
  root.addEventListener('keydown', event => { if (event.key === 'Escape' && !event.defaultPrevented) closeFolder(); });
  const onLayoutChange = () => {
    renderStack();
    moveStack(preview);
    fitBoard();
    if (active >= 0) showFolder(active, '', true);
  };
  compact.addEventListener('change', onLayoutChange);
  reduced.addEventListener('change', onLayoutChange);
  window.addEventListener('resize', fitBoard, { passive: true });
  renderStack();
  fitBoard();
  updateControls();
})();
