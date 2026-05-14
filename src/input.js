"use strict";

// ── Input state ──
var input = {
  held: new Set(),
  pressed: new Set()
};

var touchButtons = Array.from(document.querySelectorAll("[data-action]"));

// ── Mouse tracking ──
var mouseX = 0;
var mouseY = 0;
var mouseOnCanvas = false;

function updateMousePosition(event) {
  var rect = canvas.getBoundingClientRect();
  mouseX = (event.clientX - rect.left) / rect.width * LOGICAL_WIDTH;
  mouseY = (event.clientY - rect.top) / rect.height * LOGICAL_HEIGHT;
}

// ── Input helpers ──
function isHeld(action) {
  return input.held.has(action);
}

function wasPressed(action) {
  return input.pressed.has(action);
}

function pressAction(action) {
  if (!input.held.has(action)) {
    input.pressed.add(action);
  }
  input.held.add(action);
  unlockAudio();
}

function releaseAction(action) {
  input.held.delete(action);
}

function clearInputState() {
  input.held.clear();
  input.pressed.clear();
  for (var i = 0; i < touchButtons.length; i += 1) {
    touchButtons[i].classList.remove("is-active");
  }
}

// ── Key mapping ──
function keyToAction(code) {
  switch (code) {
    case "ArrowUp":
    case "KeyW":
      return "up";
    case "ArrowDown":
    case "KeyS":
      return "down";
    case "ArrowLeft":
    case "KeyA":
      return "left";
    case "ArrowRight":
    case "KeyD":
      return "right";
    case "KeyZ":
    case "KeyJ":
      return "fire";
    case "KeyX":
    case "KeyK":
    case "Space":
      return "dash";
    case "KeyC":
    case "KeyL":
      return "melee";
    case "Enter":
      return "start";
    case "Escape":
    case "KeyP":
      return "pause";
    case "KeyE":
      return "ultimate";
    case "KeyM":
      return "mute";
    default:
      return null;
  }
}

// ── Keyboard listeners ──
window.addEventListener("keydown", function (event) {
  var action = keyToAction(event.code);
  if (!action) {
    return;
  }
  event.preventDefault();
  if (action === "mute") {
    toggleMute();
    return;
  }
  pressAction(action);
});

window.addEventListener("keyup", function (event) {
  var action = keyToAction(event.code);
  if (!action) {
    return;
  }
  event.preventDefault();
  releaseAction(action);
});

// ── Mouse / pointer on canvas ──
canvas.addEventListener("mousemove", function (event) {
  updateMousePosition(event);
});

canvas.addEventListener("mouseenter", function (event) {
  mouseOnCanvas = true;
  updateMousePosition(event);
});

canvas.addEventListener("mouseleave", function () {
  mouseOnCanvas = false;
});

canvas.addEventListener("mousedown", function (event) {
  event.preventDefault();
  updateMousePosition(event);
  if (state.mode !== "playing") {
    pressAction("start");
    return;
  }
  if (event.button === 0) {
    pressAction("melee");
  } else if (event.button === 2) {
    pressAction("fire");
  }
});

canvas.addEventListener("mouseup", function (event) {
  if (event.button === 0) {
    releaseAction("melee");
  } else if (event.button === 2) {
    releaseAction("fire");
  } else {
    releaseAction("start");
  }
});

canvas.addEventListener("contextmenu", function (event) {
  event.preventDefault();
});

// Touch on canvas — start only for non-playing modes
canvas.addEventListener("pointerdown", function (event) {
  if (event.pointerType === "mouse") { return; }
  updateMousePosition(event);
  if (state.mode !== "playing") {
    pressAction("start");
  }
});

canvas.addEventListener("pointermove", function (event) {
  if (event.pointerType === "mouse") { return; }
  updateMousePosition(event);
  mouseOnCanvas = true;
});

// ── Touch buttons ──
for (var i = 0; i < touchButtons.length; i += 1) {
  var button = touchButtons[i];
  var action = button.dataset.action;

  var release = function () {
    button.classList.remove("is-active");
    releaseAction(action);
  };

  button.addEventListener("pointerdown", function (event) {
    event.preventDefault();
    button.classList.add("is-active");
    pressAction(action);
    button.setPointerCapture(event.pointerId);
  });

  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
}

// ── Visibility (auto-pause) ──
document.addEventListener("visibilitychange", function () {
  if (document.hidden) {
    input.held.clear();
    input.pressed.clear();
    if (state.mode === "playing") {
      state.mode = "paused";
    }
  }
});
