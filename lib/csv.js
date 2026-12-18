export function toCsv(rows) {
  const header = 'id,createdAt,basePrice,quantity,buyerType,daysBefore,pricePerTicket,discounts,subtotal,serviceFee,total';
  const lines = rows.map(({ id, createdAt, input, result }) => {
    const discounts = result.discounts.map(d => d.label + ' ' + d.percent + '%').join(' | ');
    return [id, createdAt, input.basePrice, input.quantity, input.buyerType, input.daysBefore,
      result.pricePerTicket.toFixed(2), discounts, result.subtotal.toFixed(2),
      result.serviceFee.toFixed(2), result.total.toFixed(2)]
      .map(value => '"' + String(value).replaceAll('"', '""') + '"').join(',');
  });
  return [header, ...lines].join('\r\n') + '\r\n';
}
