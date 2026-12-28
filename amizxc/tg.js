import { TelegramClient, Api } from 'telegram';
import { StringSession } from 'telegram/sessions';
import { NewMessage } from 'telegram/events';

const client = new TelegramClient(new StringSession(localStorage.getItem('tgs') || ''),
  __API_ID__, __API_HASH__, { connectionRetries: 5, useWSS: true });
const COLORS = ['#d9467a', '#2f8f83', '#8a55d6', '#c47a10', '#3a63d8', '#119c7c'];
const chats = new Map();

const box = document.createElement('div');
box.style.cssText = 'position:fixed;inset:0;z-index:99;background:var(--bg,#000);color:var(--fg,#fff);display:flex;flex-direction:column;justify-content:center;gap:14px;padding:28px;text-align:center';
function screen(title, note) {
  box.innerHTML = '<h1>Amizxc</h1><b></b><p class="note"></p>';
  box.querySelector('b').textContent = title;
  box.querySelector('p').textContent = note || '';
  document.body.append(box);
}
function ask(title, type, note) {
  screen(title, note);
  const i = document.createElement('input');
  i.type = type;
  const b = document.createElement('button');
  b.className = 'btn';
  b.textContent = 'Далее';
  box.append(i, b);
  return new Promise(done => {
    b.onclick = () => { const v = i.value.trim(); if (v) { screen('Подождите…'); done(v); } };
    i.onkeydown = e => { if (e.key === 'Enter') b.onclick(); };
  });
}

const hm = d => new Date(d * 1000).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
function convert(m) {
  const text = m.message || (m.photo ? '📷 Фото' : m.voice ? '🎤 Голосовое' : m.video ? '🎬 Видео'
    : m.sticker ? '🙂 Стикер' : m.media ? '📎 Вложение' : 'Служебное сообщение');
  return M_(text, m.out ? 1 : 0, hm(m.date), 't', { read: true });
}
// Огонёк: сколько дней подряд писали оба собеседника
function streak(c, list) {
  const mine = new Set(), theirs = new Set();
  list.forEach(m => (m.out ? mine : theirs).add(new Date(m.date * 1000).toDateString()));
  const day = new Date();
  const both = () => mine.has(day.toDateString()) && theirs.has(day.toDateString());
  c.today = both();
  if (!c.today) day.setDate(day.getDate() - 1);
  let n = 0;
  while (both()) { n++; day.setDate(day.getDate() - 1); }
  c.s = n;
  c.best = Math.max(c.best, n);
}

async function loadChats() {
  const dialogs = await client.getDialogs({ limit: 40 });
  const list = dialogs.map((d, k) => {
    const id = d.id.toString();
    const user = d.isUser && !d.entity?.bot;
    const c = { id, tg: d.inputEntity, name: d.entity?.self ? 'Избранное' : d.name || 'Без имени',
      c: COLORS[k % COLORS.length], kind: user && !d.entity?.self ? 'friend' : 'tg',
      about: '', seen: user ? 'личный чат' : 'группа или канал', unread: d.unreadCount,
      pin: d.pinned, arch: d.archived, s: 0, best: 0, today: false,
      msgs: d.message ? [convert(d.message)] : [] };
    chats.set(id, c);
    return c;
  });
  S.chats = [...list, ...S.chats.filter(c => c.kind === 'ai')];
  render();
}

async function open(c) {
  const list = await client.getMessages(c.tg, { limit: 100 });
  c.msgs = [...list].reverse().map(convert);
  if (c.kind === 'friend') streak(c, list);
  if (view === 'chat' && cur === c.id) render();
  await client.markAsRead(c.tg);
}

const demoNav = nav;
nav = (v, id) => {
  demoNav(v, id);
  const c = v === 'chat' && byId(cur);
  if (c && c.tg) open(c).catch(e => toast('Не загрузилось: ' + e.message));
};

const demoSend = send;
send = (c, m, silent) => {
  if (!c.tg) return demoSend(c, m, silent);
  if (m.k !== 't' && m.k !== 's') return toast('Это пока не отправляется в Telegram');
  push(c, m);
  client.sendMessage(c.tg, { message: m.v }).catch(e => toast('Не отправлено: ' + e.message));
};

(async () => {
  screen('Подключаюсь…');
  await client.start({
    phoneNumber: () => ask('Номер телефона', 'tel', 'В формате +31…'),
    phoneCode: () => ask('Код из Telegram', 'number', 'Код придёт в официальное приложение'),
    password: () => ask('Облачный пароль', 'password'),
    onError: e => { alert(e.errorMessage || e.message); },
  });
  localStorage.setItem('tgs', client.session.save());
  await loadChats();
  box.remove();
  client.addEventHandler(e => {
    const m = e.message;
    const c = chats.get(m.chatId?.toString());
    if (c && !m.out) push(c, convert(m));
    if (view === 'list') render();
  }, new NewMessage({}));
})().catch(e => screen('Ошибка', e.message));
