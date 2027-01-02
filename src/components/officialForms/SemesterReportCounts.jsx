import { getArabicError } from '../../utils/errorMessages';
import React,{useEffect,useMemo,useState} from 'react'
import { Button } from '../UI'
import { currentUser,currentProfile,requireSemesterReportClient } from '../../services/data'
import { listOfficialFormRecords, listOfficialActivityRecords } from '../../services/officialFormsApi'
import OfficialDocumentHeader from './OfficialDocumentHeader'

const MONTHS=[8,9,10,11,12,1,2,3,4,5,6]
const WEEKLY_ACTIVITY_TYPES=[
 'مقابلة مدير/ة','مقابلة معلم/ة','مقابلة أولياء أمور','مقابلة مؤسسات','مقابلة تدريب خريجي جامعات','مقابلة طالب',
 'اجتماع مدير/ة','اجتماع معلم/ة','اجتماع أولياء أمور',
 'اجتماع برلمان','تدريب برلمان','استشارة طلبة','مقابلة فردية مركزة','دراسة الحالة','ملف ساخن','حالة صحية',
 'غياب','تأخر','تسرّب','استراحة','دورة','إرشاد جماعي'
]

const GROUP_GUIDANCE_SUBTYPES = [
  'أكاديمي',
  'سلوكي',
  'نفسي/اجتماعي',
  'مهني',
  'قيمي',
]

const ACTIVITY_ICONS = {
  'الزيارات': '🚶',
  'النشرات الإرشادية': '📋',
  'الإذاعة الصباحية': '📢',
  'الندوات والمحاضرات وورش العمل': '🎓',
  'الملصقات الإرشادية': '🪧',
  'مجلة الحائط': '📰',
  'أنشطة تفريغ': '🎨',
  'التوجيه الجمعي': '👥',
  'التوجيه المهني': '🧭',
  'مقابلة تدريب خريجي جامعات': '🎓',
  'إرشاد جماعي': '🧭',
  'مقابلة مدير/ة': '🤝',
  'مقابلة معلم/ة': '👥',
  'مقابلة أولياء أمور': '👨‍👩‍👧',
  'مقابلة طالب': '🗣️',
  'مقابلة مؤسسات': '🏢',
  'اجتماع مدير/ة': '👔',
  'اجتماع معلم/ة': '👥',
  'اجتماع أولياء أمور': '👨‍👩‍👧',
  'اجتماع برلمان': '🏛️',
  'تدريب برلمان': '🎓',
  'استشارة طلبة': '💬',
  'مقابلة فردية مركزة': '🗣️',
  'دراسة الحالة': '📁',
  'ملف ساخن': '🔥',
  'حالة صحية': '🩺',
  'غياب': '📅',
  'تأخر': '⏰',
  'تسرّب': '⚠️',
  'استراحة': '☕',
  'دورة': '📚',
}

const SOURCE_DEFS=[
 {table:'group_sessions',label:'التوجيه الجمعي',dates:['session_date','meeting_date','activity_date','date','created_at'],grouped:true},
 {table:'guidance_sessions',label:'التوجيه المهني',dates:['session_date','guidance_date','activity_date','date','created_at']},
 {table:'interviews',label:'المقابلات',dates:['interview_date','meeting_date','date','created_at']},
]

const emptyCounts=()=>Object.fromEntries(MONTHS.map(m=>[m,{}]))
const parseDate=(row,keys)=>{
 for(const key of keys){
  const value=row?.[key]
  if(!value)continue
  const raw=String(value).trim()
  const iso=raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if(iso)return {month:Number(iso[2]),year:Number(iso[1])}
  const dmy=raw.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/)
  if(dmy)return {month:Number(dmy[2]),year:Number(dmy[3])}
  const date=new Date(value)
  if(!Number.isNaN(date.getTime()))return {month:date.getMonth()+1,year:date.getFullYear()}
 }
 return {month:null,year:null}
}
const cleanLabel=value=>String(value||'').replace(/\s*\(\d+\)\s*$/,'').trim()
const normalizeInterviewLabel=value=>{
 let label=cleanLabel(value)
 if(label==='مقابلة مع طالب')label='مقابلة طالب'
 const match=label.match(/^مقابلة مع (.+?) \((نفسية|سلوكية|تربوية)\)$/)
 return match?`مقابلة مع ${match[1]}`:label
}
const yearContains=(date,year)=>{
 if(!date.year||!year?.start_date||!year?.end_date)return true
 const start=new Date(year.start_date).getFullYear(),end=new Date(year.end_date).getFullYear()
 return date.year>=Math.min(start,end)&&date.year<=Math.max(start,end)
}

export default function SemesterReportCounts({academic,profile}){
 const years=academic.years||[],semesters=academic.semesters||[]
 const year=years.find(x=>x.is_active)||years[0]
 const semesterList=useMemo(()=>semesters.filter(s=>String(s.school_year_id)===String(year?.id)).sort((a,b)=>new Date(a.start_date||0)-new Date(b.start_date||0)),[semesters,year?.id])
 const [active,setActive]=useState(0)
 const [counts,setCounts]=useState(emptyCounts)
 const [planRows,setPlanRows]=useState([])
 const [recordId,setRecordId]=useState(null)
 const [busy,setBusy]=useState(false)
 const [loading,setLoading]=useState(false)
 const [message,setMessage]=useState('')
 const [previewSemester,setPreviewSemester]=useState(null)
 const selected=semesterList[active]
 const months=active===0?MONTHS.slice(0,5):MONTHS.slice(5)

const reportRows = planRows
  .filter(label => !GROUP_GUIDANCE_SUBTYPES.includes(label))
  .flatMap(label => [
    { key: label, label, isSub: false },
    ...GROUP_GUIDANCE_SUBTYPES.map(subtype => ({
      key: `${label}::${subtype}`,
      label: subtype,
      isSub: true,
    })),
  ])


 const load=async()=>{
  if(!selected||!year?.id||!profile?.id)return
  setLoading(true);setMessage('')
  try{
   let rows=[]
   try{rows=JSON.parse(localStorage.getItem('official-form-annual-plan')||'null')?.rows||[]}catch{}
   const fallback=[
    ...SOURCE_DEFS.filter(x=>x.table!=='interviews').map(x=>({'النشاط الاستراتيجي':x.label})),
 ...WEEKLY_ACTIVITY_TYPES.map(label=>({'النشاط الاستراتيجي':label}))
   ]
   const unique=new Map()
   ;const annualActivities = [
  'التوجيه الجمعي',
  'التوجيه المهني',
  'الزيارات',
  'النشرات الإرشادية',
  'الإذاعة الصباحية',
  'الندوات والمحاضرات وورش العمل',
  'الملصقات الإرشادية',
  'مجلة الحائط',
  'مقابلة طالب',
  'إرشاد جماعي',

  'أنشطة تفريغ',

]

;[...rows, ...fallback, ...annualActivities.map(label => ({'النشاط الاستراتيجي':label}))].forEach(row=>{
    const label=normalizeInterviewLabel(row['النشاط الاستراتيجي']||row.activity||row.label)
    if(label&&!unique.has(label))unique.set(label,{label})
   })
   GROUP_GUIDANCE_SUBTYPES.forEach(label=>unique.set(label,{label}))
const labels=[...unique.keys()].filter(label=>!['استراحة','دورة'].includes(label))
const parentIndex=labels.indexOf('إرشاد جماعي')
if(parentIndex!==-1)labels.splice(parentIndex+1,0,...GROUP_GUIDANCE_SUBTYPES)

   ;['استراحة','دورة'].forEach(label=>{if(unique.has(label))labels.push(label)})
   setPlanRows(labels)
   const next=emptyCounts()
   labels.forEach(label=>months.forEach(month=>{next[month][label]=0}))
   const client=requireSemesterReportClient()

   const add=(label,row,keys)=>{
    if(!unique.has(label))return
    const date=parseDate(row,keys)
    if(!months.includes(date.month)||!yearContains(date,year))return
    const ownerIds=['counselor_id','user_id','profile_id','created_by','entered_by'].map(k=>row?.[k]).filter(Boolean).map(String)
    if(ownerIds.length&&!ownerIds.includes(String(profile.id)))return
    if(row.school_id&&profile.school_id&&String(row.school_id)!==String(profile.school_id))return
    if(row.school_year_id&&String(row.school_year_id)!==String(year.id))return
    if(row.semester_id&&String(row.semester_id)!==String(selected.id))return
    if(next[date.month][label]!==undefined)next[date.month][label]++
   }
   await Promise.all(SOURCE_DEFS.filter(source=>!source.grouped).map(async source=>{
    try{
     const {data,error}=await client.from(source.table).select('*')
     if(error)throw error
     ;(data||[]).forEach(row=>{
      if(source.table==='interviews'){
     if(row.consultation_type==='مقابلة معلم/ة'){
          add('مقابلة معلم/ة',row,source.dates)
        }else{
          const person=String(row.person||row.person_type||row.interviewed_person||row.person_interviewed||row.interviewee||'').trim()
          const categories={
            'تغريد قدومي':'مقابلة مدير/ة',
            'ولي الأمر':'مقابلة أولياء أمور',
            'مؤسسات أخرى':'مقابلة مؤسسات',
            'تدريب خريجي الجامعات':'مقابلة تدريب خريجي جامعات',
            'طالب':'مقابلة طالب'
          }
          const label=person?categories[person]:'مقابلة طالب'
          if(label)add(label,row,source.dates)
        }
      }else add(source.label,row,source.dates)
     })
    }catch(e){console.warn(`تعذر قراءة ${source.table}`,e)}
   }))
   // احتساب جلسات التوجيه الجمعي المسجلة في ملف الجلسات
   const countedGroupSessionIds=new Set()
   try{
    const {data:groups,error:groupsError}=await client
     .from('group_counseling_groups')
     .select('id,counselor_id,school_id,school_year_id,semester_id')
     .eq('counselor_id',profile.id)
     .eq('school_id',profile.school_id)
     .eq('school_year_id',year.id)
     .eq('semester_id',selected.id)

    if(groupsError)throw groupsError

    const groupIds=(groups||[]).map(group=>String(group.id))
    if(groupIds.length){
     const groupMap=new Map(groups.map(group=>[String(group.id),group]))
     const {data:sessions,error:sessionsError}=await client
      .from('group_sessions')
      .select('id,group_id,session_date')
      .in('group_id',groupIds)

     if(sessionsError)throw sessionsError

     ;(sessions||[]).forEach(session=>{
      const group=groupMap.get(String(session.group_id))
      if(!group)return
      countedGroupSessionIds.add(String(group.id))
      add('التوجيه الجمعي',{
       session_date:session.session_date,
       counselor_id:group.counselor_id,
       school_id:group.school_id,
       school_year_id:group.school_year_id,
       semester_id:group.semester_id
      },['session_date'])
     })
    }
   }catch(error){
    console.warn('تعذر احتساب جلسات التوجيه الجمعي',error)
   }

   // احتساب الأنشطة الرسمية المستقلة حسب تاريخ التنفيذ
   try {
    const activityForms = [
     {formId:'visits',label:'الزيارات'},
     {formId:'newsletters',label:'النشرات الإرشادية'},
     {formId:'morning-radio',label:'الإذاعة الصباحية'},
     {formId:'seminars-workshops',label:'الندوات والمحاضرات وورش العمل'},
     {formId:'posters',label:'الملصقات الإرشادية'},
     {formId:'wall-magazine',label:'مجلة الحائط'}
    ]

    const officialRecords = await listOfficialFormRecords(
     activityForms.map(x=>x.formId),
     year.id,
     selected.id,
     profile.school_id
    )

    await Promise.all(officialRecords
     .filter(record=>String(record.counselor_id)===String(profile.id))
     .map(async record=>{
      const source=activityForms.find(x=>x.formId===record.form_id)
      if(!source)return

      try{
       const activities=await listOfficialActivityRecords(record.id,record.form_id)
       activities.forEach(activity=>{
        const row={
         ...(activity.activity_data||{}),
         counselor_id:record.counselor_id,
         school_id:record.school_id,
         school_year_id:record.school_year_id,
         semester_id:record.semester_id
        }
        add(source.label,row,['التاريخ'])
       })
      }catch(error){
       console.warn('تعذر قراءة أنشطة النموذج '+record.form_id,error)
      }
     })
    )
   }catch(error){
    console.warn('تعذر قراءة الأنشطة الرسمية المستقلة',error)
   }

   // احتساب أنشطة التفريغ من نموذج الفعاليات
   try {
    const {data: schoolEvents, error: eventsError} = await client
     .from('school_events')
     .select('event_date,counselor_id,school_id,school_year_id,semester_id')
     .eq('counselor_id', profile.id)
     .eq('school_id', profile.school_id)
     .eq('school_year_id', year.id)
     .eq('semester_id', selected.id)
    if(eventsError)throw eventsError
    ;(schoolEvents || []).forEach(event => {
     add('أنشطة تفريغ', event, ['event_date'])
    })
   } catch(error) {
    console.warn('تعذر احتساب أنشطة التفريغ من سجل الفعاليات', error)
   }

   // احتساب الاجتماعات الرسمية
   try {
    const meetingForms = [
     {formId:'meeting-principal',label:'اجتماع مدير/ة'},
     {formId:'meeting-teacher',label:'اجتماع معلم/ة'},
     {formId:'meeting-parents',label:'اجتماع أولياء أمور'}
    ]
    const meetingRecords = await listOfficialFormRecords(
     meetingForms.map(x=>x.formId),
     year.id,
     selected.id,
     profile.school_id
    )

    ;(meetingRecords||[])
     .filter(record=>String(record.counselor_id)===String(profile.id))
     .forEach(record=>{
      const source=meetingForms.find(x=>x.formId===record.form_id)
      if(!source)return

      const formData=record.form_data||{}
      let rows=Array.isArray(formData.rows)?formData.rows:[]

      if(!rows.length){
       const values=formData.values||{}
       const extracted=[]
       Object.entries(values).forEach(([key,value])=>{
        if(/^\d{4}-\d{1,2}-\d{1,2}$/.test(key) ||
           /^\d{1,2}[/-]\d{1,2}[/-]\d{4}$/.test(key)){
         if(String(value).includes('التاريخ'))extracted.push({date:key})
        }else if(String(key).includes('التاريخ') && typeof value==='string'){
         extracted.push({date:value})
        }
       })
       rows=extracted
      }

      rows.forEach(row=>{
       add(source.label,{
        ...row,
        counselor_id:record.counselor_id,
        school_id:record.school_id,
        school_year_id:record.school_year_id,
        semester_id:record.semester_id
       },['date','التاريخ'])
      })
     })
   }catch(error){
    console.warn('تعذر احتساب الاجتماعات الرسمية',error)
   }

   // احتساب لقاءات التوجيه المهني من النموذج الرسمي
try {
  const careerRecords = await listOfficialFormRecords(
    ['career-guidance-followup'],
    year.id,
    selected.id,
    profile.school_id
  )

  ;(careerRecords || [])
    .filter(record => String(record.counselor_id) === String(profile.id))
    .forEach(record => {
      const rows = Array.isArray(record.form_data?.rows)
        ? record.form_data.rows
        : []

      rows.forEach(row => {
        add('التوجيه المهني', {
          ...row,
          counselor_id: record.counselor_id,
          school_id: record.school_id,
          school_year_id: record.school_year_id,
          semester_id: record.semester_id
        }, ['date'])
      })
    })
} catch (error) {
  console.warn('تعذر احتساب لقاءات التوجيه المهني', error)
}

// احتساب الحالات الصحية من السجلات الرسمية، صف مستقل لكل حالة
   try {
    const healthRecords = await listOfficialFormRecords(
     ['health-cases'],
     year.id,
     selected.id,
     profile.school_id
    );

    (healthRecords || [])
     .filter(record => String(record.counselor_id) === String(profile.id))
     .forEach(record => {
      const healthRows = Array.isArray(record.form_data?.rows)
       ? record.form_data.rows
       : [];

      healthRows.forEach(row => {
       add('حالة صحية', {
        ...row,
        counselor_id: record.counselor_id,
        school_id: record.school_id,
        school_year_id: record.school_year_id,
        semester_id: record.semester_id
       }, ['التاريخ']);
      });
     });
   } catch (error) {
    console.warn('تعذر احتساب الحالات الصحية الرسمية', error);
   }

   // احتساب جميع بنود الجدول الأسبوعي دون استثناء الحالات
   try{
    const {data:weeklyPrograms,error:weeklyError}=await client
     .from('weekly_programs')
     .select('id,counselor_id,school_id,school_year_id,semester_id,weekly_program_items(id,activity_type,day_date,work_record_id,work_route,work_label)')
     .eq('counselor_id',profile.id)
     .eq('school_id',profile.school_id)
     .eq('school_year_id',year.id)
     .eq('semester_id',selected.id)
    if(weeklyError)throw weeklyError
    ;(weeklyPrograms||[]).forEach(program=>{
     ;(program.weekly_program_items||[]).forEach(item=>{
      const activityType=String(item.activity_type||'').trim()
      const groupGuidanceTypes=['حصة توجيه جمعي','جلسة جمعي']

      if(groupGuidanceTypes.includes(activityType)){
       const linkedRecordId=String(item.work_record_id||'')
       if(linkedRecordId&&countedGroupSessionIds.has(linkedRecordId))return
       add('التوجيه الجمعي',{
        day_date:item.day_date,
        counselor_id:program.counselor_id,
        school_id:program.school_id,
        school_year_id:program.school_year_id,
        semester_id:program.semester_id
       },['day_date'])
       return
      }

      if(['استراحة','دورة'].includes(activityType)||activityType==='حالة صحية'||!WEEKLY_ACTIVITY_TYPES.includes(activityType))return
      add(activityType,{
       day_date:item.day_date,
       counselor_id:program.counselor_id,
       school_id:program.school_id,
       school_year_id:program.school_year_id,
       semester_id:program.semester_id
      },['day_date'])
     })
    })
   }catch(error){
    console.warn('تعذر قراءة أنشطة الجدول الأسبوعي',error)
   }
   const {data,error}=await client.from('semester_reports').select('id,monthly_counts').eq('counselor_id',(await currentUser()).id).eq('school_year_id',year.id).eq('semester_id',selected.id).maybeSingle()
if(error)throw error
const savedCounts=data?.monthly_counts||{}
const merged={...next}
for(const month of MONTHS){
  merged[month]={...next[month]}
  for(const label of ['استراحة','دورة']){
    if(savedCounts[month]?.[label]!==undefined){
      merged[month][label]=Number(savedCounts[month][label])||0
    }
  }
}
setCounts(merged)
setRecordId(data?.id||null)
  }catch(e){console.error('Semester report load error:',e);setMessage(e?.message||getArabicError(e, 'تعذر تحميل بيانات التقرير الفصلي.'))}
  finally{setLoading(false)}
 }
 useEffect(()=>{load()},[selected?.id,year?.id,profile?.id])

 const total=label=>months.reduce((sum,month)=>sum+Number(counts[month]?.[label]||0),0)
 const yearName=year?.name||year?.academic_year||'—'
 const schoolName=profile?.schools?.name||'—'
 const directorateName=profile?.directorates?.name||'—'
 const openOfficialPreview=async index=>{
  if(index===active){await load();setPreviewSemester(index)}
  else{setLoading(true);setActive(index);setPreviewSemester(index)}
 }
 const save=async()=>{
  if(!selected||!year?.id){setMessage('يرجى التأكد من إعداد السنة والفصل الدراسي.');return}
  setBusy(true);setMessage('')
  try{
   const client=requireSemesterReportClient(),user=await currentUser(),p=profile||await currentProfile()
   if(!user?.id||!p?.school_id)throw new Error('تعذر تحديد حساب المرشد أو المدرسة.')
   const payload={counselor_id:user.id,school_id:p.school_id,school_year_id:year.id,semester_id:selected.id,monthly_counts:counts}
   if(recordId){const r=await client.from('semester_reports').update(payload).eq('id',recordId).select('id').single();if(r.error)throw r.error}
   else{const r=await client.from('semester_reports').insert(payload).select('id').single();if(r.error)throw r.error;setRecordId(r.data.id)}
   setMessage('تم حفظ ملخص التقرير الفصلي بنجاح.')
  }catch(e){setMessage(getArabicError(e, 'تعذر حفظ التقرير.'))}
  finally{setBusy(false)}
 }
 if(!semesterList.length)return <div className="official-entry-card"><p>لا توجد فصول دراسية مرتبطة بالسنة النشطة. يرجى مراجعة إعدادات السنة والفصول.</p></div>
 return <div className="official-entry-card" dir="rtl">
  <div className="official-entry-section-title"><div><strong>إحصائيات الإنجاز الشهري</strong><span>تُحتسب الأعداد تلقائياً من سجلات الأنشطة المسجلة، وتُطابق أسماء البنود مع الخطة السنوية.</span></div></div>
  <div className="semester-report-semester-actions">{semesterList.slice(0,2).map((s,i)=><div className="semester-report-semester-action" key={s.id}><button type="button" onClick={()=>setActive(i)} className={active===i?'is-active':''}>{i===0?'الفصل الأول':'الفصل الثاني'}</button><Button variant="secondary" onClick={()=>openOfficialPreview(i)}>عرض النموذج الرسمي</Button></div>)}</div>
  <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:10}}><Button variant="secondary" onClick={load} disabled={loading}>{loading?'جارٍ التحديث...':'تحديث الأعداد'}</Button>{loading&&<span>جارٍ احتساب السجلات...</span>}</div>
  <div className="semester-report-table-wrap"><table className="official-entry-table semester-report-grid"><thead><tr><th className="semester-report-activity">النشاط الاستراتيجي/الشهر</th>{months.map(m=><th key={m}>{m}</th>)}<th>المجموع</th></tr></thead><tbody>
{reportRows.map(row => {
  const label = row.label
  return <tr key={row.key}
    className={`${label==="الزيارات"&&!row.isSub?"semester-report-visits":""} ${label==="إرشاد جماعي"&&!row.isSub?"semester-report-guidance-total":""} ${row.isSub&&label==="أكاديمي"?"semester-report-group-boundary semester-report-group-first":""} ${row.isSub&&label==="قيمي"?"semester-report-group-last":""}`}>
    <th className={`semester-report-activity ${row.isSub?"semester-report-subrow":""}`}>
      <span className={row.isSub ? "" : "semester-report-main-label"}>
        {!row.isSub && <span className="semester-report-main-icon" aria-hidden="true">{ACTIVITY_ICONS[label] || '📌'}</span>}
        {label}
      </span>
    </th>
    {months.map(m=><td key={m}>
      {!row.isSub && ['استراحة','دورة'].includes(label)
        ? <input type="number" min="0" step="1"
            aria-label={`${label} شهر ${m}`}
            value={counts[m]?.[label]??0}
            onChange={e=>setCounts(prev=>({...prev,[m]:{...prev[m],[label]:e.target.value===''?'':Math.max(0,Math.floor(Number(e.target.value)||0))}}))}
            style={{width:65,textAlign:'center'}}/>
        : (row.isSub ? 0 : (counts[m]?.[label]??0))}
    </td>)}
    <td className="semester-report-total">{row.isSub ? 0 : total(label)}</td>
  </tr>
})}
</tbody><tfoot><tr><th className="semester-report-activity">مجموع جميع البنود</th><td colSpan={months.length+1} className="semester-report-total">{planRows.filter(label=>!GROUP_GUIDANCE_SUBTYPES.includes(label)).reduce((sum,label)=>sum+total(label),0)}</td></tr></tfoot></table></div>
  <div style={{display:'flex',alignItems:'center',gap:12,marginTop:14,flexWrap:'wrap'}}><Button onClick={save} disabled={busy||loading}>{busy?'جارٍ الحفظ...':'حفظ ملخص التقرير'}</Button>{message&&<span role="status" style={{color:message.startsWith('تم')?'#15803d':'#b45309'}}>{message}</span>}</div>
  {previewSemester!==null&&!loading&&<div className="semester-report-preview-overlay" role="dialog" aria-modal="true" aria-label="النموذج الرسمي للتقرير الفصلي"><div className="semester-report-preview-toolbar"><strong>النموذج الرسمي — {previewSemester===0?'الفصل الأول':'الفصل الثاني'}</strong><div><Button onClick={()=>window.print()}>طباعة / PDF</Button><Button variant="secondary" onClick={()=>setPreviewSemester(null)}>إغلاق</Button></div></div><div className="semester-report-official-paper"><OfficialDocumentHeader profile={profile}/><div className="semester-report-official-heading"><h1>نموذج التقرير الفصلي حول إنجازات العمل في الخطة</h1><p>للعام الدراسي {yearName} — {previewSemester===0?'الفصل الأول':'الفصل الثاني'}</p></div><table className="semester-report-official-table"><thead><tr><th>النشاط الاستراتيجي/الشهر</th>{(previewSemester===0?MONTHS.slice(0,5):MONTHS.slice(5)).map(m=><th key={m}>{m}</th>)}<th>المجموع</th></tr></thead><tbody>
{reportRows.map(row => {
  const label = row.label
  const previewMonths = previewSemester===0?MONTHS.slice(0,5):MONTHS.slice(5)
  return <tr key={row.key}
    className={`${label==="الزيارات"&&!row.isSub?"semester-report-visits":""} ${label==="إرشاد جماعي"&&!row.isSub?"semester-report-guidance-total":""} ${row.isSub&&label==="أكاديمي"?"semester-report-group-boundary semester-report-group-first":""} ${row.isSub&&label==="قيمي"?"semester-report-group-last":""}`}>
    <th className={row.isSub?"semester-report-subrow":""}>
      <span className={row.isSub ? "" : "semester-report-main-label"}>
        {!row.isSub && <span className="semester-report-main-icon" aria-hidden="true">{ACTIVITY_ICONS[label] || '📌'}</span>}
        {label}
      </span>
    </th>
    {previewMonths.map(m=><td key={m}>{row.isSub ? 0 : (counts[m]?.[label]??0)}</td>)}
    <td>{row.isSub ? 0 : previewMonths.reduce((sum,m)=>sum+Number(counts[m]?.[label]||0),0)}</td>
  </tr>
})}
</tbody><tfoot><tr><th>مجموع جميع البنود</th><td colSpan={(previewSemester===0?MONTHS.slice(0,5):MONTHS.slice(5)).length+1}>{planRows.filter(label=>!GROUP_GUIDANCE_SUBTYPES.includes(label)).reduce((sum,label)=>sum+(previewSemester===0?MONTHS.slice(0,5):MONTHS.slice(5)).reduce((sub,m)=>sub+Number(counts[m]?.[label]||0),0),0)}</td></tr></tfoot></table><div className="semester-report-signatures"><div><strong>اسم وتوقيع المرشد/ة التربوي/ة</strong><span>{profile?.full_name||'........................'}</span></div><div><strong>اسم وتوقيع مدير/ة المدرسة</strong><span>{profile?.manager_name||'........................'}</span></div></div></div></div>}
 </div>
}
