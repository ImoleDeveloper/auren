const $ = selector => document.querySelector(selector);
const film = $('video');
const hero = $('#maison');
const stage = $('.stage');
const poster = $('.opening-image');
const opening = document.querySelectorAll('.opening');
const cue = $('.scroll-cue');
const finale = $('.finale');
const caption = $('.caption');
const locationLabel = $('#location');
const counter = $('.chapter b');
const ticks = document.querySelectorAll('.ticks i');
const menu = $('#menu');
const menuButton = $('.menu-button');
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = n => Math.min(1, Math.max(0, n));
const chapters = [
  {start: 0, name: 'The Garden'},
  {start: 7.9, name: 'The Mansion', text: 'Enter the world of AUREN', end: 12.1},
  {start: 13.15, name: 'The Gallery', text: 'Heritage, reimagined', end: 16.65},
  {start: 18.9, name: 'The Café', text: 'Everyday, elevated', end: 21.95},
  {start: 23.8, name: 'The Marble Hall', text: 'Made to be remembered', end: 27.7},
  {start: 31.1, name: 'The Garden'}
];
let active = false;
let frame = 0;
let previous = 0;
let position = 0;
let target = 0;

function drawScene(time) {
  const index = chapters.findLastIndex(scene => time >= scene.start);
  const scene = chapters[Math.max(0, index)];
  locationLabel.textContent = scene.name;
  counter.textContent = String(index + 1).padStart(2, '0');
  ticks.forEach((tick, i) => tick.classList.toggle('on', i <= index));
  caption.textContent = scene.text || '';
  caption.style.opacity = scene.text ? clamp(Math.min(time - scene.start, scene.end - time) / .55) : 0;
  const reveal = clamp((time - chapters[5].start) / .65);
  finale.style.opacity = reveal;
  finale.inert = reveal < .6;
}

function drawOpening(alpha) {
  poster.style.opacity = alpha;
  for (const element of opening) {
    element.style.opacity = alpha;
    element.inert = alpha < .05;
  }
}

// Allow each seek to decode before requesting another. The paused media clock
// follows a damped scroll position and never advances independently.
function update(now) {
  frame = 0;
  if (!active) return;
  const delta = Math.min(64, previous ? now - previous : 16);
  previous = now;
  position += (target - position) * (1 - Math.exp(-delta / 105));
  if (Math.abs(target - position) < .00015) position = target;
  drawOpening(1 - clamp(position / .035));
  const end = Math.max(0, film.duration - 1 / 60);
  const desired = clamp((position - .035) / .91) * end;
  if (!film.seeking && Math.abs(film.currentTime - desired) > 1 / 65) film.currentTime = desired;
  if (position !== target) schedule();
  else previous = 0;
}
function schedule() {
  if (active && !frame) frame = requestAnimationFrame(update);
}
function measure() {
  if (!active) return;
  const distance = hero.offsetHeight - stage.offsetHeight;
  target = clamp(-hero.getBoundingClientRect().top / Math.max(1, distance));
  schedule();
}
function staticOpening() {
  active = false;
  document.documentElement.classList.remove('motion');
  cancelAnimationFrame(frame);
  frame = previous = position = target = 0;
  drawOpening(1);
  drawScene(0);
  cue.setAttribute('aria-label', 'Scroll to the collection');
}
function configure() {
  staticOpening();
  if (preference.matches) {
    film.removeAttribute('src');
    film.load();
  } else {
    film.preload = 'auto';
    film.src = film.dataset.src;
  }
}
film.addEventListener('loadeddata', () => {
  if (preference.matches || !Number.isFinite(film.duration)) return;
  active = true;
  document.documentElement.classList.add('motion');
  cue.setAttribute('aria-label', 'Scroll to enter the film');
  measure();
});
film.addEventListener('seeked', () => {
  if (!active) return;
  drawScene(film.currentTime);
  schedule();
});
film.addEventListener('error', staticOpening);
window.addEventListener('scroll', measure, {passive:true});
window.addEventListener('resize', measure);
preference.addEventListener('change', configure);
cue.addEventListener('click', () => {
  if (!active) $('#collection').scrollIntoView();
  else window.scrollTo({top: hero.offsetTop + .12 * (hero.offsetHeight - stage.offsetHeight), behavior:'smooth'});
});
menuButton.addEventListener('click', () => {
  menu.showModal();
  menuButton.setAttribute('aria-expanded','true');
});
menu.addEventListener('close', () => menuButton.setAttribute('aria-expanded','false'));
menu.addEventListener('click', event => {
  if (event.target.closest('a,button') || event.target === menu) menu.close();
});
configure();

const collection = $('#collection');
const collectionStage = $('.collection-stage');
const cards = [...document.querySelectorAll('.looks figure')];
let collectionFrame = 0;

function positionCards() {
  collectionFrame = 0;
  if (preference.matches) return;
  const bounds = collection.getBoundingClientRect();
  const height = collectionStage.offsetHeight;
  // Begin the entrance as the section comes into view. End with the last
  // portrait and its caption centered at the bottom of the page.
  const beforePin = height * .65;
  const progress = clamp((beforePin - bounds.top) / (beforePin + bounds.height - height));
  const leadingIndex = -1 + progress * cards.length;
  cards.forEach((card, index) => {
    const offset = index - leadingIndex;
    const fade = clamp((1.55 - Math.abs(offset)) / .8);
    card.style.setProperty('--offset', offset.toFixed(5));
    card.style.setProperty('--alpha', (fade * fade * (3 - 2 * fade)).toFixed(4));
  });
}
function queueCards() {
  if (!preference.matches && !collectionFrame) collectionFrame = requestAnimationFrame(positionCards);
}
function configureCards() {
  collection.classList.toggle('pinned', !preference.matches);
  queueCards();
}
window.addEventListener('scroll', queueCards, {passive:true});
window.addEventListener('resize', queueCards);
film.addEventListener('loadeddata', queueCards);
film.addEventListener('error', queueCards);
preference.addEventListener('change', configureCards);
configureCards();

const study = $('#portrait-study');
const portraitStage = $('.portrait-stage');
const portraitCopy = $('.portrait-copy');
let portraitFrame = 0;
function smoothRange(progress, start, end) {
  const t = clamp((progress - start) / (end - start));
  return t * t * (3 - 2 * t);
}
function drawPortrait() {
  portraitFrame = 0;
  const rect = study.getBoundingClientRect();
  const progress = preference.matches ? 1 : clamp(-rect.top / Math.max(1, rect.height - portraitStage.offsetHeight));
  const copy = smoothRange(progress, .73, .91);
  portraitStage.style.setProperty('--grow', smoothRange(progress, .05, .73));
  portraitStage.style.setProperty('--dissolve', smoothRange(progress, .02, .23));
  portraitStage.style.setProperty('--copy', copy);
  portraitCopy.inert = copy < .05;
}
function queuePortrait() {
  if (!portraitFrame) portraitFrame = requestAnimationFrame(drawPortrait);
}
function configurePortrait() {
  study.classList.toggle('animated', !preference.matches);
  drawPortrait();
}
window.addEventListener('scroll', queuePortrait, {passive:true});
window.addEventListener('resize', queuePortrait);
film.addEventListener('loadeddata', queuePortrait);
preference.addEventListener('change', configurePortrait);
configurePortrait();

const houseIcon = document.querySelector('#house-icon');
let goldIcon = false;
function updateHouseIcon() {
  const inCollection = collection.getBoundingClientRect().top <= innerHeight * .5;
  if (inCollection === goldIcon) return;
  goldIcon = inCollection;
  houseIcon.href = inCollection ? 'assets/auren-gold.svg' : 'assets/auren.svg';
}
window.addEventListener('scroll', updateHouseIcon, {passive:true});
window.addEventListener('resize', updateHouseIcon);
window.addEventListener('pageshow', updateHouseIcon);
updateHouseIcon();

const music = $('#house-music');
const soundToggle = $('.sound-toggle');
music.volume = .58;
function updateSoundControl() {
  const playing = !music.paused;
  soundToggle.setAttribute('aria-pressed', String(playing));
  $('.sound-state').textContent = playing ? 'Sound on' : 'Sound off';
}
soundToggle.addEventListener('click', async () => {
  $('.sound-message').textContent = '';
  if (!music.paused) {
    music.pause();
    return;
  }
  try {
    await music.play();
  } catch (error) {
    if (error.name !== 'AbortError') $('.sound-message').textContent = 'Music could not play. Try again.';
  }
  updateSoundControl();
});
music.addEventListener('play', updateSoundControl);
music.addEventListener('pause', updateSoundControl);

// Only visual children receive pointer transforms. The sticky stages, figure
// choreography, portrait reveal, and media clock keep their own coordinates.
const pointerMotion = matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
function addImageDrift(frame, layer, maxX, maxY, tilt = 0) {
  let pending = 0;
  let cursorX = 0;
  let cursorY = 0;
  function paint() {
    pending = 0;
    const box = frame.getBoundingClientRect();
    const x = clamp((cursorX - box.left) / box.width) * 2 - 1;
    const y = clamp((cursorY - box.top) / box.height) * 2 - 1;
    layer.style.setProperty('--drift-x', -x * Math.min(maxX, box.width * .012) + 'px');
    layer.style.setProperty('--drift-y', -y * Math.min(maxY, box.height * .012) + 'px');
    layer.style.setProperty('--drift-angle', -x * tilt + 'deg');
  }
  function center() {
    cancelAnimationFrame(pending);
    pending = 0;
    for (const name of ['--drift-x','--drift-y','--drift-angle']) layer.style.removeProperty(name);
  }
  frame.addEventListener('pointermove', event => {
    if (!pointerMotion.matches || event.pointerType !== 'mouse') return center();
    cursorX = event.clientX;
    cursorY = event.clientY;
    if (!pending) pending = requestAnimationFrame(paint);
  }, {passive:true});
  frame.addEventListener('pointerleave', center);
  frame.addEventListener('pointercancel', center);
  pointerMotion.addEventListener('change', center);
  window.addEventListener('blur', center);
}
addImageDrift(stage, $('.garden-layer'), 12, 8);
for (const frame of document.querySelectorAll('.look-frame')) {
  addImageDrift(frame, frame.firstElementChild, 5, 6, .45);
}
addImageDrift($('.portrait-window'), $('.portrait-window img'), 9, 6);
