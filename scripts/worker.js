// For hosting on your own server (not needed on Vercel).
// Keeps running and asks the platform to send whatever is due, every 5 minutes.
const url = `${process.env.LOCAL_URL || 'http://localhost:3000'}/api/cron`;
async function tick() {
  try {
    const res = await fetch(url, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
    console.log(new Date().toISOString(), res.status, await res.text());
  } catch (e) {
    console.error(new Date().toISOString(), e.message);
  }
  setTimeout(tick, 5 * 60 * 1000);
}
tick();
