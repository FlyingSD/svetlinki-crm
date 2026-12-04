import { useNavigate } from 'react-router-dom'
import { Search, Users, UserCheck, UsersRound } from 'lucide-react'
import type { Student, Parent, Group } from '@/types'

interface LayoutSearchOverlayProps {
  searchOpen: boolean
  setSearchOpen: (open: boolean) => void
  searchQuery: string
  setSearchQuery: (q: string) => void
  searchResults: {
    students: Student[]
    parents: Parent[]
    groups: Group[]
  }
  onStudentSelect: (student: Student) => void
}

export function LayoutSearchOverlay({
  searchOpen,
  setSearchOpen,
  searchQuery,
  setSearchQuery,
  searchResults,
  onStudentSelect,
}: LayoutSearchOverlayProps) {
  const navigate = useNavigate()

  if (!searchOpen) {
    return null
  }

  const handleClose = () => {
    setSearchOpen(false)
    setSearchQuery('')
  }

  return (
    <>
      <div
        className="lg:hidden fixed inset-0 bg-black/50 z-50 backdrop-blur-sm animate-fade-in"
        role="presentation"
        onClick={handleClose}
      />
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-white safe-area-inset-top animate-slide-down">
        <div className="p-4">
          <div className="flex items-center gap-3">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Търси ученици, плащания, събития..."
                autoFocus
                className="w-full pl-10 pr-4 py-3 bg-gray-100 rounded-xl text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <button onClick={handleClose} className="px-4 py-3 text-gray-600 font-medium">
              Откажи
            </button>
          </div>
          {/* Search Results */}
          {searchQuery.length >= 2 ? (
            <div className="mt-4 max-h-[60vh] overflow-y-auto">
              {/* Students */}
              {searchResults.students.length > 0 && (
                <div className="mb-4">
                  <p className="text-xs font-medium text-gray-400 uppercase mb-2 flex items-center gap-2">
                    <Users className="w-3 h-3" /> Ученици
                  </p>
                  <div className="space-y-1">
                    {searchResults.students.map((student) => (
                      <button
                        key={student.id}
                        onClick={() => {
                          onStudentSelect(student)
                          handleClose()
                        }}
                        className="w-full text-left p-3 bg-gray-50 hover:bg-indigo-50 rounded-xl transition-colors"
                      >
                        <p className="font-medium text-gray-900">{student.name}</p>
                        <p className="text-sm text-gray-500">
                          {student.group || 'Без група'} • {student.studyType}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Parents */}
              {searchResults.parents.length > 0 && (
                <div className="mb-4">
                  <p className="text-xs font-medium text-gray-400 uppercase mb-2 flex items-center gap-2">
                    <UserCheck className="w-3 h-3" /> Родители
                  </p>
                  <div className="space-y-1">
                    {searchResults.parents.map((parent) => (
                      <button
                        key={parent.id}
                        onClick={() => {
                          handleClose()
                          navigate('/parents', { state: { highlightParentId: parent.id } })
                        }}
                        className="w-full text-left p-3 bg-gray-50 hover:bg-emerald-50 rounded-xl transition-colors"
                      >
                        <p className="font-medium text-gray-900">{parent.name || parent.email}</p>
                        <p className="text-sm text-gray-500">
                          {parent.email} {parent.phone && `• ${parent.phone}`}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Groups */}
              {searchResults.groups.length > 0 && (
                <div className="mb-4">
                  <p className="text-xs font-medium text-gray-400 uppercase mb-2 flex items-center gap-2">
                    <UsersRound className="w-3 h-3" /> Групи
                  </p>
                  <div className="space-y-1">
                    {searchResults.groups.map((group) => (
                      <button
                        key={group.id}
                        onClick={() => {
                          handleClose()
                          navigate('/groups', { state: { highlightGroupId: group.id } })
                        }}
                        className="w-full text-left p-3 bg-gray-50 hover:bg-cyan-50 rounded-xl transition-colors"
                      >
                        <p className="font-medium text-gray-900">{group.name}</p>
                        <p className="text-sm text-gray-500">{group.teacherName || 'Без учител'}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* No results */}
              {searchResults.students.length === 0 &&
                searchResults.parents.length === 0 &&
                searchResults.groups.length === 0 && (
                  <div className="text-center py-8 text-gray-500">
                    <Search className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p>Няма резултати за &quot;{searchQuery}&quot;</p>
                  </div>
                )}
            </div>
          ) : (
            <div className="mt-4">
              <p className="text-xs font-medium text-gray-400 uppercase mb-2">Бързо търсене</p>
              <div className="flex flex-wrap gap-2">
                {['Ученици', 'Плащания', 'Групи', 'Домашни'].map((term) => (
                  <button
                    key={term}
                    onClick={() => {
                      setSearchOpen(false)
                      navigate(
                        `/${term === 'Ученици' ? 'students' : term === 'Плащания' ? 'payments' : term === 'Групи' ? 'groups' : 'homework'}`
                      )
                    }}
                    className="px-3 py-1.5 bg-gray-100 rounded-full text-sm text-gray-600 hover:bg-gray-200"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
