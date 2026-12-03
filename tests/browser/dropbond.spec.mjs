import {test,expect} from '@playwright/test';

test('DropBond ledger persists signed bilateral consent and revocation across tabs',async({page})=>{
    await page.goto('/config');
    const sibling=await page.context().newPage();
    await sibling.goto('/config');
    const action=(p,op)=>p.evaluate(async op=>{
        const {DiscoveryIdentityVault,IndexedDbIdentityStore,randomIdentityToken}=await import('/scripts/discovery/identity.js');
        const {IndexedDbDropBondStore,signBondCommand}=await import('/scripts/discovery/dropbond.js');
        const left=new DiscoveryIdentityVault({store:new IndexedDbIdentityStore({databaseName:'bond-fixture-left'})});
        const right=new DiscoveryIdentityVault({store:new IndexedDbIdentityStore({databaseName:'bond-fixture-right'})});
        const a=await left.getOrCreate('pair:fixture'), b=await right.getOrCreate('pair:fixture');
        const ledger=new IndexedDbDropBondStore({databaseName:'bond-fixture-ledger',policy:{assessVerifiedPeer:async()=>op==='ghost'?'deny':'consent-required'}});
        try{
            const records=await ledger.list();
            if(op==='list')return records;
            if(op==='rename')return await ledger.rename(records[0].id,'Local label only');
            if(op==='revoke-local')return await ledger.revokeLocal(records[0].id);
            const id=records[0]?.id||randomIdentityToken(),expiresAt=records[0]?.expiresAt||Date.now()+120000;
            const cmd=await signBondCommand(op==='invite'||op==='revoke'?a:b,op==='invite'||op==='revoke'?b:a,
                {id,expiresAt,action:op==='ghost'?'accept':op});
            return await ledger.applySigned(cmd,{local:a,remote:b,localConsent:op==='invite'||op==='revoke'});
        }finally{await Promise.all([left.close(),right.close(),ledger.close()]);}
    },op);
    try{
        expect((await action(page,'invite')).accepted).toBe(true);
        expect((await action(sibling,'list'))[0].state).toBe('pending');
        expect((await action(sibling,'ghost')).accepted).toBe(false);
        const results=await Promise.all([action(page,'accept'),action(sibling,'accept')]);
        expect(results.filter(x=>x.accepted)).toHaveLength(1);
        await page.reload();
        expect((await action(page,'list'))[0].state).toBe('active');
        expect(await action(sibling,'rename')).toBe(true);
        expect((await action(page,'list'))[0].label).toBe('Local label only');
        expect(await action(sibling,'revoke-local')).toBe(true);
        expect((await action(page,'list'))[0].state).toBe('revoked');
        expect((await action(page,'accept')).accepted).toBe(false);
    }finally{await sibling.close();}
});
