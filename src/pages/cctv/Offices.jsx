import { useState, useEffect } from 'react'
import { useAuth } from '../../context/AuthContext'
import { officeApi } from '../../api/cctv.api'
import { PageContainer, PageHeader, Card, CardHeader, CardBody, Badge, Button, Input, EmptyState, Pagination, Modal, ConfirmModal } from '../../components/ui'
import { FiMapPin, FiPlus, FiEdit2, FiTrash2, FiRefreshCw, FiSearch, FiPhone, FiUser } from 'react-icons/fi'
import toast from 'react-hot-toast'

export default function Offices() {
  const { user } = useAuth()
  const [offices, setOffices] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [limit] = useState(10)
  const [search, setSearch] = useState('')
  const [showAddModal, setShowAddModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [selectedOffice, setSelectedOffice] = useState(null)
  const [formData, setFormData] = useState({
    name: '', address: '', contactPerson: '', contactPhone: '', timezone: 'Asia/Kolkata',
  })

  useEffect(() => {
    fetchOffices()
  }, [page, search])

  const fetchOffices = async () => {
    try {
      setLoading(true)
      const params = { page, limit, search: search || undefined }
      const res = await officeApi.getAll(params)
      setOffices(res.data?.data || [])
      setTotal(res.data?.pagination?.total || 0)
    } catch (error) {
      toast.error('Failed to load offices')
    } finally {
      setLoading(false)
    }
  }

  const handleAdd = async () => {
    try {
      await officeApi.create(formData)
      toast.success('Office added successfully')
      setShowAddModal(false)
      resetForm()
      fetchOffices()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to add office')
    }
  }

  const handleEdit = async () => {
    if (!selectedOffice) return
    try {
      await officeApi.update(selectedOffice._id, formData)
      toast.success('Office updated successfully')
      setShowEditModal(false)
      setSelectedOffice(null)
      resetForm()
      fetchOffices()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update office')
    }
  }

  const handleDelete = async () => {
    if (!selectedOffice) return
    try {
      await officeApi.delete(selectedOffice._id)
      toast.success('Office deleted successfully')
      setShowDeleteModal(false)
      setSelectedOffice(null)
      fetchOffices()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete office')
    }
  }

  const resetForm = () => {
    setFormData({
      name: '', address: '', contactPerson: '', contactPhone: '', timezone: 'Asia/Kolkata',
    })
  }

  const openEditModal = (office) => {
    setSelectedOffice(office)
    setFormData({
      name: office.name || '',
      address: office.address || '',
      contactPerson: office.contactPerson || '',
      contactPhone: office.contactPhone || '',
      timezone: office.timezone || 'Asia/Kolkata',
    })
    setShowEditModal(true)
  }

  const totalPages = Math.ceil(total / limit)

  return (
    <PageContainer>
      <PageHeader
        title="Offices"
        description="Manage office locations for camera deployment"
        action={
          <Button onClick={() => { resetForm(); setShowAddModal(true) }}>
            <FiPlus style={{ marginRight: 6 }} /> Add Office
          </Button>
        }
      />

      {/* Filters */}
      <Card style={{ marginBottom: 16 }}>
        <CardBody style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <Input
              placeholder="Search offices..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              icon={FiSearch}
            />
          </div>
          <Button variant="secondary" onClick={fetchOffices}>
            <FiRefreshCw style={{ marginRight: 6 }} /> Refresh
          </Button>
        </CardBody>
      </Card>

      {/* Office List */}
      <Card>
        <CardHeader title={`Offices (${total})`} />
        <CardBody>
          {loading ? (
            <div style={{ textAlign: 'center', padding: 40 }}>
              <div className="animate-spin" style={{ width: 32, height: 32, border: '3px solid #e5e7eb', borderTopColor: '#2563eb', borderRadius: '50%', margin: '0 auto' }} />
              <p style={{ color: '#6b7280', marginTop: 12 }}>Loading offices...</p>
            </div>
          ) : offices.length === 0 ? (
            <EmptyState
              title="No offices found"
              description={search ? 'Try adjusting your search' : 'Add your first office to get started'}
              action={!search ? <Button onClick={() => { resetForm(); setShowAddModal(true) }}><FiPlus /> Add Office</Button> : null}
            />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 16 }}>
              {offices.map(office => (
                <div
                  key={office._id}
                  style={{
                    border: '1px solid #e5e7eb',
                    borderRadius: 8,
                    padding: 20,
                    transition: 'box-shadow 0.2s',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.08)'}
                  onMouseLeave={(e) => e.currentTarget.style.boxShadow = 'none'}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 36, height: 36, borderRadius: 8, background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <FiMapPin style={{ color: '#2563eb' }} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 600, color: '#111827' }}>{office.name}</div>
                        <Badge variant={office.isActive !== false ? 'success' : 'default'}>
                          {office.isActive !== false ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button onClick={() => openEditModal(office)} style={{ padding: '4px 8px', border: 'none', background: '#f3f4f6', borderRadius: 4, cursor: 'pointer' }}>
                        <FiEdit2 style={{ width: 14, height: 14, color: '#6b7280' }} />
                      </button>
                      <button onClick={() => { setSelectedOffice(office); setShowDeleteModal(true) }} style={{ padding: '4px 8px', border: 'none', background: '#fef2f2', borderRadius: 4, cursor: 'pointer' }}>
                        <FiTrash2 style={{ width: 14, height: 14, color: '#dc2626' }} />
                      </button>
                    </div>
                  </div>

                  {office.address && (
                    <div style={{ color: '#6b7280', fontSize: 13, marginBottom: 8, display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                      <FiMapPin style={{ width: 14, height: 14, marginTop: 2, flexShrink: 0 }} />
                      <span>{office.address}</span>
                    </div>
                  )}

                  {office.contactPerson && (
                    <div style={{ color: '#6b7280', fontSize: 13, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <FiUser style={{ width: 14, height: 14 }} />
                      <span>{office.contactPerson}</span>
                    </div>
                  )}

                  {office.contactPhone && (
                    <div style={{ color: '#6b7280', fontSize: 13, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <FiPhone style={{ width: 14, height: 14 }} />
                      <span>{office.contactPhone}</span>
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 16, marginTop: 12, paddingTop: 12, borderTop: '1px solid #f3f4f6' }}>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>
                      <span style={{ fontWeight: 600, color: '#111827' }}>{office.cameraCount || 0}</span> Cameras
                    </div>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>
                      <span style={{ fontWeight: 600, color: '#111827' }}>{office.agentCount || 0}</span> Agents
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          {totalPages > 1 && (
            <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
          )}
        </CardBody>
      </Card>

      {/* Add Office Modal */}
      <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="Add Office">
        <OfficeForm formData={formData} setFormData={setFormData} onSubmit={handleAdd} onCancel={() => setShowAddModal(false)} />
      </Modal>

      {/* Edit Office Modal */}
      <Modal isOpen={showEditModal} onClose={() => setShowEditModal(false)} title="Edit Office">
        <OfficeForm formData={formData} setFormData={setFormData} onSubmit={handleEdit} onCancel={() => setShowEditModal(false)} isEdit />
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmModal
        isOpen={showDeleteModal}
        onClose={() => { setShowDeleteModal(false); setSelectedOffice(null) }}
        onConfirm={handleDelete}
        title="Delete Office"
        message={`Are you sure you want to delete "${selectedOffice?.name}"? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
      />
    </PageContainer>
  )
}

function OfficeForm({ formData, setFormData, onSubmit, onCancel, isEdit }) {
  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit() }} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Input label="Office Name *" value={formData.name} onChange={(e) => handleChange('name', e.target.value)} placeholder="e.g., Mumbai Head Office" />
      <Input label="Address" value={formData.address} onChange={(e) => handleChange('address', e.target.value)} placeholder="Full address" />
      <Input label="Contact Person" value={formData.contactPerson} onChange={(e) => handleChange('contactPerson', e.target.value)} placeholder="Name of contact person" />
      <Input label="Contact Phone" value={formData.contactPhone} onChange={(e) => handleChange('contactPhone', e.target.value)} placeholder="Phone number" />
      <Input label="Timezone" value={formData.timezone} onChange={(e) => handleChange('timezone', e.target.value)} placeholder="e.g., Asia/Kolkata" />
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 8 }}>
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit">{isEdit ? 'Update Office' : 'Add Office'}</Button>
      </div>
    </form>
  )
}