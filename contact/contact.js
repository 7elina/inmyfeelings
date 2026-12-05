(() => {
  "use strict";

  const scriptURL = document.currentScript.src;
  const assetURL = (name) => new URL("assets/" + name, scriptURL).href;
  const frames = window.zelinaContactFrames;
  const mounted = new WeakMap();
  const movingNames = ["envelope", "note", "brooch", "cross", "photo", "front"];
  const paths = {
    envelope: [0.04, 0.49, 0.94, 0.47, 0.12, -2],
    note: [0.11, 0.5, 0.87, 0.6, 0.84, 5],
    brooch: [0.14, 0.51, 0.83, 0.55, 0.77, -5],
    cross: [0.26, 0.63, 0.98, 0.58, 0.66, 13],
    photo: [0.08, 0.52, 0.91, 0.52, 0.81, -5],
    front: [0.02, 0.44, 0.93, 0.45, 0.24, -1]
  };
  const mobileBoxes = [
    {
      paper: [0, 0, 420, 620], watermark: [-205, 386, 825, 174],
      envelope: [38, 128, 344, 387], note: [84, 167, 252, 182],
      brooch: [67, 252, 86, 119], cross: [115, 337, 77, 115],
      photo: [180, 280, 175, 156], front: [53, 254, 315, 268]
    },
    {
      paper: [0, 0, 420, 620], watermark: [-205, 386, 825, 174],
      envelope: [54, 169, 312, 352], note: [167, 117, 242, 180],
      brooch: [22, 126, 70, 96], cross: [280, 309, 91, 135],
      photo: [11, 154, 208, 185], front: [67, 293, 287, 227]
    }
  ];

  const node = (tag, className) => {
    const el = document.createElement(tag);
    el.className = className;
    return el;
  };

  function setBox(element, [left, top, width, height]) {
    Object.assign(element.style, {
      left: left + "px", top: top + "px", width: width + "px", height: height + "px"
    });
  }

  function makePiece(frame) {
    const crop = node("div", "contact-piece");
    const image = node("img", "");
    image.alt = "";
    image.src = assetURL(frame.file);
    image.draggable = false;
    image.decoding = "async";
    const [, , width, height] = frame.box;
    const [left, top, innerWidth, innerHeight] = frame.image;
    Object.assign(image.style, {
      left: (100 * left / width) + "%",
      top: (100 * top / height) + "%",
      width: (100 * innerWidth / width) + "%",
      height: (100 * innerHeight / height) + "%"
    });
    crop.append(image);
    return crop;
  }

  function hit(name, label, keyboard = true) {
    const button = node("button", "contact-hit");
    button.type = "button";
    button.dataset.hit = name;
    button.setAttribute("aria-label", label);
    if (!keyboard) button.tabIndex = -1;
    return button;
  }

  function mount(root) {
    if (mounted.has(root)) return mounted.get(root);
    const { gsap, ScrollTrigger } = window;
    if (!gsap || !ScrollTrigger || !frames) return;
    gsap.registerPlugin(ScrollTrigger);

    const stage = root.querySelector(".contact-stage");
    const art = root.querySelector(".contact-art");
    const toggle = root.querySelector("[data-toggle-letter]");
    const label = toggle.querySelector("[data-toggle-label]");
    const stop = root.querySelector(".contact-stop");
    const embedded = root.hasAttribute("data-contact-embedded");
    const cardDialog = root.querySelector('[data-dialog="card"]');
    const photoDialog = root.querySelector('[data-dialog="photo"]');
    const artControls = node("div", "contact-art contact-art-interactions");
    const envelopeHit = hit("envelope", "Open envelope", false);
    const photoHit = hit("photo", "View photo");
    const noteHit = hit("note", "Read contact card");
    const abort = new AbortController();
    const options = { signal: abort.signal };
    const pieces = {};

    artControls.append(envelopeHit, photoHit, noteHit);
    art.after(artControls);
    for (const name of ["watermark", ...movingNames]) {
      const layer = node("div", "contact-layer");
      const before = makePiece(frames[0][name]);
      const after = movingNames.includes(name) ? makePiece(frames[1][name]) : null;
      layer.append(before);
      if (after) layer.append(after);
      art.append(layer);
      pieces[name] = { layer, before, after };
    }

    let scrollTween;
    let trigger;
    let timeline;
    let requestedOpen;
    let reducedMotion;
    let previousState = "";
    let asOpen = false;

    function updateControls(progress) {
      const open = progress >= 0.54;
      const settled = progress >= 0.94;
      const key = open + ":" + settled;
      if (key === previousState) return;
      previousState = key;
      asOpen = open;
      const action = open ? "Close envelope" : "Open envelope";
      toggle.setAttribute("aria-expanded", open);
      label.textContent = action;
      envelopeHit.setAttribute("aria-label", action);
      photoHit.disabled = !settled;
      noteHit.disabled = !settled;
    }

    function stopProgrammaticScroll() {
      if (!scrollTween) return;
      scrollTween.kill();
      scrollTween = null;
    }

    function endPosition() {
      const end = window.scrollY + stop.getBoundingClientRect().top;
      const limit = document.scrollingElement.scrollHeight - document.documentElement.clientHeight;
      return Math.min(end, limit);
    }

    function goTo(open, animate) {
      if (!trigger) return;
      stopProgrammaticScroll();
      requestedOpen = open;
      if (Math.abs(endPosition() - trigger.end) > 1) trigger.refresh();
      const y = open ? endPosition() : trigger.start;
      if (!animate || reducedMotion) {
        window.scrollTo({ top: y, behavior: "instant" });
        ScrollTrigger.update();
        const progress = open ? 1 : 0;
        timeline.progress(progress);
        updateControls(progress);
        return;
      }

      // Scroll remains the single source of truth for mouse, keyboard and touch.
      const offset = { y: window.scrollY };
      scrollTween = gsap.to(offset, {
        y, duration: open ? 0.94 : 0.78, ease: "power2.inOut",
        onUpdate: () => window.scrollTo({ top: offset.y, behavior: "instant" }),
        onComplete: () => { scrollTween = null; }
      });
    }

    function toggleLetter() {
      const open = !(scrollTween ? requestedOpen : asOpen);
      if (!embedded && stop.id && root.id) {
        const hash = open ? "#" + stop.id : "#" + root.id;
        history.replaceState(history.state, "", hash);
      }
      goTo(open, true);
    }

    function openDialog(dialog) {
      stopProgrammaticScroll();
      if (dialog && !dialog.open) dialog.showModal();
    }

    for (const button of [toggle, envelopeHit]) button.addEventListener("click", toggleLetter, options);
    photoHit.addEventListener("click", () => openDialog(photoDialog), options);
    noteHit.addEventListener("click", () => openDialog(cardDialog), options);
    for (const dialog of [cardDialog, photoDialog].filter(Boolean)) {
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
      }, options);
    }

    root.querySelector("[data-copy]")?.addEventListener("click", async (event) => {
      const target = event.currentTarget;
      const status = root.querySelector(".contact-copy-status");
      try {
        await navigator.clipboard.writeText(target.dataset.copy);
        status.textContent = "RedNote ID copied.";
      } catch {
        const range = document.createRange();
        range.selectNodeContents(target);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        status.textContent = "RedNote ID selected for copying.";
      }
    }, options);

    window.addEventListener("wheel", stopProgrammaticScroll, { ...options, passive: true });
    window.addEventListener("touchstart", stopProgrammaticScroll, { ...options, passive: true });
    window.addEventListener("keydown", (event) => {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(event.key)) {
        stopProgrammaticScroll();
      }
    }, options);

    function useHash() {
      if (!location.hash) return;
      if (location.hash === "#" + stop.id) goTo(true, false);
      if (location.hash === "#" + root.id) goTo(false, false);
    }
    window.addEventListener("hashchange", useHash, options);
    if (!embedded) window.addEventListener("pageshow", useHash, options);

    const media = gsap.matchMedia();
    media.add({
      wide: "(min-width: 701px)",
      small: "(max-width: 700px)",
      reduce: "(prefers-reduced-motion: reduce)"
    }, ({ conditions }) => {
      const { small, reduce } = conditions;
      reducedMotion = reduce;
      previousState = "";
      const boardWidth = small ? 420 : 1440;
      const boardHeight = small ? 620 : 730;
      root.style.setProperty("--contact-board-width", boardWidth + "px");
      root.style.setProperty("--contact-board-height", boardHeight + "px");

      const boxes = small ? mobileBoxes : frames.map((frame) =>
        Object.fromEntries(Object.entries(frame).map(([name, item]) => [name, item.box]))
      );

      const setResponsiveScale = () => {
        const fit = Math.min(stage.clientWidth / boardWidth, stage.clientHeight / boardHeight);
        root.style.setProperty("--contact-fit", fit);
        root.style.setProperty("--contact-unit", fit + "px");
      };
      setResponsiveScale();
      const resize = new ResizeObserver(setResponsiveScale);
      resize.observe(stage);

      setBox(envelopeHit, small ? [70, 326, 275, 149] : [465, 473, 499, 232]);
      setBox(photoHit, small ? [30, 180, 130, 133] : [395, 140, 330, 285]);
      setBox(noteHit, small ? [208, 145, 177, 120] : [791, 122, 368, 239]);

      timeline = gsap.timeline({ paused: true, defaults: { ease: "sine.inOut" } });
      timeline.addLabel("closed", 0).addLabel("open", 1);
      timeline.to({}, { duration: 1 }, 0);

      for (const [name, piece] of Object.entries(pieces)) {
        const from = frames[0][name];
        const to = frames[1][name];
        setBox(piece.layer, boxes[0][name]);
        gsap.set(piece.layer, { rotation: from.angle, opacity: from.opacity, zIndex: from.z });
        if (!piece.after) continue;

        const [left, top, width, height] = boxes[0][name];
        const [nextLeft, nextTop, nextWidth, nextHeight] = boxes[1][name];
        const x = nextLeft + nextWidth / 2 - left - width / 2;
        const y = nextTop + nextHeight / 2 - top - height / 2;
        const end = {
          x, y, rotation: to.angle, scaleX: nextWidth / width, scaleY: nextHeight / height,
          opacity: to.opacity
        };
        const [start, swing, finish, horizontal, vertical, tilt] = paths[name];
        const rise = small ? 11 : 26;
        const mid = {
          x: x * horizontal,
          y: y * vertical - rise,
          rotation: gsap.utils.interpolate(from.angle, to.angle, 0.55) + tilt,
          scaleX: gsap.utils.interpolate(1, end.scaleX, 0.63),
          scaleY: gsap.utils.interpolate(1, end.scaleY, 0.63),
          opacity: gsap.utils.interpolate(from.opacity, to.opacity, 0.53)
        };
        gsap.set(piece.after, { autoAlpha: 0 });
        timeline
          .to(piece.layer, { ...mid, duration: swing - start, ease: "power2.out" }, start)
          .to(piece.layer, { ...end, duration: finish - swing, ease: "power2.inOut" }, swing)
          .to(piece.before, { autoAlpha: 0, duration: 0.24 }, swing - 0.07)
          .to(piece.after, { autoAlpha: 1, duration: 0.23 }, swing - 0.09);
        if (from.z !== to.z) timeline.set(piece.layer, { zIndex: to.z }, name === "photo" ? 0.62 : 0.56);
      }

      updateControls(0);
      if (!reduce) timeline.eventCallback("onUpdate", () => updateControls(timeline.progress()));
      trigger = ScrollTrigger.create({
        trigger: root,
        start: "top top",
        end: endPosition,
        animation: reduce ? undefined : timeline,
        scrub: reduce ? undefined : 0.32,
        onUpdate: reduce ? (self) => {
          const progress = self.progress >= 0.5 ? 1 : 0;
          timeline.progress(progress);
          updateControls(progress);
        } : undefined
      });

      root.dataset.ready = "";
      requestAnimationFrame(() => {
        if (!root.isConnected) return;
        trigger?.refresh();
        useHash();
      });

      return () => {
        resize.disconnect();
        stopProgrammaticScroll();
        trigger = null;
      };
    });

    const dispose = () => {
      abort.abort();
      media.revert();
      art.replaceChildren();
      artControls.remove();
      delete root.dataset.ready;
      mounted.delete(root);
    };
    mounted.set(root, dispose);
    return dispose;
  }

  window.ZelinaContact = { mount };
  document.querySelectorAll("[data-contact]").forEach(mount);
})();
