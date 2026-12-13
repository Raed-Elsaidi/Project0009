import { getArabicError } from '../../utils/errorMessages';
import React, { useEffect, useMemo, useState } from 'react'
import { Page, Card, Button, ErrorNotice, Input, Select } from '../UI'
import {
  currentProfile,
  listActiveAcademicData,
  requireSemesterReportClient,
  uploadGroupAssessmentAttachment,
  openGroupAssessmentAttachment,
  deleteGroupAssessmentAttachment,
  getGroupAssessmentAttachmentUrl
} from '../../services/data'
import { listOfficialFormRecords, saveOfficialFormRecord } from '../../services/officialFormsApi'
import { Save, Eye, Printer, X, Paperclip } from 'lucide-react'
import OfficialDocumentHeader from './OfficialDocumentHeader'
import '../../styles/group-guidance-theme.css'

const studentFirstLast = name => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1]}` : (parts[0] || '—')
}

const yearLabel = y => y?.name || 'السنة الدراسية'
const semLabel = s => s?.name || s?.type || 'الفصل'
const acceptedFiles = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.webp'

// يدعم السجلات القديمة التي كانت تحفظ مرفقًا واحدًا ككائن، والجديدة التي تحفظ مصفوفة.
const normalizeAttachments = value => {
  const normalized = {}
  Object.entries(value || {}).forEach(([groupKey, groupValue]) => {
    normalized[groupKey] = {}
    ;['pre', 'post'].forEach(kind => {
      const saved = groupValue?.[kind]
      if (Array.isArray(saved)) normalized[groupKey][kind] = saved.filter(Boolean)
      else if (saved && typeof saved === 'object') normalized[groupKey][kind] = [saved]
      else normalized[groupKey][kind] = []
    })
  })
  return normalized
}

export default function GroupAssessment() {
  const [profile, setProfile] = useState(null), [academic, setAcademic] = useState({ years: [], semesters: [] })
  const [groups, setGroups] = useState([]), [members, setMembers] = useState([]), [students, setStudents] = useState([])
  const [yearId, setYearId] = useState(''), [semesterId, setSemesterId] = useState(''), [groupId, setGroupId] = useState('')
  const [tab, setTab] = useState('pre'), [questionCount, setQuestionCount] = useState(10), [answers, setAnswers] = useState({ pre: {}, post: {} })
  const [loading, setLoading] = useState(true), [saving, setSaving] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState(''), [showPreview, setShowPreview] = useState(false)
  const [recordId, setRecordId] = useState(null), [groupAttachments, setGroupAttachments] = useState({}), [pendingDelete, setPendingDelete] = useState([]), [uploading, setUploading] = useState(false)
  const [attachmentUrls, setAttachmentUrls] = useState({})
  const db = requireSemesterReportClient

  useEffect(() => {
    (async () => {
      try {
        const [p, a] = await Promise.all([currentProfile(), listActiveAcademicData()])
        setProfile(p)
        setAcademic(a || { years: [], semesters: [] })
        const y = (a?.years || []).find(x => x.is_active) || (a?.years || [])[0]
        const sem = (a?.semesters || []).find(x => x.school_year_id === y?.id)
        setYearId(y?.id || '')
        setSemesterId(sem?.id || '')
        if (!p?.school_id) throw new Error('حساب المرشد غير مرتبط بمدرسة.')
        const client = db()
        const [g, m, s] = await Promise.all([
          client.from('group_counseling_groups').select('id,name,color').eq('school_id', p.school_id).order('name'),
          client.from('group_counseling_members').select('group_id,student_id'),
          client.from('students').select('id,full_name,grade_id,section_id,grades(name),sections(name)').eq('school_id', p.school_id).eq('is_active', true).order('full_name')
        ])
        if (g.error) throw g.error
        if (m.error) throw m.error
        if (s.error) throw s.error
        setGroups(g.data || [])
        setMembers(m.data || [])
        setStudents(s.data || [])
        if (g.data?.[0]) setGroupId(g.data[0].id)
      } catch (e) {
        setError(getArabicError(e, 'تعذر تحميل بيانات الاستبيان.'))
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  useEffect(() => {
    if (!profile?.id || !yearId) return
    let alive = true
    ;(async () => {
      try {
        const rows = await listOfficialFormRecords(['group-session-details'], yearId, semesterId)
        const row = rows.find(x => x.form_id === 'group-session-details')
        const saved = row?.form_data
        if (alive) {
          setRecordId(row?.id || null)
          setAnswers(saved?.answers || { pre: {}, post: {} })
          setQuestionCount(saved?.questionCount || 10)
          setGroupAttachments(normalizeAttachments(saved?.groupAttachments))
          setPendingDelete([])
        }
      } catch (e) {
        if (alive) setError(getArabicError(e, 'تعذر تحميل الاستبيانات المحفوظة.'))
      }
    })()
    return () => { alive = false }
  }, [profile?.id, yearId, semesterId])

  const currentAttachments = groupAttachments[groupId]?.[tab] || []
  const group = groups.find(g => g.id === groupId)
  const groupStudents = useMemo(() => {
    const ids = new Set(members.filter(m => m.group_id === groupId).map(m => m.student_id))
    return students.filter(s => ids.has(s.id))
  }, [members, students, groupId])
  const qCount = Math.max(1, Math.min(100, Number(questionCount) || 1))

  useEffect(() => {
    let alive = true
    setAttachmentUrls({})
    if (!showPreview || !currentAttachments.length) return () => { alive = false }
    Promise.all(currentAttachments.map(async (attachment, index) => {
      if (!attachment?.storage_path) return [index, null]
      try {
        const url = await getGroupAssessmentAttachmentUrl(attachment.storage_path)
        return [index, url]
      } catch (e) {
        if (alive) setError(getArabicError(e, `تعذر تحميل المرفق ${attachment.file_name || index + 1} في النموذج الرسمي.`))
        return [index, null]
      }
    })).then(entries => {
      if (alive) setAttachmentUrls(Object.fromEntries(entries.filter(([, url]) => url)))
    })
    return () => { alive = false }
  }, [showPreview, groupId, tab, currentAttachments.map(item => item?.storage_path).join('|')])

  const updateCell = (studentId, q, value) => setAnswers(prev => ({
    ...prev,
    [tab]: {
      ...(prev[tab] || {}),
      [groupId]: {
        ...(prev[tab]?.[groupId] || {}),
        [studentId]: { ...(prev[tab]?.[groupId]?.[studentId] || {}), [q]: value }
      }
    }
  }))

  const queueDelete = path => {
    if (path) setPendingDelete(prev => prev.includes(path) ? prev : [...prev, path])
  }

  const handleAttachmentUpload = async files => {
    const selectedFiles = Array.from(files || [])
    if (!selectedFiles.length || !groupId) return
    setUploading(true)
    setError('')
    setNotice('')
    const uploadedFiles = []
    const failedFiles = []
    try {
      // الرفع بالتتابع لتقليل الضغط، مع الاحتفاظ بالملفات التي نجح رفعها.
      for (const file of selectedFiles) {
        try {
          const uploaded = await uploadGroupAssessmentAttachment(file, tab)
          uploadedFiles.push(uploaded)
        } catch (e) {
          failedFiles.push(`${file.name}: ${getArabicError(e, 'تعذر رفع الملف.')}`)
        }
      }
      if (uploadedFiles.length) {
        setGroupAttachments(prev => ({
          ...prev,
          [groupId]: {
            ...(prev[groupId] || {}),
            [tab]: [...(prev[groupId]?.[tab] || []), ...uploadedFiles]
          }
        }))
      }
      if (failedFiles.length) setError(failedFiles.join(' | '))
      if (uploadedFiles.length) {
        setNotice(`تم رفع ${uploadedFiles.length} ملف/ملفات. اضغط حفظ الاستبيان لتثبيت المرفقات.`)
      }
    } finally {
      setUploading(false)
    }
  }

  const removeAttachment = index => {
    const attachment = currentAttachments[index]
    if (!attachment) return
    queueDelete(attachment.storage_path)
    setGroupAttachments(prev => ({
      ...prev,
      [groupId]: {
        ...(prev[groupId] || {}),
        [tab]: (prev[groupId]?.[tab] || []).filter((_, itemIndex) => itemIndex !== index)
      }
    }))
    setAttachmentUrls(prev => {
      const next = { ...prev }
      delete next[index]
      return next
    })
    setNotice('تمت إزالة الملف من القائمة. اضغط حفظ الاستبيان لتأكيد الحذف.')
  }

  const save = async () => {
    if (!profile) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const record = await saveOfficialFormRecord({
        formId: 'group-session-details',
        profile,
        recordId,
        form: { school_year_id: yearId, semester_id: semesterId, questionCount: qCount, answers, groupAttachments }
      })
      setRecordId(record?.id || recordId)
      const pathsToDelete = [...new Set(pendingDelete.filter(Boolean))]
      const failedCleanup = []
      for (const path of pathsToDelete) {
        try {
          await deleteGroupAssessmentAttachment(path)
        } catch (e) {
          console.error('Old attachment cleanup failed:', e)
          failedCleanup.push(path)
        }
      }
      setPendingDelete(failedCleanup)
      setNotice(failedCleanup.length
        ? 'تم حفظ الاستبيان، لكن تعذر حذف بعض الملفات القديمة من التخزين. يمكنك إعادة الحفظ للمحاولة مجددًا.'
        : 'تم حفظ بيانات الاستبيان ومرفقاته بنجاح.')
    } catch (e) {
      setError(getArabicError(e, 'تعذر حفظ الاستبيان.'))
    } finally {
      setSaving(false)
    }
  }

  return <div className="group-guidance-theme group-assessment-theme">
    <div className="group-guidance-top-actions">
      <Button variant="secondary" onClick={() => setShowPreview(v => !v)}>
        <Eye size={16}/> {showPreview ? 'إخفاء النموذج الرسمي' : 'عرض النموذج الرسمي'}
      </Button>
    </div>
    {error && <ErrorNotice>{error}</ErrorNotice>}
    {notice && <div style={{ background: '#e7f4ef', color: '#075b57', padding: 12, borderRadius: 12, marginBottom: 12 }}>{notice}</div>}
    {loading ? <Card><div className="loading">جارٍ تحميل المجموعات والطلاب...</div></Card> : <>
      <Card>
        <div className="form-grid two">
          <Select label="السنة الدراسية" value={yearId} onChange={e => setYearId(e.target.value)}>
            <option value="">اختر السنة</option>
            {academic.years.map(y => <option key={y.id} value={y.id}>{yearLabel(y)}</option>)}
          </Select>
          <Select label="الفصل الدراسي" value={semesterId} onChange={e => setSemesterId(e.target.value)}>
            <option value="">اختر الفصل</option>
            {academic.semesters.filter(s => !yearId || s.school_year_id === yearId).map(s => <option key={s.id} value={s.id}>{semLabel(s)}</option>)}
          </Select>
          <Select label="المجموعة الإرشادية" value={groupId} onChange={e => setGroupId(e.target.value)}>
            <option value="">اختر المجموعة</option>
            {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
          </Select>
          <Input label="عدد الأسئلة" type="number" min="1" max="100" value={questionCount} onChange={e => setQuestionCount(e.target.value)}/>
        </div>
        {!groups.length && <p style={{ color: '#9a5b25', marginTop: 12 }}>لا توجد مجموعات إرشادية مسجلة لهذه المدرسة. أنشئ مجموعة وأضف أعضاءها أولًا.</p>}
      </Card>

      <Card>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
          <Button variant={tab === 'pre' ? 'primary' : 'secondary'} onClick={() => setTab('pre')}>الاستبيان القبلي</Button>
          <Button variant={tab === 'post' ? 'primary' : 'secondary'} onClick={() => setTab('post')}>الاستبيان البعدي</Button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
          <div>
            <strong>{tab === 'pre' ? 'الاستبيان القبلي' : 'الاستبيان البعدي'}</strong>
            <div style={{ color: '#777', fontSize: 13 }}>المجموعة: {group?.name || '—'} · عدد الطلاب: {groupStudents.length}</div>
          </div>
          <Button onClick={save} loading={saving}><Save size={16}/> حفظ الاستبيان</Button>
        </div>

        {groupId && <div style={{ marginTop: 14, marginBottom: 16, padding: 14, border: '1px solid #ded6c8', borderRadius: 12 }}>
          <strong>📎 مرفقات الاستبيان {tab === 'pre' ? 'القبلي' : 'البعدي'}</strong>
          <div style={{ marginTop: 10 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '10px 14px', background: '#e8f2ef', borderRadius: 9, cursor: uploading ? 'not-allowed' : 'pointer', color: '#0f766e', fontWeight: 700, opacity: uploading ? 0.6 : 1 }}>
              <Paperclip size={17}/> {uploading ? 'جارٍ رفع الملفات...' : 'اختيار ملفات وإرفاقها'}
              <input
                type="file"
                multiple
                accept={acceptedFiles}
                disabled={uploading}
                onChange={e => {
                  handleAttachmentUpload(e.target.files)
                  e.target.value = ''
                }}
                style={{ display: 'none' }}
              />
            </label>
          </div>

          {currentAttachments.length > 0 ? <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
            {currentAttachments.map((attachment, index) => <div key={attachment.storage_path || `${attachment.file_name}-${index}`} style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', padding: '9px 10px', border: '1px solid #e7e0d5', borderRadius: 9, background: '#fffdf8' }}>
              <span style={{ flex: '1 1 180px', overflowWrap: 'anywhere' }}>📄 {attachment.file_name || `ملف ${index + 1}`}</span>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <Button variant="secondary" onClick={() => openGroupAssessmentAttachment(attachment.storage_path).catch(e => setError(getArabicError(e, 'تعذر فتح المرفق.')))}>فتح</Button>
                <button type="button" aria-label={`حذف ${attachment.file_name || 'المرفق'}`} title="حذف هذا الملف" onClick={() => removeAttachment(index)} disabled={saving || uploading} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 34, border: '1px solid #e7b7b7', borderRadius: 8, background: '#fff4f4', color: '#b42318', cursor: 'pointer' }}>
                  <X size={17}/>
                </button>
              </div>
            </div>)}
          </div> : <p style={{ margin: '12px 0 0', color: '#777' }}>لا توجد ملفات مرفقة بهذا الاستبيان.</p>}
          <small style={{ display: 'block', marginTop: 8, color: '#777' }}>يمكنك اختيار عدة ملفات دفعة واحدة. الحد الأقصى لكل ملف 10 MB. بعد الإضافة أو الحذف اضغط حفظ الاستبيان.</small>
        </div>}

        {groupId && groupStudents.length > 0 ? <div style={{ overflowX: 'auto', border: '1px solid #ded6c8', borderRadius: 12 }}>
          <table style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%', minWidth: Math.max(660, 190 + qCount * 42) }}>
            <colgroup><col style={{ width: 190 }}/>{Array.from({ length: qCount }, (_, i) => <col key={i} style={{ width: 42 }}/>)}</colgroup>
            <thead><tr>
              <th style={{ position: 'sticky', right: 0, zIndex: 2, background: group?.color || '#0f766e', color: '#fff', padding: 10, minWidth: 190, width: 190 }}>اسم الطالب</th>
              {Array.from({ length: qCount }, (_, i) => <th key={i} style={{ background: group?.color || '#0f766e', color: '#fff', padding: 6, minWidth: 38, width: 42 }}>{i + 1}</th>)}
            </tr></thead>
            <tbody>{groupStudents.map(s => <tr key={s.id}>
              <td style={{ position: 'sticky', right: 0, background: '#fffdf8', borderBottom: '1px solid #eee', padding: 9, fontWeight: 600, minWidth: 190, width: 190 }}>{studentFirstLast(s.full_name)}</td>
              {Array.from({ length: qCount }, (_, q) => <td key={q} style={{ borderBottom: '1px solid #eee', padding: 3 }}>
                <input aria-label={`${studentFirstLast(s.full_name)} السؤال ${q + 1}`} value={answers[tab]?.[groupId]?.[s.id]?.[q + 1] ?? ''} onChange={e => updateCell(s.id, q + 1, e.target.value)} style={{ width: '100%', minWidth: 34, border: '1px solid #d8d0c2', borderRadius: 8, padding: '9px 6px', textAlign: 'center', background: '#fff' }}/>
              </td>)}
            </tr>)}</tbody>
          </table>
        </div> : <div style={{ textAlign: 'center', padding: 28, color: '#777' }}>{groupId ? 'لا يوجد طلاب مضافون لهذه المجموعة بعد.' : 'اختر مجموعة لعرض أسمائها.'}</div>}
      </Card>

      {showPreview && <div className="group-guidance-official-preview">
        <div className="group-guidance-preview-actions">
          <Button variant="secondary" onClick={() => window.print()}><Printer size={16}/> طباعة / PDF</Button>
          <Button variant="secondary" onClick={() => setShowPreview(false)}><X size={16}/> إغلاق</Button>
        </div>
        <div className="group-guidance-paper">
          <OfficialDocumentHeader profile={profile}/>
          <h2>{tab === 'pre' ? 'الاستبيان القبلي' : 'الاستبيان البعدي'}</h2>
          <p>السنة الدراسية: {academic.years.find(y => y.id === yearId)?.name || '—'} · المجموعة: {group?.name || '—'}</p>
          <table className="group-assessment-preview-table">
            <colgroup><col style={{ width: '28%' }}/>{Array.from({ length: qCount }, (_, i) => <col key={i} style={{ width: `${72 / qCount}%` }}/>)}</colgroup>
            <thead><tr><th>اسم الطالب</th>{Array.from({ length: qCount }, (_, i) => <th key={i}>{i + 1}</th>)}</tr></thead>
            <tbody>{groupStudents.map(st => <tr key={st.id}>
              <td>{studentFirstLast(st.full_name)}</td>
              {Array.from({ length: qCount }, (_, i) => <td key={i}>{answers[tab]?.[groupId]?.[st.id]?.[i + 1] || ' '}</td>)}
            </tr>)}</tbody>
          </table>

          {currentAttachments.length > 0 && <div className="group-assessment-print-attachment" style={{ margin: '16px 0', textAlign: 'center' }}>
            <h3>مرفقات الاستبيان {tab === 'pre' ? 'القبلي' : 'البعدي'}</h3>
            {currentAttachments.map((attachment, index) => {
              const url = attachmentUrls[index]
              if (!url) return <p key={attachment.storage_path || index}>{attachment.file_name} — تعذر عرض معاينة الملف.</p>
              const name = String(attachment.file_name || '').toLowerCase()
              if (String(attachment.mime_type || '').startsWith('image/')) {
                return <div key={attachment.storage_path || index} style={{ margin: '12px 0' }}>
                  <p>{attachment.file_name}</p>
                  <img src={url} alt={attachment.file_name} style={{ maxWidth: '100%', maxHeight: 650, objectFit: 'contain' }}/>
                </div>
              }
              if (name.endsWith('.pdf')) {
                return <div key={attachment.storage_path || index} style={{ margin: '12px 0' }}>
                  <p>{attachment.file_name}</p>
                  <iframe src={url} title={attachment.file_name} style={{ width: '100%', height: 650, border: '1px solid #ddd' }}/>
                </div>
              }
              return <p key={attachment.storage_path || index}><a href={url} target="_blank" rel="noreferrer">{attachment.file_name} — فتح المرفق</a></p>
            })}
          </div>}
        </div>
      </div>}
    </>}
  </div>
}
