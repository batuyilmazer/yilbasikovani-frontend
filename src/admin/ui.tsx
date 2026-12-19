import { useCanWrite } from './role';

/** Renders its children only for the main admin (observers only look). */
export function WriteOnly({ children }: { children: React.ReactNode }) {
  return useCanWrite() ? <>{children}</> : null;
}

export function Feedback({ error, notice }: { error?: string; notice?: string }) {
  return (
    <>
      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="admin-notice" role="status">
          {notice}
        </p>
      )}
    </>
  );
}

export function Pager({
  pagination,
  page,
  onPage,
}: {
  pagination?: { page: number; pageSize: number; total: number };
  page: number;
  onPage: (page: number) => void;
}) {
  if (!pagination) return null;
  const pages = Math.max(1, Math.ceil(pagination.total / pagination.pageSize));
  return (
    <div className="admin-pager">
      <button type="button" className="admin-button" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        ‹ Önceki
      </button>
      <span>
        {page} / {pages} · toplam {pagination.total}
      </span>
      <button
        type="button"
        className="admin-button"
        disabled={page >= pages}
        onClick={() => onPage(page + 1)}
      >
        Sonraki ›
      </button>
    </div>
  );
}

/** The raw record, folded away. */
export function JsonView({ value, label = 'JSON' }: { value: unknown; label?: string }) {
  return (
    <details className="admin-json">
      <summary>{label}</summary>
      <pre>{JSON.stringify(value, null, 2)}</pre>
    </details>
  );
}

export function Section({
  title,
  children,
  actions,
}: {
  title: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <section className="admin-section">
      <header className="admin-section__header">
        <h2>{title}</h2>
        {actions && <div className="admin-section__actions">{actions}</div>}
      </header>
      {children}
    </section>
  );
}

/** A number with its name, inside `.admin-stats`. */
export function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="admin-stat">
      <span className="admin-stat__value">{value}</span>
      <span className="admin-stat__label">{label}</span>
    </div>
  );
}

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: 'neutral' | 'good' | 'bad' | 'warn';
  children: React.ReactNode;
}) {
  return <span className={`admin-badge admin-badge--${tone}`}>{children}</span>;
}

/**
 * Marks a pair's score: "Düşük" (a candidate for a manual fix), or "Önceden belirlendi" for a
 * pair the admin set before matching, whose low score is expected and needs no fix. Observers do
 * not see which pairs were set in advance.
 */
export function ScoreBadge({ lowScore, preset }: { lowScore: boolean; preset?: boolean }) {
  const canWrite = useCanWrite();
  if (preset && canWrite) return <Badge tone="neutral">Önceden belirlendi</Badge>;
  return lowScore ? <Badge tone="warn">Düşük</Badge> : null;
}

export function ListState({ loading, error, empty }: { loading: boolean; error: string; empty: boolean }) {
  if (error) return <Feedback error={error} />;
  if (loading) return <p className="admin-muted">Yükleniyor...</p>;
  if (empty) return <p className="admin-muted">Kayıt yok.</p>;
  return null;
}

/** "true" / "false" / "" select for boolean filters. */
export function BoolSelect({
  label,
  value,
  onChange,
  yes = 'Evet',
  no = 'Hayır',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  yes?: string;
  no?: string;
}) {
  return (
    <label className="admin-field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Hepsi</option>
        <option value="true">{yes}</option>
        <option value="false">{no}</option>
      </select>
    </label>
  );
}

/** Select over a fixed set of values; "" means any. */
export function EnumSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  any = 'Hepsi',
}: {
  label: string;
  value: T | '';
  options: readonly T[] | Record<T, string>;
  onChange: (value: T | '') => void;
  any?: string | null;
}) {
  const entries: [T, string][] = Array.isArray(options)
    ? (options as readonly T[]).map((option) => [option, option])
    : (Object.entries(options) as [T, string][]);
  return (
    <label className="admin-field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value as T | '')}>
        {any !== null && <option value="">{any}</option>}
        {entries.map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

export function TextField({
  label,
  value,
  onChange,
  ...rest
}: { label: string; value: string; onChange: (value: string) => void } & Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange'
>) {
  return (
    <label className="admin-field">
      <span>{label}</span>
      <input value={value} onChange={(event) => onChange(event.target.value)} {...rest} />
    </label>
  );
}
