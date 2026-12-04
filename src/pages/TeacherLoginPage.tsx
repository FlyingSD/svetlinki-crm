/**
 * Teacher Login Page
 * Login page for teachers with email/password only
 * Teachers cannot self-register - only Admin creates teacher accounts
 */

import { GraduationCap } from 'lucide-react'
import LoginPage from '@/components/LoginPage'

export default function TeacherLoginPage() {
  return (
    <LoginPage
      color="blue"
      title="Вход за Учител"
      subtitle="Влезте в профила си за достъп до вашите групи и ученици"
      icon={GraduationCap}
      storagePrefix="teacher"
      redirectTo="/dashboard"
      forgotPasswordRole="teacher"
      footerText="Светлинки CRM &bull; Учителски Портал"
      emailPlaceholder="teacher@school.com"
      autoFocusEmail
      extraContent={
        <div className="mt-8 p-5 bg-blue-500/10 rounded-2xl border border-blue-500/20">
          <p className="text-sm text-blue-300 leading-relaxed">
            <strong>Забележка:</strong> Учителските профили се създават от администратор. Ако нямате
            профил, моля свържете се с администратора.
          </p>
        </div>
      }
    />
  )
}
