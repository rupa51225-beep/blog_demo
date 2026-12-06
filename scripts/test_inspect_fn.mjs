import { spawn } from 'child_process';

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

async function main() {
  const edge = spawn(edgePath, [
    '--headless=new',
    '--remote-debugging-port=9222',
    '--disable-gpu',
    '--no-sandbox',
    'about:blank'
  ]);
  await new Promise(r => setTimeout(r, 1500));

  try {
    const newTab = await fetch('http://127.0.0.1:9222/json/new', { method: 'PUT' }).then(r => r.json());
    const ws = new WebSocket(newTab.webSocketDebuggerUrl);

    let msgId = 1;
    const callbacks = new Map();
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = msgId++;
      callbacks.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

    let resolveLoad;
    const pageLoaded = new Promise(r => resolveLoad = r);

    ws.addEventListener('message', (e) => {
      const m = JSON.parse(e.data);
      if (m.method === 'Page.loadEventFired') resolveLoad();
      if (m.id && callbacks.has(m.id)) {
        const cb = callbacks.get(m.id);
        callbacks.delete(m.id);
        if (m.error) cb.reject(m.error); else cb.resolve(m.result);
      }
    });

    if (ws.readyState !== 1) await new Promise(r => ws.addEventListener('open', r));
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.navigate', { url: 'http://localhost:3500/profile/3' });
    await pageLoaded;
    await new Promise(r => setTimeout(r, 1000));

    // Get the exact function definition running in the browser
    const fnDef = await send('Runtime.evaluate', {
      expression: 'window.openGlobalCoffeeModal.toString()',
      returnByValue: true
    });
    console.log('--- EXACT openGlobalCoffeeModal FUNCTION RUNNING IN BROWSER ---');
    console.log(fnDef.result.value);

    // Call openGlobalCoffeeModal('41') directly in console and inspect line by line
    const callRes = await send('Runtime.evaluate', {
      expression: `(function() {
        console.log('Calling openGlobalCoffeeModal directly...');
        try {
          window.openGlobalCoffeeModal('41');
          const m = document.getElementById('coffeeModal');
          return {
            modalFound: !!m,
            modalInlineDisplay: m ? m.style.display : null,
            modalComputedDisplay: m ? getComputedStyle(m).display : null,
            modalClasses: m ? m.className : null,
            modalOuterHtmlPreview: m ? m.outerHTML.slice(0, 150) : null
          };
        } catch(e) {
          return { error: e.stack };
        }
      })()`,
      returnByValue: true
    });
    console.log('\n--- DIRECT CALL RESULT ---');
    console.log(JSON.stringify(callRes.result.value, null, 2));

    ws.close();
  } finally {
    edge.kill();
    process.exit(0);
  }
}
main().catch(console.error);

