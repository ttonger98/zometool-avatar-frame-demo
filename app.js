/* Standalone local prototype. It does not call the activity service, account,
   camera, photo library, notifications, or any external network endpoint. */
"use strict";

const STORAGE_KEY = "zometool-avatar-frame-demo-v1";
const AVATAR_SRC = "./assets/avatar-child.png";

const defaultState = () => ({
  owned: false,
  frameId: null,
  bubbleDismissed: false,
  view: "home"
});

let state = loadState();
let draftFrameId = null;
let toastTimer;
let lastFocusedElement = null;
let openOverlay = null;

const app = document.querySelector("#app");
const appViewport = document.querySelector("#app-viewport");
const appMain = document.querySelector("#app-main");
const homeScreen = document.querySelector("#home-screen");
const editScreen = document.querySelector("#edit-screen");
const homeAvatarSlot = document.querySelector("#home-avatar-slot");
const homeBubbleSlot = document.querySelector("#home-bubble-slot");
const editAvatarSlot = document.querySelector("#edit-avatar-slot");
const frameModal = document.querySelector("#frame-modal");
const frameOptionGrid = document.querySelector("#frame-option-grid");
const framePreviewSlot = document.querySelector("#frame-preview-slot");
const framePreviewName = document.querySelector("#frame-preview-name");
const frameEmptyNote = document.querySelector("#frame-empty-note");
const frameSaveButton = document.querySelector("#save-frame");
const cameraSheet = document.querySelector("#camera-sheet");
const toastElement = document.querySelector("#app-toast");
const nicknameInput = document.querySelector("#nickname");
const profileForm = document.querySelector("#profile-form");

function loadState() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!stored || typeof stored !== "object") return defaultState();
    const view = stored.view === "edit" ? "edit" : "home";
    const owned = Boolean(stored.owned);
    const frameId = owned && stored.frameId === "christmas" ? "christmas" : null;
    return {
      owned,
      frameId,
      bubbleDismissed: Boolean(stored.bubbleDismissed),
      view
    };
  } catch {
    return defaultState();
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    toast("浏览器存储不可用，本次体验正常，刷新后可能无法保留状态。");
  }
}

function frameSVG() {
  return `<svg class="avatar-frame-art" viewBox="0 0 120 120" aria-hidden="true">
    <circle cx="60" cy="60" r="55" fill="none" stroke="#fdf3df" stroke-width="8.5"></circle>
    <circle cx="60" cy="60" r="54" fill="none" stroke="#c2373e" stroke-width="4.4"></circle>
    <circle cx="60" cy="60" r="57.2" fill="none" stroke="#f2c866" stroke-width=".8" opacity=".75"></circle>
    <g fill="#2f7355">
      <path d="M25 42c-6-7-4-13 2-15 4 6 4 11-2 15Z"></path>
      <path d="M31 37c-2-8 2-12 8-11 1 7-2 11-8 11Z"></path>
      <path d="M91 89c7-5 12-3 13 3-6 3-10 2-13-3Z"></path>
      <path d="M90 82c8-1 11 3 9 9-7 0-11-3-9-9Z"></path>
    </g>
    <g fill="#d34445">
      <circle cx="27" cy="34" r="3.4"></circle>
      <circle cx="38" cy="28" r="2.5"></circle>
    </g>
    <g stroke="#f8dda1" stroke-width="1.4" stroke-linecap="round">
      <path d="M32 26 28 18M27 30l-7-4M37 31l4-7"></path>
    </g>
    <path d="m60 4.5 2.3 6.8 7 1-5 4.6 1.4 7-5.7-3.6-5.7 3.6 1.4-7-5-4.6 7-1Z" fill="#ffca3d" stroke="#b97812" stroke-width="1.5" stroke-linejoin="round"></path>
    <g transform="translate(24 81) scale(.7)" stroke="#fff6dc" stroke-width="1.7" stroke-linecap="round">
      <path d="M0 0v12M-5 3l10 6M5 3-5 9"></path>
    </g>
    <g fill="#fff7df">
      <path d="m99 32 1.4 4.1 4.1 1.4-4.1 1.4-1.4 4.1-1.4-4.1-4.1-1.4 4.1-1.4Z"></path>
    </g>
  </svg>`;
}

function avatarMarkup(size, frameId, options = {}) {
  const { camera = false, extraClass = "" } = options;
  const hasFrame = frameId === "christmas";
  return `<span class="avatar-widget avatar-${size} ${hasFrame ? "has-frame" : ""} ${extraClass}">
    <img class="avatar-photo" src="${AVATAR_SRC}" alt="" draggable="false">
    ${hasFrame ? frameSVG() : ""}
    ${camera ? `<span class="camera-badge" aria-hidden="true">
      <svg viewBox="0 0 24 24"><path d="M4 7h4l1.5-2h5L16 7h4v13H4Z"></path><circle cx="12" cy="13" r="4"></circle></svg>
    </span>` : ""}
  </span>`;
}

function render() {
  homeScreen.hidden = state.view !== "home";
  editScreen.hidden = state.view !== "edit";

  homeAvatarSlot.innerHTML = avatarMarkup("home", state.frameId);
  editAvatarSlot.innerHTML = avatarMarkup("edit", state.frameId, { camera: true });

  const showBubble = state.owned && !state.frameId && !state.bubbleDismissed;
  homeBubbleSlot.innerHTML = showBubble
    ? `<button type="button" class="unlock-bubble" id="unlock-bubble">
        <span>头像框已到账</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"></path></svg>
      </button>`
    : "";

  const mode = state.frameId ? "wearing" : state.owned ? "available" : "locked";
  document.querySelectorAll("[data-mode]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
  });
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.view === state.view));
  });
  document.querySelector("#simulate-approval").disabled = state.owned;

  const bubble = document.querySelector("#unlock-bubble");
  if (bubble) bubble.addEventListener("click", openProfileFromBubble);
}

function setView(view) {
  if (openOverlay) closeOverlay(openOverlay, false);
  state.view = view;
  persist();
  render();
}

function openProfileFromBubble() {
  state.bubbleDismissed = true;
  state.view = "edit";
  persist();
  render();
  requestAnimationFrame(() => document.querySelector("#open-frame-dialog").focus());
}

function openFrameDialog() {
  draftFrameId = state.owned ? state.frameId : null;
  if (state.owned) {
    state.bubbleDismissed = true;
    persist();
    render();
  }
  renderFrameOptions();
  openOverlayLayer("frame");
  frameModal.hidden = false;
  appMain.inert = true;
  lastFocusedElement = document.activeElement;
  requestAnimationFrame(() => {
    const selected = frameOptionGrid.querySelector('[aria-checked="true"]');
    (selected || document.querySelector("#close-frame-dialog")).focus();
  });
}

function renderFrameOptions() {
  const options = [{ id: null, name: "无头像框" }];
  if (state.owned) options.push({ id: "christmas", name: "圣诞头像框" });

  frameOptionGrid.innerHTML = options.map((option) => {
    const checked = option.id === draftFrameId;
    const previewFrame = option.id === "christmas" ? "christmas" : null;
    return `<button type="button" class="frame-option" role="radio" aria-checked="${checked}" tabindex="${checked ? "0" : "-1"}" data-frame-choice="${option.id || "none"}">
      <span class="frame-option-check" aria-hidden="true">
        <svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"></path></svg>
      </span>
      <span class="frame-option-preview">${avatarMarkup("option", previewFrame)}</span>
      <span class="frame-option-name">${option.name}</span>
    </button>`;
  }).join("");

  frameOptionGrid.querySelectorAll("[data-frame-choice]").forEach((button) => {
    button.addEventListener("click", () => selectFrame(button.dataset.frameChoice));
    button.addEventListener("keydown", handleFrameOptionKeydown);
  });

  frameEmptyNote.hidden = state.owned;
  updateFramePreview();
}

function selectFrame(value) {
  const next = value === "christmas" && state.owned ? "christmas" : null;
  draftFrameId = next;
  frameOptionGrid.querySelectorAll("[data-frame-choice]").forEach((button) => {
    const checked = button.dataset.frameChoice === (next || "none");
    button.setAttribute("aria-checked", String(checked));
    button.tabIndex = checked ? 0 : -1;
  });
  updateFramePreview();
}

function updateFramePreview() {
  const christmas = draftFrameId === "christmas";
  framePreviewSlot.innerHTML = avatarMarkup("preview", christmas ? "christmas" : null);
  framePreviewName.textContent = christmas ? "圣诞头像框" : "无头像框";
  frameSaveButton.textContent = "保存";
}

function handleFrameOptionKeydown(event) {
  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
  event.preventDefault();
  const options = [...frameOptionGrid.querySelectorAll("[data-frame-choice]")];
  if (options.length < 2) return;
  const currentIndex = options.indexOf(event.currentTarget);
  const direction = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
  const next = options[(currentIndex + direction + options.length) % options.length];
  next.focus();
  next.click();
}

function saveFrameSelection() {
  const previous = state.frameId;
  state.frameId = state.owned && draftFrameId === "christmas" ? "christmas" : null;
  if (state.frameId && !previous) state.bubbleDismissed = true;
  persist();
  closeOverlay("frame");
  render();
  toast(state.frameId ? "已换上圣诞头像框" : "已取消头像框");
}

function openCameraSheet() {
  openOverlayLayer("camera");
  cameraSheet.hidden = false;
  appMain.inert = true;
  lastFocusedElement = document.activeElement;
  requestAnimationFrame(() => cameraSheet.querySelector("[data-camera-action]").focus());
}

function chooseCameraAction(action) {
  closeOverlay("camera");
  toast(`${action}入口已打开。原型不读取真实照片。`);
}

function openOverlayLayer(kind) {
  openOverlay = kind;
}

function closeOverlay(kind, restoreFocus = true) {
  if (kind === "frame") {
    frameModal.hidden = true;
  } else if (kind === "camera") {
    cameraSheet.hidden = true;
  }
  openOverlay = null;
  appMain.inert = false;
  if (restoreFocus && lastFocusedElement instanceof HTMLElement) {
    lastFocusedElement.focus();
  }
  lastFocusedElement = null;
}

function closeFrameDialog() {
  if (openOverlay !== "frame") return;
  draftFrameId = state.owned ? state.frameId : null;
  closeOverlay("frame");
}

function setDemoMode(mode) {
  if (openOverlay) closeOverlay(openOverlay, false);
  if (mode === "wearing") {
    state = { owned: true, frameId: "christmas", bubbleDismissed: true, view: "home" };
  } else if (mode === "available") {
    state = { owned: true, frameId: null, bubbleDismissed: false, view: "home" };
  } else {
    state = defaultState();
  }
  persist();
  render();
}

function simulateApproval() {
  if (state.owned) {
    toast("这个账号已经获得头像框。");
    return;
  }
  state = { owned: true, frameId: null, bubbleDismissed: false, view: "home" };
  persist();
  render();
  toast("活动审核通过，圣诞头像框已解锁。");
}

function resetDemo() {
  if (openOverlay) closeOverlay(openOverlay, false);
  state = defaultState();
  draftFrameId = null;
  localStorage.removeItem(STORAGE_KEY);
  render();
  toast("已恢复未解锁状态。");
}

function toast(message) {
  clearTimeout(toastTimer);
  toastElement.textContent = message;
  toastElement.classList.add("visible");
  toastTimer = setTimeout(() => toastElement.classList.remove("visible"), 3200);
}

function focusableElements(container) {
  return [...container.querySelectorAll("button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex='-1'])")]
    .filter((element) => element.offsetParent !== null);
}

function handleGlobalKeydown(event) {
  if (!openOverlay) return;
  const layer = openOverlay === "frame" ? frameModal : cameraSheet;
  if (event.key === "Escape") {
    event.preventDefault();
    if (openOverlay === "camera") closeOverlay("camera");
    return;
  }
  if (event.key !== "Tab") return;
  const focusable = focusableElements(layer);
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

function fitApp() {
  const stage = document.querySelector(".preview-stage");
  if (!stage || getComputedStyle(stage).display === "none") return;
  const availableWidth = Math.max(320, stage.clientWidth - 24);
  const availableHeight = Math.max(240, stage.clientHeight - 12);
  const scale = Math.min(1, availableWidth / 812, availableHeight / 375);
  appViewport.style.width = `${812 * scale}px`;
  appViewport.style.height = `${375 * scale}px`;
  app.style.transform = `scale(${scale})`;
  appViewport.dataset.scale = String(scale);
}

document.querySelectorAll("[data-mode]").forEach((button) => {
  button.addEventListener("click", () => setDemoMode(button.dataset.mode));
});

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.view));
});

document.querySelector("#simulate-approval").addEventListener("click", simulateApproval);
document.querySelector("#reset-demo").addEventListener("click", resetDemo);
document.querySelector("#home-avatar-button").addEventListener("click", () => setView("edit"));
document.querySelector("#edit-back").addEventListener("click", () => setView("home"));
document.querySelector("#edit-avatar-button").addEventListener("click", openCameraSheet);
document.querySelector("#open-frame-dialog").addEventListener("click", openFrameDialog);
document.querySelector("#close-frame-dialog").addEventListener("click", closeFrameDialog);
document.querySelector("#save-frame").addEventListener("click", saveFrameSelection);
document.querySelectorAll("[data-camera-action]").forEach((button) => {
  button.addEventListener("click", () => chooseCameraAction(button.dataset.cameraAction));
});
document.querySelector("#camera-cancel").addEventListener("click", () => closeOverlay("camera"));
document.querySelector(".home-bell").addEventListener("click", () => toast("消息中心不在本次原型范围内。"));
document.querySelectorAll("[data-home-nav]").forEach((button) => {
  button.addEventListener("click", () => toast(`原型只展示首页顶栏，不进入${button.dataset.homeNav}。`));
});
document.querySelectorAll("[data-home-action]").forEach((button) => {
  button.addEventListener("click", () => toast(`${button.dataset.homeAction}不在本次头像框原型范围内。`));
});
document.querySelectorAll("[data-gender]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-gender]").forEach((item) => {
      item.setAttribute("aria-pressed", String(item === button));
    });
  });
});
profileForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!nicknameInput.value.trim()) {
    nicknameInput.focus();
    toast("请先填写昵称。");
    return;
  }
  toast("资料已保存（演示）。");
});

frameModal.addEventListener("click", (event) => {
  if (event.target === frameModal) event.preventDefault();
});
cameraSheet.addEventListener("click", (event) => {
  if (event.target === cameraSheet) closeOverlay("camera");
});
document.addEventListener("keydown", handleGlobalKeydown);
window.addEventListener("resize", fitApp);

render();
fitApp();
requestAnimationFrame(fitApp);
if ("ResizeObserver" in window) {
  new ResizeObserver(fitApp).observe(document.querySelector(".preview-stage"));
}
