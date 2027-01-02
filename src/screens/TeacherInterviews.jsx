import { getArabicError } from '../utils/errorMessages';
import LessonTimeSelect from '../components/LessonTimeSelect'
import{listSchoolTeachers}from'../services/officialFormsApi'
import React,{useEffect,useMemo,useState}from'react'
import{Page,Card,Input,Textarea,Button,ErrorNotice,Select}from'../components/UI'
import{currentProfile,listActiveAcademicData,listTeacherInterviewRecords,getInterviewRecord,updateInterviewRecord,createInterviewRecord,createWeeklyItem,updateWeeklyItem}from'../services/data'
import OfficialDocumentHeader from'../components/officialForms/OfficialDocumentHeader'
import{Plus,History,Eye,Printer,Save,X}from'lucide-react'
import{useNavigate,useSearchParams}from'react-router-dom'

const pad=n=>String(n).padStart(2,'0')
const today=()=>{const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`}
const weekdays=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت']
const dayName=d=>d?weekdays[new Date(`${d}T12:00:00`).getDay()]:''
const dateLabel=d=>d?new Date(`${d}T12:00:00`).toLocaleDateString('en-GB'):'—'
const yearLabel=y=>y?.name||((y?.start_date&&y?.end_date)?`${new Date(y.start_date).getFullYear()}/${new Date(y.end_date).getFullYear()}`:'')
const semesterLabel=s=>s?.name||s?.type||''
const semesterForDate=(date,semesters,yearId)=>{
 const month=Number(String(date||'').split('-')[1])
 const type=month>=8&&month<=12?'FIRST':month>=1&&month<=6?'SECOND':''
 if(!type)return ''
 return semesters.find(x=>String(x.type||'').toUpperCase()===type&&String(x.school_year_id)===String(yearId))?.id||''
}

export default function TeacherInterviews(){
 const nav=useNavigate()
 const[params]=useSearchParams()
 const recordId=params.get('record_id')
 const weeklyItemId=params.get('weekly_item_id')
 const weeklyProgramId=params.get('weekly_program_id')
 const weeklyDate=params.get('date')||today()
 const weeklyStartTime=params.get('start_time')||''
 const weeklyPeriod=params.get('period')||'الحصة الأولى'

 const[profile,setProfile]=useState(null)
 const[academic,setAcademic]=useState({years:[],semesters:[]})
 const[teachers,setTeachers]=useState([])
 const[records,setRecords]=useState([])
 const[form,setForm]=useState({
  teacher_name:'',interview_date:weeklyDate,interview_time:'',
  topic:'',notes:'',result:'',school_year_id:'',semester_id:''
 })
 const[activeId,setActiveId]=useState(null)
 const[historical,setHistorical]=useState(false)
 const[historyOpen,setHistoryOpen]=useState(false)
 const[preview,setPreview]=useState(false)
 const[loading,setLoading]=useState(true)
 const[saving,setSaving]=useState(false)
 const[error,setError]=useState('')
 const[notice,setNotice]=useState('')

 const refresh=async()=>{
  console.log('[SCREEN DEBUG] refresh started')
  const rows=await listTeacherInterviewRecords()
  console.log('[SCREEN DEBUG] meetings loaded:', rows?.length, rows)
  setRecords(rows)
  return rows
 }

 useEffect(()=>{
  let alive=true
  ;(async()=>{
   try{
    const p=await currentProfile()
    const a = await listActiveAcademicData()
    let t = []
    try {
     t = await listSchoolTeachers(p?.school_id)
    } catch (teacherError) {
     console.error('[TEACHERS LOAD ERROR]', teacherError)
     if (p?.role !== 'DIRECTORATE') throw teacherError
    }
    if(!alive)return
    setProfile(p)

    setAcademic(a)
    setTeachers(t)

    const activeYear=a.years?.find(x=>x.is_active)||(a.years||[])[0]
    const now=new Date()
    const semesters=(a.semesters||[]).filter(
     x=>String(x.school_year_id)===String(activeYear?.id)
    )
    const activeSemester=semesters.find(x=>{
     const start=x.start_date?new Date(`${String(x.start_date).slice(0,10)}T00:00:00`):null
     const end=x.end_date?new Date(`${String(x.end_date).slice(0,10)}T23:59:59`):null
     return (!start||now>=start)&&(!end||now<=end)
    })||semesters.find(x=>x.is_active)||semesters[0]

    let next={
     teacher_name:'',interview_date:weeklyDate,interview_time:'',
     topic:'',notes:'',result:'',
     school_year_id:activeYear?.id||'',
     semester_id:activeSemester?.id||''
    }

    if(recordId){
     const r=await getInterviewRecord(recordId)
     next={...next,teacher_name:r.person||'',interview_date:r.interview_date||'',interview_time:r.interview_time||'',topic:r.topic||'',notes:r.notes||'',result:r.result||'',school_year_id:r.school_year_id||next.school_year_id,semester_id:r.semester_id||next.semester_id}
     setActiveId(r.id)
     setHistorical(true)
    }else{
     try{
      const draft=JSON.parse(localStorage.getItem('teacher-interview-draft')||'null')
      if(draft?.form)next={...next,...draft.form}
     }catch{}
     if(weeklyStartTime)next.interview_time=weeklyStartTime
     next.school_year_id=activeYear?.id||''
     next.semester_id=semesterForDate(next.interview_date,a.semesters||[],next.school_year_id)||next.semester_id||activeSemester?.id||''
    }

    if(alive)setForm(next)
    const loadedRows = await refresh()
    if (p.role === 'DIRECTORATE') {
      setHistoryOpen(true)
      setNotice(`نتيجة الفحص: الدور ${p.role} | القسم ${p.directorate_id || 'غير محدد'} | عدد السجلات ${loadedRows.length}`)
    }
   }catch(e){
    if(alive)setError(getArabicError(e, 'تعذر تحميل مقابلات المعلمين.'))
   }finally{
    if(alive)setLoading(false)
   }
  })()
  return()=>{alive=false}
 },[recordId])

 useEffect(()=>{
  if(!historical){
   try{localStorage.setItem('teacher-interview-draft',JSON.stringify({form}))}catch{}
  }
 },[form,historical])

 const yearName=academic.years?.find(x=>String(x.id)===String(form.school_year_id))?.name||
  yearLabel(academic.years?.find(x=>String(x.id)===String(form.school_year_id)))||'................'
 const semesterName=semesterLabel(academic.semesters?.find(x=>String(x.id)===String(form.semester_id)))||'................'

 const sorted=useMemo(
  ()=>[...records].sort((a,b)=>String(b.interview_date||'').localeCompare(String(a.interview_date||''))),
  [records]
 )

 const newInterview=()=>{
  setForm({
   teacher_name:'',interview_date:weeklyDate,interview_time:weeklyStartTime,
   topic:'',notes:'',result:'',
   school_year_id:form.school_year_id||'',
   semester_id:semesterForDate(weeklyDate,academic.semesters||[],form.school_year_id)||form.semester_id||''
  })
  setActiveId(null)
  setHistorical(false)
  setPreview(false)
  setHistoryOpen(false)
  setError('')
 }

 const save=async()=>{
  if(historical)return setError('هذا سجل سابق للعرض فقط. اضغط «مقابلة جديدة» لإضافة مقابلة أخرى.')
  const teacherName=String(form.teacher_name||'').trim()
  if(!teacherName||!form.interview_date||!form.interview_time||!form.topic.trim())
   return setError('اختر المعلم وأدخل التاريخ ووقت اللقاء وموضوع المقابلة.')
  if(!form.school_year_id||!form.semester_id)
   return setError('لم يتم تحديد السنة الدراسية والفصل الدراسي.')

  setSaving(true)
  setError('')
  try{
   const payload={
        person:teacherName,
        student_id:null,
        grade_id:null,
        section_id:null,
        interview_date:form.interview_date,
        interview_time:form.interview_time,
        consultation_type:'مقابلة معلم/ة',
        topic:form.topic.trim(),
        notes:form.notes||'',
        result:form.result||'',
        school_year_id:form.school_year_id,
        semester_id:form.semester_id
      }

   const saved=activeId
    ?await updateInterviewRecord(activeId,payload)
    :await createInterviewRecord(payload)

   setActiveId(saved.id)

   if(weeklyItemId){
    await updateWeeklyItem(weeklyItemId,{
     work_record_id:saved.id,
     work_route:'/interviews?type=teacher',
     work_label:'مقابلة معلم/ة',
     topic:'مقابلة معلم/ة',
     activity_type:'مقابلات'
    })
    nav('/weekly-program')
   }else if(weeklyProgramId){
    await createWeeklyItem({
     weekly_program_id:weeklyProgramId,
     day_date:weeklyDate,
     period:weeklyPeriod,
     day_name:dayName(weeklyDate),
     activity_type:'مقابلات',
     topic:'مقابلة معلم/ة',
     objectives:'',
     notes:'',
     status:'COMPLETED',
     work_record_id:saved.id,
     work_route:'/interviews?type=teacher',
     work_label:'مقابلة معلم/ة',
     work_saved_at:new Date().toISOString()
    })
    nav('/weekly-program')
   }else{
    setHistorical(false)
    await refresh()
    localStorage.removeItem('teacher-interview-draft')
    setNotice(activeId?'تم تحديث المقابلة.':'تم حفظ المقابلة وإضافتها إلى السجل.')
   }
  }catch(e){
   setError(getArabicError(e, 'تعذر حفظ المقابلة.'))
  }finally{
   setSaving(false)
  }
 }

 const openRecord=r=>{
  setForm({
   teacher_name:r.person||'',
   interview_date:r.interview_date||'',
   interview_time:r.interview_time||'',
   topic:r.topic||'',
   notes:r.notes||'',
   result:r.result||'',
   school_year_id:r.school_year_id||'',
   semester_id:r.semester_id||''
  })
  setActiveId(r.id)
  setHistorical(true)
  setHistoryOpen(false)
  setPreview(true)
  setError('')
 }

 return <Page title="مقابلات معلم/ة" sub="توثيق مقابلات معلمي المدرسة في سجلات مستقلة.">
  {notice&&notice.startsWith('نتيجة الفحص:')&&<div style={{padding:14,margin:12,background:'#fff3cd',border:'1px solid #e0bd63',borderRadius:10,direction:'rtl',color:'#333'}}>{notice}</div>}
    {notice&&!notice.startsWith('نتيجة الفحص:')&&<div className="meeting-preview-overlay"><div style={{background:'#fff',padding:28,borderRadius:18,textAlign:'center'}}><h3>تم الحفظ ✓</h3><p>{notice}</p><Button onClick={()=>setNotice('')}>حسنًا</Button></div></div>}
  {error&&<ErrorNotice>{error}</ErrorNotice>}
  {loading?<div className="loading">جارٍ تحميل السجلات...</div>:<>
   <Card>
    <div className="meeting-entry-actions principal-interview-actions" style={{marginTop:0,padding:'14px 18px',borderTop:0,display:'grid',gridTemplateColumns:'1fr',gap:14}}>
     {profile?.role !== 'DIRECTORATE' && <Button block onClick={newInterview}><Plus size={19}/> مقابلة جديدة</Button>}
     <Button block variant="secondary" onClick={()=>setHistoryOpen(true)}><History size={19}/> عرض سجل المقابلات ({records.length})</Button>
     {historical&&profile?.role !== 'DIRECTORATE'&&<Button block variant="secondary" onClick={newInterview}>العودة لمقابلة جديدة</Button>}
    </div>

    {historical&&<div className="official-auto-note">أنت تعرض مقابلة سابقة — العرض للقراءة فقط.</div>}
    <h2>{historical?'بيانات مقابلة محفوظة':'بيانات مقابلة جديدة'}</h2>

    <div className="form-grid two">
     {historical
      ? <Input label="السنة الدراسية" value={yearName} disabled/>
      : <label className="field"><span>السنة الدراسية</span><select value={form.school_year_id||''} onChange={e=>{const id=e.target.value;const nextSemester=semesterForDate(form.interview_date,academic.semesters||[],id)||academic.semesters.find(x=>String(x.school_year_id)===String(id)&&x.is_active)?.id||'';setForm(prev=>({...prev,school_year_id:id,semester_id:nextSemester}))}}><option value="">اختر السنة</option>{academic.years?.map(y=><option key={y.id} value={y.id}>{y.name||yearLabel(y)}</option>)}</select></label>}
     {historical
      ? <Input label="الفصل الدراسي" value={semesterName} disabled/>
      : <label className="field"><span>الفصل الدراسي</span><select value={form.semester_id||''} onChange={e=>setForm(prev=>({...prev,semester_id:e.target.value}))}><option value="">اختر الفصل</option>{academic.semesters?.filter(x=>String(x.school_year_id)===String(form.school_year_id)).map(x=><option key={x.id} value={x.id}>{semesterLabel(x)}</option>)}</select></label>}
     <Select label="اسم المعلم/ة" value={form.teacher_name||''} disabled={historical} onChange={e=>setForm({...form,teacher_name:e.target.value})}>
      <option value="">اختر المعلم/ة</option>
      {teachers.map(t=><option key={t.id} value={t.full_name}>{t.full_name}{t.specialization?` — ${t.specialization}`:''}</option>)}
     </Select>
     <Input label="التاريخ" type="date" value={form.interview_date||''} disabled={historical} onChange={e=>setForm(prev=>({...prev,interview_date:e.target.value,semester_id:semesterForDate(e.target.value,academic.semesters||[],prev.school_year_id)||prev.semester_id}))}/>
     <Input label="ساعة اللقاء" type="time" value={form.interview_time||''} disabled={historical} onChange={e=>setForm({...form,interview_time:e.target.value})}/>
      <LessonTimeSelect label="الحصة / ساعة اللقاء" value={form.interview_time||''} disabled={historical} onChange={value=>setForm({...form,interview_time:value})}/>
     <Input label="اليوم" value={dayName(form.interview_date)} disabled/>
     <Input label="موضوع المقابلة" value={form.topic||''} disabled={historical} onChange={e=>setForm({...form,topic:e.target.value})}/>
    </div>

    <div className="form-grid two">
     <Textarea label="محتوى اللقاء" value={form.notes||''} disabled={historical} onChange={e=>setForm({...form,notes:e.target.value})}/>
     <Textarea label="الإجراءات والتوصيات" value={form.result||''} disabled={historical} onChange={e=>setForm({...form,result:e.target.value})}/>
    </div>

    <div className="principal-interview-bottom-actions" style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginTop:0,transform:'translateY(-22px)'}}>
     <Button block onClick={()=>setPreview(true)}><Eye size={17}/> عرض النموذج الرسمي</Button>
     {!historical&&profile?.role !== 'DIRECTORATE'&&<Button block variant="secondary" loading={saving} onClick={save}><Save size={17}/> حفظ المقابلة</Button>}
    </div>
   </Card>

   {historyOpen&&<div className="meeting-preview-overlay">
    <div className="meeting-preview-modal" style={{maxWidth:760}}>
     <div className="meeting-preview-toolbar">
      <strong>سجل مقابلات المعلمين</strong>
      <Button variant="secondary" onClick={()=>setHistoryOpen(false)}><X size={15}/> إغلاق</Button>
     </div>
     <div style={{padding:18,overflowY:'auto',direction:'rtl'}}>
      {sorted.length?sorted.map((r,i)=><div key={r.id} style={{display:'flex',gap:12,justifyContent:'space-between',alignItems:'center',padding:14,border:'1px solid #e5d8c5',borderRadius:12,marginBottom:10}}>
       <div>
        <strong>{r.person||'معلم غير محدد'} — {r.topic||'مقابلة بدون موضوع'}</strong>
        <div style={{fontSize:12,color:'#786f65',marginTop:5}}>رقم {sorted.length-i} · {dateLabel(r.interview_date)}</div>
       </div>
       <Button onClick={()=>openRecord(r)} style={{whiteSpace:"nowrap",display:"inline-flex",alignItems:"center",justifyContent:"center",gap:7,minWidth:76}}><Eye size={15}/> <span style={{whiteSpace:"nowrap"}}>عرض</span></Button>
      </div>):<div style={{textAlign:'center',padding:30}}>لا توجد مقابلات محفوظة حتى الآن.</div>}
     </div>
    </div>
   </div>}

   {preview&&<div className="meeting-preview-overlay">
    <div className="meeting-preview-modal">
     <div className="meeting-preview-toolbar">
      <div><strong>نموذج مقابلة معلم/ة</strong><span>{historical?'سجل محفوظ — للقراءة فقط':'المعاينة الرسمية'}</span></div>
      <div className="meeting-preview-actions">
       <Button variant="secondary" onClick={()=>window.print()}><Printer size={15}/> طباعة / PDF</Button>
       {!historical&&<Button onClick={save}><Save size={15}/> حفظ</Button>}
       <Button variant="secondary" onClick={()=>setPreview(false)}><X size={15}/> إغلاق</Button>
      </div>
     </div>
     <div className="meeting-paper-wrap"><div className="official-document">
      <OfficialDocumentHeader profile={profile}/>
      <div className="official-doc-heading">
       <h1>نموذج مقابلات معلمي/ات المدرسة</h1>
       <p>للعام الدراسي {yearName} — الفصل الدراسي {semesterName}</p>
       ,
      </div>
      <table className="official-doc-table meeting-main-table">
       <thead><tr><th>الرقم</th><th>اليوم</th><th>التاريخ</th><th>ساعة اللقاء</th><th>المعلم/ة</th><th>موضوع المقابلة</th><th>محتوى اللقاء والإجراءات والتوصيات</th></tr></thead>
       <tbody><tr>
        <td>{activeId?Math.max(1,sorted.findIndex(r=>r.id===activeId)+1):records.length+1}</td>
        <td>{dayName(form.interview_date)}</td>
        <td>{dateLabel(form.interview_date)}</td>
        <td>{form.interview_time||'—'}</td>
        <td>{form.teacher_name||'—'}</td>
        <td>{form.topic||'—'}</td>
        <td className="actions-cell">
         <strong>محتوى اللقاء:</strong>
         <div style={{whiteSpace:'pre-wrap'}}>{form.notes||'—'}</div>
         <strong>الإجراءات والتوصيات:</strong>
         <div style={{whiteSpace:'pre-wrap'}}>{form.result||'—'}</div>
        </td>
       </tr></tbody>
      </table>
      <div className="official-signature-block"><div><strong>المرشد/ة التربوي/ة</strong><span>{profile?.full_name||'........................'}</span></div></div>
     </div></div>
    </div>
   </div>}
  </>}
 </Page>
}
