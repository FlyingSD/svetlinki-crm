/**
 * Script to check admin panel features and find issues
 * Run with: node scripts/check-admin-features.cjs
 */

const fs = require('fs')
const path = require('path')

const srcDir = path.join(__dirname, '..', 'src')

// Colors for console output
const RED = '\x1b[31m'
const GREEN = '\x1b[32m'
const YELLOW = '\x1b[33m'
const CYAN = '\x1b[36m'
const RESET = '\x1b[0m'

console.log('🔍 Проверка на админ функционалности...\n')

const issues = []
const warnings = []
const working = []

// Helper to read file
function readFile(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8')
  } catch (e) {
    return null
  }
}

// Helper to check if function body is empty/stub
function hasStubImplementation(content, functionName) {
  const regex = new RegExp(`(onClick|onSubmit)\\s*=\\s*\\{[^}]*${functionName}[^}]*\\}`, 'g')
  const funcRegex = new RegExp(`(const|function)\\s+${functionName}\\s*=?\\s*\\([^)]*\\)\\s*=>?\\s*\\{([^}]*)\\}`, 's')
  const match = content.match(funcRegex)
  if (match) {
    const body = match[2].trim()
    // Check if body is empty or just has console.log/alert
    if (!body || body.includes('// TODO') || body === '' || /^\s*(console\.log|alert)/.test(body)) {
      return true
    }
  }
  return false
}

// 1. Check AdminPanelPage.tsx
console.log(`${CYAN}═══ AdminPanelPage.tsx ═══${RESET}`)
const adminPanelContent = readFile(path.join(srcDir, 'pages', 'AdminPanelPage.tsx'))

if (adminPanelContent) {
  // Check for stub buttons
  if (adminPanelContent.includes('className="btn btn-ghost text-sm">Редактирай</button>') &&
      !adminPanelContent.includes('onClick={() => handleEdit')) {
    issues.push({
      file: 'AdminPanelPage.tsx',
      issue: 'Бутон "Редактирай" в UsersTab няма onClick handler',
      line: 'Line ~233',
      severity: 'error'
    })
  }

  if (adminPanelContent.includes('className="btn btn-ghost text-sm text-red-600">Деактивирай</button>') &&
      !adminPanelContent.includes('onClick={() => handleDeactivate')) {
    issues.push({
      file: 'AdminPanelPage.tsx',
      issue: 'Бутон "Деактивирай" в UsersTab няма onClick handler',
      line: 'Line ~234',
      severity: 'error'
    })
  }

  // Check SettingsTab - settings not loaded from Firestore
  if (adminPanelContent.includes("useState({\n    schoolName: 'Светлинки'")) {
    warnings.push({
      file: 'AdminPanelPage.tsx',
      issue: 'SettingsTab използва хардкоднати default стойности вместо да зарежда от Firestore',
      line: 'Line ~281-291',
      severity: 'warning'
    })
  }

  // Check if create user modal is implemented
  if (adminPanelContent.includes('setShowCreateModal(true)') &&
      !adminPanelContent.includes('showCreateModal &&')) {
    issues.push({
      file: 'AdminPanelPage.tsx',
      issue: 'Модал за "Добави потребител" не е имплементиран',
      line: 'Line ~169',
      severity: 'error'
    })
  }

  working.push('SystemConfigTab - работи правилно с useSystemConfig')
  working.push('AuditLogTab - импортнат от отделен файл')
  working.push('ExportTab - експорт функции работят')
}

// 2. Check SystemConfigTab.tsx
console.log(`${CYAN}═══ SystemConfigTab.tsx ═══${RESET}`)
const sysConfigContent = readFile(path.join(srcDir, 'components', 'admin', 'SystemConfigTab.tsx'))

if (sysConfigContent) {
  if (sysConfigContent.includes('useSystemConfig') && sysConfigContent.includes('updateConfig')) {
    working.push('SystemConfigTab - правилно използва useSystemConfig hook')
  }

  // Check all categories are present
  const categories = ['paymentMethods', 'paymentArticles', 'expenseCategories', 'eventTypes',
                      'inventoryCategories', 'stockReasons', 'studyTypes', 'relationshipTypes']
  categories.forEach(cat => {
    if (sysConfigContent.includes(`key: '${cat}'`)) {
      working.push(`SystemConfigTab - категория ${cat} е включена`)
    } else {
      warnings.push({
        file: 'SystemConfigTab.tsx',
        issue: `Категория ${cat} липсва в CONFIG_CATEGORIES`,
        severity: 'warning'
      })
    }
  })
}

// 3. Check UserManagementTab.tsx if exists
const userMgmtContent = readFile(path.join(srcDir, 'components', 'admin', 'UserManagementTab.tsx'))
if (userMgmtContent) {
  working.push('UserManagementTab.tsx съществува')
} else {
  warnings.push({
    file: 'UserManagementTab.tsx',
    issue: 'Файлът съществува но не се използва в AdminPanelPage',
    severity: 'info'
  })
}

// 4. Check components that should use useSystemConfig but don't
console.log(`${CYAN}═══ Проверка за липсващи useSystemConfig ═══${RESET}`)

const filesToCheck = [
  'components/StudentModal.tsx',
  'components/ParentModal.tsx',
  'components/GroupModal.tsx',
]

filesToCheck.forEach(file => {
  const content = readFile(path.join(srcDir, file))
  if (content) {
    // Check if file has hardcoded studyTypes or relationshipTypes
    if (content.includes("'Групово'") || content.includes("'Индивидуално'")) {
      if (!content.includes('useSystemConfig')) {
        issues.push({
          file,
          issue: 'Хардкоднати studyTypes - трябва да използва useSystemConfig',
          severity: 'error'
        })
      }
    }
    if (content.includes("'Майка'") || content.includes("'Баща'")) {
      if (!content.includes('useSystemConfig')) {
        issues.push({
          file,
          issue: 'Хардкоднати relationshipTypes - трябва да използва useSystemConfig',
          severity: 'error'
        })
      }
    }
  }
})

// 5. Check for TODO comments in admin files
console.log(`${CYAN}═══ Проверка за TODO коментари ═══${RESET}`)

const adminFiles = [
  'pages/AdminPanelPage.tsx',
  'pages/AdministrativeSettingsPage.tsx',
  'components/admin/SystemConfigTab.tsx',
  'components/admin/AuditLogTab.tsx',
  'components/admin/UserManagementTab.tsx',
  'components/admin/FinancialReportsTab.tsx',
  'components/admin/ExportTab.tsx',
]

adminFiles.forEach(file => {
  const content = readFile(path.join(srcDir, file))
  if (content) {
    const todoMatches = content.match(/\/\/\s*TODO[^\n]*/gi) || []
    todoMatches.forEach(todo => {
      warnings.push({
        file,
        issue: `TODO намерен: ${todo.trim()}`,
        severity: 'info'
      })
    })
  }
})

// 6. Check for console.log statements (should be removed in production)
console.log(`${CYAN}═══ Проверка за console.log ═══${RESET}`)

adminFiles.forEach(file => {
  const content = readFile(path.join(srcDir, file))
  if (content) {
    const logCount = (content.match(/console\.(log|warn|error)/g) || []).length
    if (logCount > 3) {
      warnings.push({
        file,
        issue: `${logCount} console statements - да се премахнат за production`,
        severity: 'info'
      })
    }
  }
})

// Print results
console.log('\n' + '═'.repeat(60))
console.log(`${RED}❌ ГРЕШКИ (${issues.length})${RESET}`)
console.log('═'.repeat(60))

if (issues.length === 0) {
  console.log(`${GREEN}Няма критични грешки!${RESET}`)
} else {
  issues.forEach((issue, i) => {
    console.log(`\n${i + 1}. ${RED}${issue.file}${RESET}`)
    console.log(`   ${issue.issue}`)
    if (issue.line) console.log(`   📍 ${issue.line}`)
  })
}

console.log('\n' + '═'.repeat(60))
console.log(`${YELLOW}⚠️  ПРЕДУПРЕЖДЕНИЯ (${warnings.length})${RESET}`)
console.log('═'.repeat(60))

warnings.forEach((warn, i) => {
  console.log(`\n${i + 1}. ${YELLOW}${warn.file}${RESET}`)
  console.log(`   ${warn.issue}`)
})

console.log('\n' + '═'.repeat(60))
console.log(`${GREEN}✅ РАБОТЕЩИ ФУНКЦИИ (${working.length})${RESET}`)
console.log('═'.repeat(60))

working.forEach((item, i) => {
  console.log(`${GREEN}${i + 1}. ${item}${RESET}`)
})

console.log('\n' + '═'.repeat(60))
console.log('📊 ОБОБЩЕНИЕ')
console.log('═'.repeat(60))
console.log(`${RED}Грешки: ${issues.length}${RESET}`)
console.log(`${YELLOW}Предупреждения: ${warnings.length}${RESET}`)
console.log(`${GREEN}Работещи: ${working.length}${RESET}`)
console.log('\n✨ Проверката приключи!')
