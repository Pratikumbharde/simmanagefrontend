import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useSocket } from '../../context/SocketContext'
import { cameraApi, snapshotApi, alertApi, getSnapshotImageUrl } from '../../api/cctv.api'
import { PageContainer, PageHeader, Card, CardHeader, CardBody, Badge, Button, EmptyState, Pagination, Modal, ConfirmModal } from '../../components/ui'
import { FiArrowLeft, FiRefreshCw, FiCamera, FiWifi, FiWifiOff, FiAlertCircle, FiClock, FiImage, FiTrash2, FiSettings } from 'react-icons/fi'
import toast from 'react-hot-toast'

const statusColors = {
  online: { bg: '#dcfce7', text: '#16a34a', label: 'Online' },
  offline: { bg: '#fef2f2', text: '#dc2626', label: 'Offline' },
  error: { bg: '#fffbeb', text: '#d97706', label: 'Error' },
  disabled: { bg: '#f3f4f6', text: '#6b7280', label: 'Disabled' },
}

export default function CameraDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { on, off } = useSocket()
  const [camera, setCamera] = useState(null)
  const [latestSnapshot, setLatestSnapshot] = useState(null)
  const [alerts, setAlerts] = useState([])
  const [snapshots, setSnapshots] = useState([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('overview')
  const [snapshotPage, setSnapshotPage] = useState(1)
  const [snapshotTotal, setSnapshotTotal] = useState(0)
  const [selectedSnapshot, setSelectedSnapshot] = useState(null)
  const [showDeleteModal, setShowDeleteModal] = useState(false)

  useEffect(() => {
    fetchCamera()
    fetchLatestSnapshot()
    fetchAlerts()
  }, [id])

  useEffect(() => {
    if (activeTab === 'snapshots') {
      fetchSnapshots()
    }
  }, [activeTab, snapshotPage])

  // Real-time updates
  useEffect(() => {
    if (!camera) return

    const handleCameraStatus = (data) => {
      if (data.cameraId === id) {
        setCamera(prev => prev ? { ...prev, status: data.newStatus } : prev)
      }
    }

    const handleNewSnapshot = (data) => {
      if (data.cameraId === id) {
        setCamera(prev => prev ? { ...prev, lastSnapshotAt: data.capturedAt } : prev)
        fetchLatestSnapshot()
        if (activeTab === 'snapshots') {
          fetchSnapshots()
        }
      }
    }

    on('camera:status', handleCameraStatus)
    on('snapshot:new', handleNewSnapshot)

    return () => {
      off('camera:status', handleCameraStatus)
      off('snapshot:new', handleNewSnapshot)
    }
  }, [camera, id, activeTab, on, off])

  const fetchCamera = async () => {
    try {
      const res = await cameraApi.getById(id)
      setCamera(res.data?.data)
    } catch (error) {
      toast.error('Failed to load camera details')
      navigate('/app/cameras')
    } finally {
      setLoading(false)
    }
  }

  const fetchLatestSnapshot = async () => {
    try {
      const res = await snapshotApi.getLatest(id)
      setLatestSnapshot(res.data?.data)
    } catch (error) {
      // No snapshot is fine
    }
  }

  const fetchAlerts = async () => {
    try {
      const res = await alertApi.getByCamera(id, { limit: 10, sort: '-createdAt' })
      setAlerts(res.data?.data || [])
    } catch (error) {
      // Alerts are optional
    }
  }

  const fetchSnapshots = async () => {
    try {
      const res = await snapshotApi.getByCamera(id, { page: snapshotPage, limit: 12 })
      setSnapshots(res.data?.data || [])
      setSnapshotTotal(res.data?.pagination?.total || 0)
    } catch (error) {
      toast.error('Failed to load snapshots')
    }
  }

  const handleDeleteSnapshot = async () => {
    if (!selectedSnapshot) return
    try {
      await snapshotApi.delete(selectedSnapshot._id)
      toast.success('Snapshot deleted')
      setShowDeleteModal(false)
      setSelectedSnapshot(null)
      fetchSnapshots()
      fetchLatestSnapshot()
    } catch (error) {
      toast.error('Failed to delete snapshot')
    }
  }

  const handleAcknowledgeAlert = async (alertId) => {
    try {
      await alertApi.acknowledge(alertId)
      toast.success('Alert acknowledged')
      fetchAlerts()
    } catch (error) {
      toast.error('Failed to acknowledge alert')
    }
  }

  const handleResolveAlert = async (alertId) => {
    try {
      await alertApi.resolve(alertId)
      toast.success('Alert resolved')
      fetchAlerts()
    } catch (error) {
      toast.error('Failed to resolve alert')
    }
  }

  if (loading) {
    return (
      <PageContainer>
        <div style={{ textAlign: 'center', padding: 60 }}>
          <div className="animate-spin" style={{ width: 40, height: 40, border: '3px solid #e5e7eb', borderTopColor: '#2563eb', borderRadius: '50%', margin: '0 auto' }} />
          <p style={{ color: '#6b7280', marginTop: 12 }}>Loading camera details...</p>
        </div>
      </PageContainer>
    )
  }

  if (!camera) return null

  const statusInfo = statusColors[camera.status] || statusColors.disabled

  const InfoRow = ({ label, value, icon: Icon }) => (
    <div style={{ display: 'flex', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid #f3f4f6' }}>
      {Icon && <Icon style={{ width: 16, height: 16, color: '#6b7280', marginRight: 10, flexShrink: 0 }} />}
      <span style={{ color: '#6b7280', fontSize: 14, minWidth: 140 }}>{label}</span>
      <span style={{ color: '#111827', fontSize: 14, fontWeight: 500, marginLeft: 'auto' }}>{value || '—'}</span>
    </div>
  )

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'snapshots', label: 'Snapshots' },
    { id: 'alerts', label: 'Alerts' },
  ]

  return (
    <PageContainer>
      <PageHeader
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button onClick={() => navigate('/app/cameras')} style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 4 }}>
              <FiArrowLeft style={{ width: 20, height: 20 }} />
            </button>
            {camera.name}
          </div>
        }
        description={camera.description || camera.ipAddress}
        action={
          <Button variant="secondary" onClick={() => { fetchCamera(); fetchLatestSnapshot(); fetchAlerts() }}>
            <FiRefreshCw style={{ marginRight: 6 }} /> Refresh
          </Button>
        }
      />

      {/* Status Bar */}
      <Card style={{ marginBottom: 16 }}>
        <CardBody style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Badge variant={camera.status === 'online' ? 'success' : camera.status === 'offline' ? 'danger' : camera.status === 'error' ? 'warning' : 'default'}>
              {statusInfo.label}
            </Badge>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#6b7280', fontSize: 14 }}>
            <FiClock style={{ width: 14, height: 14 }} />
            Last snapshot: {camera.lastSnapshotAt ? new Date(camera.lastSnapshotAt).toLocaleString() : 'Never'}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#6b7280', fontSize: 14 }}>
            <FiSettings style={{ width: 14, height: 14 }} />
            Capture interval: {camera.captureInterval} min
          </div>
        </CardBody>
      </Card>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 0, marginBottom: 16, borderBottom: '2px solid #e5e7eb' }}>
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: '10px 20px',
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              fontSize: 14,
              fontWeight: activeTab === tab.id ? 600 : 400,
              color: activeTab === tab.id ? '#2563eb' : '#6b7280',
              borderBottom: activeTab === tab.id ? '2px solid #2563eb' : '2px solid transparent',
              marginBottom: -2,
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          {/* Camera Info */}
          <Card>
            <CardHeader title="Camera Information" />
            <CardBody>
              <InfoRow label="Name" value={camera.name} icon={FiCamera} />
              <InfoRow label="Type" value={camera.type === 'ip_camera' ? 'IP Camera' : 'DVR/NVR'} />
              <InfoRow label="IP Address" value={camera.ipAddress} />
              <InfoRow label="RTSP Port" value={camera.rtspPort?.toString()} />
              <InfoRow label="Agent" value={camera.assignedAgentId?.name} />
              <InfoRow label="Image Quality" value={`${camera.imageQuality}%`} />
              <InfoRow label="Resolution" value={camera.resolution} />
              <InfoRow label="Created" value={new Date(camera.createdAt).toLocaleDateString()} />
            </CardBody>
          </Card>

          {/* Latest Snapshot */}
          <Card>
            <CardHeader title="Latest Snapshot" />
            <CardBody>
              {latestSnapshot ? (
                <div>
                  <img
                    src={getSnapshotImageUrl(latestSnapshot)}
                    alt="Latest snapshot"
                    style={{ width: '100%', borderRadius: 8, objectFit: 'cover', maxHeight: 300 }}
                  />
                  <div style={{ marginTop: 12, color: '#6b7280', fontSize: 13 }}>
                    <div>Captured: {new Date(latestSnapshot.capturedAt).toLocaleString()}</div>
                    <div>Size: {latestSnapshot.fileSize ? `${(latestSnapshot.fileSize / 1024).toFixed(1)} KB` : '—'}</div>
                    <div>Status: <Badge variant={latestSnapshot.status === 'active' ? 'success' : 'default'}>{latestSnapshot.status}</Badge></div>
                  </div>
                </div>
              ) : (
                <EmptyState
                  title="No snapshots yet"
                  description="No snapshots have been captured by this camera"
                  icon={FiImage}
                />
              )}
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'snapshots' && (
        <Card>
          <CardHeader title={`Snapshots (${snapshotTotal})`} action={<Button variant="secondary" size="sm" onClick={fetchSnapshots}><FiRefreshCw /> Refresh</Button>} />
          <CardBody>
            {snapshots.length === 0 ? (
              <EmptyState title="No snapshots" description="No snapshots found for this camera" icon={FiImage} />
            ) : (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
                  {snapshots.map(snapshot => (
                    <div
                      key={snapshot._id}
                      style={{
                        position: 'relative',
                        borderRadius: 8,
                        overflow: 'hidden',
                        cursor: 'pointer',
                        border: '1px solid #e5e7eb',
                      }}
                      onClick={() => setSelectedSnapshot(snapshot)}
                    >
                      <img
                        src={getSnapshotImageUrl(snapshot)}
                        alt="Snapshot"
                        style={{ width: '100%', height: 150, objectFit: 'cover' }}
                      />
                      <div style={{
                        position: 'absolute',
                        bottom: 0,
                        left: 0,
                        right: 0,
                        background: 'linear-gradient(transparent, rgba(0,0,0,0.7))',
                        padding: '8px',
                        color: '#fff',
                        fontSize: 11,
                      }}>
                        {new Date(snapshot.capturedAt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
                {Math.ceil(snapshotTotal / 12) > 1 && (
                  <Pagination
                    currentPage={snapshotPage}
                    totalPages={Math.ceil(snapshotTotal / 12)}
                    onPageChange={setSnapshotPage}
                  />
                )}
              </>
            )}
          </CardBody>
        </Card>
      )}

      {activeTab === 'alerts' && (
        <Card>
          <CardHeader title="Recent Alerts" />
          <CardBody>
            {alerts.length === 0 ? (
              <EmptyState title="No alerts" description="No alerts found for this camera" icon={FiAlertCircle} />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {alerts.map(alert => (
                  <div key={alert._id} style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 16px',
                    background: alert.status === 'active' ? '#fef2f2' : alert.status === 'acknowledged' ? '#fffbeb' : '#f0fdf4',
                    borderRadius: 8,
                    border: '1px solid',
                    borderColor: alert.status === 'active' ? '#fecaca' : alert.status === 'acknowledged' ? '#fde68a' : '#bbf7d0',
                  }}>
                    <div>
                      <div style={{ fontWeight: 500, color: '#111827', fontSize: 14 }}>
                        {alert.alertType?.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                      </div>
                      <div style={{ color: '#6b7280', fontSize: 12, marginTop: 2 }}>
                        {alert.message} • {new Date(alert.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <Badge variant={alert.status === 'active' ? 'danger' : alert.status === 'acknowledged' ? 'warning' : 'success'}>
                        {alert.status}
                      </Badge>
                      {alert.status === 'active' && (
                        <Button size="sm" onClick={() => handleAcknowledgeAlert(alert._id)}>Acknowledge</Button>
                      )}
                      {(alert.status === 'active' || alert.status === 'acknowledged') && (
                        <Button size="sm" variant="secondary" onClick={() => handleResolveAlert(alert._id)}>Resolve</Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {/* Snapshot Preview Modal */}
      {selectedSnapshot && !showDeleteModal && (
        <Modal isOpen={true} onClose={() => setSelectedSnapshot(null)} title="Snapshot Detail">
          <div>
            <img
              src={getSnapshotImageUrl(selectedSnapshot)}
              alt="Snapshot"
              style={{ width: '100%', borderRadius: 8 }}
            />
            <div style={{ marginTop: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, fontSize: 14 }}>
              <div><span style={{ color: '#6b7280' }}>Captured:</span> {new Date(selectedSnapshot.capturedAt).toLocaleString()}</div>
              <div><span style={{ color: '#6b7280' }}>Size:</span> {selectedSnapshot.fileSize ? `${(selectedSnapshot.fileSize / 1024).toFixed(1)} KB` : '—'}</div>
              <div><span style={{ color: '#6b7280' }}>Resolution:</span> {selectedSnapshot.width && selectedSnapshot.height ? `${selectedSnapshot.width}x${selectedSnapshot.height}` : '—'}</div>
              <div><span style={{ color: '#6b7280' }}>Format:</span> {selectedSnapshot.format || '—'}</div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16 }}>
              <Button
                variant="danger"
                size="sm"
                onClick={() => setShowDeleteModal(true)}
              >
                <FiTrash2 style={{ marginRight: 4 }} /> Delete
              </Button>
              <Button variant="secondary" onClick={() => setSelectedSnapshot(null)}>Close</Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete Snapshot Confirmation */}
      <ConfirmModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDeleteSnapshot}
        title="Delete Snapshot"
        message="Are you sure you want to delete this snapshot? This action cannot be undone."
        confirmText="Delete"
        variant="danger"
      />
    </PageContainer>
  )
}