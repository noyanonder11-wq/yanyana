import { createHash, createHmac, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { tables, type Db, type Op, type Row, type TableName } from './schema.ts';
import { AGES, CATEGORIES, DIAGNOSES, EDUCATION, HONEYPOT_FIELD, passwordScore, PRIVILEGED_ROLES, ROLES, SCALE, USERNAME_PATTERN } from '../src/data/options.ts';
import type { AppState, Question, SurveyResults } from '../src/types.ts';

type Env = Record<string, string | undefined>;
type Input = Record<string, unknown>;
export interface ApiRequest { method: string; path: string; headers: Record<string, string | undefined>; body: string; secure: boolean; }

class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

const YES = 'evet', NO = 'hayır', PENDING = 'bekliyor', APPROVED = 'onaylandı', REJECTED = 'reddedildi';
const COOKIE = 'yanyana_session';
const SESSION_SECONDS = 14 * 86400;
const CACHE_MS = 10000;
const tableNames = Object.keys(tables) as TableName[];
const readAll: Op[] = tableNames.map(table => ({ op: 'read', table }));
const yesNo = (value: boolean) => value ? YES : NO;
const isYes = (value?: string) => (value || '').trim().toLocaleLowerCase('tr') === YES;

/* ---------- Google Sheets ---------- */
let cache: { db: Db; at: number } | null = null;

class Store {
  private env: Env;
  private send: typeof fetch;
  constructor(env: Env, send: typeof fetch) { this.env = env; this.send = send; }

  private async run(ops: Op[]): Promise<unknown[]> {
    const url = this.env.SHEETS_WEBHOOK_URL || '', secret = this.env.SHEETS_WEBHOOK_SECRET || '';
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url) || secret.length < 32) throw new ApiError(503, 'Site şu anda kullanılamıyor. Lütfen daha sonra tekrar dene.');
    let payload: { success?: boolean; results?: unknown[]; error?: string } | null = null;
    try {
      const response = await this.send(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ secret, ops }), signal: AbortSignal.timeout(25000), redirect: 'follow' });
      payload = await response.json();
    } catch { throw new ApiError(502, 'Sunucuya ulaşılamadı. Lütfen tekrar dene.'); }
    if (payload?.error === 'duplicate') throw new ApiError(409, 'Bu ad zaten kullanımda.');
    if (payload?.success !== true || !Array.isArray(payload.results)) throw new ApiError(502, 'İşlem tamamlanamadı. Lütfen tekrar dene.');
    return payload.results;
  }

  // Yazma işlemlerinin ardından aynı çağrıda güncel veriyi okur.
  async commit(ops: Op[] = []): Promise<Db> {
    const results = await this.run([...ops, ...readAll]);
    const db = Object.fromEntries(tableNames.map((table, i) => [table, results[ops.length + i]])) as Db;
    cache = { db, at: Date.now() };
    return db;
  }
}

/* ---------- Kimlik ---------- */
const scryptAsync = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>;
const DUMMY_HASH = `${'0'.repeat(32)}:${'0'.repeat(64)}`;

async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await scryptAsync(password, salt, 32)).toString('hex')}`;
}
async function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(':');
  return safeEqual(await scryptAsync(password, Buffer.from(salt, 'hex'), 32), Buffer.from(hash || '', 'hex'));
}
const safeEqual = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);
const derive = (env: Env, purpose: string, value: string) => createHmac('sha256', env.SHEETS_WEBHOOK_SECRET || '').update(`${purpose}\n${value}`).digest('hex');

type Session = { u: string; v: string; e: number };
const closed = () => new ApiError(401, 'Oturumun kapalı. Lütfen giriş yap.');

function createSession(env: Env, user: Row) {
  const session: Session = { u: user.id, v: user.session_version, e: Date.now() + SESSION_SECONDS * 1000 };
  const body = Buffer.from(JSON.stringify(session)).toString('base64url');
  return `${body}.${derive(env, 'session', body)}`;
}
function readSession(env: Env, cookieHeader?: string): Session {
  if ((env.SHEETS_WEBHOOK_SECRET || '').length < 32) throw closed();
  const token = (cookieHeader || '').split(/;\s*/).find(part => part.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1) || '';
  const [body, signature = ''] = token.split('.');
  if (!safeEqual(Buffer.from(signature), Buffer.from(derive(env, 'session', body)))) throw closed();
  const session: Session = JSON.parse(Buffer.from(body, 'base64url').toString());
  if (session.e < Date.now()) throw closed();
  return session;
}
function sessionUser(db: Db, session: Session) {
  const user = db.users.find(row => row.id === session.u);
  if (!user || user.session_version !== session.v) throw closed();
  return user;
}

const hashRecovery = (code: string) => createHash('sha256').update(code.toUpperCase().replace(/[^0-9A-F]/g, '')).digest('hex');
function newRecovery() {
  const code = randomBytes(10).toString('hex').toUpperCase().match(/.{4}/g)!.join('-');
  return { code, hash: hashRecovery(code) };
}

/* ---------- Doğrulama ---------- */
function text(input: Input, key: string, label: string, max: number, min = 0) {
  const value = input[key] ?? '';
  if (typeof value !== 'string' || value.includes('\u0000')) throw new ApiError(400, `${label} geçersiz.`);
  const clean = value.trim();
  if (clean.length < min) throw new ApiError(400, min > 1 ? `${label} en az ${min} karakter olmalı.` : `${label} gerekli.`);
  if (clean.length > max) throw new ApiError(400, `${label} en fazla ${max} karakter olabilir.`);
  return clean;
}
function choice(input: Input, key: string, label: string, options: string[]) {
  const value = input[key];
  if (typeof value !== 'string' || !options.includes(value)) throw new ApiError(400, `${label} geçersiz.`);
  return value;
}
function newId(input: Input) {
  if (typeof input.id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(input.id)) throw new ApiError(400, 'Geçersiz istek.');
  return input.id;
}
function newPassword(input: Input) {
  const password = input.password;
  if (typeof password !== 'string' || password.length < 8 || password.length > 200 || passwordScore(password) < 3) throw new ApiError(400, 'Şifre en az 8 karakter olmalı; büyük/küçük harf ve rakam içermeli.');
  return password;
}
function find(rows: Row[], id: unknown, label: string) {
  const row = rows.find(item => item.id === id);
  if (!row) throw new ApiError(404, `${label} bulunamadı.`);
  return row;
}
function parseQuestions(input: Input): Question[] {
  if (!Array.isArray(input.questions) || !input.questions.length || input.questions.length > 10) throw new ApiError(400, '1 ile 10 arasında soru ekle.');
  return input.questions.map((item: Input) => {
    const question = item && typeof item === 'object' ? item : {};
    const kind = choice(question, 'kind', 'Soru türü', ['scale', 'choice', 'text']) as Question['kind'];
    let options: string[] = [];
    if (kind === 'choice') {
      if (!Array.isArray(question.options) || question.options.some(o => typeof o !== 'string')) throw new ApiError(400, 'Seçenekler geçersiz.');
      options = [...new Set((question.options as string[]).map(o => o.trim().slice(0, 100)).filter(Boolean))];
      if (options.length < 2 || options.length > 12) throw new ApiError(400, 'Çoktan seçmeli sorularda 2–12 farklı seçenek gerekli.');
    }
    return { text: text(question, 'text', 'Soru metni', 200, 1), kind, options };
  });
}

/* ---------- Durum ---------- */
const responseId = (env: Env, uid: string, surveyId: string) => derive(env, 'response', `${uid}:${surveyId}`).slice(0, 32);
const approvedRole = (profile?: Row) => !!profile && PRIVILEGED_ROLES.includes(profile.role) && profile.approval === APPROVED;
const isOfficial = (user: Row, profile?: Row) => isYes(user.admin) || approvedRole(profile);
const time = (value: string) => Date.parse(value) || 0;
const newest = (rows: Row[], limit: number) => [...rows].sort((a, b) => time(b.created_at) - time(a.created_at)).slice(0, limit);

function countBy(rows: Row[], key: string) {
  const counts = new Map<string, number>();
  rows.forEach(row => counts.set(row[key], (counts.get(row[key]) || 0) + 1));
  return counts;
}

function buildState(env: Env, db: Db, user: Row): AppState {
  const nicks = new Map(db.profiles.map(row => [row.id, row.nick]));
  const author = (uid: string) => nicks.get(uid) || 'Silinmiş kullanıcı';
  const likes = countBy(db.likes, 'post_id'), comments = countBy(db.comments, 'post_id'), responses = countBy(db.responses, 'survey_id');
  const liked = new Set(db.likes.filter(row => row.uid === user.id).map(row => row.post_id));
  const responseIds = new Set(db.responses.map(row => row.id));
  const admin = isYes(user.admin);
  const profile = db.profiles.find(row => row.id === user.id);
  const research = db.research.find(row => row.id === user.id);
  const shownRole = (row: Row) => PRIVILEGED_ROLES.includes(row.role) && !approvedRole(row) ? `${row.role} (onaylanmadı)` : row.role;
  return {
    me: { id: user.id, username: user.username, admin, official: isOfficial(user, profile) },
    profile: profile ? {
      nick: profile.nick, role: profile.role, approved: approvedRole(profile), rejected: profile.approval === REJECTED,
      city: profile.city, bio: profile.bio, interests: profile.interests, searchable: isYes(profile.searchable),
      age: research?.age || '', diagnosis: research?.diagnosis || '', education: research?.education || '', name: research?.name || '',
      consentPosts: isYes(research?.consent_posts), consentSurvey: isYes(research?.consent_survey), consentContact: isYes(research?.consent_contact),
    } : null,
    accounts: db.profiles.filter(row => isYes(row.searchable)).map(row => ({ id: row.id, nick: row.nick, role: shownRole(row), city: row.city, bio: row.bio, interests: row.interests })),
    posts: newest(db.posts, 300).map(row => ({ id: row.id, authorId: row.uid, author: author(row.uid), title: row.title, body: row.body, category: row.category, ts: time(row.created_at), likes: likes.get(row.id) || 0, comments: comments.get(row.id) || 0, liked: liked.has(row.id), canDelete: admin || row.uid === user.id })),
    comments: newest(db.comments, 800).reverse().map(row => ({ id: row.id, postId: row.post_id, author: author(row.uid), text: row.text, ts: time(row.created_at), canDelete: admin || row.uid === user.id })),
    surveys: newest(db.surveys, 100).map(row => ({ id: row.id, title: row.title, description: row.description, questions: JSON.parse(row.questions), official: isYes(row.official), author: author(row.uid), ts: time(row.created_at), responses: responses.get(row.id) || 0, answered: responseIds.has(responseId(env, user.id, row.id)), canDelete: admin || row.uid === user.id })),
    studies: newest(db.studies, 100).map(row => ({ id: row.id, title: row.title, university: row.university, summary: row.summary, unit: row.unit, labels: JSON.parse(row.labels), values: JSON.parse(row.values) })),
    members: db.profiles.length,
    contributions: db.posts.filter(row => isYes(row.research_consent)).length,
    pending: admin ? db.profiles.filter(row => PRIVILEGED_ROLES.includes(row.role) && row.approval === PENDING).map(row => ({ id: row.id, nick: row.nick, role: row.role })) : [],
  };
}

/* ---------- Yazma işlemleri ---------- */
interface Context { env: Env; db: Db; user: Row; profile?: Row; admin: boolean; input: Input; }
const now = () => new Date().toISOString();

function requireProfile(ctx: Context) {
  if (!ctx.profile) throw new ApiError(403, 'Önce profilini oluştur.');
}
function requireAdmin(ctx: Context) {
  if (!ctx.admin) throw new ApiError(403, 'Bu işlem için yetkin yok.');
}
function requireOwner(ctx: Context, row: Row) {
  if (row.uid !== ctx.user.id) requireAdmin(ctx);
}
const researchConsent = (ctx: Context) => yesNo(isYes(ctx.db.research.find(row => row.id === ctx.user.id)?.consent_posts));

const actions: Record<string, (ctx: Context) => Op[]> = {
  profile({ input, user, profile }): Op[] {
    const nick = text(input, 'nick', 'Takma ad', 24, 3), role = choice(input, 'role', 'Rol', ROLES);
    const age = choice(input, 'age', 'Yaş aralığı', AGES), diagnosis = choice(input, 'diagnosis', 'Tanı durumu', DIAGNOSES), education = choice(input, 'education', 'Eğitim durumu', EDUCATION);
    const city = text(input, 'city', 'Şehir', 40), name = text(input, 'name', 'Gerçek ad', 60);
    const posts = input.consentPosts === true, survey = input.consentSurvey === true, contact = input.consentContact === true;
    const approval = !PRIVILEGED_ROLES.includes(role) ? '' : profile?.role === role && profile.approval === APPROVED ? APPROVED : PENDING;
    return [
      { op: 'upsert', table: 'profiles', unique: 'nick_key', row: { id: user.id, nick, nick_key: nick.toLocaleLowerCase('tr'), role, approval, city, bio: text(input, 'bio', 'Hakkımda', 300), interests: text(input, 'interests', 'İlgi alanları', 100), searchable: yesNo(input.searchable === true), created_at: profile?.created_at || now() } },
      // İzin verilmeyen bilgi tabloya yazılmaz; geri alınan izin kaydı temizler.
      { op: 'upsert', table: 'research', row: { id: user.id, consent_posts: yesNo(posts), consent_survey: yesNo(survey), consent_contact: yesNo(contact), nick: contact ? nick : '', name: contact ? name : '', age: survey ? age : '', diagnosis: survey ? diagnosis : '', education: survey ? education : '', city: survey ? city : '', updated_at: now() } },
      { op: 'update', table: 'posts', where: { uid: user.id }, set: { research_consent: yesNo(posts) } },
      { op: 'update', table: 'comments', where: { uid: user.id }, set: { research_consent: yesNo(posts) } },
    ];
  },
  post(ctx): Op[] {
    requireProfile(ctx);
    return [{ op: 'insert', table: 'posts', row: { id: newId(ctx.input), uid: ctx.user.id, title: text(ctx.input, 'title', 'Başlık', 120, 1), body: text(ctx.input, 'body', 'Metin', 5000, 1), category: choice(ctx.input, 'category', 'Kategori', CATEGORIES), research_consent: researchConsent(ctx), created_at: now() } }];
  },
  comment(ctx): Op[] {
    requireProfile(ctx);
    const post = find(ctx.db.posts, ctx.input.postId, 'Gönderi');
    return [{ op: 'insert', table: 'comments', row: { id: newId(ctx.input), post_id: post.id, uid: ctx.user.id, text: text(ctx.input, 'text', 'Yorum', 1500, 1), research_consent: researchConsent(ctx), created_at: now() } }];
  },
  like(ctx): Op[] {
    requireProfile(ctx);
    const post = find(ctx.db.posts, ctx.input.postId, 'Gönderi');
    const id = `${post.id}_${ctx.user.id}`;
    return ctx.input.on === true
      ? [{ op: 'insert', table: 'likes', row: { id, post_id: post.id, uid: ctx.user.id } }]
      : [{ op: 'delete', table: 'likes', where: { id } }];
  },
  survey(ctx): Op[] {
    requireProfile(ctx);
    return [{ op: 'insert', table: 'surveys', row: { id: newId(ctx.input), uid: ctx.user.id, title: text(ctx.input, 'title', 'Anket başlığı', 120, 1), description: text(ctx.input, 'description', 'Açıklama', 200), questions: JSON.stringify(parseQuestions(ctx.input)), official: yesNo(isOfficial(ctx.user, ctx.profile)), created_at: now() } }];
  },
  response(ctx): Op[] {
    requireProfile(ctx);
    const survey = find(ctx.db.surveys, ctx.input.surveyId, 'Anket');
    const questions: Question[] = JSON.parse(survey.questions);
    const given = ctx.input.answers;
    if (!Array.isArray(given) || given.length !== questions.length) throw new ApiError(400, 'Yanıtlar geçersiz.');
    const answers = questions.map((question, i) => {
      const value = text({ value: given[i] }, 'value', `${i + 1}. yanıt`, 1000);
      if (value && question.kind !== 'text' && !(question.kind === 'scale' ? SCALE : question.options).includes(value)) throw new ApiError(400, `${i + 1}. yanıt geçersiz.`);
      return value;
    });
    if (!answers.some(Boolean)) throw new ApiError(400, 'En az bir soruyu yanıtla.');
    // Yanıtlar anonim: kullanıcı kimliği ve saat kaydedilmez.
    return [{ op: 'insert', table: 'responses', row: { id: responseId(ctx.env, ctx.user.id, survey.id), survey_id: survey.id, answers: JSON.stringify(answers), created_on: now().slice(0, 10) } }];
  },
  study(ctx): Op[] {
    requireAdmin(ctx);
    const { labels, values } = ctx.input;
    if (!Array.isArray(labels) || !Array.isArray(values) || labels.length !== values.length || labels.length < 2 || labels.length > 30 || labels.some(l => typeof l !== 'string' || l.length > 100) || values.some(v => typeof v !== 'number' || !Number.isFinite(v) || v < 0)) throw new ApiError(400, '2–30 geçerli veri satırı gerekli (değerler negatif olamaz).');
    return [{ op: 'insert', table: 'studies', row: { id: newId(ctx.input), title: text(ctx.input, 'title', 'Başlık', 150, 1), university: text(ctx.input, 'university', 'Kurum', 150), summary: text(ctx.input, 'summary', 'Özet', 3000), unit: text(ctx.input, 'unit', 'Birim', 20), labels: JSON.stringify(labels), values: JSON.stringify(values), created_at: now() } }];
  },
  approve(ctx): Op[] {
    requireAdmin(ctx);
    const profile = find(ctx.db.profiles, ctx.input.id, 'Hesap');
    return [{ op: 'update', table: 'profiles', where: { id: profile.id, role: text(ctx.input, 'role', 'Rol', 50, 1), approval: PENDING }, set: { approval: ctx.input.ok === true ? APPROVED : REJECTED } }];
  },
  'delete-post'(ctx): Op[] {
    const post = find(ctx.db.posts, ctx.input.id, 'Gönderi');
    requireOwner(ctx, post);
    return [{ op: 'delete', table: 'posts', where: { id: post.id } }, { op: 'delete', table: 'comments', where: { post_id: post.id } }, { op: 'delete', table: 'likes', where: { post_id: post.id } }];
  },
  'delete-comment'(ctx): Op[] {
    const comment = find(ctx.db.comments, ctx.input.id, 'Yorum');
    requireOwner(ctx, comment);
    return [{ op: 'delete', table: 'comments', where: { id: comment.id } }];
  },
  'delete-survey'(ctx): Op[] {
    const survey = find(ctx.db.surveys, ctx.input.id, 'Anket');
    requireOwner(ctx, survey);
    return [{ op: 'delete', table: 'surveys', where: { id: survey.id } }, { op: 'delete', table: 'responses', where: { survey_id: survey.id } }];
  },
  'delete-study'(ctx): Op[] {
    requireAdmin(ctx);
    return [{ op: 'delete', table: 'studies', where: { id: find(ctx.db.studies, ctx.input.id, 'Araştırma').id } }];
  },
};

/* ---------- Giriş / kayıt ---------- */
function credentials(input: Input) {
  const username = typeof input.username === 'string' ? input.username.trim() : '';
  return USERNAME_PATTERN.test(username) ? { username, key: username.toLowerCase() } : null;
}
async function register(env: Env, store: Store, input: Input) {
  const name = credentials(input);
  if (!name) throw new ApiError(400, 'Kullanıcı adı 3–24 karakter; harf, rakam ve _ kullan.');
  const password = newPassword(input);
  if (input.accepted !== true) throw new ApiError(400, 'Devam etmek için koşulları kabul etmelisin.');
  if (input[HONEYPOT_FIELD] || typeof input.elapsedMs !== 'number' || input.elapsedMs < 2000) throw new ApiError(400, 'Kayıt tamamlanamadı. Birkaç saniye bekleyip tekrar dene.');
  const recovery = newRecovery();
  const user: Row = { id: randomUUID(), username: name.username, username_key: name.key, password_hash: await hashPassword(password), recovery_hash: recovery.hash, session_version: '1', admin: '', created_at: now() };
  const db = await store.commit([{ op: 'insert', table: 'users', unique: 'username_key', row: user }]);
  return { user, recoveryCode: recovery.code, state: buildState(env, db, user) };
}
async function login(env: Env, store: Store, input: Input) {
  const name = credentials(input), password = typeof input.password === 'string' ? input.password.slice(0, 200) : '';
  const db = await store.commit();
  const user = db.users.find(row => row.username_key === name?.key);
  if (!await verifyPassword(password, user?.password_hash || DUMMY_HASH) || !user) throw new ApiError(401, 'Kullanıcı adı veya şifre hatalı.');
  return { user, state: buildState(env, db, user) };
}
async function reset(env: Env, store: Store, input: Input) {
  const name = credentials(input), password = newPassword(input);
  const hash = hashRecovery(typeof input.code === 'string' ? input.code.slice(0, 100) : '');
  const existing = (await store.commit()).users.find(row => row.username_key === name?.key);
  if (!existing || existing.recovery_hash !== hash) throw new ApiError(401, 'Kullanıcı adı veya kurtarma kodu hatalı.');
  const recovery = newRecovery();
  const set = { password_hash: await hashPassword(password), recovery_hash: recovery.hash, session_version: String(Number(existing.session_version) + 1) };
  // Koşuldaki kod, aynı kodun eşzamanlı iki kez kullanılmasını engeller.
  const db = await store.commit([{ op: 'update', table: 'users', where: { id: existing.id, recovery_hash: hash }, set }]);
  const user = db.users.find(row => row.id === existing.id);
  if (!user || user.recovery_hash !== recovery.hash) throw new ApiError(409, 'Bu kod az önce kullanıldı.');
  return { user, recoveryCode: recovery.code, state: buildState(env, db, user) };
}
const authActions: Record<string, (env: Env, store: Store, input: Input) => Promise<{ user: Row; recoveryCode?: string; state: AppState }>> = { register, login, reset };

/* ---------- Yönlendirme ---------- */
function checkOrigin(headers: ApiRequest['headers']) {
  if (headers['sec-fetch-site'] === 'cross-site') throw new ApiError(403, 'Siteler arası istek engellendi.');
  if (headers.origin && (!URL.canParse(headers.origin) || new URL(headers.origin).host !== headers.host)) throw new ApiError(403, 'Siteler arası istek engellendi.');
}
function parseBody(request: ApiRequest): Input {
  if ((request.headers['content-type'] || '').split(';')[0].trim().toLowerCase() !== 'application/json') throw new ApiError(415, 'JSON gerekli.');
  if (Buffer.byteLength(request.body, 'utf8') > 65536) throw new ApiError(413, 'İstek çok büyük.');
  let input: unknown;
  try { input = JSON.parse(request.body); } catch { throw new ApiError(400, 'Geçersiz JSON.'); }
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new ApiError(400, 'Geçersiz istek.');
  return input as Input;
}

export async function handleApi(request: ApiRequest, env: Env, send: typeof fetch = fetch) {
  const reply = (status: number, payload: unknown, cookie?: string) => ({
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...(cookie ? { 'Set-Cookie': cookie } : {}) } as Record<string, string>,
    body: JSON.stringify(payload),
  });
  const cookie = (value: string, age: number) => `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${request.secure ? '; Secure' : ''}`;
  try {
    const store = new Store(env, send);
    const url = new URL(request.path, 'http://localhost');
    const route = url.pathname.match(/^\/api\/(auth|data)\/([a-z-]+)$/);
    if (!route) throw new ApiError(404, 'Bulunamadı.');
    const [, group, name] = route;

    if (request.method === 'GET' && group === 'data') {
      const session = readSession(env, request.headers.cookie);
      const fresh = name !== 'state' || url.searchParams.has('fresh');
      const db = !fresh && cache && Date.now() - cache.at < CACHE_MS ? cache.db : await store.commit();
      const user = sessionUser(db, session);
      if (name === 'state') return reply(200, { state: buildState(env, db, user) });
      if (name !== 'results') throw new ApiError(404, 'Bulunamadı.');
      if (!isOfficial(user, db.profiles.find(row => row.id === user.id))) throw new ApiError(403, 'Sonuçları yalnızca onaylı hesaplar görebilir.');
      const survey = find(db.surveys, url.searchParams.get('id'), 'Anket');
      const results: SurveyResults = { answers: db.responses.filter(row => row.survey_id === survey.id).map(row => JSON.parse(row.answers)) };
      return reply(200, results);
    }

    if (request.method !== 'POST') throw new ApiError(405, 'Desteklenmeyen istek.');
    checkOrigin(request.headers);
    const input = parseBody(request);

    if (group === 'auth') {
      if (name === 'logout') return reply(200, {}, cookie('', 0));
      if (!Object.hasOwn(authActions, name)) throw new ApiError(404, 'Bulunamadı.');
      const { user, recoveryCode, state } = await authActions[name](env, store, input);
      return reply(200, { state, recoveryCode }, cookie(createSession(env, user), SESSION_SECONDS));
    }

    if (!Object.hasOwn(actions, name)) throw new ApiError(404, 'Bulunamadı.');
    const session = readSession(env, request.headers.cookie);
    const db = await store.commit();
    const user = sessionUser(db, session);
    const ops = actions[name]({ env, db, user, profile: db.profiles.find(row => row.id === user.id), admin: isYes(user.admin), input });
    return reply(200, { state: buildState(env, await store.commit(ops), user) });
  } catch (error) {
    if (error instanceof ApiError) return reply(error.status, { error: error.message });
    console.error(error);
    return reply(500, { error: 'Beklenmeyen bir hata oluştu.' });
  }
}
