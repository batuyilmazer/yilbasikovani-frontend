import { useState } from 'react';
import { DEPARTMENT_LABELS, GENDER_LABELS, type Department, type Gender } from '../../api/types';
import { adminFetch } from '../adminApi';
import { useLoad } from '../hooks';
import { answerLabel, hobbyList, questionTitle } from '../matchingFormat';
import { BoolSelect, EnumSelect, Feedback, JsonView, Section } from '../ui';
import type { Statistics } from '../types';

const pct = (value: number) => `${Number.isFinite(value) ? value.toFixed(1) : '0.0'}%`;

function Bar({ label, count, percentage }: { label: string; count: number; percentage: number }) {
  return (
    <div className="admin-bar">
      <span className="admin-bar__label">{label}</span>
      <span className="admin-bar__track">
        <span className="admin-bar__fill" style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }} />
      </span>
      <span className="admin-bar__value">
        {count} · {pct(percentage)}
      </span>
    </div>
  );
}

/**
 * `GET /admin/statistics`: verified participants by gender, entry year, hobbies and answers to
 * questions 2–11 (with user filters). 2025 rows (no hobbies) are not counted.
 */
export function StatisticsSection() {
  const [department, setDepartment] = useState<Department | ''>('');
  const [gender, setGender] = useState<Gender | ''>('');
  const [isSuspended, setIsSuspended] = useState('');
  const query = { department, gender, isSuspended };
  const { data, loading, error } = useLoad(
    () => adminFetch<{ statistics: Statistics }>('/statistics', { query }),
    JSON.stringify(query)
  );
  const stats = data?.statistics;

  return (
    <Section title="İstatistikler">
      <div className="admin-filters">
        <EnumSelect label="Bölüm" value={department} options={DEPARTMENT_LABELS} onChange={setDepartment} />
        <EnumSelect label="Cinsiyet" value={gender} options={GENDER_LABELS} onChange={setGender} />
        <BoolSelect label="Askıda" value={isSuspended} onChange={setIsSuspended} />
      </div>
      <Feedback error={error} />
      {loading && !stats && <p className="admin-muted">Yükleniyor...</p>}
      {stats && (
        <>
          <p>
            Doğrulanmış katılımcı: <strong>{stats.totalParticipants}</strong>
          </p>
          <h3 className="admin-subtitle">Cinsiyet</h3>
          <Bar label={GENDER_LABELS.MALE} {...stats.male} />
          <Bar label={GENDER_LABELS.FEMALE} {...stats.female} />
          <Bar label={GENDER_LABELS.OTHER} {...stats.other} />
          {(!!stats.entryYears?.length || !!stats.nonStudent?.count) && (
            <>
              <h3 className="admin-subtitle">Giriş yılı</h3>
              {stats.entryYears?.map((entry) => (
                <Bar key={entry.year} label={String(entry.year)} {...entry} />
              ))}
              {/* Backend `nonStudent`: no entry year can be read from the address, so no data. */}
              {stats.nonStudent && <Bar label="Veri yok" {...stats.nonStudent} />}
            </>
          )}
          <h3 className="admin-subtitle">İlgi alanları</h3>
          {stats.interestAreas.map((area) => (
            <Bar
              key={area.area}
              label={hobbyList([area.area])}
              count={area.count}
              percentage={area.percentage}
            />
          ))}
          <h3 className="admin-subtitle">Test cevapları</h3>
          <div className="admin-grid">
            {stats.testAnswerStatistics.map((question) => (
              <div key={question.questionOrder} className="admin-card">
                <strong>{questionTitle(question.questionOrder)}</strong>
                {question.answers.map((answer) => (
                  <Bar
                    key={answer.answer}
                    label={answerLabel(question.questionOrder, answer.answer)}
                    count={answer.count}
                    percentage={answer.percentage}
                  />
                ))}
              </div>
            ))}
          </div>
          <JsonView value={stats} />
        </>
      )}
    </Section>
  );
}
