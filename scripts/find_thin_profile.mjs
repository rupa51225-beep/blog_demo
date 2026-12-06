async function main() {
  const res = await fetch('http://localhost:3500/profile/3');
  console.log('Status for /profile/3:', res.status);
  const text = await res.text();
  console.log('Title in HTML:', text.match(/<title>[\s\S]*?<\/title>/)?.[0]);
  console.log('Is "thin" in HTML:', text.includes('thin'));

  // Search all profiles 1 to 10
  for (let i = 1; i <= 10; i++) {
    const r = await fetch(`http://localhost:3500/profile/${i}`);
    if (r.ok) {
      const html = await r.text();
      const title = html.match(/<title>[\s\S]*?<\/title>/)?.[0];
      const hasBtn = html.includes('btn-author-coffee-action');
      const hasCoffeeCard = html.includes('Coffee & Gifts');
      console.log(`Profile ${i}: title=${title}, hasBtn=${hasBtn}, hasCoffeeCard=${hasCoffeeCard}`);
    } else {
      console.log(`Profile ${i}: status=${r.status}`);
    }
  }
}
main().catch(console.error);

