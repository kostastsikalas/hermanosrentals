// Shared pricing / payment rules — used by the booking page (display)
// and by the serverless API (authoritative amount sent to Viva).

export const SCOOTER_DEPOSIT_RATE = 0.3;
export const NON_REFUNDABLE_DISCOUNT = 0.1;

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export function calculateDays(startDate, endDate) {
  if (!startDate || !endDate) return 0;
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;
  const diffDays = Math.ceil(Math.abs(end - start) / (1000 * 60 * 60 * 24));
  return diffDays > 0 ? diffDays : 1;
}

function parseTimeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== 'string' || !timeStr.includes(':')) return null;
  const [h, m] = timeStr.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

/**
 * Computes billable scooter days.
 * Up to +1 hour grace period on return time is free.
 * Strictly > 1 hour after pickup time charges +1 extra day.
 */
export function calculateScooterDays(startDate, endDate, pickupTime = '10:00', returnTime = '10:00') {
  const baseDays = calculateDays(startDate, endDate);
  if (baseDays <= 0) return 0;
  if (startDate === endDate) return baseDays;

  const pickupMins = parseTimeToMinutes(pickupTime);
  const returnMins = parseTimeToMinutes(returnTime);
  if (pickupMins !== null && returnMins !== null) {
    if (returnMins - pickupMins > 60) {
      return baseDays + 1;
    }
  }
  return baseDays;
}

/**
 * Calculates total apartment price across each night of the stay,
 * applying any matching seasonal rate rules.
 */
export function calculateApartmentTotal({ basePrice = 0, apartmentId, startDate, endDate, seasonalRates = [] }) {
  const days = calculateDays(startDate, endDate);
  if (days <= 0) return 0;

  const fallback = Number(basePrice || 0);
  if (!Array.isArray(seasonalRates) || seasonalRates.length === 0 || !apartmentId) {
    return round2(fallback * days);
  }

  const start = new Date(`${startDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime())) return round2(fallback * days);

  let total = 0;
  const aptKey = String(apartmentId);

  for (let i = 0; i < days; i++) {
    const d = new Date(start.getTime());
    d.setUTCDate(d.getUTCDate() + i);
    const iso = d.toISOString().split('T')[0];

    let nightPrice = fallback;
    for (const rule of seasonalRates) {
      if (
        rule?.startDate &&
        rule?.endDate &&
        iso >= rule.startDate &&
        iso <= rule.endDate &&
        rule.prices &&
        rule.prices[aptKey] !== undefined &&
        rule.prices[aptKey] !== '' &&
        !Number.isNaN(Number(rule.prices[aptKey]))
      ) {
        nightPrice = Number(rule.prices[aptKey]);
      }
    }
    total += nightPrice;
  }

  return round2(total);
}

/**
 * Payment options available for a given selection.
 *  - scooter only   : scooter_deposit (30%) | full
 *  - apartment only : full
 *  - both           : combo_deposit (apartment 100% + scooter 30%)
 *                     | full_refundable | full_nonrefundable (-10%)
 */
export function getAvailableOptions({ hasApartment, hasScooter }) {
  if (hasApartment && hasScooter) return ['combo_deposit', 'full_refundable', 'full_nonrefundable'];
  if (hasScooter) return ['scooter_deposit', 'full'];
  if (hasApartment) return ['full'];
  return [];
}

export function getDefaultOption(selection) {
  return getAvailableOptions(selection)[0] || null;
}

/**
 * Returns the amounts for a booking.
 * total     = final price of the booking (after any discount)
 * dueNow    = amount charged online through Viva now
 * remaining = amount paid on arrival / pickup
 */
export function computePayment({
  apartmentPrice = 0,
  apartmentTotalOverride = null,
  scooterPrice = 0,
  days = 0,
  scooterDays = null,
  hasApartment,
  hasScooter,
  option,
}) {
  const effectiveScooterDays = scooterDays != null ? scooterDays : days;
  const apartmentTotal = hasApartment
    ? (apartmentTotalOverride != null ? round2(apartmentTotalOverride) : round2(Number(apartmentPrice || 0) * days))
    : 0;
  const scooterTotal = hasScooter ? round2(Number(scooterPrice || 0) * effectiveScooterDays) : 0;
  const subtotal = round2(apartmentTotal + scooterTotal);

  const available = getAvailableOptions({ hasApartment, hasScooter });
  const chosen = available.includes(option) ? option : available[0] || null;

  let discount = 0;
  let dueNow = subtotal;
  let refundable = true;

  switch (chosen) {
    case 'scooter_deposit':
      dueNow = round2(scooterTotal * SCOOTER_DEPOSIT_RATE);
      break;
    case 'combo_deposit':
      dueNow = round2(apartmentTotal + scooterTotal * SCOOTER_DEPOSIT_RATE);
      break;
    case 'full_nonrefundable':
      discount = round2(subtotal * NON_REFUNDABLE_DISCOUNT);
      dueNow = round2(subtotal - discount);
      refundable = false;
      break;
    case 'full':
    case 'full_refundable':
    default:
      dueNow = subtotal;
  }

  const total = round2(subtotal - discount);
  const remaining = round2(total - dueNow);

  return {
    option: chosen,
    apartmentTotal,
    scooterTotal,
    subtotal,
    discount,
    total,
    dueNow,
    remaining,
    refundable,
    isDeposit: remaining > 0,
  };
}

export const PAYMENT_OPTION_LABELS = {
  scooter_deposit: { el: 'Προκαταβολή 30%', en: '30% deposit' },
  full: { el: 'Ολόκληρο το ποσό', en: 'Full amount' },
  combo_deposit: { el: 'Δωμάτιο ολόκληρο + 30% μηχανής', en: 'Full room + 30% scooter' },
  full_refundable: { el: 'Ολόκληρο το ποσό – Επιστρέψιμο', en: 'Full amount – Refundable' },
  full_nonrefundable: { el: 'Ολόκληρο το ποσό – Μη επιστρέψιμο (-10%)', en: 'Full amount – Non-refundable (-10%)' },
};
