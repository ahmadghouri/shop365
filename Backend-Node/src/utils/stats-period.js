/** Start of the period picked on the Business Statistics page (null = all time). */
function statsSince(filter) {
  const DAY = 24 * 60 * 60 * 1000;
  if (filter === 'today') {
    // Midnight in Pakistan (UTC+5), whatever timezone the server runs in.
    const offset = 5 * 60 * 60 * 1000;
    return new Date(Math.floor((Date.now() + offset) / DAY) * DAY - offset);
  }
  if (filter === 'week') return new Date(Date.now() - 7 * DAY);
  if (filter === 'month') return new Date(Date.now() - 30 * DAY);
  return null;
}

module.exports = { statsSince };
