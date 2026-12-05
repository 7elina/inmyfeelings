(() => {
  'use strict';

  const layout = window.zelinaHomeLayout;
  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);

  const section = document.querySelector('.home-sequence');
  const stop = section.querySelector('#about');
  const stage = section.querySelector('.panorama');
  const artboard = section.querySelector('.artboard');
  const scenes = [...artboard.querySelectorAll('.scene')];
  const masthead = document.querySelector('.masthead');
  const mastheadPaper = masthead.querySelector('.masthead-paper');
  const links = [...masthead.querySelectorAll('a')];
  const workSection = document.getElementById('work');
  const contactSection = document.getElementById('contact');
  const gallerySection = document.getElementById('gallery');
  const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const wordmark = layout.pages[0].find(item => item.name === 'signature');
  masthead.querySelector('.wordmark img').src = wordmark.src;

  const compactSize = { width: 480, height: 760 };
  const compactPoses = [
    {
      folder: [17, 104, 446, 632],
      binder: [0, 105, 267], resume: [113, 232, 338],
      portraits: [259, 180, 192], note: [79, 300, 258],
      starfish: [340, 131, 126], necklace: [334, 145, 102],
      poster: [47, 519, 139], letter: [53, 410, 87],
      flourish: [0, 534, 124], ink: [346, 408, 119],
      dots: [350, 465, 116], edge: [477, 435, 39],
    },
    {
      note: [133, 276, 315],
      starfish: [17, 112, 142], portraits: [27, 167, 255],
      poster: [300, 99, 153], key: [27, 465, 122],
      dots: [342, 529, 102], ink: [379, 564, 71],
      letter: [362, 598, 95], 'pink-paper': [327, 547, 106],
      flourish: [347, 589, 114], watermark: [20, 652, 300],
    },
  ];

  const sharedLayers = new Set(['paper', 'signature', 'header-paper', 'nav-0', 'nav-1', 'nav-2', 'nav-3', 'nav-4']);
  const images = {
    portraits: { label: 'Photo booth portraits', src: layout.contactSheet },
    binder: { label: 'Silver clip and portrait collage' },
  };
  const dialog = document.querySelector('.photo-viewer');
  const dialogImage = dialog.querySelector('img');
  const close = dialog.querySelector('.close-viewer');
  let lastPhoto, opening;

  function openPhoto(key, src, opener) {
    if (dialog.open || opening) return;

    const photo = images[key];
    const preview = () => {
      opening = null;
      dialogImage.src = photo.src || src;
      dialogImage.alt = photo.label;
      dialog.querySelector('figcaption').textContent = photo.label;
      lastPhoto = opener;
      dialog.showModal();
      close.focus({ preventScroll: true });
      if (!mediaQuery.matches) {
        gsap.fromTo(dialog.querySelector('figure'),
          { autoAlpha: 0, y: 20, scale: 0.96, rotation: -2 },
          { autoAlpha: 1, y: 0, scale: 1, rotation: 0, duration: 0.33, ease: 'power3.out', clearProps: 'all' });
      }
    };
    if (mediaQuery.matches || !opener?.classList.contains('media-control')) {
      preview();
      return;
    }

    // The inner button lifts independently of the outer scroll animation.
    opening = gsap.timeline({ onComplete: preview });
    opening.to(opener, { y: -11, scale: 1.042, rotation: 2, duration: 0.22, ease: 'back.out(1.55)', overwrite: 'auto' });
  }

  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    const opener = lastPhoto;
    lastPhoto = null;
    if (!opener?.isConnected || opener.closest('[inert]')) return;
    if (opener.classList.contains('media-control')) gsap.set(opener, { clearProps: 'transform' });
    opener.focus({ preventScroll: true });
  });

  function getPose(item, index, compact, note) {
    const [x, y, width, height] = item.box;
    if (!compact) return { x, y, width, height, angle: item.angle, scale: 1 };

    const positions = compactPoses[index];
    const target = positions[item.name];
    if (target) {
      return {
        x: target[0], y: target[1], width: target[2],
        height: target[3] ?? height * target[2] / width, angle: item.angle,
        scale: target[2] / width,
      };
    }
    if (item.name.startsWith('note-')) {
      const [noteX, noteY, noteWidth] = positions.note;
      const ratio = noteWidth / note.box[2];
      return { x: noteX + (x - note.box[0]) * ratio, y: noteY + (y - note.box[1]) * ratio,
        width: width * ratio, height: height * ratio, angle: item.angle, scale: ratio };
    }
    return { x: x / 3, y: 101 + y * 0.75, width: width * 0.56, height: height * 0.56,
      angle: item.angle, scale: 0.56 };
  }

  function putImage(windowNode, item, pose) {
    const img = new Image();
    img.alt = '';
    img.draggable = false;
    img.decoding = 'async';
    img.src = item.src;
    const [x, y, w, h, angle] = item.crop;
    const sx = pose.width / item.box[2];
    const sy = pose.height / item.box[3];
    Object.assign(img.style, {
      left: `${x * sx}px`, top: `${y * sy}px`, width: `${w * sx}px`, height: `${h * sy}px`,
      transform: `rotate(${angle}deg) scale(${item.flip[0] ? -1 : 1}, ${item.flip[1] ? -1 : 1})`,
    });
    windowNode.append(img);
  }

  function makeLayer(item, pose) {
    const node = document.createElement('div');
    node.className = 'layer';
    node.dataset.layer = item.name;
    Object.assign(node.style, {
      left: `${pose.x}px`, top: `${pose.y}px`, width: `${pose.width}px`, height: `${pose.height}px`,
    });
    gsap.set(node, { rotation: pose.angle });

    let visual = document.createElement('div');
    if (item.src) {
      visual.className = 'layer-visual picture-window';
      if (images[item.name]) {
        const button = document.createElement('button');
        button.className = 'media-control';
        button.type = 'button';
        button.setAttribute('aria-label', `Open ${images[item.name].label.toLowerCase()}`);
        button.addEventListener('click', () => openPhoto(item.name, item.src, button));
        if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
          button.addEventListener('pointerenter', () => {
            if (!mediaQuery.matches && !opening && !dialog.open) {
              gsap.to(button, { y: -4, rotation: -1, duration: 0.23, ease: 'power2.out', overwrite: 'auto' });
            }
          });
          button.addEventListener('pointerleave', () => {
            if (!opening && !dialog.open) gsap.to(button, { y: 0, rotation: 0, duration: 0.25, ease: 'power2.out', overwrite: 'auto' });
          });
        }
        button.append(visual);
        node.append(button);
      } else {
        node.setAttribute('aria-hidden', 'true');
        node.append(visual);
      }
      putImage(visual, item, pose);
    } else {
      visual.className = 'layer-visual';
      visual.style.color = item.color;
      if (item.text) {
        visual.classList.add('copy-layer');
        visual.textContent = item.text;
        Object.assign(visual.style, { fontSize: `${item.font * pose.scale}px`, fontWeight: item.weight,
          lineHeight: String(item.leading || 1.3), letterSpacing: `${item.spacing * pose.scale}px` });
      } else {
        visual.style.background = item.color;
        node.setAttribute('aria-hidden', 'true');
      }
      node.append(visual);
    }
    visual.style.opacity = item.opacity;
    return { node, pose, name: item.name };
  }

  function render(index, compact) {
    const page = layout.pages[index];
    const note = page.find(item => item.name === 'note');
    const layers = page.filter(item => !sharedLayers.has(item.name))
      .map(item => makeLayer(item, getPose(item, index, compact, note)));
    scenes[index].replaceChildren(...layers.map(layer => layer.node));
    return layers;
  }

  function setActive(index) {
    const state = index ? 'about' : 'home';
    if (section.dataset.view === state) return;
    section.dataset.view = state;
    scenes.forEach((scene, i) => {
      scene.inert = i !== index;
      scene.setAttribute('aria-hidden', i === index ? 'false' : 'true');
    });
    updateMasthead();
  }

  function updateMasthead() {
    const viewportLine = window.innerHeight * 0.42;
    let location = section.dataset.view || 'home';
    if (contactSection?.getBoundingClientRect().top <= viewportLine) location = 'contact';
    else if (gallerySection?.getBoundingClientRect().top <= viewportLine) location = 'gallery';
    else if (workSection?.getBoundingClientRect().top <= viewportLine) location = 'work';
    if (masthead.dataset.portfolioSection === location) return;
    masthead.dataset.portfolioSection = location;
    for (const link of links) {
      const anchor = link.getAttribute('href');
      if (link.closest('nav') && anchor === '#' + location) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }

  let mastheadFrame = 0;
  const scheduleMasthead = () => {
    if (mastheadFrame) return;
    mastheadFrame = requestAnimationFrame(() => {
      mastheadFrame = 0;
      updateMasthead();
    });
  };
  window.addEventListener('scroll', scheduleMasthead, { passive: true });
  window.addEventListener('resize', scheduleMasthead, { passive: true });

  function localTransform(from, to) {
    const rotation = ((to.angle - from.angle + 540) % 360) - 180;
    return {
      x: to.x + to.width / 2 - from.x - from.width / 2,
      y: to.y + to.height / 2 - from.y - from.height / 2,
      scaleX: to.width / from.width,
      scaleY: to.height / from.height,
      rotation: from.angle + rotation,
    };
  }

  function connectPair(timeline, before, after) {
    const from = before.pose;
    const to = after.pose;
    const outbound = localTransform(from, to);
    const inbound = localTransform(to, from);
    if (before.name === 'portraits') {
      // The two Canva photo borders already have opposite tilts baked in.
      outbound.rotation -= 14;
      inbound.rotation += 14;
    }
    const startAt = before.name === 'portraits' ? 0.16 : 0.08;
    const duration = 1 - startAt;
    timeline.to(before.node, { ...outbound, duration }, startAt);
    gsap.set(after.node, inbound);
    timeline.to(after.node, {
      x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: to.angle, duration,
    }, startAt);
    timeline.to(before.node, { autoAlpha: 0, duration: 0.28, ease: 'none' }, 0.44);
    timeline.to(after.node, { autoAlpha: 1, duration: 0.28, ease: 'none' }, 0.44);
  }

  const match = gsap.matchMedia();
  match.add({
    compact: '(max-width: 700px)',
    wide: '(width > 700px)',
    reduce: '(prefers-reduced-motion: reduce)',
  }, context => {
    const { compact, reduce } = context.conditions;
    const size = compact ? compactSize : layout;
    const [before, after] = [render(0, compact), render(1, compact)];

    const resizeArt = () => {
      const scale = Math.min(stage.clientWidth / size.width, stage.clientHeight / size.height);
      document.documentElement.style.setProperty('--art-width', `${size.width}px`);
      document.documentElement.style.setProperty('--art-height', `${size.height}px`);
      document.documentElement.style.setProperty('--fit', String(scale));
      document.documentElement.style.setProperty('--masthead-width', `${size.width * scale}px`);
    };
    resizeArt();
    const resize = new ResizeObserver(resizeArt);
    resize.observe(stage);

    const common = { trigger: section, start: 'top top', end: () => '+=' + stop.offsetTop, invalidateOnRefresh: true, id: 'home-collage' };
    const afterNodes = after.map(layer => layer.node);
    gsap.set(afterNodes, { autoAlpha: 0 });
    if (reduce) {
      let selected;
      const selectScene = scroll => {
        const next = scroll.progress >= 0.5 ? 1 : 0;
        if (next === selected) return;
        selected = next;
        gsap.set(before.map(layer => layer.node), { autoAlpha: 1-next });
        gsap.set(afterNodes, { autoAlpha: next });
        gsap.set(mastheadPaper, { opacity: next });
        setActive(next);
      };
      ScrollTrigger.create({ ...common, onUpdate: selectScene, onRefresh: selectScene });
    } else {
      setActive(0);
      const timeline = gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        scrollTrigger: { ...common, scrub: 0.42 },
        onUpdate() { setActive(this.progress() >= 0.54 ? 1 : 0); },
      }).addLabel('home', 0);
      const arrivals = new Map(after.map(layer => [layer.name,layer]));
      for (const layer of before) {
        const next = arrivals.get(layer.name);
        if (next) {
          connectPair(timeline, layer, next);
          arrivals.delete(layer.name);
          continue;
        }
        const early = layer.name === 'folder' || layer.name === 'resume' || layer.name === 'binder';
        timeline.to(layer.node, {
          y: -size.height * (early ? 1.04 : 0.58),
          x: early ? 0 : (layer.pose.x < size.width / 2 ? -18 : 23),
          rotation: layer.pose.angle + (early ? 1.5 : 7),
          duration: early ? 0.91 : 0.73, ease: 'power1.inOut',
        }, early ? 'home' : 0.15);
        timeline.to(layer.node, { autoAlpha: 0, duration: 0.28, ease: 'none' }, early ? 0.52 : 0.42);
      }
      for (const layer of arrivals.values()) {
        gsap.set(layer.node, { y: size.height * 0.35, rotation: layer.pose.angle - 5 });
        timeline.to(layer.node, { y: 0, rotation: layer.pose.angle, duration: 0.58, ease: 'power2.out' }, 0.42);
        timeline.to(layer.node, { autoAlpha: 1, duration: 0.34, ease: 'power1.out' }, 0.42);
      }
      timeline.to(mastheadPaper, { opacity: 1, duration: 0.34, ease: 'none' }, 0.16);
      timeline.addLabel('about', 1);
    }
    return () => resize.disconnect();
  }, section);

  function align(target, immediate = false) {
    target.scrollIntoView({ block: 'start', behavior: immediate || mediaQuery.matches ? 'instant' : 'smooth' });
  }

  for (const link of links) {
    const fallbackAnchor = link.dataset.sectionLink ? '#' + link.dataset.sectionLink : link.getAttribute('href');
    if (!fallbackAnchor.startsWith('#')) continue;
    link.addEventListener('click', event => {
      const target = document.getElementById(fallbackAnchor.slice(1));
      if (target) {
        event.preventDefault();
        if (location.hash !== fallbackAnchor) history.pushState(null, '', fallbackAnchor);
        align(target);
      } else if (fallbackAnchor === '#gallery') {
        event.preventDefault();
        openPhoto('portraits', layout.contactSheet, link);
      } else if (fallbackAnchor === '#work') {
        event.preventDefault();
      }
    });
  }
  const work = masthead.querySelector('a[href="#work"]');
  if (document.getElementById('work')) work.removeAttribute('aria-disabled');
  window.addEventListener('popstate', () => {
    const target = document.getElementById(location.hash.slice(1)) || section;
    align(target, true);
  });

  // Apply a direct link after the browser finishes navigating and restoring history.
  ScrollTrigger.refresh();
  const initialState = location.hash || (new URLSearchParams(location.search).get('view') === 'about' ? '#about' : '#home');
  const applyStart = () => {
    if ((location.hash || initialState) !== initialState) return;
    const otherSection = ['#work', '#gallery', '#contact', '#contact-open'].includes(initialState);
    if (otherSection) {
      const target = document.getElementById(initialState.slice(1));
      if (target) align(target, true);
      ScrollTrigger.update();
      return;
    }
    const trigger = ScrollTrigger.getById('home-collage');
    if (!trigger) return;
    const after = initialState === '#about';
    window.scrollTo({ top: after ? trigger.end : trigger.start, behavior: 'instant' });
    ScrollTrigger.update();
    trigger.getTween()?.progress(1);
    trigger.animation?.progress(after ? 1 : 0);
  };
  if (['#home', '#about', '#work', '#gallery', '#contact', '#contact-open'].includes(initialState)) {
    if (document.readyState === 'complete') requestAnimationFrame(applyStart);
    else window.addEventListener('load', () => requestAnimationFrame(applyStart), { once: true });
  }
  window.addEventListener('pagehide', event => { if (!event.persisted) match.revert(); }, { once: true });
})();
