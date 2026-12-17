(() => {
  "use strict";

  const data = window.NANJING_MAP_DATA;
  if (!data || !Array.isArray(data.locations)) {
    console.error("南京地图数据未加载。");
    return;
  }

  const mapMarkers = document.getElementById("mapMarkers");
  const locationRail = document.getElementById("locationRail");
  const gallery = document.getElementById("gallery");
  const galleryTitle = document.getElementById("galleryTitle");
  const galleryNumber = document.getElementById("galleryNumber");
  const galleryCount = document.getElementById("galleryCount");
  const galleryGrid = document.getElementById("galleryGrid");
  const galleryScroll = document.getElementById("galleryScroll");
  const closeGalleryButton = document.getElementById("closeGallery");
  const lightbox = document.getElementById("lightbox");
  const lightboxImage = document.getElementById("lightboxImage");
  const lightboxCounter = document.getElementById("lightboxCounter");
  const closeLightboxButton = document.getElementById("closeLightbox");
  const previousPhotoButton = document.getElementById("prevPhoto");
  const nextPhotoButton = document.getElementById("nextPhoto");

  const state = {
    location: null,
    photos: [],
    lightboxIndex: -1,
    imageLoadToken: 0,
    closeAfterPop: false,
    historyOwned: false,
    lastGalleryTrigger: null,
    lastLightboxTrigger: null,
    touchStartX: null,
    galleryDrag: null,
    suppressGalleryClick: false,
    suppressGalleryClickTimer: 0
  };

  const preloaded = new Set();

  function getLocation(id) {
    return data.locations.find((location) => location.id === id) || null;
  }

  function getPhotoPath(location, index, kind) {
    const number = String(index + 1).padStart(2, "0");
    const suffix = kind === "thumb" ? "-thumb" : "";
    return `./assets/photos/${location.id}/${number}${suffix}.webp`;
  }

  function getPhotos(location) {
    return Array.from({ length: location.photoCount }, (_, index) => ({
      thumb: getPhotoPath(location, index, "thumb"),
      full: getPhotoPath(location, index, "full")
    }));
  }

  function coordinatesToPercent(location) {
    const { west, east, south, north } = data.bounds;
    const mercatorY = (latitude) => {
      const radians = (latitude * Math.PI) / 180;
      return Math.log(Math.tan(Math.PI / 4 + radians / 2));
    };
    return {
      x: ((location.lon - west) / (east - west)) * 100,
      y: ((mercatorY(north) - mercatorY(location.lat)) / (mercatorY(north) - mercatorY(south))) * 100
    };
  }

  function preloadThumbnails(location) {
    if (preloaded.has(location.id)) return;
    preloaded.add(location.id);
    for (let index = 0; index < Math.min(2, location.photoCount); index += 1) {
      const image = new Image();
      image.src = getPhotoPath(location, index, "thumb");
    }
  }

  function createMarker(location, index) {
    const { x, y } = coordinatesToPercent(location);
    const marker = document.createElement("button");
    marker.type = "button";
    marker.className = "map-marker";
    marker.dataset.locationId = location.id;
    marker.dataset.labelPos = location.labelPosition;
    marker.style.setProperty("--x", `${x}%`);
    marker.style.setProperty("--y", `${y}%`);
    marker.style.setProperty("--index", index);
    marker.setAttribute("aria-label", `查看${location.name}的照片，共 ${location.photoCount} 张`);

    const pin = document.createElement("span");
    pin.className = "marker__pin";
    pin.setAttribute("aria-hidden", "true");
    pin.textContent = location.number;

    const label = document.createElement("span");
    label.className = "marker__label";
    label.setAttribute("aria-hidden", "true");

    const fullLabel = document.createElement("span");
    fullLabel.className = "label-full";
    fullLabel.textContent = location.mapLabel || location.name;

    const shortLabel = document.createElement("span");
    shortLabel.className = "label-short";
    shortLabel.textContent = location.shortName;

    label.append(fullLabel, shortLabel);
    marker.append(pin, label);

    marker.addEventListener("pointerenter", () => preloadThumbnails(location));
    marker.addEventListener("focus", () => preloadThumbnails(location));
    marker.addEventListener("click", () => {
      openGallery(location.id, { pushHistory: true, trigger: marker });
    });

    return marker;
  }

  function createRailButton(location) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "rail-button";
    button.dataset.locationId = location.id;
    button.setAttribute("aria-label", `查看${location.name}的照片`);

    const number = document.createElement("span");
    number.textContent = location.number;
    const name = document.createElement("b");
    name.textContent = location.shortName;
    button.append(number, name);

    button.addEventListener("click", () => {
      openGallery(location.id, { pushHistory: true, trigger: button });
    });
    return button;
  }

  function setActiveLocation(locationId) {
    document.querySelectorAll(".map-marker, .rail-button").forEach((button) => {
      const isActive = button.dataset.locationId === locationId;
      button.classList.toggle("is-active", isActive);
      if (isActive) {
        button.setAttribute("aria-current", "true");
      } else {
        button.removeAttribute("aria-current");
      }
    });
  }

  function openGallery(locationId, options = {}) {
    const { pushHistory = false, trigger = null } = options;
    const location = getLocation(locationId);
    if (!location) return;

    const wasClosed = !gallery.classList.contains("is-open");
    state.location = location;
    state.photos = getPhotos(location);
    state.lastGalleryTrigger = trigger || document.activeElement;

    galleryTitle.textContent = location.name;
    galleryNumber.textContent = location.number;
    galleryCount.textContent = `${location.photoCount} 张照片`;
    galleryGrid.replaceChildren();

    state.photos.forEach((photo, index) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "photo-card";
      card.setAttribute("aria-label", `放大${location.name}的第 ${index + 1} 张照片`);

      const image = document.createElement("img");
      image.src = photo.thumb;
      image.alt = `${location.name}，照片 ${index + 1}`;
      image.loading = index < 2 ? "eager" : "lazy";
      image.decoding = "async";
      image.draggable = false;

      const showImage = () => image.classList.add("is-loaded");
      image.addEventListener("load", showImage, { once: true });
      if (image.complete) showImage();

      card.append(image);
      card.addEventListener("click", () => openLightbox(index, card));
      galleryGrid.append(card);
    });

    gallery.inert = false;
    gallery.classList.add("is-open");
    gallery.setAttribute("aria-hidden", "false");
    document.body.classList.add("has-overlay");
    setActiveLocation(location.id);
    galleryScroll.classList.remove("is-dragging");
    state.galleryDrag = null;
    state.suppressGalleryClick = false;
    galleryScroll.scrollTop = 0;

    if (pushHistory && window.location.hash !== `#${location.id}`) {
      window.history.pushState({ galleryLocation: location.id }, "", `#${location.id}`);
      state.historyOwned = true;
    }

    if (wasClosed) {
      window.requestAnimationFrame(() => galleryScroll.focus({ preventScroll: true }));
    }
  }

  function closeGalleryNow(options = {}) {
    const { restoreFocus = true, clearHash = false } = options;

    if (state.lightboxIndex >= 0) {
      closeLightbox({ restoreFocus: false });
    }

    gallery.classList.remove("is-open");
    gallery.inert = true;
    gallery.setAttribute("aria-hidden", "true");
    galleryScroll.classList.remove("is-dragging");
    document.body.classList.remove("has-overlay");
    setActiveLocation(null);
    state.galleryDrag = null;
    state.suppressGalleryClick = false;
    window.clearTimeout(state.suppressGalleryClickTimer);

    if (clearHash && window.location.hash) {
      const cleanUrl = `${window.location.pathname}${window.location.search}`;
      window.history.replaceState(null, "", cleanUrl);
    }

    const trigger = state.lastGalleryTrigger;
    state.location = null;
    state.photos = [];
    state.historyOwned = false;

    if (restoreFocus && trigger && typeof trigger.focus === "function") {
      window.requestAnimationFrame(() => trigger.focus({ preventScroll: true }));
    }
  }

  function requestCloseGallery() {
    if (state.historyOwned && window.location.hash) {
      state.closeAfterPop = true;
      window.history.back();
      return;
    }
    closeGalleryNow({ restoreFocus: true, clearHash: true });
  }

  function openLightbox(index, trigger) {
    if (!state.location || !state.photos.length) return;
    state.lightboxIndex = Math.max(0, Math.min(index, state.photos.length - 1));
    state.lastLightboxTrigger = trigger || document.activeElement;
    gallery.inert = true;
    lightbox.inert = false;
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    showLightboxPhoto();
    window.requestAnimationFrame(() => closeLightboxButton.focus({ preventScroll: true }));
  }

  function showLightboxPhoto() {
    const location = state.location;
    const photo = state.photos[state.lightboxIndex];
    if (!location || !photo) return;

    const token = ++state.imageLoadToken;
    lightbox.classList.add("is-loading");
    lightboxImage.classList.remove("is-visible");
    lightboxImage.alt = `${location.name}，照片 ${state.lightboxIndex + 1}，共 ${state.photos.length} 张`;
    lightboxCounter.textContent = `${state.lightboxIndex + 1} / ${state.photos.length}`;

    const handleLoad = () => {
      if (token !== state.imageLoadToken) return;
      lightbox.classList.remove("is-loading");
      lightboxImage.classList.add("is-visible");
    };

    lightboxImage.addEventListener("load", handleLoad, { once: true });
    lightboxImage.src = photo.full;
    if (lightboxImage.complete && lightboxImage.naturalWidth > 0) handleLoad();

    const neighbors = [
      (state.lightboxIndex - 1 + state.photos.length) % state.photos.length,
      (state.lightboxIndex + 1) % state.photos.length
    ];
    neighbors.forEach((neighborIndex) => {
      if (neighborIndex === state.lightboxIndex) return;
      const preload = new Image();
      preload.src = state.photos[neighborIndex].full;
    });
  }

  function moveLightbox(direction) {
    if (state.lightboxIndex < 0 || state.photos.length < 2) return;
    state.lightboxIndex =
      (state.lightboxIndex + direction + state.photos.length) % state.photos.length;
    showLightboxPhoto();
  }

  function closeLightbox(options = {}) {
    const { restoreFocus = true } = options;
    state.imageLoadToken += 1;
    lightbox.classList.remove("is-open", "is-loading");
    lightbox.setAttribute("aria-hidden", "true");
    lightbox.inert = true;
    lightboxImage.classList.remove("is-visible");
    lightboxImage.removeAttribute("src");
    gallery.inert = false;

    const trigger = state.lastLightboxTrigger;
    state.lightboxIndex = -1;
    state.lastLightboxTrigger = null;

    if (restoreFocus && trigger && typeof trigger.focus === "function") {
      window.requestAnimationFrame(() => trigger.focus({ preventScroll: true }));
    }
  }

  function visibleFocusable(container) {
    return Array.from(container.querySelectorAll("button:not([disabled])")).filter(
      (element) => element.getClientRects().length > 0
    );
  }

  function trapFocus(event, container) {
    if (event.key !== "Tab") return;
    const focusable = visibleFocusable(container);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function routeFromHash() {
    const id = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    if (id && getLocation(id)) {
      const marker = document.querySelector(`.map-marker[data-location-id="${id}"]`);
      if (lightbox.classList.contains("is-open")) closeLightbox({ restoreFocus: false });
      state.historyOwned = false;
      openGallery(id, { pushHistory: false, trigger: marker });
    } else {
      closeGalleryNow({ restoreFocus: false, clearHash: false });
    }
  }

  data.locations.forEach((location, index) => {
    mapMarkers.append(createMarker(location, index));
    locationRail.append(createRailButton(location));
  });

  gallery.inert = true;
  lightbox.inert = true;

  closeGalleryButton.addEventListener("click", requestCloseGallery);
  closeLightboxButton.addEventListener("click", () => closeLightbox({ restoreFocus: true }));
  previousPhotoButton.addEventListener("click", () => moveLightbox(-1));
  nextPhotoButton.addEventListener("click", () => moveLightbox(1));

  gallery.addEventListener("click", (event) => {
    if (event.target === gallery) requestCloseGallery();
  });

  galleryScroll.addEventListener(
    "wheel",
    (event) => {
      if (galleryScroll.scrollWidth <= galleryScroll.clientWidth) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      galleryScroll.scrollLeft += event.deltaY;
    },
    { passive: false }
  );

  galleryScroll.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch" || event.button !== 0) return;
    if (galleryScroll.scrollWidth <= galleryScroll.clientWidth) return;
    state.galleryDrag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: galleryScroll.scrollLeft,
      moved: false
    };
  });

  galleryScroll.addEventListener(
    "pointermove",
    (event) => {
      const drag = state.galleryDrag;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const distance = event.clientX - drag.startX;
      if (!drag.moved && Math.abs(distance) > 6) {
        drag.moved = true;
        galleryScroll.classList.add("is-dragging");
        galleryScroll.setPointerCapture(event.pointerId);
      }
      if (!drag.moved) return;
      event.preventDefault();
      galleryScroll.scrollLeft = drag.startScrollLeft - distance;
    },
    { passive: false }
  );

  const finishGalleryDrag = (event) => {
    const drag = state.galleryDrag;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (drag.moved) {
      state.suppressGalleryClick = true;
      window.clearTimeout(state.suppressGalleryClickTimer);
      state.suppressGalleryClickTimer = window.setTimeout(() => {
        state.suppressGalleryClick = false;
      }, 120);
    }
    if (galleryScroll.hasPointerCapture(event.pointerId)) {
      galleryScroll.releasePointerCapture(event.pointerId);
    }
    galleryScroll.classList.remove("is-dragging");
    state.galleryDrag = null;
  };

  galleryScroll.addEventListener("pointerup", finishGalleryDrag);
  galleryScroll.addEventListener("pointercancel", finishGalleryDrag);
  galleryScroll.addEventListener("lostpointercapture", (event) => {
    if (state.galleryDrag?.pointerId !== event.pointerId) return;
    galleryScroll.classList.remove("is-dragging");
    state.galleryDrag = null;
  });

  galleryGrid.addEventListener(
    "click",
    (event) => {
      if (!state.suppressGalleryClick) return;
      event.preventDefault();
      event.stopPropagation();
      state.suppressGalleryClick = false;
    },
    true
  );

  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox || event.target.classList.contains("lightbox__stage")) {
      closeLightbox({ restoreFocus: true });
    }
  });

  window.addEventListener("popstate", () => {
    const id = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    if (state.closeAfterPop) {
      state.closeAfterPop = false;
      closeGalleryNow({ restoreFocus: true, clearHash: false });
      return;
    }
    if (id && getLocation(id)) {
      if (lightbox.classList.contains("is-open")) closeLightbox({ restoreFocus: false });
      openGallery(id, { pushHistory: false });
    } else {
      closeGalleryNow({ restoreFocus: false, clearHash: false });
    }
  });

  document.addEventListener("keydown", (event) => {
    if (lightbox.classList.contains("is-open")) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeLightbox({ restoreFocus: true });
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        moveLightbox(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        moveLightbox(1);
      } else {
        trapFocus(event, lightbox);
      }
      return;
    }

    if (gallery.classList.contains("is-open")) {
      if (event.key === "Escape") {
        event.preventDefault();
        requestCloseGallery();
      } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const direction = event.key === "ArrowRight" ? 1 : -1;
        const distance = Math.max(280, galleryScroll.clientWidth * 0.52);
        galleryScroll.scrollBy({ left: direction * distance, behavior: "smooth" });
      } else {
        trapFocus(event, gallery);
      }
    }
  });

  lightbox.addEventListener(
    "touchstart",
    (event) => {
      state.touchStartX = event.changedTouches[0]?.clientX ?? null;
    },
    { passive: true }
  );

  lightbox.addEventListener(
    "touchend",
    (event) => {
      if (state.touchStartX === null) return;
      const endX = event.changedTouches[0]?.clientX ?? state.touchStartX;
      const distance = endX - state.touchStartX;
      state.touchStartX = null;
      if (Math.abs(distance) < 54) return;
      moveLightbox(distance < 0 ? 1 : -1);
    },
    { passive: true }
  );

  if (window.location.hash) {
    routeFromHash();
  }
})();
