/**
 * PrivacyPolicyPage — Политика за поверителност (GDPR чл.13-14)
 *
 * Генерирана на база реалните данни, обработвани от приложението.
 * Достъпна на /privacy за всички потребители (без автентикация).
 */

import { Shield, ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PRIVACY_POLICY_VERSION } from '@/constants/privacy'

const LAST_UPDATED = PRIVACY_POLICY_VERSION

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 py-6">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            Обратно
          </Link>
          <div className="flex items-center gap-3">
            <Shield className="w-8 h-8 text-primary" />
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Политика за поверителност</h1>
              <p className="text-sm text-gray-500">Последна актуализация: {LAST_UPDATED}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 md:p-10 space-y-8 text-gray-700 leading-relaxed">
          {/* 1. Администратор */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 mb-3">
              1. Администратор на лични данни
            </h2>
            <p>
              Образователен център <strong>&quot;Светлинки&quot;</strong> (&quot;ние&quot;,
              &quot;нас&quot;) е администратор на личните данни, обработвани чрез платформата
              Светлинки CRM.
            </p>
            <p className="mt-2">
              За контакт относно защита на личните данни, моля пишете на имейла, посочен от
              администрацията на центъра.
            </p>
          </section>

          {/* 2. Какви данни събираме */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 mb-3">
              2. Какви лични данни обработваме
            </h2>

            <h3 className="font-semibold text-gray-800 mt-4 mb-2">
              2.1. Данни за ученици (деца 4-12 г.)
            </h3>
            <ul className="list-disc pl-6 space-y-1">
              <li>Име</li>
              <li>Дата на раждане (по избор)</li>
              <li>Група/групи, в които е записан</li>
              <li>Вид обучение</li>
              <li>Месечна такса</li>
              <li>Присъствие на занятия (дати и статус)</li>
              <li>Домашни работи (заглавие, описание, статус, прикачени файлове)</li>
              <li>Оценки</li>
              <li>Геймификация: токени, игрови профил, streak данни</li>
              <li>Видео достъп (кои учебни видеа може да гледа)</li>
            </ul>

            <h3 className="font-semibold text-gray-800 mt-4 mb-2">2.2. Данни за родители</h3>
            <ul className="list-disc pl-6 space-y-1">
              <li>Име</li>
              <li>Имейл адрес</li>
              <li>Телефон (и втори телефон, по избор)</li>
              <li>Адрес и град (по избор)</li>
              <li>Родствена връзка с детето</li>
              <li>Предпочитан метод на плащане</li>
              <li>Данни на фирма (ако плаща фирма): наименование, ЕИК, адрес</li>
            </ul>

            <h3 className="font-semibold text-gray-800 mt-4 mb-2">
              2.3. Данни за учители и администратори
            </h3>
            <ul className="list-disc pl-6 space-y-1">
              <li>Име</li>
              <li>Имейл адрес</li>
              <li>Телефон (по избор)</li>
              <li>Роля в системата</li>
              <li>Назначени групи</li>
            </ul>

            <h3 className="font-semibold text-gray-800 mt-4 mb-2">2.4. Финансови данни</h3>
            <ul className="list-disc pl-6 space-y-1">
              <li>Плащания: сума, дата, метод, бележки, номер на документ</li>
              <li>Фактури: данни за получател, артикули, суми</li>
              <li>Отстъпки: вид, процент, период</li>
              <li>Планове за плащане</li>
            </ul>

            <h3 className="font-semibold text-gray-800 mt-4 mb-2">2.5. Технически данни</h3>
            <ul className="list-disc pl-6 space-y-1">
              <li>
                <strong>localStorage:</strong> запомнен имейл (при &quot;Запомни ме&quot;), избрано
                дете в родителския портал, статус на PWA подкана
              </li>
              <li>
                <strong>Push нотификации:</strong> FCM токен за устройството (ако разрешите
                нотификации)
              </li>
              <li>
                <strong>Журнал на действията:</strong> кой потребител какво действие е извършил
                (създаване, редакция, изтриване)
              </li>
            </ul>
            <p className="mt-2 text-sm text-gray-500">
              Не използваме Google Analytics, Facebook Pixel или други инструменти за проследяване.
              Не използваме бисквитки (cookies) за маркетинг.
            </p>
          </section>

          {/* 3. Цели и основания */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 mb-3">
              3. Цели и правно основание за обработката
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="text-left p-3 border border-gray-200 font-semibold">Цел</th>
                    <th className="text-left p-3 border border-gray-200 font-semibold">
                      Правно основание
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="p-3 border border-gray-200">Записване и управление на групи</td>
                    <td className="p-3 border border-gray-200">
                      Изпълнение на договор (чл.6(1)(б)) + родителско съгласие (ЗЗЛД чл.25в)
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 border border-gray-200">Проследяване на присъствие</td>
                    <td className="p-3 border border-gray-200">
                      Легитимен интерес (чл.6(1)(е)) — качество на обучението
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 border border-gray-200">
                      Проследяване и напомняне за такси
                    </td>
                    <td className="p-3 border border-gray-200">
                      Изпълнение на договор (чл.6(1)(б)) + правно задължение (чл.6(1)(в)) — Закон за
                      счетоводството
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 border border-gray-200">
                      Образователен напредък (оценки, домашни)
                    </td>
                    <td className="p-3 border border-gray-200">
                      Изпълнение на договор (чл.6(1)(б)) + родителско съгласие
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 border border-gray-200">
                      Геймификация (токени, GameCenter)
                    </td>
                    <td className="p-3 border border-gray-200">
                      Родителско съгласие (чл.6(1)(а) + ЗЗЛД чл.25в)
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 border border-gray-200">Push нотификации</td>
                    <td className="p-3 border border-gray-200">
                      Съгласие (чл.6(1)(а)) — изрично разрешение от потребителя
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 border border-gray-200">Комуникация с родители (бележки)</td>
                    <td className="p-3 border border-gray-200">
                      Легитимен интерес (чл.6(1)(е)) — обратна връзка за детето
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 border border-gray-200">Журнал на действията (audit log)</td>
                    <td className="p-3 border border-gray-200">
                      Легитимен интерес (чл.6(1)(е)) — сигурност и отчетност
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 4. Родителско съгласие */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 mb-3">4. Родителско съгласие</h2>
            <p>
              Тъй като обработваме данни на деца под 14-годишна възраст (чл.25в от ЗЗЛД),
              обработката е законосъобразна <strong>само</strong> когато съгласието е дадено от
              упражняващия родителските права родител или настойник.
            </p>
            <p className="mt-2">
              При регистрация в Родителския портал се изисква изрично съгласие за всяка цел на
              обработка. Съгласието се записва в електронен регистър с дата, версия на политиката и
              конкретните цели.
            </p>
            <h3 className="font-semibold text-gray-800 mt-4 mb-2">Задължителни съгласия</h3>
            <ul className="list-disc pl-6 space-y-1">
              <li>Записване и управление на обучението</li>
              <li>Проследяване и напомняне за такси</li>
              <li>Комуникация с родителя</li>
            </ul>
            <h3 className="font-semibold text-gray-800 mt-4 mb-2">По избор</h3>
            <ul className="list-disc pl-6 space-y-1">
              <li>
                Геймификация (точки, награди, класации) — може да се включи/изключи по всяко време
              </li>
            </ul>
            <h3 className="font-semibold text-gray-800 mt-4 mb-2">Оттегляне на съгласие</h3>
            <p>
              Съгласието за геймификация може да се оттегли по всяко време от Настройки → Сигурност
              → Съгласия. За оттегляне на задължителните съгласия е необходимо да подадете заявка за
              изтриване на данните на детето (чл.17 GDPR). Оттеглянето не засяга законосъобразността
              на обработването, извършено преди това.
            </p>
          </section>

          {/* 5. Получатели */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 mb-3">5. Получатели и подизпълнители</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="text-left p-3 border border-gray-200 font-semibold">
                      Получател
                    </th>
                    <th className="text-left p-3 border border-gray-200 font-semibold">Цел</th>
                    <th className="text-left p-3 border border-gray-200 font-semibold">Гаранции</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="p-3 border border-gray-200">Google LLC (Firebase)</td>
                    <td className="p-3 border border-gray-200">
                      Хостинг, база данни, автентикация, съхранение на файлове, push нотификации
                    </td>
                    <td className="p-3 border border-gray-200">
                      Google Data Processing Addendum, EU Standard Contractual Clauses
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 border border-gray-200">YouTube (Google)</td>
                    <td className="p-3 border border-gray-200">
                      Учебни видео материали (вградени)
                    </td>
                    <td className="p-3 border border-gray-200">Google Privacy Policy</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm text-gray-500">
              Не продаваме, не споделяме и не предоставяме лични данни на трети лица за маркетингови
              цели.
            </p>
          </section>

          {/* 6. Трансфер */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 mb-3">
              6. Трансфер на данни извън ЕС/ЕИП
            </h2>
            <p>
              Firebase (Google Cloud) съхранява данни в центрове в Европа (регион{' '}
              <code className="bg-gray-100 px-1 rounded">europe-west1</code>). При необходимост от
              трансфер извън ЕС/ЕИП, Google прилага стандартни договорни клаузи (SCCs), одобрени от
              Европейската комисия.
            </p>
          </section>

          {/* 7. Срокове */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 mb-3">7. Срокове за съхранение</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="text-left p-3 border border-gray-200 font-semibold">
                      Категория
                    </th>
                    <th className="text-left p-3 border border-gray-200 font-semibold">Срок</th>
                    <th className="text-left p-3 border border-gray-200 font-semibold">
                      Основание
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="p-3 border border-gray-200">Данни на активни ученици</td>
                    <td className="p-3 border border-gray-200">Докато са записани + 1 година</td>
                    <td className="p-3 border border-gray-200">Изпълнение на договор</td>
                  </tr>
                  <tr>
                    <td className="p-3 border border-gray-200">Плащания и фактури</td>
                    <td className="p-3 border border-gray-200">
                      10 години (анонимизирани при GDPR изтриване)
                    </td>
                    <td className="p-3 border border-gray-200">Закон за счетоводството, чл.12</td>
                  </tr>
                  <tr>
                    <td className="p-3 border border-gray-200">Присъствие, домашни, оценки</td>
                    <td className="p-3 border border-gray-200">Докато са записани + 1 година</td>
                    <td className="p-3 border border-gray-200">Изпълнение на договор</td>
                  </tr>
                  <tr>
                    <td className="p-3 border border-gray-200">Токени / GameCenter</td>
                    <td className="p-3 border border-gray-200">Докато са записани</td>
                    <td className="p-3 border border-gray-200">Изпълнение на договор</td>
                  </tr>
                  <tr>
                    <td className="p-3 border border-gray-200">Изтрити ученици (архив)</td>
                    <td className="p-3 border border-gray-200">
                      До окончателно изтриване от администратор
                    </td>
                    <td className="p-3 border border-gray-200">
                      Soft delete → hard delete при заявка
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 border border-gray-200">Регистър на съгласията</td>
                    <td className="p-3 border border-gray-200">Безсрочно</td>
                    <td className="p-3 border border-gray-200">
                      GDPR чл.7(1) — доказуемост на съгласие
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 border border-gray-200">Журнал на действията</td>
                    <td className="p-3 border border-gray-200">3 години</td>
                    <td className="p-3 border border-gray-200">Автоматично изтриване</td>
                  </tr>
                  <tr>
                    <td className="p-3 border border-gray-200">Системни грешки</td>
                    <td className="p-3 border border-gray-200">1 година</td>
                    <td className="p-3 border border-gray-200">Автоматично изтриване</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 8. Права */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 mb-3">8. Вашите права</h2>
            <p className="mb-3">Съгласно GDPR и ЗЗЛД имате право на:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                <strong>Достъп (чл.15):</strong> Да получите информация какви данни обработваме за
                вас и вашето дете.
              </li>
              <li>
                <strong>Коригиране (чл.16):</strong> Да поискате коригиране на неточни данни.
                Родителите могат да редактират профила си директно в приложението.
              </li>
              <li>
                <strong>Изтриване (чл.17):</strong> Да поискате окончателно изтриване на данните на
                вашето дете. Можете да подадете заявка директно от Родителския портал (Настройки →
                Сигурност → &quot;Поискай изтриване&quot;). Администраторът одобрява заявката и
                данните се изтриват каскадно от всички колекции. Финансовите записи се анонимизират
                съгласно Закона за счетоводството.
              </li>
              <li>
                <strong>Преносимост (чл.20):</strong> Да изтеглите данните за вашето дете в машинно
                четим формат (JSON). Достъпно от Родителския портал (Настройки → Профил →
                &quot;Изтегли данни&quot;).
              </li>
              <li>
                <strong>Ограничаване (чл.18):</strong> Да поискате ограничаване на обработката.
              </li>
              <li>
                <strong>Възражение (чл.21):</strong> Да възразите срещу обработка, основана на
                легитимен интерес.
              </li>
              <li>
                <strong>Оттегляне на съгласие (чл.7(3)):</strong> По всяко време от Настройки →
                Сигурност → Съгласия. Геймификацията може да се изключи с превключвател. За
                задължителните съгласия — чрез заявка за изтриване на данните.
              </li>
            </ul>
          </section>

          {/* 9. Сигурност */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 mb-3">9. Мерки за сигурност</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li>Криптиране на данни в движение (HTTPS/TLS) и в покой (AES-256 — Google Cloud)</li>
              <li>Ролеви контрол на достъпа (администратор / учител / родител)</li>
              <li>Родител вижда данни само за своите деца (Firestore Security Rules)</li>
              <li>Защита от XSS, CSRF и инжекции</li>
              <li>
                Security headers: HSTS, X-Frame-Options (DENY), X-Content-Type-Options,
                Content-Security-Policy (CSP), Referrer-Policy
              </li>
              <li>Rate limiting на чувствителни операции</li>
              <li>Автентикация чрез Firebase Auth с custom claims</li>
            </ul>
          </section>

          {/* 10. Жалби */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 mb-3">10. Право на жалба</h2>
            <p>
              Ако считате, че обработката на личните ви данни нарушава GDPR или ЗЗЛД, имате право да
              подадете жалба до:
            </p>
            <div className="mt-3 p-4 bg-gray-50 rounded-xl">
              <p className="font-semibold text-gray-900">
                Комисия за защита на личните данни (КЗЛД)
              </p>
              <p className="text-sm mt-1">
                Адрес: София 1592, бул. &quot;Проф. Цветан Лазаров&quot; №2
              </p>
              <p className="text-sm">Имейл: kzld@cpdp.bg</p>
              <p className="text-sm">Уебсайт: https://cpdp.bg</p>
              <p className="text-sm">Телефон: +359 2 915 3518</p>
            </div>
          </section>

          {/* 11. Автоматизирано вземане на решения */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 mb-3">
              11. Автоматизирано вземане на решения
            </h2>
            <p>
              Не извършваме автоматизирано вземане на решения или профилиране по смисъла на чл.22 от
              GDPR. Геймификацията (токени, streaks) е образователен инструмент и не влияе на
              записването или условията на обучение.
            </p>
          </section>

          {/* 12. Промени */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 mb-3">12. Промени в политиката</h2>
            <p>
              При съществени промени в тази политика ще уведомим родителите чрез приложението.
              Датата на последна актуализация е посочена в началото на документа.
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}
