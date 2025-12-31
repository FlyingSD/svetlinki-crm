import { Eye, EyeOff, Shield, GraduationCap, Users, ExternalLink } from 'lucide-react'
import { useViewAs } from '@/hooks/useViewAs'
import { UserRole } from '@/types'
import { useAuth } from '@/hooks/useAuth'
import { isAdmin } from '@/utils/permissions'

const roleIcons = {
  admin: Shield,
  teacher: GraduationCap,
  parent: Users,
}

const roleLabels = {
  admin: 'Администратор',
  teacher: 'Учител',
  parent: 'Родител',
}

const roleColors = {
  admin: 'bg-red-100 text-red-700 border-red-300',
  teacher: 'bg-blue-100 text-blue-700 border-blue-300',
  parent: 'bg-green-100 text-green-700 border-green-300',
}

export default function ViewAsSwitcher() {
  const { userData } = useAuth()
  const { viewAsRole, setViewAsRole, isViewingAs } = useViewAs()

  // Only show for admins
  if (!userData || !isAdmin(userData)) {
    return null
  }

  // Handle role selection - Parent goes directly to parent portal
  const handleRoleClick = (role: UserRole) => {
    if (role === 'parent') {
      // Navigate to parent portal in new tab
      window.open('/parent', '_blank')
    } else if (role === 'admin') {
      setViewAsRole(null)
    } else {
      setViewAsRole(role)
    }
  }

  const roles: UserRole[] = ['admin', 'teacher', 'parent']

  return (
    <div className="relative">
      {/* View As Banner (when active) */}
      {isViewingAs() && viewAsRole && viewAsRole !== 'parent' && (
        <div
          className={`fixed top-0 left-0 right-0 z-50 px-4 py-2 border-b-2 ${roleColors[viewAsRole]}`}
        >
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Eye className="w-5 h-5" />
              <span className="font-semibold">Viewing as: {roleLabels[viewAsRole]}</span>
            </div>
            <button
              onClick={() => setViewAsRole(null)}
              className="flex items-center gap-2 px-3 py-1 bg-white/50 hover:bg-white/80 rounded-lg transition-colors font-medium"
            >
              <EyeOff className="w-4 h-4" />
              Exit {roleLabels[viewAsRole]} View
            </button>
          </div>
        </div>
      )}

      {/* View As Dropdown */}
      <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg border border-gray-200">
        <Eye className="w-5 h-5 text-gray-600" />
        <span className="text-sm font-medium text-gray-700">View As:</span>
        <div className="flex gap-2">
          {roles.map((role) => {
            const Icon = roleIcons[role]
            const isActive = viewAsRole === role || (!viewAsRole && role === 'admin')
            const isParent = role === 'parent'

            return (
              <button
                key={role}
                onClick={() => handleRoleClick(role)}
                className={`
                  flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all
                  ${
                    isActive && !isParent
                      ? `${roleColors[role]} border-2`
                      : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-100'
                  }
                `}
                title={isParent ? 'Отваря родителския портал в нов таб' : undefined}
              >
                <Icon className="w-4 h-4" />
                {roleLabels[role]}
                {isParent && <ExternalLink className="w-3 h-3 opacity-60" />}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
