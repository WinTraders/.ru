'use strict';
(() => {
const box = document.createElement('div');
box.style.cssText = 'position:fixed;inset:0;z-index:20;background:#000;overflow:auto;display:grid;place-items:center;padding:20px';
document.body.append(box);
if (!window.supabase) { box.textContent = 'Не удалось загрузить сервис входа. Обновите страницу.'; return }
const sb = window.supabase.createClient('https://vsedblttwortczjeknmw.supabase.co', 'sb_publishable_Jl0d20A3M2MrrL2ZzGWhsg_8k9qIn3P');
const back = location.origin + location.pathname;
let mode = 'in', user = null;
const titles = {in:'Вход', up:'Регистрация', forgot:'Восстановление пароля', new:'Новый пароль'};
const buttons = {in:'Войти', up:'Зарегистрироваться', forgot:'Отправить письмо', new:'Сохранить пароль'};

function show(m, msg = '') {
  mode = m;
  box.style.display = 'grid';
  box.innerHTML = `<form class="card" style="width:min(400px,100%)">
  <h2>NEXORA PAY · ${titles[m]}</h2><p>Тестовый кабинет. Деньги не принимаются.</p><br>
  ${m === 'up' ? '<label>Имя<input name="name" maxlength="60" required autocomplete="name"></label>' : ''}
  ${m !== 'new' ? '<label>Email<input name="email" type="email" required autocomplete="email"></label>' : ''}
  ${m !== 'forgot' ? `<label>Пароль (от 8 символов)<input name="password" type="password" minlength="8" required autocomplete="${m === 'in' ? 'current-password' : 'new-password'}"></label>` : ''}
  ${m === 'up' ? '<label class="check"><input type="checkbox" required><span>Согласен на хранение моего имени и email в Supabase для работы аккаунта. Аккаунт можно удалить в настройках.</span></label>' : ''}
  <p id="authMsg" role="status"></p><button class="btn">${buttons[m]}</button>
  <p><br>${m === 'in' ? '<button type="button" data-m="up">Создать аккаунт</button> <button type="button" data-m="forgot">Забыли пароль?</button>' : m !== 'new' ? '<button type="button" data-m="in">Ко входу</button>' : ''}</p></form>`;
  box.querySelector('#authMsg').textContent = msg;
}
box.addEventListener('click', e => { if (e.target.dataset.m) show(e.target.dataset.m); });
box.addEventListener('submit', async e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  const btn = e.target.querySelector('.btn');
  const out = e.target.querySelector('#authMsg');
  btn.disabled = true;
  out.textContent = 'Подождите…';
  let res;
  if (mode === 'in') res = await sb.auth.signInWithPassword({email:f.email, password:f.password});
  if (mode === 'up') res = await sb.auth.signUp({email:f.email, password:f.password, options:{data:{name:f.name.trim()}, emailRedirectTo:back}});
  if (mode === 'forgot') res = await sb.auth.resetPasswordForEmail(f.email, {redirectTo:back});
  if (mode === 'new') res = await sb.auth.updateUser({password:f.password});
  btn.disabled = false;
  if (res.error) { out.textContent = 'Не получилось: ' + res.error.message; return }
  if (mode === 'up' && !res.data.session) show('in', 'Проверьте почту и подтвердите регистрацию по ссылке из письма.');
  else if (mode === 'forgot') out.textContent = 'Если такой аккаунт есть, письмо придёт на почту.';
  else if (mode === 'new') { box.style.display = 'none'; toast('Пароль изменён') }
  else out.textContent = '';
});

async function enter(u) {
  user = u;
  box.style.display = 'none';
  const {data} = await sb.from('profiles').select('name').eq('id', u.id).maybeSingle();
  db.set.name = data?.name || u.user_metadata.name || '';
  db.set.email = u.email;
  save();
  fillSettings();
}

const form = document.querySelector('#setForm');
form.elements.email.readOnly = true;
form.addEventListener('submit', async () => {
  if (!user) return;
  const {error} = await sb.from('profiles').update({name:form.elements.name.value.trim()}).eq('id', user.id);
  if (error) toast('Имя не сохранено на сервере');
});
const tools = document.createElement('div');
tools.className = 'card';
tools.innerHTML = '<h2>Аккаунт</h2><button type="button" id="logout">Выйти</button> <button type="button" id="remove">Удалить аккаунт</button>';
document.querySelector('#settings').append(tools);
async function leave() {
  await sb.auth.signOut({scope:'local'});
  localStorage.removeItem('nexora_demo_v1');
  location.reload();
}
tools.querySelector('#logout').onclick = leave;
tools.querySelector('#remove').onclick = e => {
  const b = e.target;
  if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Нажмите ещё раз для удаления'; return }
  sb.rpc('delete_me').then(({error}) => error ? toast('Не удалось удалить аккаунт') : leave());
};

show('in');
sb.auth.onAuthStateChange((event, session) => setTimeout(() => {
  if (event === 'PASSWORD_RECOVERY') show('new');
  else if (session && mode !== 'new' && !user) enter(session.user);
}));
})();
