import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useIsMobile } from '../../hooks/useIsMobile'
import { snapshotApi, cameraApi, getSnapshotImageUrl } from '../../api/cctv.api'
import { PageContainer, PageHeader, Button, Pagination, Modal, ConfirmModal } from '../../components/ui'
import { FiImage, FiRefreshCw, FiTrash2, FiCalendar, FiDownload, FiZoomIn, FiGrid, FiList, FiClock, FiCamera, FiArrowLeft, FiX } from 'react-icons/fi'
import toast from 'react-hot-toast'

export default function SnapshotViewer() {
  const isMobile = useIsMobile()
  const { id: cameraId } = useParams()
  const navigate = useNavigate()
  const [camera, setCamera] = useState(null)
  const [snapshots, setSnapshots] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [limit] = useState(20)
  const [searchDate, setSearchDate] = useState('')
  const [selectedSnapshot, setSelectedSnapshot] = useState(null)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [viewMode, setViewMode] = useState('grid')

  useEffect(() => {
    fetchCamera()
  }, [cameraId])

  useEffect(() => {
    fetchSnapshots()
  }, [page, searchDate])

  const fetchCamera = async () => {
    try {
      const res = await cameraApi.getById(cameraId)
      setCamera(res.data?.data)
    } catch (error) {
      toast.error('Failed to load camera')
    }
  }

  const fetchSnapshots = async () => {
    try {
      setLoading(true)
      const params = { page, limit }
      if (searchDate) {
        params.startDate = `${searchDate}T00:00:00.000Z`
        params.endDate = `${searchDate}T23:59:59.999Z`
      }
      const res = await snapshotApi.getByCamera(cameraId, params)
      setSnapshots(res.data?.data || [])
      setTotal(res.data?.pagination?.total || 0)
    } catch (error) {
      toast.error('Failed to load snapshots')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!selectedSnapshot) return
    try {
      await snapshotApi.delete(selectedSnapshot._id)
      toast.success('Snapshot deleted')
      setShowDeleteModal(false)
      setSelectedSnapshot(null)
      fetchSnapshots()
    } catch (error) {
      toast.error('Failed to delete snapshot')
    }
  }

  const formatDate = (dateStr) => {
    const d = new Date(dateStr)
    const now = new Date()
    const diffMs = now - d
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMins / 60)
    const diffDays = Math.floor(diffHours / 24)
    if (diffMins < 1) return 'Just now'
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    if (diffDays < 7) return `${diffDays}d ago`
    return d.toLocaleDateString()
  }

  const totalPages = Math.ceil(total / limit)

  return (
    <PageContainer>
      <PageHeader
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              onClick={() => navigate('/app/cctv')}
              style={{ padding: 6, borderRadius: 8, border: '1px solid #e5e7eb', background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <FiArrowLeft style={{ width: 18, height: 18, color: '#374151' }} />
            </button>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <FiCamera style={{ width: 20, height: 20, color: '#2563eb' }} />
                <span>{camera?.name || 'Camera'} Snapshots</span>
              </div>
              <div style={{ fontSize: 14, fontWeight: 400, color: '#6b7280', marginTop: 2 }}>
                {camera?.location || 'View and manage captured snapshots'}
              </div>
            </div>
          </div>
        }
        action={
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <div style={{ display: 'flex', background: '#f3f4f6', borderRadius: 8, padding: 2 }}>
              <button
                onClick={() => setViewMode('grid')}
                style={{
                  display: 'flex', alignItems: 'center', gap: 4,
                  padding: '6px 12px', borderRadius: 6, border: 'none',
                  background: viewMode === 'grid' ? '#fff' : 'transparent',
                  boxShadow: viewMode === 'grid' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                  cursor: 'pointer', fontSize: 13, fontWeight: 500,
                  color: viewMode === 'grid' ? '#111827' : '#6b7280',
                  transition: 'all 0.15s',
                }}
              >
                <FiGrid style={{ width: 14, height: 14 }} /> Grid
              </button>
              <button
                onClick={() => setViewMode('list')}
                style={{
                  display: 'flex', alignItems: 'center', gap: 4,
                  padding: '6px 12px', borderRadius: 6, border: 'none',
                  background: viewMode === 'list' ? '#fff' : 'transparent',
                  boxShadow: viewMode === 'list' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                  cursor: 'pointer', fontSize: 13, fontWeight: 500,
                  color: viewMode === 'list' ? '#111827' : '#6b7280',
                  transition: 'all 0.15s',
                }}
              >
                <FiList style={{ width: 14, height: 14 }} /> List
              </button>
            </div>
            <Button variant="secondary" onClick={fetchSnapshots}>
              <FiRefreshCw style={{ marginRight: 6 }} /> Refresh
            </Button>
          </div>
        }
      />

      {/* Filter Bar */}
      <div className="cctv-snapshot-filter" style={{
        display: 'flex', alignItems: isMobile ? 'stretch' : 'center', gap: 12, marginBottom: 20,
        padding: '12px 16px', background: '#fff', borderRadius: 10,
        border: '1px solid #e5e7eb', boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
        flexWrap: 'wrap',
        boxSizing: 'border-box', maxWidth: '100%',
        flexDirection: isMobile ? 'column' : 'row',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f9fafb', padding: '6px 12px', borderRadius: 8, border: '1px solid #e5e7eb', width: isMobile ? '100%' : 'auto', boxSizing: 'border-box' }}>
          <FiCalendar style={{ width: 15, height: 15, color: '#6b7280', flexShrink: 0 }} />
          <input
            type="date"
            value={searchDate}
            onChange={(e) => { setSearchDate(e.target.value); setPage(1) }}
            placeholder="Filter by date"
            style={{ width: isMobile ? '100%' : 150, border: 'none', background: 'transparent', padding: '4px 0', fontSize: isMobile ? 16 : 13, outline: 'none', color: '#374151', fontFamily: 'inherit', boxSizing: 'border-box' }}
          />
        </div>
        {searchDate && (
          <Button variant="secondary" size="sm" onClick={() => { setSearchDate(''); setPage(1) }}>
            <FiX style={{ marginRight: 4 }} /> Clear
          </Button>
        )}
        <div style={{ marginLeft: isMobile ? 0 : 'auto', fontSize: 13, color: '#6b7280', fontWeight: 500 }}>
          <span style={{ fontWeight: 700, color: '#111827' }}>{total}</span> snapshot{total !== 1 ? 's' : ''} found
        </div>
      </div>

      {/* Snapshots */}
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
          textAlign: 'center', padding: 80, background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb',
        }}>
          <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#f3f4f6', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <FiImage style={{ width: 24, height: 24, color: '#9ca3af' }} />
          </div>
          <p style={{ color: '#111827', fontWeight: 600, fontSize: 15, marginBottom: 4 }}>No snapshots found</p>
          <p style={{ color: '#6b7280', fontSize: 13 }}>
            {searchDate ? 'No snapshots were captured on this date' : 'No snapshots have been captured yet for this camera'}
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 16 }}>
          {snapshots.map(snapshot => (
            <div
              key={snapshot._id}
              style={{
                position: 'relative',
                borderRadius: 12,
                overflow: 'hidden',
                cursor: 'pointer',
                border: '1px solid #e5e7eb',
                background: '#fff',
                transition: 'all 0.2s ease',
                boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
              }}
              onClick={() => setSelectedSnapshot(snapshot)}
              onMouseEnter={(e) => {
                e.currentTarget.style.boxShadow = '0 8px 24px rgba(0,0,0,0.12)'
                e.currentTarget.style.transform = 'translateY(-2px)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.04)'
                e.currentTarget.style.transform = 'translateY(0)'
              }}
            >
              <div style={{ position: 'relative', width: '100%', height: 160, background: '#f3f4f6' }}>
                <img
                  src={getSnapshotImageUrl(snapshot)}
                  alt="Snapshot"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  loading="lazy"
                />
                {/* Zoom overlay on hover */}
                <div style={{
                  position: 'absolute', inset: 0,
                  background: 'rgba(0,0,0,0.3)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  opacity: 0, transition: 'opacity 0.2s',
                  pointerEvents: 'none',
                }}
                  onMouseEnter={e => e.currentTarget.style.opacity = 1}
                  onMouseLeave={e => e.currentTarget.style.opacity = 0}
                >
                  <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'rgba(255,255,255,0.9)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <FiZoomIn style={{ width: 18, height: 18, color: '#111827' }} />
                  </div>
                </div>
                {/* Status dot */}
                <div style={{ position: 'absolute', top: 8, right: 8 }}>
                  <div style={{
                    width: 10, height: 10, borderRadius: '50%',
                    background: snapshot.status === 'active' ? '#22c55e' : '#9ca3af',
                    boxShadow: snapshot.status === 'active' ? '0 0 0 3px rgba(34,197,94,0.2)' : '0 0 0 3px rgba(156,163,175,0.2)',
                  }} />
                </div>
              </div>
              {/* Info footer */}
              <div style={{ padding: '10px 12px', borderTop: '1px solid #f3f4f6' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <FiClock style={{ width: 12, height: 12, color: '#9ca3af' }} />
                    <span style={{ fontSize: 12, color: '#6b7280' }}>{formatDate(snapshot.capturedAt)}</span>
                  </div>
                  {snapshot.fileSize && (
                    <span style={{ fontSize: 11, color: '#9ca3af', fontWeight: 500 }}>
                      {(snapshot.fileSize / 1024).toFixed(1)} KB
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f9fafb' }}>
                <th style={{ textAlign: 'left', padding: '12px 16px', fontSize: 12, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5 }}>Preview</th>
                <th style={{ textAlign: 'left', padding: '12px 16px', fontSize: 12, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5 }}>Captured At</th>
                <th style={{ textAlign: 'left', padding: '12px 16px', fontSize: 12, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5 }}>File Size</th>
                <th style={{ textAlign: 'left', padding: '12px 16px', fontSize: 12, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5 }}>Resolution</th>
                <th style={{ textAlign: 'left', padding: '12px 16px', fontSize: 12, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5 }}>Status</th>
                <th style={{ textAlign: 'right', padding: '12px 16px', fontSize: 12, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {snapshots.map(snapshot => (
                <tr
                  key={snapshot._id}
                  style={{ borderBottom: '1px solid #f3f4f6', transition: 'background 0.15s', cursor: 'pointer' }}
                  onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  onClick={() => setSelectedSnapshot(snapshot)}
                >
                  <td style={{ padding: '10px 16px' }}>
                    <img
                      src={getSnapshotImageUrl(snapshot)}
                      alt="Thumb"
                      style={{ width: 72, height: 48, objectFit: 'cover', borderRadius: 6, border: '1px solid #e5e7eb' }}
                    />
                  </td>
                  <td style={{ padding: '10px 16px', fontSize: 13, color: '#374151', fontWeight: 500 }}>
                    {new Date(snapshot.capturedAt).toLocaleString()}
                  </td>
                  <td style={{ padding: '10px 16px', fontSize: 13, color: '#6b7280' }}>
                    {snapshot.fileSize ? `${(snapshot.fileSize / 1024).toFixed(1)} KB` : '—'}
                  </td>
                  <td style={{ padding: '10px 16px', fontSize: 13, color: '#6b7280' }}>
                    {snapshot.width && snapshot.height ? `${snapshot.width}×${snapshot.height}` : '—'}
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div style={{
                        width: 8, height: 8, borderRadius: '50%',
                        background: snapshot.status === 'active' ? '#22c55e' : '#9ca3af',
                      }} />
                      <span style={{ fontSize: 13, color: snapshot.status === 'active' ? '#16a34a' : '#6b7280', fontWeight: 500 }}>
                        {snapshot.status}
                      </span>
                    </div>
                  </td>
                  <td style={{ padding: '10px 16px', textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }} onClick={e => e.stopPropagation()}>
                      <button
                        onClick={() => setSelectedSnapshot(snapshot)}
                        style={{ padding: '6px 10px', border: '1px solid #e5e7eb', background: '#fff', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#374151', fontWeight: 500, transition: 'all 0.15s' }}
                        onMouseEnter={e => { e.currentTarget.style.background = '#eff6ff'; e.currentTarget.style.borderColor = '#2563eb'; e.currentTarget.style.color = '#2563eb' }}
                        onMouseLeave={e => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#e5e7eb'; e.currentTarget.style.color = '#374151' }}
                      >
                        <FiZoomIn style={{ width: 13, height: 13 }} /> View
                      </button>
                      <a
                        href={getSnapshotImageUrl(snapshot)}
                        download
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ padding: '6px 10px', border: '1px solid #e5e7eb', background: '#fff', borderRadius: 6, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#374151', fontWeight: 500, textDecoration: 'none', transition: 'all 0.15s' }}
                        onMouseEnter={e => { e.currentTarget.style.background = '#f0fdf4'; e.currentTarget.style.borderColor = '#16a34a'; e.currentTarget.style.color = '#16a34a' }}
                        onMouseLeave={e => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#e5e7eb'; e.currentTarget.style.color = '#374151' }}
                      >
                        <FiDownload style={{ width: 13, height: 13 }} /> Save
                      </a>
                      <button
                        onClick={() => { setSelectedSnapshot(snapshot); setShowDeleteModal(true) }}
                        style={{ padding: '6px 10px', border: '1px solid #e5e7eb', background: '#fff', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#374151', fontWeight: 500, transition: 'all 0.15s' }}
                        onMouseEnter={e => { e.currentTarget.style.background = '#fef2f2'; e.currentTarget.style.borderColor = '#dc2626'; e.currentTarget.style.color = '#dc2626' }}
                        onMouseLeave={e => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#e5e7eb'; e.currentTarget.style.color = '#374151' }}
                      >
                        <FiTrash2 style={{ width: 13, height: 13 }} /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div style={{ marginTop: 20, display: 'flex', justifyContent: 'center' }}>
          <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      )}

      {/* Snapshot Preview Modal */}
      {selectedSnapshot && !showDeleteModal && (
        <Modal isOpen={true} onClose={() => setSelectedSnapshot(null)} title="">
          <div>
            {/* Image */}
            <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', background: '#000' }}>
              <img
                src={getSnapshotImageUrl(selectedSnapshot)}
                alt="Snapshot"
                style={{ width: '100%', maxHeight: 480, objectFit: 'contain', display: 'block' }}
              />
              {/* Close button on image */}
              <button
                onClick={() => setSelectedSnapshot(null)}
                style={{
                  position: 'absolute', top: 10, right: 10, width: 32, height: 32,
                  borderRadius: '50%', border: 'none', background: 'rgba(0,0,0,0.6)',
                  color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  transition: 'background 0.2s',
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(0,0,0,0.8)'}
                onMouseLeave={e => e.currentTarget.style.background = 'rgba(0,0,0,0.6)'}
              >
                <FiX style={{ width: 16, height: 16 }} />
              </button>
            </div>

            {/* Info cards */}
            <div className="cctv-snapshot-info" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginTop: 16 }}>
              <div style={{ padding: '12px 16px', background: '#f9fafb', borderRadius: 10, border: '1px solid #f3f4f6' }}>
                <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>Captured</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#111827' }}>{new Date(selectedSnapshot.capturedAt).toLocaleString()}</div>
              </div>
              <div style={{ padding: '12px 16px', background: '#f9fafb', borderRadius: 10, border: '1px solid #f3f4f6' }}>
                <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>File Size</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#111827' }}>{selectedSnapshot.fileSize ? `${(selectedSnapshot.fileSize / 1024).toFixed(1)} KB` : '—'}</div>
              </div>
              <div style={{ padding: '12px 16px', background: '#f9fafb', borderRadius: 10, border: '1px solid #f3f4f6' }}>
                <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>Resolution</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#111827' }}>{selectedSnapshot.width && selectedSnapshot.height ? `${selectedSnapshot.width}×${selectedSnapshot.height}` : '—'}</div>
              </div>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <a
                href={getSnapshotImageUrl(selectedSnapshot)}
                download
                target="_blank"
                rel="noopener noreferrer"
                style={{ textDecoration: 'none' }}
              >
                <Button variant="secondary">
                  <FiDownload style={{ marginRight: 6 }} /> Download
                </Button>
              </a>
              <Button variant="danger" onClick={() => setShowDeleteModal(true)}>
                <FiTrash2 style={{ marginRight: 6 }} /> Delete
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete Confirmation */}
      <ConfirmModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDelete}
        title="Delete Snapshot"
        message="Are you sure you want to delete this snapshot? This action cannot be undone."
        confirmText="Delete"
        variant="danger"
      />

      <style>{`
        @media (max-width: 640px) {
          .cctv-snapshot-filter { flex-direction: column !important; align-items: stretch !important; overflow: hidden; box-sizing: border-box !important; }
          .cctv-snapshot-filter > * { width: 100% !important; min-width: 0 !important; max-width: 100% !important; box-sizing: border-box !important; }
          .cctv-snapshot-filter input[type="date"] { font-size: 16px !important; width: 100% !important; box-sizing: border-box !important; }
          .cctv-snapshot-filter select { font-size: 16px !important; width: 100% !important; min-width: 0 !important; max-width: 100% !important; box-sizing: border-box !important; }
          .cctv-snapshot-info { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </PageContainer>
  )
}