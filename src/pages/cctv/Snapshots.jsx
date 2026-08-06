import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useIsMobile } from '../../hooks/useIsMobile'
import { snapshotApi, cameraApi, getSnapshotImageUrl } from '../../api/cctv.api'
import { PageContainer, PageHeader, Card, CardHeader, CardBody, Button, EmptyState, Pagination, Modal } from '../../components/ui'
import { FiImage, FiRefreshCw, FiCamera, FiClock, FiZoomIn, FiFilter, FiX, FiDownload, FiMaximize2 } from 'react-icons/fi'
import toast from 'react-hot-toast'

export default function Snapshots({ embedded = false }) {
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const [snapshots, setSnapshots] = useState([])
  const [cameras, setCameras] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [limit] = useState(24)
  const [filterCamera, setFilterCamera] = useState('')
  const [selectedSnapshot, setSelectedSnapshot] = useState(null)

  useEffect(() => {
    fetchCameras()
  }, [])

  useEffect(() => {
    fetchSnapshots()
  }, [page, filterCamera])

  const fetchCameras = async () => {
    try {
      const res = await cameraApi.getAll({ limit: 100 })
      setCameras(res.data?.data || [])
    } catch (error) {
      // Non-critical
    }
  }

  const fetchSnapshots = async () => {
    try {
      setLoading(true)
      const params = { page, limit }
      if (filterCamera) {
        const res = await snapshotApi.getByCamera(filterCamera, params)
        setSnapshots(res.data?.data || [])
        setTotal(res.data?.pagination?.total || 0)
      } else {
        const res = await snapshotApi.getAll(params)
        setSnapshots(res.data?.data || [])
        setTotal(res.data?.pagination?.total || 0)
      }
    } catch (error) {
      toast.error('Failed to load snapshots')
    } finally {
      setLoading(false)
    }
  }

  const totalPages = Math.ceil(total / limit)

  const getCameraName = (cameraId) => {
    const cam = cameras.find(c => c._id === (cameraId?._id || cameraId))
    return cam?.name || 'Unknown Camera'
  }

  const formatTime = (dateStr) => {
    const date = new Date(dateStr)
    const now = new Date()
    const diffMs = now - date
    const diffMin = Math.floor(diffMs / 60000)
    const diffHr = Math.floor(diffMs / 3600000)
    const diffDay = Math.floor(diffMs / 86400000)

    if (diffMin < 1) return 'Just now'
    if (diffMin < 60) return `${diffMin}m ago`
    if (diffHr < 24) return `${diffHr}h ago`
    if (diffDay < 7) return `${diffDay}d ago`
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  const content = (
    <>
      {embedded && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
          <Button variant="secondary" onClick={fetchSnapshots}>
            <FiRefreshCw style={{ marginRight: 6 }} /> Refresh
          </Button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="cctv-filter-bar" style={{
        display: 'flex',
        alignItems: isMobile ? 'stretch' : 'center',
        gap: 12,
        marginBottom: 20,
        padding: '12px 16px',
        background: '#fff',
        borderRadius: 12,
        border: '1px solid #e5e7eb',
        boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
        flexWrap: 'wrap',
        boxSizing: 'border-box',
        maxWidth: '100%',
        flexDirection: isMobile ? 'column' : 'row',
      }}>
        <FiFilter style={{ color: '#9ca3af', flexShrink: 0, width: 16, height: 16, display: isMobile ? 'none' : 'block' }} />
        <select
          value={filterCamera}
          onChange={(e) => { setFilterCamera(e.target.value); setPage(1) }}
          className="cctv-select"
          style={{
            padding: isMobile ? '10px 32px 10px 12px' : '8px 32px 8px 12px',
            border: '1px solid #e5e7eb',
            borderRadius: 8,
            fontSize: isMobile ? 16 : 14,
            color: '#374151',
            background: '#fff',
            width: isMobile ? '100%' : 'auto',
            maxWidth: '100%',
            appearance: 'none',
            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%239ca3af' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")`,
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'right 10px center',
            cursor: 'pointer',
            boxSizing: 'border-box',
          }}
        >
          <option value="">All Cameras</option>
          {cameras.map(cam => (
            <option key={cam._id} value={cam._id}>{cam.name}</option>
          ))}
        </select>
        {filterCamera && (
          <button
            onClick={() => { setFilterCamera(''); setPage(1) }}
            style={{
              display: 'flex', alignItems: 'center', gap: 4,
              padding: '6px 12px', borderRadius: 6,
              background: '#fef2f2', color: '#dc2626',
              border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 500,
              width: isMobile ? '100%' : 'auto',
              justifyContent: 'center',
            }}
          >
            <FiX style={{ width: 12, height: 12 }} />
            Clear
          </button>
        )}
        <div style={{ marginLeft: isMobile ? 0 : 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
          <FiImage style={{ width: 14, height: 14, color: '#9ca3af' }} />
          <span style={{ fontSize: 13, color: '#6b7280', fontWeight: 500 }}>
            {total} snapshot{total !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {/* Snapshots Grid */}
      {loading ? (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          padding: 80, background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb',
        }}>
          <div className="animate-spin" style={{ width: 36, height: 36, border: '3px solid #e5e7eb', borderTopColor: '#2563eb', borderRadius: '50%' }} />
          <p style={{ color: '#6b7280', marginTop: 12, fontSize: 14 }}>Loading snapshots...</p>
        </div>
      ) : snapshots.length === 0 ? (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          padding: 80, background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb',
        }}>
          <div style={{
            width: 56, height: 56, borderRadius: '50%', background: '#f3f4f6',
            display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16,
          }}>
            <FiImage style={{ width: 24, height: 24, color: '#9ca3af' }} />
          </div>
          <p style={{ color: '#111827', fontWeight: 600, fontSize: 16, marginBottom: 4 }}>No snapshots yet</p>
          <p style={{ color: '#6b7280', fontSize: 14 }}>Snapshots will appear here once cameras start capturing</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
          {snapshots.map(snapshot => {
            const camName = getCameraName(snapshot.cameraId)
            return (
              <div
                key={snapshot._id}
                style={{
                  borderRadius: 12,
                  overflow: 'hidden',
                  background: '#fff',
                  border: '1px solid #e5e7eb',
                  cursor: 'pointer',
                  transition: 'box-shadow 0.2s ease, transform 0.2s ease, border-color 0.2s ease',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
                }}
                onClick={() => setSelectedSnapshot(snapshot)}
                onMouseEnter={(e) => {
                  e.currentTarget.style.boxShadow = '0 8px 24px rgba(0,0,0,0.12)'
                  e.currentTarget.style.transform = 'translateY(-3px)'
                  e.currentTarget.style.borderColor = '#c7d2fe'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.04)'
                  e.currentTarget.style.transform = 'none'
                  e.currentTarget.style.borderColor = '#e5e7eb'
                }}
              >
                {/* Image */}
                <div style={{ position: 'relative', width: '100%', aspectRatio: '16/9', overflow: 'hidden', background: '#0f172a' }}>
                  <img
                    src={getSnapshotImageUrl(snapshot)}
                    alt="Snapshot"
                    style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.3s ease' }}
                    loading="lazy"
                    onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.05)' }}
                    onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)' }}
                  />
                  {/* Gradient overlay at bottom */}
                  <div style={{
                    position: 'absolute', bottom: 0, left: 0, right: 0,
                    background: 'linear-gradient(transparent, rgba(0,0,0,0.6))',
                    height: 40,
                    pointerEvents: 'none',
                  }} />
                  {/* Camera name badge */}
                  <div style={{
                    position: 'absolute', top: 8, left: 8,
                    background: 'rgba(0,0,0,0.65)',
                    backdropFilter: 'blur(4px)',
                    WebkitBackdropFilter: 'blur(4px)',
                    padding: '3px 8px',
                    borderRadius: 6,
                    fontSize: 11,
                    fontWeight: 500,
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                  }}>
                    <FiCamera style={{ width: 10, height: 10 }} />
                    {camName}
                  </div>
                  {/* Status indicator */}
                  <div style={{
                    position: 'absolute', top: 8, right: 8,
                    width: 8, height: 8, borderRadius: '50%',
                    background: snapshot.status === 'active' ? '#22c55e' : '#9ca3af',
                    boxShadow: snapshot.status === 'active' ? '0 0 0 2px rgba(34,197,94,0.3)' : '0 0 0 2px rgba(156,163,175,0.3)',
                  }} />
                  {/* Zoom icon */}
                  <div style={{
                    position: 'absolute', bottom: 8, right: 8,
                    width: 28, height: 28, borderRadius: 6,
                    background: 'rgba(0,0,0,0.5)',
                    backdropFilter: 'blur(4px)',
                    WebkitBackdropFilter: 'blur(4px)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    opacity: 0.7,
                    transition: 'opacity 0.2s ease',
                  }}>
                    <FiMaximize2 style={{ width: 12, height: 12, color: '#fff' }} />
                  </div>
                </div>
                {/* Info bar */}
                <div style={{
                  padding: '10px 12px',
                  background: '#fff',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <FiClock style={{ width: 12, height: 12, color: '#9ca3af' }} />
                    <span style={{ fontSize: 12, color: '#6b7280', fontWeight: 500 }}>
                      {formatTime(snapshot.capturedAt)}
                    </span>
                  </div>
                  {snapshot.fileSize && (
                    <span style={{
                      fontSize: 11, color: '#9ca3af', fontWeight: 500,
                      padding: '2px 6px', background: '#f3f4f6', borderRadius: 4,
                    }}>
                      {(snapshot.fileSize / 1024).toFixed(0)} KB
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div style={{ marginTop: 20 }}>
          <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      )}

      {/* Snapshot Preview Modal */}
      {selectedSnapshot && (
        <Modal isOpen={true} onClose={() => setSelectedSnapshot(null)} title="Snapshot Detail">
          <div>
            <div style={{ background: '#000', borderRadius: 10, overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.3)' }}>
              <img
                src={getSnapshotImageUrl(selectedSnapshot)}
                alt="Snapshot"
                style={{ width: '100%', maxHeight: 500, objectFit: 'contain' }}
              />
            </div>

            {/* Camera badge */}
            <div style={{ marginTop: 16 }}>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '5px 12px',
                background: '#eff6ff',
                borderRadius: 8,
                fontSize: 13,
                color: '#2563eb',
                fontWeight: 500,
              }}>
                <FiCamera style={{ width: 14, height: 14 }} />
                {getCameraName(selectedSnapshot.cameraId)}
              </div>
            </div>

            {/* Metadata grid */}
            <div className="cctv-snap-meta" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 14 }}>
              <div style={{ padding: '10px 14px', background: '#f9fafb', borderRadius: 8, border: '1px solid #f3f4f6' }}>
                <div style={{ color: '#9ca3af', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 3 }}>Captured</div>
                <div style={{ color: '#111827', fontWeight: 500, fontSize: 13 }}>{new Date(selectedSnapshot.capturedAt).toLocaleString()}</div>
              </div>
              <div style={{ padding: '10px 14px', background: '#f9fafb', borderRadius: 8, border: '1px solid #f3f4f6' }}>
                <div style={{ color: '#9ca3af', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 3 }}>File Size</div>
                <div style={{ color: '#111827', fontWeight: 500, fontSize: 13 }}>{selectedSnapshot.fileSize ? `${(selectedSnapshot.fileSize / 1024).toFixed(1)} KB` : '—'}</div>
              </div>
              <div style={{ padding: '10px 14px', background: '#f9fafb', borderRadius: 8, border: '1px solid #f3f4f6' }}>
                <div style={{ color: '#9ca3af', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 3 }}>Resolution</div>
                <div style={{ color: '#111827', fontWeight: 500, fontSize: 13 }}>{selectedSnapshot.width && selectedSnapshot.height ? `${selectedSnapshot.width}×${selectedSnapshot.height}` : '—'}</div>
              </div>
              <div style={{ padding: '10px 14px', background: '#f9fafb', borderRadius: 8, border: '1px solid #f3f4f6' }}>
                <div style={{ color: '#9ca3af', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 3 }}>Format</div>
                <div style={{ color: '#111827', fontWeight: 500, fontSize: 13 }}>{selectedSnapshot.format?.toUpperCase() || '—'}</div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
              <Button variant="secondary" onClick={() => {
                const camId = selectedSnapshot.cameraId?._id || selectedSnapshot.cameraId
                if (camId) navigate(`/app/cameras/${camId}/snapshots`)
              }}>
                <FiCamera style={{ marginRight: 6 }} /> View Camera Snapshots
              </Button>
              <Button variant="secondary" onClick={() => setSelectedSnapshot(null)}>Close</Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )

  if (embedded) return (
    <>
      {content}
      <style>{`
        @media (max-width: 640px) {
          .cctv-snap-meta { grid-template-columns: 1fr !important; }
          .cctv-filter-bar { flex-direction: column !important; align-items: stretch !important; overflow: hidden; box-sizing: border-box !important; }
          .cctv-filter-bar > * { width: 100% !important; min-width: 0 !important; max-width: 100% !important; box-sizing: border-box !important; }
          .cctv-select { width: 100% !important; min-width: 0 !important; max-width: 100% !important; font-size: 16px !important; box-sizing: border-box !important; }
        }
      `}</style>
    </>
  )

  return (
    <PageContainer>
      <PageHeader
        title="Snapshots"
        description="View snapshots captured by all cameras"
        action={
          <Button variant="secondary" onClick={fetchSnapshots}>
            <FiRefreshCw style={{ marginRight: 6 }} /> Refresh
          </Button>
        }
      />
      {content}
      <style>{`
        @media (max-width: 640px) {
          .cctv-snap-meta { grid-template-columns: 1fr !important; }
          .cctv-filter-bar { flex-direction: column !important; align-items: stretch !important; overflow: hidden; box-sizing: border-box !important; }
          .cctv-filter-bar > * { width: 100% !important; min-width: 0 !important; max-width: 100% !important; box-sizing: border-box !important; }
          .cctv-select { width: 100% !important; min-width: 0 !important; max-width: 100% !important; font-size: 16px !important; box-sizing: border-box !important; }
        }
      `}</style>
    </PageContainer>
  )
}