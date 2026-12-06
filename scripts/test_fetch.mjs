async function main() {
  const home = await fetch('http://localhost:3500/').then(r => r.text());
  const matches = [...home.matchAll(/href=["'](\/profile\/\d+)["']/g)];
  console.log('Profile links on home:', [...new Set(matches.map(m => m[1]))]);

  // Let's test the profile links
  const profileUrl = matches[0] ? `http://localhost:3500${matches[0][1]}` : 'http://localhost:3500/profile/1';
  console.log('Fetching:', profileUrl);
  const profileHtml = await fetch(profileUrl).then(r => r.text());

  // Search for the button
  const btnMatch = profileHtml.match(/<button[^>]*btn-author-coffee-action[^>]*>[\s\S]*?<\/button>/);
  console.log('Found button HTML:\n', btnMatch ? btnMatch[0] : 'NOT FOUND!');

  // Check if coffeeModal is in the HTML
  const modalMatch = profileHtml.match(/id=["']coffeeModal["']/);
  console.log('Has #coffeeModal:', !!modalMatch);

  // Check if post-actions.js is loaded
  const scriptMatch = profileHtml.match(/src=["'][^"']*post-actions\.js[^"']*["']/);
  console.log('Has post-actions.js script tag:', !!scriptMatch);

  // Check what /js/post-actions.js returns from server!
  const jsContent = await fetch('http://localhost:3500/js/post-actions.js').then(r => r.text());
  console.log('post-actions.js length from server:', jsContent.length);
  const hasLoginRedirect = jsContent.includes('/auth/login');
  console.log('post-actions.js includes /auth/login:', hasLoginRedirect);
  const openFnIdx = jsContent.indexOf('function openGlobalCoffeeModal');
  console.log('openGlobalCoffeeModal in server post-actions.js:\n', jsContent.slice(openFnIdx, openFnIdx + 400));
}
main().catch(console.error);

