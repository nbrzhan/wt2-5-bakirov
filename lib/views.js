import { readFile } from 'node:fs/promises';
import { buyers, limits } from './validate.js';
import seed from '../data/seed.json' with { type: 'json' };

const template = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
const author = seed.fullName + ' · Student ID ' + seed.studentId;
const money = n => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₸';
const titleCase = str => str[0].toUpperCase() + str.slice(1);
const icons = {
  regular: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2"/>',
  student: '<path d="M1 9l11-5 11 5-11 5zM5 11v6q7 5 14 0v-6M22 10v7"/>',
  senior: '<circle cx="6" cy="14" r="4.4"/><circle cx="18" cy="14" r="4.4"/><path d="M10 13q2-2 4 0M2 12l2-7h2m16 7-2-7h-2"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18"/>',
  ticket: '<path d="M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4zM15 5v3m0 3v2m0 3v3"/>'
};

function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
}

function escape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

function layout(title, subtitle, content, active = 'Calculator') {
  const links = [['Calculator', '/'], ['History', '/history'], ['About', '/about']];
  const nav = links.map(([text, url]) =>
    `<a href="${url}" ${active === text ? 'aria-current="page"' : ''}>${text}</a>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} | Gatefold</title>
  <link rel="stylesheet" href="/style.css">
  <link rel="icon" href="data:,">
</head>
<body>
  <header><div class="wrap bar">
    <a class="brand" href="/"><b>${icon('ticket')}</b>Gatefold</a>
    <nav>${nav}</nav>
  </div></header>
  <main class="wrap">
    <h1>${title}</h1><p class="intro">${subtitle}</p>
    ${content}
  </main>
  <footer class="wrap"><span>${author}</span><span>Event Ticketing · Variant 5</span></footer>
</body></html>`;
}

function row(label, value) {
  return `<div class="row"><span>${label}</span><strong>${value}</strong></div>`;
}

function ticket(body, label) {
  return `<aside class="stub"><img src="/poster.svg" alt="" width="440" height="185">
    <div class="stubBody">${body}</div>
    <div class="tear"><span>${label}</span><div class="barcode" aria-hidden="true"></div></div>
  </aside>`;
}

function field(name, raw, errors) {
  const { label, min, max, step } = limits[name];
  const err = errors[name];
  const value = String(raw[name] ?? '');
  const unit = { basePrice: 'KZT', quantity: icon('ticket'), daysBefore: icon('calendar') }[name];
  // Browsers erase non-numeric values from number inputs. Also show rejected text verbatim.
  const rejected = err && value ? ' Received “' + escape(value) + '”.' : '';
  return `<div class="field"><label for="${name}">${label}</label>
    <div class="input">${unit ? '<span>' + unit + '</span>' : ''}
      <input id="${name}" type="number" name="${name}" required min="${min}" max="${max}"
        step="${step}" value="${escape(value)}" ${err ? 'aria-invalid="true" aria-describedby="' + name + '-error"' : ''}>
    </div>
    ${err ? `<small id="${name}-error">${err}${rejected}</small>` : ''}</div>`;
}

export function form(raw = seed.input, errors = {}) {
  const invalid = Object.keys(errors).length > 0;
  const choices = buyers.map((type, index) => `
    <label class="choice"><input type="radio" name="buyerType" value="${type}" required
      ${raw.buyerType === type ? 'checked' : ''}>
      ${icon(type)}<b>${titleCase(type)}</b><span>${['Full price', '−20%', '−30%'][index]}</span>
    </label>`).join('');
  const parts = {
    alert: invalid ? '<div role="alert">Check the highlighted fields and try again.</div>' : '',
    buyerType: choices,
    buyerError: errors.buyerType ? `<small>${errors.buyerType} ${escape(raw.buyerType ?? '')}</small>` : ''
  };
  for (const name of Object.keys(limits)) parts[name] = field(name, raw, errors);
  const html = template.replace(/{{(\w+)}}/g, (_, key) => parts[key]);
  const rules = '<h2>Pricing rules</h2>' + row('Early bird · 30+ days', '−15%') +
    row('Group · 10+ tickets', '−10%') + row('Service fee', '+5%');
  return layout('Ticket calculator', 'See what you’ll pay after discounts and the service fee.',
    `<div class="grid">${html}${ticket(rules, 'ADMIT ONE')}</div>`);
}

function badge(type) {
  return `<span class="badge ${type}">${titleCase(type)}</span>`;
}

export function resultPage(input, result) {
  const discounts = result.discounts.map(d => row(d.label, '−' + d.percent + '%')).join('');
  const summary = `<section class="panel">
    <div class="row"><h2>Order details</h2>${badge(result.category)}</div>
    ${row('Base price', money(input.basePrice))}${row('Quantity', input.quantity)}
    ${row('Days before the event', input.daysBefore)}
    <h3>Discounts applied</h3>${discounts || '<p>No discounts apply to this order.</p>'}
    <a class="button" href="/">Calculate again <span aria-hidden="true">→</span></a>
    <a class="link" href="/history">Last 10 calculations</a></section>`;
  const totals = row('Price per ticket', money(result.pricePerTicket)) +
    row('Subtotal', money(result.subtotal)) + row('Service fee · 5%', money(result.serviceFee)) +
    '<div class="total">Total<strong>' + money(result.total) + '</strong></div>';
  return layout('Your ticket price', 'The price per ticket includes discounts. The service fee applies to the subtotal.',
    `<div class="grid">${summary}${ticket(totals, input.quantity + (input.quantity === 1 ? ' TICKET' : ' TICKETS'))}</div>`);
}

export function historyPage(rows) {
  const list = rows.map(({ createdAt, input, result }) => `
    <li>${badge(result.category)}
      <div>${input.quantity} × ${money(input.basePrice)} · ${input.daysBefore} days ahead
      <time>${new Date(createdAt).toUTCString()}</time></div>
      <strong>${money(result.total)}</strong>
    </li>`).join('');
  return layout('History', 'Your last 10 calculations, newest first.',
    `<section class="panel">${list ? '<ol>' + list + '</ol>' : '<p>No calculations yet.</p>'}
      <div class="actions"><a href="/">Calculate again</a><a href="/api/history.csv">Download all as CSV ↓</a></div>
    </section>`, 'History');
}

export function aboutPage() {
  return layout('About Gatefold', 'Variant 5 · Event Ticketing',
    `<section class="panel"><h2>${author}</h2>
      <p>Web Technologies 2 · Assignment 1 · Node.js</p>
      <p>Students save 20% and seniors save 30%. Booking at least 30 days ahead takes another 15% off.
      Groups of 10 or more save a further 10%. Each discount applies to the remaining price.</p>
      <p>A 5% service fee applies once to the discounted subtotal. All amounts are in Kazakhstani tenge.</p>
      <a href="/">Open calculator →</a></section>`, 'About');
}

export function errorPage(code, message) {
  return layout(String(code), message, '<a href="/">Back to calculator →</a>', '');
}
