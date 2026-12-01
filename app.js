/* Local interaction prototype. Figma states are accessible through
   ?state=edit|locked|available|selected|saved|home|profile without adding UI controls. */
"use strict";

const STORAGE_KEY = "zometool-avatar-frame-figma-v2";
const app = document.querySelector("#app");
const viewport = document.querySelector("#viewport");
const appMain = document.querySelector("#app-main");
const editScreen = document.querySelector("#edit-screen");
const homeScreen = document.querySelector("#home-screen");
const personalScreen = document.querySelector("#personal-screen");
const frameModal = document.querySelector("#frame-modal");
const frameDialog = frameModal.querySelector(".frame-dialog");
const frameOptions = document.querySelector("#frame-options");
const previewFrame = document.querySelector("#preview-frame");
const previewName = document.querySelector("#frame-preview-name");
const frameSave = document.querySelector("#save-frame");
const cameraSheet = document.querySelector("#camera-sheet");
const successToast = document.querySelector("#success-toast");
const nickname = document.querySelector("#nickname");
const grade = document.querySelector("#grade");
const profileSave = document.querySelector("#save-profile");

const initial = () => ({
  owned: true,
  equippedFrameId: null,
  view: "edit",
  editReturnView: "home",
  profile: { nickname: "小小明星", grade: "", gender: "" }
});

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!saved || typeof saved !== "object") return initial();
    const defaults = initial();
    return {
      owned: saved.owned !== false,
      equippedFrameId: saved.owned !== false && saved.equippedFrameId === "christmas" ? "christmas" : null,
      view: ["home", "profile"].includes(saved.view) ? saved.view : "edit",
      editReturnView: saved.editReturnView === "profile" ? "profile" : "home",
      profile: {
        nickname: typeof saved.profile?.nickname === "string" && saved.profile.nickname.trim() ? saved.profile.nickname : defaults.profile.nickname,
        grade: ["", "一年级", "二年级", "三年级", "四年级"].includes(saved.profile?.grade) ? saved.profile.grade : "",
        gender: ["男孩", "女孩"].includes(saved.profile?.gender) ? saved.profile.gender : ""
      }
    };
  } catch {
    return initial();
  }
}

let state = loadState();
let draftFrameId = state.equippedFrameId;
let draftProfile = { ...state.profile };
let overlay = null;
let returnFocus = null;
let toastTimer;
let saving = false;

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // The prototype remains usable in a browser without persistent storage.
  }
}

function render() {
  editScreen.hidden = state.view !== "edit";
  homeScreen.hidden = state.view !== "home";
  personalScreen.hidden = state.view !== "profile";
  document.querySelector("#edit-back").setAttribute("aria-label", state.editReturnView === "profile" ? "返回个人主页" : "返回首页");
  document.querySelector("#personal-nickname").textContent = state.profile.nickname;
  document.querySelector("#personal-grade").textContent = state.profile.grade || "一年级";
  const wearing = state.owned && state.equippedFrameId === "christmas";
  document.querySelectorAll("[data-equipped-frame]").forEach((element) => { element.hidden = !wearing; });
  document.querySelector("#edit-avatar-button").classList.toggle("is-wearing", wearing);
  nickname.value = draftProfile.nickname;
  grade.value = draftProfile.grade;
  document.querySelectorAll("[data-gender]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.gender === draftProfile.gender));
  });
  updateProfileSave();
}

function updateProfileSave() {
  const changed = draftProfile.nickname !== state.profile.nickname ||
    draftProfile.grade !== state.profile.grade || draftProfile.gender !== state.profile.gender;
  profileSave.disabled = !changed || !draftProfile.nickname.trim();
}

function navigate(view) {
  closeOverlay(false);
  hideSuccess();
  if (view === "edit") state.editReturnView = state.view === "profile" ? "profile" : "home";
  state.view = view;
  persist();
  render();
}

function beginOverlay(kind, layer) {
  hideSuccess();
  if (overlay) closeOverlay(false);
  returnFocus = document.activeElement;
  overlay = kind;
  layer.hidden = false;
  appMain.inert = true;
}

function closeOverlay(restore = true) {
  if (!overlay) return;
  frameModal.hidden = true;
  cameraSheet.hidden = true;
  appMain.inert = false;
  draftFrameId = state.equippedFrameId;
  overlay = null;
  if (restore && returnFocus instanceof HTMLElement && returnFocus.isConnected) returnFocus.focus();
  returnFocus = null;
}

function renderFrameSelection() {
  const selected = state.owned && draftFrameId === "christmas";
  frameDialog.classList.toggle("is-locked", !state.owned);
  document.querySelector("#christmas-option").hidden = !state.owned;
  previewFrame.hidden = !selected;
  previewName.classList.toggle("is-christmas", selected);
  previewName.innerHTML = selected ? "2026圣诞造物季<br>活动限定" : "默认头像框";
  frameOptions.querySelectorAll("[data-frame]").forEach((button) => {
    const checked = button.dataset.frame === (selected ? "christmas" : "none");
    button.setAttribute("aria-checked", String(checked));
    button.tabIndex = checked ? 0 : -1;
  });
  frameSave.classList.toggle("is-changed", draftFrameId !== state.equippedFrameId);
}

function openFrameDialog() {
  draftFrameId = state.equippedFrameId;
  renderFrameSelection();
  beginOverlay("frame", frameModal);
  requestAnimationFrame(() => frameDialog.focus({ preventScroll: true }));
}

function chooseFrame(frame) {
  if (frame === "christmas" && !state.owned) return;
  draftFrameId = frame === "christmas" ? "christmas" : null;
  renderFrameSelection();
}

function saveFrame() {
  if (saving) return;
  saving = true;
  state.equippedFrameId = state.owned && draftFrameId === "christmas" ? "christmas" : null;
  persist();
  closeOverlay();
  render();
  showSuccess();
  saving = false;
}

function hideSuccess() {
  clearTimeout(toastTimer);
  successToast.hidden = true;
}

function showSuccess() {
  clearTimeout(toastTimer);
  successToast.hidden = false;
  toastTimer = setTimeout(() => { successToast.hidden = true; }, 2200);
}

function openCameraSheet() {
  beginOverlay("camera", cameraSheet);
  requestAnimationFrame(() => cameraSheet.querySelector("[data-camera-action]").focus());
}

function fitApp() {
  const { clientWidth: width, clientHeight: height } = document.documentElement;
  const rotated = width < 700 && height > width;
  const nativeWidth = rotated ? 375 : 812;
  const nativeHeight = rotated ? 812 : 375;
  const scale = Math.min(width / nativeWidth, height / nativeHeight);
  viewport.style.width = `${nativeWidth * scale}px`;
  viewport.style.height = `${nativeHeight * scale}px`;
  app.style.transform = rotated
    ? `translateX(${375 * scale}px) rotate(90deg) scale(${scale})`
    : `scale(${scale})`;
}

document.querySelector("#edit-back").addEventListener("click", () => navigate(state.editReturnView));
document.querySelector("#home-avatar-button").addEventListener("click", () => navigate("profile"));
document.querySelector("#personal-back").addEventListener("click", () => navigate("home"));
document.querySelector("#personal-avatar").addEventListener("click", () => navigate("edit"));
document.querySelector("#personal-edit").addEventListener("click", () => navigate("edit"));
document.querySelector("#open-frame-dialog").addEventListener("click", openFrameDialog);
document.querySelector("#close-frame-dialog").addEventListener("click", () => closeOverlay());
document.querySelector("#save-frame").addEventListener("click", saveFrame);
document.querySelector("#edit-avatar-button").addEventListener("click", openCameraSheet);
document.querySelector("#camera-cancel").addEventListener("click", () => closeOverlay());
document.querySelectorAll("[data-camera-action]").forEach((button) => {
  button.addEventListener("click", () => closeOverlay());
});
cameraSheet.addEventListener("click", (event) => {
  if (event.target === cameraSheet) closeOverlay();
});

frameOptions.addEventListener("click", (event) => {
  const button = event.target.closest("[data-frame]");
  if (button) chooseFrame(button.dataset.frame);
});
frameOptions.addEventListener("keydown", (event) => {
  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  const choices = [...frameOptions.querySelectorAll("[data-frame]")].filter((button) => !button.hidden);
  const currentIndex = choices.indexOf(document.activeElement);
  let nextIndex;
  if (event.key === "Home") nextIndex = 0;
  else if (event.key === "End") nextIndex = choices.length - 1;
  else nextIndex = (currentIndex + (["ArrowLeft", "ArrowUp"].includes(event.key) ? -1 : 1) + choices.length) % choices.length;
  choices[nextIndex].focus();
  chooseFrame(choices[nextIndex].dataset.frame);
});
document.addEventListener("keydown", (event) => {
  if (!overlay) return;
  if (event.key === "Escape") {
    event.preventDefault();
    if (overlay === "camera") closeOverlay();
    return;
  }
  if (event.key !== "Tab") return;
  const layer = overlay === "frame" ? frameModal : cameraSheet;
  const elements = [...layer.querySelectorAll("button:not([disabled])")].filter((element) => !element.hidden && element.tabIndex >= 0 && element.getClientRects().length);
  const first = elements[0];
  const last = elements[elements.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

nickname.addEventListener("input", () => {
  draftProfile.nickname = nickname.value;
  updateProfileSave();
});
grade.addEventListener("change", () => {
  draftProfile.grade = grade.value;
  updateProfileSave();
});
document.querySelectorAll("[data-gender]").forEach((button) => {
  button.addEventListener("click", () => {
    draftProfile.gender = button.dataset.gender;
    document.querySelectorAll("[data-gender]").forEach((item) => { item.setAttribute("aria-pressed", String(item === button)); });
    updateProfileSave();
  });
});
document.querySelector("#profile-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (profileSave.disabled) return;
  state.profile = { ...draftProfile, nickname: draftProfile.nickname.trim() };
  draftProfile = { ...state.profile };
  persist();
  render();
  showSuccess();
});
document.querySelector("#close-live").addEventListener("click", () => {
  document.querySelector("#live-widget").hidden = true;
});

const requestedState = new URLSearchParams(location.search).get("state");
if (["edit", "locked", "available", "selected", "saved", "home", "profile"].includes(requestedState)) {
  state = initial();
  state.owned = requestedState !== "locked";
  state.equippedFrameId = ["saved", "home"].includes(requestedState) ? "christmas" : null;
  state.view = ["home", "profile"].includes(requestedState) ? requestedState : "edit";
  draftProfile = { ...state.profile };
}
render();
fitApp();
window.addEventListener("resize", fitApp);

if (["locked", "available", "selected"].includes(requestedState)) {
  openFrameDialog();
  if (requestedState === "selected") chooseFrame("christmas");
} else if (requestedState === "saved") {
  showSuccess();
}
