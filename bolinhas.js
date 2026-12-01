// Bolinhas: cada uma tem seu ritmo... até que se encontram
const tela = document.querySelector("canvas");
const ctx = tela.getContext("2d");
const W = 1080, H = 800, C = { x: 540, y: 470 };
const camadas = [];
let agora = 0, inicio = null, espelho = 0, pronto = false;

// o relógio: "agora" = segundos desde que a página abriu
function frame(ms) {
  inicio ??= ms;
  agora = (ms - inicio) / 1000;
  ctx.fillStyle = "#07060f"; ctx.fillRect(0, 0, W, H);
  camadas.forEach(c => c());
  if (espelho > 0) {           // o reflexo embaixo do chão
    ctx.save(); ctx.globalAlpha = espelho;
    ctx.translate(0, 2 * C.y); ctx.scale(1, -1);
    camadas.forEach(c => c());
    ctx.restore();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// vai de 0 a 1, suave: começa no segundo "de", dura "dur"
function cresce(de, dur) {
  const k = Math.min(1, Math.max(0, (agora - de) / dur));
  return k * k * (3 - 2 * k);
}

// 1. o chão
camadas.push(() => {
  const p = cresce(1.2, 1.2), meio = 490 * p;
  ctx.strokeStyle = "rgba(255, 255, 255, .35)";
  ctx.lineWidth = 2; ctx.beginPath();
  ctx.moveTo(C.x - meio, C.y); ctx.lineTo(C.x + meio, C.y);
  ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.beginPath();   // o centro
  ctx.arc(C.x, C.y, 7 * p, 0, 7); ctx.fill();
});

// 2. um arco para cada bolinha
const N = 15;
const bolinhas = Array.from({ length: N }, (_, i) => ({
  i, raio: 95 + i * 23, cor: (190 + i * 12) % 360 }));
camadas.push(() => bolinhas.forEach(b => {
  const p = cresce(2.3 + b.i * 0.12, 0.6);   // um a um
  const luz = 0.15 + 0.7 * (b.luz ?? 0);
  ctx.strokeStyle = `hsla(${b.cor}, 90%, 65%, ${luz})`;
  ctx.lineWidth = 2; ctx.beginPath();
  ctx.arc(C.x, C.y, b.raio, Math.PI, Math.PI * (1 + p));
  ctx.stroke();
}));

// 3. as bolinhas (por enquanto, paradas no chão)
let angulo = b => 0;         // 0: esquerda, π: direita
function onde(b) {
  const a = angulo(b);
  return [C.x - Math.cos(a) * b.raio,
          C.y - Math.sin(a) * b.raio];
}
camadas.push(() => bolinhas.forEach(b => {
  const p = cresce(3.8 + b.i * 0.15, 0.4), [x, y] = onde(b);
  const cor = `hsl(${b.cor}, 100%, 72%)`;
  ctx.shadowColor = `hsl(${b.cor}, 100%, 60%)`;
  ctx.shadowBlur = 25; ctx.lineWidth = 4;
  ctx.strokeStyle = ctx.fillStyle = cor;
  ctx.beginPath(); ctx.arc(x, y, 13 * p, 0, 7);
  ctx.stroke(); ctx.beginPath();
  ctx.arc(x, y, 5 * p, 0, 7); ctx.fill();
  ctx.shadowBlur = 0;
}));

// 4. o som: cada bolinha tem a sua nota
const som = new AudioContext();  // o navegador só deixa
addEventListener("click", () => som.resume()); // tocar
const escala = [0, 2, 4, 7, 9];  // depois de um clique
bolinhas.forEach(b => {           // escala pentatônica
  const oitava = Math.floor(b.i / 5);
  const passo = escala[b.i % 5] + 12 * oitava;
  b.nota = 220 * 2 ** (passo / 12);   // em Hz
});
function tocar(f) {
  const o = som.createOscillator(), g = som.createGain();
  const t = som.currentTime;
  o.frequency.value = f;
  o.connect(g).connect(som.destination);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.15, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
  o.start(t); o.stop(t + 1.5);
}

// 5. o movimento: cada uma dá um número de voltas
const partida = 7.2, ciclo = 30;  // em 30s, se alinham
bolinhas.forEach(b => {
  b.voltas = 6 + b.i;             // 6, 7, 8 ... 20 voltas
  b.tocadas = 0;
});
const meias = b =>      // meias voltas: cada uma acaba
  // com a bolinha tocando o chão
  Math.max(0, agora - partida) * b.voltas / ciclo * 2;
angulo = b => {
  const m = meias(b) % 2;    // ida (0 a 1) e volta (1 a 2)
  return Math.PI * (m < 1 ? m : 2 - m);
};
camadas.push(() => bolinhas.forEach(b => {
  const k = Math.floor(meias(b));   // tocou o chão?
  if (k > b.tocadas) { b.tocadas = k; tocar(b.nota); }
}));

// 6. cada toque acende o arco e faz uma onda
function desdeToque(b) {   // segundos desde o último toque
  const m = meias(b);
  return m < 1 ? Infinity : (m % 1) * ciclo / b.voltas / 2;
}
camadas.push(() => bolinhas.forEach(b => {
  const s = desdeToque(b), liga = cresce(8.4, 0.5);
  b.luz = liga * Math.exp(-s / 0.35);  // acende e apaga
  if (s > 0.8) return;
  const lado = Math.floor(meias(b)) % 2 ? 1 : -1;
  const a = liga * (1 - s / 0.8);
  ctx.strokeStyle = `hsla(${b.cor}, 100%, 70%, ${a})`;
  ctx.lineWidth = 2; ctx.beginPath();       // a onda
  ctx.ellipse(C.x + lado * b.raio, C.y, 10 + 70 * s,
    4 + 12 * s, 0, 0, 7);
  ctx.stroke();
}));

// 7. os raios, do centro até cada bolinha
camadas.unshift(() => bolinhas.forEach(b => {
  const p = cresce(9.3 + b.i * 0.08, 0.5), [x, y] = onde(b);
  ctx.strokeStyle = `hsla(${b.cor}, 90%, 65%, ${0.5 * p})`;
  ctx.lineWidth = 2; ctx.beginPath();
  ctx.moveTo(C.x, C.y); ctx.lineTo(x, y); ctx.stroke();
}));

// 8. o reflexo
camadas.push(() => espelho = 0.28 * cresce(9.6, 2));

// 9. o encontro: todas juntas de novo
const encontro = partida + ciclo;
camadas.push(() => {
  const s = agora - encontro;
  if (s < 0) return;
  const clarao = 0.3 * Math.exp(-s * 2);
  ctx.fillStyle = `rgba(255, 255, 255, ${clarao})`;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, s)})`;
  ctx.font = "bold 60px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("todas juntas de novo ✨", C.x, 110);
  if (s > 4) pronto = true;     // fim do vídeo
});
