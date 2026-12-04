// Small, versioned control envelope for authenticated sessions.
// Never place file bytes or real-time media frames in this bounded control plane.
export const CONTENT_CAPABILITY = 'content-v1';
export const MAX_CONTENT_TEXT = 4096;
export const MAX_UNCONFIRMED = 16;
export const DEFAULT_RECEIPT_TIMEOUT = 15000;
const positiveId = value => Number.isSafeInteger(value) && value > 0;
const exactKeys = (value,keys) => value !== null && typeof value === 'object' &&
    !Array.isArray(value) && Object.keys(value).length === keys.length &&
    keys.every(key => Object.prototype.hasOwnProperty.call(value,key));
export const validText = text => typeof text === 'string' && text.length > 0 && text.length <= MAX_CONTENT_TEXT;

// The first handler is text; future content offers can add explicit schemas
// only after their own capability is negotiated. Unknown kinds fail closed.
export function parseContent(frame) {
    if (!exactKeys(frame,['version','type','id','kind','body']) ||
        frame.version !== 2 || frame.type !== 'content' || !positiveId(frame.id) ||
        frame.kind !== 'text' || !exactKeys(frame.body,['text']) || !validText(frame.body.text)) return null;
    return Object.freeze({id:frame.id,kind:'text',text:frame.body.text});
}
export function parseReceipt(frame) {
    return exactKeys(frame,['version','type','id']) && frame.version===2 &&
        frame.type==='receipt' && positiveId(frame.id) ? frame.id : null;
}

// Session-scoped, direction-specific monotonic IDs. Ordered reliable delivery
// allows strict sequence checks without an ever-growing replay cache. An ACK
// confirms protocol reception only, not reading, persistence or human action.
export class DeliveryWindow {
    #nextSend=1; #nextReceive=1; #nextAck=1; #pending=new Map(); #closed=false; #timeout;
    constructor({timeoutMs=DEFAULT_RECEIPT_TIMEOUT}={}) {
        if(!Number.isSafeInteger(timeoutMs)||timeoutMs<100||timeoutMs>60000)throw new TypeError('Invalid receipt timeout');
        this.#timeout=timeoutMs;
    }
    get available(){
        return !this.#closed && positiveId(this.#nextSend) && this.#pending.size<MAX_UNCONFIRMED;
    }
    issue(){
        if(!this.available)return null;
        const id=this.#nextSend++;
        let resolve;
        const receipt=new Promise(done=>{resolve=done;});
        const timer=setTimeout(()=>this.#settle(id,'unconfirmed'),this.#timeout);
        this.#pending.set(id,{resolve,timer});
        return Object.freeze({id,receipt});
    }
    receive(id){
        if(this.#closed||!positiveId(id)||id!==this.#nextReceive)return false;
        this.#nextReceive++;
        return true;
    }
    confirm(id){
        if(this.#closed||!positiveId(id)||id!==this.#nextAck||id>=this.#nextSend)return false;
        this.#nextAck++;
        // A late ACK cannot change a receipt already resolved as unconfirmed.
        this.#settle(id,'received');
        return true;
    }
    #settle(id,status){
        const entry=this.#pending.get(id);
        if(!entry)return;
        this.#pending.delete(id);
        clearTimeout(entry.timer);
        entry.resolve(status);
    }
    close(){
        if(this.#closed)return;
        this.#closed=true;
        for(const id of this.#pending.keys())this.#settle(id,'unconfirmed');
    }
}
