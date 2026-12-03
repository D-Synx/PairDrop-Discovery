// UI for local DropBond consent records. A saved relationship never opens a session.
import { IndexedDbDropBondStore, signBondCommand, BOND_INVITE_TTL } from './dropbond.js';
import { randomIdentityToken } from './identity.js';

const el=id=>document.getElementById(id);
const same=(record,context)=>!!record&&!!context&&record.scope===context.local.scope&&
    record.localFingerprint===context.local.fingerprint&&record.peerFingerprint===context.remote.fingerprint;
const terminal=record=>['revoked','declined','expired'].includes(record.state);

export class DropBondController {
    constructor(social){
        this.social=social;
        this.t=key=>social.t(key);
        this.store=new IndexedDbDropBondStore({policy:social.policy});
        this.panel=el('discovery-bonds');
        this.list=el('discovery-bond-list');
        this.status=el('discovery-bond-status');
        this.invite=el('discovery-bond-invite');
        this.records=null;
        this.reading=false;
        this.busy=false;
        this.notice='';
        this.signature=null;
        this.panel.hidden=false;
        this.invite.addEventListener('click',()=>void this.act('invite'));
        // Refresh on panel open and at a bounded cadence while the protection UI is open.
        this.panel.addEventListener('toggle',()=>{if(this.panel.open)void this.refresh();});
        window.addEventListener('translation-loaded',()=>{this.signature=null;this.render();});
    }
    context(){
        const r=this.social.record;
        if(!this.social.enabled()||!r?.localIdentity||r.session?.state!=='active'||
            !r.session.negotiatedCapabilities.includes('bond-v1')||!this.social.currentTransport(r))return null;
        return {r,session:r.session,local:r.localIdentity,remote:r.session.remoteIdentity};
    }
    current(context){
        const c=this.context();
        return !!c&&c.r===context.r&&c.session===context.session;
    }
    async refresh(){
        if(!this.social.runtime()||!this.panel.open||this.reading)return;
        this.reading=true;
        try{
            this.records=await this.store.list();
        }catch{
            this.records=null;
            this.notice='bond-storage-error';
        }finally{
            this.reading=false;
            this.render();
        }
    }
    async receive(r,command){
        const context=this.context();
        if(!context||context.r!==r)return;
        try{
            if(!await this.social.permitted(r)||!this.current(context))return;
            const result=await this.store.applySigned(command,{
                local:context.local,remote:context.remote,isCurrent:()=>this.current(context)
            });
            if(result.accepted)this.notice='bond-received';
        }catch{this.notice='bond-storage-error';}
        await this.refresh();
    }
    async act(action,id=null,label=''){
        if(this.busy||!this.social.runtime()||!this.panel.open)return;
        this.busy=true;
        this.notice='';
        this.render();
        try{
            const records=await this.store.list();
            const record=records.find(x=>x.id===id);
            if(action==='rename'){
                if(record&&await this.store.rename(id,label))this.notice='bond-saved';
                return;
            }
            const c=this.context();
            if(action==='revoke'){
                if(!record||!await this.store.revokeLocal(id)){this.notice='bond-refused';return;}
                this.notice='bond-revoked-local';
                if(same(record,c)&&await this.social.permitted(c.r)&&this.current(c)){
                    const command=await signBondCommand(c.local,c.remote,{action:'revoke',id,expiresAt:record.expiresAt});
                    if(this.current(c))await c.session.sendBondCommand(command);
                }
                return;
            }
            if(!c||!await this.social.permitted(c.r)||!this.current(c)){
                this.notice='bond-connect-first';return;
            }
            if(action==='resend'){
                if(!same(record,c)){this.notice='bond-refused';return;}
                let kind;
                if(record.state==='revoked')kind='revoke';
                else if(record.state==='pending'&&record.direction==='outgoing')kind='invite';
                else if(record.direction==='incoming'&&['active','declined'].includes(record.state))kind=record.state==='active'?'accept':'decline';
                if(!kind||(kind==='invite'||kind==='accept'||kind==='decline')&&record.expiresAt<=Date.now()){
                    this.notice='bond-refused';return;
                }
                const command=await signBondCommand(c.local,c.remote,{action:kind,id,expiresAt:record.expiresAt});
                this.notice=this.current(c)&&await c.session.sendBondCommand(command)?'bond-sent':'bond-not-sent';
                return;
            }
            if(action!=='invite'&&!same(record,c)){this.notice='bond-refused';return;}
            const command=await signBondCommand(c.local,c.remote,{
                action,id:action==='invite'?randomIdentityToken():id,
                expiresAt:action==='invite'?Date.now()+BOND_INVITE_TTL:record.expiresAt
            });
            if(!this.current(c)){this.notice='bond-refused';return;}
            const result=await this.store.applySigned(command,{
                local:c.local,remote:c.remote,localConsent:true,isCurrent:()=>this.current(c)
            });
            if(!result.accepted){this.notice='bond-refused';return;}
            this.notice=this.current(c)&&await c.session.sendBondCommand(command)?'bond-sent':'bond-not-sent';
        }catch{this.notice='bond-storage-error';}
        finally{
            this.busy=false;
            await this.refresh();
            this.render();
        }
    }
    render(){
        const c=this.context(), records=this.records;
        this.invite.disabled=this.busy||!c||!records||records.some(r=>same(r,c)&&!terminal(r));
        const status=this.notice||(!records?'bond-loading':!c?'bond-connect-first':'bond-ready');
        if(this.status.textContent!==this.t(status))this.status.textContent=this.t(status);
        // Keep focused alias inputs intact on the periodic refresh.
        const signature=JSON.stringify([records,c?.remote.fingerprint||'',this.busy]);
        if(signature===this.signature)return;
        this.signature=signature;
        const fragment=document.createDocumentFragment();
        const button=(key,action,disabled=false)=>{
            const b=document.createElement('button');b.type='button';b.textContent=this.t(key);
            b.disabled=this.busy||disabled;b.addEventListener('click',action);return b;
        };
        for(const record of records||[]){
            const row=document.createElement('li');
            row.dataset.state=record.state;
            row.dataset.direction=record.direction;
            const title=document.createElement('strong');
            title.textContent=record.label||this.t('bond-contact')+' '+record.peerFingerprint.slice(0,12);
            const state=document.createElement('p');state.className='discovery-bond-state';
            state.textContent=this.t('bond-state-'+record.state)+(record.state==='pending'?' · '+this.t('bond-'+record.direction):'');
            const fingerprint=document.createElement('span');fingerprint.className='discovery-fingerprint';
            fingerprint.textContent=record.peerFingerprint;
            const rename=document.createElement('input');rename.type='text';rename.maxLength=80;
            rename.value=record.label||'';rename.placeholder=this.t('bond-label');
            rename.setAttribute('aria-label',this.t('bond-label')+' '+record.peerFingerprint.slice(0,12));
            rename.disabled=this.busy;
            const labelRow=document.createElement('div');labelRow.className='discovery-bond-buttons';
            labelRow.append(rename,button('bond-save-label',()=>void this.act('rename',record.id,rename.value)));
            const controls=document.createElement('div');controls.className='discovery-bond-buttons';
            if(record.state==='pending'&&record.direction==='incoming'){
                controls.append(button('bond-accept',()=>void this.act('accept',record.id),!same(record,c)),
                    button('bond-decline',()=>void this.act('decline',record.id),!same(record,c)));
            }
            if(!terminal(record))controls.append(button('bond-revoke',()=>void this.act('revoke',record.id)));
            if(record.state==='revoked'||record.state==='pending'&&record.direction==='outgoing'||
                record.direction==='incoming'&&['active','declined'].includes(record.state)){
                controls.append(button('bond-resend',()=>void this.act('resend',record.id),!same(record,c)));
            }
            row.append(title,state,fingerprint,labelRow,controls);fragment.append(row);
        }
        this.list.replaceChildren(fragment);
        el('discovery-bond-empty').hidden=!!records?.length;
    }
}
