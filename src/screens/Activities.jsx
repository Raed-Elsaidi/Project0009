import { getArabicError } from '../utils/errorMessages';
import React,{useEffect,useMemo,useRef,useState} from 'react'

import {useSearchParams} from 'react-router-dom'

import {Page,Card,Input,Textarea,Button,Select,ErrorNotice,Empty} from '../components/UI'

import {currentProfile,listActiveAcademicData,listSchoolEvents,saveSchoolEvent,uploadSchoolEventAttachment,openSchoolEventAttachment,getSchoolEventAttachmentUrl,deleteSchoolEventAttachment,deleteSchoolEvent,linkWeeklyWork} from '../services/data'

import OfficialDocumentHeader from '../components/officialForms/OfficialDocumentHeader'

import {Save,Edit3,Trash2,Paperclip,ExternalLink,X,RefreshCw,CalendarDays,FileText,Eye,Printer} from 'lucide-react'



const pad=n=>String(n).padStart(2,'0')

const today=()=>{const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`}

const dayName=date=>date?new Intl.DateTimeFormat('ar',{weekday:'long'}).format(new Date(`${date}T12:00:00`)):''

const blank=()=>({event_date:today(),event_name:'',details:'',school_year_id:'',semester_id:''})

const semesterForDate=(date,semesters,yearId)=>{

 const month=Number(String(date||'').split('-')[1]);

 const type=month>=8&&month<=12?'FIRST':month>=1&&month<=6?'SECOND':'';

 if(!type)return '';

 return semesters.find(x=>String(x.type||'').toUpperCase()===type&&String(x.school_year_id)===String(yearId))?.id||'';

};

const dateLabel=value=>value?new Date(`${value}T12:00:00`).toLocaleDateString('en-GB'):'—'



export default function Activities(){

 const [params]=useSearchParams(); const weeklyItemId=params.get('weekly_item_id'); const recordId=params.get('record_id');

 const [profile,setProfile]=useState(null),[academic,setAcademic]=useState({years:[],semesters:[]}),[events,setEvents]=useState([])

 const [filters,setFilters]=useState({school_year_id:params.get('year_id')||'',semester_id:params.get('semester_id')||''}),[form,setForm]=useState(blank()),[editing,setEditing]=useState(null),[files,setFiles]=useState([])

 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[showPreview,setShowPreview]=useState(false),[previewEvent,setPreviewEvent]=useState(null),[previewUrls,setPreviewUrls]=useState({})

 const fileRef=useRef(null)

 const yearName=id=>academic.years.find(x=>String(x.id)===String(id))?.name||'—'

 const semesterName=id=>{const x=academic.semesters.find(s=>String(s.id)===String(id));return x?(x.name|| (x.type==='SECOND'?'الثاني':'الأول')):'—'}

 const load=async()=>{setLoading(true);setError('');try{const [p,a]=await Promise.all([currentProfile(),listActiveAcademicData()]);setProfile(p);setAcademic(a);const year=filters.school_year_id||a.years?.[0]?.id||'';const dateSemester=semesterForDate(form.event_date,a.semesters,year);const selectedId=filters.semester_id||form.semester_id;const current=a.semesters?.find(x=>String(x.id)===String(selectedId)&&String(x.school_year_id)===String(year));const semester=current?.id||dateSemester||'';setFilters(f=>({...f,school_year_id:f.school_year_id||year,semester_id:semester}));setForm(f=>({...f,school_year_id:f.school_year_id||year,semester_id:semester}));const rows=await listSchoolEvents(year,semester);setEvents(rows);if(recordId){const linked=rows.find(e=>String(e.id)===String(recordId));if(linked){setEditing(linked.id);setForm({event_date:linked.event_date,event_name:linked.event_name||'',details:linked.details||'',school_year_id:linked.school_year_id,semester_id:linked.semester_id})}}}catch(e){setError(getArabicError(e, 'تعذر تحميل سجل الفعاليات.'))}finally{setLoading(false)}}

 useEffect(()=>{load()},[])

 const refresh=async()=>{try{setEvents(await listSchoolEvents(filters.school_year_id,filters.semester_id))}catch(e){setError(getArabicError(e, 'تعذر تحديث السجلات.'))}}

 const filteredSemesters=useMemo(()=>academic.semesters.filter(s=>!filters.school_year_id||String(s.school_year_id)===String(filters.school_year_id)),[academic.semesters,filters.school_year_id])

 const changeYear=value=>{

 const semester=semesterForDate(form.event_date,academic.semesters,value);

 setFilters(f=>({...f,school_year_id:value,semester_id:semester}));

 setForm(f=>({...f,school_year_id:value,semester_id:semester}));

}

 const edit=event=>{setPreviewEvent(null);setEditing(event.id);setForm({event_date:event.event_date,event_name:event.event_name||'',details:event.details||'',school_year_id:event.school_year_id,semester_id:event.semester_id});setFiles([]);setError('');setNotice('')}

 const reset=()=>{setEditing(null);setForm({...blank(),school_year_id:filters.school_year_id,semester_id:filters.semester_id});setFiles([]);if(fileRef.current)fileRef.current.value=''}

 const save=async()=>{setError('');setNotice('');if(!form.event_date||!form.event_name.trim()){setError('أدخل التاريخ واسم الفعالية.');return}if(!form.school_year_id||!form.semester_id){setError('اختر السنة الدراسية والفصل.');return}setSaving(true);try{const row=await saveSchoolEvent({event_date:form.event_date,event_name:form.event_name.trim(),details:form.details.trim(),school_year_id:form.school_year_id,semester_id:form.semester_id},editing);for(const file of files)await uploadSchoolEventAttachment(row.id,file);let linkWarning='';if(weeklyItemId){try{await linkWeeklyWork(weeklyItemId,{work_record_id:row.id,work_route:'/activities',work_label:'فعاليات'})}catch(linkError){linkWarning=' تم حفظ الفعالية، لكن تعذر ربطها ببند الجدول الأسبوعي: '+(linkError.message||'تحقق من الاتصال.')}}setNotice((editing?'تم تحديث الفعالية بنجاح.':'تمت إضافة الفعالية بنجاح.')+linkWarning);reset();await refresh()}catch(e){setError(getArabicError(e, 'تعذر حفظ الفعالية.'))}finally{setSaving(false)}}

 const openOfficialPreview=event=>{const source=event||{...form,school_event_attachments:(editing?(events.find(e=>e.id===editing)?.school_event_attachments||[]):[]),_newFiles:files};setPreviewEvent(source);setPreviewUrls({});setShowPreview(true)}

 useEffect(()=>{let active=true;const attachments=previewEvent?.school_event_attachments||[];if(!showPreview||!attachments.length){setPreviewUrls({});return()=>{active=false}};(async()=>{const entries=await Promise.all(attachments.map(async a=>{try{return [a.storage_path,await getSchoolEventAttachmentUrl(a.storage_path)]}catch{return [a.storage_path,'']}}));if(active)setPreviewUrls(Object.fromEntries(entries))})();return()=>{active=false}},[showPreview,previewEvent])

 const remove=async event=>{if(!confirm(`هل تريد حذف الفعالية «${event.event_name}» وجميع مرفقاتها؟`))return;setError('');try{await deleteSchoolEvent(event.id);setEvents(rows=>rows.filter(x=>x.id!==event.id));setNotice('تم حذف الفعالية ومرفقاتها.')}catch(e){setError(getArabicError(e, 'تعذر حذف الفعالية.'))}}

 const removeAttachment=async attachment=>{if(!confirm(`حذف المرفق «${attachment.file_name}»؟`))return;try{await deleteSchoolEventAttachment(attachment);setEvents(rows=>rows.map(e=>e.id===editing?{...e,school_event_attachments:(e.school_event_attachments||[]).filter(a=>a.id!==attachment.id)}:e));setNotice('تم حذف المرفق.')}catch(e){setError(getArabicError(e, 'تعذر حذف المرفق.'))}}

 return <Page title="الفعاليات" sub="سجل مستقل لتوثيق فعاليات المدرسة ومتابعة تفاصيلها ومرفقاتها." actions={<Button variant="secondary" onClick={refresh}><RefreshCw size={16}/> تحديث السجل</Button>}>

  {error&&<ErrorNotice>{error}</ErrorNotice>}{notice&&<div className="notice">{notice}</div>}

  <Card>

   <div className="section-title"><div><h2><CalendarDays size={19}/> الفعاليات</h2><span>تُجلب البيانات الإدارية تلقائيًا من حسابك والمدرسة المرتبطة به.</span></div></div>

   <div className="form-grid two"><Input label="اسم المرشد التربوي" value={profile?.full_name||'—'} readOnly/><Input label="اسم المدير" value={profile?.manager_name||'غير محدد في الملف الشخصي'} readOnly/><Input label="اسم المديرية" value={profile?.directorates?.name||'—'} readOnly/><Input label="اسم المدرسة" value={profile?.schools?.name||'—'} readOnly/></div>

   <div className="form-grid two"><Select label="السنة الدراسية" value={filters.school_year_id} onChange={e=>changeYear(e.target.value)}><option value="">اختر السنة</option>{academic.years.map(y=><option key={y.id} value={y.id}>{y.name}</option>)}</Select><Select label="الفصل الدراسي" value={filters.semester_id} onChange={e=>{

 const value=e.target.value;

 setFilters(f=>({...f,semester_id:value}));

 setForm(f=>({...f,semester_id:value,school_year_id:filters.school_year_id}));

}}><option value="">اختر الفصل</option>{filteredSemesters.map(s=><option key={s.id} value={s.id}>{s.name|| (s.type==='SECOND'?'الثاني':'الأول')}</option>)}</Select></div>

  </Card>

  <Card>

   <div className="section-title"><div><h2>الفعاليات</h2><span>{editing?'تعديل بيانات الفعالية':'أدخل بيانات الفعالية ثم اضغط حفظ البيانات.'} — يُحدد تاريخ اليوم تلقائيًا عند إضافة فعالية.</span></div><div className="row-actions">{editing&&<Button variant="secondary" onClick={reset}><X size={16}/> إلغاء التعديل</Button>}</div></div>





   <div className="form-grid two"><Input label="التاريخ" type="date" value={form.event_date} onChange={e=>setForm(f=>({...f,event_date:e.target.value,semester_id:semesterForDate(e.target.value,academic.semesters,f.school_year_id)||f.semester_id}))}/><Input label="اليوم" value={dayName(form.event_date)} readOnly/><Input label="اسم الفعالية" value={form.event_name} onChange={e=>setForm(f=>({...f,event_name:e.target.value}))} placeholder="أدخل اسم الفعالية"/></div>

   <Textarea label="تفاصيل الفعالية" rows={4} value={form.details} onChange={e=>setForm(f=>({...f,details:e.target.value}))} placeholder="اكتب تفاصيل الفعالية وأهدافها ومجرياتها..."/>

   <div className="field"><span>مرفقات الفعالية</span><input ref={fileRef} type="file" multiple accept="image/*,video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp" onChange={e=>setFiles(Array.from(e.target.files||[]))}/><small>صور أو فيديوهات MP4 وWEBM وMOV أو PDF وملفات Office، بحد أقصى 100 MB لكل ملف.</small>{files.length>0&&<small>ملفات جاهزة للرفع: {files.map(f=>f.name).join('، ')}</small>}</div>

   {editing&&(events.find(e=>e.id===editing)?.school_event_attachments||[]).length>0&&<div className="event-attachments-current"><strong>المرفقات الحالية</strong>{events.find(e=>e.id===editing).school_event_attachments.map(a=><div key={a.id} className="event-attachment-row"><FileText size={15}/><span>{a.file_name}</span><Button variant="secondary" onClick={()=>openSchoolEventAttachment(a.storage_path)}><ExternalLink size={14}/> فتح</Button><Button variant="secondary" onClick={()=>removeAttachment(a)}><Trash2 size={14}/> حذف</Button></div>)}</div>}

   <div className="row-actions"><Button loading={saving} onClick={save}><Save size={16}/> {editing?'حفظ التعديلات':'حفظ البيانات'}</Button><Button variant="secondary" onClick={()=>openOfficialPreview(null)}><Eye size={16}/> عرض النموذج الرسمي</Button></div>

  </Card>

  <Card><div className="section-title"><div><h2>جدول الفعاليات</h2><span>{events.length} فعالية مسجلة — {yearName(filters.school_year_id)} / الفصل {semesterName(filters.semester_id)}</span></div></div>

   {loading?<div className="loading">جارٍ تحميل الفعاليات...</div>:events.length===0?<Empty title="لا توجد فعاليات مسجلة" text="أضف أول فعالية من النموذج أعلاه."/>:<div className="official-entry-table-wrap"><table className="official-entry-table"><thead><tr>{['اليوم','التاريخ','اسم الفعالية','تفاصيل الفعالية','المرفقات','الإجراءات'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{events.map(event=><tr key={event.id}><td>{dayName(event.event_date)}</td><td>{dateLabel(event.event_date)}</td><td>{event.event_name}</td><td style={{whiteSpace:'pre-wrap',minWidth:180}}>{event.details||'—'}</td><td>{(event.school_event_attachments||[]).length?event.school_event_attachments.map(a=><div key={a.id} className="event-attachment-row"><Paperclip size={14}/><button type="button" className="event-file-link" onClick={()=>openSchoolEventAttachment(a.storage_path)}>{a.file_name}</button></div>):'—'}</td><td className="event-actions-cell"><div className="event-actions-grid"><Button variant="secondary" onClick={()=>openOfficialPreview(event)}><FileText size={14}/> عرض النموذج الرسمي</Button><Button variant="secondary" onClick={()=>edit(event)}><Edit3 size={14}/> تعديل</Button><Button variant="secondary" color="danger" onClick={()=>remove(event)}><Trash2 size={14}/> حذف</Button></div></td></tr>)}</tbody></table></div>}

  </Card>

  {showPreview&&previewEvent&&<div className="event-preview-overlay" role="dialog" aria-modal="true" aria-label="النموذج الرسمي للفعالية"><div className="event-preview-modal"><div className="event-preview-toolbar"><strong>النموذج الرسمي — فعاليات</strong><div className="row-actions"><Button variant="secondary" onClick={()=>window.print()}><Printer size={15}/> طباعة / PDF</Button><Button variant="secondary" onClick={()=>setShowPreview(false)}><X size={15}/> إغلاق</Button></div></div><div className="event-official-paper official-document event-visit-layout" dir="rtl"><OfficialDocumentHeader profile={profile}/><div className="official-doc-heading event-doc-heading"><h1>نموذج توثيق فعالية مدرسية</h1><p>للعام الدراسي {yearName(previewEvent.school_year_id||form.school_year_id)} — الفصل الدراسي {semesterName(previewEvent.semester_id||form.semester_id)}</p>,</div><div className="event-visit-meta"><div className="event-visit-line event-visit-date-line"><strong>اليوم والتاريخ</strong><span>{dayName(previewEvent.event_date)||'........................'}　 —　 {previewEvent.event_date||'........................'}</span></div><div className="event-visit-line"><strong>اسم الفعالية</strong><span>{previewEvent.event_name||'........................'}</span></div><div className="event-visit-line event-visit-details"><strong>تفاصيل الفعالية</strong><span>{previewEvent.details||'........................'}</span></div></div><h3>مرفقات الفعالية</h3>{(previewEvent.school_event_attachments||[]).length?<div className="event-preview-attachments">{(previewEvent.school_event_attachments||[]).map((a,i)=>{const url=previewUrls[a.storage_path]||'';const name=a.file_name||`مرفق ${i+1}`;const type=(a.mime_type||'').toLowerCase();const imageFile=type.startsWith('image/')||/\.(png|jpe?g|gif|webp|bmp)$/i.test(name);const videoFile=type.startsWith('video/')||/\.(mp4|webm|mov)$/i.test(name);const pdfFile=type==='application/pdf'||/\.pdf$/i.test(name);return <div className="event-preview-attachment" key={a.id||name}><strong>{name}</strong>{url&&imageFile&&<img src={url} alt={name}/>}{url&&videoFile&&<video src={url} controls playsInline/>}{url&&pdfFile&&<iframe title={name} src={url}/>}{url&&<a href={url} target="_blank" rel="noreferrer">فتح / تنزيل المرفق</a>}{!url&&<span>تعذرت معاينة الملف؛ يمكن فتحه من سجل الفعاليات.</span>}</div>})}</div>:'لا توجد مرفقات مسجلة.'}{(previewEvent._newFiles||[]).length>0&&<p>مرفقات جديدة: {previewEvent._newFiles.map(f=>f.name).join('، ')}</p>}<div className="official-signature-block event-signature-block"><div><strong>اسم المرشد/ة التربوي/ة</strong><span>{profile?.full_name||'........................'}</span></div><div><strong>اسم المدير/ة</strong><span>{profile?.manager_name||'........................'}</span></div></div></div></div></div>}

 </Page>

}
