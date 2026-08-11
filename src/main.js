import './style.css'
import { gsap } from "gsap";
import { teamMembers } from "./teamData.js";

// 1. Canvas Background Animation (CrowdCanvas)
const canvas = document.getElementById('bg-canvas');
const ctx = canvas.getContext('2d');

const config = {
  src: "https://s3-us-west-2.amazonaws.com/s.cdpn.io/175711/open-peeps-sheet.png",
  rows: 15,
  cols: 7,
};

// UTILS
const randomRange = (min, max) => min + Math.random() * (max - min);
const randomIndex = (array) => randomRange(0, array.length) | 0;
const removeFromArray = (array, i) => array.splice(i, 1)[0];
const removeItemFromArray = (array, item) => removeFromArray(array, array.indexOf(item));
const removeRandomFromArray = (array) => removeFromArray(array, randomIndex(array));
const getRandomFromArray = (array) => array[randomIndex(array) | 0];

// TWEEN FACTORIES
const resetPeep = ({ stage, peep }) => {
  const direction = Math.random() > 0.5 ? 1 : -1;
  const offsetY = 100 - 250 * gsap.parseEase("power2.in")(Math.random());
  const startY = stage.height - peep.height + offsetY;
  let startX, endX;

  if (direction === 1) {
    startX = -peep.width;
    endX = stage.width;
    peep.scaleX = 1;
  } else {
    startX = stage.width + peep.width;
    endX = 0;
    peep.scaleX = -1;
  }

  peep.x = startX;
  peep.y = startY;
  peep.anchorY = startY;

  return { startX, startY, endX };
};

const normalWalk = ({ peep, props }) => {
  const { startX, startY, endX } = props;
  const xDuration = 10;
  const yDuration = 0.25;

  const tl = gsap.timeline();
  tl.timeScale(randomRange(0.5, 1.5));
  tl.to(peep, { duration: xDuration, x: endX, ease: "none" }, 0);
  tl.to(peep, { duration: yDuration, repeat: xDuration / yDuration, yoyo: true, y: startY - 10 }, 0);

  return tl;
};

const walks = [normalWalk];

// FACTORY FUNCTIONS
const createPeep = ({ image, rect }) => {
  const peep = {
    image,
    rect: [],
    width: 0,
    height: 0,
    x: 0,
    y: 0,
    anchorY: 0,
    scaleX: 1,
    walk: null,
    setRect: (rect) => {
      peep.rect = rect;
      peep.width = rect[2];
      peep.height = rect[3];
    },
    render: (ctx) => {
      ctx.save();
      // Snap to integer pixels to avoid subpixel antialiasing blur
      ctx.translate(Math.round(peep.x), Math.round(peep.y));
      ctx.scale(peep.scaleX, 1);
      ctx.drawImage(
        peep.image,
        Math.round(peep.rect[0]),
        Math.round(peep.rect[1]),
        Math.round(peep.rect[2]),
        Math.round(peep.rect[3]),
        0,
        0,
        Math.round(peep.width),
        Math.round(peep.height)
      );
      ctx.restore();
    },
  };
  peep.setRect(rect);
  return peep;
};

// MAIN
const img = document.createElement("img");
const stage = { width: 0, height: 0 };
const allPeeps = [];
const availablePeeps = [];
const crowd = [];

const createPeeps = () => {
  const { rows, cols } = config;
  const { naturalWidth: width, naturalHeight: height } = img;
  const total = rows * cols;
  const rectWidth = Math.floor(width / rows);
  const rectHeight = Math.floor(height / cols);

  for (let i = 0; i < total; i++) {
    const col = i % rows;
    const row = Math.floor(i / rows);
    allPeeps.push(
      createPeep({
        image: img,
        rect: [
          col * rectWidth,
          row * rectHeight,
          rectWidth,
          rectHeight,
        ],
      })
    );
  }
};

const initCrowd = () => {
  while (availablePeeps.length) {
    addPeepToCrowd().walk.progress(Math.random());
  }
};

const addPeepToCrowd = () => {
  const peep = removeRandomFromArray(availablePeeps);
  const walk = getRandomFromArray(walks)({
    peep,
    props: resetPeep({ peep, stage }),
  }).eventCallback("onComplete", () => {
    removePeepFromCrowd(peep);
    addPeepToCrowd();
  });

  peep.walk = walk;
  crowd.push(peep);
  crowd.sort((a, b) => a.anchorY - b.anchorY);
  return peep;
};

const removePeepFromCrowd = (peep) => {
  removeItemFromArray(crowd, peep);
  availablePeeps.push(peep);
};

const render = () => {
  if (!canvas) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(devicePixelRatio, devicePixelRatio);

  // Enable high-quality crisp image rendering
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.globalAlpha = 0.45;

  crowd.forEach((peep) => {
    peep.render(ctx);
  });

  ctx.restore();
};

const resize = () => {
  if (!canvas) return;
  stage.width = canvas.clientWidth || window.innerWidth;
  stage.height = canvas.clientHeight || window.innerHeight;
  canvas.width = stage.width * devicePixelRatio;
  canvas.height = stage.height * devicePixelRatio;

  crowd.forEach((peep) => {
    if (peep.walk) peep.walk.kill();
  });

  crowd.length = 0;
  availablePeeps.length = 0;
  availablePeeps.push(...allPeeps);

  initCrowd();
};

const init = () => {
  createPeeps();
  resize();
  gsap.ticker.add(render);
  setTimeout(resize, 150);
};

img.onload = init;
img.onerror = () => {
  console.warn("Could not load the open-peeps spritesheet from remote or local.");
};
img.src = config.src;

window.addEventListener("resize", resize);


// 2. Dynamic Team Render & SVG Scroll Line Logic
const teamGrid = document.getElementById('team-grid');

function renderTeamCards() {
  if (!teamGrid) return;
  
  teamGrid.innerHTML = teamMembers.map((member, index) => {
    const isLeft = index % 2 === 0;
    const sideClass = isLeft ? 'left' : 'right';
    
    const imgWrapHTML = `
      <div class="profile-img-wrap">
        <img src="${member.image}" alt="${member.name}" class="profile-img-element" />
      </div>
    `;
    
    const contentHTML = `
      <div class="card-content">
        <span class="role-tag">${member.role}</span>
        <h3>${member.name}</h3>
        <p class="bio">${member.bio}</p>
        <div class="email-line">
          ${isLeft ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>' : ''}
          <a href="mailto:${member.email}">${member.email}</a>
          ${!isLeft ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>' : ''}
        </div>
      </div>
    `;
    
    return `
      <div class="team-card ${sideClass}" data-node="${index}">
        <div class="card-inner">
          ${isLeft ? (imgWrapHTML + contentHTML) : (contentHTML + imgWrapHTML)}
        </div>
      </div>
    `;
  }).join('');
}

// Initial render of team cards
renderTeamCards();

const cards = document.querySelectorAll('.team-card');
const timelineSvg = document.getElementById('timeline-svg');
const timelinePath = document.getElementById('timeline-path');
const timelineDot = document.getElementById('timeline-dot');
const teamSection = document.getElementById('team');
const timelineContainer = document.querySelector('.timeline-container');

let pathLength = 0;

function updateTimelineLayout() {
  if (!timelineSvg || !timelinePath || !timelineContainer || cards.length === 0) return;
  
  const containerRect = timelineContainer.getBoundingClientRect();
  const width = containerRect.width;
  const height = containerRect.height;

  if (width === 0 || height === 0) return;

  const points = Array.from(cards).map((card) => {
    const cardRect = card.getBoundingClientRect();
    const y = (cardRect.top + cardRect.height / 2) - containerRect.top;
    
    const isLeft = card.classList.contains('left');
    const x = isLeft ? width * 0.28 : width * 0.72;
    return { x, y };
  });

  let d = `M ${width * 0.5} 0 `;
  d += `C ${width * 0.45} ${points[0].y * 0.4}, ${points[0].x} ${points[0].y * 0.4}, ${points[0].x} ${points[0].y} `;
  
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i];
    const p2 = points[i + 1];
    const midY = (p1.y + p2.y) / 2;
    d += `C ${p1.x} ${midY}, ${p2.x} ${midY}, ${p2.x} ${p2.y} `;
  }
  
  const lastP = points[points.length - 1];
  d += `C ${lastP.x} ${(lastP.y + height) / 2}, ${width * 0.5} ${(lastP.y + height) / 2}, ${width * 0.5} ${height}`;

  timelinePath.setAttribute('d', d);

  pathLength = timelinePath.getTotalLength();
  timelinePath.style.strokeDasharray = pathLength;
  
  handleScroll();
}

function handleScroll() {
  if (!pathLength || !timelinePath || !teamSection) return;

  const windowHeight = window.innerHeight;
  const teamRect = teamSection.getBoundingClientRect();

  const startOffset = windowHeight * 0.7;
  const scrollDistance = startOffset - teamRect.top;
  const scrollPercentage = Math.max(0, Math.min(1, scrollDistance / (teamRect.height * 0.85)));

  const drawLength = pathLength * scrollPercentage;
  timelinePath.style.strokeDashoffset = pathLength - drawLength;

  if (timelineDot && drawLength > 0) {
    const pt = timelinePath.getPointAtLength(drawLength);
    timelineDot.setAttribute('cx', pt.x);
    timelineDot.setAttribute('cy', pt.y);
    timelineDot.style.opacity = '1';
  } else if (timelineDot) {
    timelineDot.style.opacity = '0';
  }

  cards.forEach((card) => {
    const cardRect = card.getBoundingClientRect();
    if (cardRect.top < windowHeight * 0.82) {
      card.classList.add('visible');
    }
  });
}

window.addEventListener('scroll', handleScroll, { passive: true });
window.addEventListener('resize', updateTimelineLayout);
window.addEventListener('load', updateTimelineLayout);

setTimeout(updateTimelineLayout, 100);

// 3. Contact Form Submission with Resend API
const form = document.getElementById('contact-form');
const formMessage = document.getElementById('form-message');
const submitBtn = form ? form.querySelector('.btn-submit') : null;

if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const formData = new FormData(form);
    const name = formData.get('name')?.toString().trim();
    const message = formData.get('message')?.toString().trim();
    
    if (!name || !message) return;

    // Loading State
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerText = 'SENDING...';
    }
    
    if (formMessage) {
      formMessage.classList.add('hidden');
      formMessage.style.backgroundColor = '';
      formMessage.style.color = '';
    }

    try {
      // 1. Try local dev server API endpoint first
      let response = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, message })
      });

      // 2. Client-side fallback if VITE_RESEND_API_KEY is available directly in browser
      const clientApiKey = import.meta.env.VITE_RESEND_API_KEY || import.meta.env.RESEND_API_KEY;
      if (!response.ok && response.status === 404 && clientApiKey) {
        response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${clientApiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: 'GrowTracker Contact <onboarding@resend.dev>',
            to: ['growtracker55@gmail.com'],
            subject: `New Query from ${name} (GrowTracker)`,
            html: `<p><strong>Name:</strong> ${name}</p><p><strong>Message:</strong> ${message}</p>`
          })
        });
      }

      const result = await response.json();

      if (response.ok) {
        if (formMessage) {
          formMessage.innerText = 'Thank you! Your message has been sent successfully.';
          formMessage.style.background = 'rgba(46, 204, 113, 0.15)';
          formMessage.style.color = '#2ecc71';
          formMessage.classList.remove('hidden');
        }
        form.reset();
      } else {
        throw new Error(result.error || result.message || 'Failed to send message.');
      }
    } catch (err) {
      console.error('Email send error:', err);
      if (formMessage) {
        formMessage.innerText = `Sending failed: ${err.message}`;
        formMessage.style.background = 'rgba(231, 76, 60, 0.15)';
        formMessage.style.color = '#e74c3c';
        formMessage.classList.remove('hidden');
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerText = 'SEND MESSAGE';
      }
    }
  });
}
