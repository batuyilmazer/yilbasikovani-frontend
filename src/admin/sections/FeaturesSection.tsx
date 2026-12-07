import { useState } from 'react';
import { adminFetch } from '../adminApi';
import { formatDateTime, useAction, useLoad } from '../hooks';
import { useCanWrite } from '../role';
import { Badge, Feedback, Section } from '../ui';
import type { FeatureState, Paged } from '../types';

function FeatureRow({ feature, onSaved }: { feature: FeatureState; onSaved: (f: FeatureState) => void }) {
  const [config, setConfig] = useState(
    feature.config === null || feature.config === undefined ? '' : JSON.stringify(feature.config, null, 2)
  );
  const [configError, setConfigError] = useState('');
  const action = useAction();
  const canWrite = useCanWrite();

  const patch = async (body: { enabled?: boolean; config?: unknown }, notice: string) => {
    const result = await action.run(
      () =>
        adminFetch<{ feature: FeatureState }>(`/features/${encodeURIComponent(feature.key)}`, {
          method: 'PATCH',
          body,
        }),
      notice
    );
    if (result) onSaved(result.feature);
  };

  const saveConfig = () => {
    try {
      const parsed: unknown = config.trim() ? JSON.parse(config) : null;
      setConfigError('');
      void patch({ config: parsed }, 'Ayar kaydedildi.');
    } catch {
      setConfigError('Geçerli bir JSON değil.');
    }
  };

  return (
    <li className="admin-card">
      <div className="admin-card__header">
        <strong>{feature.key}</strong>
        <Badge tone={feature.enabled ? 'good' : 'bad'}>{feature.enabled ? 'Açık' : 'Kapalı'}</Badge>
        {canWrite && (
          <button
            type="button"
            className={`admin-button ${feature.enabled ? 'admin-button--danger' : 'admin-button--primary'}`}
            disabled={action.busy}
            onClick={() =>
              void patch({ enabled: !feature.enabled }, feature.enabled ? 'Kapatıldı.' : 'Açıldı.')
            }
          >
            {feature.enabled ? 'Kapat' : 'Aç'}
          </button>
        )}
      </div>
      <p className="admin-muted">
        {feature.description} · son değişiklik {formatDateTime(feature.updatedAt)}
      </p>
      <details>
        <summary>Ayar (config, JSON)</summary>
        {canWrite ? (
          <>
            <textarea
              className="admin-textarea admin-mono"
              rows={4}
              value={config}
              onChange={(event) => setConfig(event.target.value)}
            />
            {configError && <p className="admin-error">{configError}</p>}
            <button type="button" className="admin-button" disabled={action.busy} onClick={saveConfig}>
              Ayarı kaydet
            </button>
          </>
        ) : (
          <pre className="admin-mono">{config || '—'}</pre>
        )}
      </details>
      <Feedback error={action.error} notice={action.notice} />
    </li>
  );
}

/** `GET /admin/features`, `PATCH /admin/features/:key`. The phase can still keep a feature closed. */
export function FeaturesSection() {
  const { data, setData, loading, error } = useLoad(() => adminFetch<Paged<FeatureState>>('/features'));
  const replace = (next: FeatureState) =>
    data && setData({ ...data, items: data.items.map((item) => (item.key === next.key ? next : item)) });
  return (
    <Section title="Özellikler">
      <p className="admin-muted">
        Açık bir özellik yine de yalnızca kendi fazlarında kullanılabilir. Push, sunucuda VAPID anahtarı yoksa
        açılamaz.
      </p>
      <Feedback error={error} />
      {loading && !data && <p className="admin-muted">Yükleniyor...</p>}
      <ul className="admin-list">
        {data?.items.map((feature) => (
          <FeatureRow key={`${feature.key}-${feature.updatedAt}`} feature={feature} onSaved={replace} />
        ))}
      </ul>
    </Section>
  );
}
