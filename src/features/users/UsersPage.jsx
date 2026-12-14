import { useSearchParams } from 'react-router-dom'
import UsersActivityTab from '@/features/users/UsersActivityTab.jsx'
import UsersInvitationsTab from '@/features/users/UsersInvitationsTab.jsx'
import UsersListTab from '@/features/users/UsersListTab.jsx'
import UsersSecurityTab from '@/features/users/UsersSecurityTab.jsx'
import TabBar from '@/shared/ui/TabBar.jsx'

const TABS = [
  { key: 'users', label: 'Users' },
  { key: 'security', label: 'Security' },
  { key: 'invitations', label: 'Invitations' },
  { key: 'activity', label: 'Activity Log' },
]

// The design's four tabs. The active tab lives in the URL (?tab=...), so it survives a reload.
export default function UsersPage() {
  const [params, setParams] = useSearchParams()
  const requested = params.get('tab')
  const tab = TABS.some((item) => item.key === requested) ? requested : 'users'

  return (
    <>
      <TabBar tabs={TABS} current={tab} onChange={(key) => setParams(key === 'users' ? {} : { tab: key })} />
      {tab === 'users' && <UsersListTab />}
      {tab === 'security' && <UsersSecurityTab />}
      {tab === 'invitations' && <UsersInvitationsTab />}
      {tab === 'activity' && <UsersActivityTab />}
    </>
  )
}
