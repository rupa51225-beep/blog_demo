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
    const consoleLogs = [];
    const pageErrors = [];

    const send = (method, params = {}) => {
      return new Promise((resolve, reject) => {
        const id = msgId++;
        callbacks.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    };

    let pageLoaded = false;
    let resolvePageLoaded;
    const pageLoadedPromise = new Promise(r => { resolvePageLoaded = r; });

    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data.toString());
      if (msg.method === 'Runtime.consoleAPICalled') {
        const text = msg.params.args.map(a => a.value !== undefined ? a.value : JSON.stringify(a)).join(' ');
        console.log('[BROWSER CONSOLE]', msg.params.type, ':', text);
        consoleLogs.push({ type: msg.params.type, text });
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        console.error('[BROWSER EXCEPTION]', msg.params.exceptionDetails.text, msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.exception?.value);
        pageErrors.push(msg.params.exceptionDetails);
      }
      if (msg.method === 'Page.loadEventFired') {
        pageLoaded = true;
        if (resolvePageLoaded) resolvePageLoaded();
      }
      if (msg.id && callbacks.has(msg.id)) {
        const cb = callbacks.get(msg.id);
        callbacks.delete(msg.id);
        if (msg.error) cb.reject(msg.error);
        else cb.resolve(msg.result);
      }
    });

    if (ws.readyState !== 1) {
      await new Promise(r => ws.addEventListener('open', r));
    }

    await send('Runtime.enable');
    await send('Page.enable');

    console.log('Navigating to http://localhost:3500/profile/3 ...');
    await send('Page.navigate', { url: 'http://localhost:3500/profile/3' });
    await pageLoadedPromise;
    console.log('Page loaded event fired!');

    // Wait another 500ms for all scripts to run
    await new Promise(r => setTimeout(r, 800));

    // Evaluate state
    const evalState = await send('Runtime.evaluate', {
      expression: `({
        currentUrl: window.location.href,
        isUserLoggedIn: window.__isUserLoggedIn,
        hasCoffeeModal: !!document.getElementById('coffeeModal'),
        coffeeModalDisplay: document.getElementById('coffeeModal') ? getComputedStyle(document.getElementById('coffeeModal')).display : null,
        btnExists: !!document.querySelector('.btn-author-coffee-action'),
        btnOnClick: document.querySelector('.btn-author-coffee-action') ? document.querySelector('.btn-author-coffee-action').getAttribute('onclick') : null,
        openFnType: typeof window.openGlobalCoffeeModal,
        goToCoffeeStepType: typeof window.goToCoffeeStep,
        loginViewExists: !!document.getElementById('coffeeLoginView'),
        step1ViewExists: !!document.getElementById('coffeeStep1View')
      })`,
      returnByValue: true
    });
    console.log('INITIAL STATE:\n', JSON.stringify(evalState.result.value, null, 2));

    // CLICK THE BUTTON!
    console.log('\n>>> TRIGGERING CLICK ON .btn-author-coffee-action <<<');
    const clickRes = await send('Runtime.evaluate', {
      expression: `(function() {
        try {
          const btn = document.querySelector('.btn-author-coffee-action');
          if (!btn) return 'Error: Button not found';
          btn.click();
          return 'Success: button clicked';
        } catch(err) {
          return 'Error during click: ' + err.stack;
        }
      })()`,
      returnByValue: true
    });
    console.log('Click execution returned:', clickRes.result.value);

    // Wait 500ms
    await new Promise(r => setTimeout(r, 500));

    // Check after click state
    const afterClick = await send('Runtime.evaluate', {
      expression: `({
        currentUrl: window.location.href,
        coffeeModalInlineDisplay: document.getElementById('coffeeModal') ? document.getElementById('coffeeModal').style.display : null,
        coffeeModalComputedDisplay: document.getElementById('coffeeModal') ? getComputedStyle(document.getElementById('coffeeModal')).display : null,
        loginViewInlineDisplay: document.getElementById('coffeeLoginView') ? document.getElementById('coffeeLoginView').style.display : null,
        step1ViewInlineDisplay: document.getElementById('coffeeStep1View') ? document.getElementById('coffeeStep1View').style.display : null,
        step2ViewInlineDisplay: document.getElementById('coffeeStep2View') ? document.getElementById('coffeeStep2View').style.display : null,
        bodyOverflow: document.body.style.overflow
      })`,
      returnByValue: true
    });
    console.log('\nAFTER CLICK STATE:\n', JSON.stringify(afterClick.result.value, null, 2));

    console.log('\nConsole logs caught:', consoleLogs.length);
    console.log('Page exceptions caught:', pageErrors.length);

    ws.close();
  } catch(err) {
    console.error('Fatal error in test:', err);
  } finally {
    edge.kill();
    process.exit(0);
  }
}

main().catch(console.error);
