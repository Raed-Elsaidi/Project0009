import React from 'react'
import OfficialDocumentHeader from './OfficialDocumentHeader'

const PEOPLE = [
  'مدير المدرسة',
  'المعلم',
  'ولي الأمر',
  'مؤسسات أخرى',
  'تدريب خريجي الجامعات'
]

export default function MeetingFollowupPreview({
  profile,
  form,
  academic,
  directorateRecords = null
}) {
  const years = academic?.years || []
  const semesters = academic?.semesters || []

  const year = years.find(y => y.id === form?.school_year_id)
  const semester = semesters.find(s => s.id === form?.semester_id)

  // عرض رئيس القسم: تجميع سجلات جميع المدارس حسب اسم المدرسة.
  if (profile?.role === 'DIRECTORATE' && Array.isArray(directorateRecords)) {
    const grouped = new Map()

    directorateRecords.forEach(record => {
      const schoolName = record.school_name || 'مدرسة غير محددة'
      if (!grouped.has(schoolName)) grouped.set(schoolName, [])

      const date = record.interview_date || ''
      const dateObject = date ? new Date(`${String(date).slice(0,10)}T12:00:00`) : null
      const day = dateObject && !Number.isNaN(dateObject.getTime())
        ? ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'][dateObject.getDay()]
        : ''

      grouped.get(schoolName).push({
        day,
        date,
        time: record.interview_time || '',
        person: record.person || '',
        topic: record.topic || '',
        actions: record.result || record.notes || '',
        counselor_name: record.counselor_name || '',
        record_date: record.created_at || ''
      })
    })

    const schools = [...grouped.entries()].sort((a, b) =>
      a[0].localeCompare(b[0], 'ar')
    )

    const selectedSchoolId = String(profile?.school_id || '')
  const selectedSchoolNames = new Set(
    directorateRecords
      .filter(record => String(record.school_id) === selectedSchoolId)
      .map(record => record.school_name || 'مدرسة غير محددة')
  )
  const displaySchools = schools.filter(([schoolName]) =>
    selectedSchoolNames.has(schoolName)
  )

  const schoolCount = schools.length
    const totalRows = schools.reduce(
      (sum, [, rows]) => sum + rows.length, 0
    )

    const countPerson = (rows, person) =>
      rows.filter(row => row.person === person).length

    return (
      <div className="official-document">
        <OfficialDocumentHeader profile={profile}/>

        <section className="official-doc-heading">
          <h1>ملف المقابلات</h1>
          <h2>متابعة مقابلات مدارس المديرية</h2>
          <p>
            العام الدراسي <b>{year?.name || 'جميع السنوات'}</b>
            {' '} — الفصل الدراسي <b>{semester?.name || 'جميع الفصول'}</b>
          </p>
          <p>عرض تجميعي لسجلات المقابلات حسب المدرسة</p>
        </section>

        <section className="official-summary">
          <h2>ملخص المديرية</h2>
          <p>عدد المدارس التي لديها مقابلات: <b>{schoolCount}</b></p>
          <p>إجمالي المقابلات المسجلة: <b>{totalRows}</b></p>
          <table className="official-doc-table">
            <thead>
              <tr>
                <th>الشخص الذي تمت مقابلته</th>
                <th>المجموع العام</th>
              </tr>
            </thead>
            <tbody>
              {PEOPLE.map(person => (
                <tr key={person}>
                  <td>{person}</td>
                  <td>
                    {schools.reduce(
                      (sum, [, rows]) => sum + countPerson(rows, person), 0
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {displaySchools.length === 0 ? (
          <p style={{textAlign:'center', padding:24}}>
            لا توجد مقابلات مسجلة للمدرسة المختارة.
          </p>
        ) : displaySchools.map(([schoolName, rows], schoolIndex) => (
          <section
            className="official-summary"
            key={schoolName}
            style={{marginTop:24, pageBreakInside:'avoid'}}
          >
            <h2>
              {schoolIndex + 1}. {schoolName}
            </h2>
            <p>عدد المقابلات: <b>{rows.length}</b></p>

            <table className="official-doc-table meeting-main-table">
              <thead>
                <tr>
                  <th>الرقم</th>
                  <th>اليوم</th>
                  <th>التاريخ</th>
                  <th>ساعة اللقاء</th>
                  <th>الشخص الذي تمت مقابلته</th>
                  <th>موضوع المقابلة</th>
                  <th>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={`${schoolName}-${index}`}>
                    <td>{index + 1}</td>
                    <td>{row.day || ''}</td>
                    <td dir="ltr" className="meeting-date-time-cell" style={{fontSize: "6px", lineHeight: 1}}>{row.date || ""}</td>
                    <td dir="ltr" className="meeting-date-time-cell" style={{fontSize: "6px", lineHeight: 1}}>{row.time || ""}</td>
                    <td>{row.person || ''}</td>
                    <td>{row.topic || ''}</td>
                    <td className="actions-cell">{row.actions || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <table className="official-doc-table" style={{marginTop:12}}>
              <thead>
                <tr>
                  <th>الشخص الذي تمت مقابلته</th>
                  <th>المجموع</th>
                </tr>
              </thead>
              <tbody>
                {PEOPLE.map(person => (
                  <tr key={person}>
                    <td>{person}</td>
                    <td>{countPerson(rows, person)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    )
  }

  // العرض الأصلي للمرشد في مدرسته دون تغيير.
  const rows = (form?.rows || []).filter(
    r => r.date || r.time || r.person || r.topic || r.actions
  )
  const count = person => rows.filter(r => r.person === person).length

  return (
    <div className="official-document">
      <OfficialDocumentHeader profile={profile}/>
      <section className="official-doc-heading">
        <h1>ملف المقابلات</h1>
        <h2>نموذج متابعة المقابلات</h2>
        <p>
          للعام الدراسي <b>{year?.name || '...............'}</b>
          {' '} الفصل الدراسي <b>{semester?.name || '...............'}</b>
        </p>
        <p>( مدير المدرسة، معلم، أولياء الأمور، مؤسسات أخرى حدد ... )</p>
      </section>

      <table className="official-doc-table meeting-main-table">
        <thead>
          <tr>
            <th>الرقم</th><th>اليوم</th><th>التاريخ</th>
            <th>ساعة اللقاء</th><th>الشخص الذي تمت مقابلته</th>
            <th>موضوع المقابلة</th><th>الإجراءات</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td>{i + 1}</td><td>{r.day}</td>
              <td dir="ltr">{r.date}</td><td dir="ltr">{r.time}</td>
              <td>{r.person}</td><td>{r.topic}</td>
              <td className="actions-cell">{r.actions}</td>
            </tr>
          ))}
          {Array.from({length:Math.max(0,4-rows.length)}).map((_,i) => (
            <tr key={`blank-${i}`}>
              <td>{rows.length+i+1}</td>
              <td></td><td></td><td></td><td></td><td></td><td></td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="official-signature-block">
        <div>
          <strong>اسم وتوقيع المرشد/ة التربوي/ة</strong>
          <span>{profile?.full_name || '................................'}</span>
          <em>{profile?.full_name || 'التوقيع'}</em>
        </div>
      </div>

      <section className="official-summary">
        <h2>نموذج رصد المقابلات</h2>
        <p>
          للعام الدراسي <b>{year?.name || '...............'}</b>
          {' '} الفصل الدراسي <b>{semester?.name || '...............'}</b>
        </p>
        <table className="official-doc-table">
          <thead>
            <tr>
              <th>الشخص الذي تم مقابلته</th>
              <th>المجموع العام</th>
              <th>ملاحظات</th>
            </tr>
          </thead>
          <tbody>
            {PEOPLE.map(person => (
              <tr key={person}>
                <td>{person}</td><td>{count(person)}</td><td></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}
