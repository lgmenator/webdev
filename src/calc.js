// Чиста логіка розрахунків (без DOM) — легко тестується.

/** Округлення до копійок. */
export function round2(x) {
  return Math.round((x + Number.EPSILON) * 100) / 100;
}

/** Розбирає число, приймаючи кому як десятковий роздільник. */
export function parseNum(value) {
  if (typeof value === 'number') return value;
  const s = String(value ?? '').trim().replace(/\s+/g, '').replace(',', '.');
  if (s === '') return NaN;
  return Number(s);
}

/**
 * Рахує споживання та суму.
 * Різниця = новий показник − попередній (кВт·год), сума = різниця × тариф.
 */
export function calculate(previous, current, tariff) {
  const diff = round2(current - previous);
  const sum = round2(diff * tariff);
  return { diff, sum };
}

/**
 * Перевіряє введений показник. Повертає текст помилки або null.
 * @param {{date:string, current:number, previous:number, lastDate?:string|null}} p
 */
export function validateReading({ date, current, previous, lastDate }) {
  if (!date) return 'Вкажіть дату показника';
  if (!Number.isFinite(current)) return 'Введіть новий показник';
  if (current < 0) return 'Показник не може бути відʼємним';
  if (current < previous) return `Новий показник менший за попередній (${previous})`;
  if (lastDate && date < lastDate) return `Дата раніша за останній показник (${lastDate})`;
  return null;
}

/** Перевіряє налаштування рахунку. Повертає текст помилки або null. */
export function validateSettings({ account, tariff, initial }) {
  if (!String(account ?? '').trim()) return 'Вкажіть номер особового рахунку';
  if (!Number.isFinite(tariff) || tariff <= 0) return 'Тариф має бути додатним числом';
  if (!Number.isFinite(initial) || initial < 0) return 'Початковий показник має бути числом ≥ 0';
  return null;
}

/** Формує CSV з історії показників. */
export function toCSV(settings, readings) {
  const head = 'Особовий рахунок;Назва;Дата;Попередній;Новий;Різниця, кВт·год;Тариф;Сума, грн';
  const rows = readings.map((r) =>
    [settings.account, settings.name, r.date, r.previous, r.current, r.diff, r.tariff, r.sum]
      .map((v) => String(v ?? '').replace(/;/g, ','))
      .join(';')
  );
  return [head, ...rows].join('\n');
}
