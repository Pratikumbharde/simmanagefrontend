import { useState, useEffect } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useSocket } from '../../context/SocketContext'
import { cctvDashboardApi, alertApi, getSnapshotImageUrl } from '../../api/cctv.api'
import { PageContainer, PageHeader, Card, CardHeader, CardBody, StatCard, Grid, Badge, Button, EmptyState } from '../../components/ui'
import { FiCamera, FiServer, FiAlertCircle, FiImage, FiWifi, FiWifiOff, FiRefreshCw, FiCheck, FiEye, FiClock, FiActivity } from 'react-icons/fi'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'

export default function HealthDashboard({ embedded = false }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { on, off } = useSocket()
  const [stats, setStats] = useState({
    cameras: { total: 0, online: 0, offline: 0, error: 0 },
    agents: { total: 0, online: 0, offline: 0 },
    snapshots: { total: 0, today: 0 },
    alerts: { active: 0, total: 0 },
  })
  const [recentSnapshots, setRecentSnapshots] = useState([])
  const [alerts, setAlerts] = useState([])
  const [loading, setLoading] = useState(true)
  const [initialLoad, setInitialLoad] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => { fetchDashboard() }, [])

  useEffect(() => {
    if (!user?.companyId) return
    const handleNewSnapshot = (data) => {
      setStats(prev => ({ ...prev, snapshots: { ...prev.snapshots, today: prev.snapshots.today + 1, total: prev.snapshots.total + 1 } }))
      fetchRecentSnapshots()
    }
    const handleCameraStatus = (data) => {
      setStats(prev => {
        const cameras = { ...prev.cameras }
        if (data.previousStatus === 'online' && data.newStatus === 'offline') { cameras.online = Math.max(0, cameras.online - 1); cameras.offline = (cameras.offline || 0) + 1 }
        else if (data.previousStatus === 'offline' && data.newStatus === 'online') { cameras.online = (cameras.online || 0) + 1; cameras.offline = Math.max(0, cameras.offline - 1) }
        return { ...prev, cameras }
      })
    }
    const handleCameraAlert = (data) => {
      setStats(prev => ({ ...prev, alerts: { ...prev.alerts, active: prev.alerts.active + 1 } }))
      fetchAlerts()
    }
    on('snapshot:new', handleNewSnapshot)
    on('camera:status', handleCameraStatus)
    on('camera:alert', handleCameraAlert)
    return () => { off('snapshot:new', handleNewSnapshot); off('camera:status', handleCameraStatus); off('camera:alert', handleCameraAlert) }
  }, [user, on, off])

  const fetchDashboard = async () => {
    try {
      if (initialLoad) {
        setLoading(true)
      } else {
        setRefreshing(true)
      }
      const [statsRes, snapshotsRes, alertsRes] = await Promise.all([
        cctvDashboardApi.getStats(),
        cctvDashboardApi.getRecentSnapshots({ limit: 6 }),
        alertApi.getAll({ limit: 10, status: 'active' }),
      ])
      setStats(prev => statsRes.data?.data || prev)
      setRecentSnapshots(snapshotsRes.data?.data || [])
      setAlerts(alertsRes.data?.data || [])
    } catch (error) {
      if (initialLoad) {
        toast.error('Failed to load dashboard data')
      } else {
        toast.error('Failed to refresh dashboard data')
      }
    } finally {
      setLoading(false)
      setRefreshing(false)
      setInitialLoad(false)
    }
  }

  const fetchRecentSnapshots = async () => {
    try { const res = await cctvDashboardApi.getRecentSnapshots({ limit: 6 }); setRecentSnapshots(res.data?.data || []) } catch (error) { /* silent */ }
  }

  const fetchAlerts = async () => {
    try { const res = await alertApi.getAll({ limit: 10, status: 'active' }); setAlerts(res.data?.data || []) } catch (error) { /* silent */ }
  }

  const handleAcknowledgeAlert = async (alertId) => {
    try { await alertApi.acknowledge(alertId); toast.success('Alert acknowledged'); fetchAlerts(); fetchDashboard() } catch (error) { toast.error('Failed to acknowledge alert') }
  }

  const handleResolveAlert = async (alertId) => {
    try { await alertApi.resolve(alertId); toast.success('Alert resolved'); fetchAlerts(); fetchDashboard() } catch (error) { toast.error('Failed to resolve alert') }
  }

  const cameraOnlinePct = stats.cameras.total > 0 ? Math.round((stats.cameras.online / stats.cameras.total) * 100) : 0
  const agentOnlinePct = stats.agents.total > 0 ? Math.round((stats.agents.online / stats.agents.total) * 100) : 0

  const content = (
    <>
      {embedded && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
          <Button variant="secondary" onClick={fetchDashboard} disabled={refreshing}>
            <FiRefreshCw className={refreshing ? 'animate-spin' : ''} style={{ marginRight: 6 }} /> {refreshing ? 'Refreshing...' : 'Refresh'}
          </Button>
        </div>
      )}

      {loading ? (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          padding: 80, background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb',
        }}>
          <div className="animate-spin" style={{ width: 36, height: 36, border: '3px solid #e5e7eb', borderTopColor: '#2563eb', borderRadius: '50%' }} />
          <p style={{ color: '#6b7280', marginTop: 12, fontSize: 15 }}>Loading dashboard...</p>
        </div>
      ) : (
        <>
          {/* Stats */}
          <Grid cols={4} gap={12} style={{ marginBottom: 20 }}>
            <StatCard title="Total Cameras" value={stats.cameras.total} icon={FiCamera} iconColor="#2563eb" iconBg="#eff6ff" />
            <StatCard title="Online" value={stats.cameras.online} icon={FiWifi} iconColor="#16a34a" iconBg="#dcfce7" />
            <StatCard title="Active Agents" value={stats.agents.online} icon={FiServer} iconColor="#7c3aed" iconBg="#f5f3ff" />
            <StatCard title="Active Alerts" value={stats.alerts.active} icon={FiAlertCircle} iconColor={stats.alerts.active > 0 ? '#dc2626' : '#6b7280'} iconBg={stats.alerts.active > 0 ? '#fef2f2' : '#f3f4f6'} />
          </Grid>

          {/* Health Rings */}
          <div className="cctv-health-rings" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16, marginBottom: 20 }}>
            {/* Camera Health */}
            <div style={{ background: '#fff', borderRadius: 14, border: '1px solid #e5e7eb', boxShadow: '0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)', padding: 24, overflow: 'hidden', position: 'relative' }}>
              {/* Subtle gradient accent */}
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: 'linear-gradient(90deg, #16a34a, #22c55e)' }} />
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
                <div style={{ width: 32, height: 32, borderRadius: 8, background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <FiCamera style={{ width: 16, height: 16, color: '#16a34a' }} />
                </div>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#111827', letterSpacing: 0.3 }}>Camera Health</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
                <div style={{ position: 'relative' }}>
                  <div style={{
                    width: 88, height: 88, borderRadius: '50%',
                    background: `conic-gradient(#16a34a ${cameraOnlinePct * 3.6}deg, #f3f4f6 ${cameraOnlinePct * 3.6}deg)`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                    boxShadow: '0 0 0 4px #fff, 0 0 0 5px #e5e7eb',
                  }}>
                    <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.06)' }}>
                      <span style={{ fontWeight: 800, fontSize: 14, color: '#111827', lineHeight: 1 }}>{cameraOnlinePct}%</span>
                      <span style={{ fontSize: 8, color: '#6b7280', fontWeight: 700, letterSpacing: 0.8, marginTop: 2 }}>ONLINE</span>
                    </div>
                  </div>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#16a34a', boxShadow: '0 0 0 3px rgba(22,163,74,0.2)' }} />
                      <span style={{ color: '#374151', fontSize: 13, fontWeight: 500 }}>Online</span>
                    </div>
                    <span style={{ fontWeight: 700, fontSize: 15, color: '#111827' }}>{stats.cameras.online}</span>
                  </div>
                  <div style={{ height: 4, background: '#e5e7eb', borderRadius: 2, marginBottom: 12, overflow: 'hidden' }}>
                    <div style={{ height: '100%', background: 'linear-gradient(90deg, #16a34a, #22c55e)', borderRadius: 2, width: `${cameraOnlinePct}%`, transition: 'width 0.5s ease' }} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#dc2626', boxShadow: '0 0 0 3px rgba(220,38,38,0.2)' }} />
                      <span style={{ color: '#374151', fontSize: 13, fontWeight: 500 }}>Offline</span>
                    </div>
                    <span style={{ fontWeight: 700, fontSize: 15, color: '#111827' }}>{stats.cameras.offline}</span>
                  </div>
                  <div style={{ height: 4, background: '#e5e7eb', borderRadius: 2, marginBottom: 12, overflow: 'hidden' }}>
                    <div style={{ height: '100%', background: 'linear-gradient(90deg, #dc2626, #ef4444)', borderRadius: 2, width: `${stats.cameras.total > 0 ? (stats.cameras.offline / stats.cameras.total) * 100 : 0}%`, transition: 'width 0.5s ease' }} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#d97706', boxShadow: '0 0 0 3px rgba(217,119,6,0.2)' }} />
                      <span style={{ color: '#374151', fontSize: 13, fontWeight: 500 }}>Error</span>
                    </div>
                    <span style={{ fontWeight: 700, fontSize: 15, color: '#111827' }}>{stats.cameras.error}</span>
                  </div>
                  <div style={{ height: 4, background: '#e5e7eb', borderRadius: 2, overflow: 'hidden' }}>
                    <div style={{ height: '100%', background: 'linear-gradient(90deg, #d97706, #f59e0b)', borderRadius: 2, width: `${stats.cameras.total > 0 ? (stats.cameras.error / stats.cameras.total) * 100 : 0}%`, transition: 'width 0.5s ease' }} />
                  </div>
                </div>
              </div>
              <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid #f3f4f6', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, color: '#9ca3af', fontWeight: 500 }}>Total Cameras</span>
                <span style={{ fontSize: 16, fontWeight: 800, color: '#111827' }}>{stats.cameras.total}</span>
              </div>
            </div>

            {/* Agent Health */}
            <div style={{ background: '#fff', borderRadius: 14, border: '1px solid #e5e7eb', boxShadow: '0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)', padding: 24, overflow: 'hidden', position: 'relative' }}>
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: 'linear-gradient(90deg, #7c3aed, #a78bfa)' }} />
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
                <div style={{ width: 32, height: 32, borderRadius: 8, background: '#f5f3ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <FiServer style={{ width: 16, height: 16, color: '#7c3aed' }} />
                </div>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#111827', letterSpacing: 0.3 }}>Agent Health</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
                <div style={{ position: 'relative' }}>
                  <div style={{
                    width: 88, height: 88, borderRadius: '50%',
                    background: `conic-gradient(#7c3aed ${agentOnlinePct * 3.6}deg, #f3f4f6 ${agentOnlinePct * 3.6}deg)`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                    boxShadow: '0 0 0 4px #fff, 0 0 0 5px #e5e7eb',
                  }}>
                    <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.06)' }}>
                      <span style={{ fontWeight: 800, fontSize: 14, color: '#111827', lineHeight: 1 }}>{agentOnlinePct}%</span>
                      <span style={{ fontSize: 8, color: '#6b7280', fontWeight: 700, letterSpacing: 0.8, marginTop: 2 }}>ONLINE</span>
                    </div>
                  </div>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#16a34a', boxShadow: '0 0 0 3px rgba(22,163,74,0.2)' }} />
                      <span style={{ color: '#374151', fontSize: 13, fontWeight: 500 }}>Online</span>
                    </div>
                    <span style={{ fontWeight: 700, fontSize: 15, color: '#111827' }}>{stats.agents.online}</span>
                  </div>
                  <div style={{ height: 4, background: '#e5e7eb', borderRadius: 2, marginBottom: 12, overflow: 'hidden' }}>
                    <div style={{ height: '100%', background: 'linear-gradient(90deg, #16a34a, #22c55e)', borderRadius: 2, width: `${agentOnlinePct}%`, transition: 'width 0.5s ease' }} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#dc2626', boxShadow: '0 0 0 3px rgba(220,38,38,0.2)' }} />
                      <span style={{ color: '#374151', fontSize: 13, fontWeight: 500 }}>Offline</span>
                    </div>
                    <span style={{ fontWeight: 700, fontSize: 15, color: '#111827' }}>{stats.agents.offline}</span>
                  </div>
                  <div style={{ height: 4, background: '#e5e7eb', borderRadius: 2, overflow: 'hidden' }}>
                    <div style={{ height: '100%', background: 'linear-gradient(90deg, #dc2626, #ef4444)', borderRadius: 2, width: `${stats.agents.total > 0 ? (stats.agents.offline / stats.agents.total) * 100 : 0}%`, transition: 'width 0.5s ease' }} />
                  </div>
                </div>
              </div>
              <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid #f3f4f6', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, color: '#9ca3af', fontWeight: 500 }}>Total Agents</span>
                <span style={{ fontSize: 16, fontWeight: 800, color: '#111827' }}>{stats.agents.total}</span>
              </div>
            </div>

            {/* Snapshot Stats */}
            <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb', boxShadow: '0 1px 3px rgba(0,0,0,0.04)', padding: 20 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#374151', marginBottom: 16, textTransform: 'uppercase', letterSpacing: 0.5 }}>Snapshot Stats</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 14, background: '#eff6ff', borderRadius: 10, border: '1px solid #dbeafe' }}>
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <FiImage style={{ width: 16, height: 16, color: '#fff' }} />
                  </div>
                  <div>
                    <div style={{ fontSize: 24, fontWeight: 700, color: '#111827', lineHeight: 1 }}>{stats.snapshots.total.toLocaleString()}</div>
                    <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>Total Snapshots</div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 14, background: '#f0fdf4', borderRadius: 10, border: '1px solid #bbf7d0' }}>
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <FiClock style={{ width: 16, height: 16, color: '#fff' }} />
                  </div>
                  <div>
                    <div style={{ fontSize: 24, fontWeight: 700, color: '#111827', lineHeight: 1 }}>{stats.snapshots.today.toLocaleString()}</div>
                    <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>Snapshots Today</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Snapshots & Alerts */}
          <div className="cctv-health-bottom" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            {/* Recent Snapshots */}
            <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb', boxShadow: '0 1px 3px rgba(0,0,0,0.04)', overflow: 'hidden' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 20px', borderBottom: '1px solid #f3f4f6' }}>
                <span style={{ fontSize: 14, fontWeight: 600, color: '#374151', textTransform: 'uppercase', letterSpacing: 0.5 }}>Recent Snapshots</span>
                <Button variant="secondary" size="sm" onClick={() => navigate('/app/cctv')} style={{ fontSize: 12 }}>View All</Button>
              </div>
              <div style={{ padding: 16 }}>
                {recentSnapshots.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 30 }}>
                    <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#f3f4f6', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
                      <FiImage style={{ width: 18, height: 18, color: '#9ca3af' }} />
                    </div>
                    <p style={{ color: '#6b7280', fontSize: 14 }}>No recent snapshots</p>
                  </div>
                ) : (
                  <div className="cctv-snapshot-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    {recentSnapshots.map(snapshot => (
                      <div key={snapshot._id} style={{ position: 'relative', borderRadius: 8, overflow: 'hidden', cursor: 'pointer', aspectRatio: '16/9' }}
                        onClick={() => navigate(`/app/cameras/${snapshot.cameraId}/snapshots`)}
                      >
                        <img src={getSnapshotImageUrl(snapshot)} alt="Snapshot" style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />
                        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'linear-gradient(transparent, rgba(0,0,0,0.7))', padding: '4px 6px', color: '#fff', fontSize: 10 }}>
                          <div style={{ fontWeight: 500 }}>{snapshot.cameraId?.name || 'Unknown'}</div>
                          <div>{new Date(snapshot.capturedAt).toLocaleTimeString()}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Active Alerts */}
            <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb', boxShadow: '0 1px 3px rgba(0,0,0,0.04)', overflow: 'hidden' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 20px', borderBottom: '1px solid #f3f4f6' }}>
                <span style={{ fontSize: 14, fontWeight: 600, color: '#374151', textTransform: 'uppercase', letterSpacing: 0.5 }}>Active Alerts</span>
                <Badge variant={alerts.length > 0 ? 'danger' : 'success'}>{alerts.length} active</Badge>
              </div>
              <div style={{ padding: 16 }}>
                {alerts.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 30 }}>
                    <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
                      <FiCheck style={{ width: 18, height: 18, color: '#16a34a' }} />
                    </div>
                    <p style={{ color: '#111827', fontWeight: 500, fontSize: 15, marginBottom: 2 }}>All clear</p>
                    <p style={{ color: '#6b7280', fontSize: 14 }}>No active alerts</p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {alerts.slice(0, 8).map(alert => {
                      const isCritical = alert.alertType?.includes('offline') || alert.alertType?.includes('error')
                      return (
                        <div key={alert._id} style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                          padding: '10px 12px', borderRadius: 8,
                          background: isCritical ? '#fef2f2' : '#fffbeb',
                          border: `1px solid ${isCritical ? '#fecaca' : '#fde68a'}`,
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
                            <FiAlertCircle style={{ width: 14, height: 14, flexShrink: 0, color: isCritical ? '#dc2626' : '#d97706' }} />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 500, fontSize: 13, color: '#111827', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {alert.alertType?.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                              </div>
                              <div style={{ fontSize: 11, color: '#9ca3af' }}>{new Date(alert.createdAt).toLocaleString()}</div>
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 4, flexShrink: 0, marginLeft: 8 }}>
                            {alert.status === 'active' && <Button size="sm" onClick={() => handleAcknowledgeAlert(alert._id)} style={{ fontSize: 12, padding: '4px 8px' }}>Ack</Button>}
                            {(alert.status === 'active' || alert.status === 'acknowledged') && <Button size="sm" variant="secondary" onClick={() => handleResolveAlert(alert._id)} style={{ fontSize: 12, padding: '4px 8px' }}>Resolve</Button>}
                          </div>
                        </div>
                      )
                    })}
                    {alerts.length > 8 && (
                      <div style={{ textAlign: 'center', padding: '6px 0' }}>
                        <span style={{ color: '#2563eb', fontSize: 13, cursor: 'pointer', fontWeight: 500 }}>+{alerts.length - 8} more alerts</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </>
  )

  if (embedded) return (
    <>
      {content}
      <style>{`
        @media (max-width: 640px) {
          .cctv-health-rings { grid-template-columns: 1fr !important; }
          .cctv-health-bottom { grid-template-columns: 1fr !important; }
          .cctv-snapshot-grid { grid-template-columns: repeat(2, 1fr) !important; }
        }
        @media (min-width: 641px) and (max-width: 900px) {
          .cctv-health-rings { grid-template-columns: 1fr 1fr !important; }
          .cctv-snapshot-grid { grid-template-columns: repeat(2, 1fr) !important; }
        }
      `}</style>
    </>
  )

  return (
    <PageContainer>
      <PageHeader
        title="CCTV Health Dashboard"
        description="Monitor your CCTV system health and performance"
        action={<Button variant="secondary" onClick={fetchDashboard} disabled={refreshing}><FiRefreshCw className={refreshing ? 'animate-spin' : ''} style={{ marginRight: 6 }} /> {refreshing ? 'Refreshing...' : 'Refresh'}</Button>}
      />
      {content}
      <style>{`
        @media (max-width: 640px) {
          .cctv-health-rings { grid-template-columns: 1fr !important; }
          .cctv-health-bottom { grid-template-columns: 1fr !important; }
          .cctv-snapshot-grid { grid-template-columns: repeat(2, 1fr) !important; }
        }
        @media (min-width: 641px) and (max-width: 900px) {
          .cctv-health-rings { grid-template-columns: 1fr 1fr !important; }
          .cctv-snapshot-grid { grid-template-columns: repeat(2, 1fr) !important; }
        }
      `}</style>
    </PageContainer>
  )
}