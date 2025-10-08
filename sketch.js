// ======================= CONFIG =========================
const CANVAS = { w: 1280, h: 720 };      

const SCREEN_REL = { x: 360/1024, y: 160/640, w: 520/1024, h: 280/640 };

let showGuide = true; 
let fullscreenMode = false;


// ================ GLITCH TIMING (ms) ====================

const TIMING = {
  QUIET_MS: 2 * 60 * 1000,     
  RAMP_MS:  4 * 60 * 1000,     
  COLLAPSE_MS: 5 * 60 * 1000   
};

let gameStartMs = 0;   

// =================== MEETING CAMERA =====================
let cam = null;
let meetingJoined = false;

function startCam(){
  if (!cam) {
    cam = createCapture({ video: { facingMode: "user" }, audio: false });
    cam.size(320, 240);
    cam.hide(); 
  }
}

function stopCam(){
  if (cam) {
    if (cam.elt && cam.elt.srcObject) {
      cam.elt.srcObject.getTracks().forEach(t => t.stop());
    }
    cam.remove();
    cam = null;
  }
}

function drawIntro(){
  // simple dark stage
  background(20);

  // soft vignette panel like collapse
  fill(0, 200);
  rect(0, 0, width, height);

  // headline + instruction
  fill(235);
  textAlign(CENTER, CENTER);

  textSize(30);
  text("Metamorphosis begins.", width/2, height/2 - 100);

  textSize(16);
  text("The office is a space where I prosper. \n The tasks are thought-provoking and meaningful. \n My colleagues are inspiring and open to communication. \n Thinking about my job brings me joy.", width/2, height/2 - 10);

  textSize(18);
  fill(255, 80, 80);
  text("Press SPACE to clock in.", width/2, height/2 + 140);
}

// =================== GAME RESET =====================

function resetGame() {
  // reset core game state
  state = "intro";
  failing = false;
  totalActions = 0;

  actions = { email: 0, stamp: 0, report: 0, meeting: 0 };

  // reset text and indexes
  emailDraft = "";
  emailCC = false;
  emailAttach = false;
  proposalIdx = 0;
  focus = { r: 0, c: 0 };
  initTable();

  // reset ambient data
  initWalkers();
  feed = [];
  feedOpen = false; // hidden on intro

  // timing/glitch idle until beginRun()
  glitch = 0;
  uiJitter = 0;
  textBreak = 0;

  // meeting
  meetingJoined = false;
  stopCam();

  // desk objects
  plantVisible = true;
  frameVisible = true;
  plantCorner = 0;
  frameCorner = 2;
  nextCornerSwitchAt = 0;

  // meeting prompt cycle
  promptText = "";
  promptVisibleUntil = 0;
  nextPromptAt = 0;
}

// ================== MEETING PROMPTS =====================
const PROMPT_SHOW_MS   = 5000;   // visible duration
const PROMPT_PERIOD_MS = 15000;  // show every 15s

const PROMPTS_MILD = ["Nod.", "Thumbs up.", "Raise a hand."];
const PROMPTS_WILD = ["Throw your mouse at the screen.", "Wave at your video.", "Punch the keyboard."];

// state
let promptText = "";
let promptVisibleUntil = 0;
let nextPromptAt = 0;

function triggerMeetingPrompt(){
  const now = millis();
  const stage = glitchStage();
  const pool = (stage >= 2) ? PROMPTS_WILD : PROMPTS_MILD;

  promptText = random(pool);
  promptVisibleUntil = now + PROMPT_SHOW_MS;
  nextPromptAt = now + PROMPT_PERIOD_MS;
}

// =================== WALKER BUBBLES =====================
const BUBBLE_MS = 3000; 

const CALM_LINES = [
  "Hey! I am busy.",
  "Rushing to a meeting.",
  "Have you seen my report?",
  "Pay attention to your screen."
];

const GLITCH_LINES = [
  "My cubicle ran away.",
  "The cafeteria serves soil today.",
  "My desktop bit a mouse.",
  "My legs feel stiff."
];

let bubblesToDraw = [];


function glitchesActive(){
  return (millis() - gameStartMs) >= TIMING.QUIET_MS;
}

// ======================= STATE ==========================
let state = "intro";
let actions = { email: 0, stamp: 0, report: 0, meeting: 0 };
let totalActions = 0;

// ======================= MEDIA ==========================
let deskImg = null;

// App icons
let emailIconImg = null;
let reportIconImg = null;
let proposalIconImg = null; // "proposal" == stamp/approval
let meetingIconImg = null;

// Walkers
let walkerImg1 = null; // person (default)
let walkerImg2 = null; // chair (glitched)
let walkerImg3 = null; // plant (glitched)
const WALKER_H = 90;
let plantImg = null;
let frameImg = null;
let plantCorner = 0, frameCorner = 2;
let nextCornerSwitchAt = 0;
let plantVisible = true, frameVisible = true;

// ======================= ICONS ==========================
const ICONS = [
  { name: "Email",   key: "email",   x: 0, y: 0, size: 72 },
  { name: "Report",  key: "report",  x: 0, y: 0, size: 72 },
  { name: "Proposal",key: "stamp",   x: 0, y: 0, size: 72 },
  { name: "Meeting", key: "meeting", x: 0, y: 0, size: 72 },
];

// =================== GAME DATA / TEXT ===================
let emailDraft = "";
let emailCC = false;
let emailAttach = false;
const cannedReplies = ["Noted.","Circling back.","Per my last email.","Approved.","Please advise."];

let proposalIdx = 0;
const proposals = [
  "Approve your own termination. \n \n It is suggested you leave the workplace at your earliest convenience. Personal belongings will be confiscated, nothing can leave the office except you.",
  "Extend deadline to yesterday. \n \n If the task is complete, confirm that the submission time was exceeded. Do not notify other workers about the change.",
  "Authorize furniture promotion. \n \n Office chair #11 fulfilled the quarter plan in the first fifth of the period.",
  "Request PTO for computer. \n \n The system should be rewarded for overclocking. Confirm that the virus is uploaded to the hard drive.",
  "Merge department #w45GH with cafeteria. \n \n The soil recipe was recongnised as employee of the month."
];

let table, focus = { r:0, c:0 };
const rows=3, cols=3;

const talkLines = [
  "Can everyone see my screen?",
  "Quick sync before the sync.",
  "Parking lot that topic.",
  "Circle back on action items.",
  "Ok let's take that offline.",
];

function drawBubblesOverDesk(){
  const tailH = 10;   // triangle height
  const pad   = 8;    // text padding

  for (const b of bubblesToDraw){
    const life = (b.until - millis()) / BUBBLE_MS; // 1 → 0
    if (life <= 0) continue;

    // Measure text + bubble rect
    textAlign(LEFT, CENTER);
    const th = 22 + pad * 2;
    const tw = textWidth(b.text) + pad * 2;

    // Ideal position: centered above the walker (NO clamping)
    const bx = b.x - tw * 0.5;
    const by = b.y - th - 14;
    const cx = bx + tw * 0.5; // bubble center X for the triangle

    const alpha = 220 * constrain(life, 0, 1);

    // Bubble rect (can go off-canvas; canvas will clip it)
    noStroke();
    fill(255, alpha);
    rect(bx, by, tw, th, 8);

    // Triangle fixed to bubble center
    beginShape();
    vertex(cx - 6, by + th);
    vertex(cx + 6, by + th);
    vertex(cx,     by + th + tailH);
    endShape(CLOSE);

    // Text
    fill(20, alpha);
    text(b.text, bx + pad, by + th / 2);
  }
}


// =================== GLITCH / AMBIENCE ==================
let glitch = 0;     
let failing = false;
let uiJitter = 0;
let textBreak = 0;

// Walkers
let walkers = [];

// Feed
let feed = [];
let feedTimer = 0;
let feedOpen = true;

// ======================= PRELOAD ========================
function preload(){
  // Background desk
  deskImg         = loadImage('officedesk.png');

  // Walkers
  walkerImg1      = loadImage('walker1.png');
  walkerImg2      = loadImage('walker2.png');
  walkerImg3      = loadImage('walker3.png');

  // Icons
  emailIconImg    = loadImage('emailIcon.png');
  reportIconImg   = loadImage('reportIcon.png');
  proposalIconImg = loadImage('proposalIcon.png');
  meetingIconImg  = loadImage('meetingIcon.png');
plantImg = loadImage('plant.png');
frameImg = loadImage('frame.png');
  
  // song = loadSound("Descending.mp3");
  
}

// ======================== SETUP =========================
function setup() {
  cnv = createCanvas(CANVAS.w, CANVAS.h);
  textFont('monospace'); textSize(16);
  initTable();
  initWalkers();
  gameStartMs = millis();
  
}

function drawDeskObjects(){
  if (!plantImg && !frameImg) return;

  // Corner coords (margins so they stay on-screen)
  const m = 20;
  const corners = [
    {x:m,             y:m},
    {x:width - m,     y:m},
    {x:width - m,     y:height - m},
    {x:m,             y:height - m},
  ];

  const radical = isRadicalPhase();
  const baseY = height * 0.64; // "desk top" baseline

  // switch corners rapidly in radical phase
  if (radical && millis() >= nextCornerSwitchAt){
    plantCorner = (plantCorner + int(random(1,4))) % 4;  // jump to a different corner
    frameCorner = (frameCorner + int(random(1,4))) % 4;
    nextCornerSwitchAt = millis() + int(random(120, 280)); // 0.12–0.28s
  }

  // begin disappearance sequence near the very end
  if (radical){
    const rem = msRemaining();
    if (rem < 7000) plantVisible = false; // plant disappears first (~7s left)
    if (rem < 3000) frameVisible = false; // frame disappears next (~3s left)
  } else {
    // before radical, ensure visible
    plantVisible = true; frameVisible = true;
  }

  // --- Plant ---
  if (plantImg && plantVisible){
    const baseW = min(220, width * 0.22);
    const w = baseW * 5; 
    const h = w * (plantImg.height / plantImg.width);

    if (radical){
      imageMode(CENTER);
      const c = corners[plantCorner];
      const jitter = 22;
      image(plantImg, c.x + random(-jitter,jitter), c.y + random(-jitter,jitter), w, h);
    } else {
      imageMode(CORNER);
      // place centered horizontally in left area, with bottom at the desk line
      const x = width * 0.17 - w * 0.5;
      const y = baseY - 440;
      const shakeAmp = isFinalGlitchStage() ? (3 + glitch * 6) : 0;
      const jx = (noise(frameCount*0.05)-0.5)*shakeAmp*2;
      const jy = (noise(1000+frameCount*0.05)-0.5)*shakeAmp*2;
      image(plantImg, x + jx, y + jy, w, h);
    }
  }

  // --- Frame ---
  if (frameImg && frameVisible){
    const baseW = min(260, width * 0.26);
    const w = baseW * 4; 
    const h = w * (frameImg.height / frameImg.width);

    if (radical){
      imageMode(CENTER);
      const c = corners[frameCorner];
      const jitter = 22;
      image(frameImg, c.x + random(-jitter,jitter), c.y + random(-jitter,jitter), w, h);
    } else {
      imageMode(CORNER);
      // place centered horizontally in right area, with bottom at the desk line
      const x = width * 0.85 - w * 0.5;
      const y = baseY - 330;
      const shakeAmp = isFinalGlitchStage() ? (3 + glitch * 6) : 0;
      const jx = (noise(2000+frameCount*0.05)-0.5)*shakeAmp*2;
      const jy = (noise(3000+frameCount*0.05)-0.5)*shakeAmp*2;
      image(frameImg, x + jx, y + jy, w, h);
    }
  }
}

// ========================= DRAW =========================
function draw() {
  background(20);
  bubblesToDraw = [];

  // ---- INTRO (no timers/glitch ticking) ----
  if (state === "intro") {
    drawIntro();
    return;
  }
  // ---- Escalation (time-based) FIRST ----
  const elapsed = millis() - gameStartMs;

  // glitch value over time (quiet -> ramp)
  if (elapsed < TIMING.QUIET_MS) {
    glitch = 0;
  } else {
    const t = (elapsed - TIMING.QUIET_MS) / TIMING.RAMP_MS;
    glitch = constrain(t, 0, 1);
  }

  // collapse trigger (also turn off activity panel)
  if (!failing && elapsed >= TIMING.COLLAPSE_MS) {
    failing = true;
    state = "collapse";
    feedOpen = false; // activity panel off on final screen
  }

  // ---- world backdrop (desk & walkers) ----
  drawOfficeBackdrop();
  drawBubblesOverDesk();

  // ---- global glitch tint ----
  if (glitch > 0) {
    push(); blendMode(ADD);
    fill(40 * glitch, 0, 0, 18); rect(0, 0, width, height);
    fill(0, 40 * glitch, 0, 18); rect(0, 0, width, height);
    fill(0, 0, 40 * glitch, 18); rect(0, 0, width, height);
    blendMode(BLEND); pop();
  }

  // ---- UI noise params evolve ----
  uiJitter = lerp(uiJitter, glitch * 2, 0.1);
  textBreak = lerp(textBreak, glitch * 0.25, 0.1);

  // Radical chaos boost for the last 15 seconds
  if (isRadicalPhase()) {
    uiJitter = lerp(uiJitter, 24, 0.35);
    textBreak = lerp(textBreak, 1.25, 0.35);
  }

  // ---- app screens ----
  if (state === "desktop")  drawDesktop();
  if (state === "email")    drawEmail();
  if (state === "stamp")    drawStamp();
  if (state === "report")   drawReport();
  if (state === "meeting")  drawMeeting();
  if (state === "collapse") drawCollapse();

  // ---- activity feed (will be off if feedOpen=false) ----
  drawFeed();

  // ambient feed tick
  maybeAddFeedItem();

  // Safety: stop cam if we leave the Meeting screen
  if (state !== "meeting" && cam) {
    meetingJoined = false;
    stopCam();
  }
}

// ===================== BACKDROP / DESK ==================
function drawOfficeBackdrop() {
  // Ambient floor bands
  noStroke();
  for (let y = 0; y < height; y += 2) {
    fill(30 + (y / height) * 20);
    rect(0, y, width, 2);
  }

  // Walkers UNDER the desk image
  drawWalkers();

  // Desk PNG stretched to the fixed canvas
  if (deskImg) {
    imageMode(CORNER);
    image(deskImg, 0, 0, width, height);
  } else {
    // Fallback if no image
    stroke(60); strokeWeight(8); fill(12);
    rect(40, 40, width - 80, height - 80, 16);
  }

  // Objects ON TOP of the desk
  drawDeskObjects();
}

// ================ DESKTOP (ICONS + GUIDE) ===============
function drawDesktop() {
  // Recompute icon row every frame so it stays aligned
  layoutIconsOnScreen();

  // Draw icons (PNG) in a horizontal row
  noStroke();

  for (let i = 0; i < ICONS.length; i++) {
    const icon = ICONS[i];
    const size = icon.size || 72;
    const half = size / 2;

    // Normal subtle jitter from global UI noise
    const jitterMag = uiJitter * 0.15;
    const jx = (noise(10 * i + frameCount * 0.12) - 0.5) * 2 * jitterMag;
    const jy = (noise(20 * i + frameCount * 0.13) - 0.5) * 2 * jitterMag;

    // Radical last-15s chaos (big per-icon wobble)
    const chaos = isRadicalPhase() ? 26 : 0;
    const ox = chaos ? (noise(100 * i + frameCount * 0.18) - 0.5) * 2 * chaos : 0;
    const oy = chaos ? (noise(200 * i + frameCount * 0.19) - 0.5) * 2 * chaos : 0;

    // Final on-screen coordinates this frame
    const cx = icon.x + jx + ox;
    const cy = icon.y + jy + oy;

    // Hover check against the transformed position
    const hover = dist(mouseX, mouseY, cx, cy) < half;

    push();
    translate(cx, cy);

    // subtle hover plate
    fill(hover ? 235 : 220, 190);
    rect(-half - 6, -half - 6, size + 12, size + 12, 14);

    // pick the image for this icon
    let img = null;
    if (icon.key === "email")   img = emailIconImg;
    if (icon.key === "report")  img = reportIconImg;
    if (icon.key === "stamp")   img = proposalIconImg;
    if (icon.key === "meeting") img = meetingIconImg;

    if (img) {
      image(img, -half, -half, size, size);
    } else {
      fill(40);
      rect(-half, -half, size, size, 12);
    }
    pop();
  }
}

function mousePressed() {
  // 1) Desktop icon clicks → open app state (use jittered positions)
  if (state === "desktop") {
    for (let i = 0; i < ICONS.length; i++) {
      const { x, y, r } = iconScreenPos(ICONS[i], i); // mirrors drawDesktop()
      if (dist(mouseX, mouseY, x, y) < r) {
        state = ICONS[i].key;
        return;
      }
    }
  }

  // 2) Report cell click
  if (state === "report") {
    const gx = 180, gy = 160, cw = 160, ch = 60;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = gx + c * cw, y = gy + r * ch;
        if (mouseX > x && mouseX < x + cw && mouseY > y && mouseY < y + ch) {
          focus = { r, c };
          return;
        }
      }
    }
  }

  // 3) Walker click → speech bubble
  for (let w of walkers) {
    const withinY = mouseY > (w.y - WALKER_H) && mouseY < w.y;
    const withinX = Math.abs(mouseX - w.x) < 40; // ~shoulder-width hitbox
    if (withinX && withinY) {
      const pool = glitchesActive() ? GLITCH_LINES : CALM_LINES;
      w.bubbleText  = random(pool);
      w.bubbleUntil = millis() + BUBBLE_MS;
      break; // one walker reacts per click
    }
  }
}
// ================ WINDOW + BUTTONS ======================
function drawWindow(title){
  const radical = isRadicalPhase();
  const jx = radical ? (noise(999 + frameCount*0.2)-0.5) * 36 : 0;
  const jy = radical ? (noise(1999 + frameCount*0.21)-0.5) * 36 : 0;

  const x=100+jx, y=100+jy, w=width-200, h=height-160;

  noStroke(); fill(24); rect(x,y,w,h,10);
  fill(60 + glitch*40); rect(x,y,w,34,10,10,0,0);
  fill(240); textAlign(LEFT,CENTER); text(glitchedText(title,textBreak*0.5), x+12, y+17);

  drawBtn(105 + jx + random(-uiJitter,uiJitter), 105 + jy + random(-uiJitter,uiJitter), 90, 26, "< back", ()=> state="desktop");
}

function drawBtn(x,y,w,h,label,handler){
  const chaos = isRadicalPhase() ? 28 : 0; // pixels
  const ox = chaos ? (noise(frameCount*0.2 + x) - 0.5) * chaos * 2 : 0;
  const oy = chaos ? (noise(frameCount*0.21 + y) - 0.5) * chaos * 2 : 0;

  const mx = mouseX - ox, my = mouseY - oy; // hover in the moved space
  const hover = mx>x && mx<x+w && my>y && my<y+h;

  push();
  translate(ox, oy);

  noStroke(); fill(hover?230:210); rect(x,y,w,h,6);
  fill(30); textAlign(CENTER,CENTER);
  text(glitchedText(label, textBreak*0.3), x+w/2, y+h/2);

  if (hover && mouseIsPressed && mouseButton===LEFT) {
  if (!drawBtn.lock){ 
    drawBtn.lock = true; 
    handler(); // always allow, even during failure/collapse
  }
} else if (!mouseIsPressed) drawBtn.lock=false;

  pop();
}

// ==================== EMAIL SCREEN ======================
function drawEmail() {
  drawWindow("EMAIL");
  fill(230); textAlign(LEFT,TOP);
  text("to: management@office.sys",120,150);
  text("subject: re: alignment",120,175);

  drawToggle(120, 205, 90, 24, "CC me", emailCC, () => { emailCC = !emailCC; actions.email++; totalActions++; });
  drawToggle(220, 205, 120, 24, "Attach.pdf", emailAttach, () => { emailAttach = !emailAttach; actions.email++; totalActions++; });

  fill(30); rect(120,240,width-240,220,6);
  fill(230); textAlign(LEFT,TOP);
  text(glitchedText(emailDraft,textBreak*0.4) + "|",130 + random(-uiJitter,uiJitter)*0.2,250 + random(-uiJitter,uiJitter)*0.2);

  drawBtn(width-380,470,120,36,"auto-reply",()=>{
    emailDraft = random(cannedReplies);
    actions.email++; totalActions++;
    checkFail();
  });

  drawBtn(width-240,470,120,36,"send",()=>{
    actions.email++; totalActions++;
    emailDraft=""; checkFail();
  });
}

function drawToggle(x, y, w, h, label, isOn, onToggle){
  const hover = mouseX > x && mouseX < x + w && mouseY > y && mouseY < y + h;
  noStroke();
  fill(isOn ? color(120,200,120) : (hover ? 220 : 200));
  rect(x, y, w, h, 6);
  fill(isOn ? 20 : 30);
  textAlign(CENTER, CENTER);
  text(glitchedText(label, textBreak*0.2), x + w/2, y + h/2);

  if (hover && mouseIsPressed && mouseButton === LEFT){
    if (!drawToggle.lock){
      drawToggle.lock = true;
      onToggle();
    }
  } else if (!mouseIsPressed){
    drawToggle.lock = false;
  }
}

function keyPressed(){
  // start from intro
  if (state === "intro" && (key === ' ' || keyCode === 32)) {
    beginRun();
    return false;
  }
  // handle real backspace + enter for EMAIL
  if (state === "email") {
    if (keyCode === BACKSPACE || keyCode === DELETE) {
      // remove last character
      emailDraft = emailDraft.substring(0, max(0, emailDraft.length - 1));
      return false; // prevent browser back nav
    }
    if (keyCode === ENTER || keyCode === RETURN) {
      // add newline
      emailDraft += "\n";
      return false;
    }
  }

  // existing global hotkeys
  if (key === 'f' || key === 'F') feedOpen = !feedOpen;
  if (key === 'g' || key === 'G') showGuide = !showGuide;
}

function keyTyped() {
  if (state === "email") {
    if (key && key.length === 1 && key !== '\n' && key !== '\r') {
      emailDraft += key; // only add printable characters
    }
  }

  if (state === "report" && key.length === 1) {
    table[focus.r][focus.c] += key;
  }
}


// =================== STAMP/PROPOSAL =====================
function drawStamp() {
  drawWindow("STAMP");


  const paperW = min(width * 0.25, 420);       
  const paperBaseH = min(height * 0.45, 320);  // baseline height
  let paperH = paperBaseH * 1.15;              // +15% as requested

  const paperX = (width - paperW) * 0.5;
  const paperY = 160;                           // top offset

  // Button metrics (used to cap paper height so buttons fit below)
  const bw = 140, bh = 44, gap = 20;
  const totalW = bw * 3 + gap * 2;
  const bx = (width - totalW) / 2;

  // Ensure there's room below the paper for the buttons and bottom UI margin
  const bottomUIMargin = 60;                    // keeps within the window area
  const spaceForButtons = 40 + bh + bottomUIMargin; // 40px gap + button height + margin
  const maxPaperH = height - paperY - spaceForButtons;
  paperH = min(paperH, maxPaperH);

  // --- Shadow ---
  noStroke();
  fill(0, 40);
  rect(paperX + 4, paperY + 4, paperW, paperH);

  // --- Paper (no rounded corners) ---
  stroke(210);
  strokeWeight(1);
  fill(250);
  rect(paperX, paperY, paperW, paperH);

  // --- Proposal text (centered on the sheet) ---
  const p = proposals[proposalIdx % proposals.length];
  const pad = 20;
  const textX = paperX + pad;
  const textY = paperY + pad;
  const textW = paperW - pad * 2;
  const textH = paperH - pad * 2;

  noStroke();
  fill(30);
  textAlign(CENTER, CENTER);     // horizontal + vertical centering
  textLeading(20);
  
  textWrap(WORD);
  text(glitchedText(p, textBreak), textX, textY, textW, textH);

  // --- Buttons under the sheet ---
  const by = paperY + paperH + 40; // below the sheet
  drawBtn(bx,                 by, bw, bh, "DENY", () => {
    actions.stamp++; totalActions++; proposalIdx++; checkFail();
    feedPush("denied proposal");
  });
  drawBtn(bx + bw + gap,      by, bw, bh, "APPROVE", () => {
    actions.stamp++; totalActions++; proposalIdx++; checkFail();
    feedPush("approved proposal");
  });
  drawBtn(bx + 2 * (bw + gap),by, bw, bh, "FORWARD", () => {
    actions.stamp++; totalActions++; proposalIdx++; checkFail();
    feedPush("forwarded a proposal");
  });
}

// ====================== REPORT ==========================
function initTable(){
  table=[]; for (let r=0;r<rows;r++){ table[r]=[]; for(let c=0;c<cols;c++) table[r][c]=""; }
}
function drawReport() {
  drawWindow("REPORT");
  const gx=180, gy=160, cw=160, ch=60;

  stroke(200); fill(250);
  for (let r=0;r<rows;r++){
    for (let c=0;c<cols;c++){
      let x=gx+c*cw, y=gy+r*ch;

      // cell background
      fill(250); rect(x,y,cw,ch,4);

      // text
      const raw = table[r][c];
      fill(20); textAlign(LEFT,TOP);
      text(glitchedText(raw, textBreak*0.4), x+8, y+8);

      // focus ring
      if (focus.r===r && focus.c===c){
        noFill(); stroke(40,180,255); rect(x-2,y-2,cw+4,ch+4,6);

        // caret (blinks every 30 frames)
        const caretVisible = (frameCount % 60) < 30;
        if (caretVisible){
          const tx = x + 8 + textWidth(raw);
          const ty = y + 8;
          const caretH = textAscent() + textDescent();
          stroke(40,180,255);
          line(tx, ty, tx, ty + caretH);
        }
      }
    }
  }
  noStroke();

  drawBtn(120,420,140,36,"duplicate row",()=>{
    const r = focus.r;
    for (let c=0;c<cols;c++){ table[(r+1)%rows][c] = table[r][c]; }
    actions.report++; totalActions++; checkFail();
  });

  drawBtn(270,420,140,36,"clear cell",()=>{
    table[focus.r][focus.c] = "";
    actions.report++; totalActions++; checkFail();
  });

  drawBtn(width-240,height-100,120,36,"submit",()=>{
    actions.report++; totalActions++; checkFail();
    feedPush("submitted report");
    initTable();                 
    focus = { r:0, c:0 };        
  });
}
// ===================== MEETING ==========================
function drawMeeting(){
  drawWindow("MEETING");

  // --- meeting stage ---
  fill(240); rect(120,150,width-240,220,8);
  fill(30); textAlign(CENTER,CENTER);
  let line = talkLines[(frameCount>>5) % talkLines.length];
  text(glitchedText(line, textBreak*1.2), width/2 + (noise(99+frameCount*0.02)-0.5)*uiJitter, 260);

  if (meetingJoined && cam) {
    const rx = width - 420, ry = 180, rw = 280, rh = 160;
    noStroke(); fill(18, 200); rect(rx-4, ry-4, rw+8, rh+8, 8);
    push(); translate(rx + rw, ry); scale(-1, 1); image(cam, 0, 0, rw, rh); pop();
    
  }

  // --- prompt scheduler ---
  if (meetingJoined){
    const now = millis();
    if (now >= nextPromptAt && now >= promptVisibleUntil){
      triggerMeetingPrompt(); // appears for 5s, re-schedules 15s later
    }
  }

  // --- prompt strip (above buttons) ---
  if (meetingJoined && millis() < promptVisibleUntil){
    const stripW = 520, stripH = 34;
    const bx = width/2 - stripW/2;
    const by = 380; // just above buttons row
    noStroke(); fill(0, 180);
    rect(bx, by, stripW, stripH, 8);
    fill(235); textAlign(CENTER, CENTER);
    text(promptText, bx + stripW/2, by + stripH/2);
  }

  // --- buttons: JOIN / LEAVE (NOD removed) ---
  drawBtn(width/2-240,420,140,44,"JOIN",()=>{
    actions.meeting++; totalActions++; checkFail();
    feedPush("joined a meeting");
    meetingJoined = true;
    startCam && startCam();

    // start prompt cycle (first prompt shows immediately)
    triggerMeetingPrompt();
  });

  drawBtn(width/2+80,420,140,44,"LEAVE",()=>{
    actions.meeting++; totalActions++; checkFail();
    feedPush("left a meeting");
    meetingJoined = false;
    stopCam && stopCam();

    // clear prompt state
    promptVisibleUntil = 0;
    nextPromptAt = 0;
    promptText = "";
  });
}
// ===================== WALKERS ==========================
function initWalkers(){
  walkers = [];
  for (let i = 0; i < 9; i++){
    walkers.push({
      x: random(-150, width + 150),
      y: 140 + i * 44,               // baseline (feet) position
      dir: random([1, -1]),
      speed: 0.4 + random() * 0.5,
      kind: 1                        // 1=person, 2=chair, 3=plant
    });
  }
}

function drawWalkers(){
  for (let w of walkers){
    const radical = isRadicalPhase();

    // move (much faster near the end)
    const speedBoost = radical ? 8.0 : (1 + glitch * 2.2);
    w.x += w.dir * (w.speed * speedBoost);

    // wrap + mutate
    const off = 160;
    if (w.dir > 0 && w.x > width + off){ w.x = -off;  w.kind = chooseWalkerKind(); }
    if (w.dir < 0 && w.x < -off){        w.x = width + off; w.kind = chooseWalkerKind(); }

    // vertical jitter in radical
    let yJit = 0;
    if (radical){
      yJit = (noise(frameCount*0.5 + w.y*0.1) - 0.5) * 120;
    }

    // draw
    drawWalkerSprite({ ...w, y: w.y + yJit });

    // bubbles (still fine)
    if (w.bubbleUntil && millis() < w.bubbleUntil){
      bubblesToDraw.push({ x: w.x, y: (w.y + yJit) - WALKER_H, text: w.bubbleText, until: w.bubbleUntil });
    }
  }
}

function chooseWalkerKind(){
  if (!walkerImg2 || !walkerImg3) return 1;         // fail-safe
  if (glitch < 0.25) return 1;
  if (glitch < 0.55) return random() < 0.7 ? 1 : (random() < 0.5 ? 2 : 3);
  return random() < 0.2 ? 1 : (random() < 0.5 ? 2 : 3);
}

function drawWalkerSprite(w){
  let img = walkerImg1;
  if (w.kind === 2 && walkerImg2) img = walkerImg2;
  if (w.kind === 3 && walkerImg3) img = walkerImg3;

  if (!img){
    // fallback silhouette
    push();
    translate(w.x, w.y);
    scale(0.9 + glitch * 0.3);
    noStroke();
    fill(lerpColor(color(140), color(240,240,80), glitch));
    rect(0, 0, 18, 28, 3); // torso
    rect(5, -12, 8, 12, 3); // head
    pop();
    return;
  }

  const s = WALKER_H / img.height;
  const wScaled = img.width * s;
  const hScaled = WALKER_H;

  push();
  translate(w.x, w.y - hScaled); // feet on baseline
  if (w.dir < 0) { translate(wScaled, 0); scale(-1, 1); }
  image(img, 0, 0, wScaled, hScaled);
  pop();
}

// ======================= FEED ===========================
function drawFeed(){
  if (!feedOpen) return;

  const pad = 12;
  const w = 340, h = 190;
  const x = width - w - 20;
  const y = 20;

  noStroke(); fill(0, 160);
  rect(x, y, w, h, 10);

  // smaller title and body font
  fill(224);
  textAlign(LEFT, TOP);
  textSize(14);
  text("activity feed [F]", x + pad, y + pad);

  let yy = y + pad + 20;
  textSize(13); // smaller body font to fit more lines
  for (let i = feed.length - 1; i >= max(0, feed.length - 8); i--) {
    const it = feed[i];
    fill(180);
    text(glitchedText(`${it.user} #${it.id} ${it.action} @ ${it.time}`, textBreak * 0.3), x + pad, yy);
    yy += 18; // smaller line spacing
  }
}


function maybeAddFeedItem(){
  feedTimer--;
  if (feedTimer<=0){
    const base = 240;
    feedTimer = max(40, base - glitch*150) + int(random(-20,20));
    const acts = ["refused task", "approved task", "submitted blank", "requested coffee", "resigned silently"];
    feedPush(random(acts));
  }
}

function feedPush(action){
  const id = nf(int(random(1000,9999)), 4);
  const t = nf(hour(),2)+":"+nf(minute(),2);
  feed.push({ user:"Worker", id, action, time:t });
  if (feed.length>80) feed.shift();
}

// ===================== COLLAPSE =========================
function checkFail(){
  if (actions.email>=7 || actions.stamp>=7 || actions.report>=7 || actions.meeting>=7){
    // hook for pre-failure effects
  }
}

function drawCollapse() {
  fill(0, 200);
  rect(0, 0, width, height);

  fill(255, 80, 80);
  textAlign(CENTER, CENTER);
  textSize(22);
  text("Metamorphosis is complete. Cycle restarts.", width / 2, height / 2 - 40);

  const bw = 160, bh = 44;
  const bx = width / 2 - bw / 2;
  const by = height / 2 + 20;

  drawBtn(bx, by, bw, bh, "RESTART", () => {
    resetGame();
  });
}

// ==================== HELPERS ===========================
function screenRect(){
  return {
    x: width  * SCREEN_REL.x,
    y: height * SCREEN_REL.y,
    w: width  * SCREEN_REL.w,
    h: height * SCREEN_REL.h
  };
}

function layoutIconsOnScreen(){
  
  const count = ICONS.length;

  // Recreate the old base size (what you had before), then halve it
  const S = screenRect(); // ok to keep using this to get a consistent base
  const baseSize = constrain(S.w / (count + 3), 56, 88); // previous logic
  const iconSize = baseSize * 0.5;                       // 2x smaller

  // Centered row on the canvas (not on the laptop screen)
  const gap = iconSize * 0.5;                            // nice breathing room
  const total = iconSize * count + gap * (count - 1);
  const startX = (width - total) * 0.5;
  const rowY = height * 0.4;                             // vertical center

  for (let i = 0; i < count; i++){
    ICONS[i].size = iconSize;
    ICONS[i].x = startX + i * (iconSize + gap) + iconSize * 0.5;
    ICONS[i].y = rowY;
  }
}

function glitchedText(s, intensity=0){
  if (!s || intensity<=0) return s;
  let out="";
  for (let i=0;i<s.length;i++){
    let ch = s[i];
    if (random()<intensity*0.2) ch = random(["#", "%", "?", "!", "∴", "∵", "█"]);
    out += ch;
    if (random()<intensity*0.06) out += " ";
  }
  return out;
}

function glitchStage(){
  const elapsed = millis() - gameStartMs;
  if (elapsed < TIMING.QUIET_MS) return 0;                           // calm
  const intoRamp = elapsed - TIMING.QUIET_MS;
  if (intoRamp < TIMING.RAMP_MS * 0.5) return 1;                     // early/mild
  if (elapsed < TIMING.QUIET_MS + TIMING.RAMP_MS) return 2;          // intensified
  return 3;                                   
}

function isFinalGlitchStage(){
  // Start "final" stage at second half of the ramp
  const elapsed = millis() - gameStartMs;
  return elapsed >= TIMING.QUIET_MS + TIMING.RAMP_MS * 0.5;
}

function msElapsed(){ return millis() - gameStartMs; }
function msRemaining(){ return max(0, TIMING.COLLAPSE_MS - msElapsed()); }

// Last 15 seconds before collapse
function isRadicalPhase(){
  const el = msElapsed();
  return el >= (TIMING.COLLAPSE_MS - 15000) && el < TIMING.COLLAPSE_MS;
}

function iconScreenPos(icon, idx){
  // Must mirror drawDesktop() exactly
  const size = icon.size || 72;

  // subtle jitter from UI noise
  const jitterMag = uiJitter * 0.15;
  const jx = (noise(10 * idx + frameCount * 0.12) - 0.5) * 2 * jitterMag;
  const jy = (noise(20 * idx + frameCount * 0.13) - 0.5) * 2 * jitterMag;

  // radical-phase chaos wobble
  const chaos = isRadicalPhase() ? 26 : 0;
  const ox = chaos ? (noise(100 * idx + frameCount * 0.18) - 0.5) * 2 * chaos : 0;
  const oy = chaos ? (noise(200 * idx + frameCount * 0.19) - 0.5) * 2 * chaos : 0;

  return { x: icon.x + jx + ox, y: icon.y + jy + oy, r: (size/2) };
}

function beginRun(){
  // fresh run timing & ambience
  gameStartMs = millis();
  glitch = 0;
  uiJitter = 0;
  textBreak = 0;

  // UI bits
  feedOpen = true;

  // meeting safety
  meetingJoined = false;
  stopCam();

  // and go!
  state = "desktop";
}