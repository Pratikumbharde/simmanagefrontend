import { useState } from 'react'
import { PageContainer, PageHeader } from '../../components/ui'
import { FiCamera, FiImage, FiServer, FiActivity, FiMonitor, FiDownload } from 'react-icons/fi'
import Cameras from './Cameras'
import Snapshots from './Snapshots'
import Agents from './Agents'
import HealthDashboard from './HealthDashboard'
import DownloadAgent from './DownloadAgent'

const tabs = [
  { id: 'agents', label: 'Agents', fullLabel: 'Camera Agents', icon: FiServer },
  { id: 'cameras', label: 'Cameras', fullLabel: 'Cameras', icon: FiCamera },
  { id: 'snapshots', label: 'Snapshots', fullLabel: 'Snapshots', icon: FiImage },
  { id: 'health', label: 'Health', fullLabel: 'Health Dashboard', icon: FiActivity },
  { id: 'download', label: 'Download', fullLabel: 'Download Agent', icon: FiDownload },
]

export default function CctvPage() {
  const [activeTab, setActiveTab] = useState('agents')

  const renderContent = () => {
    switch (activeTab) {
      case 'cameras':
        return <Cameras embedded />
      case 'snapshots':
        return <Snapshots embedded />
      case 'agents':
        return <Agents embedded />
      case 'health':
        return <HealthDashboard embedded />
      case 'download':
        return <DownloadAgent embedded />
      default:
        return <Agents embedded />
    }
  }

  return (
    <PageContainer>
      <PageHeader
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <FiMonitor style={{ width: 24, height: 24, color: '#2563eb' }} />
            <span className="cctv-title">CCTV Monitoring</span>
          </div>
        }
        description="Manage cameras, view snapshots, monitor agents, and track system health"
      />

      {/* Tab Navigation */}
      <div className="cctv-tabs">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              className={`cctv-tab ${isActive ? 'cctv-tab-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              title={tab.fullLabel}
            >
              <Icon style={{ width: 16, height: 16, flexShrink: 0 }} />
              <span className="cctv-tab-label">{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* Tab Content */}
      <div className="cctv-page-content">
        {renderContent()}
      </div>

      <style>{`
        .cctv-page-content {
          max-width: 100%;
          overflow-x: hidden;
        }
        .cctv-tabs {
          display: flex;
          gap: 4px;
          padding: 4px;
          background: #f9fafb;
          border-radius: 12px;
          margin-bottom: 24px;
          border: 1px solid #e5e7eb;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }
        .cctv-tab {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 10px 18px;
          border-radius: 10px;
          border: none;
          cursor: pointer;
          font-weight: 500;
          font-size: 14px;
          color: #6b7280;
          background: transparent;
          box-shadow: none;
          transition: all 0.2s ease;
          flex: 1;
          justify-content: center;
          white-space: nowrap;
          font-family: inherit;
        }
        .cctv-tab-active {
          font-weight: 600;
          color: #2563eb;
          background: #fff;
          box-shadow: 0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.06);
        }
        @media (max-width: 640px) {
          .cctv-tabs {
            gap: 2px;
            padding: 3px;
          }
          .cctv-tab {
            padding: 8px 10px;
            font-size: 12px;
            gap: 5px;
            min-width: 0;
            flex: none;
            flex-shrink: 0;
          }
          .cctv-tab-label {
            display: none;
          }
          .cctv-tab-active {
            flex: 0 0 auto;
          }
          .cctv-title {
            font-size: 18px;
          }
        }
        @media (min-width: 641px) and (max-width: 768px) {
          .cctv-tab {
            padding: 8px 14px;
            font-size: 13px;
            gap: 6px;
          }
          .cctv-tab-label {
            display: inline;
          }
        }
      `}</style>
    </PageContainer>
  )
}