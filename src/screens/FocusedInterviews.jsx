import { getArabicError } from '../utils/errorMessages';
import React,{useEffect,useMemo,useState}from'react'
import{Page,Card,Input,Textarea,Button,Select,ErrorNotice}from'../components/UI'
import{currentProfile,listActiveAcademicData,listStudents,listFocusedInterviewFiles,createFocusedInterviewFile,addFocusedInterviewReview,listDirectorates,listSchoolsByDirectorate,createStudentTransferRequest}from'../services/data'
import{Search,Plus,ArrowRight,Save,Lock,FolderOpen,Eye,Printer,Maximize2,X,ArrowLeftRight}from'lucide-react'
import FocusedInterviewsPreview from '../components/officialForms/FocusedInterviewsPreview'
import { closeFocusedInterviewFile, reopenFocusedInterviewFile } from '../services/officialFormsApi'
const yearText=y=>y?.name||((y?.start_date&&y?.end_date)?`${new Date(y.start_date).getFullYear()}/${new Date(y.end_date).getFullYear()}`:'')
const yearPrefix=y=>{const text=String(yearText(y));const m=text.match(/(20)?(\d{2})/);return m?m[2]:String(new Date(y?.start_date||Date.now()).getFullYear()).slice(-2)}
export default function FocusedInterviews(){
 const[profile,setProfile]=useState(null),[years,setYears]=useState([]),[students,setStudents]=useState([]),[files,setFiles]=useState([]),[yearId,setYearId]=useState(''),[query,setQuery]=useState(''),[selected,setSelected]=useState(null),[active,setActive]=useState(null),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[showPreview,setShowPreview]=useState(false),[showTransferInfo,setShowTransferInfo]=useState(false),[directorates,setDirectorates]=useState([]),[transferSchools,setTransferSchools]=useState([]),[transferDirectorateId,setTransferDirectorateId]=useState(''),[transferSchoolId,setTransferSchoolId]=useState(''),[transferNotice,setTransferNotice]=useState(''),[transferSaving,setTransferSaving]=useState(false),[showReviewForm,setShowReviewForm]=useState(false),[review,setReview]=useState({review_date:new Date().toISOString().slice(0,10),topic:'',notes:'',result:'',recommendations:''})
 const[showCloseConfirm,setShowCloseConfirm]=useState(false)
 const[showReopenConfirm,setShowReopenConfirm]=useState(false),[pendingReopenFile,setPendingReopenFile]=useState(null)
 useEffect(()=>{listDirectorates().then(setDirectorates).catch(e=>setError(getArabicError(e, 'تعذر تحميل المديريات.')))},[])
 useEffect(()=>{if(profile){setTransferDirectorateId(profile.directorate_id||profile.schools?.directorate_id||'')}},[profile])
 useEffect(()=>{if(!transferDirectorateId){setTransferSchools([]);setTransferSchoolId('');return}listSchoolsByDirectorate(transferDirectorateId).then(rows=>setTransferSchools(rows.filter(sc=>sc.id!==profile?.school_id))).catch(e=>setError(getArabicError(e, 'تعذر تحميل المدارس.')))},[transferDirectorateId,profile?.school_id])

 const year=years.find(y=>y.id===yearId)
 const load=async()=>{setLoading(true);setError('');try{const[p,a,st]=await Promise.all([currentProfile(),listActiveAcademicData()]);setProfile(p);setYears(a.years||[]);setStudents(await listStudents(p?.school_id, p));const activeYear=a.years?.find(y=>y.is_active)||a.years?.[0];const yid=yearId||activeYear?.id||'';setYearId(yid);setFiles(await listFocusedInterviewFiles(yid,p?.school_id))}catch(e){setError(getArabicError(e, 'تعذر تحميل ملفات المتابعة.'))}finally{setLoading(false)}}
 useEffect(()=>{load()},[])
 useEffect(()=>{if(yearId&&profile)listFocusedInterviewFiles(yearId,profile.school_id).then(setFiles).catch(e=>setError(getArabicError(e)))},[yearId,profile])
 const matches=useMemo(()=>{const q=query.trim().toLowerCase();if(q.length<2)return[];return students.filter(s=>String(s.full_name||'').toLowerCase().includes(q)||String(s.national_id||'').includes(q)).slice(0,20)},[students,query])
 const register=async()=>{
  if(!selected||!yearId)return;
  setSaving(true);
  setError('');
  try{
   const student=selected;
   const existing=files.find(f=>String(f.student_id)===String(student.id));
   if(existing){
    setActive(existing);
    setShowReviewForm(false);
    setSelected(null);
    setQuery('');
    return;
   }
   const f=await createFocusedInterviewFile({
    student_id:student.id,
    school_year_id:yearId,
    student_name:student.full_name,
    national_id:student.national_id||'',
    student_code:student.student_code||'',
    grade_name:student.grades?.name||'',
    section_name:student.sections?.name||'',
    phone:student.phone||student.phone_number||student.mobile||'',
    status:'open'
   });
   setFiles(await listFocusedInterviewFiles(yearId,profile?.school_id));
   setActive({...f,focused_interview_reviews:[]});
   setShowReviewForm(false);
   setSelected(null);
   setQuery('');
  }catch(e){
   if(e.code==='23505'){
    try{
     const updated=await listFocusedInterviewFiles(yearId,profile?.school_id);
     setFiles(updated);
     const existing=updated.find(f=>String(f.student_id)===String(selected?.id));
     if(existing){
      setActive(existing);
      setShowReviewForm(false);
      setSelected(null);
      setQuery('');
      return;
     }
    }catch(refreshError){
     setError(getArabicError(refreshError, 'تعذر تحديث ملفات المتابعة.'));
     return;
    }
   }
   setError(e.code==='23505'
    ? 'هذا الطالب لديه ملف متابعة مسجل مسبقًا في السنة الدراسية الحالية. يمكنك فتح الملف الموجود ومتابعة العمل عليه.'
    : (e.message||'تعذر تسجيل الطالب.'));
  }finally{
   setSaving(false);
  }
 }
 const addReview=async()=>{if(!active||!review.topic.trim())return setError('أدخل موضوع المراجعة.');setSaving(true);setError('');try{await addFocusedInterviewReview({file_id:active.id,...review});const updated=await listFocusedInterviewFiles(yearId,profile?.school_id);setFiles(updated);setActive(updated.find(f=>f.id===active.id)||active);setReview({review_date:new Date().toISOString().slice(0,10),topic:'',notes:'',result:'',recommendations:''});setShowReviewForm(false)}catch(e){setError(getArabicError(e, 'تعذر إضافة المراجعة.'))}finally{setSaving(false)}}
 const submitTransferRequest=async()=>{if(!active||!profile?.school_id||!transferSchoolId)return;setTransferSaving(true);setTransferNotice('');setError('');try{await createStudentTransferRequest({student_id:active.student_id,school_year_id:active.school_year_id,to_school_id:transferSchoolId,from_grade_id:active.grade_id||null,from_section_id:active.section_id||null});setTransferNotice('تم إرسال طلب النقل إلى المدرسة المستقبِلة بنجاح. سيبقى الطالب في مدرسته الحالية حتى قبول الطلب. عند القبول تحدد المدرسة المستقبِلة الصف والشعبة وتصدر رقم متابعة جديدًا مع الاحتفاظ بالملف السابق كاملًا.')}catch(e){setError(getArabicError(e, 'تعذر إرسال طلب النقل. تأكد من تنفيذ ملف SQL الخاص بطلبات النقل.'))}finally{setTransferSaving(false)}}
 const closeFile=async()=>{
  if(!active||active.status==='closed')return
  setSaving(true);setError('')
  try{
   await closeFocusedInterviewFile(active.id)
   const updated=await listFocusedInterviewFiles(yearId,profile?.school_id)
   setFiles(updated)
   setActive(updated.find(f=>f.id===active.id)||{...active,status:'closed',closed_at:new Date().toISOString()})
   setShowReviewForm(false)
   setShowPreview(false)
   setShowCloseConfirm(false)
  }catch(e){setError(e.message||'تعذر إغلاق الملف.')}
  finally{setSaving(false)}
 }


 const reopenFile=(file)=>{
  if(!file||file.status!=='closed')return;
  setPendingReopenFile(file);
  setError('');
  setShowReopenConfirm(true);
 }
 const confirmReopenFile=async()=>{
  const file=pendingReopenFile;
  if(!file)return;
  setSaving(true);setError('');
  try{
   await reopenFocusedInterviewFile(file.id);
   const updated=await listFocusedInterviewFiles(yearId,profile?.school_id);
   setFiles(updated);
   const reopened=updated.find(f=>f.id===file.id);
   if(reopened){
    setActive(reopened);
    setShowReviewForm(false);
    setShowPreview(false);
   }
   setShowReopenConfirm(false);
   setPendingReopenFile(null);
  }catch(e){setError(e.message||'تعذرت إعادة فتح الملف.')}
  finally{setSaving(false)}
 }
 useEffect(()=>{if(active?.id){document.getElementById('focused-active-file')?.scrollIntoView({behavior:'smooth',block:'start'})}},[active?.id])
 const openFile=f=>{setActive(f);setShowReviewForm(false);setShowPreview(false);setError('')}
 return <Page title="نموذج رصد ومتابعة المقابلات الفردية المركزة" sub="ملف مستقل لكل طالب في كل سنة دراسية، مع أرشفة الملفات السابقة للقراءة فقط.">{error&&<ErrorNotice>{error}</ErrorNotice>}<Card><div className="form-grid two"><Select label="السنة الدراسية" value={yearId} onChange={e=>{setYearId(e.target.value);setActive(null);setShowReviewForm(false);setShowPreview(false)}}><option value="">اختر السنة</option>{years.map(y=><option key={y.id} value={y.id}>{yearText(y)}</option>)}</Select><Input label="البحث عن ملف برقم المتابعة أو اسم الطالب" value={query} onChange={e=>setQuery(e.target.value)} placeholder="مثال: 260001 أو اسم الطالب"/></div>{query.trim().length>=2&&<div className="table-wrap"><table className="table"><thead><tr><th>الاسم</th><th>الصف</th><th>الشعبة</th><th>رقم الهوية</th><th>الهاتف</th><th>إجراء</th></tr></thead><tbody>{[...matches,...files.filter(f=>String(f.serial_number||'').includes(query.trim())||String(f.student_name||'').includes(query.trim()))].map((s,i)=>{const f=s.serial_number?s:null;return <tr key={f?.id||s.id}><td>{f?.student_name||s.full_name}</td><td>{f?.grade_name||s.grades?.name||'—'}</td><td>{f?.section_name||s.sections?.name||'—'}</td><td>{f?.national_id||s.national_id||'—'}</td><td>{f?.phone||s.phone||s.phone_number||'—'}</td><td>{f?<Button onClick={()=>openFile(f)}>عرض السجل {f.serial_number}</Button>:<Button onClick={()=>setSelected(s)}>اختيار الطالب</Button>}</td></tr>})}</tbody></table></div>}{selected&&<div className="selected-work-type">الطالب المحدد: <strong>{selected.full_name}</strong> — راجع البيانات ثم سجّله في ملف المتابعة.<Button loading={saving} onClick={register}>تسجيل الطالب وفتح ملف</Button></div>}</Card>
 <Card><div className="section-title"><h2>ملفات السنة الدراسية</h2></div>{loading?<div className="loading">جارٍ التحميل...</div>:files.filter(f=>f.status!=='closed').length===0?<p>لا توجد ملفات مقابلات نشطة لهذه السنة.</p>:<div className="table-wrap"><table className="table"><thead><tr><th>الرقم</th><th>اسم الطالب</th><th>الصف</th><th>الشعبة</th><th>عدد المراجعات</th><th>الحالة</th><th></th></tr></thead><tbody>{files.filter(f=>f.status!=='closed').map(f=><tr key={f.id}><td><strong>{f.serial_number}</strong></td><td>{f.student_name}</td><td>{f.grade_name||'—'}</td><td>{f.section_name||'—'}</td><td>{f.focused_interview_reviews?.length||0}</td><td>{f.status==='closed'?'مغلق':'مفتوح'}</td><td><div className="focused-file-actions"><Button onClick={()=>openFile(f)}>عرض السجل</Button><Button variant="secondary" onClick={()=>{setActive(f);setShowTransferInfo(true);setShowPreview(false);setShowReviewForm(false);setTransferDirectorateId('');setTransferSchoolId('');setTransferNotice('')}}><ArrowLeftRight size={15}/> نقل الطالب</Button></div></td></tr>)}</tbody></table></div>}</Card>

 {files.some(f=>f.status==='closed')&&<Card><div className="section-title"><h2><Lock size={18}/> أرشيف الملفات المغلقة</h2></div><div className="table-wrap"><table className="table"><thead><tr><th>الرقم</th><th>اسم الطالب</th><th>الصف</th><th>الشعبة</th><th>عدد المراجعات</th><th>الحالة</th><th>السجل</th></tr></thead><tbody>{files.filter(f=>f.status==='closed').map(f=><tr key={f.id}><td><strong>{f.serial_number}</strong></td><td>{f.student_name}</td><td>{f.grade_name||'—'}</td><td>{f.section_name||'—'}</td><td>{f.focused_interview_reviews?.length||0}</td><td>مغلق</td><td><div className="focused-file-actions"><Button onClick={()=>openFile(f)}>عرض السجل</Button><Button loading={saving} disabled={saving} onClick={()=>reopenFile(f)}>إعادة فتح الملف</Button></div></td></tr>)}</tbody></table></div></Card>}

 {showReopenConfirm&&pendingReopenFile&&<div className="meeting-preview-overlay focused-close-overlay" role="dialog" aria-modal="true"><div className="focused-close-confirm"><FolderOpen size={30}/><h3>تأكيد إعادة فتح الملف</h3><p>هل تريد إعادة فتح ملف الطالب <strong>{pendingReopenFile.student_name}</strong>؟</p><p>سيعود الملف نفسه إلى الملفات النشطة مع الاحتفاظ بجميع المراجعات السابقة.</p>{error&&<p className="focused-close-error">{error}</p>}<div className="meeting-entry-actions"><Button variant="secondary" disabled={saving} onClick={()=>{setShowReopenConfirm(false);setPendingReopenFile(null)}}>إلغاء</Button><Button loading={saving} disabled={saving} onClick={confirmReopenFile}><FolderOpen size={16}/> تأكيد إعادة الفتح</Button></div></div></div>}{showCloseConfirm&&active&&<div className="meeting-preview-overlay focused-close-overlay" role="dialog" aria-modal="true"><div className="focused-close-confirm"><Lock size={30}/><h3>تأكيد إغلاق الملف</h3><p>هل تريد إغلاق ملف الطالب <strong>{active.student_name}</strong>؟</p><p>سيصبح الملف للقراءة فقط وينتقل إلى الأرشيف.</p>{error&&<p className="focused-close-error">{error}</p>}<div className="meeting-entry-actions"><Button variant="secondary" onClick={()=>setShowCloseConfirm(false)}>إلغاء</Button><Button loading={saving} disabled={saving} onClick={closeFile}><Lock size={16}/> تأكيد الإغلاق</Button></div></div></div>}
 {active&&<div id="focused-active-file"><Card><div className="section-title"><div><h2><FolderOpen size={18}/> ملف الطالب {active.serial_number}</h2><span>{active.student_name} — {active.grade_name} / {active.section_name}</span></div><Button onClick={()=>{setActive(null);setShowReviewForm(false);setShowPreview(false)}}><ArrowRight size={16}/> رجوع</Button></div>{active.status==='closed'?<div className="selected-work-type"><Lock size={16}/> هذا الملف مؤرشف ومغلق — للقراءة فقط.<Button loading={saving} disabled={saving} onClick={()=>reopenFile(active)}>إعادة فتح الملف</Button></div>:<div className="meeting-entry-actions"><Button onClick={()=>{setShowReviewForm(v=>!v);setError('')}}><Plus size={16}/>{showReviewForm?'إلغاء إضافة مراجعة':'إضافة مراجعة'}</Button><Button variant="secondary" onClick={()=>setShowPreview(true)}><Eye size={16}/> عرض النموذج الرسمي</Button><Button loading={saving} disabled={saving} onClick={()=>setShowCloseConfirm(true)}><Lock size={16}/> إغلاق الملف</Button></div>}{showReviewForm&&active.status!=='closed'&&<><h3>إضافة مراجعة جديدة</h3><div className="form-grid two"><Input label="تاريخ المراجعة" type="date" value={review.review_date} onChange={e=>setReview({...review,review_date:e.target.value})}/><Input label="موضوع المقابلة" value={review.topic} onChange={e=>setReview({...review,topic:e.target.value})}/><Textarea label="ملخص المقابلة والملاحظات" value={review.notes} onChange={e=>setReview({...review,notes:e.target.value})}/><Textarea label="النتيجة" value={review.result} onChange={e=>setReview({...review,result:e.target.value})}/><Textarea label="التوصيات والمتابعة" value={review.recommendations} onChange={e=>setReview({...review,recommendations:e.target.value})}/></div><div className="meeting-entry-actions"><Button variant="secondary" loading={saving} onClick={addReview}><Save size={16}/> حفظ البيانات</Button></div></>}
 <h3 className="focused-reviews-title">سجل مراجعات الطالب: {active.student_name} — رقم الملف: {active.serial_number}</h3>{(active.focused_interview_reviews||[]).length===0?<p>لا توجد مراجعات مسجلة لهذا الملف.</p>:<div className="focused-reviews-table-wrap"><table className="focused-reviews-table"><thead><tr><th>رقم المراجعة</th><th>تاريخ المراجعة</th><th>موضوع المقابلة</th><th>ملخص المقابلة والملاحظات</th><th>النتيجة</th><th>التوصيات والمتابعة</th></tr></thead><tbody>{(active.focused_interview_reviews||[]).sort((a,b)=>String(b.review_date).localeCompare(String(a.review_date))).map((r,i)=><tr key={r.id}><td><strong>مراجعة {i+1}</strong></td><td><time>{r.review_date||"—"}</time></td><td>{r.topic||"—"}</td><td>{r.notes||"—"}</td><td>{r.result||"—"}</td><td>{r.recommendations||"—"}</td></tr>)}</tbody></table></div>}</Card></div>}{showTransferInfo&&active&&<div className="meeting-preview-overlay" role="dialog" aria-modal="true"><div className="focused-transfer-modal"><div className="focused-transfer-modal-head"><h3><ArrowLeftRight size={18}/> نقل الطالب</h3><Button variant="secondary" onClick={()=>setShowTransferInfo(false)}><X size={15}/> إغلاق</Button></div><p>الطالب: <strong>{active.student_name}</strong> — رقم المتابعة: <strong>{active.serial_number}</strong><br/><span className="focused-transfer-current-place">المدرسة الحالية: {profile?.schools?.name||"—"} | الصف: {active.grade_name||"—"} | الشعبة: {active.section_name||"—"}</span></p><div className="focused-transfer-fields"><Select label="المديرية الجديدة" value={transferDirectorateId} onChange={e=>{setTransferDirectorateId(e.target.value);setTransferSchoolId('');setTransferNotice('')}}><option value="">اختر المديرية</option>{directorates.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</Select><Select label="المدرسة الجديدة" value={transferSchoolId} onChange={e=>{setTransferSchoolId(e.target.value);setTransferNotice('')}} disabled={!transferDirectorateId}><option value="">اختر المدرسة</option>{transferSchools.map(sc=><option key={sc.id} value={sc.id}>{sc.name}</option>)}</Select></div><Button disabled={!transferDirectorateId||!transferSchoolId||transferSaving} loading={transferSaving} onClick={submitTransferRequest}>إرسال طلب النقل</Button>{transferNotice&&<p className="focused-transfer-notice">{transferNotice}</p>}</div></div>}{showPreview&&active&&<div className="meeting-preview-overlay" role="dialog" aria-modal="true"><div className="meeting-preview-modal"><div className="meeting-preview-toolbar"><div><strong>النموذج الرسمي</strong><span>معاينة بيانات ملف المقابلات الفردية المركزة</span></div><div className="meeting-preview-actions"><Button variant="secondary" onClick={()=>document.querySelector('.meeting-preview-modal .official-document')?.requestFullscreen?.()}><Maximize2 size={15}/> عرض كامل</Button><Button variant="secondary" onClick={()=>window.print()}><Printer size={15}/> طباعة / PDF</Button><Button variant="secondary" onClick={()=>setShowPreview(false)}><X size={15}/> إغلاق</Button></div></div><div className="meeting-paper-wrap"><FocusedInterviewsPreview profile={profile} file={active} academicYear={yearText(year)}/></div></div></div>}</Page>
}
