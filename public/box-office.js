const form = document.querySelector('#sale');
const info = document.querySelector('#outlook');
const api = '/api/events/' + form.dataset.id;

info.addEventListener('click', async () => {
  const output = document.querySelector('#forecast');
  info.disabled = true;
  output.textContent = 'Checking event date…';
  try {
    const response = await fetch(api + '?include=external');
    const { external, message } = await response.json();
    if (!response.ok) throw new Error(message);
    const weather = external.forecastAvailable
      ? external.minC + ' to ' + external.maxC + ' °C'
      : 'Outside the 16-day forecast window';
    output.textContent = weather + ' · ' + (external.isHoliday ? 'Public holiday: ' + external.holiday : 'No public holiday listed');
  } catch (error) {
    output.textContent = error.message;
  } finally {
    info.disabled = false;
  }
});

form.addEventListener('submit', async e => {
  e.preventDefault();
  const button = form.querySelector('button');
  const output = form.querySelector('output');
  button.disabled = true;
  try {
    const response = await fetch(api + '/tickets', {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(Object.fromEntries(new FormData(form)))
    });
    const ticket = await response.json();
    if (!response.ok) throw new Error(ticket.message);
    location.replace(location.pathname + '?msg=sold');
  } catch (error) {
    output.textContent = error.message;
    button.disabled = false;
  }
});
