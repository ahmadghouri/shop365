/**
 * Is a shop taking orders right now? Uses Pakistan time (UTC+5, no daylight
 * saving) whatever timezone the server runs in.
 */
const PK_OFFSET_MIN = 5 * 60;

/** "09:00", "09:00:00" or "09:00:00PM" → minutes after midnight, or null. */
function toMinutes(value) {
  const m = String(value || '').trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?$/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2]);
  if (m[3]) {
    const pm = m[3].toUpperCase() === 'PM';
    if (h === 12) h = pm ? 12 : 0;
    else if (pm) h += 12;
  }
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

function pakistanMinutesNow(now = new Date()) {
  return Math.floor((now.getTime() / 60000 + PK_OFFSET_MIN) % (24 * 60));
}

/** "13:30" → "1:30 PM" */
function formatTime(value) {
  const mins = toMinutes(value);
  if (mins === null) return '';
  const h = Math.floor(mins / 60);
  return `${h % 12 || 12}:${String(mins % 60).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

/**
 * Why a shop can't take an order now, or null when it can:
 *  - 'inactive': the admin hid the shop
 *  - 'closed_now': the shop pressed "Close shop now"
 *  - 'outside_hours': outside its opening hours
 * Shops without valid hours count as open; equal open/close means 24 hours.
 */
function closedReason(business, now = new Date()) {
  if (!business) return null;
  if (business.status === 'inactive') return 'inactive';
  if (business.is_closed) return 'closed_now';
  const open = toMinutes(business.opening_time);
  const close = toMinutes(business.closing_time);
  if (open === null || close === null || open === close) return null;
  const m = pakistanMinutesNow(now);
  const isOpen = open < close ? m >= open && m < close : m >= open || m < close;
  return isOpen ? null : 'outside_hours';
}

/** What the apps show in the "Shop is closed" popup, or null when the shop is open. */
function closedShopInfo(business, now = new Date()) {
  const reason = closedReason(business, now);
  if (!reason) return null;
  return {
    id: String(business._id),
    name: business.name,
    reason,
    opening_time: formatTime(business.opening_time),
    closing_time: formatTime(business.closing_time),
  };
}

module.exports = { toMinutes, formatTime, closedReason, closedShopInfo, pakistanMinutesNow };
