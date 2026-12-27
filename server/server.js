import dotenv from 'dotenv';
dotenv.config({ path: new URL('./.env', import.meta.url).pathname });
import express from 'express';
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const app = express();
app.use(express.json({ limit: '2mb' }));

const {
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_SECRET_KEY,
  SUPABASE_JWT_SECRET,
  AUTH_API_PORT = '8901',
  ALLOWED_ORIGIN = 'http://localhost:5173',
  BOOTSTRAP_SECRET
} = process.env;

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Bootstrap-Secret, X-File-Name, X-File-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

const SUPABASE_ADMIN_KEY = SUPABASE_SERVICE_ROLE_KEY || SUPABASE_SECRET_KEY;
const configReady = Boolean(SUPABASE_URL && SUPABASE_ADMIN_KEY && SUPABASE_JWT_SECRET);
const db = configReady
  ? createClient(SUPABASE_URL, SUPABASE_ADMIN_KEY, {
      auth: { persistSession: false, autoRefreshToken: false }
    })
  : null;

const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
function signToken(profile) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64({ alg: 'HS256', typ: 'JWT' });
  const payload = b64({
    iss: 'supabase',
    aud: 'authenticated',
    role: 'authenticated',
    sub: profile.id,
    app_role: profile.role,
    iat: now,
    exp: now + 8 * 60 * 60
  });
  const input = `${header}.${payload}`;
  const signature = crypto.createHmac('sha256', SUPABASE_JWT_SECRET).update(input).digest('base64url');
  return `${input}.${signature}`;
}

function verifyToken(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const [headerPart, payloadPart, signaturePart] = parts;

    const header = JSON.parse(
      Buffer.from(headerPart, 'base64url').toString()
    );

    if (header.alg !== 'HS256' || header.typ !== 'JWT') {
      return null;
    }

    const input = `${headerPart}.${payloadPart}`;

    const expected = crypto
      .createHmac('sha256', SUPABASE_JWT_SECRET)
      .update(input)
      .digest();

    const actual = Buffer.from(signaturePart, 'base64url');

    if (
      actual.length !== expected.length ||
      !crypto.timingSafeEqual(actual, expected)
    ) {
      return null;
    }

    const claims = JSON.parse(
      Buffer.from(payloadPart, 'base64url').toString()
    );

    const now = Math.floor(Date.now() / 1000);

    if (
      claims.iss !== 'supabase' ||
      claims.aud !== 'authenticated' ||
      !claims.sub ||
      !Number.isFinite(claims.exp) ||
      claims.exp <= now ||
      !Number.isFinite(claims.iat) ||
      claims.iat > now + 60
    ) {
      return null;
    }

    return claims;
  } catch {
    return null;
  }
}

function requireReady(res) {
  if (configReady) return true;
  res.status(503).json({
    error: 'خادم تسجيل الدخول غير مكتمل الإعداد. راجع server/.env ثم أعد تشغيل الخادم.'
  });
  return false;
}
async function profileForToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const claims = verifyToken(header.slice(7));
  if (!claims?.sub || !claims.exp || claims.exp < Date.now() / 1000) return null;
  const { data, error } = await db.from('profiles')
    .select('id,username,role,is_active,school_id,directorate_id,supervisor_id')
    .eq('id', claims.sub)
    .maybeSingle();
  if (error || !data || data.is_active === false) return null;
  return data;
}
function profileFromRpcResult(result) {
  if (Array.isArray(result)) {
    return result.find(row => row && typeof row === 'object' && row.id && row.username) || null;
  }
  if (result && typeof result === 'object' && result.id && result.username) return result;
  return null;
}

function rpcPasswordMatches(result, rpcName) {
  if (result === true) return true;
  if (Array.isArray(result) && result.length > 0) {
    const first = result[0];
    if (first === true) return true;
    if (first && typeof first === 'object') {
      return first[rpcName] === true || first.is_valid === true || first.valid === true;
    }
  }
  if (result && typeof result === 'object') {
    return result[rpcName] === true || result.is_valid === true || result.valid === true;
  }
  return false;
}

async function loadActiveProfile(username, rpcProfile = null, allowedRole = null) {
  let query = db.from('profiles').select('id,username,full_name,role,is_active');
  if (rpcProfile?.id) query = query.eq('id', rpcProfile.id);
  else query = query.ilike('username', username);

  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  if (!data || data.is_active === false) {
    if (data?.is_active === false) throw new Error('هذا الحساب غير نشط. يرجى مراجعة الإدارة.');
    return null;
  }
  if (allowedRole && data.role !== allowedRole) return null;
  return data;
}

async function verifyExamStylePassword(username, password) {
  // The SQL RPCs may return a boolean OR the matching profile row.
  // Accept both documented return shapes without changing any stored account data.
  const { data: supervisorValid, error: supervisorError } = await db.rpc('verify_supervisor_password', {
    p_username: username,
    p_password: password
  });

  if (supervisorError) {
    // A missing/non-applicable supervisor function should not hide a valid employee login.
    console.error('verify_supervisor_password RPC:', supervisorError.message);
  } else {
    const supervisorRow = profileFromRpcResult(supervisorValid);
    if (supervisorRow || rpcPasswordMatches(supervisorValid, 'verify_supervisor_password')) {
      const supervisor = await loadActiveProfile(username, supervisorRow, 'SUPER_ADMIN');
      if (supervisor) return supervisor;
    }
  }

  const { data: employeeValid, error: employeeError } = await db.rpc('verify_employee_password', {
    p_username: username,
    p_password: password
  });
  if (employeeError) {
    console.error('verify_employee_password RPC:', employeeError.message);
    throw new Error('تعذّر تسجيل الدخول حاليًا. يرجى المحاولة مرة أخرى، وإذا استمرت المشكلة تواصل مع الإدارة.');
  }

  const employeeRow = profileFromRpcResult(employeeValid);
  const employeePasswordMatches = Boolean(employeeRow) || rpcPasswordMatches(employeeValid, 'verify_employee_password');
  if (!employeePasswordMatches) return null;

  return await loadActiveProfile(username, employeeRow);
}

app.post('/api/login', async (req, res) => {
  if (!requireReady(res)) return;
  try {
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!username || !password) return res.status(400).json({ error: 'أدخل اسم المستخدم وكلمة المرور.' });

    const profile = await verifyExamStylePassword(username, password);
    if (!profile) return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' });

    return res.json({
      token: signToken(profile),
      expires_in: 28800,
      profile: { id: profile.id, username: profile.username, full_name: profile.full_name, role: profile.role }
    });
  } catch (error) {
    console.error('Login failed:', error);
    return res.status(500).json({ error: error.message || 'تعذر إتمام تسجيل الدخول.' });
  }
});

app.post('/api/change-password', async (req, res) => {
  if (!requireReady(res)) return;
  try {
    const profile = await profileForToken(req);
    if (!profile) return res.status(401).json({ error: 'انتهت الجلسة.' });
    const currentPassword = String(req.body?.currentPassword || '');
    const password = String(req.body?.password || '');
    if (!currentPassword) return res.status(400).json({ error: 'أدخل كلمة المرور الحالية.' });
    if (!/^[A-Za-z0-9!@#$%^&*()_+\-=\[\]{};':",.<>/?]{8,10}$/.test(password) || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
      return res.status(400).json({ error: 'كلمة المرور الجديدة يجب أن تكون من 8 إلى 10 أحرف وتحتوي على حرف صغير وحرف كبير ورقم ورمز.' });
    }
    const verified = await verifyExamStylePassword(profile.username, currentPassword);
    if (!verified || verified.id !== profile.id) return res.status(401).json({ error: 'كلمة المرور الحالية غير صحيحة.' });
    const { error } = await db.rpc('set_profile_password', { p_profile_id: profile.id, p_password: password });
    if (error) throw error;
    return res.json({ ok: true });
  } catch (error) {
    console.error('Change password failed:', error);
    return res.status(500).json({ error: 'تعذر تغيير كلمة المرور.' });
  }
});

app.post('/api/admin/initialize-password', async (req, res) => {
  if (!requireReady(res)) return;
  try {
    if (!BOOTSTRAP_SECRET || req.headers['x-bootstrap-secret'] !== BOOTSTRAP_SECRET) {
      return res.status(403).json({ error: 'غير مصرح.' });
    }
    const id = String(req.body?.profile_id || '');
    const password = String(req.body?.password || '');
    if (!id || password.length < 10) return res.status(400).json({ error: 'حدد معرّف الحساب وكلمة مرور لا تقل عن 10 أحرف.' });
    const { error } = await db.rpc('set_profile_password', { p_profile_id: id, p_password: password });
    if (error) throw error;
    return res.json({ ok: true });
  } catch (error) {
    console.error('Initialize password failed:', error);
    return res.status(500).json({ error: 'تعذر تهيئة كلمة المرور.' });
  }
});

app.post('/api/admin/set-password', async (req, res) => {
  if (!requireReady(res)) return;
  try {
    const actor = await profileForToken(req);
    if (!actor || !['SUPER_ADMIN', 'MINISTRY'].includes(actor.role)) return res.status(403).json({ error: 'غير مصرح.' });
    const id = String(req.body?.profile_id || '');
    const password = String(req.body?.password || '');
    if (!id || password.length < 10) return res.status(400).json({ error: 'حدد الحساب وكلمة مرور لا تقل عن 10 أحرف.' });
    const { error } = await db.rpc('set_profile_password', { p_profile_id: id, p_password: password });
    if (error) throw error;
    return res.json({ ok: true });
  } catch (error) {
    console.error('Set password failed:', error);
    return res.status(500).json({ error: 'تعذر حفظ كلمة المرور.' });
  }
});


const OFFICIAL_FORM_IDS = new Set([
  'meeting-principal',
  'meeting-teacher',
  'meeting-parents',
  'annual-plan',
  'guidance-meetings-followup',
  'career-guidance-followup',
  'group-session-details',
  'group-session-summary',
  'group-counseling-plan',
  'hot-case-record',
  'case-study',
  'consultations-monitor',
  'health-cases',
  'dropout-followup',
  'parliament-members',
  'parliament-team-training',
  'meeting-followup',
  'meeting-summary',
  'hot-cases-monitor',
  'hot-case-notice',
  'student-issues-monitor',
  'student-consultations',
  'repeated-absence',
  'absence-followup',
  'repeated-lateness',
  'lateness-followup',
  'dropout-monitor',
  'hot-cases-school',
  'hot-cases-directorate',
  'activities-monitor',
  'visits',
  'newsletters',
  'morning-radio',
  'seminars-workshops',
  'wall-magazine',
  'group-sessions-monitor',
  'guidance-meetings-monitor',
  'weekly-program-form',
  'plan',
  'semester-report',
  'career-guidance-monitor',
  'parliament-plan',
  'parliament-team-meetings',
  'parliament-achievements',
  'posters'
]);


async function canManageSchoolTeachers(profile, schoolId) {
  if (!profile || !schoolId) return false;

  const allowedRoles = ['PROGRAMMER', 'MINISTRY', 'DIRECTORATE', 'COUNSELOR'];
  if (!allowedRoles.includes(profile.role)) return false;

  const { data: school, error } = await db
    .from('schools')
    .select('id,directorate_id')
    .eq('id', schoolId)
    .maybeSingle();

  if (error || !school) return false;

  if (profile.role === 'PROGRAMMER' || profile.role === 'MINISTRY') {
    return true;
  }

  if (profile.role === 'DIRECTORATE') {
    return Boolean(
      profile.directorate_id &&
      school.directorate_id === profile.directorate_id
    );
  }

  return profile.role === 'COUNSELOR' &&
    profile.school_id === schoolId;
}

app.get('/api/school-teachers', async (req, res) => {
  if (!requireReady(res)) return;

  try {
    const profile = await profileForToken(req);
    if (!profile) return res.status(401).json({ error: 'انتهت الجلسة.' });

    const schoolId = String(req.query.school_id || '').trim();
    if (!schoolId) {
      return res.status(400).json({ error: 'معرّف المدرسة مطلوب.' });
    }

    if (!await canManageSchoolTeachers(profile, schoolId)) {
      return res.status(403).json({ error: 'غير مصرح بإدارة معلمي هذه المدرسة.' });
    }

    const { data, error } = await db
      .from('school_teachers')
      .select('id,school_id,full_name,specialization,created_at,updated_at')
      .eq('school_id', schoolId)
      .order('full_name', { ascending: true });

    if (error) throw error;
    return res.json({ teachers: data || [] });
  } catch (error) {
    console.error('School teachers read failed:', error);
    return res.status(500).json({ error: 'تعذر تحميل قائمة المعلمين.' });
  }
});

app.post('/api/school-teachers', async (req, res) => {
  if (!requireReady(res)) return;

  try {
    const profile = await profileForToken(req);
    if (!profile) return res.status(401).json({ error: 'انتهت الجلسة.' });

    const action = String(req.body?.action || '');
    const fullName = String(req.body?.full_name || '').trim();
    const specialization = String(req.body?.specialization || '').trim();

    if (!['create', 'update', 'delete'].includes(action)) {
      return res.status(400).json({ error: 'نوع العملية غير صالح.' });
    }

    if (action === 'create') {
      const schoolId = String(req.body?.school_id || '').trim();

      if (!schoolId) {
        return res.status(400).json({ error: 'معرّف المدرسة مطلوب.' });
      }

      if (!await canManageSchoolTeachers(profile, schoolId)) {
        return res.status(403).json({ error: 'غير مصرح بإدارة معلمي هذه المدرسة.' });
      }

      if (!fullName || !specialization || fullName.length > 150 || specialization.length > 150) {
        return res.status(400).json({ error: 'أدخل اسم المعلم والتخصص بشكل صحيح (150 حرفًا كحد أقصى).' });
      }

      const { data, error } = await db
        .from('school_teachers')
        .insert({ school_id: schoolId, full_name: fullName, specialization })
        .select('id,school_id,full_name,specialization,created_at,updated_at')
        .single();

      if (error?.code === '23505') {
        return res.status(409).json({ error: 'يوجد معلم بهذا الاسم في المدرسة.' });
      }
      if (error) throw error;

      return res.status(201).json({ teacher: data });
    }

    const teacherId = String(req.body?.teacher_id || '').trim();
    if (!teacherId) {
      return res.status(400).json({ error: 'معرّف المعلم مطلوب.' });
    }

    const { data: existing, error: lookupError } = await db
      .from('school_teachers')
      .select('id,school_id')
      .eq('id', teacherId)
      .maybeSingle();

    if (lookupError) throw lookupError;
    if (!existing) return res.status(404).json({ error: 'المعلم غير موجود.' });

    if (!await canManageSchoolTeachers(profile, existing.school_id)) {
      return res.status(403).json({ error: 'غير مصرح بإدارة هذا المعلم.' });
    }

    if (action === 'update') {
      if (!fullName || !specialization || fullName.length > 150 || specialization.length > 150) {
        return res.status(400).json({ error: 'أدخل اسم المعلم والتخصص بشكل صحيح (150 حرفًا كحد أقصى).' });
      }

      const { data, error } = await db
        .from('school_teachers')
        .update({
          full_name: fullName,
          specialization,
          updated_at: new Date().toISOString()
        })
        .eq('id', teacherId)
        .eq('school_id', existing.school_id)
        .select('id,school_id,full_name,specialization,created_at,updated_at')
        .maybeSingle();

      if (error?.code === '23505') {
        return res.status(409).json({ error: 'يوجد معلم آخر بهذا الاسم في المدرسة.' });
      }
      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'لم يتم العثور على المعلم.' });

      return res.json({ teacher: data });
    }

    const { error } = await db
      .from('school_teachers')
      .delete()
      .eq('id', teacherId)
      .eq('school_id', existing.school_id);

    if (error) throw error;
    return res.json({ success: true });
  } catch (error) {
    console.error('School teachers write failed:', error);
    return res.status(500).json({ error: 'تعذر تنفيذ العملية على بيانات المعلم.' });
  }
});

async function canAccessSchoolRecords(profile, schoolId) {
  if (!profile || !schoolId) return false;

  const { data: school, error } = await db.from('schools')
    .select('id,directorate_id')
    .eq('id', schoolId)
    .maybeSingle();

  if (error || !school) return false;

  if (['PROGRAMMER', 'MINISTRY'].includes(profile.role)) return true;

  if (profile.role === 'DIRECTORATE') {
    return Boolean(
      profile.directorate_id &&
      String(school.directorate_id) === String(profile.directorate_id)
    );
  }

  if (['COUNSELOR', 'SCHOOL_PRINCIPAL'].includes(profile.role)) {
    return String(profile.school_id || '') === String(schoolId);
  }

  if (profile.role === 'PRINCIPAL') {
    const { data, error: assignmentError } = await db.from('profiles')
      .select('id')
      .eq('role', 'COUNSELOR')
      .eq('supervisor_id', profile.id)
      .eq('school_id', schoolId)
      .eq('is_active', true)
      .limit(1);

    return !assignmentError && Boolean(data?.length);
  }

  return false;
}

app.get('/api/official-forms', async (req, res) => {
  if (!requireReady(res)) return;
  try {
    const profile = await profileForToken(req);
    if (!profile) return res.status(401).json({ error: 'انتهت الجلسة.' });

    const requested = String(req.query.form_ids || req.query.form_id || '')
      .split(',').map(value => value.trim()).filter(Boolean);

    if (!requested.length || requested.some(id => !OFFICIAL_FORM_IDS.has(id))) {
      return res.status(400).json({ error: 'معرّف النموذج غير صالح.' });
    }

    let query = db.from('official_form_records')
      .select('id,form_id,counselor_id,school_id,school_year_id,semester_id,form_data,created_at,updated_at');

    let schools = [];

    if (profile.role === 'DIRECTORATE') {
      if (!profile.directorate_id) {
        return res.status(403).json({ error: 'حساب رئيس القسم غير مرتبط بمديرية.' });
      }

      const { data: directorateSchools, error: schoolsError } = await db
        .from('schools')
        .select('id,name')
        .eq('directorate_id', profile.directorate_id);

      if (schoolsError) throw schoolsError;

      schools = directorateSchools || [];
      let schoolIds = schools.map(school => school.id).filter(Boolean);

      // عند اختيار مدرسة محددة، نتحقق أنها تابعة للمديرية نفسها.
      if (req.query.school_id) {
        const selectedId = String(req.query.school_id);
        schoolIds = schoolIds.filter(id => String(id) === selectedId);
      }

      if (!schoolIds.length) return res.json({ records: [] });

      query = query.in('school_id', schoolIds);
    } else {
      const requestedSchoolId = String(
        req.query.school_id || profile.school_id || ''
      ).trim();

      if (!requestedSchoolId ||
          !await canAccessSchoolRecords(profile, requestedSchoolId)) {
        return res.status(403).json({
          error: 'لا تملك صلاحية عرض سجلات هذه المدرسة.'
        });
      }

      query = query.eq('school_id', requestedSchoolId);

      const { data: school } = await db.from('schools')
        .select('id,name')
        .eq('id', requestedSchoolId)
        .maybeSingle();

      if (school) schools = [school];
    }

    query = query.in('form_id', requested);

    if (req.query.school_year_id) {
      query = query.eq('school_year_id', String(req.query.school_year_id));
    }

    if (req.query.semester_id) {
      query = query.eq('semester_id', String(req.query.semester_id));
    }

    const { data, error } = await query.order('updated_at', { ascending: false });
    if (error) throw error;

    const schoolNames = new Map(
      schools.map(school => [String(school.id), school.name || 'مدرسة غير محددة'])
    );

    const records = (data || []).map(record => ({
      ...record,
      school_name: schoolNames.get(String(record.school_id)) || 'مدرسة غير محددة'
    }));

    return res.json({ records });
  } catch (error) {
    console.error('Official forms read failed:', error);
    return res.status(500).json({
      error: 'تعذر تحميل بيانات النماذج من قاعدة البيانات.'
    });
  }
});

app.post('/api/official-forms', async (req, res) => {
  if (!requireReady(res)) return;

  try {
    const profile = await profileForToken(req);
    if (!profile) return res.status(401).json({ error: 'انتهت الجلسة.' });

    const formId = String(req.body?.form_id || '');
    if (!OFFICIAL_FORM_IDS.has(formId)) {
      return res.status(400).json({ error: 'معرّف النموذج غير صالح.' });
    }

    const formData = req.body?.form_data;
    if (!formData || typeof formData !== 'object' || Array.isArray(formData)) {
      return res.status(400).json({ error: 'بيانات النموذج غير صالحة.' });
    }

    const schoolId = String(
      req.body?.school_id || profile.school_id || ''
    ).trim();

    if (!schoolId || !await canAccessSchoolRecords(profile, schoolId)) {
      return res.status(403).json({
        error: 'لا تملك صلاحية حفظ سجلات هذه المدرسة.'
      });
    }

    const schoolYearId = req.body?.school_year_id || null;
    const semesterId = req.body?.semester_id || null;
    const recordId = String(req.body?.record_id || '').trim();
    const now = new Date().toISOString();

    let result;

    if (recordId) {
      const { data: existingRecord, error: existingError } =
        await db.from('official_form_records')
          .select('id,counselor_id,school_id,form_data')
          .eq('id', recordId)
          .eq('form_id', formId)
          .eq('school_id', schoolId)
          .maybeSingle();

      if (existingError) throw existingError;

      if (!existingRecord) {
        return res.status(404).json({
          error: 'السجل غير موجود في هذه المدرسة أو لا تملك صلاحية تعديله.'
        });
      }

      const originalSnapshot = existingRecord.form_data?._document_snapshot;
      const preservedFormData = originalSnapshot
        ? { ...formData, _document_snapshot: originalSnapshot }
        : formData;

      // Keep the original creator. Only update the record's content and dates.
      result = await db.from('official_form_records')
        .update({
          school_year_id: schoolYearId,
          semester_id: semesterId,
          form_data: preservedFormData,
          updated_at: now
        })
        .eq('id', recordId)
        .eq('form_id', formId)
        .eq('school_id', schoolId)
        .select('id,form_id,counselor_id,school_id,school_year_id,semester_id,form_data,created_at,updated_at')
        .maybeSingle();

    } else {
      result = await db.from('official_form_records')
        .insert({
          form_id: formId,
          counselor_id: profile.id,
          school_id: schoolId,
          school_year_id: schoolYearId,
          semester_id: semesterId,
          form_data: formData,
          updated_at: now
        })
        .select('id,form_id,counselor_id,school_id,school_year_id,semester_id,form_data,created_at,updated_at')
        .single();
    }

    if (result.error) throw result.error;

    if (!result.data) {
      return res.status(404).json({
        error: 'تعذر العثور على السجل بعد محاولة التعديل.'
      });
    }

    return res.json({ record: result.data });

  } catch (error) {
    console.error('Official forms save failed:', error);
    return res.status(500).json({
      error: 'تعذر حفظ بيانات النموذج في قاعدة البيانات.'
    });
  }
});


// Hot cases: independent storage and access control
app.get('/api/hot-cases', async (req, res) => {
  if (!requireReady(res)) return;
  try {
    const profile = await profileForToken(req);
    if (!profile) return res.status(401).json({ error: 'انتهت الجلسة.' });

    let counselorIds = [];
    const schoolId = String(req.query.school_id || '').trim();

    if (profile.role === 'COUNSELOR') {
      counselorIds = [profile.id];
    } else if (['PROGRAMMER', 'MINISTRY'].includes(profile.role)) {
      if (schoolId) {
        const { data, error } = await db.from('profiles')
          .select('id').eq('school_id', schoolId).eq('role', 'COUNSELOR');
        if (error) throw error;
        counselorIds = (data || []).map(x => x.id);
      }
    } else if (['SCHOOL_PRINCIPAL', 'PRINCIPAL'].includes(profile.role)) {
      const targetSchool = schoolId || profile.school_id;
      if (!targetSchool || !await canAccessSchoolRecords(profile, targetSchool)) {
        return res.status(403).json({ error: 'لا تملك صلاحية عرض حالات هذه المدرسة.' });
      }
      let q = db.from('profiles').select('id')
        .eq('role', 'COUNSELOR').eq('school_id', targetSchool)
        .eq('is_active', true);
      if (profile.role === 'PRINCIPAL') q = q.eq('supervisor_id', profile.id);
      const { data, error } = await q;
      if (error) throw error;
      counselorIds = (data || []).map(x => x.id);
    } else if (profile.role === 'DIRECTORATE') {
      if (!profile.directorate_id) {
        return res.status(403).json({ error: 'الحساب غير مرتبط بمديرية.' });
      }
      const { data: schools, error: schoolError } = await db.from('schools')
        .select('id').eq('directorate_id', profile.directorate_id);
      if (schoolError) throw schoolError;
      let schoolIds = (schools || []).map(x => x.id);
      if (schoolId) schoolIds = schoolIds.filter(id => String(id) === schoolId);
      if (!schoolIds.length) return res.json({ records: [] });
      const { data, error } = await db.from('profiles').select('id')
        .eq('role', 'COUNSELOR').eq('is_active', true).in('school_id', schoolIds);
      if (error) throw error;
      counselorIds = (data || []).map(x => x.id);
    } else {
      return res.status(403).json({ error: 'غير مصرح بعرض الحالات الساخنة.' });
    }

    let query = db.from('hot_cases').select('*')
      .order('referral_date', { ascending: false });
    if (!['PROGRAMMER', 'MINISTRY'].includes(profile.role) || schoolId) {
      if (!counselorIds.length) return res.json({ records: [] });
      query = query.in('counselor_id', counselorIds);
    }
    if (req.query.school_year_id) query = query.eq('school_year_id', String(req.query.school_year_id));
    if (req.query.semester_id) query = query.eq('semester_id', String(req.query.semester_id));

    const { data: cases, error } = await query;
    if (error) throw error;

    const studentIds = [...new Set((cases || []).map(x => x.student_id).filter(Boolean))];
    const categoryIds = [...new Set((cases || []).map(x => x.category_id).filter(Boolean))];

    const [studentsResult, categoriesResult] = await Promise.all([
      studentIds.length ? db.from('students')
        .select('id,full_name,student_code,grade_id,section_id').in('id', studentIds)
        : Promise.resolve({ data: [], error: null }),
      categoryIds.length ? db.from('hot_case_categories')
        .select('id,name').in('id', categoryIds)
        : Promise.resolve({ data: [], error: null })
    ]);
    if (studentsResult.error) throw studentsResult.error;
    if (categoriesResult.error) throw categoriesResult.error;

    const studentMap = new Map((studentsResult.data || []).map(x => [String(x.id), x]));
    const categoryMap = new Map((categoriesResult.data || []).map(x => [String(x.id), x]));
    const records = (cases || []).map(row => ({
      ...row,
      student: studentMap.get(String(row.student_id)) || null,
      category: categoryMap.get(String(row.category_id)) || null
    }));
    return res.json({ records });
  } catch (error) {
    console.error('Hot cases read failed:', error);
    return res.status(500).json({ error: 'تعذر تحميل الحالات الساخنة.' });
  }
});

app.post('/api/hot-cases', async (req, res) => {
  if (!requireReady(res)) return;
  try {
    const profile = await profileForToken(req);
    if (!profile) return res.status(401).json({ error: 'انتهت الجلسة.' });
    if (profile.role !== 'COUNSELOR' || !profile.school_id) {
      return res.status(403).json({ error: 'إنشاء الحالات وتعديلها متاحان للمرشد فقط.' });
    }

    const values = req.body?.values;
    const schoolYearId = String(req.body?.school_year_id || '').trim();
    const semesterId = String(req.body?.semester_id || '').trim();
    const studentId = String(values?.student_id || '').trim();
    if (!values || !schoolYearId || !semesterId || !studentId ||
        !String(values['المشكلة'] || '').trim() ||
        !String(values['تاريخ'] || '').trim()) {
      return res.status(400).json({ error: 'أكمل الطالب والسنة والفصل والتاريخ ووصف المشكلة.' });
    }

    const { data: student, error: studentError } = await db.from('students')
      .select('id,school_id').eq('id', studentId).maybeSingle();
    if (studentError) throw studentError;
    if (!student || String(student.school_id) !== String(profile.school_id)) {
      return res.status(403).json({ error: 'الطالب غير تابع لمدرستك.' });
    }

    const payload = {
      student_id: studentId,
      counselor_id: profile.id,
      school_year_id: schoolYearId,
      semester_id: semesterId,
      referral_date: values['تاريخ'],
      problem: String(values['المشكلة'] || ''),
      referral_source: String(values['جهة تحويل الحالة'] || ''),
      procedures: String(values['الإجراءات/المتابعة'] || ''),
      notes: String(values['ملاحظات'] || ''),
      legacy_category: String(values['تصنيف الحالة'] || '') || null,
      category_id: null,
      updated_at: new Date().toISOString()
    };

    const recordId = String(req.body?.record_id || '').trim();
    let result;
    if (recordId) {
      const { data: existing, error: existingError } = await db.from('hot_cases')
        .select('id,counselor_id').eq('id', recordId).maybeSingle();
      if (existingError) throw existingError;
      if (!existing || String(existing.counselor_id) !== String(profile.id)) {
        return res.status(404).json({ error: 'السجل غير موجود أو لا تملك صلاحية تعديله.' });
      }
      result = await db.from('hot_cases').update(payload)
        .eq('id', recordId).eq('counselor_id', profile.id).select('*').maybeSingle();
    } else {
      result = await db.from('hot_cases').insert(payload).select('*').single();
    }

    if (result.error) throw result.error;
    if (!result.data) return res.status(404).json({ error: 'تعذر حفظ سجل الحالة.' });
    return res.json({ record: result.data });
  } catch (error) {
    console.error('Hot cases save failed:', error);
    return res.status(500).json({ error: 'تعذر حفظ الحالة الساخنة.' });
  }
});

app.delete('/api/official-forms', async (req, res) => {
  if (!requireReady(res)) return;
  try {
    const profile = await profileForToken(req);
    if (!profile) return res.status(401).json({ error: 'انتهت الجلسة.' });
    const recordId = String(req.body?.record_id || '').trim();
    if (!recordId) return res.status(400).json({ error: 'معرّف السجل مطلوب.' });
    const { data, error } = await db.from('official_form_records')
      .delete()
      .eq('id', recordId)
      .in('form_id', ['health-cases', 'consultations-monitor', 'group-session-summary'])
      .eq('counselor_id', profile.id)
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'السجل غير موجود أو لا تملك صلاحية حذفه.' });
    return res.json({ success: true });
  } catch (error) {
    console.error('Official health record delete failed:', error);
    return res.status(500).json({ error: 'تعذر حذف سجل الحالة الصحية.' });
  }
});



const OFFICIAL_ATTACHMENT_FORM_IDS = [
  'visits', 'newsletters', 'morning-radio',
  'seminars-workshops', 'wall-magazine', 'posters'
];

const OFFICIAL_ATTACHMENT_BUCKET = 'ministry-correspondence';
const OFFICIAL_ATTACHMENT_MAX_SIZE = 50 * 1024 * 1024;

async function getAuthorizedOfficialAttachmentRecord(profile, recordId) {
  const { data: record, error } = await db
    .from('official_form_records')
    .select('id, form_id, school_id')
    .eq('id', recordId)
    .maybeSingle();

  if (error) throw error;
  if (!record || !OFFICIAL_ATTACHMENT_FORM_IDS.includes(record.form_id)) return null;
  if (!await canAccessSchoolRecords(profile, record.school_id)) return null;

  return record;
}


async function getAuthorizedOfficialActivity(profile, activityId) {
  const { data: activity, error } = await db
    .from('official_activity_records')
    .select('id, record_id, form_id, school_id, activity_data, sort_order')
    .eq('id', activityId)
    .maybeSingle();

  if (error) throw error;
  if (!activity || !OFFICIAL_ATTACHMENT_FORM_IDS.includes(activity.form_id)) return null;

  const record = await getAuthorizedOfficialAttachmentRecord(profile, activity.record_id);
  if (!record || record.form_id !== activity.form_id || record.school_id !== activity.school_id) return null;

  return activity;
}

app.get('/api/official-activity-records', async (req, res) => {
  if (!requireReady(res)) return;

  try {
    const profile = await profileForToken(req);
    if (!profile) return res.status(401).json({ error: 'انتهت الجلسة.' });

    const recordId = String(req.query.record_id || '').trim();
    const formId = String(req.query.form_id || '').trim();

    if (!recordId || !OFFICIAL_ATTACHMENT_FORM_IDS.includes(formId)) {
      return res.status(400).json({ error: 'معرّف النموذج أو السجل غير صالح.' });
    }

    const record = await getAuthorizedOfficialAttachmentRecord(profile, recordId);

    if (!record || record.form_id !== formId) {
      return res.status(404).json({ error: 'النموذج غير موجود أو لا تملك صلاحية الوصول إليه.' });
    }

    const { data, error } = await db
      .from('official_activity_records')
      .select('id, record_id, form_id, school_id, activity_data, sort_order, created_at, updated_at')
      .eq('record_id', recordId)
      .eq('form_id', formId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (error) throw error;
    return res.json({ records: data || [] });
  } catch (error) {
    console.error('Official activity list failed:', error);
    return res.status(500).json({ error: 'تعذر جلب سجلات النشاط.' });
  }
});

app.post('/api/official-activity-records', async (req, res) => {
  if (!requireReady(res)) return;

  try {
    const profile = await profileForToken(req);
    if (!profile) return res.status(401).json({ error: 'انتهت الجلسة.' });

    const recordId = String(req.body?.record_id || '').trim();
    const formId = String(req.body?.form_id || '').trim();
    const activityId = String(req.body?.activity_id || '').trim();
    const activityData = req.body?.activity_data;
    const sortOrder = Number.isInteger(req.body?.sort_order) ? req.body.sort_order : 0;

    if (!recordId || !OFFICIAL_ATTACHMENT_FORM_IDS.includes(formId)) {
      return res.status(400).json({ error: 'معرّف النموذج أو السجل غير صالح.' });
    }
    if (!activityData || typeof activityData !== 'object' || Array.isArray(activityData)) {
      return res.status(400).json({ error: 'بيانات النشاط غير صالحة.' });
    }

    const record = await getAuthorizedOfficialAttachmentRecord(profile, recordId);
    if (!record || record.form_id !== formId) {
      return res.status(404).json({ error: 'النموذج غير موجود أو لا تملك صلاحية الوصول إليه.' });
    }

    let result;
    if (activityId) {
      const existing = await getAuthorizedOfficialActivity(profile, activityId);
      if (!existing || existing.record_id !== recordId || existing.form_id !== formId) {
        return res.status(404).json({ error: 'سجل النشاط غير موجود.' });
      }

      const { data, error } = await db
        .from('official_activity_records')
        .update({
          activity_data: activityData,
          sort_order: sortOrder,
          updated_at: new Date().toISOString()
        })
        .eq('id', activityId)
        .select('*')
        .single();

      if (error) throw error;
      result = data;
    } else {
      const { data, error } = await db
        .from('official_activity_records')
        .insert({
          record_id: recordId,
          form_id: formId,
          school_id: record.school_id,
          activity_data: activityData,
          sort_order: sortOrder
        })
        .select('*')
        .single();

      if (error) throw error;
      result = data;
    }

    return res.status(activityId ? 200 : 201).json({ record: result });
  } catch (error) {
    console.error('Official activity save failed:', error);
    return res.status(500).json({ error: 'تعذر حفظ سجل النشاط.' });
  }
});

app.delete('/api/official-activity-records/:activityId', async (req, res) => {
  if (!requireReady(res)) return;

  try {
    const profile = await profileForToken(req);
    if (!profile) return res.status(401).json({ error: 'انتهت الجلسة.' });

    const activityId = String(req.params.activityId || '').trim();
    const activity = await getAuthorizedOfficialActivity(profile, activityId);

    if (!activity) {
      return res.status(404).json({ error: 'سجل النشاط غير موجود أو لا تملك صلاحية حذفه.' });
    }

    const { data: attachments, error: listError } = await db
      .from('official_form_attachments')
      .select('id, storage_path')
      .eq('activity_record_id', activityId);

    if (listError) throw listError;

    const paths = (attachments || []).map(item => item.storage_path).filter(Boolean);
    if (paths.length) {
      const { error: storageError } = await db.storage
        .from(OFFICIAL_ATTACHMENT_BUCKET)
        .remove(paths);

      if (storageError) throw storageError;
    }

    if (attachments?.length) {
      const { error: attachmentDeleteError } = await db
        .from('official_form_attachments')
        .delete()
        .in('id', attachments.map(item => item.id));

      if (attachmentDeleteError) throw attachmentDeleteError;
    }

    const { error: activityDeleteError } = await db
      .from('official_activity_records')
      .delete()
      .eq('id', activityId);

    if (activityDeleteError) throw activityDeleteError;

    return res.json({ success: true });
  } catch (error) {
    console.error('Official activity delete failed:', error);
    return res.status(500).json({ error: 'تعذر حذف سجل النشاط ومرفقاته.' });
  }
});

app.get('/api/official-form-attachments', async (req, res) => {
  if (!requireReady(res)) return;

  try {
    const profile = await profileForToken(req);
    if (!profile) return res.status(401).json({ error: 'انتهت الجلسة.' });

    const recordId = String(req.query.record_id || '').trim();
    const formId = String(req.query.form_id || '').trim();
    const activityRecordId = String(req.query.activity_record_id || '').trim();
    if (!recordId || !formId) return res.status(400).json({ error: 'معرّف السجل والنموذج مطلوبان.' });

    const record = await getAuthorizedOfficialAttachmentRecord(profile, recordId);
    if (!record || record.form_id !== formId) return res.status(404).json({ error: 'السجل غير موجود أو لا ينتمي إلى هذا النموذج.' });

    let attachmentsQuery = db
      .from('official_form_attachments')
      .select('id, file_name, mime_type, size_bytes, created_at, storage_path');

    if (activityRecordId) {
      const activity = await getAuthorizedOfficialActivity(profile, activityRecordId);
      if (!activity || activity.record_id !== recordId || activity.form_id !== formId) {
        return res.status(404).json({ error: 'سجل النشاط غير موجود.' });
      }
      attachmentsQuery = attachmentsQuery.eq('activity_record_id', activityRecordId);
    } else {
      attachmentsQuery = attachmentsQuery.eq('record_id', recordId).is('activity_record_id', null);
    }

    const { data, error } = await attachmentsQuery.order('created_at', { ascending: true });

    if (error) throw error;

    const attachments = await Promise.all((data || []).map(async item => {
      const { data: signed, error: signedError } = await db.storage
        .from(OFFICIAL_ATTACHMENT_BUCKET)
        .createSignedUrl(item.storage_path, 600);

      if (signedError) throw signedError;

      return {
        id: item.id,
        file_name: item.file_name,
        mime_type: item.mime_type,
        size_bytes: item.size_bytes,
        created_at: item.created_at,
        signed_url: signed.signedUrl
      };
    }));

    return res.json({ attachments });
  } catch (error) {
    console.error('Official attachment list failed:', error);
    return res.status(500).json({ error: 'تعذر جلب المرفقات.' });
  }
});

app.post(
  '/api/official-form-attachments',
  express.raw({ type: 'application/octet-stream', limit: '50mb' }),
  async (req, res) => {
    if (!requireReady(res)) return;

    let uploadedPath = null;


    let uploadedAttachmentId = null;
    try {
      const profile = await profileForToken(req);
      if (!profile) return res.status(401).json({ error: 'انتهت الجلسة.' });

      const recordId = String(req.query.record_id || '').trim();
    const formId = String(req.query.form_id || '').trim();
    const activityRecordId = String(req.query.activity_record_id || '').trim();
      if (!recordId || !formId) return res.status(400).json({ error: 'معرّف السجل والنموذج مطلوبان.' });

      const record = await getAuthorizedOfficialAttachmentRecord(profile, recordId);
      if (!record || record.form_id !== formId) return res.status(404).json({ error: 'السجل غير موجود أو لا ينتمي إلى هذا النموذج.' });
    if (activityRecordId) {
      const activity = await getAuthorizedOfficialActivity(profile, activityRecordId);
      if (!activity || activity.record_id !== recordId || activity.form_id !== formId) {
        return res.status(404).json({ error: 'سجل النشاط غير موجود.' });
      }
    }

      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        return res.status(400).json({ error: 'الملف فارغ أو غير صالح.' });
      }

      if (req.body.length > OFFICIAL_ATTACHMENT_MAX_SIZE) {
        return res.status(413).json({ error: 'حجم الملف يتجاوز 50 ميجابايت.' });
      }

      let fileName;
      try {
        fileName = decodeURIComponent(String(req.headers['x-file-name'] || ''));
      } catch {
        return res.status(400).json({ error: 'اسم الملف غير صالح.' });
      }

      fileName = fileName.split(/[\\/]/).pop().trim();

      const extension = fileName.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase();
      const allowed = [
        'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp',
        'mp4', 'webm', 'mov', 'm4v', '3gp', 'ogv',
        'pdf', 'doc', 'docx', 'xls', 'xlsx',
        'ppt', 'pptx', 'odt', 'ods', 'odp'
      ];

      if (!fileName || !extension || !allowed.includes(extension)) {
        return res.status(400).json({ error: 'نوع الملف غير مسموح.' });
      }

      const MIME_TYPES = {
        png: 'image/png',
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        gif: 'image/gif',
        webp: 'image/webp',
        bmp: 'image/bmp',
        mp4: 'video/mp4',
        webm: 'video/webm',
        mov: 'video/quicktime',
        m4v: 'video/x-m4v',
        '3gp': 'video/3gpp',
        ogv: 'video/ogg',
        pdf: 'application/pdf',
        doc: 'application/msword',
        docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        xls: 'application/vnd.ms-excel',
        xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ppt: 'application/vnd.ms-powerpoint',
        pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        odt: 'application/vnd.oasis.opendocument.text',
        ods: 'application/vnd.oasis.opendocument.spreadsheet',
        odp: 'application/vnd.oasis.opendocument.presentation'
      };

      const mimeType = MIME_TYPES[extension] || 'application/octet-stream';

        const buffer = req.body;

        const hasSignature = (() => {
          const starts = (hex) => buffer.subarray(0, Buffer.from(hex, 'hex').length)
            .equals(Buffer.from(hex, 'hex'));

          switch (extension) {
            case 'png': return starts('89504e470d0a1a0a');
            case 'jpg':
            case 'jpeg': return starts('ffd8ff');
            case 'gif': return /^GIF8[79]a$/.test(buffer.subarray(0, 6).toString('ascii'));
            case 'webp':
              return buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
                buffer.subarray(8, 12).toString('ascii') === 'WEBP';
            case 'bmp': return buffer.subarray(0, 2).toString('ascii') === 'BM';
            case 'pdf': return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
            case 'mp4':
            case 'mov':
            case 'm4v':
            case '3gp':
              return buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp';
            case 'webm': return starts('1a45dfa3');
            case 'ogv': return buffer.subarray(0, 4).toString('ascii') === 'OggS';
            case 'doc':
            case 'xls':
            case 'ppt': return starts('d0cf11e0a1b11ae1');
            case 'docx':
            case 'xlsx':
            case 'pptx':
            case 'odt':
            case 'ods':
            case 'odp': return starts('504b0304');
            default: return false;
          }
        })();

        if (!hasSignature) {
          return res.status(400).json({
            error: 'محتوى الملف لا يتوافق مع نوعه أو امتداده.'
          });
        }


      const storagePath =
        `${record.school_id}/${recordId}/${activityRecordId || 'general'}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await db.storage
        .from(OFFICIAL_ATTACHMENT_BUCKET)
        .upload(storagePath, req.body, { contentType: mimeType, upsert: false });

      if (uploadError) throw uploadError;
      uploadedPath = storagePath;

      const { data: attachment, error: insertError } = await db
        .from('official_form_attachments')
        .insert({
          record_id: recordId,
          activity_record_id: activityRecordId || null,
        form_id: record.form_id,
          school_id: record.school_id,
          uploaded_by: profile.id,
          file_name: fileName,
          storage_path: storagePath,
          mime_type: mimeType,
          size_bytes: req.body.length
        })
        .select('id, file_name, mime_type, size_bytes, created_at, storage_path')
        .single();

      if (insertError) throw insertError;


      uploadedAttachmentId = attachment.id;
      const { data: signed, error: signedError } = await db.storage
        .from(OFFICIAL_ATTACHMENT_BUCKET)
        .createSignedUrl(storagePath, 600);

      if (signedError) throw signedError;

      return res.status(201).json({
        attachment: {
          id: attachment.id,
          file_name: attachment.file_name,
          mime_type: attachment.mime_type,
          size_bytes: attachment.size_bytes,
          created_at: attachment.created_at,
          signed_url: signed.signedUrl
        }
      });
    } catch (error) {
      if (uploadedAttachmentId) {
        try {
          const { error: cleanupError } = await db
            .from('official_form_attachments')
            .delete()
            .eq('id', uploadedAttachmentId);
          if (cleanupError) console.error('Attachment metadata cleanup failed:', cleanupError);
        } catch (cleanupError) {
          console.error('Attachment metadata cleanup failed:', cleanupError);
        }
      }
      if (uploadedPath) {
        try {
          const { error: storageCleanupError } = await db.storage
            .from(OFFICIAL_ATTACHMENT_BUCKET)
            .remove([uploadedPath]);
          if (storageCleanupError) console.error('Attachment storage cleanup failed:', storageCleanupError);
        } catch (cleanupError) {
          console.error('Attachment storage cleanup failed:', cleanupError);
        }
      }
      console.error('Official attachment upload failed:', error);
      return res.status(500).json({ error: 'تعذر رفع المرفق.' });
    }
  }
);

app.delete('/api/official-form-attachments/:attachmentId', async (req, res) => {
  if (!requireReady(res)) return;

  try {
    const profile = await profileForToken(req);
    if (!profile) return res.status(401).json({ error: 'انتهت الجلسة.' });

    const attachmentId = String(req.params.attachmentId || '').trim();

    const { data: attachment, error } = await db
      .from('official_form_attachments')
      .select('id, record_id, activity_record_id, form_id, storage_path')
      .eq('id', attachmentId)
      .maybeSingle();

    if (error) throw error;
    if (!attachment) return res.status(404).json({ error: 'المرفق غير موجود.' });

    const record = await getAuthorizedOfficialAttachmentRecord(profile, attachment.record_id);
    if (!record) return res.status(403).json({ error: 'لا تملك صلاحية حذف هذا المرفق.' });

    if (attachment.activity_record_id) {
      const activity = await getAuthorizedOfficialActivity(profile, attachment.activity_record_id);
      if (!activity || activity.record_id !== attachment.record_id || activity.form_id !== attachment.form_id) {
        return res.status(403).json({ error: 'النشاط المرتبط بالمرفق غير صالح.' });
      }
    }

    const { error: deleteError } = await db
      .from('official_form_attachments')
      .delete()
      .eq('id', attachmentId);

    if (deleteError) throw deleteError;

    const { error: storageError } = await db.storage
      .from(OFFICIAL_ATTACHMENT_BUCKET)
      .remove([attachment.storage_path]);

    if (storageError) {
      console.error('Orphaned attachment storage file:', {
        attachmentId,
        storagePath: attachment.storage_path,
        error: storageError
      });
      return res.status(500).json({
        error: 'حُذف سجل المرفق، لكن تعذر حذف الملف من التخزين.'
      });
    }

    return res.json({ success: true });
  } catch (error) {
    console.error('Official attachment delete failed:', error);
    return res.status(500).json({ error: 'تعذر حذف المرفق.' });
  }
});


app.post('/api/focused-interviews/close', async (req, res) => {
  try {
    if (!db) return res.status(503).json({ error: 'خادم قاعدة البيانات غير جاهز.' });

    const profile = await profileForToken(req);
    if (!profile) return res.status(401).json({ error: 'انتهت جلسة الدخول.' });
    if (profile.role !== 'COUNSELOR') {
      return res.status(403).json({ error: 'غير مصرح لك بإغلاق هذا الملف.' });
    }

    const fileId = String(req.body?.file_id || '').trim();
    if (!fileId) return res.status(400).json({ error: 'ملف الطالب غير محدد.' });

    const { data: file, error: findError } = await db
      .from('focused_interview_student_files')
      .select('id, counselor_id, school_id, status')
      .eq('id', fileId)
      .maybeSingle();

    if (findError) throw findError;
    if (!file) {
      return res.status(404).json({ error: 'الملف غير موجود في قاعدة بيانات الخادم.' });
    }
    if (file.counselor_id !== profile.id) {
      return res.status(403).json({ error: 'معرّف المرشد لا يطابق مالك الملف.' });
    }
    if (profile.school_id && file.school_id !== profile.school_id) {
      return res.status(403).json({ error: 'المدرسة المرتبطة بالحساب لا تطابق مدرسة الملف.' });
    }
    if (file.status === 'closed') {
      return res.status(409).json({ error: 'الملف مغلق مسبقًا.' });
    }

    const { data, error } = await db
      .from('focused_interview_student_files')
      .update({ status: 'closed', closed_at: new Date().toISOString() })
      .eq('id', fileId)
      .eq('counselor_id', profile.id)
      .eq('school_id', file.school_id)
      .eq('status', 'open')
      .select('id, status, closed_at')
      .maybeSingle();

    if (error) throw error;
    if (!data) return res.status(409).json({ error: 'تعذر إغلاق الملف؛ ربما تم إغلاقه مسبقًا.' });

    return res.json({ success: true, file: data });
  } catch (error) {
    console.error('Focused interview close error:', error);
    return res.status(500).json({ error: error.message || 'تعذر إغلاق الملف.' });
  }
});


app.post('/api/focused-interviews/reopen', async (req, res) => {
  try {
    const profile = await profileForToken(req);
    if (!profile) return res.status(401).json({ error: 'انتهت جلسة الدخول.' });
    if (profile.role !== 'COUNSELOR') return res.status(403).json({ error: 'غير مصرح لك بإعادة فتح الملف.' });

    const fileId = String(req.body?.file_id || '').trim();
    if (!fileId) return res.status(400).json({ error: 'ملف الطالب غير محدد.' });

    const { data: file, error: findError } = await db
      .from('focused_interview_student_files')
      .select('id,counselor_id,school_id,status')
      .eq('id', fileId).maybeSingle();

    if (findError) throw findError;
    if (!file || file.counselor_id !== profile.id ||
        (profile.school_id && file.school_id !== profile.school_id)) {
      return res.status(404).json({ error: 'الملف غير موجود أو غير تابع لحسابك.' });
    }
    if (file.status !== 'closed') {
      return res.status(409).json({ error: 'الملف مفتوح بالفعل.' });
    }

    const { data, error } = await db
      .from('focused_interview_student_files')
      .update({ status: 'open', closed_at: null })
      .eq('id', fileId).eq('counselor_id', profile.id)
      .eq('school_id', file.school_id).eq('status', 'closed')
      .select('id,status,closed_at').maybeSingle();

    if (error) throw error;
    if (!data) return res.status(409).json({ error: 'تعذرت إعادة فتح الملف.' });
    return res.json({ success: true, file: data });
  } catch (error) {
    console.error('Focused interview reopen error:', error);
    return res.status(500).json({ error: error.message || 'تعذرت إعادة فتح الملف.' });
  }
});

app.get('/health', (_req, res) => res.json({ ok: true, configured: configReady }));
export default app;

// Vercel invokes the exported Express app as a serverless function.
// Only open a local HTTP listener when running the API directly.
if (!process.env.VERCEL) {
  const port = Number(process.env.AUTH_API_PORT) || 8787;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Auth API listening on port ${port}`);
  });
}
