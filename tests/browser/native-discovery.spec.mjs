import { test, expect } from '@playwright/test';

test('Native radar stays absent without an injected native host', async ({page}) => {
    await page.goto('/');
    await expect(page.locator('#discovery-view-toggle')).toBeVisible();
    await page.locator('#discovery-view-toggle').click();
    await expect(page.locator('#discovery-native-panel')).toBeHidden();
    await expect(page.locator('#discovery-native-dots rect')).toHaveCount(0);
});

test('Synthetic native host drives separate observations and Ghost removes them without revealing peers', async ({page}) => {
    await page.addInitScript(() => {
        const port=new EventTarget();
        const states={wifi:'idle',ble:'idle'};
        let allowed=false;
        window.nativeRequests=[];
        window.nativeVisible=true;
        port.postMessage=data=>{
            const q=JSON.parse(data);
            window.nativeRequests.push(q.op);
            let result;
            if(q.op==='policy-allow'){allowed=true;result={allowed:true};}
            else if(q.op==='policy-deny'){allowed=false;states.wifi=states.ble='idle';result={allowed:false};}
            else if(q.op==='status')result={platform:'android',wifi:q.transport==='wifi',ble:q.transport==='ble',permission:true,consent:allowed,state:states[q.transport]};
            else if(q.op==='start'){states[q.transport]=allowed?'running':'idle';result={state:states[q.transport]};}
            else if(q.op==='poll')result={state:states[q.transport],observations:allowed&&window.nativeVisible?[{token:'a'.repeat(32),rssiDbm:-55}]:[]};
            else if(q.op==='stop'){states[q.transport]='idle';result={state:'idle'};}
            queueMicrotask(()=>port.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({v:1,id:q.id,ok:true,result})})));
        };
        window.PairDropDiscoveryNative=port;
    });
    await page.goto('/');
    await expect(page.locator('#discovery-view-toggle')).toBeVisible();
    await page.locator('#discovery-view-toggle').click();
    await page.locator('#discovery-protection > summary').click();
    await expect(page.locator('#discovery-social-enabled')).toBeEnabled();
    await page.locator('#discovery-social-enabled').check();
    await page.locator('#discovery-native-panel summary').click();
    await expect(page.locator('#discovery-native-start')).toBeEnabled();
    await page.locator('#discovery-native-ble').check();
    await page.locator('#discovery-native-start').click();
    await expect(page.locator('#discovery-native-count')).toHaveText('2');
    await expect(page.locator('#discovery-native-dots rect')).toHaveCount(2);
    await expect(page.locator('#discovery-peer-count')).toHaveText('0');
    await expect(page.locator('x-peer')).toHaveCount(0);
    await expect(page.locator('#discovery-native-list')).not.toContainText('aaaaaaaa');
    await page.evaluate(()=>{window.nativeVisible=false;});
    await expect(page.locator('#discovery-native-count')).toHaveText('0',{timeout:5000});
    await expect(page.locator('#discovery-native-dots rect')).toHaveCount(0);
    await page.evaluate(()=>{window.nativeVisible=true;});
    await expect(page.locator('#discovery-native-count')).toHaveText('2');
    await page.locator('#discovery-ghost').check();
    await expect(page.locator('#discovery-native-count')).toHaveText('0');
    await expect(page.locator('#discovery-native-dots rect')).toHaveCount(0);
    await expect(page.locator('#discovery-native-start')).toBeDisabled();
    await expect.poll(()=>page.evaluate(()=>window.nativeRequests.includes('policy-deny'))).toBe(true);
});
