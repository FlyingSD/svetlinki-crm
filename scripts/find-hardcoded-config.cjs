/**
 * 🔍 Script to find hardcoded config values that should use useSystemConfig
 *
 * Run with: node scripts/find-hardcoded-config.js
 */

const fs = require('fs');
const path = require('path');

// Patterns to search for (values that should come from useSystemConfig)
const PATTERNS = {
  paymentMethods: [
    /['"`]Кеш['"`]/g,
    /['"`]ПОС['"`]/g,
    /['"`]Банков път['"`]/g,
    /['"`]Фактура['"`]/g,
  ],
  relationshipTypes: [
    /['"`]Майка['"`]/g,
    /['"`]Баща['"`]/g,
    /['"`]Настойник['"`]/g,
  ],
  expenseCategories: [
    /['"`]Наем['"`]/g,
    /['"`]Ток['"`]/g,
    /['"`]Вода['"`]/g,
    /['"`]Интернет['"`]/g,
    /['"`]Заплати['"`]/g,
    /['"`]Реклама['"`]/g,
  ],
  eventTypes: [
    /['"`]Урок['"`]/g,
    /['"`]Събитие['"`]/g,
    /['"`]Ваканция['"`]/g,
  ],
  inventoryCategories: [
    /['"`]Абакуси['"`]/g,
    /['"`]Учебници['"`]/g,
    /['"`]Тетрадки['"`]/g,
  ],
  stockReasons: [
    /['"`]Покупка от доставчик['"`]/g,
    /['"`]Продажба на ученик['"`]/g,
    /['"`]Брак['"`]/g,
    /['"`]Инвентаризация['"`]/g,
  ],
  studyTypes: [
    /['"`]Групово['"`]/g,
    /['"`]Индивидуално['"`]/g,
  ],
};

// Files to EXCLUDE from scanning (these are allowed to have hardcoded values)
const EXCLUDED_FILES = [
  'appConstants.ts',
  'useSystemConfig.ts',
  'find-hardcoded-config.js',
  'SystemConfigTab.tsx', // This is where you configure the values
];

// Directories to exclude
const EXCLUDED_DIRS = [
  'node_modules',
  'dist',
  '.git',
  'scripts',
];

// File extensions to scan
const EXTENSIONS = ['.tsx', '.ts', '.jsx', '.js'];

// Store findings
const findings = [];

function scanFile(filePath) {
  const fileName = path.basename(filePath);

  // Skip excluded files
  if (EXCLUDED_FILES.includes(fileName)) {
    return;
  }

  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');

  for (const [category, patterns] of Object.entries(PATTERNS)) {
    for (const pattern of patterns) {
      // Reset regex lastIndex
      pattern.lastIndex = 0;

      let match;
      while ((match = pattern.exec(content)) !== null) {
        // Find line number
        const beforeMatch = content.substring(0, match.index);
        const lineNumber = beforeMatch.split('\n').length;
        const line = lines[lineNumber - 1].trim();

        // Skip if it's in a comment
        if (line.startsWith('//') || line.startsWith('*') || line.startsWith('/*')) {
          continue;
        }

        // Skip if it's in appConstants import
        if (line.includes('from') && line.includes('appConstants')) {
          continue;
        }

        findings.push({
          file: path.relative(process.cwd(), filePath),
          line: lineNumber,
          category,
          match: match[0],
          context: line.substring(0, 100) + (line.length > 100 ? '...' : ''),
        });
      }
    }
  }
}

function scanDirectory(dirPath) {
  const items = fs.readdirSync(dirPath);

  for (const item of items) {
    const fullPath = path.join(dirPath, item);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      // Skip excluded directories
      if (!EXCLUDED_DIRS.includes(item)) {
        scanDirectory(fullPath);
      }
    } else if (stat.isFile()) {
      const ext = path.extname(item);
      if (EXTENSIONS.includes(ext)) {
        scanFile(fullPath);
      }
    }
  }
}

// Main
console.log('🔍 Scanning for hardcoded config values...\n');

const srcPath = path.join(process.cwd(), 'src');
if (fs.existsSync(srcPath)) {
  scanDirectory(srcPath);
} else {
  console.error('❌ src directory not found!');
  process.exit(1);
}

// Report findings
if (findings.length === 0) {
  console.log('✅ No hardcoded config values found! All good.\n');
} else {
  console.log(`⚠️  Found ${findings.length} potential hardcoded values:\n`);

  // Group by file
  const byFile = {};
  for (const finding of findings) {
    if (!byFile[finding.file]) {
      byFile[finding.file] = [];
    }
    byFile[finding.file].push(finding);
  }

  for (const [file, fileFindings] of Object.entries(byFile)) {
    console.log(`📄 ${file}`);
    for (const f of fileFindings) {
      console.log(`   Line ${f.line}: ${f.match} (${f.category})`);
      console.log(`   └─ ${f.context}`);
    }
    console.log('');
  }

  console.log('─'.repeat(60));
  console.log('\n💡 These values should use useSystemConfig instead:');
  console.log('   const { config } = useSystemConfig()');
  console.log('   config.paymentMethods, config.relationshipTypes, etc.\n');

  // Summary by category
  const byCategory = {};
  for (const f of findings) {
    byCategory[f.category] = (byCategory[f.category] || 0) + 1;
  }

  console.log('📊 Summary by category:');
  for (const [cat, count] of Object.entries(byCategory)) {
    console.log(`   ${cat}: ${count} occurrences`);
  }
}

console.log('\n✨ Scan complete!\n');
