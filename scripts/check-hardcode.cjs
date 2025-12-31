#!/usr/bin/env node
/**
 * Hardcode Detection Script
 * Scans the codebase for hardcoded values that should be in config/constants
 *
 * Usage: node scripts/check-hardcode.js
 */

const fs = require('fs')
const path = require('path')

// Configuration
const SRC_DIR = path.join(__dirname, '..', 'src')
const EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx']

// Patterns to detect (with descriptions)
const PATTERNS = {
  // URLs and API endpoints
  hardcodedUrls: {
    pattern: /['"`](https?:\/\/(?!firebasestorage\.googleapis\.com)[^'"`\s]+)['"`]/g,
    description: 'Hardcoded URLs (excluding Firebase Storage)',
    severity: 'warning',
    exclude: ['localhost', '127.0.0.1', 'example.com', 'placeholder']
  },

  // Firebase config (should be in env)
  firebaseConfig: {
    pattern: /apiKey:\s*['"`][A-Za-z0-9_-]+['"`]/g,
    description: 'Firebase API keys (should be in .env)',
    severity: 'error'
  },

  // Hardcoded colors (hex)
  hexColors: {
    pattern: /#[0-9A-Fa-f]{6}\b|#[0-9A-Fa-f]{3}\b/g,
    description: 'Hardcoded hex colors',
    severity: 'info',
    // Exclude common colors that are intentional
    exclude: ['#000', '#fff', '#FFF', '#000000', '#ffffff', '#FFFFFF']
  },

  // Hardcoded RGB/RGBA
  rgbColors: {
    pattern: /rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+/g,
    description: 'Hardcoded RGB/RGBA colors',
    severity: 'info'
  },

  // Magic numbers (standalone numbers > 10 that aren't common)
  magicNumbers: {
    pattern: /(?<![.\d])\b([2-9]\d{2,}|1\d{3,})\b(?!\s*[ms])/g,
    description: 'Magic numbers (large numbers without context)',
    severity: 'info',
    exclude: ['1000', '2000', '3000', '5000', '10000', '60000', '86400', '3600']
  },

  // Hardcoded email addresses
  emails: {
    pattern: /['"`][a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}['"`]/g,
    description: 'Hardcoded email addresses',
    severity: 'warning',
    exclude: ['example.com', 'test.com', 'placeholder']
  },

  // Hardcoded phone numbers
  phoneNumbers: {
    pattern: /['"`]\+?\d{10,}['"`]|['"`]0\d{9}['"`]/g,
    description: 'Hardcoded phone numbers',
    severity: 'warning'
  },

  // Bulgarian text in code (should be in i18n/constants)
  bulgarianText: {
    pattern: /['"`][^'"`]*[а-яА-Я]{3,}[^'"`]*['"`]/g,
    description: 'Bulgarian text (consider i18n)',
    severity: 'info',
    // Only flag if it's a substantial string
    minLength: 10
  },

  // Hardcoded dates
  hardcodedDates: {
    pattern: /['"`]\d{4}-\d{2}-\d{2}['"`]|['"`]\d{2}\/\d{2}\/\d{4}['"`]/g,
    description: 'Hardcoded dates',
    severity: 'warning'
  },

  // Timeout/interval values (should be constants)
  timeoutValues: {
    pattern: /setTimeout\([^,]+,\s*(\d{4,})\)|setInterval\([^,]+,\s*(\d{4,})\)/g,
    description: 'Hardcoded timeout/interval values',
    severity: 'info'
  },

  // Z-index values (should be in constants)
  zIndex: {
    pattern: /z-index:\s*(\d+)|zIndex:\s*(\d+)|z-\[(\d+)\]/g,
    description: 'Hardcoded z-index values',
    severity: 'info'
  },

  // Pixel values in inline styles
  inlinePixels: {
    pattern: /style=\{[^}]*\b\d+px\b/g,
    description: 'Inline pixel values',
    severity: 'info'
  },

  // Console.log statements (should be removed in production)
  consoleLogs: {
    pattern: /console\.(log|warn|error|info|debug)\(/g,
    description: 'Console statements (remove in production)',
    severity: 'info'
  },

  // TODO/FIXME comments
  todoComments: {
    pattern: /\/\/\s*(TODO|FIXME|HACK|XXX|BUG):/gi,
    description: 'TODO/FIXME comments',
    severity: 'info'
  }
}

// Files/folders to skip
const SKIP_PATTERNS = [
  'node_modules',
  '.git',
  'dist',
  'build',
  '.d.ts',
  'check-hardcode.js',
  'vite.config',
  'tailwind.config',
  'postcss.config',
  '.test.',
  '.spec.',
  '__tests__',
  '__mocks__'
]

// Results storage
const results = {
  totalFiles: 0,
  scannedFiles: 0,
  findings: {},
  summary: {}
}

// Initialize findings
Object.keys(PATTERNS).forEach(key => {
  results.findings[key] = []
  results.summary[key] = 0
})

/**
 * Check if file should be skipped
 */
function shouldSkip(filePath) {
  return SKIP_PATTERNS.some(pattern => filePath.includes(pattern))
}

/**
 * Get all files recursively
 */
function getAllFiles(dir, files = []) {
  const items = fs.readdirSync(dir)

  for (const item of items) {
    const fullPath = path.join(dir, item)

    if (shouldSkip(fullPath)) continue

    const stat = fs.statSync(fullPath)

    if (stat.isDirectory()) {
      getAllFiles(fullPath, files)
    } else if (EXTENSIONS.includes(path.extname(fullPath))) {
      files.push(fullPath)
    }
  }

  return files
}

/**
 * Scan a file for patterns
 */
function scanFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf8')
  const lines = content.split('\n')
  const relativePath = path.relative(path.join(__dirname, '..'), filePath)

  for (const [patternName, config] of Object.entries(PATTERNS)) {
    const regex = new RegExp(config.pattern.source, config.pattern.flags)
    let match

    while ((match = regex.exec(content)) !== null) {
      const matchText = match[0]

      // Check exclusions
      if (config.exclude && config.exclude.some(ex => matchText.toLowerCase().includes(ex.toLowerCase()))) {
        continue
      }

      // Check minimum length for Bulgarian text
      if (config.minLength && matchText.length < config.minLength) {
        continue
      }

      // Find line number
      const beforeMatch = content.substring(0, match.index)
      const lineNumber = beforeMatch.split('\n').length
      const lineContent = lines[lineNumber - 1]?.trim() || ''

      // Skip if in comment
      if (lineContent.startsWith('//') || lineContent.startsWith('*') || lineContent.startsWith('/*')) {
        if (patternName !== 'todoComments') continue
      }

      results.findings[patternName].push({
        file: relativePath,
        line: lineNumber,
        match: matchText.substring(0, 60) + (matchText.length > 60 ? '...' : ''),
        context: lineContent.substring(0, 80) + (lineContent.length > 80 ? '...' : '')
      })

      results.summary[patternName]++
    }
  }
}

/**
 * Print results
 */
function printResults() {
  console.log('\n' + '='.repeat(80))
  console.log('  HARDCODE DETECTION REPORT')
  console.log('='.repeat(80))
  console.log(`\nScanned: ${results.scannedFiles} files`)
  console.log('')

  // Summary table
  console.log('SUMMARY')
  console.log('-'.repeat(60))

  const severityColors = {
    error: '\x1b[31m',   // Red
    warning: '\x1b[33m', // Yellow
    info: '\x1b[36m'     // Cyan
  }
  const reset = '\x1b[0m'

  let totalIssues = 0

  for (const [patternName, config] of Object.entries(PATTERNS)) {
    const count = results.summary[patternName]
    totalIssues += count

    if (count > 0) {
      const color = severityColors[config.severity] || ''
      const severity = config.severity.toUpperCase().padEnd(7)
      console.log(`${color}[${severity}]${reset} ${config.description}: ${count}`)
    }
  }

  console.log('-'.repeat(60))
  console.log(`TOTAL: ${totalIssues} potential hardcoded values\n`)

  // Detailed findings
  if (process.argv.includes('--verbose') || process.argv.includes('-v')) {
    console.log('\nDETAILED FINDINGS')
    console.log('='.repeat(80))

    for (const [patternName, config] of Object.entries(PATTERNS)) {
      const findings = results.findings[patternName]

      if (findings.length > 0) {
        console.log(`\n${config.description} (${findings.length})`)
        console.log('-'.repeat(60))

        // Group by file
        const byFile = {}
        findings.forEach(f => {
          if (!byFile[f.file]) byFile[f.file] = []
          byFile[f.file].push(f)
        })

        for (const [file, fileFindings] of Object.entries(byFile)) {
          console.log(`\n  ${file}`)
          fileFindings.slice(0, 10).forEach(f => {
            console.log(`    Line ${f.line}: ${f.match}`)
          })
          if (fileFindings.length > 10) {
            console.log(`    ... and ${fileFindings.length - 10} more`)
          }
        }
      }
    }
  } else {
    console.log('Run with --verbose or -v for detailed findings\n')
  }

  // Top files with most issues
  console.log('\nTOP 10 FILES WITH MOST ISSUES')
  console.log('-'.repeat(60))

  const fileIssues = {}
  for (const findings of Object.values(results.findings)) {
    findings.forEach(f => {
      fileIssues[f.file] = (fileIssues[f.file] || 0) + 1
    })
  }

  const sortedFiles = Object.entries(fileIssues)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)

  sortedFiles.forEach(([file, count], i) => {
    console.log(`  ${i + 1}. ${file}: ${count} issues`)
  })

  // Recommendations
  console.log('\n' + '='.repeat(80))
  console.log('  RECOMMENDATIONS')
  console.log('='.repeat(80))
  console.log(`
  1. Bulgarian text → Move to src/constants/strings.ts or i18n system
  2. Hex colors → Use Tailwind classes or src/styles/colors.ts
  3. Magic numbers → Define as named constants
  4. URLs → Move to src/config/api.ts or .env
  5. Console logs → Remove or use proper logging utility
  6. Z-index → Define z-index scale in Tailwind config
  `)

  // Exit code based on errors
  const errorCount = Object.entries(PATTERNS)
    .filter(([_, c]) => c.severity === 'error')
    .reduce((sum, [name]) => sum + results.summary[name], 0)

  if (errorCount > 0) {
    console.log(`\n❌ Found ${errorCount} errors that need immediate attention!\n`)
    process.exit(1)
  } else {
    console.log(`\n✅ No critical errors found.\n`)
  }
}

/**
 * Export to JSON
 */
function exportToJson() {
  if (process.argv.includes('--json')) {
    const outputPath = path.join(__dirname, 'hardcode-report.json')
    fs.writeFileSync(outputPath, JSON.stringify(results, null, 2))
    console.log(`Report saved to: ${outputPath}`)
  }
}

// Main execution
console.log('Scanning for hardcoded values...\n')

try {
  const files = getAllFiles(SRC_DIR)
  results.totalFiles = files.length

  for (const file of files) {
    scanFile(file)
    results.scannedFiles++

    // Progress indicator
    if (results.scannedFiles % 50 === 0) {
      process.stdout.write(`  Scanned ${results.scannedFiles}/${results.totalFiles} files\r`)
    }
  }

  printResults()
  exportToJson()

} catch (error) {
  console.error('Error scanning files:', error.message)
  process.exit(1)
}
