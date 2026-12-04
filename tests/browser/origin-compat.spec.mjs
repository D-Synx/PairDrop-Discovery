import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const digest = value => createHash('sha256').update(value).digest('hex');

test('PairDrop Origin: original and Discovery clients exchange text and files over original signaling',async({browser})=>{
    test.skip(!process.env.PAIRDROP_ORIGIN_FIXTURE,'Original PairDrop fixture not configured');
    const ca=await browser.newContext({locale:'en-US',acceptDownloads:true}),cb=await browser.newContext({locale:'en-US',acceptDownloads:true});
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
        await b.locator('#receive-text-dialog[show] #close').click();
        await b.locator('x-peer').click({button:'right'});
        await b.locator('#send-text-dialog[show] [contenteditable]').fill('Original to Discovery');
        await b.locator('#send-text-dialog[show] button[type="submit"]').click();
        await expect(a.locator('#receive-text-dialog[show] #text')).toHaveText('Original to Discovery');
        await a.locator('#receive-text-dialog[show] #close').click();
        // Both directions use the same unmodified signaling service and the
        // original Classic file protocol, with explicit receiver consent.
        const payload=Buffer.alloc(64*1024);
        for(let i=0;i<payload.length;i++)payload[i]=(i*19+(i>>8))&255;
        for(const [sender,receiver,name] of [[a,b,'discovery-to-origin.bin'],[b,a,'origin-to-discovery.bin']]){
            await sender.locator('x-peer input[type=file]').setInputFiles({name,mimeType:'application/octet-stream',buffer:payload});
            const request=receiver.locator('#receive-request-dialog[show]');
            await expect(request.locator('x-paper')).toBeVisible();
            await expect(receiver.locator('#receive-file-dialog[show]')).toHaveCount(0);
            const downloaded=receiver.waitForEvent('download',{timeout:45000});
            await request.locator('#accept-request').click();
            const download=await downloaded;
            expect(download.suggestedFilename()).toBe(name);
            expect(await download.failure()).toBeNull();
            expect(digest(await readFile(await download.path()))).toBe(digest(payload));
            await receiver.locator('#receive-file-dialog[show] button[close]').click();
            await expect(sender.locator('x-peer')).not.toHaveAttribute('status',/.+/);
        }
    }finally{await Promise.all([ca.close(),cb.close()]);}
});
