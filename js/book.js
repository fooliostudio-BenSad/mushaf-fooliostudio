// Simple Mushaf viewer without external libs.
// Loads Arabic text from alquran.cloud (edition: quran-uthmani) and shows two pages at a time.
// Includes optional audio toggle (tries to fetch ar.alafasy edition audio endpoints).

const API_BASE = 'https://api.alquran.cloud/v1';
const surahSelect = document.getElementById('surahSelect');
const leftPage = document.getElementById('leftPage');
const rightPage = document.getElementById('rightPage');
const status = document.getElementById('status');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const audioBtn = document.getElementById('audioBtn');

let currentSurah = 1;
let ayahs = []; // array of ayah text
let pageIndex = 0; // index of the left page (0-based, two pages per view)
let audioPlaying = false;
let audioElements = []; // optional, per-ayah audio elements

function fillSurahSelect(){
  for(let i=1;i<=114;i++){
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = 'سورة ' + i;
    surahSelect.appendChild(opt);
  }
  surahSelect.value = currentSurah;
}

async function loadSurah(n){
  currentSurah = Number(n);
  pageIndex = 0;
  status.textContent = 'Chargement de la sourate…';
  leftPage.innerHTML = '';
  rightPage.innerHTML = '';
  ayahs = [];
  audioElements = [];
  try{
    // Edition 'quran-uthmani' fournit le texte arabe Uthmani
    const url = `${API_BASE}/surah/${n}/quran-uthmani`;
    const resp = await fetch(url);
    const json = await resp.json();
    if(!json || (json.code && json.code !== 200 && json.status !== 'OK')){
      status.textContent = 'Erreur API: ' + (json.status || JSON.stringify(json));
      return;
    }
    const data = json.data || json;
    // data.ayahs expected
    ayahs = (data.ayahs || data).map(a => ({text: a.text, number: a.numberInSurah || a.number}));
    status.textContent = `Sourate ${n} — ${ayahs.length} versets chargés.`;
    // attempt to preload audio (edition ar.alafasy) — may fail, it's optional
    try{
      const audioUrl = `${API_BASE}/surah/${n}/ar.alafasy`;
      const r2 = await fetch(audioUrl);
      const j2 = await r2.json();
      if(j2 && j2.data && j2.data.ayahs){
        // if each ayah has 'audio' property, create audio elements
        for(let i=0;i<j2.data.ayahs.length;i++){
          const a = j2.data.ayahs[i];
          if(a.audio){
            const au = new Audio(a.audio);
            audioElements.push(au);
          } else {
            audioElements = []; break;
          }
        }
      }
    }catch(e){console.warn('Audio preload failed', e); audioElements = [];}
    renderPages();
  }catch(e){
    console.error(e);
    status.textContent = 'Erreur: ' + e.message;
  }
}

function renderPages(){
  // show two ayahs per page (you can adjust grouping)
  // We'll display one ayah per "line" and paginate 8 ayahs per page per side depending on viewport.
  const perSide = getAyahsPerSide();
  const leftStart = pageIndex * perSide * 2;
  const leftAyahs = ayahs.slice(leftStart, leftStart + perSide);
  const rightAyahs = ayahs.slice(leftStart + perSide, leftStart + perSide*2);

  leftPage.classList.remove('fade-in','fade-out');
  rightPage.classList.remove('fade-in','fade-out');
  // small fade out/in animation
  leftPage.classList.add('fade-out');
  rightPage.classList.add('fade-out');
  setTimeout(()=>{
    leftPage.innerHTML = makePageContent(leftAyahs);
    rightPage.innerHTML = makePageContent(rightAyahs);
    leftPage.classList.remove('fade-out'); leftPage.classList.add('fade-in');
    rightPage.classList.remove('fade-out'); rightPage.classList.add('fade-in');
  }, 160);
}

function getAyahsPerSide(){
  // determine a reasonable number based on viewport height
  const h = window.innerHeight;
  if(h > 900) return 8;
  if(h > 700) return 6;
  return 4;
}

function makePageContent(list){
  if(!list || list.length===0) return '<div style="color:rgba(255,255,255,0.06); text-align:center; margin-top:40%;">—</div>';
  return list.map(a=> `<div class="arabicLine">${a.text} <span class="ayahNumber">(${a.number})</span></div>`).join('');
}

// navigation
prevBtn.addEventListener('click', ()=>{
  if(pageIndex>0){ pageIndex--; renderPages(); }
});
nextBtn.addEventListener('click', ()=>{
  const perSide = getAyahsPerSide();
  const maxIndex = Math.ceil(ayahs.length / (perSide*2)) - 1;
  if(pageIndex < maxIndex){ pageIndex++; renderPages(); }
});

surahSelect.addEventListener('change', ()=> loadSurah(surahSelect.value));

// audio toggle: plays the whole surah sequentially using preloaded audioElements if available
audioBtn.addEventListener('click', async ()=>{
  if(audioPlaying){ stopAudio(); return; }
  if(!audioElements || audioElements.length===0){
    alert('Audio indisponible pour cette sourate (ou serveur de récitation indisponible).');
    return;
  }
  audioPlaying = true; audioBtn.textContent = '⏸︎';
  status.textContent = 'Lecture audio en cours…';
  for(let i=0;i<audioElements.length;i++){
    if(!audioPlaying) break;
    try{
      await playAudioElement(audioElements[i]);
      // scroll to ayah i (approx page)
      scrollToAyahIndex(i);
    }catch(e){ console.warn('audio play error', e); }
  }
  audioPlaying = false; audioBtn.textContent = '🔊';
  status.textContent = 'Lecture terminée.';
});

function playAudioElement(a){
  return new Promise((resolve, reject)=>{
    a.currentTime = 0;
    a.play().then(()=>{
      a.onended = ()=> resolve();
    }).catch(reject);
  });
}

function stopAudio(){
  audioPlaying = false;
  audioElements.forEach(a=>{ try{ a.pause(); a.currentTime=0;}catch(e){} });
  audioBtn.textContent = '🔊';
  status.textContent = 'Lecture arrêtée.';
}

function scrollToAyahIndex(i){
  // find which pageIndex contains this ayah and render that page
  const perSide = getAyahsPerSide();
  const pairIndex = Math.floor(i / (perSide*2));
  pageIndex = pairIndex;
  renderPages();
}

// initial setup
fillSurahSelect();
loadSurah(currentSurah);

// adjust on resize
window.addEventListener('resize', ()=> renderPages());

