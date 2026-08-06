import { useState, useEffect } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useSocket } from '../../context/SocketContext'
import { useIsMobile } from '../../hooks/useIsMobile'
import { cameraApi, agentApi } from '../../api/cctv.api'
import { PageContainer, PageHeader, Card, CardHeader, CardBody, StatCard, Grid, Badge, Button, Input, Select, EmptyState, Pagination, Modal, ConfirmModal } from '../../components/ui'
import { FiCamera, FiPlus, FiEdit2, FiTrash2, FiRefreshCw, FiSearch, FiVideo, FiWifi, FiWifiOff, FiAlertCircle, FiLoader, FiCheckCircle, FiX, FiClock } from 'react-icons/fi'
import toast from 'react-hot-toast'

const statusConfig = {
  online: { bg: '#dcfce7', text: '#16a34a', dot: '#22c55e', label: 'Online' },
  offline: { bg: '#fef2f2', text: '#dc2626', dot: '#dc2626', label: 'Offline' },
  error: { bg: '#fffbeb', text: '#d97706', dot: '#f59e0b', label: 'Error' },
  disabled: { bg: '#f3f4f6', text: '#6b7280', dot: '#9ca3af', label: 'Disabled' },
}

const formatTime = (dateStr) => {
  if (!dateStr) return '—'
  const date = new Date(dateStr)
  const now = new Date()
  const diff = now - date
  const mins = Math.floor(diff / 60000)
  const hrs = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  if (hrs < 24) return `${hrs}h ago`
  if (days < 7) return `${days}d ago`
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export default function Cameras({ embedded = false }) {
  const { user } = useAuth()
  const { on, off } = useSocket()
  const isMobile = useIsMobile()
  const [cameras, setCameras] = useState([])
  const [agents, setAgents] = useState([])
  const [stats, setStats] = useState({ total: 0, online: 0, offline: 0, error: 0, disabled: 0 })
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [limit] = useState(10)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [showAddModal, setShowAddModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [selectedCamera, setSelectedCamera] = useState(null)
  const [formData, setFormData] = useState({
    name: '', description: '', type: 'ip_camera', ipAddress: '',
    rtspPort: 554, rtspUrl: '', username: '', password: '',
    captureInterval: 30, imageQuality: 80, resolution: 'original',
    assignedAgentId: '',
  })
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    fetchCameras()
    fetchStats()
    fetchAgents()
  }, [page, search, statusFilter])

  useEffect(() => {
    if (!user?.companyId) return
    const handleCameraStatus = (data) => {
      setCameras(prev => prev.map(cam =>
        cam._id === data.cameraId ? { ...cam, status: data.newStatus } : cam
      ))
    }
    const handleNewSnapshot = (data) => {
      setCameras(prev => prev.map(cam =>
        cam._id === data.cameraId ? { ...cam, lastSnapshotAt: data.capturedAt, status: 'online' } : cam
      ))
    }
    on('camera:status', handleCameraStatus)
    on('snapshot:new', handleNewSnapshot)
    return () => {
      off('camera:status', handleCameraStatus)
      off('snapshot:new', handleNewSnapshot)
    }
  }, [user, on, off])

  const fetchCameras = async () => {
    try {
      setLoading(true)
      const params = { page, limit, search: search || undefined, status: statusFilter || undefined }
      const res = await cameraApi.getAll(params)
      setCameras(res.data?.data || [])
      setTotal(res.data?.pagination?.total || 0)
    } catch (error) {
      toast.error('Failed to load cameras')
    } finally {
      setLoading(false)
    }
  }

  const fetchStats = async () => {
    try {
      const res = await cameraApi.getStats()
      setStats(prev => res.data?.data || prev)
    } catch (error) {
      // Stats are optional
    }
  }

  const fetchAgents = async () => {
    try {
      const res = await agentApi.getAll({ limit: 100 })
      setAgents(res.data?.data || [])
    } catch (error) {
      // Agents are optional
    }
  }

  const cleanFormData = (data) => {
    const cleaned = { ...data }
    if (cleaned.description === '') delete cleaned.description
    if (cleaned.username === '') delete cleaned.username
    if (cleaned.password === '') delete cleaned.password
    return cleaned
  }

  const handleAdd = async () => {
    if (submitting) return
    if (!formData.assignedAgentId) {
      toast.error('Please select an agent for this camera')
      return
    }
    try {
      setSubmitting(true)
      const cleaned = cleanFormData(formData)
      await cameraApi.create(cleaned)
      toast.success('Camera added successfully')
      setShowAddModal(false)
      resetForm()
      fetchCameras()
      fetchStats()
    } catch (error) {
      const errorData = error.response?.data
      if (errorData?.errors && errorData.errors.length > 0) {
        const messages = errorData.errors.map(e => e.message).join(', ')
        toast.error(messages, { duration: 5000 })
      } else {
        toast.error(errorData?.message || 'Failed to add camera')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleEdit = async () => {
    if (submitting) return
    if (!selectedCamera) return
    try {
      setSubmitting(true)
      const updateData = { ...formData }
      if (!updateData.password) delete updateData.password
      const cleaned = cleanFormData(updateData)
      await cameraApi.update(selectedCamera._id, cleaned)
      toast.success('Camera updated successfully')
      setShowEditModal(false)
      setSelectedCamera(null)
      resetForm()
      fetchCameras()
    } catch (error) {
      const errorData = error.response?.data
      if (errorData?.errors && errorData.errors.length > 0) {
        const messages = errorData.errors.map(e => e.message).join(', ')
        toast.error(messages, { duration: 5000 })
      } else {
        toast.error(errorData?.message || 'Failed to update camera')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (submitting) return
    if (!selectedCamera) return
    try {
      setSubmitting(true)
      await cameraApi.delete(selectedCamera._id)
      toast.success('Camera deleted successfully')
      setShowDeleteModal(false)
      setSelectedCamera(null)
      fetchCameras()
      fetchStats()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete camera')
    } finally {
      setSubmitting(false)
    }
  }

  const resetForm = () => {
    setFormData({
      name: '', description: '', type: 'ip_camera', ipAddress: '',
      rtspPort: 554, rtspUrl: '', username: '', password: '',
      captureInterval: 30, imageQuality: 80, resolution: 'original',
      assignedAgentId: '',
    })
  }

  const openEditModal = (camera) => {
    setSelectedCamera(camera)
    setFormData({
      name: camera.name || '',
      description: camera.description || '',
      type: camera.type || 'ip_camera',
      ipAddress: camera.ipAddress || '',
      rtspPort: camera.rtspPort || 554,
      rtspUrl: camera.rtspUrl || '',
      username: camera.username || '',
      password: '',
      captureInterval: camera.captureInterval || 30,
      imageQuality: camera.imageQuality || 80,
      resolution: camera.resolution || 'original',
      assignedAgentId: camera.assignedAgentId?._id || camera.assignedAgentId || '',
    })
    setShowEditModal(true)
  }

  const totalPages = Math.ceil(total / limit)

  const content = (
    <>
      {embedded && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
          <Button onClick={() => { resetForm(); setShowAddModal(true) }}>
            <FiPlus style={{ marginRight: 6 }} /> Add Camera
          </Button>
        </div>
      )}

      {/* Stats */}
      <Grid cols={4} gap={12} style={{ marginBottom: 20 }}>
        <StatCard title="Total" value={stats.total} icon={FiCamera} iconColor="#2563eb" iconBg="#eff6ff" />
        <StatCard title="Online" value={stats.online} icon={FiWifi} iconColor="#16a34a" iconBg="#dcfce7" />
        <StatCard title="Offline" value={stats.offline} icon={FiWifiOff} iconColor="#dc2626" iconBg="#fef2f2" />
        <StatCard title="Errors" value={stats.error} icon={FiAlertCircle} iconColor="#d97706" iconBg="#fffbeb" />
      </Grid>

      {/* Filter Bar */}
      <div className="cctv-filter-bar" style={{
        display: 'flex', alignItems: isMobile ? 'stretch' : 'center', gap: 12,
        marginBottom: 20, padding: '12px 16px',
        background: '#fff', borderRadius: 12,
        border: '1px solid #e5e7eb',
        boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
        flexWrap: 'wrap',
        boxSizing: 'border-box', maxWidth: '100%',
        flexDirection: isMobile ? 'column' : 'row',
      }}>
        <FiSearch style={{ color: '#9ca3af', flexShrink: 0, width: 16, height: 16, display: isMobile ? 'none' : 'block' }} />
        <div className="cctv-search-wrap" style={{ flex: isMobile ? 'none' : 1, minWidth: isMobile ? 0 : 140, width: isMobile ? '100%' : 'auto' }}>
          <input
            type="text"
            placeholder="Search cameras..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            style={{
              width: '100%', padding: '7px 0', border: 'none', outline: 'none',
              fontSize: isMobile ? 16 : 14, color: '#111827', background: 'transparent',
              boxSizing: 'border-box',
            }}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
          className="cctv-select"
          style={{
            padding: isMobile ? '10px 32px 10px 12px' : '7px 28px 7px 10px',
            border: '1px solid #e5e7eb', borderRadius: 8,
            fontSize: isMobile ? 16 : 13, color: '#374151', background: '#fff',
            appearance: 'none',
            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%239ca3af' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")`,
            backgroundRepeat: 'no-repeat', backgroundPosition: 'right 8px center',
            cursor: 'pointer',
            width: isMobile ? '100%' : 'auto',
            maxWidth: '100%', boxSizing: 'border-box',
          }}
        >
          <option value="">All Status</option>
          <option value="online">Online</option>
          <option value="offline">Offline</option>
          <option value="error">Error</option>
          <option value="disabled">Disabled</option>
        </select>
        {statusFilter && (
          <button
            onClick={() => { setStatusFilter(''); setPage(1) }}
            style={{
              display: 'flex', alignItems: 'center', gap: 4,
              padding: '5px 10px', borderRadius: 6,
              background: '#fef2f2', color: '#dc2626',
              border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 500,
              width: isMobile ? '100%' : 'auto',
              justifyContent: 'center',
            }}
          >
            <FiX style={{ width: 12, height: 12 }} /> Clear
          </button>
        )}
        <div style={{ marginLeft: isMobile ? 0 : 'auto', color: '#9ca3af', fontSize: 13, fontWeight: 500 }}>
          {total} camera{total !== 1 ? 's' : ''}
        </div>
      </div>

      {/* Camera List */}
      {loading ? (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          padding: 80, background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb',
        }}>
          <div className="animate-spin" style={{ width: 36, height: 36, border: '3px solid #e5e7eb', borderTopColor: '#2563eb', borderRadius: '50%' }} />
          <p style={{ color: '#6b7280', marginTop: 12, fontSize: 14 }}>Loading cameras...</p>
        </div>
      ) : cameras.length === 0 ? (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          padding: 80, background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb',
        }}>
          <div style={{
            width: 56, height: 56, borderRadius: '50%', background: '#f3f4f6',
            display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16,
          }}>
            <FiVideo style={{ width: 24, height: 24, color: '#9ca3af' }} />
          </div>
          <p style={{ color: '#111827', fontWeight: 600, fontSize: 16, marginBottom: 4 }}>No cameras found</p>
          <p style={{ color: '#6b7280', fontSize: 14 }}>
            {search || statusFilter ? 'Try adjusting your filters' : 'Add your first camera to get started'}
          </p>
          {!search && !statusFilter && (
            <Button style={{ marginTop: 16 }} onClick={() => { resetForm(); setShowAddModal(true) }}>
              <FiPlus style={{ marginRight: 6 }} /> Add Camera
            </Button>
          )}
        </div>
      ) : (
        <div style={{
          background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)', overflow: 'hidden',
        }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f9fafb' }}>
                {['Camera', 'Agent', 'IP Address', 'Status', 'Last Snapshot', 'Interval', ''].map(h => (
                  <th key={h} style={{
                    textAlign: h === '' ? 'right' : 'left', padding: '10px 16px',
                    fontSize: 11, fontWeight: 600, color: '#6b7280',
                    textTransform: 'uppercase', letterSpacing: 0.5,
                    borderBottom: '1px solid #e5e7eb',
                  }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cameras.map(camera => {
                const s = statusConfig[camera.status] || statusConfig.disabled
                return (
                  <tr key={camera._id} style={{
                    borderBottom: '1px solid #f3f4f6',
                    transition: 'background 0.15s ease',
                  }}
                    onMouseEnter={(e) => e.currentTarget.style.background = '#f9fafb'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{
                          width: 32, height: 32, borderRadius: 8,
                          background: s.bg, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                          <FiVideo style={{ width: 14, height: 14, color: s.text }} />
                        </div>
                        <div>
                          <div style={{ fontWeight: 500, color: '#111827', fontSize: 13 }}>{camera.name}</div>
                          {camera.description && <div style={{ fontSize: 11, color: '#9ca3af' }}>{camera.description}</div>}
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: 13 }}>
                      {camera.assignedAgentId?.name
                        ? <span style={{ color: '#374151' }}>{camera.assignedAgentId.name}</span>
                        : <span style={{ color: '#d1d5db' }}>—</span>
                      }
                    </td>
                    <td style={{ padding: '12px 16px', fontFamily: 'ui-monospace, monospace', fontSize: 12, color: '#6b7280' }}>
                      {camera.ipAddress}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <div style={{ width: 7, height: 7, borderRadius: '50%', background: s.dot, boxShadow: `0 0 0 2px ${s.bg}` }} />
                        <span style={{ fontSize: 12, fontWeight: 500, color: s.text }}>{s.label}</span>
                      </div>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: 12, color: '#6b7280' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <FiClock style={{ width: 11, height: 11, color: '#d1d5db' }} />
                        {formatTime(camera.lastSnapshotAt)}
                      </div>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: 12, color: '#6b7280' }}>{camera.captureInterval}m</td>
                    <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        <button
                          onClick={() => openEditModal(camera)}
                          style={{
                            padding: '6px', border: '1px solid #e5e7eb', borderRadius: 6,
                            background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center',
                            transition: 'all 0.15s ease',
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = '#f3f4f6'; e.currentTarget.style.borderColor = '#d1d5db' }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#e5e7eb' }}
                        >
                          <FiEdit2 style={{ width: 13, height: 13, color: '#6b7280' }} />
                        </button>
                        <button
                          onClick={() => { setSelectedCamera(camera); setShowDeleteModal(true) }}
                          style={{
                            padding: '6px', border: '1px solid #fecaca', borderRadius: 6,
                            background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center',
                            transition: 'all 0.15s ease',
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = '#fef2f2'; e.currentTarget.style.borderColor = '#fca5a5' }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#fecaca' }}
                        >
                          <FiTrash2 style={{ width: 13, height: 13, color: '#dc2626' }} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {totalPages > 1 && (
            <div style={{ borderTop: '1px solid #f3f4f6' }}>
              <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
            </div>
          )}
        </div>
      )}

      {/* Add Camera Modal */}
      <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="Add Camera">
        <CameraForm
          formData={formData} setFormData={setFormData} agents={agents}
          onSubmit={handleAdd} onCancel={() => setShowAddModal(false)} submitting={submitting}
        />
      </Modal>

      {/* Edit Camera Modal */}
      <Modal isOpen={showEditModal} onClose={() => setShowEditModal(false)} title="Edit Camera">
        <CameraForm
          formData={formData} setFormData={setFormData} agents={agents}
          onSubmit={handleEdit} onCancel={() => setShowEditModal(false)} isEdit submitting={submitting}
        />
      </Modal>

      {/* Delete Camera Confirmation */}
      <ConfirmModal
        isOpen={showDeleteModal} onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDelete} title="Delete Camera"
        message={`Are you sure you want to delete "${selectedCamera?.name}"? This action cannot be undone.`}
        confirmText="Delete" variant="danger"
      />
    </>
  )

  if (embedded) return (
    <>
      {content}
      <style>{`
        @media (max-width: 640px) {
          .cctv-filter-bar { flex-direction: column !important; align-items: stretch !important; overflow: hidden; box-sizing: border-box !important; }
          .cctv-filter-bar > * { width: 100% !important; min-width: 0 !important; max-width: 100% !important; box-sizing: border-box !important; }
          .cctv-search-wrap { min-width: 0 !important; flex: none !important; }
          .cctv-form-grid { grid-template-columns: 1fr !important; }
          .cctv-select { width: 100% !important; min-width: 0 !important; max-width: 100% !important; font-size: 16px !important; box-sizing: border-box !important; }
        }
      `}</style>
    </>
  )

  return (
    <PageContainer>
      <PageHeader
        title="Cameras"
        description="Manage your CCTV cameras and monitor their status"
        action={
          <Button onClick={() => { resetForm(); setShowAddModal(true) }}>
            <FiPlus style={{ marginRight: 6 }} /> Add Camera
          </Button>
        }
      />
      {content}
      <style>{`
        @media (max-width: 640px) {
          .cctv-filter-bar { flex-direction: column !important; align-items: stretch !important; overflow: hidden; box-sizing: border-box !important; }
          .cctv-filter-bar > * { width: 100% !important; min-width: 0 !important; max-width: 100% !important; box-sizing: border-box !important; }
          .cctv-search-wrap { min-width: 0 !important; flex: none !important; }
          .cctv-form-grid { grid-template-columns: 1fr !important; }
          .cctv-select { width: 100% !important; min-width: 0 !important; max-width: 100% !important; font-size: 16px !important; box-sizing: border-box !important; }
        }
      `}</style>
    </PageContainer>
  )
}

function CameraForm({ formData, setFormData, agents, onSubmit, onCancel, isEdit, submitting }) {
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState(null)

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    if (['ipAddress', 'rtspPort', 'rtspUrl', 'username', 'password'].includes(field)) {
      setTestResult(null)
    }
  }

  const handleTestConnection = async () => {
    if (!formData.ipAddress) { toast.error('Please enter an IP address first'); return }
    setTesting(true); setTestResult(null)
    try {
      const payload = { ipAddress: formData.ipAddress, rtspPort: formData.rtspPort || 554 }
      if (formData.rtspUrl) payload.rtspUrl = formData.rtspUrl
      if (formData.username) payload.username = formData.username
      if (formData.password) payload.password = formData.password
      const res = await cameraApi.testConnection(payload)
      setTestResult(res.data?.data)
    } catch (error) {
      setTestResult({
        reachable: false, rtspAuthValid: false,
        details: error.response?.data?.message || 'Connection test failed',
        steps: ['❌ Test failed: ' + (error.response?.data?.message || error.message)],
      })
    } finally { setTesting(false) }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit() }} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Input label="Camera Name *" value={formData.name} onChange={(e) => handleChange('name', e.target.value)} placeholder="e.g., Main Entrance Camera" />
      <Input label="Description" value={formData.description} onChange={(e) => handleChange('description', e.target.value)} placeholder="Optional description" />
      <Select label="Type" value={formData.type} onChange={(e) => handleChange('type', e.target.value)} options={[{ value: 'ip_camera', label: 'IP Camera' }, { value: 'dvr_nvr', label: 'DVR/NVR' }]} />
      <Select label="Assigned Agent *" value={formData.assignedAgentId} onChange={(e) => handleChange('assignedAgentId', e.target.value)} options={agents.length === 0 ? [{ value: '', label: 'No agents available — create one first' }] : [{ value: '', label: 'Select an agent' }, ...agents.filter(a => a.status === 'active' || a.status === 'online').map(a => ({ value: a._id, label: a.name }))]} />
      <Input label="IP Address / Hostname *" value={formData.ipAddress} onChange={(e) => handleChange('ipAddress', e.target.value)} placeholder="e.g., 192.168.1.100" />
      <div className="cctv-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Input label="RTSP Port" type="number" value={formData.rtspPort} onChange={(e) => handleChange('rtspPort', parseInt(e.target.value) || 554)} />
        <Input label="Capture Interval (min)" type="number" value={formData.captureInterval} onChange={(e) => handleChange('captureInterval', parseInt(e.target.value) || 30)} />
      </div>
      <Input label="RTSP URL *" value={formData.rtspUrl} onChange={(e) => handleChange('rtspUrl', e.target.value)} placeholder="rtsp://username:password@ip:554/stream" />
      <div className="cctv-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Input label="Username" value={formData.username} onChange={(e) => handleChange('username', e.target.value)} placeholder="Camera username" />
        <Input label={isEdit ? 'New Password' : 'Password'} type="password" value={formData.password} onChange={(e) => handleChange('password', e.target.value)} placeholder={isEdit ? 'Leave empty to keep current' : 'Camera password'} />
      </div>

      <div style={{ borderTop: '1px solid #f3f4f6', paddingTop: 16 }}>
        <button type="button" onClick={handleTestConnection} disabled={testing || !formData.ipAddress}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 8, background: testing ? '#e5e7eb' : '#1d4ed8', color: testing ? '#9ca3af' : '#fff', border: 'none', cursor: testing || !formData.ipAddress ? 'not-allowed' : 'pointer', fontSize: 14, fontWeight: 500 }}>
          {testing ? <><FiLoader style={{ width: 14, height: 14 }} className="animate-spin" /> Testing...</> : <><FiWifi style={{ width: 14, height: 14 }} /> Test Connection</>}
        </button>
        {testResult && (
          <div style={{ marginTop: 12, padding: 16, borderRadius: 10, background: testResult.rtspAuthValid ? '#f0fdf4' : testResult.rtspAuthValid === null ? '#eff6ff' : '#fef2f2', border: `1px solid ${testResult.rtspAuthValid ? '#bbf7d0' : testResult.rtspAuthValid === null ? '#bfdbfe' : '#fecaca'}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              {testResult.rtspAuthValid === true ? <FiCheckCircle style={{ color: '#16a34a', width: 20, height: 20 }} /> : testResult.rtspAuthValid === null ? <FiWifi style={{ color: '#2563eb', width: 20, height: 20 }} /> : <FiAlertCircle style={{ color: '#dc2626', width: 20, height: 20 }} />}
              <span style={{ fontWeight: 600, color: '#111827', fontSize: 14 }}>{testResult.rtspAuthValid === true ? 'Connection Successful!' : testResult.rtspAuthValid === null ? 'Reachable (Auth Unverified)' : 'Connection Failed'}</span>
            </div>
            {testResult.steps && testResult.steps.length > 0 && <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>{testResult.steps.map((step, i) => <div key={i} style={{ fontSize: 13, color: '#374151' }}>{step}</div>)}</div>}
            {testResult.details && <div style={{ marginTop: 8, fontSize: 13, color: '#6b7280' }}>{testResult.details}</div>}
          </div>
        )}
      </div>

      <div className="cctv-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Input label="Image Quality (1-100)" type="number" value={formData.imageQuality} onChange={(e) => handleChange('imageQuality', parseInt(e.target.value) || 80)} />
        <Select label="Resolution" value={formData.resolution} onChange={(e) => handleChange('resolution', e.target.value)} options={[{ value: 'original', label: 'Original' }, { value: '1920x1080', label: '1920x1080 (Full HD)' }, { value: '1280x720', label: '1280x720 (HD)' }, { value: '640x480', label: '640x480 (VGA)' }]} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 8 }}>
        <Button variant="secondary" onClick={onCancel} disabled={submitting}>Cancel</Button>
        <Button onClick={onSubmit} disabled={submitting}>{submitting && <FiLoader style={{ marginRight: 6 }} className="animate-spin" />}{submitting ? 'Saving...' : (isEdit ? 'Update Camera' : 'Add Camera')}</Button>
      </div>
    </form>
  )
}