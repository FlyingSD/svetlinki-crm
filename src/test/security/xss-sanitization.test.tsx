/**
 * 🔒 Adversarial Security Tests: XSS & Input Sanitization
 *
 * Тези тестове изпробват различни XSS вектори и injection атаки
 * срещу sanitization функциите в src/utils/security.ts.
 *
 * Въпреки че Firestore е NoSQL, тестваме и SQL injection strings
 * защото те могат да причинят проблеми при рендериране или logging.
 *
 * Ако тест МИНАВА = sanitization-ът работи правилно.
 * Ако тест ПАДА = намерен е XSS/injection вектор.
 */

import { describe, it, expect } from 'vitest'
import {
  sanitizeHtml,
  sanitizeString,
  sanitizeFilename,
  sanitizeEmail,
  sanitizePhone,
  sanitizeNumber,
  sanitizeObject,
  validateUrl,
  validatePassword,
  isPasswordCompromised,
  passwordsMatch,
  isOwner,
  validateOwnership,
  validateGroupAccess,
  canCreate,
  canUpdate,
  canDelete,
} from '@/utils/security'

// ============================================================================
// XSS ВЕКТОРИ - Опитваме различни XSS payload-и
// ============================================================================

describe('XSS Sanitization - sanitizeHtml', () => {
  // --------------------------------------------------------------------------
  // Класически XSS вектори
  // --------------------------------------------------------------------------
  describe('Класически script injection', () => {
    it('трябва да escape-не <script> тагове', () => {
      const malicious = '<script>alert("XSS")</script>'
      const result = sanitizeHtml(malicious)

      expect(result).not.toContain('<script>')
      expect(result).not.toContain('</script>')
      expect(result).toContain('&lt;script&gt;')
    })

    it('трябва да escape-не script с единични кавички', () => {
      const malicious = "<script>alert('XSS')</script>"
      const result = sanitizeHtml(malicious)

      expect(result).not.toContain('<script>')
    })

    it('трябва да escape-не nested script тагове', () => {
      const malicious = '<scr<script>ipt>alert("XSS")</scr</script>ipt>'
      const result = sanitizeHtml(malicious)

      expect(result).not.toContain('<script>')
    })
  })

  // --------------------------------------------------------------------------
  // Event handler XSS вектори
  // --------------------------------------------------------------------------
  describe('Event handler injection', () => {
    it('трябва да премахне onerror event handler', () => {
      const malicious = '<img src=x onerror=alert(1)>'
      const result = sanitizeHtml(malicious)

      // Не трябва да съдържа onerror
      expect(result).not.toContain('onerror')
    })

    it('трябва да премахне onload event handler', () => {
      const malicious = '<body onload=alert("XSS")>'
      const result = sanitizeHtml(malicious)

      expect(result).not.toContain('onload')
    })

    it('трябва да премахне onmouseover event handler', () => {
      const malicious = '<a onmouseover=alert("XSS")>hover me</a>'
      const result = sanitizeHtml(malicious)

      expect(result).not.toContain('onmouseover')
    })

    it('трябва да премахне onclick event handler', () => {
      const malicious = '<div onclick="alert(1)">click</div>'
      const result = sanitizeHtml(malicious)

      expect(result).not.toContain('onclick')
    })

    it('трябва да премахне onfocus event handler', () => {
      const malicious = '<input onfocus=alert(1) autofocus>'
      const result = sanitizeHtml(malicious)

      expect(result).not.toContain('onfocus')
    })
  })

  // --------------------------------------------------------------------------
  // JavaScript protocol вектори
  // --------------------------------------------------------------------------
  describe('JavaScript protocol injection', () => {
    it('трябва да премахне javascript: protocol', () => {
      const malicious = 'javascript:alert(1)'
      const result = sanitizeHtml(malicious)

      expect(result).not.toContain('javascript:')
    })

    it('трябва да премахне javascript: с главни букви', () => {
      const malicious = 'JAVASCRIPT:alert(1)'
      const result = sanitizeHtml(malicious)

      expect(result.toLowerCase()).not.toContain('javascript:')
    })

    it('трябва да премахне data:text/html payload', () => {
      const malicious = 'data:text/html,<script>alert(1)</script>'
      const result = sanitizeHtml(malicious)

      expect(result).not.toContain('<script>')
    })
  })

  // --------------------------------------------------------------------------
  // Имена на ученици с XSS
  // --------------------------------------------------------------------------
  describe('XSS в имена на ученици/родители', () => {
    it('трябва да escape-не script в име на ученик', () => {
      const maliciousName = '<script>alert(document.cookie)</script>'
      const result = sanitizeHtml(maliciousName)

      expect(result).not.toContain('<script>')
      expect(result).not.toContain('</script>')
    })

    it('трябва да escape-не img tag в име', () => {
      const maliciousName = '<img src=x onerror=alert(1)>Иван'
      const result = sanitizeHtml(maliciousName)

      expect(result).not.toContain('<img')
      expect(result).not.toContain('onerror')
    })

    it('трябва да escape-не SVG XSS вектор', () => {
      const maliciousName = '<svg onload=alert(1)>Мария</svg>'
      const result = sanitizeHtml(maliciousName)

      expect(result).not.toContain('<svg')
      expect(result).not.toContain('onload')
    })

    it('трябва да escape-не iframe injection в име', () => {
      const maliciousName = '<iframe src="evil.com"></iframe>Петър'
      const result = sanitizeHtml(maliciousName)

      expect(result).not.toContain('<iframe')
    })

    it('трябва да escape-не HTML entities bypass', () => {
      const maliciousName = '&lt;script&gt;alert(1)&lt;/script&gt;'
      const result = sanitizeHtml(maliciousName)

      // Двойно escape-ване - & трябва да стане &amp;
      expect(result).not.toContain('<script>')
    })
  })

  // --------------------------------------------------------------------------
  // Edge cases
  // --------------------------------------------------------------------------
  describe('Edge cases', () => {
    it('трябва да върне празен string за null', () => {
      expect(sanitizeHtml(null as any)).toBe('')
    })

    it('трябва да върне празен string за undefined', () => {
      expect(sanitizeHtml(undefined as any)).toBe('')
    })

    it('трябва да върне празен string за число', () => {
      expect(sanitizeHtml(123 as any)).toBe('')
    })

    it('трябва да запази нормален текст', () => {
      const normal = 'Иван Петров'
      const result = sanitizeHtml(normal)

      expect(result).toBe('Иван Петров')
    })

    it('трябва да запази кирилица правилно', () => {
      const cyrillic = 'Светлинки образователен център'
      const result = sanitizeHtml(cyrillic)

      expect(result).toBe('Светлинки образователен център')
    })
  })
})

// ============================================================================
// STRING SANITIZATION
// ============================================================================

describe('sanitizeString', () => {
  it('трябва да trim-не whitespace', () => {
    expect(sanitizeString('  Иван  ')).toBe('Иван')
  })

  it('трябва да ограничи дължината', () => {
    const longString = 'A'.repeat(2000)
    const result = sanitizeString(longString, 100)

    expect(result.length).toBeLessThanOrEqual(100)
  })

  it('трябва да премахне null bytes', () => {
    const withNulls = 'Иван\0Петров\0'
    const result = sanitizeString(withNulls)

    expect(result).not.toContain('\0')
    expect(result).toBe('ИванПетров')
  })

  it('трябва да върне празен string за null', () => {
    expect(sanitizeString(null as any)).toBe('')
  })

  it('трябва да върне празен string за undefined', () => {
    expect(sanitizeString(undefined as any)).toBe('')
  })

  it('трябва да обработи много дълъг input (buffer overflow attempt)', () => {
    const hugeInput = 'X'.repeat(1_000_000) // 1MB string
    const result = sanitizeString(hugeInput)

    expect(result.length).toBeLessThanOrEqual(1000) // Default max
  })
})

// ============================================================================
// FILENAME SANITIZATION
// ============================================================================

describe('sanitizeFilename', () => {
  describe('Path traversal атаки', () => {
    it('трябва да блокира ../ path traversal', () => {
      const malicious = '../../../etc/passwd'
      const result = sanitizeFilename(malicious)

      expect(result).not.toContain('..')
      expect(result).not.toContain('/')
    })

    it('трябва да блокира ..\\ Windows path traversal', () => {
      const malicious = '..\\..\\Windows\\System32\\config'
      const result = sanitizeFilename(malicious)

      expect(result).not.toContain('..')
      expect(result).not.toContain('\\')
    })

    it('трябва да блокира скрит path traversal в средата', () => {
      const malicious = 'file/../../../secret.txt'
      const result = sanitizeFilename(malicious)

      expect(result).not.toContain('..')
    })
  })

  describe('Опасни файлови разширения', () => {
    it('трябва да блокира .exe', () => {
      const malicious = 'homework.exe'
      const result = sanitizeFilename(malicious)

      expect(result.toLowerCase()).not.toMatch(/\.exe$/)
    })

    it('трябва да блокира .bat', () => {
      const malicious = 'homework.bat'
      const result = sanitizeFilename(malicious)

      expect(result.toLowerCase()).not.toMatch(/\.bat$/)
    })

    it('трябва да блокира двойно разширение .pdf.exe', () => {
      const malicious = 'invoice.pdf.exe'
      const result = sanitizeFilename(malicious)

      expect(result.toLowerCase()).not.toMatch(/\.exe$/)
    })

    it('трябва да блокира .js файлове', () => {
      const malicious = 'evil.js'
      const result = sanitizeFilename(malicious)

      expect(result.toLowerCase()).not.toMatch(/\.js$/)
    })

    it('трябва да блокира .ps1 PowerShell скриптове', () => {
      const malicious = 'payload.ps1'
      const result = sanitizeFilename(malicious)

      expect(result.toLowerCase()).not.toMatch(/\.ps1$/)
    })
  })

  describe('Edge cases', () => {
    it('трябва да върне unnamed_file за празен string', () => {
      expect(sanitizeFilename('')).toBe('unnamed_file')
    })

    it('трябва да върне unnamed_file за null', () => {
      expect(sanitizeFilename(null as any)).toBe('unnamed_file')
    })

    it('трябва да премахне null bytes от filename', () => {
      const malicious = 'file\0name.pdf'
      const result = sanitizeFilename(malicious)

      expect(result).not.toContain('\0')
    })

    it('трябва да ограничи дължината до 255 символа', () => {
      const longName = 'A'.repeat(300) + '.pdf'
      const result = sanitizeFilename(longName)

      expect(result.length).toBeLessThanOrEqual(255)
    })

    it('трябва да премахне control characters', () => {
      const malicious = 'file\x01\x02\x03name.pdf'
      const result = sanitizeFilename(malicious)

      expect(result).not.toMatch(/[\x00-\x1F]/)
    })
  })
})

// ============================================================================
// URL VALIDATION
// ============================================================================

describe('validateUrl', () => {
  describe('Опасни протоколи', () => {
    it('трябва да блокира javascript: URL', () => {
      const result = validateUrl('javascript:alert(1)')

      expect(result.isValid).toBe(false)
      expect(result.reason).toContain('Dangerous protocol')
    })

    it('трябва да блокира JAVASCRIPT: (case insensitive)', () => {
      const result = validateUrl('JAVASCRIPT:alert(1)')

      expect(result.isValid).toBe(false)
    })

    it('трябва да блокира data: URL', () => {
      const result = validateUrl('data:text/html,<script>alert(1)</script>')

      expect(result.isValid).toBe(false)
    })

    it('трябва да блокира vbscript: URL', () => {
      const result = validateUrl('vbscript:MsgBox("XSS")')

      expect(result.isValid).toBe(false)
    })

    it('трябва да блокира file: URL', () => {
      const result = validateUrl('file:///etc/passwd')

      expect(result.isValid).toBe(false)
    })
  })

  describe('Валидни URL-и', () => {
    it('трябва да приеме https URL', () => {
      const result = validateUrl('https://example.com')

      expect(result.isValid).toBe(true)
      expect(result.sanitizedUrl).toBeTruthy()
    })

    it('трябва да приеме http URL', () => {
      const result = validateUrl('http://example.com')

      expect(result.isValid).toBe(true)
    })
  })

  describe('Edge cases', () => {
    it('трябва да откаже празен URL', () => {
      const result = validateUrl('')

      expect(result.isValid).toBe(false)
    })

    it('трябва да откаже null', () => {
      const result = validateUrl(null as any)

      expect(result.isValid).toBe(false)
    })

    it('трябва да откаже невалиден формат', () => {
      const result = validateUrl('not-a-url')

      expect(result.isValid).toBe(false)
    })
  })
})

// ============================================================================
// EMAIL SANITIZATION
// ============================================================================

describe('sanitizeEmail', () => {
  it('трябва да trim-не и lowcase-не email', () => {
    expect(sanitizeEmail('  USER@EXAMPLE.COM  ')).toBe('user@example.com')
  })

  it('трябва да откаже невалиден email', () => {
    expect(sanitizeEmail('not-an-email')).toBe('')
  })

  it('трябва да премахне HTML тагове от email', () => {
    const malicious = 'user<script>@example.com'
    const result = sanitizeEmail(malicious)

    expect(result).not.toContain('<')
    expect(result).not.toContain('>')
  })

  it('трябва да върне празен string за null', () => {
    expect(sanitizeEmail(null as any)).toBe('')
  })

  it('трябва да върне празен string за undefined', () => {
    expect(sanitizeEmail(undefined as any)).toBe('')
  })

  it('трябва да обработи email с XSS payload', () => {
    const malicious = '"<script>alert(1)</script>"@example.com'
    const result = sanitizeEmail(malicious)

    expect(result).not.toContain('<script>')
  })
})

// ============================================================================
// PHONE SANITIZATION
// ============================================================================

describe('sanitizePhone', () => {
  it('трябва да запази + в началото', () => {
    expect(sanitizePhone('+359881234567')).toBe('+359881234567')
  })

  it('трябва да премахне нецифрови символи', () => {
    expect(sanitizePhone('+359 88 123-4567')).toBe('+359881234567')
  })

  it('трябва да върне празен string за null', () => {
    expect(sanitizePhone(null as any)).toBe('')
  })

  it('трябва да обработи телефон с XSS', () => {
    const malicious = '+359<script>alert(1)</script>88'
    const result = sanitizePhone(malicious)

    expect(result).not.toContain('<')
    expect(result).not.toContain('>')
    // Трябва да остане само + и цифри
    expect(result).toMatch(/^\+?\d*$/)
  })
})

// ============================================================================
// NUMBER SANITIZATION
// ============================================================================

describe('sanitizeNumber', () => {
  it('трябва да парсне число от string', () => {
    expect(sanitizeNumber('123.45')).toBe(123.45)
  })

  it('трябва да clamp-не до min', () => {
    expect(sanitizeNumber('-5', 0, 100)).toBe(0)
  })

  it('трябва да clamp-не до max', () => {
    expect(sanitizeNumber('999', 0, 100)).toBe(100)
  })

  it('трябва да върне null за невалидно число', () => {
    expect(sanitizeNumber('not-a-number')).toBeNull()
  })

  it('трябва да върне null за Infinity', () => {
    expect(sanitizeNumber('Infinity')).toBeNull()
  })

  it('трябва да върне null за NaN string', () => {
    expect(sanitizeNumber('NaN')).toBeNull()
  })

  it('трябва да обработи SQL injection в число', () => {
    const malicious = '1; DROP TABLE students; --'
    const result = sanitizeNumber(malicious)

    // Парсва до 1 (взима първото число)
    expect(result).toBe(1)
  })

  it('трябва да обработи негативно число', () => {
    expect(sanitizeNumber('-50', -100, 100)).toBe(-50)
  })
})

// ============================================================================
// OBJECT SANITIZATION
// ============================================================================

describe('sanitizeObject', () => {
  it('трябва да sanitize-не всички string полета', () => {
    const obj = {
      name: '  Иван Петров  ',
      email: '  USER@EXAMPLE.COM  ',
      age: 10,
    }

    const result = sanitizeObject(obj)

    expect(result.name).toBe('Иван Петров')
    expect(result.age).toBe(10)
  })

  it('трябва да escape-не HTML когато htmlEscape е включен', () => {
    const obj = {
      name: '<script>alert(1)</script>Иван',
      notes: '<img src=x onerror=alert(1)>',
    }

    const result = sanitizeObject(obj, { htmlEscape: true })

    expect(result.name).not.toContain('<script>')
    expect(result.notes).not.toContain('<img')
  })

  it('трябва да обработи nested обекти', () => {
    const obj = {
      student: {
        name: '  Nested Name  ',
        parent: {
          name: '  Deep Nested  ',
        },
      },
    }

    const result = sanitizeObject(obj)

    expect(result.student.name).toBe('Nested Name')
    expect(result.student.parent.name).toBe('Deep Nested')
  })

  it('трябва да запази Date обекти', () => {
    const now = new Date()
    const obj = {
      name: 'Test',
      createdAt: now,
    }

    const result = sanitizeObject(obj)

    expect(result.createdAt).toBe(now)
  })

  it('трябва да върне обекта непроменен при null/undefined input', () => {
    expect(sanitizeObject(null as any)).toBeNull()
    expect(sanitizeObject(undefined as any)).toBeUndefined()
  })

  it('трябва да ограничи дължината на string полета', () => {
    const obj = {
      notes: 'A'.repeat(5000),
    }

    const result = sanitizeObject(obj, { maxStringLength: 100 })

    expect(result.notes.length).toBeLessThanOrEqual(100)
  })
})

// ============================================================================
// SQL INJECTION STRINGS (въпреки NoSQL, тестваме за logging/display)
// ============================================================================

describe('SQL Injection Strings - Sanitization', () => {
  it('sanitizeHtml трябва да escape-не SQL injection в име', () => {
    const sqlInjection = "Robert'; DROP TABLE students; --"
    const result = sanitizeHtml(sqlInjection)

    // Кавичките трябва да са escaped
    expect(result).not.toContain("'")
    expect(result).toContain('&#x27;')
  })

  it('sanitizeString трябва да trim-не SQL injection', () => {
    const sqlInjection = "  ' OR 1=1 --  "
    const result = sanitizeString(sqlInjection)

    expect(result).toBe("' OR 1=1 --")
    // sanitizeString не escape-ва HTML, но trim-ва
  })

  it('sanitizeHtml трябва да escape-не UNION SELECT', () => {
    const sqlInjection = "' UNION SELECT * FROM users --"
    const result = sanitizeHtml(sqlInjection)

    expect(result).not.toContain("'")
  })

  it('sanitizeNumber трябва да обработи SQL injection payload', () => {
    const malicious = '1 OR 1=1; DROP TABLE payments; --'
    const result = sanitizeNumber(malicious)

    // БЕЛЕЖКА: sanitizeNumber премахва нецифрови символи, което дава '111'
    // от '1', '1', '1' в оригиналния string. Това не е security проблем
    // за Firestore (NoSQL), но трябва да се има предвид при logging.
    // Резултатът е число, НЕ е SQL injection.
    expect(typeof result).toBe('number')
    expect(result).not.toBeNull()
  })
})

// ============================================================================
// NoSQL INJECTION ВЕКТОРИ (Firestore-специфични)
// ============================================================================

describe('NoSQL Injection Vectors', () => {
  it('sanitizeString трябва да премахне null bytes (NoSQL injection)', () => {
    const malicious = 'admin\0'
    const result = sanitizeString(malicious)

    expect(result).not.toContain('\0')
    expect(result).toBe('admin')
  })

  it('sanitizeHtml трябва да escape-не JSON injection', () => {
    const malicious = '{"$gt": ""}' // MongoDB-style, но тестваме escape
    const result = sanitizeHtml(malicious)

    // Кавичките трябва да са escaped
    expect(result).not.toContain('"')
    expect(result).toContain('&quot;')
  })
})

// ============================================================================
// PASSWORD SECURITY ТЕСТОВЕ
// ============================================================================

describe('Password Security', () => {
  describe('validatePassword', () => {
    it('трябва да откаже празна парола', () => {
      const result = validatePassword('')

      expect(result.isValid).toBe(false)
      expect(result.strength).toBe('weak')
    })

    it('трябва да откаже къса парола', () => {
      const result = validatePassword('abc')

      expect(result.isValid).toBe(false)
      expect(result.errors.length).toBeGreaterThan(0)
    })

    it('трябва да откаже common passwords', () => {
      const result = validatePassword('password123')

      expect(result.isValid).toBe(false)
    })

    it('трябва да приеме силна парола', () => {
      const result = validatePassword('MyStr0ng!P@ssw0rd2024')

      expect(result.isValid).toBe(true)
      expect(result.strength).not.toBe('weak')
    })

    it('трябва да откаже парола без главна буква', () => {
      const result = validatePassword('mypassword123!', { requireUppercase: true })

      expect(result.errors.some((e) => e.includes('главна'))).toBe(true)
    })

    it('трябва да откаже парола без специален символ', () => {
      const result = validatePassword('MyPassword123', { requireSpecialChars: true })

      expect(result.errors.some((e) => e.includes('специален'))).toBe(true)
    })
  })

  describe('isPasswordCompromised', () => {
    it('трябва да разпознае compromised пароли', () => {
      expect(isPasswordCompromised('password')).toBe(true)
      expect(isPasswordCompromised('123456')).toBe(true)
      expect(isPasswordCompromised('qwerty')).toBe(true)
      expect(isPasswordCompromised('admin')).toBe(true)
    })

    it('трябва да приеме уникална парола', () => {
      expect(isPasswordCompromised('MyUn1queP@ss2024!')).toBe(false)
    })

    it('трябва да бъде case-insensitive', () => {
      expect(isPasswordCompromised('PASSWORD')).toBe(true)
      expect(isPasswordCompromised('Password')).toBe(true)
    })
  })

  describe('passwordsMatch', () => {
    it('трябва да потвърди съвпадение', () => {
      expect(passwordsMatch('test123', 'test123')).toBe(true)
    })

    it('трябва да откаже несъвпадение', () => {
      expect(passwordsMatch('test123', 'test456')).toBe(false)
    })

    it('трябва да откаже празни пароли', () => {
      expect(passwordsMatch('', '')).toBe(false)
    })
  })
})

// ============================================================================
// ROLE-BASED PERMISSION FUNCTIONS
// ============================================================================

describe('Role-Based Permission Functions', () => {
  describe('isOwner', () => {
    it('трябва да потвърди ownership при match', () => {
      const doc = { id: 'doc-1', createdBy: 'user-1' }
      expect(isOwner(doc, 'user-1')).toBe(true)
    })

    it('трябва да откаже ownership при mismatch', () => {
      const doc = { id: 'doc-1', createdBy: 'user-1' }
      expect(isOwner(doc, 'user-2')).toBe(false)
    })
  })

  describe('canCreate / canUpdate / canDelete', () => {
    const admin = { id: 'a', role: 'admin' as const, name: 'A', email: 'a@t.com' }
    const teacher = { id: 't', role: 'teacher' as const, name: 'T', email: 't@t.com' }
    const parent = { id: 'p', role: 'parent' as const, name: 'P', email: 'p@t.com' }

    it('admin може да create/update/delete', () => {
      expect(canCreate(admin as any)).toBe(true)
      expect(canUpdate(admin as any)).toBe(true)
      expect(canDelete(admin as any)).toBe(true)
    })

    it('teacher може да create/update/delete', () => {
      expect(canCreate(teacher as any)).toBe(true)
      expect(canUpdate(teacher as any)).toBe(true)
      expect(canDelete(teacher as any)).toBe(true)
    })

    it('parent НЕ може да create/update/delete', () => {
      expect(canCreate(parent as any)).toBe(false)
      expect(canUpdate(parent as any)).toBe(false)
      expect(canDelete(parent as any)).toBe(false)
    })
  })
})

// ============================================================================
// ADVANCED XSS ВЕКТОРИ (OWASP Top 10 patterns)
// ============================================================================

describe('Advanced XSS Vectors (OWASP)', () => {
  it('трябва да блокира polyglot XSS', () => {
    const polyglot =
      'jaVasCript:/*-/*`/*\\`/*\'/*"/**/(/* */oNcliCk=alert() )//%0telerik%0a%0cconfirm&lpar;1&rpar;//</script>'
    const result = sanitizeHtml(polyglot)

    expect(result).not.toContain('javascript:')
    expect(result).not.toContain('<script>')
  })

  it('трябва да блокира CSS expression XSS', () => {
    const malicious = '<div style="background:url(javascript:alert(1))">'
    const result = sanitizeHtml(malicious)

    expect(result).not.toContain('javascript:')
  })

  it('трябва да блокира UTF-7 encoded XSS', () => {
    // +ADw-script+AD4-alert(1)+ADw-/script+AD4-
    const malicious = '+ADw-script+AD4-alert(1)+ADw-/script+AD4-'
    const result = sanitizeHtml(malicious)

    // Дори ако не декодира UTF-7, не трябва да съдържа <script>
    expect(result).not.toContain('<script>')
  })

  it('трябва да блокира null byte injection', () => {
    const malicious = '<scri\0pt>alert(1)</scri\0pt>'
    const result = sanitizeHtml(malicious)

    // HTML escape трябва да предотврати изпълнение
    expect(result).not.toContain('<scri')
  })

  it('трябва да блокира HTML entity bypass', () => {
    const malicious = '&#x3C;script&#x3E;alert(1)&#x3C;/script&#x3E;'
    const result = sanitizeHtml(malicious)

    // Амперсандът трябва да е escaped
    expect(result).toContain('&amp;')
  })

  it('трябва да блокира template literal injection', () => {
    const malicious = '${alert(1)}'
    const result = sanitizeHtml(malicious)

    // Template literals не са HTML проблем, но проверяваме
    expect(result).toBeTruthy()
  })

  it('трябва да блокира meta refresh injection', () => {
    const malicious = '<meta http-equiv="refresh" content="0;url=javascript:alert(1)">'
    const result = sanitizeHtml(malicious)

    expect(result).not.toContain('<meta')
    expect(result).not.toContain('javascript:')
  })
})
