import { useState, useEffect } from 'react'
import { PageContainer, PageHeader, Card, CardBody, Button } from '../../components/ui'
import { FiDownload, FiMonitor, FiHardDrive, FiCheckCircle, FiAlertCircle } from 'react-icons/fi'
import toast from 'react-hot-toast'

export default function DownloadAgent({ embedded = false }) {
  const [agentInfo, setAgentInfo] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchAgentDownload()
  }, [])

  const fetchAgentDownload = async () => {
    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
      const res = await fetch(`${apiUrl}/cctv/agent/download`)
      const data = await res.json()
      setAgentInfo(data.data)
    } catch (error) {
      toast.error('Failed to fetch agent download info')
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = () => {
    if (!agentInfo?.downloadUrl) {
      toast.error('Agent installer is not available. Please contact support.')
      return
    }
    window.open(agentInfo.downloadUrl, '_blank')
  }

  const formatFileSize = (bytes) => {
    if (!bytes) return null
    const mb = (bytes / (1024 * 1024)).toFixed(1)
    return `${mb} MB`
  }

  const content = (
    <>
      {/* Main Download Card */}
      <Card style={{ maxWidth: 600, margin: '0 auto' }}>
        <CardBody style={{ padding: 32 }}>
          {/* Icon */}
          <div style={{
            width: 64, height: 64, borderRadius: 16,
            background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 24px',
            boxShadow: '0 8px 24px rgba(37, 99, 235, 0.25)',
          }}>
            <FiMonitor style={{ width: 28, height: 28, color: '#fff' }} />
          </div>

          {/* Title */}
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, color: '#111827', margin: 0, marginBottom: 4 }}>
              CCTV Agent
            </h2>
            <p style={{ fontSize: 14, color: '#6b7280', margin: 0 }}>
              Desktop application for connecting IP cameras to your dashboard
            </p>
          </div>

          {/* Info Grid */}
          <div className="cctv-download-grid" style={{
            display: 'grid', gridTemplateColumns: '1fr 1fr',
            gap: 12, marginBottom: 24,
          }}>
            <div style={{
              padding: '12px 16px', background: '#f9fafb',
              borderRadius: 10, border: '1px solid #f3f4f6',
            }}>
              <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>
                Version
              </div>
              <div style={{ fontSize: 15, fontWeight: 600, color: '#111827' }}>
                {agentInfo?.version || '1.0.0'}
              </div>
            </div>
            <div style={{
              padding: '12px 16px', background: '#f9fafb',
              borderRadius: 10, border: '1px solid #f3f4f6',
            }}>
              <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>
                Platform
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <FiHardDrive style={{ width: 14, height: 14, color: '#6b7280' }} />
                <span style={{ fontSize: 15, fontWeight: 600, color: '#111827' }}>Windows x64</span>
              </div>
            </div>
            {agentInfo?.size && (
              <div style={{
                padding: '12px 16px', background: '#f9fafb',
                borderRadius: 10, border: '1px solid #f3f4f6',
              }}>
                <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>
                  File Size
                </div>
                <div style={{ fontSize: 15, fontWeight: 600, color: '#111827' }}>
                  {formatFileSize(agentInfo.size)}
                </div>
              </div>
            )}
            <div style={{
              padding: '12px 16px', background: agentInfo?.downloadUrl ? '#f0fdf4' : '#fef2f2',
              borderRadius: 10, border: `1px solid ${agentInfo?.downloadUrl ? '#bbf7d0' : '#fecaca'}`,
            }}>
              <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>
                Status
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {agentInfo?.downloadUrl ? (
                  <>
                    <FiCheckCircle style={{ width: 14, height: 14, color: '#16a34a' }} />
                    <span style={{ fontSize: 15, fontWeight: 600, color: '#16a34a' }}>Available</span>
                  </>
                ) : (
                  <>
                    <FiAlertCircle style={{ width: 14, height: 14, color: '#dc2626' }} />
                    <span style={{ fontSize: 15, fontWeight: 600, color: '#dc2626' }}>Unavailable</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Download Button */}
          <Button
            onClick={handleDownload}
            disabled={!agentInfo?.downloadUrl || loading}
            style={{ width: '100%', justifyContent: 'center', padding: '12px 0', fontSize: 15 }}
          >
            <FiDownload style={{ marginRight: 8, width: 18, height: 18 }} />
            {loading ? 'Checking...' : agentInfo?.downloadUrl ? 'Download Agent' : 'Not Available'}
          </Button>

          {/* Instructions */}
          <div style={{
            marginTop: 24, padding: 16,
            background: '#eff6ff', borderRadius: 10,
            border: '1px solid #dbeafe',
          }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#1e40af', marginBottom: 8 }}>
              Installation Steps
            </div>
            <ol style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: '#374151', lineHeight: 1.8 }}>
              <li>Download and run the installer</li>
              <li>Launch CCTV Agent from your desktop</li>
              <li>Generate an activation code from the Camera Agents tab</li>
              <li>Enter the activation code in the agent</li>
              <li>Your cameras will begin connecting automatically</li>
            </ol>
          </div>
        </CardBody>
      </Card>
    </>
  )

  if (embedded) return (
    <>
      {content}
      <style>{`
        @media (max-width: 480px) {
          .cctv-download-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </>
  )

  return (
    <PageContainer>
      <PageHeader
        title="Download CCTV Agent"
        description="Download and install the CCTV Agent on the machine that will connect to your cameras"
      />
      {content}
      <style>{`
        @media (max-width: 480px) {
          .cctv-download-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </PageContainer>
  )
}