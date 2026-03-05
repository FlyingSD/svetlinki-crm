// Barrel re-export — backward compatible with all 37 consumer files
// Queries (7 hooks)
export {
  useStudents,
  useStudent,
  useStudentsByParent,
  useStudentsByGroup,
  useActiveStudentsCount,
  useSearchStudents,
  useDeletedStudents,
} from './useStudentQueries'

// Mutations (5 hooks)
export {
  useAddStudent,
  useUpdateStudent,
  useDeleteStudent,
  useBulkAddStudents,
  useRestoreStudent,
} from './useStudentMutations'
