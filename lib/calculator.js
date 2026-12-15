// All percentages apply to the remaining price. Keep full precision until display.
export function calculate({ basePrice, quantity, buyerType, daysBefore }) {
  const discounts = [];
  let pricePerTicket = basePrice;

  function apply(label, percent) {
    discounts.push({ label, percent });
    pricePerTicket *= (100 - percent) / 100;
  }

  if (buyerType === 'student') apply('Student', 20);
  if (buyerType === 'senior') apply('Senior', 30);
  if (daysBefore >= 30) apply('Early bird', 15);
  if (quantity >= 10) apply('Group', 10);

  const subtotal = pricePerTicket * quantity;
  const serviceFee = subtotal * 0.05;
  return {
    category: buyerType,
    discounts,
    pricePerTicket,
    subtotal,
    serviceFee,
    total: subtotal + serviceFee
  };
}
