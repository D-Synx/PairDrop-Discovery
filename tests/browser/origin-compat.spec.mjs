import {test,expect} from '@playwright/test';

test('PairDrop Origin: Discovery client transfers text with the original unmodified client over original signaling',async({browser})=>{
    test.skip(!process.env.PAIRDROP_ORIGIN_FIXTURE,'Original PairDrop fixture not configured');
    const ca=await browser.newContext({locale:'en-US'}),cb=await browser.newContext({locale:'en-US'});
    try{
        const a=await ca.newPage(),b=await cb.newPage();
        const sockets=[];
        a.on('websocket',ws=>sockets.push(ws.url()));
        await a.goto('http://127.0.0.1:4175/');
        await b.goto('http://127.0.0.1:4174/');
        for(const page of [a,b])await expect(page.locator('x-peer')).toHaveCount(1,{timeout:30000});
        expect(sockets.some(url=>url.startsWith('ws://127.0.0.1:4174/server?'))).toBe(true);
        expect(sockets.every(url=>!url.includes(':4175/server'))).toBe(true);
        await a.locator('#discovery-view-toggle').click();
        await a.locator('x-peer .peer-action-text').click();
        await a.locator('#send-text-dialog[show] [contenteditable]').fill('Discovery to original PairDrop');
        await a.locator('#send-text-dialog[show] button[type="submit"]').click();
        await expect(b.locator('#receive-text-dialog[show] #text')).toHaveText('Discovery to original PairDrop');
        await b.locator('#receive-text-dialog[show] button[close]').click();
        await b.locator('x-peer').click({button:'right'});
        await b.locator('#send-text-dialog[show] [contenteditable]').fill('Original to Discovery');
        await b.locator('#send-text-dialog[show] button[type="submit"]').click();
        await expect(a.locator('#receive-text-dialog[show] #text')).toHaveText('Original to Discovery');
    }finally{await Promise.all([ca.close(),cb.close()]);}
});
