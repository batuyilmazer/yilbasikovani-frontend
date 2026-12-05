/** Full-screen loading state used while auth is resolving or a route chunk is loading. */
export function PageLoader() {
  return (
    <div
      role="status"
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        fontSize: '1.2rem',
        color: '#666',
      }}
    >
      Yükleniyor...
    </div>
  );
}
