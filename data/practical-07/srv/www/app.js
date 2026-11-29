// Frontend of the patient portal: this code runs in the browser, not on the server.
document.querySelector('#show').onclick = async () => {
  const r = await fetch('/api/patients/P001/measurements?type=heart_rate');
  const data = await r.json();
  drawChart(data.map(m => m.value));
};

function drawChart(values) {
  const chart = document.querySelector('#chart');
  chart.textContent = 'Heart rate (bpm): ' + values.join(' → ');
}
