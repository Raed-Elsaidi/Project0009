import { getCustomToken } from './customSession'

const apiBase = () => import.meta.env.PROD
  ? ''
  : String(import.meta.env.VITE_AUTH_API_URL || 'http://localhost:8787').replace(/\/$/, '')

async function request(path, options = {}) {
  const token = getCustomToken()
  if (!token) throw new Error('انتهت جلسة الدخول. سجّل الدخول مرة أخرى.')
  let response
  try {
    response = await fetch(`${apiBase()}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options.headers || {})
      }
    })
  } catch {
    throw new Error('تعذر الاتصال بخادم النظام. تأكد من تشغيل السيرفر.')
  }
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error((result.error || 'تعذر تنفيذ العملية.') + ' (HTTP ' + response.status + ')')
  return result
}

export async function listOfficialFormRecords(formIds, schoolYearId = '', semesterId = '', schoolId = '') {
  const params = new URLSearchParams({ form_ids: formIds.join(',') })
  if (schoolYearId) params.set('school_year_id', schoolYearId)
  if (semesterId) params.set('semester_id', semesterId)
  if (schoolId) params.set('school_id', schoolId)
  const result = await request(`/api/official-forms?${params.toString()}`)
  return result.records || []
}

export async function saveOfficialFormRecord({ formId, profile, form, recordId = null }) {
  const result = await request('/api/official-forms', {
    method: 'POST',
    body: JSON.stringify({
      form_id: formId,
      record_id: recordId,
      school_id: profile?.school_id || null,
      school_year_id: form?.school_year_id || null,
      semester_id: form?.semester_id || null,
      form_data: form
    })
  })
  return result.record
}

export async function listHotCases(schoolYearId = '', semesterId = '', schoolId = '') {
  const params = new URLSearchParams();
  if (schoolYearId) params.set('school_year_id', schoolYearId);
  if (semesterId) params.set('semester_id', semesterId);
  if (schoolId) params.set('school_id', schoolId);
  const result = await request(`/api/hot-cases?${params.toString()}`);
  return result.records || [];
}

export async function saveHotCase({ form, recordId = null }) {
  const result = await request('/api/hot-cases', {
    method: 'POST',
    body: JSON.stringify({
      record_id: recordId,
      ...form
    })
  });
  return result.record;
}

export async function deleteOfficialFormRecord(recordId) {
  return request('/api/official-forms', {
    method: 'DELETE',
    body: JSON.stringify({ record_id: recordId })
  });
}

// إدارة معلمي المدرسة
export async function listSchoolTeachers(schoolId) {
  const params = new URLSearchParams({ school_id: schoolId });
  const result = await request(`/api/school-teachers?${params.toString()}`);
  return result.teachers || [];
}

export async function createSchoolTeacher({ schoolId, fullName, specialization }) {
  const result = await request('/api/school-teachers', {
    method: 'POST',
    body: JSON.stringify({
      action: 'create',
      school_id: schoolId,
      full_name: fullName,
      specialization
    })
  });
  return result.teacher;
}

export async function updateSchoolTeacher({ teacherId, fullName, specialization }) {
  const result = await request('/api/school-teachers', {
    method: 'POST',
    body: JSON.stringify({
      action: 'update',
      teacher_id: teacherId,
      full_name: fullName,
      specialization
    })
  });
  return result.teacher;
}

export async function deleteSchoolTeacher(teacherId) {
  return request('/api/school-teachers', {
    method: 'POST',
    body: JSON.stringify({
      action: 'delete',
      teacher_id: teacherId
    })
  });
}

export async function closeFocusedInterviewFile(fileId) {
  return request('/api/focused-interviews/close', {
    method: 'POST',
    body: JSON.stringify({ file_id: fileId })
  })
}

export async function reopenFocusedInterviewFile(fileId) {
  return request('/api/focused-interviews/reopen', {
    method: 'POST',
    body: JSON.stringify({ file_id: fileId })
  })
}


// Official independent activity records
export async function listOfficialActivityRecords(recordId, formId) {
  if (!recordId || !formId) throw new Error('معرّف السجل والنموذج مطلوبان.');
  const params = new URLSearchParams({ record_id: recordId, form_id: formId });
  const result = await request(`/api/official-activity-records?${params.toString()}`);
  return result.records || [];
}

export async function saveOfficialActivityRecord({
  recordId,
  formId,
  activityData,
  activityId = null,
  sortOrder = 0
}) {
  const result = await request('/api/official-activity-records', {
    method: 'POST',
    body: JSON.stringify({
      record_id: recordId,
      form_id: formId,
      activity_id: activityId,
      activity_data: activityData,
      sort_order: sortOrder
    })
  });
  return result.record;
}

export async function deleteOfficialActivityRecord(activityId) {
  if (!activityId) throw new Error('معرّف سجل النشاط مطلوب.');
  return request(`/api/official-activity-records/${encodeURIComponent(activityId)}`, {
    method: 'DELETE'
  });
}

// Official form attachments
export async function listOfficialFormAttachments(recordId, formId, activityId = null) {
  if (!recordId || !formId) throw new Error('معرّف السجل والنموذج مطلوبان.');
  const params = new URLSearchParams({ record_id: recordId, form_id: formId });
  if (activityId) params.set('activity_record_id', activityId);
  const result = await request(`/api/official-form-attachments?${params.toString()}`);
  return result.attachments || [];
}

export async function uploadOfficialFormAttachment(recordId, formId, file, activityId = null) {
  if (!recordId || !formId) throw new Error('معرّف السجل والنموذج مطلوبان.');
  const token = getCustomToken();

  if (!token) throw new Error('انتهت جلسة الدخول. سجّل الدخول مرة أخرى.');

  const params = new URLSearchParams({ record_id: recordId, form_id: formId });
  if (activityId) params.set('activity_record_id', activityId);

  let response;
  try {
    response = await fetch(
      `${apiBase()}/api/official-form-attachments?${params.toString()}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/octet-stream',
          'X-File-Name': encodeURIComponent(file.name),
          'X-File-Type': file.type || 'application/octet-stream'
        },
        body: file
      }
    );
  } catch (error) {
    console.error('Official attachment upload network error:', error);
    throw new Error(`تعذر الاتصال بخادم النظام: ${error?.message || error}`);
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'تعذر رفع المرفق.');
  return result.attachment;
}

export async function deleteOfficialFormAttachment(attachmentId) {
  return request(
    `/api/official-form-attachments/${encodeURIComponent(attachmentId)}`,
    { method: 'DELETE' }
  );
}
