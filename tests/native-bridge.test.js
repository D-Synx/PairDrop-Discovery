import test from 'node:test';
import assert from 'node:assert/strict';
import { NativeDiscoveryBridge, createAndroidWifiAdapter, createAndroidBleAdapter } from '../public/scripts/discovery/native-bridge.js';
import { DiscoveryCoordinator } from '../public/scripts/discovery/discovery-engine.js';

const token = 'a'.repeat(32);
class Port extends EventTarget {
    sent = [];
    consent = true;
    state = 'idle';
    run = null;
    failStop = false;
    visible = true;
    postMessage(data) {
        const q = JSON.parse(data); this.sent.push(q);
        let result;
        if (q.op === 'status') result = { platform: 'android', wifi: true, ble: false, permission: true, consent: this.consent, state: this.state };
        else if (q.op === 'start') { this.run = q.run; this.state = 'running'; result = { state: this.state }; }
        else if (q.op === 'poll') result = { state: this.state, observations: this.visible ? [{ token, ip: 'not retained' }, { token: 'bad' }] : [] };
        else if (q.op === 'stop') { this.state = this.failStop ? 'faulted' : 'idle'; result = { state: this.state }; }
        queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ v: 1, id: q.id, ok: true, result }) })));
    }
}
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(predicate) { for (let i=0;i<80;i++) { if (predicate()) return; await pause(25); } assert.fail('Timed out'); }

test('Native bridge is passive in ordinary or insecure web pages; denied consent never starts NSD', async () => {
    assert.equal(NativeDiscoveryBridge.fromEnvironment({ isSecureContext: false }), null);
    const port = new Port(); port.consent = false;
    const bridge = new NativeDiscoveryBridge(port);
    const coordinator = new DiscoveryCoordinator({ adapters: [createAndroidWifiAdapter(bridge)], canScan: () => true });
    assert.equal(await coordinator.start({ allowScan: true }), false);
    assert.deepEqual(port.sent.map(x=>x.op), ['status']);
    bridge.close();
});

test('Native adapter polls only scoped tokens and stops on policy revocation', async () => {
    const port = new Port(), bridge = new NativeDiscoveryBridge(port);
    let allowed = true;
    const coordinator = new DiscoveryCoordinator({ adapters: [createAndroidWifiAdapter(bridge,{pollMs:50})], canScan: () => allowed });
    try {
        assert.equal(await coordinator.start({allowScan:true}), true);
        await until(()=>coordinator.snapshot().length===1);
        assert.deepEqual(coordinator.snapshot(), [{ transport:'wifi', token, proximity:'unknown', status:'detected' }]);
        allowed = false;
        assert.equal(await coordinator.recheckPolicy(),false);
        assert.equal(port.state,'idle');
        assert.equal(coordinator.state,'idle');
        assert.deepEqual(coordinator.snapshot(),[]);
    } finally { await coordinator.stop(); bridge.close(); }
});

test('Unconfirmed hardware stop locks the coordinator closed', async () => {
    const port = new Port(), bridge = new NativeDiscoveryBridge(port);
    const coordinator = new DiscoveryCoordinator({adapters:[createAndroidWifiAdapter(bridge,{pollMs:50})],canScan:()=>true});
    try {
        assert.equal(await coordinator.start({allowScan:true}),true);
        port.failStop=true;
        assert.equal(await coordinator.stop(),false);
        assert.equal(coordinator.state,'faulted');
        assert.equal(await coordinator.start({allowScan:true}),false);
    } finally { bridge.close(); }
});

test('Loss of native scan ends the active local generation', async () => {
    const port = new Port(), bridge = new NativeDiscoveryBridge(port);
    const coordinator = new DiscoveryCoordinator({adapters:[createAndroidWifiAdapter(bridge,{pollMs:50})],canScan:()=>true});
    try {
        assert.equal(await coordinator.start({allowScan:true}),true);
        port.state='idle';
        await until(()=>coordinator.state==='idle');
        assert.deepEqual(coordinator.snapshot(),[]);
    } finally { await coordinator.stop(); bridge.close(); }
});

test('Bridge rejects malformed operations and times out unmatched responses', async () => {
    const silent = new class extends EventTarget { postMessage() {} };
    const bridge = new NativeDiscoveryBridge(silent,{timeoutMs:60});
    await assert.rejects(bridge.request('arbitrary','x'));
    await assert.rejects(bridge.request('status'),/timeout/);
    const pending = bridge.request('status');
    bridge.close();
    await assert.rejects(pending,/closed/);
});

test('Wi-Fi and BLE use independent native generations and never merge equal tokens', async () => {
    const port = new class extends EventTarget {
        states = {wifi:'idle',ble:'idle'};
        runs = {};
        postMessage(data) {
            const q = JSON.parse(data); const t=q.transport;
            let result;
            if(q.op==='status') result={platform:'android',wifi:t==='wifi',ble:t==='ble',permission:true,consent:true,state:this.states[t]};
            if(q.op==='start') { this.runs[t]=q.run; this.states[t]='running'; result={state:'running'}; }
            if(q.op==='poll') { assert.equal(q.run,this.runs[t]); result={state:this.states[t],observations:[{token,rssiDbm:-55,address:'not retained'}]}; }
            if(q.op==='stop') { assert.equal(q.run,this.runs[t]); this.states[t]='idle'; result={state:'idle'}; }
            queueMicrotask(()=>this.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({v:1,id:q.id,ok:true,result})})));
        }
    };
    const bridge=new NativeDiscoveryBridge(port);
    const coordinator=new DiscoveryCoordinator({adapters:[createAndroidWifiAdapter(bridge,{pollMs:50}),createAndroidBleAdapter(bridge,{pollMs:50})],canScan:()=>true});
    try {
        assert.equal(await coordinator.start({allowScan:true}),true);
        await until(()=>coordinator.snapshot().length===2);
        assert.notEqual(port.runs.wifi,port.runs.ble);
        assert.deepEqual(coordinator.snapshot().sort ? [...coordinator.snapshot()].sort((a,b)=>a.transport.localeCompare(b.transport)) : [],[
            {transport:'ble',token,proximity:'strong',status:'detected'},
            {transport:'wifi',token,proximity:'unknown',status:'detected'}
        ]);
        assert.equal(await coordinator.stop(),true);
        assert.deepEqual(port.states,{wifi:'idle',ble:'idle'});
    } finally { await coordinator.stop(); bridge.close(); }
});

test('Unsupported BLE cannot start and does not request permissions', async () => {
    const port=new Port(), bridge=new NativeDiscoveryBridge(port);
    const coordinator=new DiscoveryCoordinator({adapters:[createAndroidBleAdapter(bridge)],canScan:()=>true});
    assert.equal(await coordinator.start({allowScan:true}),false);
    assert.deepEqual(port.sent.map(x=>[x.transport,x.op]),[['ble','status']]);
    bridge.close();
});


test('Native disappearance clears the JS snapshot on the next poll', async () => {
    const port=new Port(), bridge=new NativeDiscoveryBridge(port);
    const coordinator=new DiscoveryCoordinator({adapters:[createAndroidWifiAdapter(bridge,{pollMs:50})],canScan:()=>true});
    try {
        assert.equal(await coordinator.start({allowScan:true}),true);
        await until(()=>coordinator.snapshot().length===1);
        port.visible=false;
        await until(()=>coordinator.snapshot().length===0);
        assert.equal(coordinator.state,'running');
    } finally { await coordinator.stop(); bridge.close(); }
});

test('Emergency denial has a reserved slot and is coalesced under bridge saturation', async () => {
    const requests=[];
    const port=new class extends EventTarget {
        postMessage(data) { requests.push(JSON.parse(data)); }
    };
    const bridge=new NativeDiscoveryBridge(port,{timeoutMs:1000});
    const pending=Array.from({length:4},()=>bridge.request('status'));
    const settled=Promise.allSettled(pending);
    try {
        await assert.rejects(bridge.request('status'),/refused/);
        const first=bridge.setPagePolicy(false), second=bridge.setPagePolicy(false);
        assert.equal(requests.filter(q=>q.op==='policy-deny').length,1);
        assert.equal(await bridge.setPagePolicy(true),false);
        const denial=requests.find(q=>q.op==='policy-deny');
        port.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({v:1,id:denial.id,ok:true,result:{allowed:false}})}));
        assert.deepEqual(await Promise.all([first,second]),[false,false]);
    } finally { bridge.close(); await settled; }
});
