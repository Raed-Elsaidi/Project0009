import { getArabicError } from '../utils/errorMessages';
import React,{useEffect,useMemo,useState}from'react'

import{useParams,useLocation,useNavigate}from'react-router-dom'

import{Page,Card,Button,ErrorNotice}from'../components/UI'

import{Maximize2,Printer,Save,X,Plus,History,Eye,Trash2,Edit}from'lucide-react'

import{currentProfile,listActiveAcademicData,requireSemesterReportClient,listSchoolsByDirectorate,listStudents,listConsultationStudents,listParliamentStudents,getSchoolManagerName,listDirectorateInterviewRecords}from'../services/data'

import{listOfficialFormRecords,saveOfficialFormRecord,deleteOfficialFormRecord,listSchoolTeachers,listHotCases,saveHotCase}from'../services/officialFormsApi'

import MeetingFollowupEntry,{createMeetingRow}from'../components/officialForms/MeetingFollowupEntry'

import MeetingFollowupPreview from'../components/officialForms/MeetingFollowupPreview'

import GenericOfficialForm,{GenericOfficialPreview,FORM_CONFIGS}from'../components/officialForms/GenericOfficialForm'

import ParliamentTeamTraining,{ParliamentTeamTrainingPreview}from'../components/officialForms/ParliamentTeamTraining'

import SemesterReportCounts from '../components/officialForms/SemesterReportCounts'

import GroupAssessment from '../components/officialForms/GroupAssessment'

import GroupCounselingPlan from '../components/officialForms/GroupCounselingPlan'

import GuidanceMeetingsFollowupEntry from '../components/officialForms/GuidanceMeetingsFollowupEntry'

import GuidanceMeetingsFollowupPreview from '../components/officialForms/GuidanceMeetingsFollowupPreview'



const forms=[

 ['meeting-followup','نموذج متابعة المقابلات',[1],'ملف المقابلات'],['meeting-summary','نموذج رصد المقابلات',[1],'ملف المقابلات'],['case-study','نموذج دراسة حالة',[2],'ملف شؤون الطلبة'],['hot-cases-monitor','نموذج رصد الحالات الساخنة',[3],'ملف شؤون الطلبة'],['hot-case-notice','نموذج إعلام عن ملف ساخن',[4],'ملف شؤون الطلبة'],['student-issues-monitor','نموذج رصد المشكلات وقضايا الطلبة داخل وخارج المدرسة',[5,6],'ملف شؤون الطلبة'],['student-consultations','نموذج المقابلات والاستشارات الطلابية',[6],'ملف الاستشارات'],['consultations-monitor','نموذج رصد الاستشارات والمقابلات الطلابية',[7],'ملف الاستشارات'],['repeated-absence','نموذج رصد حالات الغياب المتكرر',[8],'ملف الغياب'],['absence-followup','نموذج متابعة غياب الطالب',[9],'ملف الغياب'],['repeated-lateness','نموذج رصد التأخر الصباحي المتكرر',[9,10],'ملف التأخر الصباحي'],['lateness-followup','نموذج متابعة التأخر الصباحي المتكرر',[10],'ملف التأخر الصباحي'],['dropout-monitor','نموذج رصد حالات التسرب',[11,12],'ملف التسرب'],['dropout-followup','نموذج متابعة التسرب',[12],'ملف التسرب'],['hot-cases-school','نموذج رصد الحالات الساخنة الفصلي – المدرسة',[13],'الحالات الساخنة'],['hot-cases-directorate','نموذج رصد الحالات الساخنة الفصلي – المديرية',[14],'الحالات الساخنة'],['activities-monitor','نموذج رصد الأنشطة',[15],'ملف الأنشطة'],['visits','نموذج الزيارات',[15],'ملف الأنشطة'],['newsletters','نموذج النشرات الإرشادية',[16],'ملف الأنشطة'],['morning-radio','نموذج الإذاعة الصباحية',[17],'ملف الأنشطة'],['seminars-workshops','نموذج الندوات والمحاضرات وورش العمل',[18],'ملف الأنشطة'],['wall-magazine','نموذج مجلة الحائط',[19],'ملف الأنشطة'],['group-session-summary','نموذج تلخيص الجلسات الجماعية',[19],'ملف الإرشاد الجماعي'],['group-session-details','نموذج ملخص جلسات الإرشاد الجماعي للمجموعة',[20],'ملف الإرشاد الجماعي'],['group-counseling-plan','نموذج الإرشاد الجماعي',[],'ملف الإرشاد الجماعي'],['group-sessions-monitor','نموذج رصد عدد جلسات الإرشاد الجماعي',[21],'ملف الإرشاد الجماعي'],['guidance-meetings-followup','نموذج متابعة لقاءات التوجيه الجمعي',[22],'ملف التوجيه الجمعي'],['guidance-meetings-monitor','نموذج رصد لقاءات التوجيه الجمعي',[22],'ملف التوجيه الجمعي'],['weekly-program-form','نموذج البرنامج اليومي/الأسبوعي لعمل المرشد/ة التربوي/ة',[23],'الملف الإداري'],['annual-plan','نموذج الخطة السنوية المعتمدة',[24],'الملف الإداري'],['plan','نموذج الخطة',[25],'الملف الإداري'],['semester-report','التقرير الفصلي حول إنجازات العمل في الخطة',[26,27,28],'الملف الإداري'],['career-guidance-monitor','نموذج رصد لقاءات التوجيه المهني',[],'ملف التوجيه المهني'],['career-guidance-followup','نموذج متابعة لقاءات التوجيه المهني',[],'ملف التوجيه المهني'],['parliament-plan','خطة البرلمان',[],'ملف البرلمان'],['parliament-members','أسماء أعضاء البرلمان',[],'ملف البرلمان'],['parliament-team-meetings','اجتماعات فريق البرلمان',[],'ملف البرلمان'],['parliament-team-training','تدريب الفريق',[],'ملف البرلمان'],['parliament-achievements','إنجازات البرلمان',[],'ملف البرلمان'],['health-cases','نموذج رصد الحالات الصحية',[],'ملف الاستشارات'],['meeting-principal','نموذج اجتماعات مدير/ة المدرسة',[],'ملف الاجتماعات'],['meeting-teacher','نموذج اجتماعات المعلمين',[],'ملف الاجتماعات'],['meeting-parents','نموذج اجتماعات أولياء الأمور',[],'ملف الاجتماعات'],['posters','نموذج الملصقات الإرشادية',[],'ملف الأنشطة']

]

const DIRECTORATE_REPORT_FORM_IDS=[
'case-study','hot-cases-monitor','hot-case-notice',
'student-issues-monitor','student-consultations',
'consultations-monitor','health-cases'
]

const dayName=d=>{const x=new Date(`${d}T00:00:00`);return Number.isNaN(x.getTime())?'':['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'][x.getDay()]}

const today=new Date().toISOString().slice(0,10)

const GUIDANCE_FOLLOWUP_IDS=['guidance-meetings-followup','career-guidance-followup']

const blankGuidanceRow=()=>({date:'',period:'',grade_id:'',section_id:'',grade:'',section:'',topic:'',objectives:'',activities:'',attachments:[],notes:''})

// Keep older locally saved rows readable when switching to the unified follow-up layout.

const normalizeGuidanceRow=row=>({

 ...row,

 date:row.date??row['اليوم/التاريخ']??row['التاريخ']??'',

 period:row.period??row['الحصة']??'',

 grade_id:row.grade_id??'',section_id:row.section_id??'',

 grade:row.grade??row['الصف']??'',section:row.section??row['الشعبة']??'',

 topic:row.topic??row['الموضوع']??'',objectives:row.objectives??row['الأهداف']??'',

 activities:row.activities??row['الأنشطة']??row['الإجراءات']??'',

 notes:row.notes??row['ملاحظات']??row['التوصيات']??''

})



const ANNUAL_MONTHS=[9,10,11,12,1,2,3,4,5]

const ANNUAL_SOURCES=[

 {table:'group_sessions',label:'إرشاد جماعي',dates:['session_date','meeting_date','activity_date','date','created_at'],grouped:true},

 {table:'guidance_sessions',label:'التوجيه المهني',dates:['session_date','guidance_date','activity_date','date','created_at']},

 {table:'consultations',label:'استشارات طلابية',dates:['consultation_date','created_at']},

 {table:'parliament_team_meetings',label:'اجتماعات البرلمان الطلابي',dates:['meeting_date','session_date','date','created_at']},

 {table:'focused_interview_followups',label:'رصد ومتابعة المقابلات الفردية المركزة',dates:['interview_date','followup_date','meeting_day','date','created_at']},

 {table:'interviews',label:'المقابلات',dates:['interview_date','meeting_date','date','created_at']},

 {table:'principal_meetings',label:'اجتماعات مدير/ة المدرسة',dates:['meeting_date','date','created_at']},

 {table:'teacher_meetings',label:'اجتماعات المعلمين',dates:['meeting_date','date','created_at']},

 {table:'parent_meetings',label:'اجتماعات أولياء الأمور',dates:['meeting_date','date','created_at']},

 {table:'school_events',label:'الفعاليات',dates:['event_date','created_at']}

]

const annualDate=(row,keys)=>{

 for(const key of keys){

  const v=row?.[key];if(!v)continue

  const raw=String(v).trim()

  const iso=raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)

  if(iso)return {month:+iso[2],year:+iso[1]}

  const dmy=raw.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/)

  if(dmy)return {month:+dmy[2],year:+dmy[3]}

  const d=new Date(v)

  if(!Number.isNaN(d.getTime()))return {month:d.getMonth()+1,year:d.getFullYear()}

 }

 return {month:null,year:null}

}



const semesterForDate=(date,semesters,yearId)=>{

 const month=Number(String(date||'').split('-')[1])

 const type=month>=8&&month<=12?'FIRST':month>=1&&month<=6?'SECOND':''

 if(!type)return ''

 return (semesters||[]).find(x=>

  String(x.type||'').toUpperCase()===type&&

  String(x.school_year_id)===String(yearId)

 )?.id||''

}



export default function OfficialForms(){

 const{formId='meeting-followup'}=useParams();const location=useLocation();const navigate=useNavigate();const previewOnly=location.pathname.endsWith('/official')||new URLSearchParams(location.search).get('preview')==='1';const selected=useMemo(()=>forms.find(f=>f[0]===formId)||forms[0],[formId]);const[id,title]=selected

 const[showPreview,setShowPreview]=useState(previewOnly),[notice,setNotice]=useState(''),[profile,setProfile]=useState(null),[academic,setAcademic]=useState({years:[],semesters:[],grades:[]}),[schoolSections,setSchoolSections]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState('')

 const[directorateMeetingRecords,setDirectorateMeetingRecords]=useState([]);
const[directorateFormRecords,setDirectorateFormRecords]=useState([]);const[activityRecordIds,setActivityRecordIds]=useState({});const[activeMeetingRecordId,setActiveMeetingRecordId]=useState(null), [deleteTarget,setDeleteTarget]=useState(null),[meetingRecords,setMeetingRecords]=useState([]),[showMeetingHistory,setShowMeetingHistory]=useState(false),[viewingHistorical,setViewingHistorical]=useState(false)

 const[annualPlanRecordId,setAnnualPlanRecordId]=useState(null)
 const[groupSessionDeleteTarget,setGroupSessionDeleteTarget]=useState(null)

 const[teachers,setTeachers]=useState([])

 const[students,setStudents]=useState([])

 const initial=useMemo(()=>({school_year_id:'',semester_id:'',rows:[createMeetingRow(today,dayName(today))],values:{}}),[]);const[form,setForm]=useState(initial);
const isIndependentActivityForm = ['visits','newsletters','morning-radio','seminars-workshops','wall-magazine','posters'].includes(id);
const currentRecordId = isIndependentActivityForm
  ? (activityRecordIds[id] || null)
  : activeMeetingRecordId;
const setCurrentRecordId = value => {
  if (isIndependentActivityForm) {
    setActivityRecordIds(prev => ({
      ...prev,
      [id]: typeof value === 'function' ? value(prev[id] || null) : value
    }));
    return;
  }
  setActiveMeetingRecordId(value);
};
const documentProfile=useMemo(()=>{const snap=form?._document_snapshot;if(!snap)return profile;return {...profile,full_name:snap.counselor_name||profile?.full_name,manager_name:snap.manager_name||profile?.manager_name}},[profile,form?._document_snapshot])

 const isGuidanceFollowup=GUIDANCE_FOLLOWUP_IDS.includes(id)

 // Hot-case records are entered once on the Hot Cases screen and reused by every official form.

 useEffect(()=>{

  const record=location.state?.hotCaseRecord
  if(id==='hot-cases-monitor'){
    setForm(prev=>({
      ...initial,
      school_year_id:prev.school_year_id||'',
      semester_id:prev.semester_id||''
    }));
    setActiveMeetingRecordId(null);
    setViewingHistorical(false);
    setShowPreview(false);
    setShowMeetingHistory(false);
    setError('');
    return;
  }

  if(!record||!['hot-cases-monitor','hot-case-notice','hot-cases-school','hot-cases-directorate'].includes(id))return

  const source=record.form_data?.values||{}

  const shared={

   'الرقم':source['الرقم']||'',

   'رمز الطالب':source['رمز الطالب']||'',

   'الصف':source['الصف']||'',

   'تاريخ':source['تاريخ']||'',

   'المشكلة':source['المشكلة']||'',

   'تصنيف الحالة':source['تصنيف الحالة']||'',

   'جهة تحويل الحالة':source['جهة تحويل الحالة']||'',

   'الإجراءات/المتابعة':source['الإجراءات/المتابعة']||'',

   'ملاحظات':source['ملاحظات']||''

  }

  const row={

   ...shared,

   'جهة التحويل':shared['جهة تحويل الحالة'],

   'عدد الحالات':'1',

   'نوع المشكلة':shared['تصنيف الحالة']||shared['المشكلة'],

   'الإجراءات':shared['الإجراءات/المتابعة']

  }

  const nextForm={

   school_year_id:record.school_year_id||'',

   semester_id:record.semester_id||'',

   values:{

    'اسم الطالب':source['اسم الطالب']||'',

    'الصف والشعبة':[source['الصف'],source['الشعبة']].filter(Boolean).join(' / '),

    'تاريخ الحالة':shared['تاريخ'],

    'وصف المشكلة':shared['المشكلة'],

    'الإجراءات المتخذة':shared['الإجراءات/المتابعة'],

    'جهة التحويل':shared['جهة تحويل الحالة'],

    'ملاحظات':shared['ملاحظات']

   },

   rows:[id==='hot-cases-school'?{

    'الرقم':shared['الرقم'],'رمز الطالب':shared['رمز الطالب'],'الصف':shared['الصف'],

    'عدد الحالات':'1','نوع المشكلة':row['نوع المشكلة'],'الإجراءات':row['الإجراءات']

   }:row]

  }

  setForm(nextForm)

  setShowPreview(true)

  setViewingHistorical(id!=='hot-case-notice')

  setError('')

 },[id,location.key])

 useEffect(()=>{

  if(!isGuidanceFollowup)return

  try{

   const raw=localStorage.getItem(`official-form-${id}`)

   const saved=raw?JSON.parse(raw):null

   setForm(prev=>({

    ...prev,

    ...(saved||{}),

    rows:saved?.rows?.length?saved.rows.map(normalizeGuidanceRow):[blankGuidanceRow()],

    values:saved?.values||{}

   }))

  }catch{setForm(prev=>({...prev,rows:[blankGuidanceRow()],values:{}}))}

 },[id,isGuidanceFollowup])

 useEffect(()=>{let alive=true;(async()=>{

if(id!=='parliament-members'||!profile?.school_id)return

try{

const records=await listOfficialFormRecords(['parliament-members'],'','',profile.school_id)

if(!alive)return

if(records?.length){

const record=records[0]

setForm(record.form_data||initial)

setActiveMeetingRecordId(record.id)

}else{

setActiveMeetingRecordId(null)

}

setViewingHistorical(false)

}catch(e){if(alive)setError(getArabicError(e, 'تعذر تحميل أعضاء البرلمان المحفوظين.'))}

})()

return()=>{alive=false}

},[id,profile?.school_id])



useEffect(()=>{
 let alive=true;
 (async()=>{
  if(id!=='meeting-followup'||profile?.role!=='DIRECTORATE'){
   return;
  }
  try{
   const records=await listDirectorateInterviewRecords(
    form.school_year_id||'',
    form.semester_id||''
   );
   if(alive)setDirectorateMeetingRecords(records||[]);
  }catch(e){
   if(alive)setError(getArabicError(e,'تعذر تحميل مقابلات مدارس المديرية.'));
  }
 })();
 return()=>{alive=false};
},[id,profile?.role,form.school_year_id,form.semester_id]);


useEffect(()=>{
 let alive=true;
 (async()=>{
  if(profile?.role!=='DIRECTORATE' ||
     !DIRECTORATE_REPORT_FORM_IDS.includes(id)){
   if(alive)setDirectorateFormRecords([]);
   return;
  }
  try{
   const records=await listOfficialFormRecords(DIRECTORATE_REPORT_FORM_IDS,'','');
   if(alive)setDirectorateFormRecords(records||[]);
    console.log('DIRECTORATE REPORT DEBUG:', {
     currentForm: id,
     role: profile?.role,
     fetchedCount: records?.length,
     fetchedFormIds: [...new Set((records||[]).map(r=>r.form_id))],
     fetchedSchoolIds: [...new Set((records||[]).map(r=>r.school_id))],
     selectedSchoolId: profile?.school_id,
     sample: (records||[]).slice(0,2)
    });
  }catch(error){
   console.error('DIRECTORATE FORMS REPORT ERROR:',error);
   if(alive)setDirectorateFormRecords([]);
  }
 })();
 return()=>{alive=false};
},[id,profile?.role,form.school_year_id,form.semester_id]);

useEffect(()=>{let alive=true;(async()=>{if(!['case-study','consultations-monitor','health-cases','dropout-followup','parliament-members','parliament-team-training','hot-case-notice'].includes(id)||!profile?.school_id){setStudents([]);return}try{const rows=id==='parliament-members'?await listParliamentStudents(profile.school_id):['consultations-monitor','hot-case-notice'].includes(id)?await listConsultationStudents(profile.school_id):await listStudents(profile.school_id);if(alive)setStudents(rows||[])}catch(e){if(alive)setError(getArabicError(e, 'تعذر تحميل قائمة الطلاب.'))}})();return()=>{alive=false}},[id,profile?.school_id])

 useEffect(()=>{let alive=true;(async()=>{
 if(!['case-study','consultations-monitor','health-cases','dropout-followup','parliament-team-training','hot-cases-monitor','group-session-summary'].includes(id)||!profile?.school_id){if(alive)setMeetingRecords([]);return}
 try{
  if(id==='hot-cases-monitor'){
   const rows=await listHotCases(form.school_year_id||'',form.semester_id||'',profile.school_id)
   const records=rows.map(r=>({ ...r,form_data:{school_year_id:r.school_year_id,semester_id:r.semester_id,values:{
    'student_id':r.student_id||'',
    'اسم الطالب':r.student?.full_name||'',
    'رمز الطالب':r.student?.student_code||'',
    'الصف':r.student?.grades?.name||'',
    'الشعبة':r.student?.sections?.name||'',
    'تاريخ':r.referral_date||'',
    'المشكلة':r.problem||'',
    'تصنيف الحالة':r.legacy_category||r.category?.name||'',
    'جهة تحويل الحالة':r.referral_source||'',
    'الإجراءات/المتابعة':r.procedures||'',
    'ملاحظات':r.notes||''
   }}}))
   if(alive)setMeetingRecords(records)
  }else{
   const records=await listOfficialFormRecords([id],form.school_year_id||'',form.semester_id||'',profile.school_id)
   if(alive)setMeetingRecords(records||[])
  }
 }catch(e){if(alive)setError(getArabicError(e,'تعذر تحميل السجلات المحفوظة.'))}
})();return()=>{alive=false}},[id,profile?.school_id,form.school_year_id,form.semester_id])

 useEffect(()=>{

  if(!['guidance-meetings-followup','career-guidance-followup'].includes(id)||!profile?.id||!profile?.school_id||!form.school_year_id)return

  let alive=true

  ;(async()=>{

    try{

      const records=await listOfficialFormRecords([id],form.school_year_id||'',form.semester_id||'',profile.school_id)

      if(!alive)return

      const sorted=[...(records||[])].sort((a,b)=>String(b.updated_at||b.created_at||'').localeCompare(String(a.updated_at||a.created_at||'')))

      setMeetingRecords(sorted)

      if(sorted.length){

        const saved=sorted[0]

        setForm(saved.form_data||{...initial,school_year_id:form.school_year_id,semester_id:form.semester_id})

        setActiveMeetingRecordId(saved.id)

      }else{

        setActiveMeetingRecordId(null)

      }

      setViewingHistorical(false)

    }catch(e){

      if(alive)setError(getArabicError(e, 'تعذر تحميل سجلات التوجيه الجمعي من قاعدة البيانات.'))

    }

  })()

  return()=>{alive=false}

},[id,profile?.id,profile?.school_id,form.school_year_id,form.semester_id])

useEffect(()=>{if(!notice)return;const timer=window.setTimeout(()=>setNotice(''),2000);return()=>window.clearTimeout(timer)},[notice])



useEffect(()=>{

  if(!profile?.school_id || !form.school_year_id ||

     isGuidanceFollowup ||

     ['parliament-members','hot-case-notice','annual-plan',

      'meeting-principal','meeting-teacher','meeting-parents',

      'group-counseling-plan','group-session-details','group-session-summary','semester-report',

      'case-study','consultations-monitor','health-cases',

      'dropout-followup','parliament-team-training','hot-cases-monitor'].includes(id)) return;



  let alive = true;

  (async()=>{

    try{

      const records = await listOfficialFormRecords(

        [id], form.school_year_id, form.semester_id || '', profile.school_id

      );

      if(!alive) return;



      const sorted = [...(records || [])].sort((a,b)=>

        String(b.updated_at || b.created_at || '')

          .localeCompare(String(a.updated_at || a.created_at || ''))

      );



      if(sorted.length){

        setForm(prev=>({...prev,...sorted[0].form_data,

          school_year_id:form.school_year_id}));

        setCurrentRecordId(sorted[0].id);

        return;

      }



      const key = `official-form-${id}-${profile.school_id}-${form.school_year_id}`;

      const raw = localStorage.getItem(key);

      if(raw){

        const legacy = JSON.parse(raw);

        if(legacy && typeof legacy === 'object' && !Array.isArray(legacy)){

          const migrated = {...legacy,

            school_year_id:form.school_year_id,

            semester_id:legacy.semester_id || form.semester_id || ''};



          const saved = await saveOfficialFormRecord({

            formId:id, profile, form:migrated

          });

          if(!alive) return;



          const verified = await listOfficialFormRecords(

            [id], form.school_year_id, migrated.semester_id, profile.school_id

          );

          if(!alive) return;



          if(saved?.id && verified?.some(r=>r.id === saved.id)){

            setForm(migrated);

            setCurrentRecordId(saved.id);

            localStorage.removeItem(key);

            setNotice('تم نقل البيانات القديمة إلى قاعدة البيانات بنجاح.');

          }

        }

      }

    }catch(e){

      if(alive) setError(getArabicError(e, 'تعذر تحميل بيانات النموذج من قاعدة البيانات.'));

    }

  })();



  return ()=>{alive=false};

},[id,profile?.school_id,form.school_year_id,form.semester_id,isGuidanceFollowup]);



 useEffect(()=>{let alive=true;(async()=>{try{const[p,a]=await Promise.all([currentProfile(),listActiveAcademicData()]);if(!alive)return;let effectiveProfile=p;

const params=new URLSearchParams(location.search);

const selectedSchoolId=params.get('school_id');

const selectedYearId=params.get('school_year_id');

const selectedCounselorName=params.get('counselor_name');



if(selectedSchoolId&&p?.role==='DIRECTORATE'){

  if(!p.directorate_id){

    throw new Error('لا توجد مديرية مرتبطة بحسابك.');

  }



  const schoolRows=await listSchoolsByDirectorate(p.directorate_id);

  const selectedSchool=schoolRows.find(

    x=>String(x.id)===String(selectedSchoolId)

  );



  if(!selectedSchool){

    throw new Error('غير مسموح لك بفتح نماذج مدرسة خارج مديريتك.');

  }



  const managerName=await getSchoolManagerName(selectedSchool.id);

  effectiveProfile={

    ...p,

    school_id:selectedSchool.id,

    schools:selectedSchool,

    manager_name:managerName,

    full_name:selectedCounselorName||p.full_name

  };

}if(!alive)return;setProfile(effectiveProfile);setAcademic(a||{years:[],semesters:[],grades:[]});const y=(a?.years||[]).find(x=>String(x.id)===String(selectedYearId))||(a?.years||[]).find(x=>x.is_active)||(a?.years||[])[0];const month=new Date().getMonth()+1;const type=month>=8&&month<=12?'FIRST':month>=1&&month<=6?'SECOND':'';const sem=type?(a?.semesters||[]).find(s=>String(s.school_year_id)===String(y?.id)&&String(s.type||'').toUpperCase().includes(type)):null;setForm(v=>{const current=(a?.semesters||[]).find(s=>String(s.id)===String(v.semester_id)&&String(s.school_year_id)===String(y?.id));return {...v,school_year_id:y?.id||'',semester_id:sem?.id||current?.id||''}})}catch(e){if(alive)setError(getArabicError(e, 'تعذر تحميل بيانات النظام.'))}finally{if(alive)setLoading(false)}})();return()=>{alive=false}},[location.search])



 // Both guidance follow-up forms use the same school-specific grade/section lists.

 useEffect(()=>{

  if(!(isGuidanceFollowup||id==='parliament-members')||!profile?.school_id){setSchoolSections([]);return}

  let alive=true

  ;(async()=>{

   try{

    const client=requireSemesterReportClient()

    const {data,error:sectionError}=await client.from('sections').select('id,name,grade_id,school_id').eq('school_id',profile.school_id).order('name')

    if(sectionError)throw sectionError

    if(alive)setSchoolSections(data||[])

   }catch(e){if(alive){setSchoolSections([]);setError(getArabicError(e, 'تعذر تحميل شعب المدرسة.'))}}

  })()

  return()=>{alive=false}

 },[isGuidanceFollowup,id,profile?.school_id])



 useEffect(()=>{

  if(id!=='meeting-teacher'||!profile?.school_id){

   setTeachers([])

   return

  }

  let alive=true

  listSchoolTeachers(profile.school_id)

   .then(list=>{if(alive)setTeachers(list||[])})

   .catch(e=>{if(alive)setError(getArabicError(e, 'تعذر تحميل قائمة معلمي المدرسة.'))})

  return()=>{alive=false}

 },[id,profile?.school_id])



 useEffect(()=>{

  if(!profile?.id||!['meeting-principal','meeting-teacher','meeting-parents'].includes(id))return

  let alive=true

  ;(async()=>{

   try{

    const records=await listOfficialFormRecords([id],form.school_year_id||'',form.semester_id||'',profile?.school_id||'')

    if(!alive)return

    const sorted=[...records].sort((a,b)=>{

     const da=String(a.form_data?.values?.['التاريخ']||a.created_at||'')

     const db=String(b.form_data?.values?.['التاريخ']||b.created_at||'')

     return db.localeCompare(da)

    })

    setMeetingRecords(sorted)

    // Restore an unfinished draft first, so leaving the page never discards in-progress input.

    const draftRaw=localStorage.getItem(`official-form-${id}-draft`)

    if(draftRaw){

     const draft=JSON.parse(draftRaw)

     if(draft?.form){setForm(draft.form);setActiveMeetingRecordId(draft.recordId||null);setViewingHistorical(false);return}

    }

    // Support the older local draft format used before the separate-meetings workflow.

    const raw=localStorage.getItem(`official-form-${id}`)

    if(raw){

     const legacy=JSON.parse(raw)

     if(sorted.length){setForm(legacy);setActiveMeetingRecordId(sorted[0].id);setViewingHistorical(false);return}

     const migrated={...legacy,school_year_id:legacy.school_year_id||form.school_year_id||'',semester_id:legacy.semester_id||form.semester_id||''}

     const saved=await saveOfficialFormRecord({formId:id,profile,form:migrated})

     if(!alive)return

     setForm(migrated);setActiveMeetingRecordId(saved?.id||null)

     localStorage.removeItem(`official-form-${id}`)

     const refreshed=await listOfficialFormRecords([id],form.school_year_id||'',form.semester_id||'',profile?.school_id||'')

     if(alive)setMeetingRecords(refreshed)

     setNotice('تم نقل المسودة السابقة إلى سجل الاجتماعات.')

     return

    }

    if(sorted.length){

     const saved=sorted[0]

     setForm(saved.form_data||initial)

     setActiveMeetingRecordId(saved.id)

     setViewingHistorical(false)

     return

    }

    // No saved meetings or local drafts: keep the blank initial form.

   }catch(e){if(alive)setError(getArabicError(e, 'تعذر تحميل سجل الاجتماعات من قاعدة البيانات.'))}

  })()

  return()=>{alive=false}

 },[id,profile?.id,form.school_year_id,form.semester_id])





 useEffect(()=>{

  if(id!=='annual-plan'||!profile?.id)return

  let alive=true

  ;(async()=>{

   const db=requireSemesterReportClient()

   const selectedYear=(academic.years||[]).find(y=>y.id===form.school_year_id)||(academic.years||[]).find(y=>y.is_active)||(academic.years||[])[0]

   const yearId=selectedYear?.id

   let savedAnnualForm=null

 const errors=[]

   try{

    const annualRecords=await listOfficialFormRecords(["annual-plan"],yearId||"","",profile?.school_id||"")

    if(!alive)return

    const annualRecord=[...(annualRecords||[])].sort((a,b)=>String(b.updated_at||b.created_at||"").localeCompare(String(a.updated_at||a.created_at||"")))[0]

    savedAnnualForm=annualRecord?.form_data||null

    setAnnualPlanRecordId(annualRecord?.id||null)

   }catch(e){errors.push("الخطة السنوية: "+(e.message||"تعذر تحميل السجل المحفوظ"))}

   let groupIds=[]

   try{

    const {data}=await db.from('group_counseling_groups').select('id').eq('counselor_id',profile.id)

    groupIds=(data||[]).map(x=>x.id)

   }catch{}

   const annualExtraLabels=['إرشاد فردي - دراسة حالة','التوجيه الجمعي','أنشطة تفريغ'];

 const totals=new Map([...ANNUAL_SOURCES.map(src=>src.label),...annualExtraLabels].map(label=>[label,{label,total:0,months:{}}]))

   const interviewPeople=['مدير المدرسة','معلم','ولي الأمر','مؤسسات أخرى','تدريب خريجي الجامعات']

  const interviewTopics=['نفسية','سلوكية','تربوية']

  const interviewTotals=new Map()

  interviewPeople.forEach(person=>interviewTopics.forEach(topic=>{

   const label=`مقابلة مع ${person} (${topic})`

   interviewTotals.set(`${person}||${topic}`,{label,total:0,months:{}})

  }))



   await Promise.all(ANNUAL_SOURCES.map(async source=>{

    try{

     // The principal/teacher/parent meeting forms currently persist their rows

     // in browser localStorage (official-form-<form-id>), not in Supabase tables.

     // Their annual-plan counts are collected from the saved form payload below.

     if(['principal_meetings','teacher_meetings','parent_meetings'].includes(source.table))return

     // Read rows visible under the current Supabase session first. Some meeting

     // screens save school-owned rows without counselor_id, so filtering in SQL

     // by counselor_id would silently omit those records.

     const {data,error}=await db.from(source.table).select('*')

     if(error)throw error

     ;(data||[]).forEach(row=>{

      const ownerIds=['counselor_id','user_id','profile_id','created_by','entered_by']

       .map(k=>row?.[k]).filter(Boolean).map(String)

      if(ownerIds.length&&!ownerIds.includes(String(profile.id)))return

      if(row.school_id&&profile.school_id&&String(row.school_id)!==String(profile.school_id))return

      if(row.school_year_id&&yearId&&String(row.school_year_id)!==String(yearId))return

      if(source.grouped&&groupIds.length&&!groupIds.includes(row.group_id))return

      const d=annualDate(row,source.dates)

      if(!ANNUAL_MONTHS.includes(d.month))return

      if(d.year&&selectedYear?.start_date&&selectedYear?.end_date){

       const sy=new Date(selectedYear.start_date).getFullYear(),ey=new Date(selectedYear.end_date).getFullYear()

       if(d.year<Math.min(sy,ey)||d.year>Math.max(sy,ey))return

      }

      if(source.table==='interviews'){

       const person=String(row.person||row.person_type||row.interviewed_person||row.person_interviewed||row.interviewee||'').trim()

       const topic=String(row.topic||row.interview_topic||row.consultation_type||row.interview_type||'').trim()

       const item=interviewTotals.get(`${person}||${topic}`)

       if(item){

        item.total++

        item.months[d.month]=(item.months[d.month]||0)+1

       }

       return

      }

      const item=totals.get(source.label)

      item.total++

      item.months[d.month]=(item.months[d.month]||0)+1

     })

    }catch(e){errors.push(`${source.table}: ${e.message||'تعذر القراءة'}`)}

   }))



 // Count case studies and collective-guidance meetings from official form records.

 try{

   const records=await listOfficialFormRecords(['case-study','guidance-meetings-followup'],yearId||'', '', profile?.school_id||'');

   const addOfficialCount=(label,dateValue)=>{

     const d=annualDate({date:dateValue},['date']);

     if(!ANNUAL_MONTHS.includes(d.month))return;

     if(d.year&&selectedYear?.start_date&&selectedYear?.end_date){

       const sy=new Date(selectedYear.start_date).getFullYear(),ey=new Date(selectedYear.end_date).getFullYear();

       if(d.year<Math.min(sy,ey)||d.year>Math.max(sy,ey))return;

     }

     const item=totals.get(label);

     if(item){item.total++;item.months[d.month]=(item.months[d.month]||0)+1;}

   };

   records.forEach(record=>{

     const data=record.form_data||{};

     if(record.form_id==='case-study'){

       const values=data.values||{};

       addOfficialCount('إرشاد فردي - دراسة حالة',values['تاريخ فتح الحالة']||values['التاريخ']);

     }

     if(record.form_id==='guidance-meetings-followup'){

       (data.rows||[]).forEach(row=>addOfficialCount('التوجيه الجمعي',row.date));

     }

   });

 }catch(e){errors.push('دراسة الحالة والتوجيه الجمعي: '+(e.message||'تعذر القراءة'))}



 // Count activity records saved for this school and academic year.

   const activityPlanSources=[

    {formId:'visits',label:'الزيارات',mode:'rows'},

    {formId:'newsletters',label:'النشرات الإرشادية',mode:'values'},

    {formId:'morning-radio',label:'الإذاعة الصباحية',mode:'values'},

    {formId:'seminars-workshops',label:'الندوات والمحاضرات وورش العمل',mode:'values'},

    {formId:'posters',label:'الملصقات الإرشادية',mode:'rows'},

    {formId:'wall-magazine',label:'مجلة الحائط',mode:'values'}

   ]

   const activityTotals=new Map(activityPlanSources.map(x=>[x.formId,{label:x.label,total:0,months:{}}]))

   const belongsToSelectedYear=d=>{

    if(!d?.year||!selectedYear?.start_date||!selectedYear?.end_date)return true

    const sy=new Date(selectedYear.start_date).getFullYear(),ey=new Date(selectedYear.end_date).getFullYear()

    return d.year>=Math.min(sy,ey)&&d.year<=Math.max(sy,ey)

   }

   activityPlanSources.forEach(source=>{

    try{

     const key=`official-form-${source.formId}-${profile.school_id||'no-school'}-${yearId||'no-year'}`

     const saved=JSON.parse(localStorage.getItem(key)||'null')

     if(!saved)return

     const entries=source.mode==='rows'?(saved.rows||[]):(saved.values&&typeof saved.values==='object'?[saved.values]:[])

     entries.forEach(entry=>{

      if(!entry||typeof entry!=='object')return

      const d=annualDate(entry,['التاريخ'])

      if(!ANNUAL_MONTHS.includes(d.month)||!belongsToSelectedYear(d))return

      const hasContent=Object.entries(entry).some(([k,v])=>

       !['التاريخ','اليوم'].includes(k)&&

       (Array.isArray(v)?v.length>0:String(v??'').trim()!=='')

      )

      if(!hasContent)return

      const item=activityTotals.get(source.formId)

      item.total++

      item.months[d.month]=(item.months[d.month]||0)+1

     })

    }catch(e){errors.push(`${source.label}: ${e.message||'تعذر قراءة البيانات المحفوظة'}`)}

   })

   // Read the three meeting forms from Supabase through the authenticated custom-JWT server.

   const meetingFormSources=[

    {formId:'meeting-principal',label:'اجتماعات مدير/ة المدرسة'},

    {formId:'meeting-teacher',label:'اجتماعات المعلمين'},

    {formId:'meeting-parents',label:'اجتماعات أولياء الأمور'}

   ]

   try{

    let records=await listOfficialFormRecords(meetingFormSources.map(x=>x.formId),yearId||'', '', profile?.school_id||'')

    for(const source of meetingFormSources){

     let record=records.find(r=>r.form_id===source.formId)

     if(!record){

      const raw=localStorage.getItem(`official-form-${source.formId}`)

      if(raw){

       const legacy=JSON.parse(raw)

       if(!legacy?.school_year_id||!yearId||String(legacy.school_year_id)===String(yearId)){

        await saveOfficialFormRecord({formId:source.formId,profile,form:{...legacy,school_year_id:legacy.school_year_id||yearId||''}})

        localStorage.removeItem(`official-form-${source.formId}`)

       }

      }

     }

    }

    records=await listOfficialFormRecords(meetingFormSources.map(x=>x.formId),yearId||'', '', profile?.school_id||'')

    meetingFormSources.forEach(source=>{

     const saved=records.find(r=>r.form_id===source.formId)?.form_data

     ;(saved?.rows||[]).forEach(row=>{

      const d=annualDate(row,['التاريخ','meeting_date','date','created_at'])

      if(!ANNUAL_MONTHS.includes(d.month))return

      if(d.year&&selectedYear?.start_date&&selectedYear?.end_date){

       const sy=new Date(selectedYear.start_date).getFullYear(),ey=new Date(selectedYear.end_date).getFullYear()

       if(d.year<Math.min(sy,ey)||d.year>Math.max(sy,ey))return

      }

      const item=totals.get(source.label)

      if(item){item.total++;item.months[d.month]=(item.months[d.month]||0)+1}

     })

    })

   }catch(e){errors.push(`نماذج الاجتماعات: ${e.message||'تعذر القراءة من قاعدة البيانات'}`)}

   if(!alive)return

   const makeAnnualRow=item=>{

    const row={'النشاط الاستراتيجي':`${item.label} (${item.total})`}

    ANNUAL_MONTHS.forEach(month=>row[String(month)]=String(item.months[month]||0))

    row['المسؤول / جهة التنفيذ']=profile.full_name||''

    row['ملاحظات']=''

    return row

   }

   const generatedRows=[

     ...ANNUAL_SOURCES.filter(source=>!['interviews','school_events'].includes(source.table)).map(source=>makeAnnualRow(totals.get(source.label))),

 ...annualExtraLabels.map(label=>makeAnnualRow(totals.get(label))),

     ...activityPlanSources.map(source=>makeAnnualRow(activityTotals.get(source.formId))),

     makeAnnualRow(totals.get('الفعاليات')),

     ...Array.from(interviewTotals.values()).map(makeAnnualRow)

   ]

   const requiredAnnualLabels = [

        'إرشاد جماعي',

        'إرشاد فردي - دراسة حالة',

        'التوجيه الجمعي',

        'أنشطة تفريغ',

        'استشارات طلابية'

    ];

    requiredAnnualLabels.forEach(label => {

        const normalize = value => String(value || '').replace(/\s*\(\d+\)\s*$/, '').trim();

        const exists = generatedRows.some(row => normalize(row['النشاط الاستراتيجي']) === label);

        if (!exists) {

            const item = totals.get(label) || {label, total: 0, months: {}};

            generatedRows.push(makeAnnualRow(item));

        }

    });



    // Preserve counselor-entered monthly figures when the annual plan is reopened.

   let savedRows=savedAnnualForm?.rows||[]

   if(!savedAnnualForm){

    try{savedRows=JSON.parse(localStorage.getItem('official-form-annual-plan')||'null')?.rows||[]}catch{}

   }

   const savedByLabel=new Map(savedRows.map(row=>[String(row['النشاط الاستراتيجي']||'').replace(/\s*\(\d+\)\s*$/,''),row]))

 const rows=generatedRows.map(row=>{

    const saved=savedByLabel.get(String(row['النشاط الاستراتيجي']||'').replace(/\s*\(\d+\)\s*$/,''))

    if(!saved)return row

    const merged={...row,...saved}

    // Keep manually entered month values (including zero) and refresh the displayed total.

    const total=['9','10','11','12','1','2','3','4','5'].reduce((sum,month)=>sum+Math.max(0,Number(merged[month])||0),0)

    merged['النشاط الاستراتيجي']=`${String(row['النشاط الاستراتيجي']||'').replace(/\s*\(\d+\)\s*$/,'')} (${total})`

    return merged

   })

   setForm(prev=>({...prev,...(savedAnnualForm||{}),school_year_id:yearId||prev.school_year_id,rows}))

   if(errors.length)setError('تعذر تحميل بعض الجداول: '+errors.join(' | '))

   else setError('')

  })().catch(e=>{if(alive)setError(getArabicError(e, 'تعذر تحميل بيانات الخطة السنوية'))})

  return()=>{alive=false}

 },[id,profile?.id,profile?.school_id,academic.years,form.school_year_id])



 const yearName=(academic.years||[]).find(x=>x.id===form.school_year_id)?.name||'—';const semesterName=(academic.semesters||[]).find(x=>x.id===form.semester_id)?.name||'—';const academicView={...academic,yearName,semesterName}

 const isPrincipalMeeting=id==='meeting-principal'

 const isTeacherMeeting=id==='meeting-teacher'

 const isParentsMeeting=id==='meeting-parents'

 const isSpecialMeeting=isPrincipalMeeting||isTeacherMeeting||isParentsMeeting

 const isDatabaseForm=['case-study','consultations-monitor','health-cases','dropout-followup','parliament-team-training','guidance-meetings-followup','career-guidance-followup','hot-case-notice','hot-cases-monitor'].includes(id)

 const meetingDraftKey=`official-form-${id}-draft`

 const handleGenericFormChange=nextForm=>{

 let changedDate=''

 const scanDates=(before,after)=>{

  if(!after)return

  for(const [key,value] of Object.entries(after)){

   if(!/(تاريخ|date)/i.test(key))continue

   if(String(before?.[key]??'')!==String(value??'')){

    changedDate=String(value||'')

   }

  }

 }

 scanDates(form.values,nextForm.values)

 const oldRows=form.rows||[]

 const newRows=nextForm.rows||[]

 newRows.forEach((row,index)=>scanDates(oldRows[index],row))



 const autoSemester=changedDate

  ? semesterForDate(changedDate,academic.semesters,nextForm.school_year_id)

  : ''



 const updatedForm=autoSemester

  ? {...nextForm,semester_id:autoSemester}

  : nextForm



 setForm(updatedForm)

 if(!isSpecialMeeting||viewingHistorical)return

 try{

  localStorage.setItem(meetingDraftKey,JSON.stringify({

   form:updatedForm,

   recordId:activeMeetingRecordId||null

  }))

 }catch(e){

  console.warn('تعذر حفظ مسودة الاجتماع محليًا',e)

 }

}

const createNewPrincipalMeeting=()=>{

  const now=new Date();const date=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`

  const nextForm={

   school_year_id:form.school_year_id||'',

   semester_id:form.semester_id||'',

   values:{

    'عدد الحضور':'','التاريخ':date,'اليوم':dayName(date),

    'موضوع الاجتماع':'','الهدف من الاجتماع':'','نقاط الاجتماع':[''],

    ...(isTeacherMeeting?{selected_teachers:[]}:{}),

    ...(isParentsMeeting?{'أولياء الأمور المشاركون':''}:{})

   },

   rows:[]

  }

  setForm(nextForm)

  setActiveMeetingRecordId(null)

  setViewingHistorical(false)

  setShowMeetingHistory(false)

  setShowPreview(false)

  setError('')

  try{localStorage.setItem(meetingDraftKey,JSON.stringify({form:nextForm,recordId:null}))}catch(e){console.warn('تعذر إنشاء مسودة الاجتماع',e)}

 }

 const meetingRecordTopic=record=>{

  const values=record?.form_data?.values||{}

  return values['موضوع الاجتماع']||values['الهدف من الاجتماع']||values['أولياء الأمور المشاركون']||'اجتماع محفوظ'

 }

 const meetingRecordDate=record=>record?.form_data?.values?.['التاريخ']||record?.created_at||''

 const openPreviousMeeting=record=>{

  if(!record)return

  setForm(record.form_data||initial)

  setActiveMeetingRecordId(record.id||null)

  setViewingHistorical(true)

  setShowMeetingHistory(false)

  setShowPreview(true)

  setError('')

 }

 const save=async()=>{

   if(viewingHistorical){setError('هذا اجتماع سابق للعرض فقط. اضغط «اجتماع جديد» لإدخال اجتماع آخر.');return}

   const formToSave=form?._document_snapshot?form:{...form,_document_snapshot:{

    counselor_name:profile?.full_name||'',

    manager_name:profile?.manager_name||'',

    school_name:profile?.schools?.name||'',

    captured_at:new Date().toISOString()

   }}

   setForm(formToSave)

   try{

    if(id==='hot-cases-monitor'){
   const wasUpdate=Boolean(currentRecordId)
   const saved=await saveHotCase({form:formToSave,recordId:currentRecordId||null})
   if(!saved?.id)throw new Error('لم يصل تأكيد حفظ الحالة الساخنة من قاعدة البيانات.')
   const rows=await listHotCases(formToSave.school_year_id||'',formToSave.semester_id||'',profile?.school_id||'')
   if(!(rows||[]).some(record=>record.id===saved.id))throw new Error('تم إرسال الحفظ، لكن لم تظهر الحالة عند التحقق من جدول الحالات الساخنة.')
   const records=rows.map(r=>({...r,form_data:{school_year_id:r.school_year_id,semester_id:r.semester_id,values:{
    student_id:r.student_id||'',
    'اسم الطالب':r.student?.full_name||'',
    'رمز الطالب':r.student?.student_code||'',
    'الصف':r.student?.grades?.name||'',
    'الشعبة':r.student?.sections?.name||'',
    'تاريخ':r.referral_date||'',
    'المشكلة':r.problem||'',
    'تصنيف الحالة':r.legacy_category||r.category?.name||'',
    'جهة تحويل الحالة':r.referral_source||'',
    'الإجراءات/المتابعة':r.procedures||'',
    'ملاحظات':r.notes||''
   }}}))
   setMeetingRecords(records)
   localStorage.removeItem(`official-form-${id}-draft`)
   localStorage.removeItem(`official-form-${id}`)
   setForm({...initial,school_year_id:formToSave.school_year_id,semester_id:formToSave.semester_id})
   setCurrentRecordId(null)
   setViewingHistorical(false)
   setShowPreview(false)
   setNotice(wasUpdate?'تم تحديث الحالة الساخنة بنجاح.':'تم حفظ الحالة الساخنة بنجاح.')
   return
  }
  const saved=await saveOfficialFormRecord({formId:id,profile,form:formToSave,recordId:id==='hot-case-notice'?null:id==='annual-plan'?annualPlanRecordId:currentRecordId})

    if(!saved?.id){

      throw new Error('لم يصل تأكيد حفظ السجل من قاعدة البيانات؛ احتفظنا بالنسخة المحلية.')

    }

    if(id==='annual-plan')setAnnualPlanRecordId(saved.id)

    else if(id!=='hot-case-notice')setCurrentRecordId(saved.id)



    const records=await listOfficialFormRecords(

      [id],

      id==='parliament-members'?'':formToSave.school_year_id||'',

      id==='parliament-members'?'':formToSave.semester_id||'',

      profile?.school_id||''

    )



    if(!(records||[]).some(record=>record.id===saved.id)){

      throw new Error('تم إرسال الحفظ، لكن لم يظهر السجل عند التحقق؛ احتفظنا بالنسخة المحلية.')

    }



    setMeetingRecords(records)

    localStorage.removeItem(`official-form-${id}-draft`)

    localStorage.removeItem(`official-form-${id}`)

    if(id==='annual-plan'){

      localStorage.removeItem(

        `official-form-annual-plan-${profile?.school_id||'no-school'}-${formToSave.school_year_id||'no-year'}`

      )

    }

    if(id==='hot-case-notice'){

      setForm({...initial,school_year_id:formToSave.school_year_id,

        semester_id:formToSave.semester_id,values:{}})

      setCurrentRecordId(null)

    }

    if(id==='hot-cases-monitor'){
      setForm({...initial,school_year_id:formToSave.school_year_id,
        semester_id:formToSave.semester_id})
      setCurrentRecordId(null)
      setViewingHistorical(false)
      setShowPreview(false)
    }

    setNotice(id==='hot-case-notice'?'تم حفظ البلاغ كسجل مستقل بنجاح.':id==='annual-plan'?(annualPlanRecordId?'تم تحديث الخطة السنوية بنجاح.':'تم حفظ الخطة السنوية بنجاح.'):id==='parliament-members'?(currentRecordId?'تم تحديث أعضاء البرلمان بنجاح.':'تم حفظ أعضاء البرلمان بنجاح.'):id==='parliament-team-training'?(currentRecordId?'تم تحديث اللقاء التدريبي بنجاح.':'تم حفظ اللقاء التدريبي بنجاح.'):(currentRecordId?'تم تحديث الاجتماع الحالي.':'تم حفظ الاجتماع وإضافته إلى السجل.'))

   }catch(e){setError(getArabicError(e, 'تعذر حفظ البيانات في قاعدة البيانات.'));throw e}

  }

 const addGroupSession=async()=>{
  if(id!=='group-session-summary')return;
  if(!profile?.school_id)throw new Error('تعذر تحديد المدرسة.');
  const formToSave={
   ...form,
   _document_snapshot:form?._document_snapshot||{
    counselor_name:profile?.full_name||'',
    manager_name:profile?.manager_name||'',
    school_name:profile?.schools?.name||'',
    captured_at:new Date().toISOString()
   }
  };
  try{
   const saved=await saveOfficialFormRecord({
    formId:id,
    profile,
    form:formToSave,
    recordId:activeMeetingRecordId||null
   });
   if(!saved?.id)throw new Error('لم يصل تأكيد حفظ الجلسة من قاعدة البيانات.');
   const records=await listOfficialFormRecords(
    [id],
    formToSave.school_year_id||'',
    formToSave.semester_id||'',
    profile.school_id
   );
   if(!(records||[]).some(record=>String(record.id)===String(saved.id))){
    throw new Error('تم إرسال الحفظ، لكن لم يظهر السجل عند التحقق. لم نفرّغ الحقول.');
   }
   setMeetingRecords(records);
   setForm({
    ...initial,
    school_year_id:formToSave.school_year_id||'',
    semester_id:formToSave.semester_id||'',
    values:{}
   });
   setActiveMeetingRecordId(null);
   setViewingHistorical(false);
   setError('');
   setNotice('تم حفظ الجلسة وإضافتها كسجل مستقل بنجاح.');
  }catch(e){
   setError(getArabicError(e,'تعذر حفظ الجلسة في قاعدة البيانات.'));
   throw e;
  }
 };


 const editGroupSessionRecord=record=>{
  setForm(record.form_data||initial);
  setActiveMeetingRecordId(record.id);
  setViewingHistorical(false);
  setShowMeetingHistory(false);
  setShowPreview(false);
  setNotice('تم تحميل الجلسة للتعديل. عدّل البيانات ثم اضغط حفظ البيانات.');
  setError('');
  document.querySelector('.generic-form-entry')?.scrollIntoView({behavior:'smooth',block:'start'});
 };

 const confirmDeleteGroupSession=async()=>{
  const record=groupSessionDeleteTarget;
  if(!record)return;
  try{
   await deleteOfficialFormRecord(record.id);
   const records=await listOfficialFormRecords(
    ['group-session-summary'],
    form.school_year_id||record.form_data?.school_year_id||'',
    form.semester_id||record.form_data?.semester_id||'',
    profile?.school_id||''
   );
   setMeetingRecords(records||[]);
   if(String(activeMeetingRecordId)===String(record.id)){
    setActiveMeetingRecordId(null);
    setForm({...initial,school_year_id:form.school_year_id||'',semester_id:form.semester_id||'',values:{}});
   }
   setGroupSessionDeleteTarget(null);
   setViewingHistorical(false);
   setShowPreview(false);
   setNotice('تم حذف الجلسة بنجاح.');
  }catch(e){
   setGroupSessionDeleteTarget(null);
   setError(getArabicError(e,'تعذر حذف الجلسة.'));
  }
 };

 const databaseRecordDate=record=>record?.form_data?.values?.['التاريخ']||record?.form_data?.values?.['تاريخ فتح الحالة']||record?.form_data?.values?.['تاريخ التسرب']||record?.form_data?.rows?.[0]?.['التاريخ']||record?.created_at||record?.updated_at||''

 const sortedMeetingRecords=[...meetingRecords].sort((a,b)=>String(databaseRecordDate(b)).localeCompare(String(databaseRecordDate(a))))

 const databaseRecordTitle=record=>{const v=record?.form_data?.values||{};const r=record?.form_data?.rows?.[0]||{};return v['اللقاء']||v['عنوان اللقاء']||v['اسم الطالب']||v['الطالب']||r['الطالب/الشخص']||r['رمز الطالب']||v['موضوع الاستشارة']||'سجل محفوظ'}

 const openDatabaseRecord=record=>{setForm(record.form_data||initial);setCurrentRecordId(record.id);setViewingHistorical(id==='hot-case-notice');setShowMeetingHistory(false);setShowPreview(id==='hot-case-notice');setError('')}

 const addConsultationForStudent=record=>{

  const data=record?.form_data||{};

  const values={...(data.values||{})};

  const oldRows=Array.isArray(data.rows)?data.rows:[];

  const first=oldRows[0]||{};

  values.student_id=values.student_id||first.student_id||'';

  values['الطالب/الشخص']=values['الطالب/الشخص']||first['الطالب/الشخص']||first.person||first.student_name||'';

  const d=new Date();

  const today=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

  setForm({...data,values,rows:[...oldRows,{'التاريخ':today}]});

  setActiveMeetingRecordId(record.id);

  setViewingHistorical(false);

  setShowMeetingHistory(false);

  setShowPreview(false);

  setError('');

 }



const deleteHealthCaseRecord=record=>setDeleteTarget(record);

const confirmDeleteHealthCaseRecord=async()=>{

  const record=deleteTarget;

  if(!record)return;

  try{

    await deleteOfficialFormRecord(record.id);

    const records=await listOfficialFormRecords([id==='consultations-monitor'?'consultations-monitor':'health-cases'],form.school_year_id||'',form.semester_id||'',profile?.school_id||'');

    setMeetingRecords(records);

    if(activeMeetingRecordId===record.id){setActiveMeetingRecordId(null);setForm({...initial,school_year_id:form.school_year_id,semester_id:form.semester_id});}

    setDeleteTarget(null);

    setNotice(id==='consultations-monitor'?'تم حذف سجل الطالب واستشاراته بنجاح.':'تم حذف سجل الحالة الصحية بنجاح.');

  }catch(e){setDeleteTarget(null);setError(getArabicError(e, 'تعذر حذف السجل.'));}

}

 const createNewDatabaseRecord=()=>{setForm({...initial,school_year_id:form.school_year_id,semester_id:form.semester_id});setActiveMeetingRecordId(null);setViewingHistorical(false);setShowMeetingHistory(false);setShowPreview(false);setError('')}

 const print=()=>window.print()

 const isMeeting=id==='meeting-followup', config=FORM_CONFIGS[id]||{fields:['البيانات','الملاحظات'],columns:[]}

 
const directorateCurrentRecords=
 directorateFormRecords.filter(record=>record.form_id===id);

const directorateSelectedRecords=
 directorateCurrentRecords.filter(
  record=>String(record.school_id)===String(profile?.school_id||'')
 );

const directorateSchoolSummary=
 Object.values(directorateCurrentRecords.reduce((acc,record)=>{
  const key=String(record.school_id||'unknown');
  if(!acc[key]){
   acc[key]={
    school_id:record.school_id,
    school_name:record.school_name||'مدرسة غير محددة',
    records:0
   };
  }
  acc[key].records+=1;
  return acc;
 },{})).sort((a,b)=>
  String(a.school_name).localeCompare(String(b.school_name),'ar')
 );

const directorateSelectedSchoolName=
 profile?.schools?.name||
 directorateSelectedRecords[0]?.school_name||
 'المدرسة المحددة';

if(loading)return previewOnly?<div className="meeting-preview-overlay"><div className="meeting-preview-modal" style={{height:'auto',padding:28,textAlign:'center'}}>جارٍ تجهيز النموذج الرسمي...</div></div>:<Page title="النماذج الرسمية" sub="جارٍ تحميل البيانات تلقائيًا..."><Card><div className="loading">جارٍ تحميل بيانات المرشد والسنة الدراسية...</div></Card></Page>

 if(previewOnly && id==='group-counseling-plan'){

  return <GroupCounselingPlan formId={id}/>

 }

 if(previewOnly)return <section className="page counselor-direct-preview-page"><div className="meeting-preview-overlay counselor-direct-preview" role="dialog" aria-modal="true"><div className="meeting-preview-modal"><div className="meeting-preview-toolbar"><div><strong>{title}</strong><span>النموذج الرسمي — معاينة مباشرة</span></div><div className="meeting-preview-actions"><Button variant="secondary" onClick={()=>document.querySelector('.counselor-direct-preview .official-document')?.requestFullscreen?.()}><Maximize2 size={15}/> عرض كامل</Button><Button variant="secondary" onClick={print}><Printer size={15}/> طباعة / PDF</Button><Button onClick={()=>navigate('/counselor-work-followup',{replace:true})}><X size={15}/> رجوع</Button></div></div><div className="meeting-paper-wrap">{isGuidanceFollowup?<GuidanceMeetingsFollowupPreview title={title} profile={documentProfile} grades={academic.grades||[]} sections={schoolSections} form={form} academicYear={yearName} showAttachments={isGuidanceFollowup}/>:isMeeting?<MeetingFollowupPreview profile={documentProfile} form={form} academic={academicView} directorateRecords={profile?.role==='DIRECTORATE'?directorateMeetingRecords:null}/>:id==='parliament-team-training'?<ParliamentTeamTrainingPreview profile={documentProfile} academic={academicView} form={form}/>:<>
{profile?.role==='DIRECTORATE' &&
 DIRECTORATE_REPORT_FORM_IDS.includes(id) && (
 <div className="directorate-preview-report" dir="rtl">

  <section style={{
   margin:'12px 0 20px',
   padding:'16px',
   border:'1px solid #d9e1ec',
   borderRadius:'10px',
   background:'#fff'
  }}>
   <h2 style={{margin:'0 0 12px',color:'#075b57'}}>
    ملخص سجلات المديرية — {title}
   </h2>

   <div style={{
    display:'flex',
    flexWrap:'wrap',
    gap:'10px',
    marginBottom:'14px'
   }}>
    <div style={{padding:'12px',background:'#f1f5f9',borderRadius:8}}>
     <strong>إجمالي السجلات: </strong>
     {directorateCurrentRecords.length}
    </div>
    <div style={{padding:'12px',background:'#f1f5f9',borderRadius:8}}>
     <strong>المدارس: </strong>
     {directorateSchoolSummary.length}
    </div>
   </div>


   <div style={{margin:'12px 0',padding:'12px',border:'1px solid #d97706',borderRadius:8,background:'#fffbeb'}}>
    <strong>تشخيص تحميل بيانات النماذج</strong>
    <div style={{fontSize:13,margin:'6px 0'}}>
     إجمالي السجلات المستلمة: {directorateFormRecords.length}
     {' | '}معرّف المدرسة المحددة: {String(profile?.school_id||'غير محدد')}
    </div>
    {DIRECTORATE_REPORT_FORM_IDS.map(formId=>(
     <div key={formId} style={{padding:'4px 0',borderBottom:'1px solid #f1e3c5'}}>
      {formId}: <strong>{directorateFormRecords.filter(record=>String(record.form_id||'').trim()===formId).length}</strong>
     </div>
    ))}
   </div>

   <div style={{overflowX:'auto'}}>
    <table style={{
     width:'100%',
     borderCollapse:'collapse',
     minWidth:'280px'
    }}>
     <thead>
      <tr style={{background:'#f1f5f9'}}>
       <th style={{padding:9,textAlign:'right'}}>المدرسة</th>
       <th style={{padding:9,textAlign:'center'}}>عدد السجلات</th>
      </tr>
     </thead>
     <tbody>
      {directorateSchoolSummary.length ? (
       directorateSchoolSummary.map(school=>(
        <tr key={school.school_id}
         style={{borderBottom:'1px solid #e2e8f0'}}>
         <td style={{padding:9}}>{school.school_name}</td>
         <td style={{padding:9,textAlign:'center'}}>
          {school.records}
         </td>
        </tr>
       ))
      ) : (
       <tr>
        <td colSpan={2} style={{padding:12,textAlign:'center'}}>
         لا توجد سجلات محفوظة لهذا النموذج.
        </td>
       </tr>
      )}
     </tbody>
    </table>
   </div>
  </section>

  <h2 style={{fontSize:18,margin:'18px 0 12px',color:'#075b57'}}>
   تفاصيل سجلات المدرسة المحددة
  </h2>

  <p style={{margin:'0 0 14px',color:'#64748b'}}>
   {directorateSelectedSchoolName}
  </p>

  {directorateSelectedRecords.length ? (
   directorateSelectedRecords.map((record,index)=>{
    const recordProfile={
     ...documentProfile,
     school_id:record.school_id,
     schools:{
      ...(documentProfile?.schools||{}),
      name:record.school_name||directorateSelectedSchoolName
     }
    };

    const savedForm=record.form_data||{values:{},rows:[]};

    return (
     <section key={record.id||index}
      style={{
       marginBottom:20,
       padding:12,
       border:'1px solid #d9e1ec',
       borderRadius:10,
       background:'#fff'
      }}>
      <h3 style={{
       margin:'0 0 12px',
       fontSize:15,
       color:'#64748b'
      }}>
       السجل رقم {index+1}
      </h3>

      <GenericOfficialPreview
       title={title}
       config={config}
       profile={recordProfile}
       academic={academicView}
       form={savedForm}
       records={[record]}
       students={students}
      />
     </section>
    );
   })
  ) : (
   <div style={{
    padding:20,
    textAlign:'center',
    background:'#f8fafc',
    borderRadius:8,
    color:'#64748b'
   }}>
    لا توجد سجلات محفوظة لهذا النموذج في المدرسة المحددة.
   </div>
  )}

 </div>
)}
<GenericOfficialPreview
 title={title}
 config={config}
 profile={documentProfile}
 academic={academicView}
 form={form}
 records={meetingRecords}
 students={students}
/></>}</div></div></div></section>

 return <Page title={title} sub="أدخل البيانات مرة واحدة، واعرض النموذج الرسمي عند الحاجة.">

  {notice&&<div className="meeting-preview-overlay official-save-notice" role="alertdialog" aria-modal="true"><div style={{width:'min(420px,92vw)',background:'#fffdf8',border:'1px solid #e3d5bf',borderRadius:24,padding:'30px 24px',boxShadow:'0 20px 60px rgba(0,0,0,.22)',textAlign:'center'}}><div style={{fontSize:42,marginBottom:12}}>✓</div><h3 style={{margin:'0 0 12px',color:'#075b57'}}>تم الحفظ</h3><p style={{margin:'0 0 24px',color:'#655f55'}}>{notice}</p><Button onClick={()=>setNotice('')}>حسنًا</Button></div></div>}

  {error&&<ErrorNotice>{error}</ErrorNotice>}{deleteTarget&&<div role="dialog" aria-modal="true" style={{position:'fixed',inset:0,zIndex:10000,background:'rgba(20,25,23,.62)',display:'flex',alignItems:'center',justifyContent:'center',padding:20}}>

<div style={{width:'min(430px,100%)',background:'#fffdf8',border:'1px solid #e5d8c5',borderRadius:22,padding:'28px 22px',boxShadow:'0 22px 70px rgba(0,0,0,.3)',textAlign:'center',direction:'rtl'}}>

<div style={{width:58,height:58,borderRadius:'50%',background:'#fbe9e5',color:'#b42318',display:'grid',placeItems:'center',margin:'0 auto 14px'}}><Trash2 size={27}/></div>

<h3 style={{margin:'0 0 12px',color:'#075b57'}}>تأكيد حذف السجل</h3>

<p style={{margin:'0 0 24px',color:'#655f55',lineHeight:1.8}}>{id==='consultations-monitor'?'هل أنت متأكد من حذف سجل هذا الطالب وجميع استشاراته؟ لا يمكن التراجع عن هذه العملية.':'هل أنت متأكد من حذف سجل الحالة الصحية لهذا الطالب؟ لا يمكن التراجع عن هذه العملية.'}</p>

<div style={{display:'flex',gap:10,justifyContent:'center'}}>

<Button onClick={confirmDeleteHealthCaseRecord} style={{background:'#b42318',borderColor:'#b42318'}}>تأكيد الحذف</Button>

<Button variant="secondary" onClick={()=>setDeleteTarget(null)}>إلغاء</Button>

</div></div></div>}

  
{groupSessionDeleteTarget&&id==='group-session-summary'&&<div role="dialog" aria-modal="true" style={{position:'fixed',inset:0,zIndex:10001,background:'rgba(20,25,23,.62)',display:'flex',alignItems:'center',justifyContent:'center',padding:20}}>
 <div style={{width:'min(430px,100%)',background:'#fffdf8',border:'1px solid #e5d8c5',borderRadius:22,padding:'28px 22px',textAlign:'center',direction:'rtl'}}>
  <div style={{fontSize:38,color:'#b42318',marginBottom:12}}>⚠</div>
  <h3 style={{margin:'0 0 12px',color:'#075b57'}}>تأكيد حذف الجلسة</h3>
  <p style={{margin:'0 0 24px',color:'#655f55',lineHeight:1.8}}>هل أنت متأكد من حذف هذه الجلسة؟ لا يمكن التراجع عن هذه العملية.</p>
  <div style={{display:'flex',gap:10,justifyContent:'center'}}>
   <Button onClick={confirmDeleteGroupSession} style={{background:'#b42318',borderColor:'#b42318'}}>تأكيد الحذف</Button>
   <Button variant="secondary" onClick={()=>setGroupSessionDeleteTarget(null)}>إلغاء</Button>
  </div>
 </div>
</div>}

{profile?.role==='DIRECTORATE' &&
 DIRECTORATE_REPORT_FORM_IDS.includes(id) && (
<section className="directorate-forms-report" dir="rtl"
  style={{margin:'18px 0',padding:'18px',
   border:'1px solid #d9e1ec',borderRadius:'12px',background:'#fff'}}>

  <h2 style={{margin:'0 0 8px',fontSize:'20px'}}>
   تقرير المديرية — {title}
  </h2>

  <p style={{color:'#64748b',margin:'0 0 16px'}}>
   ملخص سجلات مدارس المديرية، وتفاصيل المدرسة المحددة فقط.
  </p>

  <div style={{display:'flex',flexWrap:'wrap',gap:'12px',marginBottom:'18px'}}>
   <div style={{flex:'1 1 140px',padding:'14px',background:'#f1f5f9',borderRadius:'9px'}}>
    <div style={{fontSize:'13px',color:'#64748b'}}>إجمالي السجلات</div>
    <strong style={{fontSize:'23px'}}>{directorateCurrentRecords.length}</strong>
   </div>
   <div style={{flex:'1 1 140px',padding:'14px',background:'#f1f5f9',borderRadius:'9px'}}>
    <div style={{fontSize:'13px',color:'#64748b'}}>المدارس التي لديها سجلات</div>
    <strong style={{fontSize:'23px'}}>{directorateSchoolSummary.length}</strong>
   </div>
  </div>


   <div style={{margin:'12px 0',padding:'12px',border:'1px solid #d97706',borderRadius:8,background:'#fffbeb'}}>
    <strong>تشخيص تحميل بيانات النماذج</strong>
    <div style={{fontSize:13,margin:'6px 0'}}>
     إجمالي السجلات المستلمة: {directorateFormRecords.length}
     {' | '}معرّف المدرسة المحددة: {String(profile?.school_id||'غير محدد')}
    </div>
    {DIRECTORATE_REPORT_FORM_IDS.map(formId=>(
     <div key={formId} style={{padding:'4px 0',borderBottom:'1px solid #f1e3c5'}}>
      {formId}: <strong>{directorateFormRecords.filter(record=>String(record.form_id||'').trim()===formId).length}</strong>
     </div>
    ))}
   </div>

  <h3 style={{fontSize:'17px',margin:'0 0 10px'}}>ملخص المدارس</h3>

  <div style={{overflowX:'auto',marginBottom:'22px'}}>
   <table style={{width:'100%',borderCollapse:'collapse',minWidth:'300px'}}>
    <thead>
     <tr style={{background:'#f1f5f9'}}>
      <th style={{padding:'10px',textAlign:'right'}}>المدرسة</th>
      <th style={{padding:'10px',textAlign:'center'}}>عدد السجلات</th>
     </tr>
    </thead>
    <tbody>
     {directorateSchoolSummary.length===0 ? (
      <tr><td colSpan={2} style={{padding:'14px',textAlign:'center'}}>
       لا توجد سجلات لهذا النموذج.
      </td></tr>
     ):directorateSchoolSummary.map(school=>(
      <tr key={school.school_id} style={{borderBottom:'1px solid #e2e8f0'}}>
       <td style={{padding:'10px'}}>{school.school_name}</td>
       <td style={{padding:'10px',textAlign:'center'}}>{school.records}</td>
      </tr>
     ))}
    </tbody>
   </table>
  </div>

  <div style={{borderTop:'1px solid #e2e8f0',paddingTop:'16px'}}>
   <h3 style={{fontSize:'17px',margin:'0 0 12px'}}>
    تفاصيل سجلات المدرسة المحددة: {directorateSelectedSchoolName}
   </h3>

   {directorateSelectedRecords.length===0 ? (
    <p style={{padding:'14px',background:'#f8fafc',borderRadius:'8px',color:'#64748b'}}>
     لا توجد سجلات لهذا النموذج في المدرسة المحددة.
    </p>
   ):(
    <div style={{display:'grid',gap:'16px'}}>
     {directorateSelectedRecords.map((record,index)=>{
      const recordProfile={
       ...documentProfile,
       school_id:record.school_id,
       schools:{
        ...(documentProfile?.schools||{}),
        name:record.school_name||directorateSelectedSchoolName
       }
      };
      const recordForm=record.form_data||{values:{},rows:[]};

      return (
       <div key={record.id||index}
        style={{border:'1px solid #e2e8f0',borderRadius:'10px',
         padding:'12px',overflow:'hidden'}}>
        <div style={{marginBottom:'10px',color:'#64748b',fontSize:'13px'}}>
         سجل رقم {index+1}
        </div>
        <GenericOfficialPreview
         title={title}
         config={FORM_CONFIGS[id]||{}}
         profile={recordProfile}
         academic={academicView}
         form={recordForm}
         records={[record]}
         students={students}
        />
       </div>
      );
     })}
    </div>
   )}
  </div>

  <p style={{margin:'16px 0 0',fontSize:'12px',color:'#64748b'}}>
   هذا التقرير للعرض فقط، ولا يغيّر صلاحيات إضافة السجلات أو تعديلها أو حذفها.
  </p>
 </section>
)}

<div className="official-workspace official-workspace-entry-only"><section className="official-entry-panel">

   {isDatabaseForm&&<div className="meeting-entry-actions" style={{padding:'14px 18px',margin:0,borderBottom:'1px solid #e8ddcd',borderTop:0}}><Button onClick={createNewDatabaseRecord}><Plus size={16}/> سجل جديد</Button>{!isGuidanceFollowup&&<Button variant="secondary" onClick={()=>setShowMeetingHistory(true)}><History size={16}/> السجلات المحفوظة ({meetingRecords.length})</Button>}{isGuidanceFollowup&&<span style={{alignSelf:'center',fontSize:13,color:'#075b57'}}>عدد اللقاءات المحفوظة: {meetingRecords.length}</span>}{activeMeetingRecordId&&<span style={{alignSelf:'center',fontSize:13,color:'#075b57'}}>تعديل لقاء محفوظ</span>}</div>}

   {isSpecialMeeting&&<div className="meeting-entry-actions" style={{padding:'14px 18px',margin:0,borderBottom:'1px solid #e8ddcd',borderTop:0}}><Button onClick={createNewPrincipalMeeting}><Plus size={16}/> اجتماع جديد</Button><Button variant="secondary" onClick={()=>setShowMeetingHistory(true)}><History size={16}/> عرض سجل الاجتماعات ({meetingRecords.length})</Button>{viewingHistorical&&<Button variant="secondary" onClick={createNewPrincipalMeeting}>العودة لاجتماع جديد</Button>}</div>}

   {isSpecialMeeting&&viewingHistorical&&<div className="official-auto-note" style={{margin:'12px 18px'}}>أنت تعرض اجتماعًا سابقًا — العرض للقراءة فقط.</div>}

   {!['parliament-members','group-counseling-plan','group-session-details','semester-report'].includes(id)&&<div className="form-grid two" style={{padding:'14px 18px'}}>

 <label className="field">

  <span>السنة الدراسية</span>

  <select disabled={viewingHistorical} value={form.school_year_id||''} onChange={e=>{

   const yearId=e.target.value

   const nextSemester=semesterForDate(

    new Date().toISOString().slice(0,10),

    academic.semesters,

    yearId

   )||(academic.semesters||[]).find(x=>String(x.school_year_id)===String(yearId)&&x.is_active)?.id||

     (academic.semesters||[]).find(x=>String(x.school_year_id)===String(yearId))?.id||''

   handleGenericFormChange({...form,school_year_id:yearId,semester_id:nextSemester})

  }}>

   <option value="">اختر السنة</option>

   {(academic.years||[]).map(y=><option key={y.id} value={y.id}>{y.name||yearLabel(y)}</option>)}

  </select>

 </label>

 <label className="field">

  <span>الفصل الدراسي</span>

  <select disabled={viewingHistorical} value={form.semester_id||''} onChange={e=>

   handleGenericFormChange({...form,semester_id:e.target.value})

  }>

   <option value="">اختر الفصل</option>

   {(academic.semesters||[]).filter(x=>String(x.school_year_id)===String(form.school_year_id)).map(x=>

    <option key={x.id} value={x.id}>{x.name||x.type}</option>

   )}

  </select>

 </label>

</div>}

{id==='group-counseling-plan'?<GroupCounselingPlan formId={id}/>:id==='group-session-details'?<GroupAssessment/>:isGuidanceFollowup?<GuidanceMeetingsFollowupEntry meetingLabel={id==='career-guidance-followup'?'لقاءات التوجيه المهني':'لقاءات التوجيه الجمعي'} profile={documentProfile} grades={(academic.grades||[]).filter(g=>!profile?.school_id||String(g.school_id)===String(profile.school_id))} sections={schoolSections} form={form} onChange={handleGenericFormChange} onShowPreview={()=>setShowPreview(true)} onSave={save} allowAttachments={isGuidanceFollowup}/>:isMeeting?<MeetingFollowupEntry profile={documentProfile} academic={academicView} form={form} onChange={handleGenericFormChange} today={today} onShowPreview={()=>setShowPreview(true)} onSave={save}/>:id==='semester-report'?<SemesterReportCounts academic={academic} profile={documentProfile}/>:id==='parliament-team-training'?<ParliamentTeamTraining profile={documentProfile} academic={academicView} form={form} onChange={handleGenericFormChange} onShowPreview={()=>setShowPreview(true)} onSave={save} meetingNumber={activeMeetingRecordId?(Number(form.values?.meeting_number)||1):meetingRecords.length+1}/>:<GenericOfficialForm config={config} title={title} profile={documentProfile} academic={academicView} form={form} formId={id} recordId={currentRecordId} readOnly={viewingHistorical} onChange={(viewingHistorical&&['hot-cases-monitor','hot-case-notice','hot-cases-school','hot-cases-directorate'].includes(id))?()=>{}:viewingHistorical?()=>{}:handleGenericFormChange} onShowPreview={()=>setShowPreview(true)} onSave={viewingHistorical?()=>{}:save} teachers={teachers} students={students} grades={(academic.grades||[]).filter(g=>!profile?.school_id||String(g.school_id)===String(profile.school_id))} sections={schoolSections} onAddGroupSession={id==='group-session-summary'?addGroupSession:undefined} groupSessionRecords={id==='group-session-summary'?meetingRecords:[]} onEditGroupSession={editGroupSessionRecord} onDeleteGroupSession={setGroupSessionDeleteTarget}/> }

  </section></div>

  {isGuidanceFollowup&&<section style={{marginTop:22,padding:18,background:'#fffdf8',border:'1px solid #e5d8c5',borderRadius:16,direction:'rtl'}}>

   <h3 style={{margin:'0 0 14px',color:'#075b57'}}>السجلات المحفوظة — {title} ({meetingRecords.length})</h3>

   {meetingRecords.length?[...meetingRecords].sort((a,b)=>String(a.created_at||'').localeCompare(String(b.created_at||''))).map((record,index)=><div key={record.id} style={{display:'flex',flexDirection:'row',flexWrap:'nowrap',gap:6,alignItems:'center',justifyContent:'space-between',padding:'10px 8px',border:'1px solid #e5d8c5',borderRadius:12,marginBottom:8,background:'#fff'}}>

    <div style={{minWidth:0,flex:'1 1 auto'}}>

     <strong style={{display:'block',color:'#075b57',fontSize:13,whiteSpace:'nowrap'}}>اللقاء {index+1}</strong>

     <span style={{display:'block',fontSize:10,color:'#786f65',marginTop:3}}>التاريخ: {databaseRecordDate(record)?String(databaseRecordDate(record)).slice(0,10):'غير محدد'}</span>

    </div>

    <div style={{display:'flex',gap:5,flexWrap:'nowrap',flexShrink:0}}>

     <Button style={{padding:'6px 9px',fontSize:11,minHeight:32,whiteSpace:'nowrap'}} onClick={()=>openDatabaseRecord(record)}><Edit size={12}/> تعديل</Button>

     <Button variant="secondary" style={{padding:'6px 8px',fontSize:11,minHeight:32,whiteSpace:'nowrap'}} onClick={()=>{setForm(record.form_data||initial);setActiveMeetingRecordId(record.id);setViewingHistorical(true);setShowMeetingHistory(false);setShowPreview(true);setError('')}}><Eye size={12}/> عرض النموذج</Button>

    </div>

   </div>):<div style={{textAlign:'center',padding:24,color:'#81766a'}}>لا توجد لقاءات محفوظة حتى الآن.</div>}

  </section>}

  {id==='consultations-monitor'&&<section className="consultations-saved-records" style={{marginTop:22,padding:18,background:'#fffdf8',border:'1px solid #e5d8c5',borderRadius:16,direction:'rtl'}}>

   <h3 style={{margin:'0 0 14px',color:'#075b57'}}>السجلات المحفوظة — رصد ومتابعة الاستشارات الطلابية ({meetingRecords.length})</h3>

   {meetingRecords.length?[...meetingRecords].sort((a,b)=>String(databaseRecordDate(b)).localeCompare(String(databaseRecordDate(a)))).map((record,index)=>{

    const data=record.form_data||{};

    const values=data.values||{};

    const rows=Array.isArray(data.rows)?data.rows:[];

    const first=rows[0]||{};

    const person=values['الطالب/الشخص']||first['الطالب/الشخص']||first.person||first.student_name||'طالب غير محدد';

    const topics=rows.map(r=>r['الموضوع']||r.topic).filter(Boolean);

    const date=rows.length?(rows[rows.length-1]['التاريخ']||databaseRecordDate(record)):databaseRecordDate(record);

    return <div key={record.id} style={{display:'flex',flexDirection:'row',flexWrap:'nowrap',gap:6,alignItems:'center',justifyContent:'space-between',padding:'10px 7px',border:'1px solid #e5d8c5',borderRadius:12,marginBottom:8,background:'#fff'}}>

     <div style={{minWidth:0,flex:'1 1 0'}}>

      <strong style={{display:'block',color:'#075b57',fontSize:13}}>الطالب: {person}</strong>

      <span style={{display:'block',fontSize:11,color:'#786f65',marginTop:4}}>آخر تاريخ: {date?String(date).slice(0,10):'غير محدد'}</span>

      <span style={{display:'block',fontSize:11,color:'#786f65',marginTop:3}}>عدد الاستشارات: {rows.length}</span>

      {topics.length>0&&<span style={{display:'block',fontSize:11,color:'#786f65',marginTop:3}}>المواضيع: {topics.join('، ')}</span>}

     </div>

     <div style={{display:'flex',flexDirection:'row',flexWrap:'nowrap',gap:4,flexShrink:0}}>

      <Button style={{padding:'5px 7px',fontSize:10,minHeight:29,whiteSpace:'nowrap'}} onClick={()=>addConsultationForStudent(record)}><Plus size={12}/> إضافة سجل</Button>

      <Button variant="secondary" style={{padding:'5px 7px',fontSize:10,minHeight:29,whiteSpace:'nowrap'}} onClick={()=>openDatabaseRecord(record)}><Edit size={12}/> تعديل</Button>

      <Button variant="secondary" style={{padding:'5px 7px',fontSize:10,minHeight:29,whiteSpace:'nowrap',color:'#b42318'}} onClick={()=>deleteHealthCaseRecord(record)}><Trash2 size={12}/> حذف</Button>

     </div>

    </div>

   }):<div style={{textAlign:'center',padding:24,color:'#81766a'}}>لا توجد استشارات محفوظة حتى الآن.</div>}

  </section>}

  {id==='health-cases'&&<section style={{marginTop:22,padding:18,background:'#fffdf8',border:'1px solid #e5d8c5',borderRadius:16,direction:'rtl'}}>

<h3 style={{margin:'0 0 14px',color:'#075b57'}}>سجلات الحالات الصحية ({meetingRecords.length})</h3>

{meetingRecords.length?[...meetingRecords].sort((a,b)=>String(databaseRecordDate(b)).localeCompare(String(databaseRecordDate(a)))).map(record=><div key={record.id} style={{display:'flex',flexDirection:'row',flexWrap:'nowrap',gap:7,alignItems:'center',justifyContent:'space-between',padding:'8px 10px',border:'1px solid #e5d8c5',borderRadius:10,marginBottom:7,background:'#fff'}}>

<div style={{minWidth:0,flex:'1 1 auto'}}><strong style={{display:'block',color:'#075b57',fontSize:12,lineHeight:1.4,overflowWrap:'anywhere'}}>{databaseRecordTitle(record)}</strong><span style={{display:'block',fontSize:9,color:'#786f65',marginTop:2}}>التاريخ: {databaseRecordDate(record)?String(databaseRecordDate(record)).slice(0,10):'غير محدد'}</span></div>

<div style={{display:'flex',gap:4,flexWrap:'nowrap',flexShrink:0}}><Button style={{padding:'5px 7px',fontSize:10,minHeight:28,whiteSpace:'nowrap'}} onClick={()=>openDatabaseRecord(record)}><Edit size={12}/> تعديل</Button><Button variant="secondary" style={{padding:'5px 7px',fontSize:10,minHeight:28,whiteSpace:'nowrap'}} onClick={()=>deleteHealthCaseRecord(record)}><Trash2 size={12}/> حذف</Button></div>

</div>):<div style={{textAlign:'center',padding:24,color:'#81766a'}}>لا توجد سجلات حالات صحية محفوظة.</div>}

</section>}

  {id==='parliament-team-training'&&<section style={{marginTop:22,padding:18,background:'#fffdf8',border:'1px solid #e5d8c5',borderRadius:16,direction:'rtl'}}>

   <h3 style={{margin:'0 0 14px',color:'#075b57'}}>سجل اللقاءات التدريبية ({meetingRecords.length})</h3>

   {meetingRecords.length?[...meetingRecords].sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||''))).map((record,index)=><div key={record.id} style={{display:'flex',flexWrap:'wrap',gap:10,alignItems:'center',justifyContent:'space-between',padding:'12px',border:'1px solid #e5d8c5',borderRadius:12,marginBottom:9,background:'#fff'}}>

    <div style={{minWidth:0,flex:'1 1 160px'}}>

     <strong style={{display:'block',color:'#075b57'}}>{record.form_data?.values?.['اللقاء']||`اللقاء ${['الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر','الحادي عشر','الثاني عشر','الثالث عشر','الرابع عشر','الخامس عشر','السادس عشر','السابع عشر','الثامن عشر','التاسع عشر','العشرون'][meetingRecords.length-index-1]||meetingRecords.length-index}`}</strong>

     <span style={{display:'block',fontSize:12,color:'#786f65',marginTop:4}}>تاريخ الحفظ: {record.created_at?String(record.created_at).slice(0,10):'—'}</span>

    </div>

    <div style={{display:'flex',gap:7,flexWrap:'wrap'}}>

     <Button onClick={()=>openDatabaseRecord(record)}><Edit size={14}/> تعديل</Button>

     <Button variant="secondary" onClick={()=>{setForm(record.form_data||initial);setActiveMeetingRecordId(record.id);setViewingHistorical(true);setShowMeetingHistory(false);setShowPreview(true);}}><Eye size={14}/> عرض النموذج الرسمي</Button>

    </div>

   </div>):<div style={{textAlign:'center',padding:24,color:'#81766a'}}>لا توجد لقاءات تدريبية محفوظة حتى الآن.</div>}

  </section>}

  <div className="meeting-bottom-note">النموذج الرسمي مخفي افتراضيًا. اضغط «عرض النموذج الرسمي» لمعاينته أو طباعته أو حفظه PDF.</div>

  {showMeetingHistory&&isDatabaseForm&&!isGuidanceFollowup&&<div className="meeting-preview-overlay" role="dialog" aria-modal="true"><div className="meeting-preview-modal" style={{height:'min(82vh,760px)',maxWidth:760}}><div className="meeting-preview-toolbar"><div><strong>السجلات المحفوظة — {title}</strong><span>{id==='hot-case-notice'?'اختر بلاغًا لعرضه':'اختر سجلًا لفتحه وتعديله'}</span></div><div className="meeting-preview-actions"><Button variant="secondary" onClick={()=>setShowMeetingHistory(false)}><X size={15}/> إغلاق</Button></div></div><div style={{padding:18,overflowY:'auto',direction:'rtl'}}>{meetingRecords.length?[...meetingRecords].sort((a,b)=>String(databaseRecordDate(b)).localeCompare(String(databaseRecordDate(a)))).map(record=><div key={record.id} style={{display:'flex',gap:12,alignItems:'center',justifyContent:'space-between',padding:'14px 12px',border:'1px solid #e5d8c5',borderRadius:14,marginBottom:10,background:'#fffdf8'}}><div style={{minWidth:0}}><strong style={{display:'block',color:'#075b57'}}>{databaseRecordTitle(record)}</strong><span style={{display:'block',fontSize:12,color:'#786f65',marginTop:5}}>التاريخ: {databaseRecordDate(record)?String(databaseRecordDate(record)).slice(0,10):'غير محدد'}</span></div><Button onClick={()=>openDatabaseRecord(record)}><Eye size={15}/> {id==='hot-case-notice'?'عرض البلاغ':'فتح وتعديل'}</Button></div>):<div style={{textAlign:'center',padding:36,color:'#81766a'}}>لا توجد سجلات محفوظة حتى الآن.</div>}</div></div></div>}

   {showMeetingHistory&&isSpecialMeeting&&<div className="meeting-preview-overlay" role="dialog" aria-modal="true"><div className="meeting-preview-modal" style={{height:'min(82vh,760px)',maxWidth:760}}><div className="meeting-preview-toolbar"><div><strong>{isParentsMeeting?'سجل اجتماعات أولياء الأمور':isTeacherMeeting?'سجل اجتماعات معلمي/ات المدرسة':'سجل اجتماعات مدير/ة المدرسة'}</strong><span>مرتبة من الأحدث إلى الأقدم حسب تاريخ الاجتماع</span></div><div className="meeting-preview-actions"><Button variant="secondary" onClick={()=>setShowMeetingHistory(false)}><X size={15}/> إغلاق</Button></div></div><div style={{padding:18,overflowY:'auto',direction:'rtl'}}>{sortedMeetingRecords.length?sortedMeetingRecords.map((record,index)=><div key={record.id} style={{display:'flex',gap:12,alignItems:'center',justifyContent:'space-between',padding:'14px 12px',border:'1px solid #e5d8c5',borderRadius:14,marginBottom:10,background:'#fffdf8'}}><div style={{minWidth:0}}><strong style={{display:'block',color:'#075b57'}}>{meetingRecordTopic(record)}</strong><span style={{display:'block',fontSize:12,color:'#786f65',marginTop:5}}>التاريخ: {meetingRecordDate(record)?new Date(`${String(meetingRecordDate(record)).slice(0,10)}T12:00:00`).toLocaleDateString('en-GB'):'غير محدد'} · عدد الحضور: {record.form_data?.values?.['عدد الحضور']||'—'}</span></div><Button onClick={()=>openPreviousMeeting(record)}><Eye size={15}/> عرض</Button></div>):<div style={{textAlign:'center',padding:36,color:'#81766a'}}>لا توجد اجتماعات محفوظة حتى الآن.</div>}</div></div></div>}

  {showPreview&&<div className="meeting-preview-overlay" role="dialog" aria-modal="true"><div className="meeting-preview-modal"><div className="meeting-preview-toolbar"><div><strong>{viewingHistorical&&isGuidanceFollowup?'معاينة اللقاء المحفوظ':viewingHistorical?'محضر اجتماع سابق':'النموذج الرسمي'}</strong><span>{viewingHistorical?'عرض سجل محفوظ — دون تعديل':'المعاينة الحية — البيانات محدثة مباشرة من نموذج الإدخال'}</span></div><div className="meeting-preview-actions"><Button variant="secondary" onClick={()=>document.querySelector('.meeting-preview-modal .official-document')?.requestFullscreen?.()}><Maximize2 size={15}/> عرض كامل</Button><Button variant="secondary" onClick={print}><Printer size={15}/> طباعة / PDF</Button>{!viewingHistorical&&<Button onClick={save}><Save size={15}/> حفظ</Button>}<Button variant="secondary" onClick={()=>setShowPreview(false)}><X size={15}/> إغلاق</Button></div></div><div className="meeting-paper-wrap">{isGuidanceFollowup?<GuidanceMeetingsFollowupPreview title={title} profile={documentProfile} grades={academic.grades||[]} sections={schoolSections} form={form} academicYear={yearName} showAttachments={isGuidanceFollowup}/>:isMeeting?<MeetingFollowupPreview profile={documentProfile} form={form} academic={academicView} directorateRecords={profile?.role==='DIRECTORATE'?directorateMeetingRecords:null}/>:id==='parliament-team-training'?<ParliamentTeamTrainingPreview profile={documentProfile} academic={academicView} form={form}/>:<GenericOfficialPreview title={title} config={config} profile={documentProfile} academic={academicView} form={form} records={meetingRecords} students={students} formId={id} recordId={currentRecordId}/>}</div></div></div>}

 </Page>

}
