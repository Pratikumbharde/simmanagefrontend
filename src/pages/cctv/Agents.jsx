import { useState, useEffect } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useIsMobile } from '../../hooks/useIsMobile'
import { agentApi } from '../../api/cctv.api'
import { PageContainer, PageHeader, Card, CardHeader, CardBody, StatCard, Grid, Badge, Button, Input, EmptyState, Pagination, Modal, ConfirmModal } from '../../components/ui'
import { FiServer, FiPlus, FiSearch, FiRefreshCw, FiPower, FiCopy, FiMonitor, FiWifi, FiWifiOff, FiActivity, FiX } from 'react-icons/fi'
import toast from 'react-hot-toast'

const agentStatusConfig = {
  active: { dot: '#22c55e', text: '#16a34a', bg: '#dcfce7', label: 'Active' },
  online: { dot: '#22c55e', text: '#16a34a', bg: '#dcfce7', label: 'Online' },
  offline: { dot: '#dc2626', text: '#dc2626', bg: '#fef2f2', label: 'Offline' },
  inactive: { dot: '#dc2626', text: '#dc2626', bg: '#fef2f2', label: 'Inactive' },
  suspended: { dot: '#f59e0b', text: '#d97706', bg: '#fffbeb', label: 'Suspended' },
  idle: { dot: '#f59e0b', text: '#d97706', bg: '#fffbeb', label: 'Idle' },
}

export default function Agents({ embedded = false }) {
  const { user } = useAuth()
  const isMobile = useIsMobile()
  const [agents, setAgents] = useState([])
  const [stats, setStats] = useState({ total: 0, online: 0, offline: 0 })
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [limit] = useState(10)
  const [search, setSearch] = useState('')
  const [showActivationModal, setShowActivationModal] = useState(false)
  const [showRevokeModal, setShowRevokeModal] = useState(false)
  const [selectedAgent, setSelectedAgent] = useState(null)
  const [activationCode, setActivationCode] = useState('')
  const [generating, setGenerating] = useState(false)
  const [agentStatusData, setAgentStatusData] = useState(null)
  const [showStatusModal, setShowStatusModal] = useState(false)

  useEffect(() => { fetchAgents() }, [page, search])

  const fetchAgents = async () => {
    try {
      setLoading(true)
      const params = { page, limit, search: search || undefined }
      const res = await agentApi.getAll(params)
      const agentList = res.data?.data || []
      setAgents(agentList)
      setTotal(res.data?.pagination?.total || 0)
      const onlineInPage = agentList.filter(a => a.status === 'online' || a.status === 'active').length
      const offlineInPage = agentList.filter(a => a.status !== 'online' && a.status !== 'active').length
      const totalInPage = agentList.length || 1
      const totalAgents = res.data?.pagination?.total || 0
      setStats({
        total: totalAgents,
        online: totalAgents > 0 ? Math.round((onlineInPage / totalInPage) * totalAgents) : 0,
        offline: totalAgents > 0 ? Math.round((offlineInPage / totalInPage) * totalAgents) : 0,
      })
    } catch (error) {
      toast.error('Failed to load agents')
    } finally {
      setLoading(false)
    }
  }

  const handleGenerateCode = async () => {
    try {
      setGenerating(true)
      const res = await agentApi.generateActivationCode({ maxUses: 1 })
      setActivationCode(res.data?.data?.code || '')
      toast.success('Activation code generated')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to generate activation code')
    } finally {
      setGenerating(false)
    }
  }

  const handleRevoke = async () => {
    if (!selectedAgent) return
    try {
      await agentApi.revoke(selectedAgent._id)
      toast.success('Agent revoked successfully')
      setShowRevokeModal(false); setSelectedAgent(null); fetchAgents()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to revoke agent')
    }
  }

  const handleViewStatus = async (agent) => {
    try {
      const res = await agentApi.getStatus(agent._id)
      setAgentStatusData(res.data?.data)
      setShowStatusModal(true)
    } catch (error) {
      toast.error('Failed to get agent status')
    }
  }

  const copyToClipboard = async (text) => {
    try { await navigator.clipboard.writeText(text); toast.success('Copied to clipboard') }
    catch { toast.error('Failed to copy to clipboard') }
  }

  const totalPages = Math.ceil(total / limit)

  const content = (
    <>
      {embedded && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
          <Button onClick={() => { setActivationCode(''); setShowActivationModal(true) }}>
            <FiPlus style={{ marginRight: 6 }} /> Generate Activation Code
          </Button>
        </div>
      )}

      {/* Stats */}
      <Grid cols={3} gap={12} style={{ marginBottom: 20 }}>
        <StatCard title="Total Agents" value={stats.total} icon={FiServer} iconColor="#2563eb" iconBg="#eff6ff" />
        <StatCard title="Online" value={stats.online} icon={FiWifi} iconColor="#16a34a" iconBg="#dcfce7" />
        <StatCard title="Offline" value={stats.offline} icon={FiWifiOff} iconColor="#dc2626" iconBg="#fef2f2" />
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
        <div className="cctv-search-wrap" style={{ flex: isMobile ? 'none' : 1, minWidth: isMobile ? 0 : 180, width: isMobile ? '100%' : 'auto' }}>
          <input
            type="text" placeholder="Search agents..."
            value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            style={{ width: '100%', padding: '7px 0', border: 'none', outline: 'none', fontSize: isMobile ? 16 : 14, color: '#111827', background: 'transparent', boxSizing: 'border-box' }}
          />
        </div>
        {search && (
          <button onClick={() => { setSearch(''); setPage(1) }}
            style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 10px', borderRadius: 6, background: '#fef2f2', color: '#dc2626', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 500, width: isMobile ? '100%' : 'auto', justifyContent: 'center' }}>
            <FiX style={{ width: 12, height: 12 }} /> Clear
          </button>
        )}
        <div style={{ marginLeft: isMobile ? 0 : 'auto', color: '#9ca3af', fontSize: 13, fontWeight: 500 }}>
          {total} agent{total !== 1 ? 's' : ''}
        </div>
      </div>

      {/* Agent List */}
      {loading ? (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          padding: 80, background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb',
        }}>
          <div className="animate-spin" style={{ width: 36, height: 36, border: '3px solid #e5e7eb', borderTopColor: '#2563eb', borderRadius: '50%' }} />
          <p style={{ color: '#6b7280', marginTop: 12, fontSize: 14 }}>Loading agents...</p>
        </div>
      ) : agents.length === 0 ? (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          padding: 80, background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb',
        }}>
          <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#f3f4f6', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
            <FiServer style={{ width: 24, height: 24, color: '#9ca3af' }} />
          </div>
          <p style={{ color: '#111827', fontWeight: 600, fontSize: 16, marginBottom: 4 }}>No agents found</p>
          <p style={{ color: '#6b7280', fontSize: 14 }}>{search ? 'Try adjusting your search' : 'Generate an activation code to set up your first agent'}</p>
          {!search && (
            <Button style={{ marginTop: 16 }} onClick={() => { setActivationCode(''); setShowActivationModal(true) }}>
              <FiPlus style={{ marginRight: 6 }} /> Generate Code
            </Button>
          )}
        </div>
      ) : (
        <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb', boxShadow: '0 1px 3px rgba(0,0,0,0.04)', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f9fafb' }}>
                {['Agent', 'Machine ID', 'Cameras', 'Status', 'Last Heartbeat', 'Version', ''].map(h => (
                  <th key={h} style={{ textAlign: h === '' ? 'right' : 'left', padding: '10px 16px', fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid #e5e7eb' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {agents.map(agent => {
                const sc = agentStatusConfig[agent.status] || agentStatusConfig.offline
                return (
                  <tr key={agent._id} style={{ borderBottom: '1px solid #f3f4f6', transition: 'background 0.15s ease' }}
                    onMouseEnter={(e) => e.currentTarget.style.background = '#f9fafb'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 32, height: 32, borderRadius: 8, background: sc.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <FiMonitor style={{ width: 14, height: 14, color: sc.text }} />
                        </div>
                        <div>
                          <div style={{ fontWeight: 500, color: '#111827', fontSize: 13 }}>{agent.name}</div>
                          <div style={{ fontSize: 11, color: '#9ca3af' }}>{agent.hostname || '—'}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <code style={{ fontFamily: 'ui-monospace, monospace', fontSize: 11, color: '#6b7280', background: '#f3f4f6', padding: '2px 6px', borderRadius: 4 }}>
                          {agent.machineId ? `${agent.machineId.substring(0, 12)}...` : '—'}
                        </code>
                        {agent.machineId && (
                          <button onClick={() => copyToClipboard(agent.machineId)} style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 2, display: 'flex' }}>
                            <FiCopy style={{ width: 12, height: 12, color: '#9ca3af' }} />
                          </button>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ fontSize: 12, fontWeight: 500, color: agent.assignedCameras > 0 ? '#374151' : '#9ca3af' }}>
                        {agent.assignedCameras ?? 0}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <div style={{ width: 7, height: 7, borderRadius: '50%', background: sc.dot, boxShadow: `0 0 0 2px ${sc.bg}` }} />
                        <span style={{ fontSize: 12, fontWeight: 500, color: sc.text }}>{sc.label}</span>
                      </div>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: 12, color: '#6b7280' }}>
                      {agent.lastHeartbeat ? new Date(agent.lastHeartbeat).toLocaleString() : '—'}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: 12, color: '#9ca3af' }}>{agent.agentVersion || '—'}</td>
                    <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        <button onClick={() => handleViewStatus(agent)} title="View Status"
                          style={{ padding: '6px', border: '1px solid #dbeafe', borderRadius: 6, background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', transition: 'all 0.15s ease' }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = '#eff6ff'; e.currentTarget.style.borderColor = '#93c5fd' }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#dbeafe' }}
                        >
                          <FiActivity style={{ width: 13, height: 13, color: '#2563eb' }} />
                        </button>
                        <button onClick={() => { setSelectedAgent(agent); setShowRevokeModal(true) }} title="Revoke Agent"
                          style={{ padding: '6px', border: '1px solid #fecaca', borderRadius: 6, background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', transition: 'all 0.15s ease' }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = '#fef2f2'; e.currentTarget.style.borderColor = '#fca5a5' }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#fecaca' }}
                        >
                          <FiPower style={{ width: 13, height: 13, color: '#dc2626' }} />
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

      {/* Activation Code Modal */}
      <Modal isOpen={showActivationModal} onClose={() => setShowActivationModal(false)} title="Generate Activation Code">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <p style={{ color: '#6b7280', fontSize: 14 }}>Generate an activation code to register a new camera agent. The agent will use this code during setup to authenticate with the system.</p>
          {activationCode ? (
            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10, padding: 16 }}>
              <div style={{ fontSize: 11, color: '#16a34a', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>Activation Code Generated</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <code style={{ fontFamily: 'ui-monospace, monospace', fontSize: 18, fontWeight: 700, color: '#111827', letterSpacing: 1 }}>{activationCode}</code>
                <button onClick={() => copyToClipboard(activationCode)} style={{ padding: '4px 8px', border: '1px solid #bbf7d0', background: '#fff', borderRadius: 6, cursor: 'pointer' }}>
                  <FiCopy style={{ width: 16, height: 16, color: '#16a34a' }} />
                </button>
              </div>
              <p style={{ fontSize: 12, color: '#6b7280', marginTop: 8 }}>Copy this code and use it during agent setup. This code can only be used once.</p>
            </div>
          ) : (
            <Button onClick={handleGenerateCode} disabled={generating}>{generating ? 'Generating...' : 'Generate Code'}</Button>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
            <Button variant="secondary" onClick={() => setShowActivationModal(false)}>Close</Button>
          </div>
        </div>
      </Modal>

      {/* Revoke Agent Modal */}
      <ConfirmModal isOpen={showRevokeModal} onClose={() => { setShowRevokeModal(false); setSelectedAgent(null) }} onConfirm={handleRevoke} title="Revoke Agent" message={`Are you sure you want to revoke agent "${selectedAgent?.name}"? This will disconnect the agent and it will no longer be able to capture snapshots.`} confirmText="Revoke" variant="danger" />

      {/* Agent Status Modal */}
      <Modal isOpen={showStatusModal} onClose={() => { setShowStatusModal(false); setAgentStatusData(null) }} title="Agent Status">
        {agentStatusData ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="cctv-agent-meta" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div style={{ padding: '10px 14px', background: '#f9fafb', borderRadius: 8, border: '1px solid #f3f4f6' }}>
                <div style={{ color: '#9ca3af', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 3 }}>Status</div>
                <Badge variant={agentStatusData.status === 'online' ? 'success' : 'danger'}>{agentStatusData.status || 'unknown'}</Badge>
              </div>
              <div style={{ padding: '10px 14px', background: '#f9fafb', borderRadius: 8, border: '1px solid #f3f4f6' }}>
                <div style={{ color: '#9ca3af', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 3 }}>Uptime</div>
                <div style={{ fontWeight: 500 }}>{agentStatusData.uptime || '—'}</div>
              </div>
              <div style={{ padding: '10px 14px', background: '#f9fafb', borderRadius: 8, border: '1px solid #f3f4f6' }}>
                <div style={{ color: '#9ca3af', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 3 }}>Snapshots</div>
                <div style={{ fontWeight: 500 }}>{agentStatusData.snapshotCount ?? '—'}</div>
              </div>
              <div style={{ padding: '10px 14px', background: '#f9fafb', borderRadius: 8, border: '1px solid #f3f4f6' }}>
                <div style={{ color: '#9ca3af', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 3 }}>Failures</div>
                <div style={{ fontWeight: 500, color: agentStatusData.failureCount > 0 ? '#dc2626' : '#111827' }}>{agentStatusData.failureCount ?? '—'}</div>
              </div>
              <div style={{ padding: '10px 14px', background: '#f9fafb', borderRadius: 8, border: '1px solid #f3f4f6' }}>
                <div style={{ color: '#9ca3af', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 3 }}>Cameras</div>
                <div style={{ fontWeight: 500 }}>{agentStatusData.assignedCameras ?? agentStatusData.camerasCount ?? '—'}</div>
              </div>
              <div style={{ padding: '10px 14px', background: '#f9fafb', borderRadius: 8, border: '1px solid #f3f4f6' }}>
                <div style={{ color: '#9ca3af', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 3 }}>Last Heartbeat</div>
                <div style={{ fontWeight: 500, fontSize: 13 }}>{agentStatusData.lastHeartbeat ? new Date(agentStatusData.lastHeartbeat).toLocaleString() : '—'}</div>
              </div>
            </div>
            {agentStatusData.assignedCamerasList && agentStatusData.assignedCamerasList.length > 0 && (
              <div style={{ padding: 12, background: '#f9fafb', borderRadius: 8, border: '1px solid #f3f4f6' }}>
                <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>Assigned Cameras</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {agentStatusData.assignedCamerasList.map(cam => (
                    <div key={cam.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                      <Badge variant={cam.status === 'online' ? 'success' : cam.status === 'offline' ? 'danger' : 'warning'}>{cam.status}</Badge>
                      <span style={{ color: '#111827' }}>{cam.name}</span>
                      <span style={{ color: '#9ca3af', fontFamily: 'ui-monospace, monospace', fontSize: 11 }}>{cam.ipAddress}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {agentStatusData.assignedCamerasList && agentStatusData.assignedCamerasList.length === 0 && (
              <div style={{ padding: 12, background: '#f9fafb', borderRadius: 8, border: '1px solid #f3f4f6' }}>
                <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>Assigned Cameras</div>
                <span style={{ color: '#9ca3af', fontStyle: 'italic', fontSize: 13 }}>No cameras assigned</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button variant="secondary" onClick={() => setShowStatusModal(false)}>Close</Button>
            </div>
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: 20 }}>
            <div className="animate-spin" style={{ width: 24, height: 24, border: '3px solid #e5e7eb', borderTopColor: '#2563eb', borderRadius: '50%', margin: '0 auto' }} />
          </div>
        )}
      </Modal>
    </>
  )

  if (embedded) return (
    <>
      {content}
      <style>{`
        @media (max-width: 640px) {
          .cctv-agent-meta { grid-template-columns: 1fr !important; }
          .cctv-filter-bar { flex-direction: column !important; align-items: stretch !important; overflow: hidden; box-sizing: border-box !important; }
          .cctv-filter-bar > * { width: 100% !important; min-width: 0 !important; max-width: 100% !important; box-sizing: border-box !important; }
          .cctv-search-wrap { min-width: 0 !important; flex: none !important; }
        }
      `}</style>
    </>
  )

  return (
    <PageContainer>
      <PageHeader
        title="Camera Agents"
        description="Manage agents that connect cameras to the system"
        action={<Button onClick={() => { setActivationCode(''); setShowActivationModal(true) }}><FiPlus style={{ marginRight: 6 }} /> Generate Activation Code</Button>}
      />
      {content}
      <style>{`
        @media (max-width: 640px) {
          .cctv-agent-meta { grid-template-columns: 1fr !important; }
          .cctv-filter-bar { flex-direction: column !important; align-items: stretch !important; overflow: hidden; box-sizing: border-box !important; }
          .cctv-filter-bar > * { width: 100% !important; min-width: 0 !important; max-width: 100% !important; box-sizing: border-box !important; }
          .cctv-search-wrap { min-width: 0 !important; flex: none !important; }
        }
      `}</style>
    </PageContainer>
  )
}