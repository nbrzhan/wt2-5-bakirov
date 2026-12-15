export function send(res, status, type, body) {
  res.writeHead(status, { 'Content-Type': type + '; charset=utf-8' });
  res.end(body);
}

export function sendHtml(res, status, html) {
  send(res, status, 'text/html', html);
}

export function sendJson(res, status, data) {
  send(res, status, 'application/json', JSON.stringify(data));
}

export function parseQuery(params) {
  const fields = Object.create(null);
  for (const [key, value] of params) {
    // Reject ambiguous duplicates in the same validator as other invalid values.
    fields[key] = key in fields ? [fields[key], value].flat() : value;
  }
  return fields;
}

export function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('error', reject);
    req.on('data', chunk => {
      size += chunk.length;
      if (size > 10 * 1024) {
        req.pause();
        reject(Object.assign(new Error('Form exceeds 10 KB.'), { status: 413 }));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
  });
}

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
